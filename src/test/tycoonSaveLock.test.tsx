import { recordCompletion, resetMocks } from './dailyReload/mocks';
import { mountPage } from './dailyReload/harness';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StadiumTycoon from '@/pages/StadiumTycoon';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { settlePendingSaves } from '@/lib/safeStorage';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';
import { buy, clubNameOptions, deserializeTycoon, newTycoon, offlineEarnings, serializeTycoon, setClubName, setTicketPolicy, tap, TYCOON_SAVE_KEY } from '@/lib/stadiumTycoon';
import { SAVE_KEY as ACADEMY_SAVE_KEY } from '@/lib/wonderkidFactory';

const now = Date.parse('2026-12-12T14:00:00Z');
const entry = routeSaveEntry('/stadium-tycoon')!;
const backup = TYCOON_SAVE_KEY + BROKEN_SAVE_MARK + '2026-12-12T13-30-00';
const base = newTycoon(now);
const active = setClubName(base, clubNameOptions(base)[0]);
const older = setClubName(base, clubNameOptions(base)[1]);
const currentBytes = serializeTycoon(active, now);
const olderBytes = serializeTycoon(older, now);
const bought = buy(deserializeTycoon(currentBytes, now)!, 'tickets');
const boughtBytes = serializeTycoon(bought, now);
const read = () => localStorage.getItem(TYCOON_SAVE_KEY);
const copies = () => backupKeysOf(entry, localStorage).map(key => localStorage.getItem(key));
const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  localStorage.setItem(TYCOON_SAVE_KEY, currentBytes);
  localStorage.setItem(backup, olderBytes);
  localStorage.setItem(ACADEMY_SAVE_KEY, 'separate academy fixture');
});

afterEach(() => {
  cleanup();
  if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetMocks();
});

function queuedLocks() {
  const waiting: ((refuse: boolean) => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) => new Promise((resolve, reject) => {
    if (options.ifAvailable && waiting.length) {
      resolve(callback(null));
      return;
    }
    waiting.push(refuse => {
      if (refuse) reject(new DOMException('Lock denied', 'SecurityError'));
      else resolve(callback({ name, mode: options.mode ?? 'exclusive' }));
    });
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    grant: async (refuse = false) => {
      const next = waiting.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(refuse); });
    },
  };
}

function open() {
  const mounted = mountPage(<StadiumTycoon />, entry.path);
  fireEvent.click(mounted.container.querySelector('[data-office-panel="upgrades"]')!);
  const view = within(mounted.container);
  return { ...mounted, view, buy: () => fireEvent.click(view.getByRole('button', { name: /Ticket Office/ })) };
}

const stage = () => expect(stageRestore(entry, backup, localStorage, new Date(now))).toEqual({ ok: true });
const hide = async () => { await act(async () => { window.dispatchEvent(new Event('pagehide')); }); };
const visibility = async (value: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value);
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
};

describe('Stadium Tycoon locked saves and pagehide', () => {
  it('keeps a refused ticket policy across app refresh while the retry waits for the save lock', async () => {
    const game = open();
    const locks = queuedLocks();
    fireEvent.click(game.view.getByRole('button', { name: /Ticket offer/ }));
    const nativeSet = Storage.prototype.setItem;
    let blocked = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === TYCOON_SAVE_KEY && blocked) throw new DOMException('Quota full', 'QuotaExceededError');
      nativeSet.call(this, key, value);
    });
    fireEvent.click(game.view.getByRole('button', { name: 'Premium' }));
    await locks.grant();
    expect(read()).toBe(currentBytes);
    const retry = game.view.getByRole('button', { name: 'Retry save' });
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    expect(reloadToRetryChunk()).toBe(false);
    await locks.grant();
    expect(reload).not.toHaveBeenCalled();
    expect(read()).toBe(currentBytes);

    blocked = false;
    fireEvent.click(retry);
    expect(read()).toBe(currentBytes);
    await locks.grant();
    expect(read()).toBe(serializeTycoon(setTicketPolicy(deserializeTycoon(currentBytes, now)!, 'premium'), now));
    expect(game.view.queryByRole('button', { name: 'Retry save' })).toBeNull();
    expect(localStorage.getItem(ACADEMY_SAVE_KEY)).toBe('separate academy fixture');
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(3).fill(localCareerSaveLockName(TYCOON_SAVE_KEY)));
    expect(reloadToRetryChunk()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('keeps the accepted Ticket Office purchase when a queued restore follows it during pagehide', async () => {
    const game = open();
    const locks = queuedLocks();
    expect(read()).toBe(currentBytes);
    stage();
    game.buy();
    const restore = runSaveKeeper();
    await hide();
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(TYCOON_SAVE_KEY)));
    expect(read()).toBe(currentBytes);
    expect(settlePendingSaves()).toBe(false);
    await locks.grant();
    expect(read()).toBe(boughtBytes);
    expect(JSON.parse(boughtBytes)).toMatchObject({ money: 15, levels: { tickets: 1 } });
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    await locks.grant();
    await restore;
    expect(takeOutcome(entry.path)).toMatchObject({ ok: true, kept: true });
    expect(read()).toBe(olderBytes);
    expect(copies().filter(bytes => bytes === boughtBytes)).toHaveLength(1);
    expect(localStorage.getItem(ACADEMY_SAVE_KEY)).toBe('separate academy fixture');
  });

  it('declines a queued purchase and leaves pagehide unable to overwrite an already queued restore', async () => {
    const game = open();
    const locks = queuedLocks();
    stage();
    const restore = runSaveKeeper();
    await hide();
    expect(locks.request.mock.calls[1]?.[1]).toMatchObject({ mode: 'exclusive', ifAvailable: true });
    expect(read()).toBe(currentBytes);
    game.buy();
    await hide();
    await locks.grant();
    await restore;
    await locks.grant();
    expect(read()).toBe(olderBytes);
    expect(copies().filter(bytes => bytes === currentBytes)).toHaveLength(1);
    expect(copies().includes(boughtBytes)).toBe(false);
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(game.view.getByRole('button', { name: 'Reload latest save' })).toBeVisible();
  });

  it('settles the real away earnings once even when a purchase holds the save request on return', async () => {
    const game = open();
    const locks = queuedLocks();
    game.buy();
    await visibility('hidden');
    const returned = now + 2 * 60 * 1000;
    vi.setSystemTime(returned);
    await visibility('visible');
    expect(read()).toBe(currentBytes);

    await locks.grant();
    expect(read()).toBe(serializeTycoon(bought, returned));
    expect(locks.request).toHaveBeenCalledTimes(2);
    await locks.grant();
    const pay = offlineEarnings(bought, returned);
    expect(pay).toBeGreaterThan(0);
    const settled = serializeTycoon({ ...bought, money: bought.money + pay, lifetime: bought.lifetime + pay }, returned);
    expect(read()).toBe(settled);

    await visibility('visible');
    if (locks.request.mock.calls.length > 2) await locks.grant();
    expect(read()).toBe(settled);
  });

  it('keeps the previous bytes and lets a refused native purchase be tried again', async () => {
    const game = open();
    const locks = queuedLocks();
    const originalWrite = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === TYCOON_SAVE_KEY) {
        attempts.push(bytes);
        if (attempts.length === 1) throw new DOMException('Stadium quota fixture', 'QuotaExceededError');
      }
      originalWrite.call(this, key, bytes);
    });

    game.buy();
    await locks.grant();
    expect(read()).toBe(currentBytes);
    expect(game.view.getByText('Your last stadium action could not be saved. Try it again.')).toBeVisible();
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(settlePendingSaves()).toBe(true);

    game.buy();
    await locks.grant();
    expect(attempts).toEqual([boughtBytes, boughtBytes]);
    expect(read()).toBe(boughtBytes);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(game.view.queryByText('Your last stadium action could not be saved. Try it again.')).toBeNull();
    expect(localStorage.getItem(backup)).toBe(olderBytes);
  });

  it('keeps pitch taps made while the normal purchase waits for its save lock', async () => {
    const game = open();
    const locks = queuedLocks();
    game.buy();
    const pitchTap = game.view.getByRole('button', { name: /^Tap the stadium/ });
    fireEvent.click(pitchTap);
    fireEvent.click(pitchTap);
    expect(read()).toBe(currentBytes);

    await locks.grant();
    const played = tap(tap(deserializeTycoon(currentBytes, now)!));
    expect(read()).toBe(serializeTycoon(buy(played, 'tickets'), now));
    expect(JSON.parse(read()!)).toMatchObject({ totalTaps: 2, levels: { tickets: 1 } });
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('keeps the synchronous purchase and pagehide behavior without Web Locks', async () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    const game = open();
    game.buy();
    expect(read()).toBe(currentBytes);
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    await hide();
    expect(read()).toBe(boughtBytes);
    expect(localStorage.getItem(backup)).toBe(olderBytes);
  });

  it('keeps the same match clock and timed earnings with and without native locks', async () => {
    let frame: FrameRequestCallback | undefined;
    let elapsed = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => elapsed);
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => { frame = undefined; });

    const play = async (nativeLock: boolean) => {
      const request = vi.fn(async (name: string, options: LockOptions, callback: LockGrantedCallback) =>
        callback({ name, mode: options.mode ?? 'exclusive' }));
      Object.defineProperty(navigator, 'locks', { configurable: true, value: nativeLock ? { request } : undefined });
      elapsed = 0;
      vi.setSystemTime(now);
      localStorage.setItem(TYCOON_SAVE_KEY, currentBytes);
      const game = open();
      await act(async () => {});

      for (let nextFrame = 16; nextFrame <= 5600; nextFrame += 16) {
        elapsed = nextFrame;
        vi.setSystemTime(now + elapsed);
        const callback = frame;
        expect(callback).toBeDefined();
        frame = undefined;
        await act(async () => { callback!(elapsed); });
      }
      expect(read()).not.toBe(currentBytes);
      await hide();
      const banked = read()!;
      expect(JSON.parse(banked)).toMatchObject({ minute: 3, savedAt: now + 5600 });
      expect(JSON.parse(banked).money).toBeGreaterThan(60);
      expect(request.mock.calls.some(([name, options]) => name === localCareerSaveLockName(TYCOON_SAVE_KEY) && options.ifAvailable)).toBe(nativeLock);
      game.unmount();
      await act(async () => {});
      return banked;
    };

    const unlocked = await play(false);
    expect(await play(true)).toBe(unlocked);
  });
});
