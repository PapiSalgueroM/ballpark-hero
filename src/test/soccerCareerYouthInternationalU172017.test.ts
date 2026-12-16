import { expect, it } from 'vitest';
import type { YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun, type YouthTactic,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups } from '@/lib/soccerYouthWorldCup';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const worldId = '00000000000000000000000000000056';
type Career = ReturnType<typeof initCareer>;

function careerAt(startYear: number, startAge: 13 | 16, year: number) {
  const opening = initCareer('Japan India Youth Run', 'Japan', 'ST', '2015-19', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, startYear, FALLBACK_CLUBS, undefined, undefined, undefined, undefined, undefined, startAge);
  return {
    ...opening, age: startAge + year - startYear,
    seasons: Array.from({ length: year - startYear + 1 }, (_, index) => ({
      ...opening.seasons[0], year: startYear + index, age: startAge + index,
    })),
    playedMatchArchive: { worldId, events: [] },
  };
}

function playEdition(career: Career, edition: YouthWorldCupId, saved: YouthInternationalRun[] = [],
  approaches: readonly YouthTactic[] = ['balanced', 'balanced', 'balanced']) {
  let runs = saved;
  for (const [index, tactic] of approaches.entries()) {
    runs = playYouthInternationalRound(career, runs, edition, index + 1, tactic)!;
  }
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, edition, stage, 'balanced')!;
  return runs;
}

it('uses the final India field and year-end eligibility with the original numbered Japan fixtures', () => {
  const ids = (year: number, nation: string, birthYear: number) =>
    eligibleYouthWorldCups(year, nation, birthYear).map(({ edition }) => edition.id);
  expect(ids(2017, 'Japan', 1999)).toEqual(['u20-2017']);
  expect(ids(2017, 'Japan', 2000)).toEqual(['u20-2017', 'u17-2017']);
  expect(ids(2017, 'Japan', 2001)).toEqual(['u20-2017', 'u17-2017']);
  expect(ids(2017, 'Japan', 2002)).toEqual(['u17-2017']);
  expect(ids(2017, 'Japan', 2003)).toEqual([]);
  expect(ids(2017, 'India', 2002)).toEqual(['u17-2017']);
  expect(ids(2017, 'Niger', 2002)).toEqual(['u17-2017']);
  expect(ids(2017, 'Nigeria', 2002)).toEqual([]);
  expect(ids(2017, 'Madagascar', 2002)).toEqual([]);
  expect(ids(2017, 'Gabon', 2002)).toEqual([]);
  expect(ids(2017, 'Korea DPR', 2002)).toEqual(['u17-2017']);
  expect(ids(2019, 'Japan', 2002)).toEqual(['u20-2019', 'u17-2019']);
  expect(ids(2023, 'Japan', 2002)).toEqual([]);

  const entry = eligibleYouthWorldCups(2017, 'Japan', 2002)[0];
  expect(entry.fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2017:group:10', '2017-10-08', 'Honduras', 'Japan'],
    ['u17-2017:group:21', '2017-10-11', 'France', 'Japan'],
    ['u17-2017:group:34', '2017-10-14', 'Japan', 'New Caledonia'],
  ]);
});

it('settles India at 90 minutes and reopens all three editions of the normal 2015 age-13 career', () => {
  const career = careerAt(2015, 13, 2017);
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear]))
    .toEqual([['u17-2017', 2002]]);
  const india = playEdition(career, 'u17-2017', [], ['defend', 'attack', 'balanced']);
  const savedIndia = structuredClone(india[0]);
  const book = youthKnockoutProgress(india[0])!;
  expect(book.played).toHaveLength(16);
  expect(india[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(book.played.find(game => game.fixture.number === 50)).toMatchObject({
    fixture: { date: '2017-10-25', home: 'Colombia', away: 'Japan', tie: 'straight-to-penalties' },
    result: { homeRegulation: 1, awayRegulation: 1, homeGoals: 1, awayGoals: 1, homePenalties: 4, awayPenalties: 5 },
  });
  const final = book.played.find(game => game.fixture.number === 52)!;
  expect(final.result).toMatchObject({ homeRegulation: 0, awayRegulation: 0, homePenalties: 5, awayPenalties: 4 });
  expect(final.result.extraTime).toBeUndefined();
  const incorrectTie = structuredClone(india);
  incorrectTie[0].knockout![4].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, incorrectTie)).toBeNull();

  const next = careerAt(2015, 13, 2019);
  const all = playEdition(next, 'u17-2019', playEdition(next, 'u20-2019', india));
  expect(all[0]).toEqual(savedIndia);
  expect(all.map(({ editionId, birthYear }) => [editionId, birthYear]))
    .toEqual([['u17-2017', 2002], ['u20-2019', 2002], ['u17-2019', 2002]]);
  expect(all.reduce((total, run) => total + [...run.rounds, ...run.knockout!].reduce((sum, round) => sum + round.results.length, 0), 0)).toBe(156);
  const bytes = serializeSoccerCareerSave({ ...next, youthInternationals: all });
  const reopened = parseSoccerCareerSave(bytes);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: all, intStats: next.intStats });
  expect(serializeSoccerCareerSave(reopened as Career)).toBe(bytes);
  expect(readYouthInternationalRuns(next, [all[0], all[2], all[1]])).toBeNull();
});

it('keeps Korea in May before India in October in a saved overlapping 2001 cohort', () => {
  const career = careerAt(2017, 16, 2017);
  expect(youthInternationalOptions(career).map(({ edition }) => edition.id)).toEqual(['u20-2017', 'u17-2017']);
  const may = playYouthInternationalRound(career, [], 'u20-2017', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, may, 'u17-2017', 1, 'balanced')).toBeNull();
  const october = playYouthInternationalRound(career, [], 'u17-2017', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, october, 'u20-2017', 1, 'balanced')).toBeNull();
  const korea = playEdition(career, 'u20-2017');
  const earlier = structuredClone(korea[0]);
  const both = playEdition(career, 'u17-2017', korea);
  expect(both[0]).toEqual(earlier);
  expect(readYouthInternationalRuns(career, JSON.parse(JSON.stringify(both)))).toEqual(both);
  expect(readYouthInternationalRuns(career, [both[1], both[0]])).toBeNull();
  expect(readYouthInternationalRuns(career, [may[0], both[1]])).toBeNull();
});
