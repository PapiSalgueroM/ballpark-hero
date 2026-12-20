import { act, cleanup, renderHook, waitFor, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useSoccerGrid } from '@/hooks/useSoccerGrid';
import { GridAnswerReview } from '@/components/game/GridAnswerReview';
import { buildReportContext } from '@/lib/reportContext';
import { gameScreenSummary } from '@/lib/gameScreenSummary';
import { getTodayET } from '@/lib/dateUtils';

const io = vi.hoisted(() => ({ invoke: vi.fn(), insert: vi.fn() }));
vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/lib/fetchSoccerGridPuzzles', () => ({ fetchSoccerGridPuzzles: async () => [] }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: io.invoke }, from: () => ({
    insert: io.insert,
    select: () => {
      const count = Promise.resolve({ count: 2 });
      const query = { eq: () => query, then: count.then.bind(count) };
      return query;
    },
  }) },
}));

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  window.history.replaceState(null, '', '/soccer-grid');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

async function openBoard() {
  const { result, unmount } = renderHook(() => useSoccerGrid());
  await waitFor(() => expect(result.current.isLoadingPool).toBe(false));
  act(() => result.current.setActiveCell(4));
  return { result, unmount };
}

it.each([
  null, {}, { valid: 'false' }, { valid: 1 }, { valid: false, error: 'server response' },
  { valid: false, unverified: 'false' }, { valid: false, reason: {} }, { valid: true, fullName: {} },
  { valid: false, fullName: ' ' }, { valid: true, unverified: true }, { valid: false, exhausted: true },
])('preserves a free retry after an incomplete verdict %j', async data => {
  const { result } = await openBoard();
  io.invoke.mockResolvedValueOnce({ data });
  await act(() => result.current.submitGuess('Private text'));
  expect(result.current.guessesLeft).toBe(15);
  expect(result.current.correctCount).toBe(0);
  expect(result.current.review?.cellIndex).toBe(4);
  expect(result.current.retryGuess).toBeTypeOf('function');
  expect(io.insert).not.toHaveBeenCalled();
  expect(JSON.stringify(localStorage)).not.toContain('Private text');
});

it('retries exactly the submitted pair once and keeps a confirmed goal when popularity writes fail', async () => {
  const { result } = await openBoard();
  io.invoke.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: { valid: true, fullName: 'Cafu' } });
  io.insert.mockRejectedValueOnce(new Error('offline'));
  await act(() => result.current.submitGuess('Cafu'));
  const retry = result.current.retryGuess!;
  expect(result.current.review?.outcome).toBe('unavailable');
  await act(async () => { await Promise.all([retry(), retry()]); });
  expect(io.invoke).toHaveBeenCalledTimes(2);
  expect(io.invoke.mock.calls[0]).toEqual(io.invoke.mock.calls[1]);
  expect(io.insert).toHaveBeenCalledTimes(1);
  expect(result.current.guessesLeft).toBe(14);
  expect(result.current.cells[4].playerName).toBe('Cafu');
  expect(result.current.review).toBeNull();
  expect(result.current.retryGuess).toBeUndefined();
  expect(JSON.parse(localStorage.getItem('soccer-grid-daily-' + getTodayET())!).guesses).toHaveLength(1);
});

it('distinguishes a missing column from an unavailable answer and clears it at the next selection', async () => {
  const { result } = await openBoard();
  const column = result.current.puzzle.cols[1].label;
  io.invoke.mockResolvedValueOnce({ data: { valid: false, reason: 'Name does not satisfy "' + column + '".' } });
  await act(() => result.current.submitGuess('Player'));
  expect(result.current.review?.outcome).toBe('column');
  expect(result.current.retryGuess).toBeUndefined();
  expect(result.current.guessesLeft).toBe(14);
  act(() => result.current.setActiveCell(2));
  expect(result.current.review).toBeNull();
});

it('discards a retry on a change of settings', async () => {
  const { result } = await openBoard();
  io.invoke.mockResolvedValueOnce({ data: null, error: 'offline' });
  await act(() => result.current.submitGuess('Player'));
  expect(result.current.retryGuess).toBeDefined();
  act(() => result.current.setTimerMode(90));
  expect(result.current.review).toBeNull();
  expect(result.current.retryGuess).toBeUndefined();
});

it.each(['deadline', 'unmount'])('ignores delayed decisions after %s even before a timer tick', async boundary => {
  const { result, unmount } = await openBoard();
  const time = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(time);
  act(() => result.current.setTimerMode(40));
  act(() => result.current.setActiveCell(5));
  let release!: (response: unknown) => void;
  io.invoke.mockReturnValue(new Promise(resolve => { release = resolve; }));
  let pending!: Promise<void>;
  act(() => { pending = result.current.submitGuess('Player'); });
  expect(result.current.validating).toBe(true);
  if (boundary === 'deadline') clock.mockReturnValue(time + 40_001);
  else unmount();
  await act(async () => { release({ data: { valid: true, fullName: 'Player' } }); await pending; });
  expect(io.insert).not.toHaveBeenCalled();
  expect(result.current.guessesLeft).toBe(15);
  expect(result.current.correctCount).toBe(0);
  if (boundary === 'deadline') expect(result.current.gameStatus).toBe('complete');
});

it('limits the current review to reports for this game with details enabled', () => {
  const view = render(<GridAnswerReview game="soccer-grid" mode="classic" cellIndex={4} row="Brazilian" column="Milan" outcome="unavailable" />);
  const context = buildReportContext();
  expect(context.gameScreen).toEqual({ mode: 'classic', cell: 5, row: 'Brazilian', column: 'Milan', outcome: 'unavailable' });
  expect(gameScreenSummary('site', context)?.heading).toContain('Classic · Cell 5');
  expect(gameScreenSummary('hockey-grid', context)).toBeNull();
  for (const extra of [{ cell: 10 }, { mode: 'daily' }, { outcome: 'namesakes' }, { row: '<script>' }, { outcome: 'constructor' }]) {
    expect(gameScreenSummary('soccer-grid', { ...context, gameScreen: { ...context.gameScreen as object, ...extra } })).toBeNull();
  }
  expect(buildReportContext({}, 'footer-report-button', true, 'club-manager')).not.toHaveProperty('gameScreen');
  expect(buildReportContext({}, 'game-report-button', false)).not.toHaveProperty('gameScreen');
  view.unmount();
  expect(buildReportContext()).not.toHaveProperty('gameScreen');
});
