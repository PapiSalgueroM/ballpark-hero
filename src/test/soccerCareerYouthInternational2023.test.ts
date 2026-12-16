import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2023 } from '@/data/soccerYouthWorldCup2023';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import { playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun } from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const edition = YOUTH_WORLD_CUP_2023;

function openCareer() {
  return initCareer('Argentina Youth Archive', 'Uruguay', 'ST', '2020-24', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, 2023, FALLBACK_CLUBS);
}

it('admits the Argentina edition from the saved birth cohort and projects the original dates and orientation', () => {
  expect(eligibleYouthWorldCups(2023, 'Uruguay', 2002)).toEqual([]);
  expect(eligibleYouthWorldCups(2023, 'Uruguay', 2008)).toEqual([]);
  expect(eligibleYouthWorldCups(2023, 'Italy', 2003)).toHaveLength(1);
  expect(eligibleYouthWorldCups(2023, 'Brazil', 2007).map(entry => entry.edition.id)).toEqual(['u20-2023', 'u17-2023']);
  expect(eligibleYouthWorldCups(2023, 'New Caledonia', 2007).map(entry => entry.edition.id)).toEqual(['u17-2023']);
  expect(youthInternationalOptions(openCareer())[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u20-2023:group:10', '2023-05-22', 'Uruguay', 'Iraq'],
    ['u20-2023:group:21', '2023-05-25', 'Uruguay', 'England'],
    ['u20-2023:group:35', '2023-05-28', 'Tunisia', 'Uruguay'],
  ]);
});

it('uses overall scoring before head-to-head in 2023 and keeps all 15 possible third-place draws', () => {
  // The actual Group D finished with three clubs on six points. A mini-table first reverses Italy and Nigeria.
  const groupD = new Map([[7, [2, 1]], [8, [3, 2]], [19, [0, 2]], [20, [6, 0]], [29, [2, 0]], [31, [0, 3]]]);
  const results = youthWorldCupGroupFixtures(edition).map(({ id, group, home, away }) => {
    const teams = edition.groups.find(entry => entry.id === group)!.teams;
    const first = teams.indexOf(home);
    const second = teams.indexOf(away);
    const [homeGoals, awayGoals] = groupD.get(Number(id.split(':').at(-1))) ?? [3 - first, 3 - second];
    return { id, homeGoals, awayGoals, homeConduct: first, awayConduct: second };
  });
  const settled = settleYouthWorldCupGroups(edition.id, results, edition.groups.flatMap(group => group.teams))!;
  expect(settled.tables.find(table => table.group === 'D')?.rows.slice(0, 3).map(({ nation, points, goalDifference }) => [nation, points, goalDifference]))
    .toEqual([['Brazil', 6, 7], ['Italy', 6, 2], ['Nigeria', 6, 1]]);
  const groups = edition.groups.map(group => group.id);
  let draws = 0;
  for (const [firstIndex, first] of groups.entries()) {
    for (const second of groups.slice(firstIndex + 1)) {
      const thirdPlaces = groups.filter(group => group !== first && group !== second);
      const draw = drawHistoricalYouthWorldCupKnockout('u20-2023', settled.groupFinishes, thirdPlaces)!;
      expect(draw.map(match => match.number)).toEqual([37, 38, 39, 40, 41, 42, 43, 44]);
      expect(new Set(draw.flatMap(match => [match.home, match.away])).size).toBe(16);
      const qualifiers = settled.groupFinishes.filter(finish => thirdPlaces.includes(finish.group)).map(finish => finish.teams[2]);
      expect(draw.map(match => match.away)).toEqual(expect.arrayContaining(qualifiers));
      expect(drawHistoricalYouthWorldCupKnockout('u20-2023', settled.groupFinishes, thirdPlaces, { 51: 'Uruguay' })).toBeNull();
      draws++;
    }
  }
  expect(draws).toBe(15);
});

it('commits a complete 2023 campaign, resolves a tied bronze match at 90 minutes and a tied final in extra time', () => {
  const open = openCareer();
  let witness: { career: typeof open; runs: YouthInternationalRun[] } | undefined;
  for (let seed = 0; seed < 64 && !witness; seed++) {
    const career = { ...open, playerName: `Youth Archive ${seed}` };
    let runs: YouthInternationalRun[] = [];
    for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, edition.id, round, 'balanced')!;
    for (const stage of ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const) {
      runs = playYouthInternationalKnockout(career, runs, edition.id, stage, 'balanced')!;
    }
    const [bronze, final] = runs[0].knockout!.slice(-2).map(round => round.results[0]);
    if (bronze.homeRegulation === bronze.awayRegulation && final.homeRegulation === final.awayRegulation) witness = { career, runs };
  }
  expect(witness).toBeDefined();
  const { career, runs } = witness!;
  const progress = youthKnockoutProgress(runs[0])!;
  expect(progress.played).toHaveLength(16);
  expect(progress.next).toEqual([]);
  const bronze = progress.played.find(game => game.fixture.number === 51)!;
  const final = progress.played.find(game => game.fixture.number === 52)!;
  expect(bronze.fixture.date).toBe('2023-06-11');
  expect(bronze.result.extraTime).toBeUndefined();
  expect(bronze.result.homePenalties).not.toBe(bronze.result.awayPenalties);
  expect(final.result.extraTime).toBe(true);
  expect(final.winner).toBe(progress.winner);
  expect(runs[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  const bytes = serializeSoccerCareerSave({ ...career, youthInternationals: runs });
  const parsed = parseSoccerCareerSave(bytes);
  expect(isSoccerCareerSave(parsed)).toBe(true);
  const reopened = parsed as typeof career;
  expect(reopened.youthInternationals).toEqual(runs);
  expect(reopened.intStats).toEqual(career.intStats);
  expect(serializeSoccerCareerSave(reopened)).toBe(bytes);
  const forged = structuredClone(runs);
  forged[0].knockout!.find(round => round.stage === 'third-place')!.results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, forged)).toBeNull();
});

it('retains a previous year’s unfinished tournament when playing a later eligible edition', () => {
  const start = { ...openCareer(), nationality: 'Japan' };
  const previous = playYouthInternationalRound(start, [], edition.id, 1, 'balanced')!;
  const later = { ...start, age: 18, seasons: [...start.seasons, { ...start.seasons[0], age: 18, year: 2025 }] };
  const played = playYouthInternationalRound(later, previous, 'u20-2025', 1, 'balanced')!;
  expect(played.map(run => run.editionId)).toEqual(['u20-2023', 'u20-2025']);
  expect(played[0]).toEqual(previous[0]);
  expect(readYouthInternationalRuns(later, played)).toEqual(played);
  expect(readYouthInternationalRuns(later, played.slice().reverse())).toBeNull();
});
