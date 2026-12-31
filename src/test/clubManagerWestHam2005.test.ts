import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { ASCOLI_2005 } from '@/data/clubManagerAscoli2005';
import { RACING_2005 } from '@/data/clubManagerRacing2005';
import { GETAFE_2005 } from '@/data/clubManagerGetafe2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { WEST_HAM_2005, westHam05, westHamRoles05 } from '@/data/clubManagerWestHam2005';
import { KAISERSLAUTERN_2005 } from '@/data/clubManagerKaiserslautern2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor, upcomingLoanReturns,
  squadPlacesUsed, januarySpotNotice, squadDepartureRefusal, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const club = 'West Ham';
const previous = KAISERSLAUTERN_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('West Ham September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : WEST_HAM_2005,
  });
}
function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.westHamReturns05).toBe(s.westHamReturns05);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  expect(copy.budget).toBe(s.budget);
  return copy;
}

it('leaves the 20050908 team and its original market intact', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', WEST_HAM_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['West Ham']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['West Ham']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['West Ham']).toEqual(eraRosters('era2005', ITALY_2005)['West Ham']);
  expect(eraRosters('era2005', ITALY_2005)['West Ham']).toEqual(eraRosters('era2005', SIENA_2005)['West Ham']);
  expect(eraRosters('era2005', SIENA_2005)['West Ham']).toEqual(eraRosters('era2005', MESSINA_2005)['West Ham']);
  expect(eraRosters('era2005', MESSINA_2005)['West Ham']).toEqual(eraRosters('era2005', BAYER_2005)['West Ham']);
  expect(eraRosters('era2005', BAYER_2005)['West Ham']).toEqual(eraRosters('era2005', EMPOLI_2005)['West Ham']);
  expect(eraRosters('era2005', EMPOLI_2005)['West Ham']).toEqual(eraRosters('era2005', ASCOLI_2005)['West Ham']);
  expect(eraRosters('era2005', ASCOLI_2005)['West Ham']).toEqual(eraRosters('era2005', RACING_2005)['West Ham']);
  expect(eraRosters('era2005', RACING_2005)['West Ham']).toEqual(eraRosters('era2005', GETAFE_2005)['West Ham']);
  expect(eraRosters('era2005', GETAFE_2005)['West Ham']).toEqual(eraRosters('era2005', WEST_HAM_2005)['West Ham']);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c])).sort()).toEqual([
    'Charlton Athletic', 'Manchester United', 'Portsmouth', 'Racing Santander', club,
  ]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050908);
  expect(old.westHamReturns05).toBeUndefined();
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(12);
  expect(old.squad.some(p => p.name === 'Stephen Bywater')).toBe(true);
  expect(old.squad.some(p => p.name === 'Roy Carroll')).toBe(false);
  expect(upcomingLoanReturns(old)).toEqual([]);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('starts all 30 available players with no synthetic cover, shirt collisions or winter arrivals', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050909);
  expect(s.squad).toHaveLength(30);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(30);
  expect(new Set(westHam05.map(p => p.shirt)).size).toBe(30);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const { name, age, position, nation } of westHam05) {
    expect(s.squad.filter(p => p.name === name), name).toMatchObject([{ age, position, nation }]);
  }
  expect(s.squad.filter(p => p.position === 'GK').map(p => p.name).sort()).toEqual([
    'Jimmy Walker', 'Matt Reed', 'Roy Carroll', 'Shaka Hislop',
  ]);
  for (const n of ['Stephen Bywater', 'Dean Ashton', 'Yaniv Katan', 'Lionel Scaloni']) {
    expect(s.squad.some(p => p.name === n)).toBe(false);
  }
  expect(squadPlacesUsed(s)).toBe(30);
  expect(januarySpotNotice(s)).toMatch(/Bywater.*October/);
  const onePlace = { ...s, squad: s.squad.slice(1) };
  expect(squadPlacesUsed(onePlace)).toBe(30);
  expect(januarySpotNotice(onePlace)).toMatch(/Last spot held/);
  for (const name of ['Tomas Repka', 'Hayden Mullins']) {
    const player = s.squad.find(p => p.name === name)!;
    expect(heldPositions(player)).toContain('RB');
    expect(westHamRoles05(club, 0, { ...player, generated: true })).toBeUndefined();
  }
  const formation = FORMATIONS.find(f => f.name === '4-4-2')!;
  const xi = pickTacticsXI(s.squad, formation, true);
  expect(new Set(xi).size).toBe(11);
  xi.forEach((id, i) => expect(heldPositions(s.squad.find(p => p.id === id)!)
    .some(pos => formation.slots[i].allowed.includes(pos))).toBe(true));
});

it('holds the return spot for all signings and keeps 14 players after both loans end', () => {
  const s = resume(open());
  const owned = s.squad.filter(p => !p.onLoan);
  const borrowed = s.squad.filter(p => p.onLoan);
  const seller = owned.find(p => p.position !== 'GK')!;
  const full = s.freeAgents!.find(p => freeAgentBlock(s, p) === 'squadFull')!;
  expect(full).toBeDefined();
  const reserved = { ...s, squad: [...owned.slice(0, -1), ...borrowed] };
  expect(reserved.squad).toHaveLength(29);
  expect(freeAgentBlock(reserved, full)).toBe('squadFull');
  expect(signFreeAgent(reserved, full.name)).toBeNull();
  const market = buildMarket(reserved);
  expect(market.length).toBeGreaterThan(0);
  expect(buyPlayer(reserved, market[0])).toBeNull();
  const players = [seller, ...owned.filter(p => p !== seller)];
  const reduced = (count: number) => ({ ...s, squad: [...players.slice(0, count), ...borrowed] });
  expect(squadDepartureRefusal(reduced(14), seller)).toMatch(/14 players after the loans end/);
  expect(squadDepartureRefusal(reduced(15), seller)).toBeNull();
  for (const p of borrowed) expect(squadDepartureRefusal(s, p)).toMatch(/on loan to you/);
});

it('separates the owner and playing registration before the recall', () => {
  const s = resume(open('Liverpool'));
  const market = buildMarket(s);
  for (const [name, owner, playing] of [
    ['Stephen Bywater', club, 'Coventry City'], ['David Bellion', 'Manchester United', club],
    ['Jérémie Aliadière', 'Arsenal', club],
  ]) {
    const records = worldRosterView(s)!.records.filter(r => r.origin.name === name);
    expect(records, name).toHaveLength(1);
    expect(records[0].owner).toBe(owner);
    expect(worldRosterFor(s, playing).filter(p => p.n === name), name).toHaveLength(1);
    expect(worldRosterFor(s, owner).some(p => p.n === name)).toBe(false);
    expect(market.some(p => p.name === name)).toBe(false);
  }
  expect(worldRosterFor(s, club).map(p => p.n).sort()).toEqual(westHam05.map(p => p.name).sort());
});

it('rejects corrupted return counts, mixed editions and false ownership without damaging a good slot', () => {
  const s = open();
  const save = JSON.stringify(trimCareer(s));
  for (const westHamReturns05 of [undefined, -1, 0.5, 1, 3, 4]) {
    expect(loadCareer(JSON.stringify({ ...JSON.parse(save), westHamReturns05 }))).toBeNull();
  }
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), januaryReturns20: 0 }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), loanHandover05: '2005-10-20', westHamReturns05: 1 }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), historicalRoster: previous }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), loanedOut: [] }))).toBeNull();
  const game = JSON.parse(save);
  game.squad.find((p: { name: string }) => p.name === 'David Bellion').loanFrom = 'Arsenal';
  expect(loadCareer(JSON.stringify(game))).toBeNull();
  expect(loadCareer(save)?.squad).toHaveLength(30);
});

it('rejects stale owner cards and completes a real purchase from the correct edition only once', () => {
  const old = open('Liverpool', true), fresh = open('Liverpool');
  const prior = buildMarket(old), current = buildMarket(fresh);
  for (const name of ['Roy Carroll', 'Paul Konchesky', 'Yossi Benayoun', 'Shaka Hislop']) {
    const before = prior.find(p => p.name === name)!;
    const now = current.filter(p => p.name === name);
    expect(before?.club).not.toBe(club);
    expect(now, name).toHaveLength(1);
    expect(now[0].club).toBe(club);
    expect(buyPlayer(fresh, before)).toBeNull();
    expect(buyPlayer(old, now[0])).toBeNull();
  }
  const row = current.find(p => p.name === 'Hayden Mullins')!;
  const signed = resume(buyPlayer(fresh, row)!);
  expect(signed.squad.find(p => p.name === row.name)?.verifiedPositions).toContain('RB');
  expect(worldRosterFor(signed, club).some(p => p.n === row.name)).toBe(false);
  expect(buyPlayer(signed, row)).toBeNull();
});

it('shows exact quotes, dated owners and the estimated prices on the correct edition only', () => {
  const home = clubEditions(club).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(home, WEST_HAM_2005)!.players;
  expect(rows).toHaveLength(30);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(9);
  expect(openingSnapshot(home, previous)!.players.filter(p => p.details?.estimated)).toHaveLength(0);
  for (const p of westHam05) {
    const details = rows.find(r => r.name === p.name)!.details!;
    if ('priceEur' in p) expect(details.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    expect(details.estimated).toBe('estimatedGbpM' in p);
    expect(details.parent).toBe('parent' in p ? p.parent : undefined);
  }
});

it('reproduces nine estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  for (const p of westHam05) {
    if (!('estimatedGbpM' in p)) continue;
    const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
      .filter(row => row.p === p.position && Math.abs(row.a - p.age) <= gap).map(row => row.v / mid(c)));
    let peers: number[] = [];
    for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
    for (let gap = 3; gap <= 7 && peers.length < 6; gap++) peers = ratios(Object.keys(raw), gap);
    expect(peers.length).toBeGreaterThanOrEqual(6);
    if (p.name === 'Teddy Sheringham') expect(peers).toHaveLength(8);
    expect(p.estimatedGbpM, p.name).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
  }
});
