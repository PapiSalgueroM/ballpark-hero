/**
 * Round 928: the three manager slots, on the real engine's save shape.
 * scripts/simClubManagerSlots.mjs plays whole careers through the swap; this
 * file holds the storage rules one at a time.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SAVE_KEY, saveCareer, startCareer, leanCareer, trimCareer, worldSeasonLabel, loadCareer, sortedWorldTable } from '@/lib/clubManager';
import { fenceKeyOf } from '@/lib/saveFence';
import { compressToUTF16 } from 'lz-string';
import { PARKED_PAIR_SAVE_VERSION, pairLedgerSignature, readableClubManagerSave } from '@/lib/clubManagerSaveKeys';
import { serializeParkedCareer, unpackParkedCareer } from '@/lib/clubManagerParkedSave';
import { savedGames } from '@/data/continueSaves';
import { keepUpdateCopies } from '@/lib/saveKeeper';
import { LAND_ON_HUB_KEY, markLandOnHub, takeLandOnHub } from '@/lib/clubManagerLanding';
import {
  SLOTS_INDEX_KEY, parkedKey, activeSlot, readSlots, switchSlot, deleteSlot, slotEraId, summarize,
  READABLE_SAVE_VERSION,
} from '@/lib/clubManagerSlots';

const career = (club: string) => startCareer(club);
const keys = () => Object.keys(localStorage).sort();

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('an old save, from before slots', () => {
  it('is slot 1, and reading the slots writes nothing', () => {
    const bytes = JSON.stringify(trimCareer(career('Everton')));
    localStorage.setItem(SAVE_KEY, bytes);
    const views = readSlots();
    expect(activeSlot()).toBe(1);
    expect(views.map(v => !!v.summary)).toEqual([true, false, false]);
    expect(views[0].active).toBe(true);
    expect(views[0].summary?.clubName).toBe('Everton');
    expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
    expect(keys()).toEqual([SAVE_KEY]);
  });
});

describe('switching', () => {
  it('parks the outgoing career lean and brings the incoming one to SAVE_KEY', () => {
    const a = career('Everton');
    localStorage.setItem(SAVE_KEY, JSON.stringify(a));
    expect(switchSlot(2)).toBe(true);
    expect(activeSlot()).toBe(2);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(localStorage.getItem(parkedKey(1))).toBe(JSON.stringify(leanCareer(a)));

    const b = career('Lincoln City');
    localStorage.setItem(SAVE_KEY, JSON.stringify(b));
    expect(switchSlot(1)).toBe(true);
    expect(activeSlot()).toBe(1);
    expect(localStorage.getItem(SAVE_KEY)).toBe(JSON.stringify(leanCareer(a)));
    expect(localStorage.getItem(parkedKey(2))).toBe(JSON.stringify(leanCareer(b)));
    expect(localStorage.getItem(parkedKey(1))).toBeNull();
    /* Back on slot 1 the index is gone again, exactly as before slots. */
    expect(localStorage.getItem(SLOTS_INDEX_KEY)).toBeNull();
    expect(readSlots().map(v => v.summary?.clubName ?? null)).toEqual(['Everton', 'Lincoln City', null]);
  });

  it('parks the career held in memory when it is handed in', () => {
    const a = career('Everton');
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...a, season: 1 }));
    const fresher = { ...a, season: 4 };
    expect(switchSlot(3, fresher)).toBe(true);
    expect(summarize(localStorage.getItem(parkedKey(1)))?.season).toBe(4);
  });

  it('keeps an unreadable save byte for byte when it is parked', () => {
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(switchSlot(2)).toBe(true);
    expect(localStorage.getItem(parkedKey(1))).toBe('{not json');
    expect(readSlots()[0].damaged).toBe(true);
  });
});


describe('lossless pair storage for parked careers', () => {
  const fullLedger = () => {
    const c = career('Everton');
    const pairs: Record<string, [number, number]> = {};
    for (const home of c.leagueClubs) {
      for (const away of c.leagueClubs.filter(away => away !== home)) pairs[home + '|' + away] = [2, 1];
    }
    c.pairResults = { premier: pairs, ucl: { 'A|B': [0, 2] } };
    return c;
  };

  it('retains compact results across an empty summer ledger and the next played season', () => {
    const first = career('Everton');
    const next = { ...first, season: 2, week: 0, pairResults: {} };
    expect(saveCareer(next)).toBe(true);
    expect(switchSlot(2, next)).toBe(true);
    const parked = localStorage.getItem(parkedKey(1))!;
    expect(JSON.parse(parked).saveVersion).toBe(PARKED_PAIR_SAVE_VERSION);
    expect(unpackParkedCareer(parked)).toBe(JSON.stringify(leanCareer(next)));
    expect(switchSlot(1)).toBe(true);
    const played = { ...next, week: 5, pairResults: fullLedger().pairResults };
    expect(saveCareer(played)).toBe(true);
    const stored = localStorage.getItem(SAVE_KEY)!;
    const plain = JSON.stringify(trimCareer(played));
    expect(JSON.parse(stored).saveVersion).toBe(PARKED_PAIR_SAVE_VERSION);
    expect(unpackParkedCareer(stored)).toBe(plain);
    expect(stored.length).toBeLessThan(plain.length - 5000);
    expect(keys().some(key => key.startsWith(SAVE_KEY + '.broken-'))).toBe(false);
  });

  it('packs a parked ledger and restores every result without expanding its active bytes', () => {
    const original = fullLedger();
    const plain = JSON.stringify(leanCareer(original));
    localStorage.setItem(SAVE_KEY, plain);
    const table = sortedWorldTable(original, 'premier', original.table);

    expect(switchSlot(2)).toBe(true);
    const raw = localStorage.getItem(parkedKey(1))!;
    const packed = JSON.parse(raw);
    expect(packed.saveVersion).toBe(PARKED_PAIR_SAVE_VERSION);
    expect(readableClubManagerSave(packed)).toBe(false);
    expect(typeof packed.pairResults).toBe('string');
    expect(plain.length - raw.length).toBeGreaterThan(5_000);
    expect(unpackParkedCareer(raw)).toBe(plain);
    expect(savedGames(localStorage, true).map(({ entry }) => entry.path)).toContain('/club-manager?slot=1');
    expect(loadCareer(raw)?.pairResults).toEqual(original.pairResults);

    expect(switchSlot(1)).toBe(true);
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
    expect(sortedWorldTable(loadCareer()!, 'premier', original.table)).toEqual(table);
  });

  it('offers an active packed manager from Home without changing the save', () => {
    const c = fullLedger();
    const raw = serializeParkedCareer(c);
    expect(JSON.parse(raw).saveVersion).toBe(PARKED_PAIR_SAVE_VERSION);
    localStorage.setItem(SAVE_KEY, raw);
    localStorage.setItem(SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 3 }));

    expect(savedGames(localStorage, true).map(({ entry }) => entry.path)).toContain('/club-manager?slot=3');
    expect(readSlots()[2]).toMatchObject({ active: true, damaged: false, summary: { clubName: 'Everton' } });
    expect(loadCareer()?.pairResults).toEqual(c.pairResults);
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
  });

  it('does not make update copies of a readable active packed manager on boot', () => {
    const raw = serializeParkedCareer(fullLedger());
    expect(JSON.parse(raw).saveVersion).toBe(PARKED_PAIR_SAVE_VERSION);
    localStorage.setItem(SAVE_KEY, raw);
    expect(keepUpdateCopies(localStorage)).toBe(0);
    expect(keepUpdateCopies(localStorage)).toBe(0);
    expect(keys()).toEqual([SAVE_KEY]);
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
  });

  it('refuses a checksum-valid but invalid active pair ledger and keeps its exact recovery bytes', () => {
    const raw = JSON.parse(serializeParkedCareer(fullLedger()));
    const wrongShape = compressToUTF16('{"wrong":{"A|B":[3,-1]}}');
    const damaged = JSON.stringify({ ...raw, pairResults: wrongShape, pairSignature: pairLedgerSignature(wrongShape) });
    localStorage.setItem(SAVE_KEY, damaged);
    expect(savedGames(localStorage, true).map(({ entry }) => entry.path)).not.toContain('/club-manager?slot=1');
    expect(readSlots()[0]).toMatchObject({ summary: null, damaged: true });
    expect(loadCareer()).toBeNull();
    expect(keepUpdateCopies(localStorage)).toBe(1);
    expect(keepUpdateCopies(localStorage)).toBe(0);
    const backups = keys().filter(key => key.startsWith(SAVE_KEY + '.broken-'));
    expect(backups).toHaveLength(1);
    expect(localStorage.getItem(backups[0])).toBe(damaged);
    expect(localStorage.getItem(SAVE_KEY)).toBe(damaged);
  });

  it('switches to a packed career when the corresponding plain write would hit quota', () => {
    const raw = serializeParkedCareer(fullLedger());
    const plain = unpackParkedCareer(raw)!;
    expect(plain.length - raw.length).toBeGreaterThan(5_000);
    localStorage.setItem(parkedKey(2), raw);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === SAVE_KEY) {
        attempts.push(value);
        if (value.length > raw.length) throw new DOMException('quota', 'QuotaExceededError');
      }
      return set.call(this, key, value);
    });

    expect(switchSlot(2)).toBe(true);
    expect(activeSlot()).toBe(2);
    expect(attempts).toEqual([raw]);
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
    expect(localStorage.getItem(parkedKey(2))).toBeNull();
  });

  it('keeps small saves plain and leaves old pre-codec parked bytes unchanged when opened', () => {
    const old = JSON.stringify(leanCareer(career('Lincoln City')));
    expect(serializeParkedCareer(JSON.parse(old))).toBe(old);
    localStorage.setItem(parkedKey(3), old);
    expect(switchSlot(3)).toBe(true);
    expect(localStorage.getItem(SAVE_KEY)).toBe(old);
  });

  it('never exposes a bad packed ledger as a playable manager or loses its recovery bytes', () => {
    const packed = JSON.parse(serializeParkedCareer(fullLedger()));
    const truncated = JSON.stringify({ ...packed, pairResults: packed.pairResults.slice(0, -4) });
    localStorage.setItem(parkedKey(2), truncated);
    expect(savedGames(localStorage, true).map(({ entry }) => entry.path)).not.toContain('/club-manager?slot=2');
    const wrongShape = compressToUTF16('{"wrong":{"A|B":[3,-1]}}');
    for (const damaged of [truncated, JSON.stringify({ ...packed, pairResults: wrongShape, pairSignature: pairLedgerSignature(wrongShape) })]) {
      localStorage.setItem(parkedKey(2), damaged);
      expect(loadCareer(damaged)).toBeNull();
      expect(readSlots()[1]).toMatchObject({ summary: null, damaged: true });
      expect(localStorage.getItem(parkedKey(2))).toBe(damaged);
    }
  });
});

describe('a store that refuses the write', () => {
  const refuse = (pred: (k: string) => boolean) => {
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (pred(k)) throw new DOMException('quota', 'QuotaExceededError');
      return real.call(this, k, v);
    });
  };

  it('never loses the outgoing career when the park is refused', () => {
    const a = JSON.stringify(career('Everton'));
    const b = JSON.stringify(leanCareer(career('Lincoln City')));
    localStorage.setItem(SAVE_KEY, a);
    localStorage.setItem(parkedKey(2), b);
    refuse(k => k === parkedKey(1));
    expect(switchSlot(2)).toBe(false);
    expect(localStorage.getItem(SAVE_KEY)).toBe(a);
    expect(localStorage.getItem(parkedKey(2))).toBe(b);
    expect(activeSlot()).toBe(1);
  });

  it('rolls the park and the index back when SAVE_KEY is refused', () => {
    const a = JSON.stringify(career('Everton'));
    const b = JSON.stringify(leanCareer(career('Lincoln City')));
    localStorage.setItem(SAVE_KEY, a);
    localStorage.setItem(parkedKey(2), b);
    refuse(k => k === SAVE_KEY);
    expect(switchSlot(2)).toBe(false);
    expect(localStorage.getItem(SAVE_KEY)).toBe(a);
    expect(localStorage.getItem(parkedKey(2))).toBe(b);
    expect(localStorage.getItem(parkedKey(1))).toBeNull();
    expect(activeSlot()).toBe(1);
  });
});

describe('deleting and reading', () => {
  it('deletes one slot and leaves the others', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(career('Everton')));
    localStorage.setItem(parkedKey(3), JSON.stringify(leanCareer(career('Lincoln City'))));
    deleteSlot(3);
    expect(localStorage.getItem(parkedKey(3))).toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();
    deleteSlot(1);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('reads the manager, the era and the trophies without opening the save', () => {
    const c = { ...career('Everton'), eraId: 'era2010', startYear: 2010, season: 3, manager: { name: ' Ada Testfield ', nationality: 'England', background: 'analyst', style: 'balanced' }, trophies: [{ name: 'Cup', emoji: '', season: 2 }] };
    localStorage.setItem(parkedKey(2), JSON.stringify(c));
    const s = readSlots()[1].summary!;
    expect(s.managerName).toBe('Ada Testfield');
    expect(s.trophies).toBe(1);
    expect(s.worldSeason).toBe('2012-13');
    expect(s.eraId).toBe('era2010');
    expect(s.eraLabel).toBe('2010-11');
    expect(s.historic).toBe(true);
    expect(slotEraId(2)).toBe('era2010');
    expect(slotEraId(1)).toBeNull();
    expect(slotEraId(3)).toBeNull();
  });

  /* Round 928 review: a save loadCareer refuses used to get a Resume Career
     tile that could not open, and New manager refused the slot. */
  it('reads a save loadCareer would refuse as unreadable, never as a career', () => {
    expect(career('Everton').saveVersion).toBe(READABLE_SAVE_VERSION);
    const good = career('Everton');
    expect(summarize(JSON.stringify(good))?.clubName).toBe('Everton');
    expect(summarize(JSON.stringify({ ...good, saveVersion: 2 }))).toBeNull();
    for (const field of ['squad', 'calendar', 'xiIds', 'table'] as const) {
      expect(summarize(JSON.stringify({ ...good, [field]: undefined }))).toBeNull();
    }
    localStorage.setItem(parkedKey(2), JSON.stringify({ ...good, saveVersion: 2 }));
    expect(readSlots()[1]).toMatchObject({ summary: null, damaged: true });
  });

  it('labels the world season with the engine\'s own rule', () => {
    const c = career('Everton');
    expect(summarize(JSON.stringify({ ...c, season: 4 }))?.worldSeason).toBe(worldSeasonLabel({ ...c, season: 4 }));
    const noClock = { ...c, season: 2 } as Partial<typeof c>;
    delete noClock.startYear;
    expect(summarize(JSON.stringify(noClock))?.worldSeason).toBe(worldSeasonLabel(noClock as typeof c));
  });

  it('ignores an index that names no slot', () => {
    localStorage.setItem(SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 7 }));
    expect(activeSlot()).toBe(1);
    localStorage.setItem(SLOTS_INDEX_KEY, 'garbage');
    expect(activeSlot()).toBe(1);
  });
});

describe('Round 1323: the carry on lands on the hub, once, in this tab', () => {
  it('a mark is taken once and is never in localStorage', () => {
    sessionStorage.clear();
    expect(takeLandOnHub()).toBe(false);
    markLandOnHub();
    expect(LAND_ON_HUB_KEY.startsWith('dukb-club-manager')).toBe(false);
    expect(localStorage.getItem(LAND_ON_HUB_KEY)).toBeNull();
    expect(takeLandOnHub()).toBe(true);
    expect(takeLandOnHub()).toBe(false);
  });

  it('a session store that refuses the mark lands on the managers screen, and never throws', () => {
    sessionStorage.clear();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('quota', 'QuotaExceededError'); });
    expect(() => markLandOnHub()).not.toThrow();
    vi.restoreAllMocks();
    expect(takeLandOnHub()).toBe(false);
  });
});

describe('Round 1323: the swap and the delete go through the save fence', () => {
  it('a swap and a delete of the active career each move the generation', () => {
    const gen = () => Number(localStorage.getItem(fenceKeyOf(SAVE_KEY)) ?? 0);
    localStorage.setItem(SAVE_KEY, JSON.stringify(career('Everton')));
    const g0 = gen();
    expect(switchSlot(2)).toBe(true);
    expect(gen()).toBe(g0 + 1);
    localStorage.setItem(SAVE_KEY, JSON.stringify(career('Lincoln City')));
    deleteSlot(2);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    expect(gen()).toBe(g0 + 2);
  });
});

describe('Round 1343: a retired career on its tile', () => {
  it('says retired only when the save holds a retirement, and a damaged save is still unreadable', () => {
    const good = startCareer('Everton');
    expect(summarize(JSON.stringify(good))).not.toHaveProperty('retired');
    const retired = { ...good, retired: { season: 1, worldSeason: '2026-27', when: 'midSeason', club: 'Everton', week: 0, position: 1, played: 0, points: 0 } };
    expect(summarize(JSON.stringify(retired))?.retired).toBe(true);
    expect(summarize(JSON.stringify({ ...good, retired: true }))).not.toHaveProperty('retired');
    expect(summarize(JSON.stringify({ ...retired, saveVersion: 2 }))).toBeNull();
    expect(summarize('{not json')).toBeNull();
  });
});
