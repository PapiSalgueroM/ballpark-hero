import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2019 } from '@/data/soccerYouthWorldCup2019';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

it('uses the qualified field, inclusive birth cohorts and published group fixture numbers', () => {
  const edition = YOUTH_WORLD_CUP_2019;
  const fixtures = youthWorldCupGroupFixtures(edition);
  expect(edition.groups.flatMap(group => group.teams)).toHaveLength(24);
  expect(new Set(edition.groups.flatMap(group => group.teams)).size).toBe(24);
  expect(fixtures.map(fixture => Number(fixture.id.split(':').at(-1)))).toEqual(
    Array.from({ length: 36 }, (_, index) => index + 1),
  );
  expect(eligibleYouthWorldCups(2019, 'Ecuador', 1998)).toEqual([]);
  expect(eligibleYouthWorldCups(2019, 'Ecuador', 2004).map(({ edition }) => edition.id)).toEqual(['u17-2019']);
  expect(eligibleYouthWorldCups(2019, 'Costa Rica', 1999)).toEqual([]);
  expect(eligibleYouthWorldCups(2019, 'Honduras', 2003)[0].fixtures[2]).toMatchObject({
    id: 'u20-2019:group:29', date: '2019-05-30', home: 'Norway', away: 'Honduras',
  });
  expect(eligibleYouthWorldCups(2019, 'Ecuador', 1999)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away]))
    .toEqual([
      ['u20-2019:group:4', '2019-05-23', 'Japan', 'Ecuador'],
      ['u20-2019:group:16', '2019-05-26', 'Ecuador', 'Italy'],
      ['u20-2019:group:27', '2019-05-29', 'Ecuador', 'Mexico'],
    ]);
});

it('reproduces the verified group tables and all 16 bracket pairings from the published results', () => {
  const scores = [
    '0-2', '0-3', '1-2', '1-1', '0-5', '3-1', '0-4', '2-1', '1-1', '2-0', '1-0', '5-2',
    '5-0', '2-0', '0-3', '0-1', '0-2', '0-2', '0-1', '2-0', '0-2', '3-4', '0-2', '0-1',
    '0-0', '6-0', '1-0', '0-0', '12-0', '0-2', '1-0', '1-1', '1-2', '2-3', '1-1', '2-1',
  ];
  const edition = YOUTH_WORLD_CUP_2019;
  const results = youthWorldCupGroupFixtures(edition).map(({ id }, index) => {
    const [homeGoals, awayGoals] = scores[index].split('-').map(Number);
    return { id, homeGoals, awayGoals, homeConduct: 0, awayConduct: 0 };
  });
  const settled = settleYouthWorldCupGroups(edition.id, results)!;
  expect(settled.groupFinishes.map(({ teams }) => teams)).toEqual([
    ['Senegal', 'Colombia', 'Poland', 'Tahiti'],
    ['Italy', 'Japan', 'Ecuador', 'Mexico'],
    ['Uruguay', 'New Zealand', 'Norway', 'Honduras'],
    ['Ukraine', 'USA', 'Nigeria', 'Qatar'],
    ['France', 'Mali', 'Panama', 'Saudi Arabia'],
    ['Argentina', 'South Korea', 'Portugal', 'South Africa'],
  ]);
  const winners = {
    37: 'Italy', 38: 'Colombia', 39: 'Senegal', 40: 'Ecuador', 41: 'Ukraine', 42: 'South Korea',
    43: 'USA', 44: 'Mali', 45: 'Ukraine', 46: 'Italy', 47: 'Ecuador', 48: 'South Korea',
    49: 'Ukraine', 50: 'South Korea', 51: 'Ecuador', 52: 'Ukraine',
  };
  expect(settled.bestThirdGroups).toEqual(['A', 'D', 'B', 'E']);
  const draw = drawHistoricalYouthWorldCupKnockout('u20-2019', settled.groupFinishes, settled.bestThirdGroups, winners)!;
  expect(draw.map(({ home, away }) => [home, away])).toEqual([
    ['Italy', 'Poland'], ['Colombia', 'New Zealand'], ['Senegal', 'Nigeria'], ['Uruguay', 'Ecuador'],
    ['Ukraine', 'Panama'], ['Japan', 'South Korea'], ['France', 'USA'], ['Argentina', 'Mali'],
    ['Colombia', 'Ukraine'], ['Italy', 'Mali'], ['USA', 'Ecuador'], ['South Korea', 'Senegal'],
    ['Ukraine', 'Italy'], ['Ecuador', 'South Korea'], ['Italy', 'Ecuador'], ['Ukraine', 'South Korea'],
  ]);
  expect(draw.map(({ tie }) => tie)).toEqual(Array(16).fill('extra-time-then-penalties'));
  expect(draw.slice(-2).map(({ date }) => date)).toEqual(['2019-06-14', '2019-06-15']);
  expect(drawHistoricalYouthWorldCupKnockout('u20-2019', settled.groupFinishes, settled.bestThirdGroups,
    { ...winners, 46: 'France' })).toBeNull();
});

it('saves a played campaign with a tied bronze match in extra time and refuses a missing extra-time receipt', () => {
  const start = initCareer('Poland Youth Archive', 'Ecuador', 'ST', '2015-19', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, 2015, FALLBACK_CLUBS);
  const career = {
    ...start,
    age: 20,
    seasons: [...start.seasons, { ...start.seasons[0], year: 2019, age: 20 }],
    playedMatchArchive: { worldId: '00000000000000000000000000000069', events: [] },
  };
  const editionId = 'u20-2019';
  let runs: YouthInternationalRun[] = [];
  for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, editionId, round, 'balanced')!;
  for (const stage of ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const) {
    runs = playYouthInternationalKnockout(career, runs, editionId, stage, 'balanced')!;
  }
  const bronze = runs[0].knockout![3].results[0];
  expect(bronze.homeRegulation).toBe(bronze.awayRegulation);
  expect(bronze).toMatchObject({ homeGoals: 2, awayGoals: 2, extraTime: true, homePenalties: 5, awayPenalties: 4, playerGoals: 1 });
  expect(runs[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(youthKnockoutProgress(runs[0])?.played).toHaveLength(16);
  expect(youthKnockoutProgress(runs[0])?.winner).toBe('Italy');
  const bytes = serializeSoccerCareerSave({ ...career, youthInternationals: runs });
  const reopened = parseSoccerCareerSave(bytes);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: runs, intStats: career.intStats });
  expect(serializeSoccerCareerSave(reopened as typeof career)).toBe(bytes);
  const forged = structuredClone(runs);
  delete forged[0].knockout![3].results[0].extraTime;
  expect(readYouthInternationalRuns(career, forged)).toBeNull();
});
