import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2026 } from '@/data/soccerYouthWorldCupU172026';
import type { YouthWorldCupGroupId, YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns, youthInternationalOptions,
  youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawU17WorldCupKnockout, drawU17WorldCupKnockout2025 } from '@/lib/soccerYouthWorldCupU17Knockout';

const stages = ['round-of-32', 'round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };

function italyCareer(start: 2025 | 2026) {
  return {
    ...initCareer('Italy Qatar Youth Run', 'Italy', 'ST', String(start), stats, 61, start, FALLBACK_CLUBS),
    playedMatchArchive: { worldId: '00000000000000000000000000000156', events: [] },
  };
}

function playCup(career: ReturnType<typeof italyCareer>, id: YouthWorldCupId, previous: YouthInternationalRun[] = []) {
  let runs = previous;
  const tactics = ['defend', 'attack', 'balanced'] as const;
  for (const [index, tactic] of tactics.entries()) runs = playYouthInternationalRound(career, runs, id, index + 1, tactic)!;
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, id, stage, 'balanced')!;
  return runs;
}

it('registers the final 2026 field including the Dominican Republic in the original Group J slot', () => {
  const fixtures = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2026);
  expect(new Set(YOUTH_WORLD_CUP_U17_2026.groups.flatMap(group => group.teams)).size).toBe(48);
  expect(fixtures.map(row => row.id)).toEqual(Array.from({ length: 72 }, (_, index) => 'u17-2026:group:' + (index + 1)));
  const entry = (nation: string, year: number) => eligibleYouthWorldCups(2026, nation, year);
  expect(entry('Italy', 2008)).toEqual([]);
  expect(entry('Italy', 2009)).toHaveLength(1);
  expect(entry('Italy', 2011)).toHaveLength(1);
  expect(entry('Italy', 2012)).toEqual([]);
  expect(entry('USA', 2010)).toEqual([]);
  expect(entry('Dominican Republic', 2010)[0].group).toBe('J');
  expect(entry('Dominican Republic', 2010)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2026:group:19', '2026-11-21', 'Dominican Republic', 'Montenegro'],
    ['u17-2026:group:43', '2026-11-24', 'Dominican Republic', 'Chile'],
    ['u17-2026:group:67', '2026-11-27', 'Algeria', 'Dominican Republic'],
  ]);
  expect(entry('Italy', 2010)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2026:group:9', '2026-11-20', 'Italy', 'Jamaica'],
    ['u17-2026:group:33', '2026-11-23', 'Italy', 'Ivory Coast'],
    ['u17-2026:group:57', '2026-11-26', 'Uzbekistan', 'Italy'],
  ]);
});

it('matches the official 2026 performance seeds and all 32 knockout fixtures', () => {
  const seeds = (entries: readonly (readonly [YouthWorldCupGroupId, string])[]) => entries.map(([group, nation]) => ({ group, nation }));
  const ranks = {
    editionId: 'u17-2026' as const,
    rankedWinners: seeds([
      ['H', 'Spain'], ['B', 'South Korea'], ['E', 'Italy'], ['G', 'Mali'], ['A', 'Greece'], ['I', 'Brazil'],
      ['L', 'Serbia'], ['F', 'Croatia'], ['K', 'Mexico'], ['D', 'France'], ['J', 'Chile'], ['C', 'Australia'],
    ]),
    rankedRunnersUp: seeds([
      ['K', 'Venezuela'], ['G', 'Belgium'], ['A', 'Egypt'], ['I', 'Ireland'], ['E', 'Ivory Coast'], ['L', 'Colombia'],
      ['D', 'Saudi Arabia'], ['J', 'Algeria'], ['F', 'Senegal'], ['H', 'Morocco'], ['B', 'Uganda'], ['C', 'Argentina'],
    ]),
    rankedThirds: seeds([
      ['D', 'Uruguay'], ['H', 'China'], ['C', 'Mozambique'], ['B', 'Ecuador'],
      ['J', 'Dominican Republic'], ['F', 'Tajikistan'], ['L', 'Japan'], ['E', 'Uzbekistan'],
    ]),
  };
  const bracket = drawU17WorldCupKnockout(ranks, {
    73: 'Spain', 74: 'Japan', 75: 'Italy', 76: 'Mali',
    77: 'Greece', 78: 'Brazil', 79: 'Serbia', 80: 'Croatia',
    81: 'Argentina', 82: 'France', 83: 'Morocco', 84: 'Senegal',
    85: 'Venezuela', 86: 'Belgium', 87: 'Colombia', 88: 'Ireland',
    89: 'Spain', 90: 'Japan', 91: 'Italy', 92: 'Mali',
    93: 'Senegal', 94: 'Brazil', 95: 'France', 96: 'Argentina',
    97: 'Spain', 98: 'France', 99: 'Italy', 100: 'Senegal',
    101: 'Spain', 102: 'Italy',
  });
  expect(bracket?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [73, '2026-11-30', 'Spain', 'Uzbekistan'],
    [74, '2026-12-01', 'South Korea', 'Japan'],
    [75, '2026-11-30', 'Italy', 'Tajikistan'],
    [76, '2026-12-01', 'Mali', 'Dominican Republic'],
    [77, '2026-12-01', 'Greece', 'Ecuador'],
    [78, '2026-11-30', 'Brazil', 'Mozambique'],
    [79, '2026-12-01', 'Serbia', 'China'],
    [80, '2026-11-30', 'Croatia', 'Uruguay'],
    [81, '2026-11-30', 'Mexico', 'Argentina'],
    [82, '2026-12-01', 'France', 'Uganda'],
    [83, '2026-11-30', 'Chile', 'Morocco'],
    [84, '2026-12-01', 'Australia', 'Senegal'],
    [85, '2026-12-01', 'Venezuela', 'Algeria'],
    [86, '2026-11-30', 'Belgium', 'Saudi Arabia'],
    [87, '2026-12-01', 'Egypt', 'Colombia'],
    [88, '2026-11-30', 'Ireland', 'Ivory Coast'],
    [89, '2026-12-03', 'Spain', 'Ireland'],
    [90, '2026-12-04', 'Japan', 'Colombia'],
    [91, '2026-12-03', 'Italy', 'Belgium'],
    [92, '2026-12-04', 'Mali', 'Venezuela'],
    [93, '2026-12-04', 'Greece', 'Senegal'],
    [94, '2026-12-03', 'Brazil', 'Morocco'],
    [95, '2026-12-04', 'Serbia', 'France'],
    [96, '2026-12-03', 'Croatia', 'Argentina'],
    [97, '2026-12-07', 'Spain', 'Argentina'],
    [98, '2026-12-07', 'Japan', 'France'],
    [99, '2026-12-07', 'Italy', 'Brazil'],
    [100, '2026-12-07', 'Mali', 'Senegal'],
    [101, '2026-12-10', 'Spain', 'Senegal'],
    [102, '2026-12-10', 'France', 'Italy'],
    [103, '2026-12-13', 'Senegal', 'France'],
    [104, '2026-12-13', 'Spain', 'Italy'],
  ]);
  expect(drawU17WorldCupKnockout(ranks, { 104: 'Italy' })).toBeNull();
  expect(drawU17WorldCupKnockout2025(ranks)).toBeNull();

  // Swap the two third-place seeds to put Spain and China in the same first-round slot.
  const shifted = [...ranks.rankedThirds];
  [shifted[1], shifted[7]] = [shifted[7], shifted[1]];
  const rematchControl = drawU17WorldCupKnockout({ ...ranks, rankedThirds: shifted });
  expect(rematchControl?.[0]).toMatchObject({ number: 73, home: 'Spain', away: 'Japan' });
  expect(rematchControl?.some(row => row.home === 'Spain' && row.away === 'China')).toBe(false);
});

it('plays a normal 2026 Italy start and rejects extra time at the tied final', () => {
  const career = italyCareer(2026);
  expect(career.seasons[0]).toMatchObject({ year: 2026, age: 16 });
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u17-2026', 2010]]);
  const runs = playCup(career, 'u17-2026');
  const first = runs[0];
  const book = youthKnockoutProgress(first)!;
  expect(first.rounds.flatMap(round => round.results)).toHaveLength(72);
  expect(book.played).toHaveLength(32);
  expect(book.played.find(({ fixture }) => fixture.number === 104)).toMatchObject({
    fixture: { date: '2026-12-13', home: 'Italy', away: 'Tajikistan' },
    result: { homeRegulation: 0, awayRegulation: 0, homePenalties: 4, awayPenalties: 5 },
  });
  expect(book.winner).toBe('Tajikistan');
  const changed = structuredClone(runs);
  changed[0].knockout!.at(-1)!.results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, changed)).toBeNull();
});

it('retains an exact 2025 Italy campaign when the same eligible career plays Qatar again', () => {
  const start = italyCareer(2025);
  const earlier = playCup(start, 'u17-2025');
  const original = serializeSoccerCareerSave({ ...start, youthInternationals: earlier });
  const restored = parseSoccerCareerSave(original) as ReturnType<typeof italyCareer>;
  expect(isSoccerCareerSave(restored)).toBe(true);
  expect(serializeSoccerCareerSave(restored)).toBe(original);
  expect(earlier[0].rounds.map(round => round.results.find(row => row.playerGoals !== undefined)?.id))
    .toEqual(['u17-2025:A:1:1', 'u17-2025:A:2:2', 'u17-2025:A:3:2']);
  expect(youthKnockoutProgress(earlier[0])?.played.find(({ fixture }) => fixture.number === 103)).toMatchObject({
    fixture: { date: '2025-11-27', home: 'Italy', away: 'Egypt' },
    result: { homeGoals: 2, awayGoals: 1 },
  });

  const next = { ...restored, age: 17, phase: 'playing' as const, seasons: [...restored.seasons, { ...restored.seasons[0], year: 2026, age: 17 }] };
  expect(youthInternationalOptions(next).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u17-2026', 2009]]);
  const both = playCup(next, 'u17-2026', restored.youthInternationals!);
  expect(both[0]).toEqual(earlier[0]);
  expect(both.map(({ editionId, birthYear }) => [editionId, birthYear])).toEqual([['u17-2025', 2009], ['u17-2026', 2009]]);
  const raw = serializeSoccerCareerSave({ ...next, youthInternationals: both });
  const reopened = parseSoccerCareerSave(raw) as typeof next;
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: both, intStats: start.intStats });
  expect(serializeSoccerCareerSave(reopened)).toBe(raw);
  expect(readYouthInternationalRuns(next, [both[1], both[0]])).toBeNull();
});
