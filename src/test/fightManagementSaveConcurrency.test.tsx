import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FightGymBoard from '@/components/fight-gym/FightGymBoard';
import BoxingPromoter from '@/components/fight-promoter/FightPromoterBoard';
import FightPromoterModes from '@/components/fight-promoter/FightPromoterModes';
import MmaPromotion from '@/components/fight-promoter/MmaPromotionBoard';
import { advanceWeek, newGym } from '@/lib/fightGym';
import { legalMatch, newPromoter } from '@/lib/fightPromoter';
import { advanceMmaMonth, newMmaPromotion } from '@/lib/mmaPromotion';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';
import { settlePendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));

const path = '/fight-gym';
const entry = routeSaveEntry(path)!;
const key = entry.saveKey;
const olderKey = key + BROKEN_SAVE_MARK + '2026-12-01T10-00-00';
const active = newGym('Oakford Gym', 'proof first gym');
const older = newGym('Fenwick Gym', 'proof second gym');
const bytes = (gym: typeof active) => JSON.stringify({ g: gym });
const get = () => localStorage.getItem(key);
const original = Object.getOwnPropertyDescriptor(navigator, 'locks');

afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, 'locks', original);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.restoreAllMocks();
  localStorage.clear();
});

function queue() {
  const waiting: (() => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) =>
    new Promise(resolve => { waiting.push(() => resolve(callback({ name, mode: options.mode ?? 'exclusive' }))); }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  const grant = async () => {
    const next = waiting.shift();
    expect(next).toBeDefined();
    await act(async () => { next!(); });
  };
  return { grant, request };
}

function mount() {
  localStorage.setItem(key, bytes(active));
  localStorage.setItem(olderKey, bytes(older));
  localStorage.setItem('parked-career', 'sibling bytes');
  return render(<MemoryRouter><FightGymBoard /></MemoryRouter>);
}

const copies = () => backupKeysOf(entry, localStorage).map(backup => localStorage.getItem(backup));
const stage = () => expect(stageRestore(entry, olderKey, localStorage)).toEqual({ ok: true });
const nextWeek = 'Nothing this week, pay the bills';

describe('Fight Gym save ownership', () => {
  it('keeps the exact accepted week once when Keeper follows the real board action', async () => {
    const locks = queue();
    const page = mount();
    stage();
    fireEvent.click(page.getByRole('button', { name: nextWeek }));
    const restore = runSaveKeeper();
    expect(get()).toBe(bytes(active));
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(key)));
    expect(settlePendingSaves()).toBe(false);

    await locks.grant();
    const accepted = bytes(advanceWeek(active));
    expect(get()).toBe(accepted);
    expect(page.getByText(/Week 2/)).toBeVisible();
    await locks.grant();
    await restore;
    expect(takeOutcome(path)).toMatchObject({ ok: true, kept: true });
    expect(get()).toBe(bytes(older));
    expect(copies().filter(copy => copy === accepted)).toHaveLength(1);
    expect(localStorage.getItem('parked-career')).toBe('sibling bytes');
  });

  it.each(['week', 'reset'])('rejects the stale %s when Keeper restores first', async (action) => {
    const locks = queue();
    const page = mount();
    if (action === 'reset') fireEvent.click(page.getByRole('button', { name: 'Close the gym and start again' }));
    stage();
    const restore = runSaveKeeper();
    fireEvent.click(page.getByRole('button', { name: action === 'reset' ? 'Yes, start again' : nextWeek }));
    await locks.grant();
    await restore;
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const removes = vi.spyOn(Storage.prototype, 'removeItem');
    await locks.grant();
    expect(page.getByText('This gym changed in another tab. Reload to continue.')).toBeVisible();
    expect(writes.mock.calls.some(([name]) => name === key)).toBe(false);
    expect(removes.mock.calls.some(([name]) => name === key)).toBe(false);
    expect(get()).toBe(bytes(older));
  });

  it('retries a refused native write with the same earned week bytes', async () => {
    const locks = queue();
    const page = mount();
    const attempts: string[] = [];
    let refuse = true;
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key) {
        attempts.push(value);
        if (refuse) throw new DOMException('Quota', 'QuotaExceededError');
      }
      set.call(this, name, value);
    });
    fireEvent.click(page.getByRole('button', { name: nextWeek }));
    await locks.grant();
    expect(get()).toBe(bytes(active));
    expect(page.getByRole('alert')).toHaveTextContent('Gym progress is not saved');
    expect(settlePendingSaves()).toBe(false);
    refuse = false;
    fireEvent.click(page.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    expect(attempts).toEqual(Array(2).fill(bytes(advanceWeek(active))));
    expect(get()).toBe(attempts[0]);
    expect(page.getByText(/Week 2/)).toBeVisible();
    expect(settlePendingSaves()).toBe(true);
  });

  it('accepts a week immediately on a browser without Web Locks', () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    const page = mount();
    fireEvent.click(page.getByRole('button', { name: nextWeek }));
    expect(get()).toBe(bytes(advanceWeek(active)));
    expect(page.getByText(/Week 2/)).toBeVisible();
  });
});

const plan = { venueId: 'club', ticketPrice: 25, bookings: [] };
const mmaBytes = (state: ReturnType<typeof newMmaPromotion>) =>
  JSON.stringify({ version: 1, state, plan, view: 'dashboard', resultIndex: null });

function activePromotion(mode: 'boxing' | 'mma', throughModePicker = false) {
  const address = `/fight-promoter?mode=${mode}`;
  const entry = routeSaveEntry(address)!;
  const otherEntry = routeSaveEntry(`/fight-promoter?mode=${mode === 'boxing' ? 'mma' : 'boxing'}`)!;
  const saveKey = entry.saveKey;
  const chosen = saveKey + BROKEN_SAVE_MARK + '2026-12-01T10-00-00';
  const boxing = newPromoter('Oakford Boxing', 'proof first promotion');
  const mma = newMmaPromotion('Oakford MMA', 'proof first MMA');
  const raw = mode === 'boxing' ? JSON.stringify({ st: boxing }) : mmaBytes(mma);
  const older = mode === 'boxing' ? JSON.stringify({ st: newPromoter('Fenwick Boxing', 'proof second promotion') })
    : mmaBytes(newMmaPromotion('Fenwick MMA', 'proof second MMA'));
  localStorage.setItem(saveKey, raw);
  localStorage.setItem(chosen, older);
  localStorage.setItem(otherEntry.saveKey, 'exact other mode bytes');
  const board = mode === 'boxing' ? <BoxingPromoter /> : <MmaPromotion />;
  const page = render(<MemoryRouter initialEntries={[address]}>{throughModePicker ? <FightPromoterModes /> : board}</MemoryRouter>);
  if (mode === 'boxing') {
    const first = boxing.pool.find(f => boxing.pool.some(other => legalMatch(f, other)))!;
    const second = boxing.pool.find(other => legalMatch(first, other))!;
    for (const fighter of [first, second]) {
      const options = page.getAllByRole('button').filter(button => !button.hasAttribute('disabled')
        && button.textContent?.startsWith(fighter.name));
      expect(options).toHaveLength(1);
      fireEvent.click(options[0]);
    }
  }
  return {
    address, entry, older, otherKey: otherEntry.saveKey, raw, saveKey, page,
    read: () => localStorage.getItem(saveKey),
    stage: () => expect(stageRestore(entry, chosen, localStorage)).toEqual({ ok: true }),
    play: () => fireEvent.click(page.getByRole('button', { name: mode === 'boxing' ? 'Put the show on' : /Rest a month/ })),
    check: (accepted: string) => {
      if (mode === 'boxing') {
        expect(JSON.parse(accepted).st.history).toHaveLength(1);
        expect(JSON.parse(accepted).st.show).toBe(boxing.show + 1);
      } else {
        expect(accepted).toBe(mmaBytes(advanceMmaMonth(mma)));
      }
    },
  };
}

describe.each(['boxing', 'mma'] as const)('%s promoter save ownership', mode => {
  it('keeps the exact accepted result when the selected restore follows the action', async () => {
    const locks = queue();
    const game = activePromotion(mode);
    game.stage();
    game.play();
    const restore = runSaveKeeper();
    expect(game.read()).toBe(game.raw);
    expect(locks.request.mock.calls.map(call => call[0])).toEqual(Array(2).fill(localCareerSaveLockName(game.saveKey)));
    await locks.grant();
    const accepted = game.read()!;
    game.check(accepted);
    await locks.grant();
    await restore;
    expect(takeOutcome(game.address)).toMatchObject({ ok: true, kept: true });
    expect(game.read()).toBe(game.older);
    expect(backupKeysOf(game.entry, localStorage).filter(backup => localStorage.getItem(backup) === accepted)).toHaveLength(1);
    expect(localStorage.getItem(game.otherKey)).toBe('exact other mode bytes');
  });

  it('refuses the stale action when the selected restore takes the lock first', async () => {
    const locks = queue();
    const game = activePromotion(mode);
    game.stage();
    const restore = runSaveKeeper();
    game.play();
    await locks.grant();
    await restore;
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    await locks.grant();
    expect(game.page.getByText('This promotion changed in another tab. Reload to continue.')).toBeVisible();
    expect(writes.mock.calls.some(([name]) => name === game.saveKey)).toBe(false);
    expect(game.read()).toBe(game.older);
    expect(localStorage.getItem(game.otherKey)).toBe('exact other mode bytes');
  });

  it('holds Change sport while the current promotion save needs retry', async () => {
    const locks = queue();
    const game = activePromotion(mode, true);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === game.saveKey) {
        attempts.push(value);
        if (refuse) throw new DOMException('Fixture quota refusal', 'QuotaExceededError');
      }
      set.call(this, key, value);
    });
    const changeSport = () => fireEvent.click(game.page.getByRole('button', { name: 'Change sport' }));
    const sportPicker = () => game.page.queryByRole('button', { name: 'Boxing' });
    game.play();
    changeSport();
    expect(sportPicker(), 'A queued save must keep the current promotion mounted').toBeNull();
    expect(locks.request.mock.calls).toHaveLength(1);
    await locks.grant();
    expect(game.read()).toBe(game.raw);
    expect(game.page.getByRole('button', { name: 'Retry save' })).toBeVisible();

    changeSport();
    expect(sportPicker(), 'A refused save must keep the current promotion mounted').toBeNull();
    await locks.grant();
    expect(game.read()).toBe(game.raw);
    expect(attempts).toEqual([attempts[0], attempts[0]]);

    refuse = false;
    fireEvent.click(game.page.getByRole('button', { name: 'Retry save' }));
    await locks.grant();
    const accepted = game.read()!;
    expect(attempts).toEqual([accepted, accepted, accepted]);
    game.check(accepted);
    changeSport();
    expect(sportPicker()).toBeVisible();
    expect(game.read()).toBe(accepted);
    expect(localStorage.getItem(game.otherKey)).toBe('exact other mode bytes');
  });
});
