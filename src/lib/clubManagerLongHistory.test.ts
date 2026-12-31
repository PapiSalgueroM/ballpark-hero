import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';
import { compressToUTF16 } from 'lz-string';
import { loadCareer, saveCareer, startCareer, trimCareer, type CareerState } from './clubManager';
import { packCareerPairs, serializeParkedCareer, unpackParkedCareer } from './clubManagerParkedSave';
import { pairLedgerSignature, PARKED_PAIR_SAVE_VERSION, PARKED_HISTORY_SAVE_VERSION, parkedKey, SAVE_KEY } from './clubManagerSaveKeys';
import { readSlots, switchSlot } from './clubManagerSlots';
import { savedGames } from '@/data/continueSaves';
import { keepUpdateCopies } from './saveKeeper';
import { saveFence } from './saveFence';

function managed(seasons = 25): CareerState {
  const history = Array.from({ length: seasons }, (_, i) => ({
    season: i + 1, club: i < 5 ? 'Everton' : 'Barcelona', position: i % 10 + 1, points: 88 - i,
    trophies: i % 3 ? [] : ['Champions League', 'Copa del Rey'],
    leagueRecord: { w: 25, d: 4, l: 9, gf: 83, ga: 41 },
    futureDetail: { keeper: 'Álex García', award: 'Keeper of the year', tags: ['東京', '🏆', i] },
  }));
  return trimCareer({ ...startCareer('Barcelona'), season: seasons + 1, history, pairResults: {} });
}

function originalPacking(c: CareerState) {
  const pairResults = compressToUTF16(JSON.stringify(c.pairResults));
  return JSON.stringify({ ...c, saveVersion: PARKED_PAIR_SAVE_VERSION, pairResults, pairSignature: pairLedgerSignature(pairResults) });
}

beforeEach(() => { localStorage.clear(); saveFence.release(SAVE_KEY); });
afterEach(() => { vi.restoreAllMocks(); saveFence.release(SAVE_KEY); });

describe('Club Manager long histories', () => {
  it('keeps the existing packing through 15 seasons, and opens a longer old save without any write', () => {
    const before = managed(15);
    expect(packCareerPairs(before)).toBe(originalPacking(before));
    const long = managed();
    for (const bytes of [originalPacking(long), JSON.stringify(long)]) {
      localStorage.setItem(SAVE_KEY, bytes);
      expect(readSlots()[0].summary?.clubName).toBe('Barcelona');
      expect(loadCareer()?.history).toEqual(long.history);
      expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
      expect(Object.keys(localStorage)).toEqual([SAVE_KEY]);
    }
  });

  it.each([16, 25, 40])('retains all fields, unfamiliar details and order after %i seasons', n => {
    const long = managed(n);
    const before = JSON.stringify(long);
    const raw = serializeParkedCareer(long);
    expect(JSON.parse(raw).saveVersion).toBe(PARKED_HISTORY_SAVE_VERSION);
    expect(raw.length).toBeLessThan(originalPacking(long).length);
    expect(unpackParkedCareer(raw)).toBe(before);
    expect(JSON.stringify(long)).toBe(before);
    localStorage.setItem(SAVE_KEY, raw);
    expect(keepUpdateCopies(localStorage)).toBe(0);
    expect(savedGames(localStorage, true).map(row => row.entry.path)).toContain('/club-manager?slot=1');
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
    expect(switchSlot(2)).toBe(true);
    expect(localStorage.getItem(parkedKey(1))).toBe(raw);
    expect(switchSlot(1)).toBe(true);
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
    expect(loadCareer()?.history).toEqual(long.history);
    expect(saveCareer(long)).toBe(true);
    expect(unpackParkedCareer(localStorage.getItem(SAVE_KEY)!)).toBe(before);
  });

  it('detects broken, truncated, relabelled and malformed histories without dropping their bytes', () => {
    const long = managed();
    const packed = JSON.parse(packCareerPairs(long)!);
    const invalid = compressToUTF16(JSON.stringify(long.history.map((row, i) => i ? row : { ...row, trophies: [1] })));
    for (const patch of [
      { historySignature: 0 }, { history: packed.history.slice(1) },
      { history: invalid, historySignature: pairLedgerSignature(invalid) },
      { saveVersion: PARKED_PAIR_SAVE_VERSION }, { pairSignature: -1 },
    ]) {
      const raw = JSON.stringify({ ...packed, ...patch });
      localStorage.setItem(SAVE_KEY, raw);
      saveFence.adopt(SAVE_KEY);
      expect(unpackParkedCareer(raw)).toBeNull();
      expect(readSlots()[0].damaged).toBe(true);
      expect(loadCareer()).toBeNull();
      expect(saveCareer(long)).toBe(false);
      expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
    }
  });

  it('keeps the earlier compact save when storage refuses the first longer history', () => {
    const old = originalPacking(managed(15));
    localStorage.setItem(SAVE_KEY, old);
    saveFence.adopt(SAVE_KEY);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === SAVE_KEY) {
        attempts.push(value);
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return set.call(this, key, value);
    });
    const next = managed(16);
    expect(saveCareer(next)).toBe(false);
    expect(attempts).toEqual([packCareerPairs(next)]);
    expect(localStorage.getItem(SAVE_KEY)).toBe(old);
  });
});
