import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNbaSharedSeason } from '@/hooks/useNbaSharedSeason';
import { createNbaSharedSeason } from '@/lib/nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason, NbaSharedSeasonConflict } from '@/lib/nbaSharedSeasonSave';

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
    expect(save).toHaveBeenCalledWith(initial, change);
    expect(postMessage).toHaveBeenCalledWith(committed.revision);
    expect(result.current).toMatchObject({ world: committed, error: null, pending: false });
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
});
