import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DEFENCES_2005 } from '@/data/clubManagerBackLines2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders } from '@/data/clubManagerHistoricalSquads';
import { TROYES_2005, troyes05, troyesLoans05 } from '@/data/clubManagerTroyes2005';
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
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Troyes window')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

function open(club: string, previous = false) {
  return startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true,
    ...(previous ? { historicalRoster: DEFENCES_2005, historicalTransferCover: 1 as const }
      : { historicalRoster: TROYES_2005, historicalTransferCover: 1 as const }),
  });
}

function read(state: CareerState) {
  const resumed = loadCareer(JSON.stringify(trimCareer(state)));
  expect(resumed?.historicalRoster).toBe(state.historicalRoster);
  expect(resumed?.historicalTransferCover).toBe(1);
  expect(resumed?.budget).toBe(state.budget);
  return resumed!;
}

it('fits a recorded eleven and plays through a league result with the six opening loans', () => {
  const entry = clubEditions('Troyes').find(e => e.id === 'era2005')!;
  const preview = openingSnapshot(entry, TROYES_2005)!;
  let s = read(open('Troyes'));
  expect(s.historicalRoster).toBe(20050903);
  const players = s.squad.filter(p => !p.isYouth && !p.generated);
  expect(players).toHaveLength(13);
  for (const { name, position, age, nation } of troyes05) {
    expect(preview.players.filter(p => p.name === name && p.position === position)).toHaveLength(1);
    expect(players.filter(p => p.name === name)).toEqual([expect.objectContaining({ position, age, nation })]);
  }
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
  expect(after.squad.filter(p => p.openingLoan)).toHaveLength(6);
  expect(after.squad.filter(p => p.openingLoan).every(p => p.openingLoan?.endDate === '2006-06-30')).toBe(true);
});

it.each(troyesLoans05)('keeps $name on one registration at Troyes, owned by $parent', ({ name, parent }) => {
  const s = read(open('Troyes'));
  const p = s.squad.find(row => row.name === name)!;
  expect(p).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2006-06-30' } });
  expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(parent);
  expect(releasePlayer(s, p.id)).toBeNull();
  expect(loanOutPlayer(s, p.id)).toBeNull();
  expect(renewContract(s, p.id)).toBeNull();
  const buyer = read(open('Arsenal'));
  expect(oppRosterFor(buyer, 'Troyes').filter(row => row.n === name)).toHaveLength(1);
  expect(buildMarket(buyer).some(row => row.name === name)).toBe(false);
  if (parent !== 'Caen') {
    expect(oppRosterFor(buyer, parent).some(row => row.n === name)).toBe(false);
    const owner = read(open(parent));
    expect(owner.squad.some(row => row.name === name)).toBe(false);
    const loans = owner.loanedOut!.filter(l => l.player.name === name);
    expect(loans).toHaveLength(1);
    expect(loans[0].club).toBe('Troyes');
    expect(worldRosterOwner(owner, loans[0].player.worldRosterKey!)).toBe(parent);
  }
  const record = worldRosterView(s)!.records.find(r => r.key === p.worldRosterKey)!;
  s.worldRoster = { ...s.worldRoster!, records: s.worldRoster!.records.filter(r => r.key !== record.key) };
  expect(loadCareer(JSON.stringify(s))).toBeNull();
});

it('preserves the 20050902 save and refuses offers carried over from its market', () => {
  const prior = read(open('Troyes', true));
  expect(prior.historicalRoster).toBe(20050902);
  expect(prior.squad.filter(p => p.openingLoan)).toHaveLength(2);
  const old = buildMarket(read(open('Arsenal', true)));
  const buyer = read(open('Arsenal'));
  for (const { name } of troyesLoans05) {
    const card = old.find(p => p.name === name && p.club === 'Troyes');
    if (name === 'Ibrahima Faye') {
      expect(prior.squad.some(p => p.name === name)).toBe(false);
      expect(card).toBeUndefined();
    } else {
      expect(prior.squad.find(p => p.name === name)?.onLoan).toBeFalsy();
      expect(card).toBeTruthy();
      expect(buyPlayer(buyer, card!)).toBeNull();
    }
  }
  expect(read(prior).squad).toEqual(prior.squad);
});

it('uses only prices available by September and keeps the rest of the edition unchanged', () => {
  const prior = eraRosters('era2005', DEFENCES_2005);
  const current = eraRosters('era2005', TROYES_2005);
  expect(prior.Troyes).toHaveLength(7);
  expect(current.Troyes).toHaveLength(13);
  for (const name of Object.keys(prior)) if (name !== 'Troyes') expect(current[name]).toEqual(prior[name]);
  const value = (name: string) => current.Troyes.find(p => p.n === name)!.v;
  expect(value('Sébastien Grax')).toBe(.7);
  expect(value('Stéphen Drouin')).toBe(.7);
  expect(value('Branko Boskovic')).toBe(2.3);
  expect(prior.Troyes.find(p => p.n === 'Sébastien Grax')!.v).toBe(1.5);
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Troyes'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const anchor = median(lower.filter(c => raw[c].length >= 5).map(mid));
  const disclosure = estimatedDefenders('era2005', 'Troyes');
  for (const row of troyes05) {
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
