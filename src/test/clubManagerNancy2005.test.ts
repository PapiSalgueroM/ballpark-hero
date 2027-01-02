import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CADIZ_2005 } from '@/data/clubManagerCadiz2005';
import { NANCY_2005, nancy05, nancyRoles05 } from '@/data/clubManagerNancy2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders, estimateSummary } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  oppRosterFor, pickTacticsXI, playNextEntry, recordActualRosterTransfer, registerLeagueOverrides,
  signFreeAgent, startCareer, trimCareer,
  withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Nancy window')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

function open(club: string, previous = false) {
  return startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true,
    ...(previous ? { historicalRoster: CADIZ_2005, historicalTransferCover: 1 as const }
      : { historicalRoster: NANCY_2005, historicalTransferCover: 1 as const }),
  });
}

function read(state: CareerState) {
  const resumed = loadCareer(JSON.stringify(trimCareer(state)));
  expect(resumed?.historicalRoster).toBe(state.historicalRoster);
  expect(resumed?.historicalTransferCover).toBe(1);
  expect(resumed?.budget).toBe(state.budget);
  return resumed!;
}

it('opens Nancy with two keepers and enough recorded players for thirteen natural lineups', () => {
  const entry = clubEditions('Nancy').find(e => e.id === 'era2005')!;
  const preview = openingSnapshot(entry, NANCY_2005)!;
  let s = read(open('Nancy'));
  expect(s.historicalRoster).toBe(20050905);
  const players = s.squad.filter(p => !p.isYouth && !p.generated);
  expect(players).toHaveLength(20);
  expect(new Set(players.map(p => p.name)).size).toBe(20);
  for (const [role, count] of [['GK', 2], ['CB', 4], ['ST', 3]] as const) {
    expect(players.filter(p => p.position === role)).toHaveLength(count);
  }
  for (const { name, position, age, nation } of nancy05) {
    expect(preview.players.filter(p => p.name === name && p.position === position)).toHaveLength(1);
    expect(players.filter(p => p.name === name)).toEqual([expect.objectContaining({ position, age, nation })]);
  }
  expect(players.some(p => /da Costa/i.test(p.name))).toBe(false);
  const formations = FORMATIONS.filter(f => {
    const xi = pickTacticsXI(players, f);
    return xi.length === 11 && new Set(xi).size === 11 && xi.every((id, i) => {
      const player = players.find(p => p.id === id);
      return player && heldPositions(player).some(role => f.slots[i].allowed.includes(role));
    });
  });
  expect(formations.length).toBeGreaterThanOrEqual(13);
  const formationIndex = FORMATIONS.indexOf(formations[0]);
  for (let i = 0; i < 10 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const squad = withUpcomingMatchAvailability(s).squad.filter(p => !p.isYouth && !p.generated);
    const xiIds = pickTacticsXI(squad, FORMATIONS[formationIndex]);
    const result = playNextEntry({ ...s, formationIndex, xiIds }, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = result.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  const after = read(s);
  expect(after.squad.find(p => p.name === 'Monsef Zerka')?.verifiedPositions).toEqual(['RB', 'ST']);
});

it.each(nancy05.filter(row => 'other' in row))('keeps only the real $name eligible for his other positions', row => {
  const previous = read(open('Arsenal', true));
  const buyer = read(open('Arsenal'));
  const card = buildMarket(buyer).find(p => p.name === row.name && p.club === 'Nancy')!;
  expect(card).toBeTruthy();
  expect(buyPlayer(previous, card)).toBeNull();
  const bought = read(buyPlayer(buyer, card)!);
  expect(buyPlayer(bought, card)).toBeNull();
  expect(oppRosterFor(bought, 'Nancy').some(p => p.n === row.name)).toBe(false);
  const player = bought.squad.find(p => p.name === row.name)!;
  expect(player.verifiedPositions).toEqual(row.other);
  expect(heldPositions(player)).toEqual(expect.arrayContaining([row.position, ...row.other]));
  expect(nancyRoles05('Arsenal', 2, { ...player, age: row.age + 2 })).toEqual(row.other);
  expect(nancyRoles05('Nancy', 0, { ...player, generated: true })).toBeUndefined();
  expect(nancyRoles05('Rennes', 0, { ...player, worldRosterKey: undefined })).toBeUndefined();
});

it.each([
  ['Nancy', 'Monsef Zerka', ['RB', 'ST']],
  ['Nancy', 'Jonathan Brison', ['LB']],
  ['Cádiz', 'Alejandro Varela', ['LB']],
] as const)('recovers the extra roles after %s lets %s go and a free agent deal is saved', (club, name, other) => {
  const p = open(club).squad.find(player => player.name === name)!;
  // A short release record can lack the positions shown on the previous squad.
  const state = recordActualRosterTransfer(open('Arsenal'), {
    ...p, contractYears: 0, verifiedPositions: undefined,
  }, club, null, 'release');
  const record = worldRosterView(state)!.records.find(r => r.origin.name === name)!;
  expect(record.status).toBe('released');
  state.freeAgents = [{
    worldRosterKey: record.key, name, position: p.position, age: p.age, rating: p.rating,
    value: p.value, reason: 'expired', since: 1,
  }];
  const signed = read(signFreeAgent(state, name)!);
  const player = signed.squad.find(row => row.name === name)!;
  expect(player.worldRosterKey).toBe(record.key);
  expect(player.verifiedPositions).toEqual(other);
  expect(signFreeAgent(signed, name)).toBeNull();
});

it('keeps the six-player edition intact, including both loan windows and the other Brazilian players', () => {
  const old = read(open('Nancy', true));
  expect(old.historicalRoster).toBe(20050904);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(6);
  const prior = eraRosters('era2005', CADIZ_2005);
  const current = eraRosters('era2005', NANCY_2005);
  expect(prior.Nancy).toHaveLength(6);
  expect(current.Nancy).toHaveLength(20);
  for (const club of Object.keys(prior)) {
    if (club !== 'Nancy') expect(current[club]).toEqual(prior[club]);
  }
  expect(current['AC Ajaccio']).toContainEqual(expect.objectContaining({ n: 'André Luiz', a: 30, p: 'CAM' }));
  expect(current.Rennes).toContainEqual(expect.objectContaining({ n: 'Adailton', a: 21, p: 'CB' }));
  const cadiz = read(open('Cádiz'));
  expect(cadiz.squad.filter(p => p.openingLoan)).toHaveLength(2);
  expect(cadiz.squad.find(p => p.name === 'Alejandro Varela')?.verifiedPositions).toEqual(['LB']);
  expect(read(open('Troyes')).squad.filter(p => p.openingLoan)).toHaveLength(6);
  expect(read(old).squad).toEqual(old.squad);
});

it('discloses all sixteen estimates and retains the small pre-window quote at full precision', () => {
  const current = eraRosters('era2005', NANCY_2005);
  const value = (name: string) => current.Nancy.find(p => p.n === name)!.v;
  expect(value('Michaël Chrétien')).toBeCloseTo(.0405, 6);
  expect(estimateSummary('era2005', 'Nancy')).toBe(
    'everyone except Michaël Chrétien, Adrián Sarkisian, Benjamin Gavanon and Pascal Berenguer');
  expect(estimatedDefenders('era2005', 'Nancy').split(/, | and /)).toHaveLength(16);
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Nancy'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const anchor = median(lower.filter(c => raw[c].length >= 5).map(mid));
  const disclosure = estimatedDefenders('era2005', 'Nancy');
  for (const row of nancy05) {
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
