import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { TRANSFERS_2010, transfers10, transferClubs10 } from '@/data/clubManagerTransfers2010';
import { UDINESE_2010 } from '@/data/clubManagerUdinese2010';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, heldPositions, worldRosterFor, loadCareer,
  registerLeagueOverrides, startCareer, trimCareer, signingPositions, buyPlayer,
} from '@/lib/clubManager';

const realRandom = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('2010 sellers'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = realRandom; });

function open(name = 'Brest', previous = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1, playerDestinations: 1,
    ...(previous ? { historicalRoster: UDINESE_2010, historicalTransferCover: 1 as const } : { historicalRoster: TRANSFERS_2010, historicalTransferCover: 1 as const }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(saved.historicalRoster).toEqual(previous ? UDINESE_2010 : TRANSFERS_2010);
  return saved;
}

it('keeps every player, rating and price and changes only the two sides of each deal', () => {
  const before = eraRosters('era2010', UDINESE_2010);
  const after = eraRosters('era2010', TRANSFERS_2010);
  expect(transfers10).toHaveLength(28);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c])).sort())
    .toEqual([...transferClubs10].sort());
  const players = (teams: typeof before) => Object.values(teams).flat().map(p => JSON.stringify(p)).sort();
  expect(players(after)).toEqual(players(before));
  for (const [name, role, age, from, to] of transfers10) {
    const sellers = (teams: typeof before) => Object.keys(teams).filter(c =>
      teams[c].some(r => r.n === name && r.a === age && r.p === role));
    expect(sellers(before), name).toEqual([from]);
    expect(sellers(after), name).toEqual([to]);
  }
});

it.each([false, true])('checks the loaded market and actual playing squads, prior edition %s', previous => {
  const state = open('Brest', previous);
  const market = buildMarket(state);
  expect(market.filter(p => p.name === 'Gianni Munari').map(p => p.club)).toEqual(['Lecce']);
  for (const [name, role, age, from, to] of transfers10) {
    const owner = previous ? from : to;
    const old = previous ? to : from;
    const cards = market.filter(p => p.name === name && p.age === age && p.position === role);
    expect(cards.map(p => p.club), name).toEqual([owner]);
    expect(worldRosterFor(state, owner).filter(p => p.n === name), name).toHaveLength(1);
    expect(worldRosterFor(state, old).some(p => p.n === name), name).toBe(false);
    if (name === 'Yaya Touré') expect(signingPositions(state, cards[0]))
      .toEqual(previous ? ['CM'] : ['CM', 'CAM', 'LM', 'RM']);
  }
  expect(heldPositions(open('Deportivo La Coruña', previous).squad.find(p => p.name === 'Diego Seoane')!))
    .toEqual(previous ? ['RB'] : ['RB', 'LB']);
});

it('rejects the old seller and reopens a move with the correct owner, fee and positions', () => {
  const state = { ...open('Real Madrid'), budget: 200, wageCap: 5000 };
  const card = buildMarket(state).find(p => p.name === 'Yaya Touré')!;
  expect(buyPlayer(state, { ...card, club: 'Barcelona' })).toBeNull();
  const moved = buyPlayer(state, card)!;
  expect(moved).toBeTruthy();
  expect(moved.budget).toBeLessThan(state.budget);
  const saved = loadCareer(JSON.stringify(trimCareer(moved)))!;
  expect(saved.budget).toEqual(moved.budget);
  expect(heldPositions(saved.squad.find(p => p.name === card.name)!)).toEqual(['CM', 'CAM', 'LM', 'RM']);
  expect(worldRosterFor(saved, 'Manchester City').some(p => p.n === card.name)).toBe(false);
  expect(buildMarket(saved).some(p => p.name === card.name)).toBe(false);
});
