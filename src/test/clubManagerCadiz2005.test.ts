import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CADIZ_2005, cadiz05, cadizLoans05, additionalRoles05 } from '@/data/clubManagerCadiz2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders, estimateSummary } from '@/data/clubManagerHistoricalSquads';
import { TROYES_2005 } from '@/data/clubManagerTroyes2005';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  loanOutPlayer, oppRosterFor, pickTacticsXI, playNextEntry, registerLeagueOverrides, releasePlayer,
  renewContract, startCareer, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Cádiz window')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

function open(club: string, previous = false) {
  return startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true,
    ...(previous ? { historicalRoster: TROYES_2005, historicalTransferCover: 1 as const }
      : { historicalRoster: CADIZ_2005, historicalTransferCover: 1 as const }),
  });
}

function read(state: CareerState) {
  const resumed = loadCareer(JSON.stringify(trimCareer(state)));
  expect(resumed?.historicalRoster).toBe(state.historicalRoster);
  expect(resumed?.historicalTransferCover).toBe(1);
  expect(resumed?.budget).toBe(state.budget);
  return resumed!;
}

it('starts a real eleven in position and plays a league match with both loans registered', () => {
  const entry = clubEditions('Cádiz').find(e => e.id === 'era2005')!;
  const preview = openingSnapshot(entry, CADIZ_2005)!;
  let s = read(open('Cádiz'));
  expect(s.historicalRoster).toBe(20050904);
  const players = s.squad.filter(p => !p.isYouth && !p.generated);
  expect(players).toHaveLength(18);
  expect(new Set(players.map(p => p.name)).size).toBe(18);
  for (const { name, position, age, nation } of cadiz05) {
    expect(preview.players.filter(p => p.name === name && p.position === position)).toHaveLength(1);
    expect(players.filter(p => p.name === name)).toEqual([expect.objectContaining({ position, age, nation })]);
  }
  expect(players.some(p => /Fredi|Lobos|Vella/.test(p.name))).toBe(false);
  const fullback = players.find(p => p.name === 'Alejandro Varela')!;
  expect(heldPositions(fullback)).toEqual(expect.arrayContaining(['LB', 'RB']));
  expect(additionalRoles05('Cádiz', 0, { ...fullback, generated: true })).toBeUndefined();
  expect(additionalRoles05('Valencia', 0, fullback)).toBeUndefined();
  expect(additionalRoles05('Cádiz', 1, { ...fullback, age: 32 })).toEqual(['LB']);
  const formationIndex = FORMATIONS.findIndex(f => {
    const xi = pickTacticsXI(players, f);
    return xi.every((id, i) => {
      const player = players.find(p => p.id === id);
      return player && heldPositions(player).some(role => f.slots[i].allowed.includes(role));
    });
  });
  expect(formationIndex).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 10 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const squad = withUpcomingMatchAvailability(s).squad.filter(p => !p.isYouth && !p.generated);
    const xiIds = pickTacticsXI(squad, FORMATIONS[formationIndex]);
    const result = playNextEntry({ ...s, formationIndex, xiIds }, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = result.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  const after = read(s);
  expect(after.squad.filter(p => p.openingLoan)).toHaveLength(2);
  expect(after.squad.find(p => p.name === fullback.name)?.verifiedPositions).toEqual(['LB']);
});

it.each(cadizLoans05)('keeps $name at Cádiz, owned by $parent, off the market for the loan', ({ name, parent }) => {
  const s = read(open('Cádiz'));
  const p = s.squad.find(row => row.name === name)!;
  expect(p).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2006-06-30' } });
  expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(parent);
  expect(releasePlayer(s, p.id)).toBeNull();
  expect(loanOutPlayer(s, p.id)).toBeNull();
  expect(renewContract(s, p.id)).toBeNull();
  const buyer = read(open('Arsenal'));
  expect(oppRosterFor(buyer, 'Cádiz').filter(row => row.n === name)).toHaveLength(1);
  expect(buildMarket(buyer).some(row => row.name === name)).toBe(false);
  expect(oppRosterFor(buyer, parent).some(row => row.n === name)).toBe(false);
  const owner = read(open(parent));
  expect(owner.squad.some(row => row.name === name)).toBe(false);
  const loans = owner.loanedOut!.filter(l => l.player.name === name);
  expect(loans).toHaveLength(1);
  expect(loans[0].club).toBe('Cádiz');
  expect(worldRosterOwner(owner, loans[0].player.worldRosterKey!)).toBe(parent);
  const record = worldRosterView(s)!.records.find(r => r.key === p.worldRosterKey)!;
  s.worldRoster = { ...s.worldRoster!, records: s.worldRoster!.records.filter(r => r.key !== record.key) };
  expect(loadCareer(JSON.stringify(s))).toBeNull();
});

it('preserves old squads, refuses stale sellers and keeps both fullback roles after a signing', () => {
  const old = read(open('Cádiz', true));
  expect(old.historicalRoster).toBe(20050903);
  expect(old.squad.some(p => p.name === 'Fredi Lobeiras')).toBe(true);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  const prior = buildMarket(read(open('Arsenal', true)));
  const buyer = read(open('Arsenal'));
  const market = buildMarket(buyer);
  for (const name of ['Fredi Lobeiras', 'Benjamín', 'Fernando Morán']) {
    const card = prior.find(p => p.name === name)!;
    expect(card).toBeTruthy();
    expect(buyPlayer(buyer, card)).toBeNull();
  }
  expect(market.filter(p => p.name === 'Fernando Morán').map(p => p.club)).toEqual(['Cádiz']);
  expect(market.some(p => p.name === 'Fredi Lobeiras')).toBe(false);
  const varela = market.find(p => p.name === 'Alejandro Varela')!;
  const bought = read(buyPlayer(buyer, varela)!);
  expect(bought.squad.find(p => p.name === varela.name)?.verifiedPositions).toEqual(['LB']);
  expect(buyPlayer(bought, varela)).toBeNull();
  expect(read(old).squad).toEqual(old.squad);
});

it('keeps original values for the two existing players and estimates the others from 2005 peers', () => {
  const prior = eraRosters('era2005', TROYES_2005);
  const current = eraRosters('era2005', CADIZ_2005);
  expect(prior['Cádiz']).toHaveLength(4);
  expect(current['Cádiz']).toHaveLength(18);
  for (const club of Object.keys(prior)) {
    if (!['Cádiz', 'Racing Santander', 'Real Betis'].includes(club)) expect(current[club]).toEqual(prior[club]);
  }
  expect(current['Racing Santander'].filter(p => p.n === 'Samuel San José')).toEqual([
    expect.objectContaining({ p: 'CB', a: 20, nation: 'Spain' }),
  ]);
  for (const row of cadiz05) {
    expect(Object.values(current).flat().filter(p => p.n === row.name)).toHaveLength(1);
    if (!('from' in row)) continue;
    const before = prior[row.from].find(p => p.n === row.name)!;
    expect(current['Cádiz'].find(p => p.n === row.name)).toMatchObject({ v: before.v, r: before.r });
    expect(current[row.from]).toEqual(prior[row.from].filter(p => p.n !== row.name));
  }
  expect(estimateSummary('era2005', 'Cádiz')).toBe('everyone except Benjamín and Fernando Morán');
  const value = (name: string) => current['Cádiz'].find(p => p.n === name)!.v;
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Cádiz'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const anchor = median(lower.filter(c => raw[c].length >= 5).map(mid));
  const disclosure = estimatedDefenders('era2005', 'Cádiz');
  for (const row of cadiz05) {
    expect(disclosure.includes(row.name)).toBe('estimatedGbpM' in row);
    if (!('estimatedGbpM' in row)) continue;
    const ratios = (names: string[], gap: number) => names.flatMap(c => raw[c]
      .filter(p => p.p === row.position && Math.abs(p.a - row.age) <= gap).map(p => p.v / mid(c)));
    let peers: number[] = [];
    for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
    if (peers.length < 6) peers = ratios(Object.keys(raw), 3);
    expect(peers.length).toBeGreaterThanOrEqual(6);
    expect(value(row.name)).toBe(Math.round(anchor * median(peers) * 10) / 10);
  }
});
