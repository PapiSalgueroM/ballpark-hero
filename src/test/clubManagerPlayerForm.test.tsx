import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import {
  SAVE_KEY, clubDefFor, loadCareer, matchStrengthNow, playNextEntry, playerFormImpact, registerLeagueOverrides, saveCareer,
  sellValue, startCareer, startNextSeason, xiFitReport,
} from '@/lib/clubManager';
import { declineScale, retireChance } from '@/lib/clubManagerEras';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { saveFence } from '@/lib/saveFence';

const career = (club = 'Everton') => startCareer(club, 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

it('prices recent performances without compounding changes to permanent value, role or OVR', () => {
  const base = { ...career().squad[0], contractYears: 3, rating: 78, value: 50 };
  const hot = { ...base, recentGrades: [80, 82, 91, 90, 94] };
  const cold = { ...base, recentGrades: [54, 53, 51, 52, 54] };
  expect(playerFormImpact(hot)).toMatchObject({ matchOvr: 80, valuePercent: 30 });
  expect(playerFormImpact(cold)).toMatchObject({ matchOvr: 76, valuePercent: -25 });
  expect([sellValue(base), sellValue(hot), sellValue(cold), sellValue(hot)]).toEqual([45, 58.5, 33.8, 58.5]);
  expect(sellValue({ ...hot, contractYears: 1 })).toBe(26.3);
  expect(hot).toMatchObject({ value: 50, rating: 78, contractYears: 3 });
  for (const recentGrades of [[100, 100], [110, 110, 110], [NaN, 100, 90], [100, 100, 100, 100, 100, 100]]) {
    expect(playerFormImpact({ ...base, recentGrades })).toMatchObject({ matchOvr: 78, valuePercent: 0 });
  }
});

it('shows the same form boost in Squad, the XI preview and match calculations', () => {
  const state = career();
  const warm = { ...state, squad: state.squad.map(p => ({ ...p, recentGrades: [90, 90, 90, 90, 90] })) };
  expect(matchStrengthNow(warm) - matchStrengthNow(state)).toBeCloseTo(2, 8);
  expect(xiFitReport(warm).raw - xiFitReport(state).raw).toBeCloseTo(2, 8);
  const p = warm.squad[0];
  render(<SquadScreen squad={warm.squad} xiIds={warm.xiIds} career={warm} />);
  fireEvent.click(screen.getByText(p.name));
  expect(screen.getByText(`Match OVR ${p.rating + 2} · Base ${p.rating}`)).toBeVisible();
  expect(screen.getByText('Value from form +30%')).toBeVisible();
});

it('starts on the next match in a season-six save and stores only five rated appearances', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const state = career();
  state.season = 6;
  expect(state.squad.every(p => !p.recentGrades)).toBe(true);
  const played = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
  expect(played.squad.some(p => p.recentGrades?.length === 1)).toBe(true);
  for (const p of played.squad) p.recentGrades = [45, 50, 60, 70, 80];
  const next = playNextEntry(played, { skipHalftime: true, noCoach: true }).state;
  const changed = next.squad.find(p => p.recentGrades?.[0] === 50)!;
  expect(changed.recentGrades).toEqual([50, 60, 70, 80, expect.any(Number)]);
  expect(saveCareer(next)).toBe(true);
  const loaded = loadCareer()!.squad.find(p => p.id === changed.id)!;
  expect(playerFormImpact(loaded)).toEqual(playerFormImpact(changed));
  expect(sellValue(loaded)).toBe(sellValue(changed));
});

it('lets elite veterans retain more ability while retirement and position still matter', () => {
  expect(declineScale('GK', 90)).toBeLessThan(declineScale('ST', 90));
  expect(declineScale('ST', 90)).toBeLessThan(declineScale('ST', 84));
  expect(declineScale('ST', 78)).toBe(declineScale('ST'));
  expect(retireChance(42, 92, 'GK')).toBe(1);
  // The same age and random draws over one league season.
  vi.spyOn(Math, 'random').mockReturnValue(0.92);
  const start = career();
  const regular = { ...start.squad[0], age: 39, rating: 75, position: 'ST' as const, potential: 95, contractYears: 4 };
  const summer = (rating: number) => startNextSeason({ ...start, inSeasonRatings: undefined,
    squad: [{ ...regular, rating }, ...start.squad.slice(1)] }).squad.find(p => p.id === regular.id)!;
  const star = summer(89);
  expect(star.age).toBe(40);
  expect(star.rating).toBeGreaterThan(80);
  expect(89 - star.rating).toBeLessThan(75 - summer(75).rating);
});

it('funds promotion to the Premier League and sets the new league target from squad strength', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.62);
  const start = career('Norwich City');
  start.budget = 0;
  start.table = start.table.map((row, i) => ({ ...row, pts: row.club === start.clubName ? 120 : 90 - i }));
  start.pendingSummary = { season: start.season, club: start.clubName, position: 1 } as NonNullable<typeof start.pendingSummary>;
  const quote = summerFinanceQuote(start, 1)!;
  expect(quote.division).toBe('Premier League');
  expect(quote.divisionSupport).toBeGreaterThan(0);
  expect(quote.allocation).toBeGreaterThan(clubDefFor(start.clubName).budget * 1.7);
  const promoted = startNextSeason(start);
  expect(promoted.summerBudget).toMatchObject({ divisionSupport: quote.divisionSupport, allocation: quote.allocation, opening: quote.opening });
  expect(promoted.boardObjectives?.find(o => o.id === 'league')?.target).toBe(17);
  const strong = career('Norwich City');
  strong.table = start.table;
  strong.pendingSummary = start.pendingSummary;
  strong.squad = strong.squad.map(p => ({ ...p, rating: 94, age: 25, contractYears: 4 }));
  const contender = startNextSeason(strong);
  expect(contender.summerBudget?.squadRank).toBe(1);
  expect(contender.boardObjectives?.find(o => o.id === 'league')?.target).toBe(1);
});
