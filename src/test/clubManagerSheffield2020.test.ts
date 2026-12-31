import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, loadCareer, oppRosterFor, playNextEntry,
  registerLeagueOverrides, shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { ensureAllEraRosters, projectedRoster } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const team = 'Sheffield United';
const start = (name: string, updated = true) => startCareer(name, 'era2020', undefined, undefined, undefined, undefined, {
  roster2020: updated ? 1 : undefined, historicalGermanPyramid: 1, historicalGermanTier: 1,
  historicalEnglishPyramid: 1, historicalEfl: 1, historicalAcademyIds: 1, historicalMatchdayCover: 1,
  inSeasonRatings: true, worldRatingTiming: true,
});
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('150|test')); });
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it('keeps both editions playable and isolates later projections and save slots', () => {
  const past = start(team, false);
  const old = projectedRoster(team, 2, 'era2020', 7);
  let state = start(team);
  const archive = clubEditions(team).find(e => e.id === 'era2020')!;
  expect(openingSnapshot(archive)!.players).toHaveLength(14);
  const names = state.squad.map(p => p.name).sort();
  expect(openingSnapshot(archive, 1)!.players.map(p => p.name).sort()).toEqual(names);
  expect(new Set(names).size).toBe(25);
  expect(state.squad.filter(p => p.position === 'CB').map(p => p.name).sort())
    .toEqual(['Chris Basham', 'Jack Robinson', 'John Egan', 'Kean Bryan', 'Phil Jagielka']);
  expect(state.squad.filter(p => p.position === 'GK')).toHaveLength(3);
  for (let i = 0; i < 8 && !state.table.some(r => r.w + r.d + r.l); i++) {
    const turn = playNextEntry(state, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    state = turn.state;
  }
  expect(state.table.some(r => r.w + r.d + r.l)).toBe(true);
  expect(read(state)?.roster2020).toBe(1);
  expect(read(state)?.squad.map(p => p.name).sort()).toEqual(names);
  expect(loadCareer(JSON.stringify({ ...trimCareer(state), roster2020: 2 }))).toBeNull();
  expect(projectedRoster(team, 2, 'era2020', 7, 1)).not.toEqual(old);
  expect(projectedRoster(team, 2, 'era2020', 7)).toEqual(old);
  const loaded = read(past)!;
  expect(loaded.squad.filter(p => !p.isYouth)).toHaveLength(14);
  expect(loaded.squad.filter(p => p.isYouth)).toHaveLength(4);
  expect(loaded.squad).toEqual(past.squad);
  expect(read(past)?.roster2020).toBeUndefined();
});

it('sells only from the current club and removes the signing from the opposition after reload', () => {
  const s = start('Arsenal');
  const market = buildMarket(s);
  for (const [name, club] of [['Dean Henderson', 'Manchester United'], ['Callum Robinson', 'West Brom'],
    ['Oliver Burke', team], ['Ethan Ampadu', team], ['John Egan', team]]) {
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  }
  const p = market.find(m => m.name === 'John Egan')!;
  expect(market.filter(m => m.club === team && shownNation(s.eraId, m))).toHaveLength(25);
  expect(buyPlayer(s, { ...p, club: 'RB Leipzig' })).toBeNull();
  expect(buyPlayer(s, { ...p, club: 'Leeds United' })).toBeNull();
  expect(buyPlayer(s, { ...p, price: 1 })).toBeNull();
  const bought = read(buyPlayer(s, p)!)!;
  expect(shownNation(bought.eraId, bought.squad.find(m => m.name === p.name)!)).toBe('Ireland');
  expect(bought.budget).toBeCloseTo(s.budget - p.price);
  expect(bought.squad.filter(m => m.name === p.name)).toHaveLength(1);
  expect(oppRosterFor(bought, team).some(m => m.n === p.name)).toBe(false);
  expect(buildMarket(bought).some(m => m.name === p.name)).toBe(false);
});
