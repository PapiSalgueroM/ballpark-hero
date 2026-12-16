import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHallOfChampions } from '@/hooks/useHallOfChampions';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { freshState, loadSave, SAVE_KEY, serialize } from '@/lib/hallOfChampions';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';
import { fenceKeyOf } from '@/lib/saveFence';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn() }));
vi.mock('@/lib/hallOfChampions', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/hallOfChampions')>();
  const rows = new Map([['sb', Array.from({ length: 50 }, (_, index) => ({ year: 1966 + index, team: `Fixture ${index}` }))]]);
  return { ...actual, fetchCatalog: async () => actual.buildCatalog(rows) };
});

const LOCK = 'dukb-career-save:hallOfChampionsV1';
const NOW = new Date('2026-12-11T22:04:00.000Z');
const read = () => localStorage.getItem(SAVE_KEY);
const entry = routeSaveEntry('/hall-of-champions')!;

function pauseLocks() {
  const grants: (() => void)[] = [];
  const denials: (() => void)[] = [];
  const request = vi.fn((_name: string, _options: LockOptions, callback: () => unknown) => new Promise((resolve, reject) => {
    grants.push(() => resolve(callback()));
    denials.push(() => reject(new DOMException('Lock denied', 'SecurityError')));
  }));
  vi.stubGlobal('navigator', { locks: { request } });
  return { grants, denials, request };
}

async function mountHall(exhibits = 0) {
  const state = freshState(17);
  state.funds = 1_000_000;
  if (exhibits) state.owned.sb = exhibits;
  const original = serialize(state, NOW.getTime());
  localStorage.setItem(SAVE_KEY, original);
  localStorage.setItem(fenceKeyOf(SAVE_KEY), '7');
  const hall = renderHook(useHallOfChampions);
  await waitFor(() => expect(hall.result.current.loadState).toBe('ready'));
  return { ...hall, original };
}

function stageHistoricalMuseum() {
  const bytes = serialize(freshState(81), NOW.getTime());
  const key = SAVE_KEY + BROKEN_SAVE_MARK + '2026-12-11T20-04-00';
  localStorage.setItem(key, bytes);
  expect(stageRestore(entry, key, localStorage, NOW)).toEqual({ ok: true });
  return bytes;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Hall of Champions browser saves', () => {
  it('refuses a purchase save that starts while the restore is replacing the active museum', async () => {
    const hall = await mountHall();
    const historical = stageHistoricalMuseum();
    const { grants, request } = pauseLocks();
    const nativeWrite = Storage.prototype.setItem;
    let retry: ReturnType<typeof hall.result.current.retrySave>;
    let wroteDuringRestore: string | null = null;
    const intercept = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === SAVE_KEY && value === historical) {
        hall.result.current.doBuyArtifact('sb');
        retry = hall.result.current.retrySave();
        wroteDuringRestore = read();
      }
      nativeWrite.call(this, key, value);
    });

    const restore = runSaveKeeper();
    await act(async () => { grants[0](); await restore; });
    expect(takeOutcome(entry.path)).toMatchObject({ ok: true, kept: true });
    intercept.mockRestore();
    expect(wroteDuringRestore).toBe(hall.original);
    expect(settlePendingSaves()).toBe(false);
    expect(request.mock.calls.map(([name]) => name)).toEqual([LOCK, LOCK]);
    await act(async () => { grants[1](); await expect(retry!).resolves.toBe(false); });
    expect(read()).toBe(historical);
    expect(hall.result.current.saveIssue).toBe('moved');
    expect(hasPendingSaves()).toBe(false);
  });

  it('keeps the exact purchased museum aside when a restore follows that save', async () => {
    const hall = await mountHall();
    const historical = stageHistoricalMuseum();
    const { grants, request } = pauseLocks();
    let save: ReturnType<typeof hall.result.current.retrySave>;
    act(() => { hall.result.current.doBuyArtifact('sb'); save = hall.result.current.retrySave(); });
    const restore = runSaveKeeper();
    expect(request.mock.calls.map(([name]) => name)).toEqual([LOCK, LOCK]);
    await act(async () => { grants[0](); await expect(save!).resolves.toBe(true); });
    const purchased = read();
    expect(loadSave(purchased)?.state.owned.sb).toBe(1);

    await act(async () => { grants[1](); await restore; });
    expect(takeOutcome(entry.path)).toMatchObject({ ok: true, kept: true });
    expect(read()).toBe(historical);
    expect(backupKeysOf(entry, localStorage).map(key => localStorage.getItem(key))).toContain(purchased);
  });

  it('saves a rededication instead of an earlier queued automatic snapshot', async () => {
    const hall = await mountHall(40);
    const { grants, request } = pauseLocks();
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(read()).toBe(hall.original);
    act(() => hall.result.current.doRededicate());
    expect(request).toHaveBeenCalledTimes(1);
    expect(settlePendingSaves()).toBe(false);

    await act(async () => grants[0]());
    expect(loadSave(read())?.state).toMatchObject({ owned: {}, renown: 2, rededications: 1 });
    expect(hasPendingSaves()).toBe(false);
  });

  it('keeps a denied purchase available for retry and saves the next action on its own', async () => {
    const hall = await mountHall();
    expect(loadSave(hall.original)?.state.awayMs).toBeUndefined();
    const { grants, denials, request } = pauseLocks();
    act(() => hall.result.current.doBuyArtifact('sb'));
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => denials[0]());
    expect(read()).toBe(hall.original);
    expect(hall.result.current.saveIssue).toBe('failed');
    expect(hall.result.current.state?.owned.sb).toBe(1);
    expect(settlePendingSaves()).toBe(false);

    const retry = hall.result.current.retrySave();
    await act(async () => { grants[1](); await expect(retry).resolves.toBe(true); });
    expect(hall.result.current.saveIssue).toBeNull();
    expect(loadSave(read())?.state.owned.sb).toBe(1);
    expect(hasPendingSaves()).toBe(false);

    act(() => hall.result.current.doBuyArtifact('sb'));
    await act(async () => grants[2]());
    expect(loadSave(read())?.state.owned.sb).toBe(2);
  });
});
