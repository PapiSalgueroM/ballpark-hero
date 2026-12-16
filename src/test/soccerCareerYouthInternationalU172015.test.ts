import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2015 } from '@/data/soccerYouthWorldCupU172015';
import type { YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns, youthInternationalOptions,
  youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;

function openCareer(nationality: string) {
  return {
    ...initCareer('Chile 2015 Youth Run', nationality, 'ST', '2015-19', {
      pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
    }, 61, 2015, FALLBACK_CLUBS),
    playedMatchArchive: { worldId: '00000000000000000000000000000173', events: [] },
  };
}

function playCup(career: ReturnType<typeof openCareer>, id: YouthWorldCupId) {
  let runs: YouthInternationalRun[] = [];
  const tactics = ['defend', 'attack', 'balanced'] as const;
  for (const [index, tactic] of tactics.entries()) runs = playYouthInternationalRound(career, runs, id, index + 1, tactic)!;
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, id, stage, 'balanced')!;
  return runs;
}

it('opens the final field for the verified cohort with numbered Chile fixtures', () => {
  expect(YOUTH_WORLD_CUP_U17_2015.groups.map(({ teams }) => teams)).toEqual([
    ['Chile', 'Croatia', 'Nigeria', 'USA'], ['England', 'Guinea', 'Brazil', 'South Korea'],
    ['Australia', 'Germany', 'Mexico', 'Argentina'], ['Belgium', 'Mali', 'Honduras', 'Ecuador'],
    ['South Africa', 'Costa Rica', 'North Korea', 'Russia'], ['New Zealand', 'France', 'Syria', 'Paraguay'],
  ]);
  const entries = (nation: string, year: number) => eligibleYouthWorldCups(2015, nation, year);
  expect(entries('Chile', 1997)).toEqual([]);
  expect(entries('Chile', 1998)).toHaveLength(1);
  expect(entries('Chile', 2002)).toHaveLength(1);
  expect(entries('Chile', 2016)).toEqual([]);
  expect(entries('Japan', 1999)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2015).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u17-2015:group:' + (index + 1)),
  );
  expect(entries('Chile', 1999)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2015:group:3', '2015-10-17', 'Chile', 'Croatia'],
    ['u17-2015:group:15', '2015-10-20', 'Chile', 'Nigeria'],
    ['u17-2015:group:27', '2015-10-23', 'USA', 'Chile'],
  ]);
});

it('resolves the published knockout slots through the official final side order', () => {
  const slots = drawHistoricalYouthWorldCupKnockout('u17-2015', [
    { group: 'A', teams: ['Nigeria', 'Croatia', 'Chile', 'USA'] },
    { group: 'B', teams: ['South Korea', 'Brazil', 'England', 'Guinea'] },
    { group: 'C', teams: ['Mexico', 'Germany', 'Australia', 'Argentina'] },
    { group: 'D', teams: ['Mali', 'Ecuador', 'Belgium', 'Honduras'] },
    { group: 'E', teams: ['Russia', 'Costa Rica', 'North Korea', 'South Africa'] },
    { group: 'F', teams: ['France', 'New Zealand', 'Paraguay', 'Syria'] },
  ], ['A', 'C', 'D', 'E'], {
    37: 'Brazil', 38: 'Mexico', 39: 'Nigeria', 40: 'Belgium', 41: 'Croatia', 42: 'Mali', 43: 'Ecuador', 44: 'Costa Rica',
    45: 'Nigeria', 46: 'Mali', 47: 'Mexico', 48: 'Belgium', 49: 'Mali', 50: 'Nigeria',
  });
  expect(slots?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [37, '2015-10-28', 'Brazil', 'New Zealand'], [38, '2015-10-28', 'Mexico', 'Chile'],
    [39, '2015-10-28', 'Nigeria', 'Australia'], [40, '2015-10-28', 'South Korea', 'Belgium'],
    [41, '2015-10-29', 'Croatia', 'Germany'], [42, '2015-10-29', 'Mali', 'North Korea'],
    [43, '2015-10-29', 'Russia', 'Ecuador'], [44, '2015-10-29', 'France', 'Costa Rica'],
    [45, '2015-11-01', 'Brazil', 'Nigeria'], [46, '2015-11-01', 'Croatia', 'Mali'],
    [47, '2015-11-02', 'Ecuador', 'Mexico'], [48, '2015-11-02', 'Belgium', 'Costa Rica'],
    [49, '2015-11-05', 'Mali', 'Belgium'], [50, '2015-11-05', 'Mexico', 'Nigeria'],
    [51, '2015-11-08', 'Belgium', 'Mexico'], [52, '2015-11-08', 'Mali', 'Nigeria'],
  ]);
  expect(slots?.every(slot => slot.tie === 'straight-to-penalties')).toBe(true);
});

it('plays a normal 2015 Chile career through the final and rejects invented extra time', () => {
  const career = openCareer('Chile');
  expect(career.seasons[0]).toMatchObject({ year: 2015, age: 16 });
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u17-2015', 1999]]);
  const chile = playCup(career, 'u17-2015');
  const book = youthKnockoutProgress(chile[0])!;
  expect(chile[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(book.played).toHaveLength(16);
  expect(book.played.find(({ fixture }) => fixture.number === 39)).toMatchObject({
    fixture: { date: '2015-10-28', home: 'Chile', away: 'Russia' },
    result: { homeRegulation: 0, awayRegulation: 0, homePenalties: 5, awayPenalties: 4 },
  });
  expect(book.played.find(({ fixture }) => fixture.number === 51)).toMatchObject({
    result: { homeRegulation: 1, awayRegulation: 1, homePenalties: 5, awayPenalties: 4 },
  });
  expect(book.played.find(({ fixture }) => fixture.number === 52)).toMatchObject({
    fixture: { date: '2015-11-08', home: 'North Korea', away: 'Chile' },
    result: { homeRegulation: 0, awayRegulation: 0, homePenalties: 5, awayPenalties: 4 },
  });
  for (const number of [39, 51, 52]) {
    const changed = structuredClone(chile);
    changed[0].knockout!.flatMap(round => round.results).find(result => result.number === number)!.extraTime = true;
    expect(readYouthInternationalRuns(career, changed)).toBeNull();
  }
  const raw = serializeSoccerCareerSave({ ...career, youthInternationals: chile });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: chile, intStats: career.intStats });
  expect(serializeSoccerCareerSave(reopened as typeof career)).toBe(raw);
});

it('keeps either valid USA path and rejects a forged archive with both finals', () => {
  const career = openCareer('USA');
  const october = playYouthInternationalRound(career, [], 'u17-2015', 1, 'balanced')!;
  expect(readYouthInternationalRuns(career, october)).toEqual(october);
  expect(playYouthInternationalRound(career, october, 'u20-2015', 1, 'balanced')).toBeNull();
  const mayOpening = playYouthInternationalRound(career, [], 'u20-2015', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, mayOpening, 'u17-2015', 1, 'balanced')).toBeNull();

  const may = playCup(career, 'u20-2015');
  const saved = { ...career, youthInternationals: may };
  const before = serializeSoccerCareerSave(saved);
  expect(youthKnockoutProgress(may[0])?.winner).toBeDefined();
  expect(playYouthInternationalRound(career, may, 'u17-2015', 1, 'balanced')).toBeNull();
  expect(readYouthInternationalRuns(career, [...may, ...october])).toBeNull();
  expect(readYouthInternationalRuns(career, [...october, ...may])).toBeNull();
  expect(serializeSoccerCareerSave(saved)).toBe(before);
  const reopened = parseSoccerCareerSave(before) as typeof saved;
  expect(readYouthInternationalRuns(reopened, reopened.youthInternationals)).toEqual(may);
  expect(serializeSoccerCareerSave(reopened)).toBe(before);
});
