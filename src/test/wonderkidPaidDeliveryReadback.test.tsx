import './dailyReload/mocks';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mountPage } from './dailyReload/harness';
import { fenceKeyOf } from '@/lib/saveFence';
import { deserializeTycoon, newTycoon, serializeTycoon, TYCOON_SAVE_KEY } from '@/lib/stadiumTycoon';
import { creditFullTimes, newLedger, REWARDS_KEY, type RewardsLedger } from '@/lib/tycoonRewards';
import { newFactory, SAVE_KEY, serialize } from '@/lib/wonderkidFactory';
import StadiumTycoon from '@/pages/StadiumTycoon';
import WonderkidFactory from '@/pages/WonderkidFactory';

const now = Date.parse('2026-12-15T22:00:00Z');
const academy = serialize({ ...newFactory(now, 856), awayMs: 0 });
const ground = serializeTycoon(deserializeTycoon(serializeTycoon(newTycoon(now), now), now)!, now);
const fenceKey = fenceKeyOf(SAVE_KEY);
const originalLedger = JSON.stringify(creditFullTimes(newLedger(246),
  Array.from({ length: 25 }, (_, n) => ({ totalMatches: n + 1, result: 'win', away: false }))));
const read = (key: string) => localStorage.getItem(key);
const readLedger = () => JSON.parse(read(REWARDS_KEY)!) as RewardsLedger;
const ticks: (() => void)[] = [];

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(SAVE_KEY, academy);
  localStorage.setItem(fenceKey, '4');
  localStorage.setItem(TYCOON_SAVE_KEY, ground);
  localStorage.setItem(REWARDS_KEY, originalLedger);
  ticks.length = 0;
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const setInterval = window.setInterval.bind(window);
  vi.spyOn(window, 'setInterval').mockImplementation((callback, ms, ...args) => {
    if (ms === 250 && typeof callback === 'function') {
      ticks.push(() => callback(...args));
      return 0;
    }
    return setInterval(callback, ms, ...args);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function openPacks(stadium: boolean) {
  const view = stadium ? mountPage(<StadiumTycoon />, '/stadium-tycoon') : mountPage(<WonderkidFactory />, '/wonderkid-factory');
  const ui = within(view.container);
  if (stadium) fireEvent.click(ui.getByRole('button', { name: /^🎓 Academy/ }));
  fireEvent.click(await ui.findByRole('button', { name: /Packs.*gems/ }));
  await ui.findByRole('button', { name: 'Open for 71 gems' });
  return { ...view, ui };
}

it.each([false, true])('keeps one paid draw across a refused delivery and a retry in both entrances (Stadium first: %s)', async stadium => {
  const first = await openPacks(stadium);
  const native = Storage.prototype.setItem;
  const attempts: string[] = [];
  let refusesAcademy = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY) {
      attempts.push(value);
      if (refusesAcademy) return;
    }
    native.call(this, key, value);
  });

  fireEvent.click(first.ui.getByRole('button', { name: 'Open for 71 gems' }));
  expect(attempts).toHaveLength(1);
  const prepared = attempts[0];
  const paid = read(REWARDS_KEY);
  const ledger = readLedger();
  expect(ledger).toMatchObject({ earned: 75, spent: 71, nextSeq: 2, opened: { club: 1 }, pending: { seq: 1, pack: 'club' } });
  expect(read(SAVE_KEY)).toBe(academy);
  expect(first.ui.queryByRole('button', { name: 'Welcome him in' })).toBeNull();
  expect(read(fenceKey)).toBe('4');
  expect(first.ui.getByText(/Your pack is still waiting/)).toBeVisible();
  fireEvent.click(first.ui.getByRole('button', { name: 'Retry delivery' }));
  expect(attempts).toEqual([prepared, prepared]);
  expect(read(REWARDS_KEY)).toBe(paid);
  first.unmount();

  const second = await openPacks(!stadium);
  expect(second.ui.getByText(ledger.pending!.kid.name)).toBeInTheDocument();
  act(() => ticks.at(-1)!());
  expect(read(REWARDS_KEY)).toBe(paid);
  expect(read(SAVE_KEY)).toBe(academy);
  refusesAcademy = false;
  fireEvent.click(second.ui.getByRole('button', { name: 'Retry delivery' }));
  expect(attempts).toEqual([prepared, prepared, prepared, prepared]);
  expect(read(SAVE_KEY)).toBe(prepared);
  expect(read(fenceKey)).toBe('5');
  expect(JSON.parse(prepared)).toMatchObject({ packsDelivered: 1, prospects: [{ name: ledger.pending!.kid.name }] });
  expect(read(REWARDS_KEY)).toBe(paid);
  fireEvent.click(second.ui.getByRole('button', { name: 'Welcome him in' }));
  expect(second.container.querySelector('[data-pack-reveal]')).toBeNull();
  expect(readLedger()).toEqual({ ...ledger, pending: null });
  expect(read(SAVE_KEY)).toBe(prepared);
  expect(read(TYCOON_SAVE_KEY)).toBe(ground);
}, 15_000);
