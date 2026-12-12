import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FightCareerBoard from '@/components/fight-career/FightCareerBoard';
import { backupKeysOf, BROKEN_SAVE_MARK, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { runSaveKeeper, stageRestore, takeOutcome } from '@/lib/saveKeeper';
import { settlePendingSaves } from '@/lib/safeStorage';
import { archiveCareer, newFightCareer, runCamp, takeFight, RETIRE_MIN_FIGHTS } from '@/lib/fightCareer';
import * as life from '@/lib/fightCareerLifeFlow';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));

const key = 'fight-career-save-v1';
const pastKey = 'fight-career-past-v1';
const path = '/fight-career';
const lockName = 'dukb-career-save:' + key;
const entry = routeSaveEntry(path)!;
const plan = { conditioning: 2, power: 2, defence: 1, speed: 1 };
const looks = ['box', 'press', 'counter'] as const;
const initialLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
const put = Storage.prototype.setItem;
const remove = Storage.prototype.removeItem;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (initialLocks) Object.defineProperty(navigator, 'locks', initialLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  localStorage.clear();
});

function queueLocks() {
  const held: Array<() => void> = [];
  const request = vi.fn((_lock: string, _options: { mode: string }, action: () => unknown) =>
    new Promise(resolve => held.push(() => resolve(action()))));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return {
    request,
    release: async () => {
      const next = held.shift();
      expect(next).toBeDefined();
      await act(async () => { next!(); });
    },
  };
}

async function bookedBout() {
  const st = life.lifeNewCareer('Mason Ward', 'welter', 'outboxer', 'allround', 'family', 'proof first fighter');
  localStorage.setItem(key, JSON.stringify({ st, phase: 'hub' }));
  const view = render(<FightCareerBoard />);
  const offer = st.offers[0];
  fireEvent.click(await view.findByText(offer.label, { exact: true }));
  fireEvent.click(view.getByRole('button', { name: 'Finish camp' }));
  const fight = view.getByRole('button', { name: 'Fight' });
  const before = localStorage.getItem(key)!;
  expect(before).toBe(JSON.stringify({ st: life.lifeRunCamp(st, plan), phase: 'plan', offerId: offer.id }));
  const result = life.lifeTakeFight((JSON.parse(before)).st, offer.id, [...looks])!;
  expect(result.state).toMatchObject({ fightNo: 1, fighter: { name: 'Mason Ward' }, history: [{ no: 1, method: result.result.method }] });
  return { view, fight, before, accepted: JSON.stringify({ st: result.state, phase: 'hub' }) };
}

it.each([true, false])('saves the real accepted fight once when it owns the same Keeper claim (Keeper first %s)', async keeperFirst => {
  const { view, fight, before, accepted } = await bookedBout();
  const locks = queueLocks();
  const restored = JSON.stringify({
    st: life.lifeNewCareer('Harris Rowan', 'welter', 'outboxer', 'allround', 'family', 'proof second fighter'),
    phase: 'hub',
  });
  const backup = key + BROKEN_SAVE_MARK + '2026-12-01T10-00-00';
  localStorage.setItem(backup, restored);
  expect(stageRestore(entry, backup, localStorage)).toEqual({ ok: true });
  const beforeFight = keeperFirst ? runSaveKeeper() : undefined;
  fireEvent.click(fight);
  const restoring = keeperFirst ? beforeFight : runSaveKeeper();
  expect(restoring).toBeInstanceOf(Promise);
  expect(locks.request.mock.calls.map(([lock, options]) => [lock, options.mode])).toEqual([
    [lockName, 'exclusive'], [lockName, 'exclusive'],
  ]);
  expect(localStorage.getItem(key)).toBe(before);
  expect(view.getByText('Saving career...')).toBeVisible();
  expect(settlePendingSaves()).toBe(false);

  await locks.release();
  if (!keeperFirst) expect(localStorage.getItem(key)).toBe(accepted);
  else expect(localStorage.getItem(key)).toBe(restored);
  await locks.release();
  await restoring;
  expect(takeOutcome(path)).toMatchObject({ ok: true, kept: true });
  expect(localStorage.getItem(key)).toBe(restored);
  const copies = backupKeysOf(entry, localStorage).map(copy => localStorage.getItem(copy));
  expect(copies.filter(bytes => bytes === accepted)).toEqual(keeperFirst ? [] : [accepted]);
  if (keeperFirst) expect(view.getByRole('button', { name: 'Reload career' })).toBeVisible();
  expect(settlePendingSaves()).toBe(true);
});

it('keeps the exact refused fight draft without another simulation or a misleading result', async () => {
  const { view, fight, before, accepted } = await bookedBout();
  const locks = queueLocks();
  const simulate = vi.spyOn(life, 'lifeTakeFight');
  let refuse = true;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, bytes) {
    if (name === key) {
      attempts.push(bytes);
      if (refuse) throw new DOMException('Full', 'QuotaExceededError');
    }
    put.call(this, name, bytes);
  });

  fireEvent.click(fight);
  fireEvent.click(fight);
  expect(locks.request).toHaveBeenCalledTimes(1);
  await locks.release();
  expect(localStorage.getItem(key)).toBe(before);
  const retry = await view.findByRole('button', { name: 'Retry save' });
  expect(view.getByRole('button', { name: 'Fight' })).toBeVisible();
  expect(attempts).toEqual([accepted]);
  expect(simulate).toHaveBeenCalledTimes(1);

  refuse = false;
  fireEvent.click(retry);
  expect(settlePendingSaves()).toBe(false);
  await locks.release();
  expect(localStorage.getItem(key)).toBe(accepted);
  expect(attempts).toEqual([accepted, accepted]);
  expect(simulate).toHaveBeenCalledTimes(1);
  expect(view.queryByRole('button', { name: 'Retry save' })).toBeNull();
  expect(view.queryByRole('button', { name: 'Fight' })).toBeNull();
  expect(settlePendingSaves()).toBe(true);
});

it('keeps a retired fighter in the active save until history is verified, then retries the clear', async () => {
  let st = newFightCareer('Archived contender', 'welter', 'outboxer', 'retire-board-Walks Away');
  for (let fight = 0; fight < RETIRE_MIN_FIGHTS; fight++) st = takeFight(runCamp(st, plan), st.offers[0].id, [...looks])!.state;
  const retired = life.lifeRetire(st)!;
  expect(retired.retired).toBe(true);
  const held = JSON.stringify({ st: retired, phase: 'retired' });
  const expectedPast = JSON.stringify(archiveCareer([], retired));
  localStorage.setItem(key, held);
  const locks = queueLocks();
  let refused = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, bytes) {
    if (name === pastKey && refused) throw new DOMException('Full', 'QuotaExceededError');
    put.call(this, name, bytes);
  });
  const seenAtClear: Array<string | null> = [];
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, name) {
    if (name === key) seenAtClear.push(this.getItem(pastKey));
    remove.call(this, name);
  });
  const view = render(<FightCareerBoard />);

  await locks.release();
  fireEvent.click(view.getByRole('button', { name: 'Start a new fighter' }));
  await locks.release();
  expect(localStorage.getItem(key)).toBe(held);
  expect(localStorage.getItem(pastKey)).toBeNull();
  expect(seenAtClear).toEqual([]);

  refused = false;
  fireEvent.click(await view.findByRole('button', { name: 'Retry save' }));
  await locks.release();
  expect(localStorage.getItem(key)).toBeNull();
  expect(seenAtClear).toEqual([expectedPast]);
  expect(localStorage.getItem(pastKey)).toBe(expectedPast);
  expect(view.getByText('Your past fighters')).toBeVisible();
  expect(view.getByText('Archived contender')).toBeVisible();
});
