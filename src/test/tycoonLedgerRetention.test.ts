import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { makeProspectInBand, newFactory } from '@/lib/wonderkidFactory';
import type { FullTime, RewardsLedger } from '@/lib/tycoonRewards';

type Rewards = typeof import('@/lib/tycoonRewards');
const academy = () => newFactory(1767225600000, 856);
const win = (totalMatches: number): FullTime => ({ totalMatches, result: 'win', away: false });
const draw = (totalMatches: number): FullTime => ({ totalMatches, result: 'draw', away: false });
const bytes = (rewards: Rewards) => localStorage.getItem(rewards.REWARDS_KEY);
const read = (rewards: Rewards): RewardsLedger => JSON.parse(bytes(rewards)!);

async function tabs() {
  const first = await import('@/lib/tycoonRewards');
  const firstStorage = await import('@/lib/safeStorage');
  vi.resetModules();
  const second = await import('@/lib/tycoonRewards');
  return { first, second, firstStorage };
}

function refuseLedgerWrite(rewards: Rewards, action: () => void) {
  const original = Storage.prototype.setItem;
  const before = bytes(rewards);
  const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === rewards.REWARDS_KEY) throw new DOMException('Ledger quota refusal', 'QuotaExceededError');
    original.call(this, key, value);
  });
  try {
    action();
    expect(storage).toHaveBeenCalledWith(rewards.REWARDS_KEY, expect.any(String));
    expect(bytes(rewards)).toBe(before);
  } finally {
    storage.mockRestore();
  }
}

function openClub(rewards: Rewards, minSeq = 1) {
  const state = academy();
  const pending = rewards.commitOpenPack('club', true, (min, max, rng) => makeProspectInBand(state, min, max, rng), minSeq);
  expect(pending).not.toBeNull();
  return pending!;
}

beforeEach(() => { vi.resetModules(); localStorage.clear(); });
afterEach(() => vi.restoreAllMocks());

it('holds a first gem receipt through silent refusal and saves the same bytes before an app reload', async () => {
  const rewards = await import('@/lib/tycoonRewards');
  const { hasPendingSaves, settlePendingSaves } = await import('@/lib/safeStorage');
  const set = Storage.prototype.setItem;
  const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== rewards.REWARDS_KEY) set.call(this, key, value);
  });

  let prepared: string;
  try {
    expect(rewards.recordFullTimes([win(1)])).toBe(3);
    prepared = JSON.stringify(rewards.loadLedger());
    expect(bytes(rewards)).toBeNull();
    expect(hasPendingSaves()).toBe(true);
    expect(settlePendingSaves()).toBe(false);
    expect(storage).toHaveBeenLastCalledWith(rewards.REWARDS_KEY, prepared);
  } finally {
    storage.mockRestore();
  }

  expect(settlePendingSaves()).toBe(true);
  expect(hasPendingSaves()).toBe(false);
  expect(bytes(rewards)).toBe(prepared);
  expect(rewards.recordFullTimes([win(1)])).toBe(0);
  expect(bytes(rewards)).toBe(prepared);
});

it('retries only unacknowledged results against the newest real ledger before reload', async () => {
  const { first, second, firstStorage } = await tabs();
  expect(first.recordFullTimes(Array.from({ length: 25 }, (_, index) => win(index + 1)))).toBe(75);
  refuseLedgerWrite(first, () => expect(first.recordFullTimes([win(26), draw(27)])).toBe(4));
  const pending = openClub(second);
  expect(second.recordFullTimes([win(26)])).toBe(3);
  const accepted = read(second);
  expect(accepted).toMatchObject({ earned: 78, spent: 71, lastMatch: 26, pending });

  expect(firstStorage.settlePendingSaves()).toBe(true);
  expect(firstStorage.hasPendingSaves()).toBe(false);
  const expected = { ...second.cleanLedger(accepted), earned: 79, lastMatch: 27 };
  expect(bytes(first)).toBe(JSON.stringify(expected));
  expect(first.recordFullTimes([win(26), draw(27)])).toBe(0);
});

it('holds a refused gem receipt without overwriting invalid replacement bytes or restoring a removed ledger', async () => {
  const rewards = await import('@/lib/tycoonRewards');
  const { hasPendingSaves, settlePendingSaves } = await import('@/lib/safeStorage');
  expect(rewards.recordFullTimes([win(1)])).toBe(3);
  const accepted = bytes(rewards)!;
  refuseLedgerWrite(rewards, () => expect(rewards.recordFullTimes([win(2)])).toBe(3));
  const unknownLedger = JSON.stringify({ v: 2, earned: 100 });

  localStorage.setItem(rewards.REWARDS_KEY, unknownLedger);
  expect(rewards.loadLedger().earned).toBe(6);
  expect(settlePendingSaves()).toBe(false);
  expect(bytes(rewards)).toBe(unknownLedger);

  localStorage.removeItem(rewards.REWARDS_KEY);
  expect(rewards.loadLedger().earned).toBe(6);
  expect(settlePendingSaves()).toBe(false);
  expect(hasPendingSaves()).toBe(true);
  expect(bytes(rewards)).toBeNull();

  localStorage.setItem(rewards.REWARDS_KEY, accepted);
  expect(settlePendingSaves()).toBe(true);
  expect(hasPendingSaves()).toBe(false);
  expect(read(rewards)).toMatchObject({ earned: 6, lastMatch: 2 });
});

it('retries only the dismissal for the same delivered pack and leaves a newer pack untouched', async () => {
  const { first, second, firstStorage } = await tabs();
  expect(second.recordFullTimes(Array.from({ length: 50 }, (_, index) => win(index + 1)))).toBe(150);
  const delivered = openClub(second);

  refuseLedgerWrite(first, () => expect(first.clearPendingPack(delivered.seq)).toBe(true));
  const expected = JSON.stringify(first.loadLedger());
  expect(firstStorage.hasPendingSaves()).toBe(true);
  expect(firstStorage.settlePendingSaves()).toBe(true);
  expect(bytes(first)).toBe(expected);
  expect(firstStorage.hasPendingSaves()).toBe(false);

  const next = openClub(second);
  refuseLedgerWrite(first, () => expect(first.clearPendingPack(next.seq)).toBe(true));
  expect(second.clearPendingPack(next.seq)).toBe(true);
  expect(second.recordFullTimes(Array.from({ length: 24 }, (_, index) => win(index + 51)))).toBe(72);
  const newer = openClub(second, next.seq + 1);
  const accepted = bytes(second);

  expect(firstStorage.settlePendingSaves()).toBe(true);
  expect(firstStorage.hasPendingSaves()).toBe(false);
  expect(bytes(first)).toBe(accepted);
  expect(first.loadLedger().pending?.seq).toBe(newer.seq);
});

it('keeps a newer paid pack intact when a refused gem credit later saves', async () => {
  const { first, second } = await tabs();
  expect(first.recordFullTimes(Array.from({ length: 25 }, (_, index) => win(index + 1)))).toBe(75);
  refuseLedgerWrite(first, () => expect(first.recordFullTimes([win(26)])).toBe(3));
  expect(first.loadLedger().earned).toBe(78);

  const pending = openClub(second);
  const accepted = read(second);
  expect(accepted).toMatchObject({ earned: 75, spent: 71, lastMatch: 25, opened: { club: 1 }, pending });

  expect(first.recordFullTimes([draw(27)])).toBe(1);
  const expected = { ...second.cleanLedger(accepted), earned: 79, lastMatch: 27 };
  expect(read(first)).toEqual(expected);
  expect(bytes(first)).toBe(JSON.stringify(expected));
});

it('never repeats a refused credit whose match another tab already saved', async () => {
  const { first, second } = await tabs();
  expect(first.recordFullTimes([win(1)])).toBe(3);
  refuseLedgerWrite(first, () => expect(first.recordFullTimes([win(2)])).toBe(3));
  expect(first.loadLedger().earned).toBe(6);

  expect(second.recordFullTimes([win(2), win(3)])).toBe(6);
  const accepted = read(second);
  expect(first.loadLedger().earned).toBe(9);
  expect(first.recordFullTimes([draw(4)])).toBe(1);
  expect(read(first)).toEqual({ ...accepted, earned: 10, lastMatch: 4 });
  expect(first.recordFullTimes([win(2)])).toBe(0);
});

it('keeps the balance and draw unchanged when the ledger silently refuses a paid pack', async () => {
  const { first, second } = await tabs();
  const earned = Array.from({ length: 25 }, (_, index) => win(index + 1));
  expect(first.recordFullTimes(earned)).toBe(75);
  const before = bytes(first);
  const set = Storage.prototype.setItem;
  const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== first.REWARDS_KEY) set.call(this, key, value);
  });

  try {
    expect(() => openClub(first)).toThrow();
    expect(storage).toHaveBeenCalledWith(first.REWARDS_KEY, expect.any(String));
    expect(first.loadLedger()).toMatchObject({ earned: 75, spent: 0, pending: null });
    expect(bytes(first)).toBe(before);
  } finally {
    storage.mockRestore();
  }

  const pack = openClub(first);
  expect(second.loadLedger()).toMatchObject({ earned: 75, spent: 71, pending: pack });
  expect(bytes(first)).not.toBe(before);
});

it('binds a refused pack dismissal to its delivered draw when another tab opens a new pack', async () => {
  const { first, second } = await tabs();
  expect(second.recordFullTimes(Array.from({ length: 50 }, (_, index) => win(index + 1)))).toBe(150);
  const delivered = openClub(second);
  expect(first.clearPendingPack(delivered.seq - 1)).toBe(false);
  refuseLedgerWrite(first, () => expect(first.clearPendingPack(delivered.seq)).toBe(true));
  expect(first.loadLedger().pending).toBeNull();
  expect(read(first).pending?.seq).toBe(delivered.seq);

  expect(second.recordFullTimes([draw(51)])).toBe(1);
  expect(first.loadLedger().earned).toBe(151);
  expect(first.loadLedger().pending).toBeNull();
  expect(second.clearPendingPack(delivered.seq)).toBe(true);
  const newer = openClub(second, delivered.seq + 1);
  const accepted = read(second);
  expect(accepted).toMatchObject({ spent: 142, opened: { club: 2 }, pending: newer });
  expect(first.loadLedger().pending?.seq).toBe(newer.seq);
  expect(first.clearPendingPack(delivered.seq)).toBe(false);

  expect(first.recordFullTimes([draw(52)])).toBe(1);
  expect(read(first)).toEqual({ ...second.cleanLedger(accepted), earned: 152, lastMatch: 52 });
});
