import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2023 } from '@/data/soccerYouthWorldCupU172023';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import { playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthKnockoutProgress, type YouthInternationalRun } from '@/lib/soccerCareerYouthInternational';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const edition = YOUTH_WORLD_CUP_U17_2023;
const knockout = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;

it('uses the Indonesia birth cohort and original Japan fixtures in the proper order', () => {
  const early = eligibleYouthWorldCups(2023, 'Japan', 2006);
  expect(early.map(entry => entry.edition.id)).toEqual(['u20-2023', 'u17-2023']);
  expect(eligibleYouthWorldCups(2023, 'Japan', 2008).map(entry => entry.edition.id)).toEqual(['u17-2023']);
  expect(eligibleYouthWorldCups(2023, 'Japan', 2009)).toEqual([]);
  expect(eligibleYouthWorldCups(2023, 'Indonesia', 2007).map(entry => entry.edition.id)).toEqual(['u17-2023']);
  expect(early[1].fixtures.map(({ id, home, away, date }) => [id, home, away, date])).toEqual([
    ['u17-2023:group:7', 'Japan', 'Poland', '2023-11-11'],
    ['u17-2023:group:19', 'Japan', 'Argentina', '2023-11-14'],
    ['u17-2023:group:31', 'Senegal', 'Japan', '2023-11-17'],
  ]);
});

it('reproduces the six-point Group D tie and routes the distinct Indonesia knockout feeders', () => {
  // Actual Group D scores put Senegal second on overall goal difference. Head-to-head first reverses it with Japan.
  const groupD = new Map([[7, [1, 0]], [8, [1, 2]], [19, [1, 3]], [20, [4, 1]], [31, [0, 2]], [32, [0, 4]]]);
  const results = youthWorldCupGroupFixtures(edition).map(({ id, group, home, away }) => {
    const teams = edition.groups.find(candidate => candidate.id === group)!.teams;
    const first = teams.indexOf(home), second = teams.indexOf(away);
    const [homeGoals, awayGoals] = groupD.get(Number(id.split(':').at(-1))) ?? [3 - first, 3 - second];
    return { id, homeGoals, awayGoals, homeConduct: first, awayConduct: second };
  });
  const settled = settleYouthWorldCupGroups(edition.id, results, edition.groups.flatMap(group => group.teams))!;
  expect(settled.tables.find(row => row.group === 'D')?.rows.slice(0, 3).map(row => [row.nation, row.points, row.goalDifference]))
    .toEqual([['Argentina', 6, 5], ['Senegal', 6, 2], ['Japan', 6, 1]]);

  const draw = (winners: Record<number, string>) => drawHistoricalYouthWorldCupKnockout(
    'u17-2023', settled.groupFinishes, settled.bestThirdGroups, winners)!;
  const round = draw({});
  expect(round).toHaveLength(8);
  const winners = Object.fromEntries(round.map(match => [match.number, match.home]));
  const quarters = draw(winners).filter(match => match.stage === 'quarterfinal');
  expect(quarters.find(match => match.number === 47)).toMatchObject({ home: winners[39], away: winners[42], date: '2023-11-25' });
  const next = { ...winners, ...Object.fromEntries(quarters.map(match => [match.number, match.away])) };
  expect(draw(next).find(match => match.number === 49)).toMatchObject({ home: next[46], away: next[45], date: '2023-11-28' });
  expect(drawHistoricalYouthWorldCupKnockout('u17-2023', settled.groupFinishes, settled.bestThirdGroups, { 52: 'Japan' })).toBeNull();
});

it('plays both 2023 editions in order and reopens a third campaign in the later season', () => {
  const career = initCareer('Indonesia Youth Archive', 'Japan', 'ST', '2020-24', {
    pace: 62, shooting: 66, passing: 51, dribbling: 69, defending: 39, physical: 60, reflexes: 25,
  }, 62, 2023, FALLBACK_CLUBS);
  const first = playYouthInternationalRound(career, [], 'u20-2023', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, first, 'u17-2023', 1, 'balanced')).toBeNull();

  let runs: YouthInternationalRun[] = [];
  for (const editionId of ['u20-2023', 'u17-2023'] as const) {
    for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, editionId, round, 'balanced')!;
    for (const stage of knockout) runs = playYouthInternationalKnockout(career, runs, editionId, stage, 'balanced')!;
  }
  const progress = youthKnockoutProgress(runs[1])!;
  expect(progress.played).toHaveLength(16);
  const ties = progress.played.filter(game => game.result.homeRegulation === game.result.awayRegulation);
  expect(ties.length).toBeGreaterThan(0);
  expect(ties.every(({ result }) => result.extraTime === undefined && result.homePenalties !== result.awayPenalties)).toBe(true);
  expect(progress.played.find(game => game.fixture.number === 52)?.fixture.date).toBe('2023-12-02');
  const damaged = structuredClone(runs);
  for (const round of damaged[1].knockout!) {
    const tied = round.results.find(result => result.id === ties[0].result.id);
    if (tied) tied.extraTime = true;
  }
  expect(readYouthInternationalRuns(career, damaged)).toBeNull();

  const later = { ...career, age: 18, seasons: [...career.seasons, { ...career.seasons[0], year: 2025, age: 18 }] };
  const three = playYouthInternationalRound(later, runs, 'u20-2025', 1, 'balanced')!;
  expect(three.map(run => run.editionId)).toEqual(['u20-2023', 'u17-2023', 'u20-2025']);
  expect(readYouthInternationalRuns(later, JSON.parse(JSON.stringify(three)))).toEqual(three);
  expect(readYouthInternationalRuns(later, [three[1], three[0], three[2]])).toBeNull();
});
