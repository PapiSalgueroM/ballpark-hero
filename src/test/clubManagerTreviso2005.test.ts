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
import { WEST_HAM_2005 } from '@/data/clubManagerWestHam2005';
import { KAISERSLAUTERN_2005 } from '@/data/clubManagerKaiserslautern2005';
import { TREVISO_2005, treviso05, trevisoLoans05 } from '@/data/clubManagerTreviso2005';
import { ALAVES_2005 } from '@/data/clubManagerAlaves2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders, latestSquads } from '@/data/clubManagerHistoricalSquads';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, canChangeKeeperExchange05, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS,
  heldPositions, loadCareer, loanOutPlayer, pickTacticsXI, recallLoanedPlayer, registerLeagueOverrides,
  releasePlayer, renewContract, setKeeperExchange05, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Treviso 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(club: string, previous = false) {
  return startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: previous ? ALAVES_2005 : TREVISO_2005,
  });
}
function resume(state: CareerState) {
  return loadCareer(JSON.stringify(trimCareer(state)));
}
const recorded = (s: CareerState) => s.squad.filter(p => !p.generated && !p.isYouth);

it('keeps all the prior opening squads and makes only Treviso a new list', () => {
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Treviso']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Treviso']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Treviso']).toEqual(eraRosters('era2005', ITALY_2005)['Treviso']);
  expect(eraRosters('era2005', ITALY_2005)['Treviso']).toEqual(eraRosters('era2005', SIENA_2005)['Treviso']);
  expect(eraRosters('era2005', SIENA_2005)['Treviso']).toEqual(eraRosters('era2005', MESSINA_2005)['Treviso']);
  expect(eraRosters('era2005', MESSINA_2005)['Treviso']).toEqual(eraRosters('era2005', BAYER_2005)['Treviso']);
  expect(eraRosters('era2005', BAYER_2005)['Treviso']).toEqual(eraRosters('era2005', EMPOLI_2005)['Treviso']);
  expect(eraRosters('era2005', EMPOLI_2005)['Treviso']).toEqual(eraRosters('era2005', ASCOLI_2005)['Treviso']);
  expect(eraRosters('era2005', ASCOLI_2005)['Treviso']).toEqual(eraRosters('era2005', RACING_2005)['Treviso']);
  expect(eraRosters('era2005', RACING_2005)['Treviso']).toEqual(eraRosters('era2005', GETAFE_2005)['Treviso']);
  expect(eraRosters('era2005', GETAFE_2005)['Treviso']).toEqual(eraRosters('era2005', WEST_HAM_2005)['Treviso']);
  expect(eraRosters('era2005', WEST_HAM_2005)['Treviso']).toEqual(eraRosters('era2005', KAISERSLAUTERN_2005)['Treviso']);
  expect(eraRosters('era2005', KAISERSLAUTERN_2005).Treviso).toEqual(eraRosters('era2005', TREVISO_2005).Treviso);
  const prior = eraRosters('era2005', ALAVES_2005);
  const previous = JSON.stringify(prior);
  const next = eraRosters('era2005', TREVISO_2005);
  expect(Object.keys(next).filter(c => JSON.stringify(next[c]) !== JSON.stringify(prior[c]))).toEqual(['Treviso']);
  const old = resume(open('Treviso', true))!;
  expect(recorded(old)).toHaveLength(9);
  expect(old.historicalRoster).toBe(20050906);
  expect(old.trevisoKeepers).toBeUndefined();
  expect(recorded(old).some(p => p.name === 'Daniele Bellotto')).toBe(true);
  for (const source of prior.Treviso.filter(p => p.n !== 'Daniele Bellotto')) {
    expect(next.Treviso.find(p => p.n === source.n)).toMatchObject(source);
  }
  expect(JSON.stringify(prior)).toBe(previous);
});

it('retains both twins and the full group of recorded players across restart and selection', () => {
  const s = resume(open('Treviso'))!;
  const players = recorded(s);
  expect(players).toHaveLength(28);
  expect(players.map(p => p.name).sort()).toEqual(treviso05.map(row => row.name).sort());
  expect(players.filter(p => p.position === 'GK')).toHaveLength(3);
  for (const field of ['id', 'bdf', 'name', 'shirt'] as const) {
    expect(new Set(treviso05.map(p => p[field])).size).toBe(28);
  }
  for (const row of treviso05) {
    const p = players.find(p => p.name === row.name)!;
    expect(p).toMatchObject({ age: row.age, position: row.position });
    if ('other' in row) expect(p.verifiedPositions).toEqual(row.other);
  }
  expect(players.some(p => p.name === 'Matteo Sereni')).toBe(false);
  const complete = FORMATIONS.filter(f => {
    const ids = pickTacticsXI(players, f);
    return new Set(ids).size === 11 && ids.every((id, i) =>
      heldPositions(players.find(p => p.id === id)!).some(pos => f.slots[i].allowed.includes(pos)));
  });
  expect(complete).toHaveLength(15);
});

it('distinguishes quoted market values from the loan fee and estimates', () => {
  const edition = clubEditions('Treviso').find(e => e.id === 'era2005')!;
  const before = openingSnapshot(edition, ALAVES_2005)!.players;
  expect(before.filter(p => p.details?.estimated)).toHaveLength(3);
  const after = openingSnapshot(edition, TREVISO_2005)!.players;
  expect(after.filter(p => p.details?.estimated)).toHaveLength(20);
  expect(after.filter(p => p.details?.parent)).toHaveLength(6);
  const info = (name: string) => after.find(p => p.name === name)!.details;
  expect(info('Andrea Dossena')).toMatchObject({ value: .486, estimated: false });
  expect(info('Samir Handanović')).toMatchObject({ value: .324, parent: 'Udinese', estimated: false });
  expect(info('Paolo Dellafiore')).toMatchObject({ value: .0405, parent: 'Inter Milan', estimated: false });
});

it('protects all six loans from sale, release, renewal and a second loan', () => {
  const s = resume(open('Treviso'))!;
  const market = buildMarket(open('Arsenal'));
  expect(trevisoLoans05).toHaveLength(6);
  for (const deal of trevisoLoans05) {
    const p = s.squad.find(p => p.name === deal.name)!;
    expect(p).toMatchObject({ loanFrom: deal.parent, onLoan: true, openingLoan: { endDate: '2006-06-30' } });
    expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(deal.parent);
    expect(market.some(row => row.name === p.name)).toBe(false);
    expect(loanOutPlayer(s, p.id)).toBeNull();
    expect(releasePlayer(s, p.id)).toBeNull();
    expect(renewContract(s, p.id)).toBeNull();
  }
  const old = buildMarket(open('Arsenal', true)).find(row => row.name === 'André Pinga')!;
  expect(old.club).toBe('Treviso');
  expect(buyPlayer(open('Arsenal'), old)).toBeNull();
});

it('leaves parent clubs one record per loan, with no early recall', () => {
  for (const name of ['Udinese', 'Inter Milan']) {
    const s = resume(open(name))!;
    for (const deal of trevisoLoans05.filter(l => l.parent === name)) {
      const away = s.loanedOut!.filter(l => l.player.name === deal.name);
      expect(away).toHaveLength(1);
      expect(away[0].club).toBe('Treviso');
      expect(s.squad.some(p => p.name === deal.name)).toBe(false);
      expect(recallLoanedPlayer(s, away[0].player.id)).toBeNull();
    }
  }
});

it('keeps changes voluntary for the three parties, and reversible before the exchange', () => {
  for (const name of ['Treviso', 'Udinese', 'Lazio']) {
    const s = open(name);
    const after = resume(setKeeperExchange05(s, false)!)!;
    expect(s.trevisoKeepers).toBe('scheduled');
    expect(after.trevisoKeepers).toBe('declined');
    expect(after.budget).toBe(s.budget);
    expect(after.squad.map(p => p.id)).toEqual(s.squad.map(p => p.id));
    expect(setKeeperExchange05(after, false)).toBeNull();
    expect(resume(setKeeperExchange05(after, true)!)!.trevisoKeepers).toBe('scheduled');
    expect(canChangeKeeperExchange05({ ...s, week: s.calendar.length })).toBe(false);
  }
  expect(setKeeperExchange05(open('Inter Milan'), false)).toBeNull();
  expect(setKeeperExchange05(open('Treviso', true), false)).toBeNull();
});

it('rejects impossible loan states and cross-edition flags on load', () => {
  const s = open('Treviso');
  expect(resume({ ...s, trevisoKeepers: undefined })).toBeNull();
  expect(resume({ ...s, trevisoKeepers: 'completed' })).toBeNull();
  expect(resume({ ...s, historicalRoster: ALAVES_2005 })).toBeNull();
  const p = s.squad.find(p => p.name === 'Samir Handanović')!;
  p.loanFrom = 'Lazio';
  expect(resume(s)).toBeNull();
});

it('reproduces the new unquoted prices from the original 2005 sample', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Treviso'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const revised = eraRosters('era2005', TREVISO_2005);
  for (const club of ['Treviso']) {
    const estimates = revised[club].filter(p => estimatedDefenders('era2005', club).split(/, | and /).includes(p.n));
    expect(estimates).toHaveLength(20);
    for (const row of estimates) {
      const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
        .filter(p => p.p === row.p && Math.abs(p.a - row.a) <= gap).map(p => p.v / mid(c)));
      let peers: number[] = [];
      for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
      if (peers.length < 6) peers = ratios(Object.keys(raw), 3);
      expect(peers.length).toBeGreaterThanOrEqual(6);
      expect(row.v, row.n).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
    }
  }
});
