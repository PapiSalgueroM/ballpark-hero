import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { ASCOLI_2005, ascoli05 } from '@/data/clubManagerAscoli2005';
import { RACING_2005 } from '@/data/clubManagerRacing2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, squadPlacesUsed, januarySpotNotice,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Ascoli';
const previous = RACING_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Ascoli September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : ASCOLI_2005,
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

function uncovered(s: CareerState) {
  return FORMATIONS.filter(f => {
    const ids = pickTacticsXI(s.squad, f, true);
    expect(ids).not.toContain(null);
    expect(new Set(ids).size).toBe(11);
    return ids.some((id, i) => !heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)));
  }).map(f => f.name).sort();
}

it('leaves existing careers on the September 11 edition and only edits the Ascoli source list', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const next = eraRosters('era2005', ASCOLI_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Ascoli']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Ascoli']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Ascoli']).toEqual(eraRosters('era2005', ITALY_2005)['Ascoli']);
  expect(eraRosters('era2005', ITALY_2005)['Ascoli']).toEqual(eraRosters('era2005', SIENA_2005)['Ascoli']);
  expect(eraRosters('era2005', SIENA_2005)['Ascoli']).toEqual(eraRosters('era2005', MESSINA_2005)['Ascoli']);
  expect(eraRosters('era2005', MESSINA_2005)['Ascoli']).toEqual(eraRosters('era2005', BAYER_2005)['Ascoli']);
  expect(eraRosters('era2005', BAYER_2005)['Ascoli']).toEqual(eraRosters('era2005', EMPOLI_2005)['Ascoli']);
  expect(eraRosters('era2005', EMPOLI_2005)['Ascoli']).toEqual(eraRosters('era2005', ASCOLI_2005)['Ascoli']);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(next[c]))).toEqual([club]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050911);
  expect(old.squad).toHaveLength(16);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(12);
  expect(old.squad.some(p => p.name === 'Marco Capparella')).toBe(true);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('fields a recorded team in all 17 formations while the permit is pending', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050912);
  expect(s.squad).toHaveLength(28);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(28);
  expect(new Set(ascoli05.map(p => p.shirt)).size).toBe(29);
  expect(new Set(ascoli05.map(p => p.bdf)).size).toBe(29);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const row of ascoli05) {
    const { name, age, position, nation } = row;
    const found = s.squad.filter(p => p.name === name);
    if (row.shirt === 19) expect(found).toHaveLength(0);
    else expect(found, name).toMatchObject([{ age, position, nation }]);
    if (!('parent' in row) || !found.length) continue;
    expect(found[0]).toMatchObject({ onLoan: true, loanFrom: row.parent, openingLoan: { endDate: '2006-06-30' } });
    expect(squadDepartureRefusal(s, found[0])).toMatch(/on loan to you/);
  }
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(9);
  expect(FORMATIONS).toHaveLength(17);
  expect(uncovered(s)).toEqual([]);
  const loans = new Set(ascoli05.filter(p => 'parent' in p).map(p => String(p.name)));
  expect(buildMarket(open('Liverpool')).filter(p => loans.has(p.name))).toEqual([]);
});

it('allows one affordable free agent, protects the reserved spot and leaves the original save alone', () => {
  const s = open();
  const before = JSON.stringify(s);
  expect(squadPlacesUsed(s)).toBe(29);
  const free = freeAgentsAtCurrentRatings(s).filter(p => !freeAgentBlock(s, p));
  expect(free.length).toBeGreaterThan(1);
  const signed = resume(signFreeAgent(s, free[0].name)!);
  expect(signed.squad).toHaveLength(29);
  expect(squadPlacesUsed(signed)).toBe(30);
  expect(freeAgentBlock(signed, free[1])).toBe('squadFull');
  expect(januarySpotNotice(signed)).toMatch(/held for Abel Aguilar/);
  expect(signFreeAgent(signed, free[1].name)).toBeNull();
  expect(JSON.stringify(s)).toBe(before);
});

it('rejects early loan returns, a forged permit, missing owner entries and changed lenders', () => {
  const s = open(), parent = open('Udinese');
  const loan = parent.loanedOut.find(l => l.player.name === 'Abel Aguilar')!;
  expect(loan.club).toBe(club);
  const corrupted = [
    { ...s, westHamReturns05: 1 },
    { ...s, squad: [...s.squad, { ...loan.player, onLoan: true, loanFrom: 'Udinese' }] },
    { ...parent, loanedOut: parent.loanedOut.filter(l => l !== loan) },
    { ...s, squad: s.squad.map(p => p.name === 'Pasquale Foggia' ? { ...p, loanFrom: 'AC Milan' } : p) },
  ];
  for (const state of corrupted) expect(loadCareer(JSON.stringify(trimCareer(state)))).toBeNull();
  expect(resume(s).squad).toHaveLength(28);
});

it('distinguishes five dated prices from estimates and explains the contested and delayed loans', () => {
  const edition = clubEditions(club).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(edition, ASCOLI_2005)!.players;
  expect(rows).toHaveLength(29);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(24);
  for (const p of ascoli05) {
    const info = rows.find(r => r.name === p.name)!.details!;
    if ('priceEur' in p) expect(info.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    if ('estimatedGbpM' in p) expect(info.value).toBe(p.estimatedGbpM);
    expect(info.estimated).toBe('estimatedGbpM' in p);
    expect(info.parent).toBe('parent' in p ? p.parent : undefined);
    if (p.shirt === 17) expect(info.note).toMatch(/records differ.*Empoli/);
    if (p.shirt === 19) expect(info.note).toMatch(/October.*4 Jan/);
  }
});

it('reproduces all 24 estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  for (const p of ascoli05) {
    if (!('estimatedGbpM' in p)) continue;
    const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
      .filter(row => row.p === p.position && Math.abs(row.a - p.age) <= gap).map(row => row.v / mid(c)));
    let peers: number[] = [];
    for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
    for (let gap = 3; gap <= 7 && peers.length < 6; gap++) peers = ratios(Object.keys(raw), gap);
    expect(peers.length).toBeGreaterThanOrEqual(6);
    expect(p.estimatedGbpM, p.name).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
  }
});
