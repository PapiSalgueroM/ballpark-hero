import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AussieRulesLeagueBoard from '@/components/aussie-rules-manager/AussieRulesLeagueBoard';
import { createLeague, CURRENT_CLUB_SET, LEGACY_SAVE_KEY, readLeagueSave, reduceLeague, SAVE_KEY, switchClubSet, type LeagueAction } from '@/lib/aussieRulesLeague';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));

const entry = routeSaveEntry('/aussie-rules-manager')!;
const backup = SAVE_KEY + BROKEN_SAVE_MARK + '2026-12-12T18-00-00';
const legacy = '{ "version": 1, "seed": 5150 }';
const read = () => localStorage.getItem(SAVE_KEY);
const copyBytes = () => backupKeysOf(entry, localStorage).map(key => localStorage.getItem(key));
const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

beforeEach(() => { localStorage.clear(); vi.spyOn(Math, 'random'); });
afterEach(() => {
  cleanup();
  if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.restoreAllMocks();
  localStorage.clear();
});

function queuedLocks() {
  const waiters: ((refuse: boolean) => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) => new Promise((resolve, reject) => {
    waiters.push(refuse => {
      if (refuse) reject(new DOMException('Lock refused', 'SecurityError'));
      else resolve(callback({ name, mode: options.mode ?? 'exclusive' }));
    });
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    grant: async (refuse = false) => {
      const next = waiters.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(refuse); });
    },
  };
}

const modes = [
  { label: 'Play the whole match', action: { type: 'playMatch', tactic: 'control' } },
  { label: 'Play this quarter', action: { type: 'play', tactic: 'control' } },
] as const satisfies readonly { label: string; action: LeagueAction }[];

function open(action: LeagueAction = modes[0].action) {
  const first = createLeague(57, 'club-00', CURRENT_CLUB_SET, true)!;
  const prepared = reduceLeague(first, { type: 'prepare', choice: 'train' });
  const before = JSON.stringify(prepared);
  const after = JSON.stringify(reduceLeague(prepared, action));
  const earlier = JSON.stringify(createLeague(199, 'club-07', CURRENT_CLUB_SET, true)!);
  expect(before).not.toBe(after);
  localStorage.setItem(SAVE_KEY, before);
  localStorage.setItem(backup, earlier);
  localStorage.setItem(LEGACY_SAVE_KEY, legacy);
  const view = render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
  fireEvent.click(view.getByText('Next match', { selector: 'div' }).closest('button')!);
  return { before, after, earlier, view };
}

const stage = () => expect(stageRestore(entry, backup, localStorage)).toEqual({ ok: true });

describe('Aussie Rules Manager full-season save ownership', () => {
  it('keeps a separate world for each accepted same-seed opening and reuses the first prepared save on retry', async () => {
    const locks = queuedLocks();
    vi.mocked(Math.random).mockReturnValue(0.125);
    const writes: string[] = [];
    const set = Storage.prototype.setItem;
    const start = () => render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === SAVE_KEY) {
        writes.push(bytes);
        if (writes.length === 1) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      set.call(this, key, bytes);
    });
    const pick = (view: ReturnType<typeof render>) =>
      fireEvent.click(view.container.querySelector<HTMLButtonElement>('[data-arl-club="club-00"]')!);
    const view = start();
    pick(view);
    expect(writes).toHaveLength(0);
    await locks.grant();
    const proposed = readLeagueSave(writes[0]);
    expect(proposed?.worldId).toMatch(/^[a-f0-9]{32}$/);
    expect(read()).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(writes[1] === writes[0] && read() === writes[0]).toBe(true);

    fireEvent.click(view.getByText('Next match', { selector: 'div' }).closest('button')!);
    fireEvent.click(view.container.querySelector<HTMLButtonElement>('[data-arl-prepare="rest"]')!);
    await locks.grant();
    fireEvent.click(view.getByRole('button', { name: 'Play the whole match' }));
    await locks.grant();
    const played = read();
    expect(readLeagueSave(played)?.worldId).toBe(proposed?.worldId);
    expect(readLeagueSave(played)?.results).toHaveLength(9);
    view.unmount();
    const resumed = start();
    expect(read() === played).toBe(true);
    fireEvent.click(resumed.getByRole('button', { name: 'New career' }));
    fireEvent.click(resumed.getByRole('button', { name: 'Start again' }));
    await locks.grant();
    pick(resumed);
    await locks.grant();
    const replacement = readLeagueSave(read());
    expect(replacement?.seed).toBe(proposed?.seed);
    expect(replacement?.worldId).toMatch(/^[a-f0-9]{32}$/);
    expect(replacement?.worldId).not.toBe(proposed?.worldId);
    expect(readLeagueSave(JSON.stringify({ ...replacement, worldId: 'invalid' }))).toBeNull();
  });

  it.each(modes)('preserves exact accepted bytes when $label runs ahead of the staged restore', async ({ label, action }) => {
    const { before, after, earlier, view } = open(action);
    const locks = queuedLocks();
    stage();
    const draws = vi.mocked(Math.random).mock.calls.length;
    const set = Storage.prototype.setItem;
    let drawsAtWrite: number | undefined;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === SAVE_KEY && bytes === after) drawsAtWrite = vi.mocked(Math.random).mock.calls.length;
      set.call(this, key, bytes);
    });
    fireEvent.click(view.getByRole('button', { name: label }));
    const restore = runSaveKeeper();
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(SAVE_KEY)));
    expect(read() === before).toBe(true);
    expect(settlePendingSaves()).toBe(false);

    await locks.grant();
    expect(read() === after).toBe(true);
    expect(drawsAtWrite).toBe(draws);
    await locks.grant();
    await restore;
    expect(takeOutcome(entry.path)).toMatchObject({ ok: true, kept: true });
    expect(read() === earlier).toBe(true);
    expect(copyBytes().filter(bytes => bytes === after)).toHaveLength(1);
    expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
  });

  it.each(modes)('reopens exact restored bytes when recovery queues ahead of $label', async ({ label, action }) => {
    const { before, after, earlier, view } = open(action);
    const locks = queuedLocks();
    stage();
    const restore = runSaveKeeper();
    fireEvent.click(view.getByRole('button', { name: label }));
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(SAVE_KEY)));
    await locks.grant();
    await restore;

    const writes = vi.spyOn(Storage.prototype, 'setItem');
    await locks.grant();
    expect(read() === earlier).toBe(true);
    expect(copyBytes().filter(bytes => bytes === before)).toHaveLength(1);
    expect(copyBytes().includes(after)).toBe(false);
    expect(writes.mock.calls.filter(([key]) => key === SAVE_KEY)).toHaveLength(0);
    expect(view.getByText('This career changed in another tab. The latest save is open.')).toBeVisible();
    expect(hasPendingSaves()).toBe(false);
  });

  it('retries a quota refusal with the same full-time bytes and leaves the legacy key alone', async () => {
    const { before, after, view } = open();
    const locks = queuedLocks();
    const set = Storage.prototype.setItem;
    let refused = true;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
      if (key === SAVE_KEY) {
        attempts.push(bytes);
        if (refused) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      set.call(this, key, bytes);
    });
    fireEvent.click(view.getByRole('button', { name: modes[0].label }));
    await locks.grant();
    expect(read() === before).toBe(true);
    expect(attempts.map(bytes => bytes === after)).toEqual([true]);
    expect(hasPendingSaves()).toBe(true);
    const draws = vi.mocked(Math.random).mock.calls.length;
    refused = false;
    fireEvent.click(view.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(read() === after).toBe(true);
    expect(attempts.map(bytes => bytes === after)).toEqual([true, true]);
    expect(vi.mocked(Math.random).mock.calls.length).toBe(draws);
    expect(hasPendingSaves()).toBe(false);
    expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
  });

  it('keeps play and storage unchanged if the browser refuses the native lock', async () => {
    const { before, after, view } = open();
    const locks = queuedLocks();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const play = () => fireEvent.click(view.getByRole('button', { name: modes[0].label }));
    play();
    await locks.grant(true);
    expect(view.getByText('This browser could not reserve the career save. Try the action again.')).toBeVisible();
    expect(view.container.querySelector('[data-arl-phase]')).toHaveAttribute('data-arl-phase', 'quarter');
    expect(writes).not.toHaveBeenCalled();
    expect(read() === before).toBe(true);
    expect(hasPendingSaves()).toBe(false);
    play();
    await locks.grant();
    expect(read() === after).toBe(true);
  });

  it('acknowledges a landed turn after a refused readback without writing it twice', async () => {
    const { before, after, view } = open();
    const locks = queuedLocks();
    const get = Storage.prototype.getItem;
    let suspect = true;
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      const raw = get.call(this, key);
      return suspect && key === SAVE_KEY && raw === after ? 'uncertain readback' : raw;
    });
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(view.getByRole('button', { name: modes[0].label }));
    await locks.grant();
    expect(view.getByRole('button', { name: 'Retry save' })).toBeVisible();
    expect(hasPendingSaves()).toBe(true);
    expect(get.call(localStorage, SAVE_KEY) === after).toBe(true);
    expect(get.call(localStorage, SAVE_KEY) === before).toBe(false);
    suspect = false;
    fireEvent.click(view.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(writes.mock.calls.filter(([key]) => key === SAVE_KEY)).toHaveLength(1);
    expect(view.queryByRole('button', { name: 'Retry save' })).toBeNull();
    expect(hasPendingSaves()).toBe(false);
  });

  it('locks a club-name switch and verifies its exact backup before publishing the renamed career', async () => {
    const locks = queuedLocks();
    const career = createLeague(57, 'club-00')!;
    const before = JSON.stringify(career);
    const renamed = JSON.stringify(switchClubSet(career));
    localStorage.setItem(SAVE_KEY, before);
    localStorage.setItem(LEGACY_SAVE_KEY, legacy);
    const view = render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
    fireEvent.click(view.getByText('Club', { selector: 'div' }).closest('button')!);
    fireEvent.click(view.getByRole('button', { name: 'Switch to the real names' }));
    fireEvent.click(view.getByRole('button', { name: /^Switch$/ }));
    expect(locks.request.mock.calls.map(call => call[0])).toEqual([localCareerSaveLockName(SAVE_KEY)]);
    expect(read() === before).toBe(true);
    expect(copyBytes()).toHaveLength(0);
    await locks.grant();
    expect(read() === renamed).toBe(true);
    expect(copyBytes().filter(bytes => bytes === before)).toHaveLength(1);
    expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(legacy);
    expect(view.queryByRole('button', { name: /^Switch$/ })).toBeNull();
  });

  it('starts a full season without removing a separately updated legacy career', async () => {
    const locks = queuedLocks();
    localStorage.setItem(LEGACY_SAVE_KEY, legacy);
    const view = render(<MemoryRouter><AussieRulesLeagueBoard /></MemoryRouter>);
    const club = view.container.querySelector('[data-arl-club="club-00"]')!;
    fireEvent.click(club);
    expect(settlePendingSaves()).toBe(false);
    const newerLegacy = '{ "version": 1, "seed": 9125 }';
    localStorage.setItem(LEGACY_SAVE_KEY, newerLegacy);
    await locks.grant();
    expect(read()).not.toBeNull();
    expect(localStorage.getItem(LEGACY_SAVE_KEY)).toBe(newerLegacy);
    expect(hasPendingSaves()).toBe(false);
  });
});
