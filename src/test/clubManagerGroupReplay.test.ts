import { afterEach, expect, it } from 'vitest';
import {
  engineRegistrations, loadCareer, playerFormImpact, restoreEngineRegistrations,
  startCareer, withWeeklyGroupRules,
} from '@/lib/clubManager';
import { withSeed } from '@/lib/managerHotSeat';
import { openingGroup } from './fixtures/openingScorerReplay';

const registrations = engineRegistrations();
afterEach(() => restoreEngineRegistrations(registrations));

it('keeps a three-opponent archived group separate from the modern 36-club draw at the same seed', () => {
  const seed = 115366;
  const archived = openingGroup('Club Brugge', seed);
  const modern = withSeed(seed, () => startCareer('Club Brugge', 'now', undefined, undefined, undefined, null, {
    championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
    inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
  }));
  expect(archived.uclGroup?.opponents).toHaveLength(3);
  expect(modern.uclGroup).toBeNull();
  expect(modern.worldComps?.ucl?.f).toBe('l36');
  expect(modern.worldComps?.ucl?.clubs).toHaveLength(36);
  expect(modern.worldComps?.ucl?.me).toBe('Club Brugge');
  expect(loadCareer(JSON.stringify(modern))?.worldComps?.ucl).toEqual(modern.worldComps?.ucl);
});

it('restores present-day form after a nested archived replay, including an exception', () => {
  const player = { ...openingGroup('Real Madrid', 116137).squad[0], rating: 78, recentGrades: [80, 82, 91, 90, 94] };
  const rating = () => playerFormImpact(player).matchOvr;
  expect(rating()).toBe(80);
  expect(() => withWeeklyGroupRules(() => {
    expect(withWeeklyGroupRules(rating)).toBe(78);
    expect(rating()).toBe(78);
    throw new Error('interrupted replay');
  })).toThrow('interrupted replay');
  expect(rating()).toBe(80);
});
