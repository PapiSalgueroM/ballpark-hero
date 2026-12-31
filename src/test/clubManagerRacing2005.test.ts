import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { ASCOLI_2005 } from '@/data/clubManagerAscoli2005';
import { RACING_2005, racing05, racingRoles05, racingMoves05 } from '@/data/clubManagerRacing2005';
import { GETAFE_2005 } from '@/data/clubManagerGetafe2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Racing Santander';
const previous = GETAFE_2005;
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Racing September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? previous : RACING_2005,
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

it('keeps the Getafe edition intact and changes only six registered squads', () => {
  const before = eraRosters('era2005', previous);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', RACING_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Racing Santander']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Racing Santander']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Racing Santander']).toEqual(eraRosters('era2005', ITALY_2005)['Racing Santander']);
  expect(eraRosters('era2005', ITALY_2005)['Racing Santander']).toEqual(eraRosters('era2005', SIENA_2005)['Racing Santander']);
  expect(eraRosters('era2005', SIENA_2005)['Racing Santander']).toEqual(eraRosters('era2005', MESSINA_2005)['Racing Santander']);
  expect(eraRosters('era2005', MESSINA_2005)['Racing Santander']).toEqual(eraRosters('era2005', BAYER_2005)['Racing Santander']);
  expect(eraRosters('era2005', BAYER_2005)['Racing Santander']).toEqual(eraRosters('era2005', EMPOLI_2005)['Racing Santander']);
  expect(eraRosters('era2005', EMPOLI_2005)['Racing Santander']).toEqual(eraRosters('era2005', ASCOLI_2005)['Racing Santander']);
  expect(after[club]).toEqual(eraRosters('era2005', ASCOLI_2005)[club]);
  expect(Object.keys(before).filter(c => JSON.stringify(before[c]) !== JSON.stringify(after[c])).sort()).toEqual([
    'Atlético Madrid', 'Birmingham City', 'Celta Vigo', 'Espanyol', club, 'Valencia',
  ]);
  const old = resume(open(club, true));
  expect(old.historicalRoster).toBe(20050910);
  expect(old.squad).toHaveLength(18);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(14);
  expect(old.squad.some(p => p.name === 'Líbero Parri')).toBe(true);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  expect(resume(open('Sevilla', true)).loanedOut.some(l => l.player.name === 'Antoñito')).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('registers the opening 22, two different Dalmats and the right number 13', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050911);
  expect(s.squad).toHaveLength(22);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(22);
  expect(new Set(racing05.map(p => p.shirt)).size).toBe(22);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  for (const { name, age, position, nation } of racing05) {
    expect(s.squad.filter(p => p.name === name), name).toMatchObject([{ age, position, nation }]);
  }
  expect(s.squad.filter(p => p.position === 'GK').map(p => p.name).sort()).toEqual(['Dudu Aouate', 'Toño']);
  expect(racing05.find(p => p.shirt === 13)?.bdf).toBe(244);
  expect(s.squad.filter(p => p.name.endsWith(' Dalmat')).map(p => p.name).sort()).toEqual(['Stéphane Dalmat', 'Wilfried Dalmat']);
  expect(s.squad.some(p => ['Juanjo Valencia', 'Pablo Alfaro', 'Ezequiel Garay', 'Mauricio Pinilla'].includes(p.name))).toBe(false);
  expect(racingRoles05(club, 0, { name: 'Neru', age: 30, position: 'CB', generated: true })).toBeUndefined();
  expect(racingRoles05('Sevilla', 0, { name: 'Neru', age: 30, position: 'CB' })).toBeUndefined();
});

function uncovered(s: CareerState) {
  return FORMATIONS.filter(f => {
    const ids = pickTacticsXI(s.squad, f, true);
    expect(ids).not.toContain(null);
    expect(new Set(ids).size).toBe(11);
    return ids.some((id, i) => !heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)));
  }).map(f => f.name).sort();
}

it('can fill both wide gaps by buying a player or signing a free agent', () => {
  const s = resume(open());
  expect(uncovered(s)).toEqual(['3-4-3', '5-4-1']);
  const before = JSON.stringify(s);
  const target = buildMarket(s).find(p => p.name === 'Hogan Ephraim')!;
  expect(target.club).toBe('West Ham');
  const free = freeAgentsAtCurrentRatings(s).find(p => p.position === 'LM')!;
  expect(freeAgentBlock(s, free)).toBeNull();
  for (const signed of [buyPlayer(s, target), signFreeAgent(s, free.name)]) {
    const updated = resume(signed!);
    expect(updated.squad).toHaveLength(23);
    expect(updated.budget).toBeLessThan(s.budget);
    expect(updated.squad.filter(p => p.openingLoan)).toMatchObject([{ name: 'Antoñito', loanFrom: 'Sevilla' }]);
    expect(uncovered(updated)).toEqual([]);
  }
  expect(JSON.stringify(s)).toBe(before);
});

it('keeps ownership with Sevilla and protects the playing registration on both sides', () => {
  const s = resume(open());
  const parent = resume(open('Sevilla'));
  const attacker = s.squad.find(p => p.name === 'Antoñito')!;
  expect(attacker).toMatchObject({ loanFrom: 'Sevilla', onLoan: true, openingLoan: { endDate: '2006-06-30' } });
  expect(squadDepartureRefusal(s, attacker)).toMatch(/on loan to you/);
  expect(parent.loanedOut.filter(l => l.player.name === attacker.name)).toMatchObject([
    { club, player: { worldRosterKey: attacker.worldRosterKey } },
  ]);
  const view = resume(open('Liverpool'));
  expect(worldRosterView(view)!.records.filter(r => r.origin.name === attacker.name)).toMatchObject([
    { owner: 'Sevilla', key: attacker.worldRosterKey },
  ]);
  expect(worldRosterFor(view, 'Sevilla').some(p => p.n === attacker.name)).toBe(false);
  expect(worldRosterFor(view, club).map(p => p.n).sort()).toEqual(racing05.map(p => p.name).sort());
  expect(buildMarket(view).some(p => p.name === attacker.name)).toBe(false);
});

it('repairs a duplicate and refuses a mixed edition, wrong return date, wrong parent or missing loan', () => {
  const save = JSON.stringify(trimCareer(open()));
  expect(loadCareer(JSON.stringify({ ...JSON.parse(save), historicalRoster: previous }))).toBeNull();
  const away = trimCareer(open('Sevilla'));
  expect(loadCareer(JSON.stringify({ ...away, loanedOut: [] }))).toBeNull();
  for (const changes of [{ loanFrom: 'Getafe' }, { openingLoan: { endDate: '2005-12-31' } }, { worldRosterKey: 'wrong' }, { onLoan: false }]) {
    const state = JSON.parse(save);
    Object.assign(state.squad.find((p: { name: string }) => p.name === 'Antoñito'), changes);
    expect(loadCareer(JSON.stringify(state))).toBeNull();
  }
  const duplicate = JSON.parse(save);
  duplicate.squad.push({ ...duplicate.squad.find((p: { name: string }) => p.name === 'Antoñito'), id: 'copy' });
  // The loader deliberately repairs a repeated row before checking the loan.
  const repaired = loadCareer(JSON.stringify(duplicate))!;
  expect(repaired.squad).toHaveLength(22);
  expect(repaired.squad.filter(p => p.name === 'Antoñito')).toMatchObject([
    { id: 'p-antonito', loanFrom: 'Sevilla', onLoan: true, openingLoan: { endDate: '2006-06-30' } },
  ]);
  expect(resume(repaired).squad.some(p => p.id === 'copy')).toBe(false);
  // Two distinct people claiming the same registration cannot be merged.
  duplicate.squad.at(-1).name = 'Wrong player';
  expect(loadCareer(JSON.stringify(duplicate))).toBeNull();
  expect(loadCareer(save)?.squad).toHaveLength(22);
});

it('refuses old sellers and stale prices while allowing the current card once', () => {
  const old = open('Liverpool', true), fresh = open('Liverpool');
  const prior = buildMarket(old), current = buildMarket(fresh);
  const moves = [['Óscar Serrano', 'Espanyol', club], ...racingMoves05.map(p => [p.name, club, p.club])];
  for (const [name, from, to] of [...moves, ['Dudu Aouate', club, club], ['Fernando Marqués', club, club]]) {
    const before = prior.find(p => p.name === name)!;
    const now = current.find(p => p.name === name)!;
    expect(before.club).toBe(from);
    expect(current.filter(p => p.name === name)).toHaveLength(1);
    expect(now.club).toBe(to);
    expect(buyPlayer(fresh, before)).toBeNull();
    expect(buyPlayer(old, now)).toBeNull();
    const bought = resume(buyPlayer(fresh, now)!);
    const player = bought.squad.find(p => p.name === name)!;
    // The first purchase creates the ownership record for an untracked listing.
    const expected = JSON.stringify(['era2005', to, name, now.position, 2005 - now.age, 0]);
    expect(player.worldRosterKey).toBe(expected);
    expect(worldRosterView(bought)!.records.filter(r => r.origin.name === name)).toMatchObject([
      { key: expected, owner: 'Liverpool' },
    ]);
    if (name === 'Óscar Serrano') expect(player.verifiedPositions).toContain('LW');
    expect(worldRosterFor(bought, to).some(p => p.n === name)).toBe(false);
    expect(buyPlayer(bought, now)).toBeNull();
  }
  for (const name of ['Gerardo Torrado', 'Líbero Parri']) {
    expect(prior.some(p => p.name === name)).toBe(true);
    expect(current.some(p => p.name === name)).toBe(false);
    expect(buyPlayer(fresh, prior.find(p => p.name === name)!)).toBeNull();
  }
});

it('labels the loan and all modelled values and preserves the dated prices', () => {
  const edition = (c: string) => clubEditions(c).find(e => e.id === 'era2005')!;
  const rows = openingSnapshot(edition(club), RACING_2005)!.players;
  const old = openingSnapshot(edition(club), previous)!.players;
  expect(old.filter(p => p.details?.estimated)).toHaveLength(2);
  expect(rows.filter(p => p.details?.estimated)).toHaveLength(13);
  for (const p of racing05) {
    const info = rows.find(r => r.name === p.name)!.details!;
    if ('priceEur' in p) expect(info.value).toBeCloseTo(p.priceEur * .81 / 1e6, 6);
    if ('estimatedGbpM' in p) expect(info.value).toBe(p.estimatedGbpM);
    expect(info.estimated).toBe('estimatedGbpM' in p);
    expect(info.parent).toBe(p.bdf === 241 ? 'Sevilla' : undefined);
  }
  const madrid = openingSnapshot(edition('Atlético Madrid'), RACING_2005)!.players;
  expect(madrid.find(p => p.name === 'Javier Arizmendi')?.details).toMatchObject({ estimated: false, value: 1.215 });
});

it('reproduces all thirteen estimates from the previous-year age convention and the 2005 pool', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  for (const p of racing05) {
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
