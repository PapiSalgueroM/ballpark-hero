import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2017 } from '@/data/soccerYouthWorldCup2017';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;

it('uses the final 2017 field, inclusive birth cohorts and original numbered host and Japan fixtures', () => {
  expect(YOUTH_WORLD_CUP_2017.groups.map(({ teams }) => teams)).toEqual([
    ['South Korea', 'Guinea', 'Argentina', 'England'],
    ['Venezuela', 'Germany', 'Vanuatu', 'Mexico'],
    ['Zambia', 'Portugal', 'Iran', 'Costa Rica'],
    ['South Africa', 'Japan', 'Italy', 'Uruguay'],
    ['France', 'Honduras', 'Vietnam', 'New Zealand'],
    ['Ecuador', 'USA', 'Saudi Arabia', 'Senegal'],
  ]);
  const entries = (nation: string, year: number) => eligibleYouthWorldCups(2017, nation, year);
  expect(entries('Korea Republic', 1997)[0].nationality).toBe('South Korea');
  expect(entries('South Korea', 2001)).toHaveLength(1);
  expect(entries('South Korea', 1996)).toEqual([]);
  expect(entries('South Korea', 2002)).toEqual([]);
  expect(entries('Brazil', 1999)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2017).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u20-2017:group:' + (index + 1)),
  );
  const fixtureRows = (nation: string) => entries(nation, 1999)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away]);
  expect(fixtureRows('South Korea')).toEqual([
    ['u20-2017:group:1', '2017-05-20', 'South Korea', 'Guinea'],
    ['u20-2017:group:13', '2017-05-23', 'South Korea', 'Argentina'],
    ['u20-2017:group:25', '2017-05-26', 'England', 'South Korea'],
  ]);
  expect(fixtureRows('Japan')).toEqual([
    ['u20-2017:group:7', '2017-05-21', 'South Africa', 'Japan'],
    ['u20-2017:group:20', '2017-05-24', 'Uruguay', 'Japan'],
    ['u20-2017:group:32', '2017-05-27', 'Japan', 'Italy'],
  ]);
});

it('keeps a 2015 age-16 career eligible and saves both tie policies through the next U-20 edition', () => {
  const opening = initCareer('South Korea 2017 Youth Run', 'South Korea', 'ST', '2015-19', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, 2015, FALLBACK_CLUBS);
  expect(opening.seasons[0]).toMatchObject({ year: 2015, age: 16 });
  expect(youthInternationalOptions(opening).map(({ edition }) => edition.id)).toEqual(['u17-2015']);
  const career = {
    ...opening, age: 18, phase: 'playing' as const,
    seasons: [...opening.seasons, ...[2016, 2017].map(year => ({ ...opening.seasons[0], year, age: year - 1999 }))],
    playedMatchArchive: { worldId: '00000000000000000000000000000161', events: [] },
  };
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u20-2017', 1999]]);
  const playCup = (current: typeof career, edition: 'u20-2017' | 'u20-2019', saved: YouthInternationalRun[] = []) => {
    let runs = saved;
    for (const round of [1, 2, 3]) runs = playYouthInternationalRound(current, runs, edition, round, 'balanced')!;
    for (const stage of stages) runs = playYouthInternationalKnockout(current, runs, edition, stage, 'balanced')!;
    return runs;
  };
  const korea = playCup(career, 'u20-2017');
  const initialReceipt = structuredClone(korea[0]);
  const book = youthKnockoutProgress(korea[0])!;
  expect(book.played).toHaveLength(16);
  expect(korea[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(book.played.find(game => game.fixture.number === 38)).toMatchObject({
    fixture: { date: '2017-05-30', home: 'South Korea', away: 'Portugal', tie: 'extra-time-then-penalties' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 1, awayGoals: 0, extraTime: true },
  });
  const bronze = book.played.find(game => game.fixture.number === 51)!;
  expect(bronze).toMatchObject({
    fixture: { date: '2017-06-11', home: 'South Korea', away: 'Senegal', tie: 'straight-to-penalties' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 0, homePenalties: 5, awayPenalties: 4 },
  });
  expect(bronze.result.extraTime).toBeUndefined();
  expect(book.winner).toBe('Iran');

  const badBronze = structuredClone(korea);
  badBronze[0].knockout![3].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, badBronze)).toBeNull();
  const badOrdinary = structuredClone(korea);
  delete badOrdinary[0].knockout![0].results.find(row => row.number === 38)!.extraTime;
  expect(readYouthInternationalRuns(career, badOrdinary)).toBeNull();

  const later = { ...career, age: 20,
    seasons: [...career.seasons, ...[2018, 2019].map(year => ({ ...career.seasons[0], year, age: year - 1999 }))],
  };
  const both = playCup(later, 'u20-2019', korea);
  expect(both[0]).toEqual(initialReceipt);
  expect(both.map(({ editionId, birthYear }) => [editionId, birthYear])).toEqual([['u20-2017', 1999], ['u20-2019', 1999]]);
  const bytes = serializeSoccerCareerSave({ ...later, youthInternationals: both });
  const reopened = parseSoccerCareerSave(bytes);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: both, intStats: later.intStats });
  expect(serializeSoccerCareerSave(reopened as typeof later)).toBe(bytes);
  expect(readYouthInternationalRuns(later, [both[1], both[0]])).toBeNull();
});
