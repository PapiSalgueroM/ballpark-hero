import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNbaSharedSeason } from '@/hooks/useNbaSharedSeason';
import { advanceNbaSharedSeason, createNbaSharedSeason } from '@/lib/nbaSharedSeason';
import { advanceNbaSharedSeasonWithEvents } from '@/lib/nbaSharedSeasonEvents';
import { commitNbaSharedSeason, loadNbaSharedSeason, NbaSharedSeasonConflict } from '@/lib/nbaSharedSeasonSave';
import { nbaSharedRoundWindows } from '@/lib/nbaSharedCalendar';

vi.mock('@/lib/nbaSharedSeasonSave', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/nbaSharedSeasonSave')>(),
  commitNbaSharedSeason: vi.fn(),
  loadNbaSharedSeason: vi.fn(),
}));

const load = vi.mocked(loadNbaSharedSeason);
const save = vi.mocked(commitNbaSharedSeason);
const openingSeason = () => createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });

beforeEach(() => {
  load.mockReset();
  save.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('NBA Shared Season notifications', () => {
  it('loads and refreshes on focus when the browser denies the channel', async () => {
    const initial = openingSeason();
    const latest = { ...initial, revision: initial.revision + 1 };
    load.mockResolvedValueOnce(initial).mockResolvedValueOnce(latest);
    vi.stubGlobal('BroadcastChannel', class {
      constructor() { throw new DOMException('Channel denied', 'SecurityError'); }
    });

    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current).toMatchObject({ world: initial, error: null, pending: false }));

    await act(async () => { window.dispatchEvent(new Event('focus')); });
    expect(result.current).toMatchObject({ world: latest, error: null, pending: false });
  });

  it('reports the saved revision when the notification is refused', async () => {
    const initial = openingSeason();
    const committed = { ...initial, revision: initial.revision + 1 };
    const postMessage = vi.fn(() => { throw new DOMException('Channel closed', 'InvalidStateError'); });
    vi.stubGlobal('BroadcastChannel', class {
      postMessage = postMessage;
      close() {}
    });
    load.mockResolvedValue(initial);
    save.mockResolvedValue(committed);
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    const change = () => committed;
    await act(async () => { await expect(result.current.commit(change)).resolves.toBe(true); });
    expect(save).toHaveBeenCalledWith(initial, change, 1);
    expect(postMessage).toHaveBeenCalledWith(committed.revision);
    expect(result.current).toMatchObject({ world: committed, error: null, pending: false });
  });

  it('refreshes a tab on the same world channel without reloading the other slot', async () => {
    const first = openingSeason();
    const second = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219, slot: 2 });
    let savedSecond = second;
    const notified = vi.fn();
    const channels = new Set<ScopedChannel>();
    class ScopedChannel {
      onmessage?: () => void;
      constructor(readonly name: string) { channels.add(this); }
      postMessage(revision: number) {
        notified(this.name, revision);
        for (const peer of channels) if (peer !== this && peer.name === this.name) peer.onmessage?.();
      }
      close() { channels.delete(this); }
    }
    vi.stubGlobal('BroadcastChannel', ScopedChannel);
    load.mockImplementation(async slot => slot === 2 ? savedSecond : first);
    save.mockImplementation(async (expected, change, slot) => {
      expect(slot).toBe(2);
      expect(expected).toBe(savedSecond);
      savedSecond = { ...change(savedSecond)!, revision: savedSecond.revision + 1 };
      return savedSecond;
    });

    const legacy = renderHook(() => useNbaSharedSeason());
    const actor = renderHook(() => useNbaSharedSeason(2));
    const peer = renderHook(() => useNbaSharedSeason(2));
    await waitFor(() => {
      expect(legacy.result.current.world).toBe(first);
      expect(actor.result.current.world).toBe(second);
      expect(peer.result.current.world).toBe(second);
    });
    expect([...channels].map(channel => channel.name)).toEqual([
      'dukb-nba-shared-season', 'dukb-nba-shared-season:slot-2', 'dukb-nba-shared-season:slot-2',
    ]);
    await act(async () => {
      await expect(actor.result.current.commit(world => world && advanceNbaSharedSeason(world))).resolves.toBe(true);
    });
    await waitFor(() => expect(peer.result.current.world).toBe(savedSecond));
    expect(notified).toHaveBeenCalledExactlyOnceWith('dukb-nba-shared-season:slot-2', 1);
    expect(load.mock.calls.map(([slot]) => slot)).toEqual([1, 2, 2, 2]);
    expect(savedSecond.league.round).toBe(2);
    expect(legacy.result.current.world).toBe(first);
    expect(legacy.result.current.world?.league.round).toBe(1);
  });

  it('reports a genuine transaction failure and keeps the prior season', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    load.mockResolvedValue(initial);
    save.mockRejectedValue(new DOMException('Storage quota exhausted', 'QuotaExceededError'));
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    await act(async () => { await expect(result.current.commit(() => initial)).resolves.toBe(false); });
    expect(result.current).toMatchObject({
      world: initial,
      error: 'The change could not be saved. Your previous season is safe. Try the action again.',
      pending: false,
    });
  });

  it('reopens the latest season when the transaction rejects a stale revision', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    const latest = { ...initial, revision: initial.revision + 1 };
    const conflict = new NbaSharedSeasonConflict();
    load.mockResolvedValueOnce(initial).mockResolvedValueOnce(latest);
    save.mockRejectedValue(conflict);
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    await act(async () => { await expect(result.current.commit(() => initial)).resolves.toBe(false); });
    expect(result.current).toMatchObject({ world: latest, error: conflict.message, pending: false });
  });

  it('keeps the committed batch when a later write is refused and resumes the same season', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    let stored = initial;
    let attempts = 0;
    load.mockResolvedValue(initial);
    save.mockImplementation(async (expected, change) => {
      expect(expected).toBe(stored);
      attempts++;
      if (attempts === 2) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      stored = { ...change(stored)!, revision: stored.revision + 1 };
      return stored;
    });
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    await act(async () => { await expect(result.current.simulateRegularSeason('career')).resolves.toBe(false); });
    expect(result.current.world).toBe(stored);
    expect(stored.league.round).toBe(6);
    expect(stored.matchEvents).toHaveLength(10);
    expect(result.current.error).toContain('round 5');

    await act(async () => { await expect(result.current.simulateRegularSeason('career')).resolves.toBe(true); });
    expect(stored.revision).toBe(initial.revision + 9);
    expect(stored.results).toEqual(advanceNbaSharedSeason(initial, 41).results);
    expect(stored.matchEvents?.map(event => event.subject.id)).toEqual(stored.games.map(game => game.id));
    expect(result.current).toMatchObject({ world: stored, error: null, pending: false, simulatingRegularSeason: false });
  });

  it('pauses after the in-flight batch and leaves its new revision available', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    let release: (() => void) | undefined;
    load.mockResolvedValue(initial);
    save.mockImplementationOnce(async (expected, change) => {
      expect(expected).toBe(initial);
      await new Promise<void>(resolve => { release = resolve; });
      return { ...change(initial)!, revision: initial.revision + 1 };
    });
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    let simulation: Promise<boolean> | undefined;
    act(() => { simulation = result.current.simulateRegularSeason('front-office'); });
    expect(result.current.simulatingRegularSeason).toBe(true);
    act(() => result.current.pauseRegularSeason());
    await act(async () => { release?.(); await expect(simulation).resolves.toBe(true); });
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.world?.league.round).toBe(6);
    expect(result.current.world?.matchEvents?.[0].actor.kind).toBe('front-office');
    expect(result.current).toMatchObject({ pending: false, simulatingRegularSeason: false });
  });

  it('pauses a dated advance and resumes through the exact target with no extra round', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    const targetDate = nbaSharedRoundWindows(initial)[11].end;
    let stored = initial;
    let release: (() => void) | undefined;
    const checkpoints: number[] = [];
    load.mockResolvedValue(initial);
    save.mockImplementation(async (expected, change) => {
      expect(expected).toBe(stored);
      if (!checkpoints.length) await new Promise<void>(resolve => { release = resolve; });
      stored = { ...change(stored)!, revision: stored.revision + 1 };
      checkpoints.push(stored.league.round - 1);
      return stored;
    });
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));
    await act(async () => { await expect(result.current.simulateRegularSeason('career', '2026-10-20')).resolves.toBe(false); });
    expect(save).not.toHaveBeenCalled();

    let first: Promise<boolean> | undefined;
    act(() => { first = result.current.simulateRegularSeason('career', targetDate); });
    expect(result.current.simulationTargetRound).toBe(12);
    act(() => result.current.pauseRegularSeason());
    await act(async () => { release?.(); await expect(first).resolves.toBe(true); });
    expect(checkpoints).toEqual([5]);

    await act(async () => { await expect(result.current.simulateRegularSeason('front-office', targetDate)).resolves.toBe(true); });
    expect(checkpoints).toEqual([5, 10, 12]);
    expect(stored.league.round).toBe(13);
    expect(stored.calendar).toEqual(initial.calendar);
    const ordinary = advanceNbaSharedSeason(initial, 12);
    expect(stored.results).toEqual(ordinary.results);
    expect(stored.games).toEqual(ordinary.games);
    expect(stored.matchEvents?.map(event => event.subject.id)).toEqual(ordinary.games.map(game => game.id));
    expect(stored.matchEvents?.every(event => !('date' in event.timestamp) && !('date' in event.payload))).toBe(true);
    await act(async () => { await expect(result.current.simulateRegularSeason('front-office', targetDate)).resolves.toBe(false); });
    expect(save).toHaveBeenCalledTimes(3);
  });

  it('stops at a conflicting batch and reopens the other tab’s confirmed turn', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const initial = openingSeason();
    const conflict = new NbaSharedSeasonConflict();
    load.mockResolvedValueOnce(initial);
    save.mockImplementationOnce(async (_, change) => {
      const checkpoint = { ...change(initial)!, revision: initial.revision + 1 };
      const otherTurn = advanceNbaSharedSeasonWithEvents(checkpoint, {
        action: 'play-round', role: 'front-office', round: checkpoint.league.round,
        season: checkpoint.league.season, worldId: checkpoint.id,
      });
      load.mockResolvedValueOnce({ ...otherTurn, revision: checkpoint.revision + 1 });
      return checkpoint;
    }).mockRejectedValueOnce(conflict);
    const { result } = renderHook(useNbaSharedSeason);
    await waitFor(() => expect(result.current.pending).toBe(false));

    await act(async () => { await expect(result.current.simulateRegularSeason('career')).resolves.toBe(false); });
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.world?.league.round).toBe(7);
    expect(result.current.world?.matchEvents?.at(-1)?.actor.kind).toBe('front-office');
    expect(result.current).toMatchObject({ error: conflict.message, pending: false, simulatingRegularSeason: false });
  });
});
