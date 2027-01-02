import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { ASCOLI_2005 } from '@/data/clubManagerAscoli2005';
import { RACING_2005 } from '@/data/clubManagerRacing2005';
import { GETAFE_2005, getafe05, getafeMoves05, getafeRoles05 } from '@/data/clubManagerGetafe2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { WEST_HAM_2005 } from '@/data/clubManagerWestHam2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor,
  squadDepartureRefusal, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Getafe';
const previous = WEST_HAM_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Getafe September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : GETAFE_2005,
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

it('keeps the previous edition pinned and changes only the four registration lists', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', GETAFE_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Getafe']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Getafe']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Getafe']).toEqual(eraRosters('era2005', ITALY_2005)['Getafe']);
  expect(eraRosters('era2005', ITALY_2005)['Getafe']).toEqual(eraRosters('era2005', SIENA_2005)['Getafe']);
  expect(eraRosters('era2005', SIENA_2005)['Getafe']).toEqual(eraRosters('era2005', MESSINA_2005)['Getafe']);
  expect(eraRosters('era2005', MESSINA_2005)['Getafe']).toEqual(eraRosters('era2005', BAYER_2005)['Getafe']);
  expect(eraRosters('era2005', BAYER_2005)['Getafe']).toEqual(eraRosters('era2005', EMPOLI_2005)['Getafe']);
  expect(eraRosters('era2005', EMPOLI_2005)['Getafe']).toEqual(eraRosters('era2005', ASCOLI_2005)['Getafe']);
  expect(eraRosters('era2005', ASCOLI_2005)['Getafe']).toEqual(eraRosters('era2005', RACING_2005)['Getafe']);
  expect(eraRosters('era2005', RACING_2005)['Getafe']).toEqual(eraRosters('era2005', GETAFE_2005)['Getafe']);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c])).sort()).toEqual([
    'Atlético Madrid', club, 'Mallorca', 'Real Betis',
  ]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050909);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(14);
  expect(old.squad.some(p => p.name === 'José Manuel Yanguas')).toBe(true);
  expect(old.squad.filter(p => p.openingLoan).map(p => p.name)).toEqual(['Juan Calatayud']);
  expect(resume(open('Valencia', true)).loanedOut.some(l => l.player.name === 'Jaime Gavilán')).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('starts the 23 seniors without adding winter, reserve or duplicate players', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050910);
  expect(s.squad).toHaveLength(23);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(23);
  expect(getafe05.map(p => p.shirt)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1).filter(n => n !== 9));
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const { name, age, position, nation } of getafe05) {
    expect(s.squad.filter(p => p.name === name), name).toMatchObject([{ age, position, nation }]);
  }
  expect(s.squad.filter(p => p.position === 'GK').map(p => p.name).sort()).toEqual(['Juan Calatayud', 'Luis García Conde']);
  expect(heldPositions(s.squad.find(p => p.name === 'Nano')!)).toEqual(expect.arrayContaining(['LB', 'LW', 'CB']));
  expect(getafeRoles05(club, 0, { name: 'Nano', age: 22, position: 'LB', generated: true })).toBeUndefined();
  const gaps = FORMATIONS.filter(formation => {
    const xi = pickTacticsXI(s.squad, formation, true);
    expect(xi).not.toContain(null);
    expect(new Set(xi).size).toBe(11);
    return xi.some((id, i) => !heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => formation.slots[i].allowed.includes(pos)));
  });
  expect(gaps.map(g => g.name).sort()).toEqual(['3-4-3', '5-4-1']);
});

const loans = [['Jaime Gavilán', 'Valencia'], ['Juan Calatayud', 'Málaga']];
it('keeps the two loan owners, squad places and terms separate from the market', () => {
  const host = resume(open());
  const s = resume(open('Liverpool'));
  const market = buildMarket(s);
  for (const [name, parent] of loans) {
    const p = host.squad.find(p => p.name === name)!;
    expect(p).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2006-06-30' } });
    expect(squadDepartureRefusal(host, p)).toMatch(/on loan to you/);
    const owner = resume(open(parent));
    expect(owner.loanedOut.filter(l => l.player.name === name)).toMatchObject([{ club, player: { worldRosterKey: p.worldRosterKey } }]);
    expect(worldRosterView(s)!.records.filter(r => r.origin.name === name)).toMatchObject([{ owner: parent, key: p.worldRosterKey }]);
    expect(worldRosterFor(s, parent).some(row => row.n === name)).toBe(false);
    expect(market.some(row => row.name === name)).toBe(false);
  }
  expect(worldRosterFor(s, club).map(p => p.n).sort()).toEqual(getafe05.map(p => p.name).sort());
});

it('rejects mixed or corrupted opening loans without changing the original save', () => {
  const save = JSON.stringify(trimCareer(open()));
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), historicalRoster: previous }))).toBeNull();
  for (const [name, parent] of loans) {
    const owner = trimCareer(open(parent));
    expect(loadCareer(JSON.stringify({ ...owner, loanedOut: [] }))).toBeNull();
    for (const bad of [{ loanFrom: 'Tenerife' }, { openingLoan: { endDate: '2005-12-31' } }, { worldRosterKey: 'wrong' }]) {
      const state = JSON.parse(save);
      Object.assign(state.squad.find((p: { name: string }) => p.name === name), bad);
      expect(loadCareer(JSON.stringify(state))).toBeNull();
    }
  }
  expect(loadCareer(save)?.squad).toHaveLength(23);
});

it('separates both Nanos, blocks stale cards and keeps cover after a permanent transfer', () => {
  const old = open('Liverpool', true), fresh = open('Liverpool');
  const prior = buildMarket(old), current = buildMarket(fresh);
  const before = prior.find(p => p.name === 'Nano')!;
  const now = current.find(p => p.name === 'Nano')!;
  expect(before.club).toBe('Atlético Madrid');
  expect(now).toMatchObject({ club, value: 2.025 });
  expect(current.filter(p => p.name === 'Nano Rivas')).toMatchObject([{ club: 'Real Betis', value: 1.6 }]);
  expect(current.filter(p => p.name === 'Yordi')).toMatchObject([{ club: 'Mallorca', value: 2.6 }]);
  expect(buyPlayer(fresh, before)).toBeNull();
  expect(buyPlayer(old, now)).toBeNull();
  const signed = resume(buyPlayer(fresh, now)!);
  expect(signed.squad.find(p => p.name === 'Nano')?.verifiedPositions).toContain('LW');
  expect(worldRosterFor(signed, club).some(p => p.n === 'Nano')).toBe(false);
  expect(buyPlayer(signed, now)).toBeNull();
});

it('shows estimates and historical quotes in the right squad and edition', () => {
  const edition = (name: string) => clubEditions(name).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(edition(club), GETAFE_2005)!.players;
  expect(rows).toHaveLength(23);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(12);
  const prior = openingSnapshot(edition(club), previous)!.players;
  expect(prior.filter(p => p.details?.estimated)).toHaveLength(3);
  expect(prior.find(p => p.name === 'Rubén Pulido')!.details!.estimated).toBe(true);
  for (const p of getafe05) {
    const details = rows.find(r => r.name === p.name)!.details!;
    if ('priceEur' in p) expect(details.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    if ('estimatedGbpM' in p) expect(details.value).toBe(p.estimatedGbpM);
    expect(details.estimated).toBe('estimatedGbpM' in p);
    expect(details.parent).toBe(loans.find(([name]) => name === p.name)?.[1]);
  }
  for (const p of getafeMoves05) {
    const moved = openingSnapshot(edition(p.club), GETAFE_2005)!.players;
    expect(moved.find(r => r.name === p.name)?.details).toMatchObject({ estimated: true, value: p.estimatedGbpM });
  }
});

it('reproduces all fourteen estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  for (const p of [...getafe05, ...getafeMoves05]) {
    if (!('estimatedGbpM' in p)) continue;
    const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
      .filter(row => row.p === p.position && Math.abs(row.a - p.age) <= gap).map(row => row.v / mid(c)));
    let peers: number[] = [];
    for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
    for (let gap = 3; gap <= 7 && peers.length < 6; gap++) peers = ratios(Object.keys(raw), gap);
    expect(peers.length).toBeGreaterThanOrEqual(6);
    expect(p.estimatedGbpM, p.name).toBe(Math.round(mid('club' in p ? p.club : club) * median(peers) * 10) / 10);
  }
});
