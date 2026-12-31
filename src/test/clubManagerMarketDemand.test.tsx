import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as engine from '@/lib/clubManager';
import { marketForMe } from '@/lib/clubManagerDifficulty';
import { useClubManager } from '@/hooks/useClubManager';

vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordCompletion: vi.fn(), recordStreakDay: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('does no listing work on a matchday until requested, then shares the exact priced list until the career changes', async () => {
  const list = vi.spyOn(engine, 'marketForScreen');
  const { result, rerender } = renderHook(() => useClubManager());
  await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
  act(() => result.current.chooseClub('Everton'));
  act(() => result.current.confirmClub(undefined, undefined, undefined, null, { level: 'legend' }));
  expect(result.current.phase).toBe('hub');
  for (let i = 0; i < 12 && result.current.phase !== 'matchResult'; i++) {
    act(() => { result.current.quickPlay(); });
  }
  expect(result.current.phase).toBe('matchResult');
  act(() => { result.current.continueFromReport(); });
  expect(list).not.toHaveBeenCalled();
  const first = result.current.market;
  expect(first.length).toBeGreaterThan(100);
  expect(list).toHaveBeenCalledTimes(1);
  expect(first).toEqual(marketForMe(result.current.career!, list.mock.results[0].value));
  rerender();
  expect(result.current.market).toBe(first);
  expect(list).toHaveBeenCalledTimes(1);
  act(() => { result.current.quickPlay(); });
  expect(list).toHaveBeenCalledTimes(1);
  expect(result.current.market).not.toBe(first);
  expect(list).toHaveBeenCalledTimes(2);
  expect(list).toHaveBeenLastCalledWith(result.current.career);
});
