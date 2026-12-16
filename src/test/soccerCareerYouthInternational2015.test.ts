import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2015 } from '@/data/soccerYouthWorldCup2015';
import type { YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupEditionCount, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };

function careerAt(startAge: 13 | 16, year: number) {
  const opening = initCareer('New Zealand 2015 Youth Run', 'USA', 'ST', '2015-19', stats, 61, 2015, FALLBACK_CLUBS,
    undefined, undefined, undefined, undefined, undefined, startAge);
  return {
    ...opening,
    age: startAge + year - 2015,
    phase: year === 2015 ? 'youth' as const : 'playing' as const,
    seasons: Array.from({ length: year - 2015 + 1 }, (_, index) => ({
      ...opening.seasons[0], year: 2015 + index, age: startAge + index,
    })),
    playedMatchArchive: { worldId: '00000000000000000000000000000199', events: [] },
  };
}

function playCup(career: ReturnType<typeof careerAt>, edition: YouthWorldCupId, prior: YouthInternationalRun[] = []) {
  let runs = prior;
  for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, edition, round, 'balanced')!;
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, edition, stage, 'balanced')!;
  return runs;
}

it('uses the final 2015 field, open age boundary and actual numbered draw', () => {
  expect(YOUTH_WORLD_CUP_2015.groups.map(({ teams }) => teams)).toEqual([
    ['New Zealand', 'Ukraine', 'USA', 'Myanmar'],
    ['Argentina', 'Panama', 'Ghana', 'Austria'],
    ['Qatar', 'Colombia', 'Portugal', 'Senegal'],
    ['Mexico', 'Mali', 'Uruguay', 'Serbia'],
    ['Nigeria', 'Brazil', 'North Korea', 'Hungary'],
    ['Germany', 'Fiji', 'Uzbekistan', 'Honduras'],
  ]);
  const entries = (nation: string, year: number) => eligibleYouthWorldCups(2015, nation, year)
    .filter(({ edition }) => edition.id === 'u20-2015');
  expect(entries('USA', 1994)).toEqual([]);
  expect(entries('USA', 1995)).toHaveLength(1);
  expect(entries('USA', 2002)).toHaveLength(1);
  expect(entries('USA', 2016)).toEqual([]);
  expect(entries('Japan', 1999)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2015).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u20-2015:group:' + (index + 1)),
  );
  expect(entries('USA', 1999)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u20-2015:group:2', '2015-05-30', 'USA', 'Myanmar'],
    ['u20-2015:group:13', '2015-06-02', 'New Zealand', 'USA'],
    ['u20-2015:group:26', '2015-06-05', 'Ukraine', 'USA'],
  ]);
});

it('uses lots when tied in a group or for the fourth best third place', () => {
  const lots = YOUTH_WORLD_CUP_2015.groups.flatMap(({ teams }) => [...teams]);
  const conduct = (nation: string) => lots.length - lots.indexOf(nation);
  const results = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2015).map(({ id, home, away }) => ({
    id, homeGoals: 0, awayGoals: 0, homeConduct: conduct(home), awayConduct: conduct(away),
  }));
  expect(settleYouthWorldCupGroups('u20-2015', results)).toBeNull();
  const drawn = settleYouthWorldCupGroups('u20-2015', results, lots);
  expect(drawn?.groupFinishes[0].teams).toEqual(['New Zealand', 'Ukraine', 'USA', 'Myanmar']);
  expect(drawn?.tables[0].rows[0].conduct).toBeGreaterThan(drawn?.tables[0].rows[3].conduct ?? 0);
  expect(drawn?.bestThirdGroups).toEqual(['A', 'B', 'C', 'D']);
});

it('completes a normal 2015 campaign and keeps it exact when 2017 opens', () => {
  const career = careerAt(16, 2015);
  expect(career.seasons[0]).toMatchObject({ year: 2015, age: 16 });
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([
    ['u20-2015', 1999], ['u17-2015', 1999],
  ]);
  const newZealand = playCup(career, 'u20-2015');
  const receipt = structuredClone(newZealand[0]);
  const progress = youthKnockoutProgress(receipt)!;
  expect(receipt.rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(progress.played.map(game => game.fixture.number)).toEqual(Array.from({ length: 16 }, (_, index) => index + 37));
  expect(progress.played[0].fixture).toMatchObject({ number: 37, date: '2015-06-10', home: 'Argentina', away: 'USA' });
  const bronze = progress.played.find(game => game.fixture.number === 51)!;
  expect(bronze).toMatchObject({
    fixture: { date: '2015-06-20', home: 'Colombia', away: 'USA', tie: 'straight-to-penalties' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 0, homePenalties: 5, awayPenalties: 4 },
  });
  expect(bronze.result.extraTime).toBeUndefined();
  expect(progress.played.find(game => game.fixture.number === 52)).toMatchObject({
    fixture: { date: '2015-06-20', home: 'Austria', away: 'Myanmar', tie: 'extra-time-then-penalties' },
    result: { homeRegulation: 2, awayRegulation: 2, homeGoals: 3, awayGoals: 2, extraTime: true },
  });
  expect(progress.winner).toBe('Austria');

  const badBronze = structuredClone(newZealand);
  badBronze[0].knockout![3].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, badBronze)).toBeNull();
  const badFinal = structuredClone(newZealand);
  delete badFinal[0].knockout![4].results[0].extraTime;
  expect(readYouthInternationalRuns(career, badFinal)).toBeNull();

  const korea = { ...careerAt(16, 2017), intStats: career.intStats };
  const both = playYouthInternationalRound(korea, newZealand, 'u20-2017', 1, 'balanced')!;
  expect(both[0]).toEqual(receipt);
  expect(both[1].rounds[0].results.find(result => result.playerGoals !== undefined)).toMatchObject({
    id: 'u20-2017:group:11', homeGoals: 4, awayGoals: 1,
  });
  expect(playYouthInternationalRound(korea, both, 'u20-2015', 1, 'balanced')).toBeNull();
  const raw = serializeSoccerCareerSave({ ...korea, youthInternationals: both });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: both, intStats: career.intStats });
  expect(serializeSoccerCareerSave(reopened as typeof korea)).toBe(raw);
});

it('admits a real four-edition USA path and rejects duplicate, oversized and reordered archives', () => {
  const start = careerAt(13, 2015);
  expect(start.seasons[0]).toMatchObject({ year: 2015, age: 13 });
  const first = playCup(start, 'u20-2015');
  const second = playCup(careerAt(13, 2017), 'u17-2017', first);
  const later = careerAt(13, 2019);
  const four = playCup(later, 'u17-2019', playCup(later, 'u20-2019', second));
  expect(four.map(({ editionId, birthYear }) => [editionId, birthYear])).toEqual([
    ['u20-2015', 2002], ['u17-2017', 2002], ['u20-2019', 2002], ['u17-2019', 2002],
  ]);
  expect(readYouthInternationalRuns(later, JSON.parse(JSON.stringify(four)))).toEqual(four);
  expect(readYouthInternationalRuns(later, [...four, four[3]])).toBeNull();
  expect(readYouthInternationalRuns(later, [four[1], four[0], four[2], four[3]])).toBeNull();
  expect(readYouthInternationalRuns(later, Array(youthWorldCupEditionCount + 1).fill(four[0]))).toBeNull();
});
