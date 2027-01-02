import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005, bayer05, bayerLoans05, bayerRoles05 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, buyPlayer, releasePlayer,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Bayer Leverkusen';
const previous = EMPOLI_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Bayer Leverkusen September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : BAYER_2005,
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

it('keeps the Empoli edition intact and changes one baked squad', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', BAYER_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Bayer Leverkusen']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Bayer Leverkusen']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Bayer Leverkusen']).toEqual(eraRosters('era2005', ITALY_2005)['Bayer Leverkusen']);
  expect(eraRosters('era2005', ITALY_2005)['Bayer Leverkusen']).toEqual(eraRosters('era2005', SIENA_2005)['Bayer Leverkusen']);
  expect(eraRosters('era2005', SIENA_2005)['Bayer Leverkusen']).toEqual(eraRosters('era2005', MESSINA_2005)['Bayer Leverkusen']);
  expect(eraRosters('era2005', MESSINA_2005)['Bayer Leverkusen']).toEqual(eraRosters('era2005', BAYER_2005)['Bayer Leverkusen']);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c]))).toEqual([club]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050913);
  expect(old.squad.some(p => p.name === 'Landon Donovan')).toBe(true);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(17);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  expect(old.squad.some(p => p.name === 'Clemens Fritz')).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('uses the September registration for shirt 11 and fits all 17 formations', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050914);
  expect(s.squad).toHaveLength(24);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(24);
  expect(new Set(bayer05.map(p => p.shirt)).size).toBe(24);
  expect(new Set(bayer05.map(p => p.dfb)).size).toBe(24);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const row of bayer05) {
    const { name, age, position, nation } = row;
    const found = s.squad.filter(p => p.name === name);
    expect(found, name).toMatchObject([{ age, position, nation }]);
    if ('other' in row) expect(heldPositions(found[0])).toEqual(expect.arrayContaining([...row.other]));
  }
  expect(bayer05.filter(p => p.shirt === 11).map(p => p.name)).toEqual(['Danko Lazović']);
  expect(s.squad.some(p => ['Landon Donovan', 'França', 'Jeffrey Tumanan', 'Fredrik Stenman', 'Michal Papadopulos'].includes(p.name))).toBe(false);
  expect(FORMATIONS).toHaveLength(17);
  expect(uncovered(s)).toEqual([]);
  const player = { name: 'Gonzalo Castro', position: 'CM', age: 17 };
  expect(bayerRoles05(club, 0, { ...player, generated: true })).toBeUndefined();
  expect(bayerRoles05('Ascoli', 0, player)).toBeUndefined();
});

it('keeps the DFB loan deadline, lender and unique registration on reload', () => {
  const s = resume(open());
  const [loan] = bayerLoans05;
  const p = s.squad.find(row => row.name === loan.name)!;
  expect(s.squad.filter(row => row.openingLoan)).toEqual([p]);
  expect(p).toMatchObject({ onLoan: true, loanFrom: 'Feyenoord', openingLoan: { endDate: '2006-01-26' } });
  expect(squadDepartureRefusal(s, p)).toMatch(/on loan to you/);
  expect(releasePlayer(s, p.id)).toBeNull();
  for (const change of [{ loanFrom: 'Ajax' }, { openingLoan: { endDate: '2005-12-31' } }, { onLoan: false }]) {
    const wrong = { ...s, squad: s.squad.map(row => row === p ? { ...row, ...change } : row) };
    expect(loadCareer(JSON.stringify(trimCareer(wrong)))).toBeNull();
  }
  expect(loadCareer(JSON.stringify(trimCareer({ ...s, westHamReturns05: 1 })))).toBeNull();
});

it('rejects a stale price, departed player and future player while keeping each valid offer usable once', () => {
  const old = open('Liverpool', true), current = open('Liverpool');
  const before = buildMarket(old).filter(p => p.club === club);
  const now = buildMarket(current).filter(p => p.club === club);
  expect(before).toHaveLength(17);
  expect(now).toHaveLength(23);
  expect(now.some(p => bayerLoans05.some(l => l.name === p.name))).toBe(false);
  const prior = before.find(p => p.name === 'Simon Rolfes')!;
  const next = now.find(p => p.name === prior.name)!;
  expect(next.value).not.toBe(prior.value);
  expect(buyPlayer(old, next)).toBeNull();
  expect(buyPlayer(current, prior)).toBeNull();
  expect(buyPlayer(current, before.find(p => p.name === 'Landon Donovan')!)).toBeNull();
  expect(buyPlayer(old, now.find(p => p.name === 'Clemens Fritz')!)).toBeNull();
  for (const [state, card] of [[old, prior], [current, next]] as const) {
    const bought = resume(buyPlayer(state, card)!);
    expect(bought.squad.filter(p => p.name === card.name)).toHaveLength(1);
    expect(buyPlayer(bought, card)).toBeNull();
  }
  const s = open();
  const free = freeAgentsAtCurrentRatings(s).find(p => !freeAgentBlock(s, p))!;
  const updated = resume(signFreeAgent(s, free.name)!);
  expect(updated.squad).toHaveLength(25);
  expect(updated.squad.filter(p => p.openingLoan)).toHaveLength(1);
});

it('distinguishes ten dated quotes, ten retained prices and four estimates', () => {
  const edition = clubEditions(club).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(edition, BAYER_2005)!.players;
  expect(rows).toHaveLength(24);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(4);
  expect(bayer05.filter(p => 'priceEur' in p)).toHaveLength(10);
  for (const p of bayer05) {
    const info = rows.find(r => r.name === p.name)!.details!;
    if ('retained' in p) expect(info.value).toBe(raw[club].find(row => row.n === p.name)?.v);
    if ('priceEur' in p) expect(info.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    if ('estimatedGbpM' in p) expect(info.value).toBe(p.estimatedGbpM);
    expect(info.estimated).toBe('estimatedGbpM' in p);
    expect(info.parent).toBe('parent' in p ? p.parent : undefined);
  }
});

it('reproduces all four estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const upper = [...clubs].sort((a, b) => total(a) - total(b)).slice(clubs.length / 2);
  for (const p of bayer05) {
    if (!('estimatedGbpM' in p)) continue;
    const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
      .filter(row => row.p === p.position && Math.abs(row.a - p.age) <= gap).map(row => row.v / mid(c)));
    let peers: number[] = [];
    for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(upper, gap);
    for (let gap = 3; gap <= 7 && peers.length < 6; gap++) peers = ratios(Object.keys(raw), gap);
    expect(peers.length).toBeGreaterThanOrEqual(6);
    expect(p.estimatedGbpM, p.name).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
  }
});
