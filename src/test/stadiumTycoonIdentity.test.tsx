import { resetMocks } from './dailyReload/mocks';
import { mountPage } from './dailyReload/harness';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StadiumTycoon from '@/pages/StadiumTycoon';
import { backupKeysOf, offeredBackup, routeSaveEntry, setAsideSave } from '@/lib/brokenSaveRecovery';
import { runSaveKeeper, stageRestore } from '@/lib/saveKeeper';
import { buy, clubNameOptions, deserializeTycoon, newTycoon, prestigeThreshold, serializeTycoon, setClubName, TYCOON_SAVE_KEY, type TycoonState } from '@/lib/stadiumTycoon';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

const now = Date.parse('2026-12-12T14:00:00Z');
const entry = routeSaveEntry('/stadium-tycoon')!;
const name = clubNameOptions(newTycoon(now))[0];
const active = () => localStorage.getItem(TYCOON_SAVE_KEY);
const held = () => JSON.parse(active()!) as TycoonState;
const previousLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('rules-gate-seen:/stadium-tycoon', '1');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request: async (name: string, _options: LockOptions, run: LockGrantedCallback) => run({ name, mode: 'exclusive' }),
  } });
});

afterEach(() => {
  cleanup();
  if (previousLocks) Object.defineProperty(navigator, 'locks', previousLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetMocks();
});

const mount = () => mountPage(<StadiumTycoon />, entry.path);
async function chooseClub() {
  const page = mount();
  const closeRules = within(page.container).queryByRole('button', { name: 'Close the rules' });
  if (closeRules) await act(async () => { fireEvent.click(closeRules); });
  await act(async () => { fireEvent.click(page.container.querySelector('[data-room="league"]')!); });
  const picker = page.container.querySelector<HTMLElement>('[data-club-name-pick]')!;
  await act(async () => { fireEvent.click(within(picker).getByRole('button', { name })); });
  expect(held().clubName).toBe(name);
  return page;
}

async function buyTicket(page: ReturnType<typeof mount>) {
  const home = page.container.querySelector<HTMLElement>('[data-room="stadium"]')!;
  await act(async () => { fireEvent.click(home); });
  await act(async () => { fireEvent.click(page.container.querySelector('[data-office-panel="upgrades"]')!); });
  await act(async () => { fireEvent.click(within(page.container).getByRole('button', { name: /Ticket Office/ })); });
}

it('independently opens the same named career twice and keeps both through a genuine Keeper restore', async () => {
  const first = await chooseClub();
  const a = held();
  const rawA = active();
  expect(isSimulationWorldId(a.worldId)).toBe(true);
  first.unmount();
  const backup = setAsideSave(entry, localStorage, new Date(now));
  expect(backup.ok && backup.backupKey).toBeTruthy();
  if (!backup.ok || !backup.backupKey) throw new Error('Missing backup');
  expect(localStorage.getItem(backup.backupKey)).toBe(rawA);

  const second = await chooseClub();
  const b = held();
  expect(isSimulationWorldId(b.worldId)).toBe(true);
  expect(b.worldId).not.toBe(a.worldId);
  const { worldId: _a, ...firstProfile } = a;
  const { worldId: _b, ...secondProfile } = b;
  expect(secondProfile).toEqual(firstProfile);
  expect(a.league?.seed).toBe(newTycoon(now).league?.seed);
  expect(offeredBackup(entry, localStorage)).toBe(backup.backupKey);
  second.unmount();

  const reopened = mount();
  await buyTicket(reopened);
  expect(held().worldId).toBe(b.worldId);
  expect(held().levels.tickets).toBe(1);
  const rawB = active();
  reopened.unmount();
  expect(stageRestore(entry, backup.backupKey, localStorage, new Date(now))).toEqual({ ok: true });
  await runSaveKeeper();
  expect(active()).toBe(rawA);
  expect(backupKeysOf(entry, localStorage).map(key => localStorage.getItem(key))).toContain(rawB);
  const restored = mount();
  expect(held().worldId).toBe(a.worldId);
  expect(held().levels.tickets).toBe(0);
  expect(active()).toBe(rawA);
  restored.unmount();
});

it('persists the same identity when selling a ground and keeps earlier omission through a real purchase', async () => {
  const fresh = await chooseClub();
  const created = held();
  expect(isSimulationWorldId(created.worldId)).toBe(true);
  fresh.unmount();
  const ready = { ...created, lifetime: prestigeThreshold(created) };
  localStorage.setItem(TYCOON_SAVE_KEY, serializeTycoon(ready, now));
  const game = mount();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Review selling up' })); });
  const sale = screen.getByRole('dialog', { name: 'Sell up review' });
  await act(async () => { fireEvent.click(within(sale).getByRole('button', { name: 'Sell and restart' })); });
  expect(held()).toMatchObject({ rep: 1, clubName: name, worldId: created.worldId });
  game.unmount();

  const legacy = setClubName(newTycoon(now), name);
  const original = serializeTycoon(legacy, now);
  expect(Object.prototype.hasOwnProperty.call(legacy, 'worldId')).toBe(false);
  const damaged = { ...legacy, worldId: 'false world' };
  expect(deserializeTycoon(serializeTycoon(damaged, now), now)).not.toHaveProperty('worldId');
  localStorage.setItem(TYCOON_SAVE_KEY, original);
  const page = mount();
  expect(active()).toBe(original);
  await buyTicket(page);
  expect(active()).toBe(serializeTycoon(buy(deserializeTycoon(original, now)!, 'tickets'), now));
  expect(held()).not.toHaveProperty('worldId');
  page.unmount();
});
