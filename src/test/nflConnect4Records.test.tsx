import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useNflConnect4 } from '@/hooks/useNflConnect4';
import { mergeLocalNames, normalizeName } from '@/lib/playerSearch';
import { buildReportContext } from '@/lib/reportContext';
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

it('only attaches a known name and the refused turn, even when the checker echoes input', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ valid: false, reason: 'Private checker message' }),
  }));
  const { result } = renderHook(() => useNflConnect4());
  act(() => result.current.skipTurn());
  act(() => result.current.selectColumn(0));
  await act(async () => { await result.current.submitPlayer('Joe Burrow'); });
  const move = result.current.refusedMove;
  expect(move).toEqual({ turn: 2, team: 'blue', player: 'Joe Burrow', outcome: 'rejected',
    column: result.current.board.columnAttributes[0], row: result.current.board.rowAttributes[5] });
  expect(buildReportContext({ refusedMove: move }, 'game-report-button', false)).not.toHaveProperty('refusedMove');
  await act(async () => { await result.current.submitPlayer('Private typed text'); });
  const context = buildReportContext({ refusedMove: result.current.refusedMove });
  expect(context.refusedMove).toMatchObject({ turn: 2, team: 'blue', outcome: 'rejected' });
  expect(JSON.stringify(context)).not.toContain('Private');
  act(() => result.current.selectColumn(3));
  expect(result.current.refusedMove).toBeUndefined();
  await act(async () => { await result.current.submitPlayer('Joe Burrow'); });
  act(() => result.current.selectColumn(0));
  await act(async () => { await result.current.submitPlayer('Joe Burrow'); });
  expect(result.current.refusedMove).toMatchObject({ outcome: 'duplicate', turn: 3, team: 'red' });
  act(() => result.current.resetGame());
  expect(result.current.refusedMove).toBeUndefined();
});
