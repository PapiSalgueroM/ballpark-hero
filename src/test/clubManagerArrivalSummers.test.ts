import { afterEach, describe, expect, it, vi } from 'vitest';
import { HISTORICAL_INTAKES } from '@/data/historicalIntakes';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { buildMarket, loadCareer, registerLeagueOverrides, SAVE_KEY, saveCareer, setHistoricalIntake,
  startCareer, startNextSeason, worldRosterFor, worldYear, type CareerState } from '@/lib/clubManager';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

// No assertion inspects the RNG call log. Keep the exact stream
// without retaining every draw made by every club for the season.
const originalRandom = Math.random;
afterEach(() => {
  Math.random = originalRandom;
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

// Exercise each real summer transition with a neutral season summary. Match
// balance and table calculation are independent of this ownership check.
describe.each([2005, 2010, 2015, 2020])('Historical arrivals from %i', start => {
  it('keeps every class in its year, through real rollovers and reloads beyond the last class', async () => {
    const era = 'era' + start;
    await ensureEraRosters(era);
    Math.random = keyedRng('archive-summers-' + start);
    const initial = startCareer('Chelsea', era);
    initial.worldSeed = start;
    let state = setHistoricalIntake(initial, true)!;
    let ownerChecks = 0;
    for (let year = start; year <= 2024; year++) {
      expect(worldYear(state)).toBe(year);
      const arrivals = HISTORICAL_INTAKES.filter(([season, , name]) =>
        season >= start && season <= year && !(start === 2010 && name === 'Heung-min Son'));
      const names = arrivals.map(row => row[2]);
      expect(state.historicalIntake!.joined).toEqual(names);
      expect(saveCareer(state)).toBe(true);
      state = loadCareer()!;
      expect(state.historicalIntake!.joined).toEqual(names);
      const ledger = worldRosterView(state);
      const market = buildMarket(state);
      for (const [season, club, name, age] of arrivals) {
        const key = year + ' ' + name;
        const history = ledger?.records.filter(r => r.origin.name === name) ?? [];
        expect(history.length, key).toBeLessThanOrEqual(1);
        const owner = history[0]?.owner;
        if (year === season) expect(owner, key).toBe(club);
        if (!owner && age + year - season < 32) throw new Error('Missing young player at ' + key);
        if (!owner) {
          expect(market.some(p => p.name === name), key).toBe(false);
          continue;
        }
        const players = worldRosterFor(state, owner).filter(p => p.n === name);
        expect(players, key).toHaveLength(1);
        expect(players[0].a, key).toBe(age + year - season);
        const listings = market.filter(p => p.name === name);
        expect(listings.length, key).toBeLessThanOrEqual(1);
        if (listings.length) expect(listings[0].club, key).toBe(owner);
        ownerChecks++;
      }
      if (year < 2024) state = startNextSeason({ ...state,
        pendingSummary: { season: state.season, club: state.clubName, position: 4 } as NonNullable<CareerState['pendingSummary']> });
    }
    console.log(start, 'through 2024', state.historicalIntake!.joined.length, 'arrivals', ownerChecks, 'ownership checks');
  }, 180000);
});
