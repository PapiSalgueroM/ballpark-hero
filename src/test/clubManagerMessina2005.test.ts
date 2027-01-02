import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005, messina05, messinaLoans05, messinaRoles05 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, fitStartingSlots, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, buyPlayer, releasePlayer,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Messina';
const previous = BAYER_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Messina September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : MESSINA_2005,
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

it('keeps the Leverkusen edition intact and changes one baked squad', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', MESSINA_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Messina']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Messina']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Messina']).toEqual(eraRosters('era2005', ITALY_2005)['Messina']);
  expect(eraRosters('era2005', ITALY_2005)['Messina']).toEqual(eraRosters('era2005', SIENA_2005)['Messina']);
  expect(eraRosters('era2005', SIENA_2005)['Messina']).toEqual(eraRosters('era2005', MESSINA_2005)['Messina']);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c]))).toEqual([club]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050914);
  expect(old.squad).toHaveLength(17);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(13);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  expect(old.squad.find(p => p.name === 'Giuseppe Sculli')?.onLoan).toBeFalsy();
  expect(old.squad.some(p => p.name === 'Luca Fusco')).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('uses the September holders of shirts 10 and 25 and fits 15 formations', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050915);
  expect(s.squad).toHaveLength(26);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(26);
  expect(new Set(messina05.map(p => p.shirt)).size).toBe(26);
  expect(new Set(messina05.map(p => p.bdf)).size).toBe(26);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const row of messina05) {
    const { name, age, position, nation } = row;
    const found = s.squad.filter(p => p.name === name);
    expect(found, name).toMatchObject([{ age, position, nation }]);
    if ('other' in row) expect(heldPositions(found[0])).toEqual(expect.arrayContaining([...row.other]));
  }
  expect(messina05.filter(p => p.shirt === 10 || p.shirt === 25).map(p => p.name)).toEqual(['Ivica Iliev', 'Luca Fusco']);
  expect(s.squad.some(p => ['Renato Bondi', 'Antonio Nocerino', 'Sergio Floccari', 'Roberto Nanni'].includes(p.name))).toBe(false);
  expect(FORMATIONS).toHaveLength(17);
  expect(uncovered(s)).toEqual(['3-4-3', '5-4-1']);
  expect(s.squad.find(p => p.name === 'Luca Fusco')).toMatchObject({ age: 27, position: 'CB' });
  expect(s.squad.find(p => p.name === 'Rafael Pereira da Silva')).toMatchObject({ nation: 'Brazil', position: 'RB' });
  const player = { name: 'Marco Zoro', position: 'CB', age: 21 };
  expect(messinaRoles05(club, 0, { ...player, generated: true })).toBeUndefined();
  expect(messinaRoles05('Ascoli', 0, player)).toBeUndefined();
});

it('protects all four loans at the borrower and each lender on reload', () => {
  const s = open();
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(4);
  for (const { name, parent } of messinaLoans05) {
    const p = s.squad.find(row => row.name === name)!;
    expect(p).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2006-06-30' } });
    expect(squadDepartureRefusal(s, p)).toMatch(/on loan to you/);
    expect(releasePlayer(s, p.id)).toBeNull();
    const owner = resume(open(parent));
    expect(owner.loanedOut.filter(l => l.player.name === name)).toMatchObject([
      { club, player: { worldRosterKey: p.worldRosterKey } },
    ]);
    const changed = { ...owner, loanedOut: owner.loanedOut.filter(l => l.player.name !== name) };
    expect(loadCareer(JSON.stringify(trimCareer(changed)))).toBeNull();
    const wrong = { ...s, squad: s.squad.map(row => row === p ? { ...row, loanFrom: 'Napoli' } : row) };
    expect(loadCareer(JSON.stringify(trimCareer(wrong)))).toBeNull();
  }
  expect(messinaLoans05.map(l => l.parent).sort()).toEqual(['AC Milan', 'Juventus', 'Roma', 'Udinese']);
  const gone = { ...s, squad: s.squad.filter(p => p.name !== 'Massimo Donati') };
  expect(loadCareer(JSON.stringify(trimCareer(gone)))).toBeNull();
});

it('rejects a stale price, loan sale and future player while keeping each valid offer usable once', () => {
  const old = open('Liverpool', true), current = open('Liverpool');
  const before = buildMarket(old).filter(p => p.club === club);
  const now = buildMarket(current).filter(p => p.club === club);
  expect(before).toHaveLength(13);
  expect(now).toHaveLength(22);
  expect(now.some(p => messinaLoans05.some(l => l.name === p.name))).toBe(false);
  const prior = before.find(p => p.name === 'Marco Storari')!;
  const next = now.find(p => p.name === prior.name)!;
  expect(next.value).not.toBe(prior.value);
  expect(buyPlayer(old, next)).toBeNull();
  expect(buyPlayer(current, prior)).toBeNull();
  expect(buyPlayer(current, before.find(p => p.name === 'Giuseppe Sculli')!)).toBeNull();
  expect(buyPlayer(old, now.find(p => p.name === 'Domenico Giampà')!)).toBeNull();
  for (const [state, card] of [[old, prior], [current, next]] as const) {
    const bought = resume(buyPlayer(state, card)!);
    expect(bought.squad.filter(p => p.name === card.name)).toHaveLength(1);
    expect(buyPlayer(bought, card)).toBeNull();
  }
});

it('needs both flanks for a pair of wide formations and keeps the loans after signing them', () => {
  const s = resume(open());
  const free = freeAgentsAtCurrentRatings(s).find(p => p.position === 'RW' && !freeAgentBlock(s, p))!;
  const updated = resume(signFreeAgent(s, free.name)!);
  expect(updated.squad).toHaveLength(27);
  expect(uncovered(updated)).toEqual(['3-4-3', '5-4-1']);
  for (const formation of FORMATIONS.filter(f => ['3-4-3', '5-4-1'].includes(f.name))) {
    const gaps = (state: CareerState) => fitStartingSlots(state.squad, formation, true)
      .flatMap((id, i) => id === null ? [formation.slots[i].allowed] : []);
    expect(gaps(s)).toEqual([['RW', 'RM', 'RWB'], ['LW', 'LM', 'LWB']]);
    expect(gaps(updated)).toEqual([['LW', 'LM', 'LWB']]);
  }
  const left = freeAgentsAtCurrentRatings(updated).find(p => p.position === 'LM' && !freeAgentBlock(updated, p))!;
  const complete = resume(signFreeAgent(updated, left.name)!);
  expect(complete.squad).toHaveLength(28);
  expect(uncovered(complete)).toEqual([]);
  expect(complete.squad.filter(p => p.openingLoan)).toHaveLength(4);
  expect(updated.squad.filter(p => p.name === free.name)).toHaveLength(1);
  expect(signFreeAgent(updated, free.name)).toBeNull();
  expect(uncovered(s)).toEqual(['3-4-3', '5-4-1']);
  expect(updated.squad.filter(p => p.openingLoan)).toHaveLength(4);
});

it('distinguishes six dated prices, eight retained values and twelve estimates', () => {
  const edition = clubEditions(club).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(edition, MESSINA_2005)!.players;
  expect(rows).toHaveLength(26);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(12);
  for (const p of messina05) {
    const info = rows.find(r => r.name === p.name)!.details!;
    if ('retained' in p) expect(info.value).toBe(raw[club].find(row => row.n === p.name)?.v);
    if ('priceEur' in p) expect(info.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    if ('estimatedGbpM' in p) expect(info.value).toBe(p.estimatedGbpM);
    expect(info.estimated).toBe('estimatedGbpM' in p);
    expect(info.parent).toBe('parent' in p ? p.parent : undefined);
  }
});

it('reproduces all 12 estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  for (const p of messina05) {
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
