import './dailyReload/mocks';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNbaConnections } from '@/hooks/useNbaConnections';
import { useNhlConnections } from '@/hooks/useNhlConnections';
import { nbaConnectionsPuzzles } from '@/data/nbaConnectionsPuzzles';
import { nhlConnectionsPuzzles } from '@/data/nhlConnectionsPuzzles';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { hasPendingSaves } from '@/lib/safeStorage';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

vi.mock('@/lib/fetchNbaConnectionsPuzzles', () => ({
  fetchNbaConnectionsPuzzles: async () => [nbaConnectionsPuzzles[0]],
}));
vi.mock('@/lib/fetchNhlConnectionsPuzzles', () => ({
  fetchNhlConnectionsPuzzles: async () => [nhlConnectionsPuzzles[0]],
}));

const date = '2026-10-05';
const reload = vi.fn();
const sports = [
  { name: 'NBA', slug: 'nba-connections', puzzle: nbaConnectionsPuzzles[0], useConnections: useNbaConnections },
  { name: 'NHL', slug: 'nhl-connections', puzzle: nhlConnectionsPuzzles[0], useConnections: useNhlConnections },
] as const;

beforeEach(() => {
  resetMocks();
  localStorage.clear();
  sessionStorage.clear();
  reload.mockClear();
  vi.stubGlobal('location', { ...window.location, reload });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(date + 'T16:00:00Z'));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function refuseNotes() {
  const original = Storage.prototype.setItem;
  const blocked = new Set<string>();
  const writes: { key: string; bytes: string; refused: boolean }[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    if (key.includes('-connections-notes-v1:')) {
      const refused = blocked.has(key);
      writes.push({ key, bytes, refused });
      if (refused) throw new DOMException('Fixture notes quota', 'QuotaExceededError');
    }
    original.call(this, key, bytes);
  });
  return { blocked, writes };
}

function refresh() {
  let reloaded = false;
  act(() => { reloaded = reloadToRetryChunk(); });
  return reloaded;
}

describe.each(sports)('$name refused notes on app-managed refresh', ({ slug, puzzle, useConnections }) => {
  const key = (mode: 'daily' | 'unlimited') => slug + '-notes-v1:' + mode;
  const players = puzzle.groups.flatMap(group => group.players);
  const resultKey = slug + '-daily-' + date;
  const originalResult = JSON.stringify({ v: 1, date, puzzleIndex: 0, puzzleId: puzzle.id, guesses: [], gameStatus: 'playing' });

  async function mount() {
    const view = renderHook(() => useConnections());
    await act(async () => { await Promise.resolve(); });
    expect(view.result.current.isLoading).toBe(false);
    return view;
  }

  it('retries both held modes before allowing the real app refresh', async () => {
    localStorage.setItem(resultKey, originalResult);
    const { blocked, writes } = refuseNotes();
    const view = await mount();
    const pick = (player: string) => act(() => view.result.current.togglePlayer(player));
    const mode = (name: 'daily' | 'unlimited') => act(() => view.result.current.switchMode(name));
    const daily = key('daily'), unlimited = key('unlimited');
    pick(players[0]);
    const priorDaily = localStorage.getItem(daily);
    blocked.add(daily);
    pick(players[1]);
    expect(view.result.current.selected).toEqual(players.slice(0, 2));
    expect(view.result.current.notesWarning).toBe(true);
    mode('unlimited');
    pick(players[2]);
    const priorUnlimited = localStorage.getItem(unlimited);
    blocked.add(unlimited);
    pick(players[3]);
    expect(view.result.current.selected).toEqual(players.slice(2, 4));
    expect(view.result.current.notesWarning).toBe(true);
    const expectedDaily = writes.find(row => row.key === daily && row.refused)!.bytes;
    const expectedUnlimited = writes.find(row => row.key === unlimited && row.refused)!.bytes;
    writes.length = 0;

    const firstRefresh = refresh();
    if (firstRefresh) {
      view.unmount();
      const reopened = await mount();
      const reopenedDaily = reopened.result.current.selected;
      act(() => reopened.result.current.switchMode('unlimited'));
      throw new Error('App refresh lost refused notes. Daily after reopen: ' + JSON.stringify(reopenedDaily)
        + ', Unlimited after reopen: ' + JSON.stringify(reopened.result.current.selected));
    }
    expect(reload).not.toHaveBeenCalled();
    expect(writes).toEqual([
      { key: daily, bytes: expectedDaily, refused: true },
      { key: unlimited, bytes: expectedUnlimited, refused: true },
    ]);
    expect(localStorage.getItem(daily)).toBe(priorDaily);
    expect(localStorage.getItem(unlimited)).toBe(priorUnlimited);

    blocked.delete(unlimited);
    expect(refresh()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(localStorage.getItem(unlimited)).toBe(expectedUnlimited);
    expect(view.result.current.notesWarning).toBe(false);
    mode('daily');
    expect(view.result.current.notesWarning).toBe(true);
    expect(view.result.current.selected).toEqual(players.slice(0, 2));

    writes.length = 0;
    blocked.delete(daily);
    reload.mockImplementationOnce(() => {
      expect(localStorage.getItem(daily)).toBe(expectedDaily);
      expect(localStorage.getItem(unlimited)).toBe(expectedUnlimited);
    });
    expect(refresh()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([{ key: daily, bytes: expectedDaily, refused: false }]);
    expect(view.result.current.notesWarning).toBe(false);
    expect(hasPendingSaves()).toBe(false);
    expect(localStorage.getItem(resultKey)).toBe(originalResult);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('drops an older refused draft when a newer tab already saved the same scope', async () => {
    const { blocked, writes } = refuseNotes();
    const older = await mount();
    const daily = key('daily');
    act(() => older.result.current.togglePlayer(players[0]));
    const newer = await mount();
    blocked.add(daily);
    act(() => older.result.current.togglePlayer(players[1]));
    expect(hasPendingSaves()).toBe(true);
    blocked.delete(daily);
    act(() => newer.result.current.togglePlayer(players[2]));
    const accepted = localStorage.getItem(daily);
    expect(JSON.parse(accepted!).groups[0]).toEqual([players[0], players[2]]);
    writes.length = 0;

    expect(refresh()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
    expect(localStorage.getItem(daily)).toBe(accepted);
    expect(hasPendingSaves()).toBe(false);

    // A different hold can keep the current page open after this slot moves.
    act(() => older.result.current.togglePlayer(players[3]));
    expect(writes).toEqual([]);
    expect(localStorage.getItem(daily)).toBe(accepted);
    expect(older.result.current.selected).toEqual([players[0], players[2]]);
  });

  it('releases the hold on unmount without retrying a discarded draft', async () => {
    const { blocked, writes } = refuseNotes();
    const view = await mount();
    const daily = key('daily');
    act(() => view.result.current.togglePlayer(players[0]));
    const accepted = localStorage.getItem(daily);
    blocked.add(daily);
    act(() => view.result.current.togglePlayer(players[1]));
    expect(hasPendingSaves()).toBe(true);

    view.unmount();
    expect(hasPendingSaves()).toBe(false);
    writes.length = 0;
    blocked.delete(daily);
    expect(refresh()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
    expect(localStorage.getItem(daily)).toBe(accepted);
  });
});
