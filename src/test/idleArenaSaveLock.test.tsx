import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IdleArena from '@/pages/IdleArena';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { applyOffline, buyGen, newState, loadSave, SAVE_KEY, serialize, tap } from '@/lib/idleArena';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn() }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));

const path = '/idle-arena';
const entry = routeSaveEntry(path)!;
const epoch = Date.parse('2026-12-12T14:00:00Z');
const backup = SAVE_KEY + BROKEN_SAVE_MARK + '2026-12-01T10-00-00';
const lockName = localCareerSaveLockName(SAVE_KEY);
const original = Object.getOwnPropertyDescriptor(navigator, 'locks');
const activeRaw = serialize(Array.from({ length: 35 }).reduce<ReturnType<typeof newState>>(state => tap(state), newState(epoch)));
const oldRaw = serialize(Array.from({ length: 7 }).reduce<ReturnType<typeof newState>>(state => tap(state), newState(epoch)));
const sign = /^Sign 1 Ball Boy for /;
const saved = () => localStorage.getItem(SAVE_KEY);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(epoch);
  localStorage.clear();
  localStorage.setItem(SAVE_KEY, activeRaw);
  localStorage.setItem(backup, oldRaw);
});

afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, 'locks', original);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

function controlledLocks() {
  const waiting: (() => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) => {
    const owned: Lock = { name, mode: 'exclusive' };
    if (options.ifAvailable) return Promise.resolve(callback(waiting.length > 0 ? null : owned));
    return new Promise(resolve => { waiting.push(() => resolve(callback(owned))); });
  });
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    grant: async () => {
      const next = waiting.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(); });
    },
  };
}

function mount() {
  return render(<HelmetProvider><MemoryRouter initialEntries={[path]}><IdleArena /></MemoryRouter></HelmetProvider>);
}

function stage() {
  expect(stageRestore(entry, backup, localStorage)).toEqual({ ok: true });
}

describe('Idle Arena save ownership', () => {
  it('keeps the exact accepted signing when Keeper follows the purchase', async () => {
    const locks = controlledLocks();
    const page = mount();
    stage();
    fireEvent.click(page.getByRole('button', { name: sign }));
    const restore = runSaveKeeper();
    await act(async () => { window.dispatchEvent(new Event('beforeunload')); });
    expect(saved()).toBe(activeRaw);
    expect(locks.request.mock.calls.slice(0, 2).map(([name, options]) => [name, options.ifAvailable])).toEqual([
      [lockName, undefined], [lockName, undefined],
    ]);

    await locks.grant();
    const accepted = serialize(buyGen(applyOffline(loadSave(activeRaw, epoch)!, epoch).state, 'ballboy'));
    expect(saved()).toBe(accepted);
    expect(loadSave(saved(), epoch)?.owned.ballboy).toBe(2);
    await locks.grant();
    await restore;
    expect(takeOutcome(path)).toMatchObject({ ok: true, kept: true });
    expect(saved()).toBe(oldRaw);
    expect(backupKeysOf(entry, localStorage).filter(key => localStorage.getItem(key) === accepted)).toHaveLength(1);
  });

  it('refuses the stale signing and lifecycle writes when Keeper restores first', async () => {
    const locks = controlledLocks();
    const page = mount();
    stage();
    const restore = runSaveKeeper();
    fireEvent.click(page.getByRole('button', { name: sign }));
    await locks.grant();
    await restore;
    expect(saved()).toBe(oldRaw);
    const put = vi.spyOn(Storage.prototype, 'setItem');
    await locks.grant();
    expect(page.getByRole('alertdialog')).toHaveTextContent('This arena changed in another tab. Reload to continue.');

    await act(async () => {
      window.dispatchEvent(new Event('beforeunload'));
      window.dispatchEvent(new Event('pagehide'));
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(5500);
      page.unmount();
    });
    expect(put.mock.calls.filter(([key]) => key === SAVE_KEY)).toHaveLength(0);
    expect(saved()).toBe(oldRaw);
  });

  it('does not overwrite a restore from an old tab that never tried a purchase', async () => {
    const locks = controlledLocks();
    const page = mount();
    stage();
    const restore = runSaveKeeper();
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(locks.request.mock.calls[1]?.slice(0, 2)).toEqual([lockName, { mode: 'exclusive', ifAvailable: true }]);
    expect(saved()).toBe(activeRaw);
    await locks.grant();
    await restore;

    await act(async () => { window.dispatchEvent(new Event('beforeunload')); });
    expect(saved()).toBe(oldRaw);
    await act(async () => { vi.advanceTimersByTime(5000); });
    await locks.grant();
    expect(page.getByRole('alertdialog')).toHaveTextContent('This arena changed in another tab. Reload to continue.');
    expect(saved()).toBe(oldRaw);
  });

  it('flushes an uncontested close and loads the original elapsed-time reward once', async () => {
    const locks = controlledLocks();
    const page = mount();
    await act(async () => { vi.advanceTimersByTime(1000); });
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(locks.request.mock.calls[0]?.slice(0, 2)).toEqual([lockName, { mode: 'exclusive', ifAvailable: true }]);
    const closed = loadSave(saved(), epoch)!;
    expect(closed.lastTick).toBe(epoch + 1000);
    expect(closed.points).toBeCloseTo(35.4);
    page.unmount();

    vi.setSystemTime(epoch + 61_000);
    const reopened = mount();
    expect(reopened.getByText(/the squad kept scoring: 12 points in 1m 0s while you were away/)).toBeInTheDocument();
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(loadSave(saved(), epoch + 61_000)?.points).toBeCloseTo(47.4);
  });

  it('saves each rapid tap and retries an action with the same prepared bytes', async () => {
    const locks = controlledLocks();
    const page = mount();
    const tapButton = page.getByRole('button', { name: 'Tap to score' });
    for (let i = 0; i < 3; i++) fireEvent.keyDown(tapButton, { key: 'Enter' });
    await locks.grant();
    await locks.grant();
    expect(loadSave(saved(), epoch)?.taps).toBe(38);
    expect(loadSave(saved(), epoch)?.points).toBe(38);

    const attempts: string[] = [];
    const set = Storage.prototype.setItem;
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === SAVE_KEY) {
        attempts.push(value);
        if (refuse) throw new DOMException('Quota', 'QuotaExceededError');
      }
      set.call(this, key, value);
    });
    fireEvent.click(page.getByRole('button', { name: sign }));
    await locks.grant();
    expect(page.getByRole('alert')).toHaveTextContent('Arena progress is not saved');
    expect(loadSave(saved(), epoch)?.owned.ballboy).toBe(1);
    refuse = false;
    fireEvent.click(page.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(attempts).toHaveLength(2);
    expect(attempts[1]).toBe(attempts[0]);
    expect(saved()).toBe(attempts[0]);
    expect(loadSave(saved(), epoch)?.owned.ballboy).toBe(2);
  });

  it('keeps immediate play and compares the source in a browser without Web Locks', () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    const page = mount();
    fireEvent.click(page.getByRole('button', { name: sign }));
    expect(loadSave(saved(), epoch)?.owned.ballboy).toBe(2);
    stage();
    runSaveKeeper();
    expect(saved()).toBe(oldRaw);
    act(() => { window.dispatchEvent(new Event('beforeunload')); });
    expect(saved()).toBe(oldRaw);
    fireEvent.keyDown(page.getByRole('button', { name: 'Tap to score' }), { key: 'Enter' });
    expect(page.getByRole('alertdialog')).toHaveTextContent('This arena changed in another tab. Reload to continue.');
    expect(saved()).toBe(oldRaw);
  });
});
