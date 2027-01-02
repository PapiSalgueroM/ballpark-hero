import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMarket, buyPlayer, ensureEraRosters, loadCareer, startCareer, trimCareer } from '@/lib/clubManager';
import { projectedWorldFor } from '@/lib/clubManagerEras';

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe('Club Manager market projections across careers', () => {
  it('shares the opening list while keeping purchases, removals and cash in the right save', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    const initial = startCareer('Everton');
    const state = { ...initial, budget: 500, wageCap: 500, transferWindow: 'summer' as const, worldSeed: 0 };
    const other = { ...state, worldSeed: 4294967295 };
    const before = JSON.stringify(other);
    const first = buildMarket(state), second = buildMarket(other);
    expect(first.length).toBeGreaterThan(1000);
    expect(first).not.toBe(second);
    // A ledger can add private entries. Only the base offers are shared.
    const bare = buildMarket({ ...state, worldRoster: undefined });
    const same = buildMarket({ ...other, worldRoster: undefined });
    expect(bare.length).toBeGreaterThan(1000);
    expect(bare.every((p, i) => p === same[i])).toBe(true);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    const target = first.find(p => p.club === 'Arsenal' && p.age < 29 && p.position !== 'GK')!;
    const listing = JSON.stringify(target);
    const signed = buyPlayer(state, target)!;
    expect(signed).toBeTruthy();
    expect(signed.budget).toBeLessThan(other.budget);
    const saved = loadCareer(JSON.stringify(trimCareer(signed)))!;
    expect(saved.squad.some(p => p.name === target.name)).toBe(true);
    expect(buildMarket(saved).some(p => p.name === target.name)).toBe(false);
    expect(JSON.stringify(other)).toBe(before);
    expect(JSON.stringify(buildMarket(other).find(p => p.name === target.name))).toBe(listing);
    expect(buildMarket({ ...other, retiredNames: [target.name] }).some(p => p.name === target.name)).toBe(false);
    expect(JSON.stringify(buildMarket(state).find(p => p.name === target.name))).toBe(listing);
  });

  it('evicts an older world, keeps a recently viewed one and reconstructs every row without drawing randomness', async () => {
    await ensureEraRosters('era2005');
    const old = projectedWorldFor('era2005', 1, 33);
    const data = JSON.stringify(old);
    const current = projectedWorldFor('now', 0, 10);
    const random = vi.spyOn(Math, 'random');
    for (let seed = 34; seed <= 40; seed++) {
      projectedWorldFor('era2005', 1, seed);
      expect(projectedWorldFor('now', 0, seed)).toBe(current);
    }
    const rebuilt = projectedWorldFor('era2005', 1, 33);
    expect(rebuilt === old).toBe(false);
    expect(JSON.stringify(rebuilt)).toBe(data);
    expect(projectedWorldFor('era2005', 1, 40)).not.toBe(rebuilt);
    expect(random).not.toHaveBeenCalled();
  });
});
