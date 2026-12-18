import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useNflConnect4 } from '@/hooks/useNflConnect4';
import { mergeLocalNames, normalizeName } from '@/lib/playerSearch';
import { nflRecordMatch, recordNames } from '@/lib/nflConnect4Records';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('finds Burrow by surname offline, deduplicates and excludes used names', () => {
  const results = mergeLocalNames([], recordNames, 'burr', new Set());
  expect(results.map(p => p.name)).toEqual(['Joe Burrow']);
  expect(mergeLocalNames(results, recordNames, 'joe bur', new Set())).toEqual(results);
  expect(mergeLocalNames([], recordNames, 'burr', new Set(['joe burrow']))).toEqual([]);
});

it('checks both clues and plays the actual New School board offline', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const request = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', request);
  const { result } = renderHook(() => useNflConnect4());
  expect(result.current.board.id).toBe('modern-1');
  act(() => result.current.selectColumn(3));
  await act(async () => { await result.current.submitPlayer('joe burrow'); });
  expect(result.current.grid[5][3]).toMatchObject({ playerName: 'Joe Burrow' });
  expect(request).not.toHaveBeenCalled();
  act(() => result.current.selectColumn(0));
  await act(async () => { await result.current.submitPlayer('Patrick Mahomes'); });
  expect(result.current.grid[5][0]).toBeNull();
  expect(result.current.validationError).toContain("Couldn't verify");
  expect(request).toHaveBeenCalledOnce();
  expect(nflRecordMatch(normalizeName('Joe Burrow'), 'Bengals', 'Super Bowl Champion')).toBeNull();
  expect(nflRecordMatch('joe burrow', 'Bengals', '4,000-Yard Passing Season')).toBe('Joe Burrow');
  expect(nflRecordMatch('joe burrow', 'Pro Bowler', 'Bengals')).toBe('Joe Burrow');
});
