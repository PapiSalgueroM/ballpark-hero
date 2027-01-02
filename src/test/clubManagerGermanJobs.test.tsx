import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { useClubManager } from '@/hooks/useClubManager';
import { GermanPromotionRace } from '@/components/club-manager/GermanPromotionRace';
import { SAVE_KEY, ERA_LEAGUES, loadCareer, registerLeagueOverrides, startCareer, trimCareer } from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { germanChallengers, germanMembership } from '@/lib/clubManagerGermanMembership';
import { swapClubs } from '@/lib/clubManagerWorldEdit';
import { saveFence } from '@/lib/saveFence';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
}));
const options = { historicalGermanPyramid: 1, historicalGermanTier: 1 } as const;
const reset = () => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
};
beforeAll(async () => { await ensureEraRosters('era2015'); });
beforeEach(reset);
afterEach(reset);

it.each([2005, 2010, 2015, 2020])('admits only the original 36 German clubs in a %i exchange', year => {
  const top = 'bundesliga' + year;
  const league = ERA_LEAGUES['era' + year].find(l => l.id === top)!;
  const a = [...league.clubs];
  const second = 'zweite' + year;
  const b = [...germanChallengers(year)!];
  [a[5], b[9]] = [b[9], a[5]];
  const valid = { [top]: a, [second]: b };
  expect(germanMembership(valid, year, league.clubs)).toEqual(valid);
  expect(germanMembership({ [top]: a }, year, league.clubs)).toBeNull();
  expect(germanMembership({ ...valid, extra: [] }, year, league.clubs)).toBeNull();
  for (const name of ['Arsenal', b[5], a[0], 'Unknown']) {
    const edited = [...a];
    edited[5] = name;
    expect(germanMembership({ ...valid, [top]: edited }, year, league.clubs)).toBeNull();
  }
});

it('enables the connected divisions on a new historical manager slot and preserves the marker', async () => {
  const { result } = renderHook(() => useClubManager());
  await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
  act(() => result.current.chooseClub('Darmstadt'));
  act(() => result.current.confirmClub('era2015'));
  await waitFor(() => expect(result.current.phase).toBe('hub'));
  const state = result.current.career!;
  expect(state.eraId).toBe('era2015');
  expect(state.historicalGermanPyramid).toBe(1);
  expect(loadCareer()?.historicalGermanPyramid).toBe(1);
  expect(state.bundesligaPlayoffRules).toBeUndefined();
  const view = render(<GermanPromotionRace career={state} />);
  expect(screen.getByText(/Away goals break a tie/)).toBeTruthy();
  view.rerender(<GermanPromotionRace career={{ ...state, season: 7 }} />);
  expect(screen.getByText(/Away goals don’t count/)).toBeTruthy();
});

it('leaves edited fields, existing seasons, challenges and present-day saves unlinked', () => {
  const edit = swapClubs(null, 'Arsenal', 'Bayern Munich', 'era2015')!;
  const make = (era: string, opts = {}, change?: typeof edit) => startCareer('Bayern Munich', era, undefined, undefined,
    undefined, change, opts);
  for (const s of [make('era2015'), make('era2015', { historicalGermanTier: 1 }), make('era2015', options, edit),
    make('era2015', { ...options, noWorldComps: true }), make('now', options)]) {
    expect(s.historicalGermanPyramid).toBeUndefined();
    expect(loadCareer(JSON.stringify(trimCareer(s)))?.historicalGermanPyramid).toBeUndefined();
  }
});
