import { lazy, Suspense } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { farewellLoaded, revealFarewell } from './usBoardFarewell';

const key = 'replay-farewell';
afterEach(() => {
  cleanup();
  localStorage.removeItem(key);
  vi.restoreAllMocks();
});

it('captures the fallback even with a warm import, then renders the real banner without a save or draw', async () => {
  const actual = await vi.importActual<typeof import('@/components/career/FarewellCard')>('@/components/career/FarewellCard');
  const chunk = import('@/components/career/FarewellCard');
  const Banner = lazy(async () => ({ default: (await chunk).FarewellSeasonBanner }));
  const year = 2033;
  const save = JSON.stringify({ phase: 'season', c: { year, retirement: { farewellYear: year } } });
  localStorage.setItem(key, save);
  const random = vi.spyOn(Math, 'random');
  const { container } = render(
    <Suspense fallback={<span>Loading</span>}><Banner year={year} /></Suspense>
  );
  // Force the hosted failure order. The real import has already finished
  // when the walker captures the first paint.
  await act(async () => { await farewellLoaded; });
  expect(container.innerHTML).toBe('<span>Loading</span>');
  const draws = random.mock.calls.length;
  await revealFarewell(key);
  expect((await chunk).FarewellSeasonBanner).toBe(actual.FarewellSeasonBanner);
  expect(container.textContent).toContain('🎤 Farewell season, 2033');
  expect(container.textContent).not.toContain('Loading');
  expect(localStorage.getItem(key)).toBe(save);
  expect(random).toHaveBeenCalledTimes(draws);
});
