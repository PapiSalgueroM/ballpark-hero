import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BRESCIA_2010 } from '@/data/clubManagerBrescia2010';
import { CESENA_2010, cesena10, cesenaLoans10, estimatesCesena10, nagatomoFee10 } from '@/data/clubManagerCesena2010';
import { FRANCE_2010 } from '@/data/clubManagerFrance2010';
import { TOULOUSE_2010 } from '@/data/clubManagerToulouse2010';
import { SOCHAUX_2010 } from '@/data/clubManagerSochaux2010';
import { BUNDESLIGA_2010 } from '@/data/clubManagerBundesliga2010';
import { BARI_2010 } from '@/data/clubManagerBari2010';
import { BOLOGNA_2010 } from '@/data/clubManagerBologna2010';
import { TRANSFERS_2010 } from '@/data/clubManagerTransfers2010';
import { UDINESE_2010 } from '@/data/clubManagerUdinese2010';
import { SPAIN_2010 } from '@/data/clubManagerSpain2010';
import { SUNDERLAND_2010 } from '@/data/clubManagerSunderland2010';
import { BLACKPOOL_2010 } from '@/data/clubManagerBlackpool2010';
import { latestSquads, revisionFor } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, hasCesenaOption, heldPositions, isPartialClub,
  loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, upcomingLoanReturns, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Cesena 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(club: string, old = false) {
  return startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true,
    ...(old ? { historicalRoster: BRESCIA_2010, historicalTransferCover: 1 as const } : { historicalRoster: CESENA_2010, historicalTransferCover: 1 as const }),
  });
}

function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.budget).toBe(s.budget);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  return copy;
}

it('updates only Cesena and preserves an existing 2010 career', () => {
  const old = eraRosters('era2010', BRESCIA_2010);
  const snapshot = JSON.stringify(old);
  const first = open('Cesena', true);
  const fresh = eraRosters('era2010', CESENA_2010);
  expect(revisionFor('era2010', BLACKPOOL_2010)).toBe(BLACKPOOL_2010);
  expect(revisionFor('era2010', SUNDERLAND_2010)).toBe(SUNDERLAND_2010);
  expect(revisionFor('era2010', SPAIN_2010)).toBe(SPAIN_2010);
  expect(revisionFor('era2010', UDINESE_2010)).toBe(UDINESE_2010);
  expect(revisionFor('era2010', TRANSFERS_2010)).toBe(TRANSFERS_2010);
  expect(revisionFor('era2010', BOLOGNA_2010)).toBe(BOLOGNA_2010);
  expect(revisionFor('era2010', BARI_2010)).toBe(BARI_2010);
  expect(revisionFor('era2010', BUNDESLIGA_2010)).toBe(BUNDESLIGA_2010);
  expect(revisionFor('era2010', SOCHAUX_2010)).toBe(SOCHAUX_2010);
  expect(revisionFor('era2010', TOULOUSE_2010)).toBe(TOULOUSE_2010);
  expect(latestSquads('era2010')).toBe(FRANCE_2010);
  expect(revisionFor('era2010', CESENA_2010)).toBe(CESENA_2010);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(fresh[c]))).toEqual(['Cesena']);
  const saved = resume(first);
  expect(saved.cesenaReturns10).toBeUndefined();
  expect(isPartialClub('Cesena', saved.eraId, saved.historicalRoster)).toBe(true);
  expect(saved.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(8);
  expect(upcomingLoanReturns(saved)).toHaveLength(0);
  expect(JSON.stringify(old)).toBe(snapshot);
});

it('shows matching prices, loans and players for the September squad', () => {
  const entry = clubEditions('Cesena').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, CESENA_2010)!;
  const s = resume(open('Cesena'));
  expect(s.historicalRoster).toBe(CESENA_2010);
  expect(isPartialClub('Cesena', s.eraId, s.historicalRoster)).toBe(false);
  expect(preview.partial).toBe(false);
  expect(s.squad).toHaveLength(27);
  expect(preview.players).toHaveLength(27);
  expect(new Set(cesena10.map(r => r.shirt)).size).toBe(27);
  expect(new Set(cesena10.map(r => r.bdf)).size).toBe(27);
  expect(estimatesCesena10.size).toBe(12);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(11);
  for (const row of cesena10) {
    const { name, position, nation, age } = row;
    const parent = 'parent' in row ? row.parent : undefined;
    const players = s.squad.filter(p => p.name === name);
    expect(players).toMatchObject([{ name, position, nation, age }]);
    expect(players[0].loanFrom).toBe(parent);
    expect(preview.players.filter(p => p.name === name)).toMatchObject([{
      name, position, age, details: { estimated: estimatesCesena10.has(name), parent, value: players[0].value },
    }]);
  }
  expect(cesena10.find(r => r.shirt === 19)?.name).toBe('Nicolás Gorobsov');
  for (const absent of ['Giuseppe De Feudis', 'Davide Santon', 'Paolo Sammarco', 'Alex Calderoni']) {
    expect(s.squad.some(p => p.name === absent)).toBe(false);
  }
});

it('finds eleven different players in their recorded positions', () => {
  const s = resume(open('Cesena'));
  for (const row of cesena10) {
    const player = s.squad.find(p => p.name === row.name)!;
    if ('other' in row) expect(heldPositions(player)).toEqual(expect.arrayContaining([...row.other]));
  }
  const complete = FORMATIONS.filter(formation => {
    const ids = pickTacticsXI(s.squad, formation, true);
    expect(new Set(ids).size).toBe(11);
    return ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => formation.slots[i].allowed.includes(pos)));
  });
  expect(complete).toHaveLength(17);
});

it('keeps loans off the market and schedules all four winter returns for both sides', () => {
  const s = resume(open('Cesena'));
  expect(upcomingLoanReturns(s).map(p => p.endDate)).toEqual(['2010-12-01', '2010-12-31', '2011-01-24', '2011-01-27']);
  const offers = new Set(buildMarket(open('Arsenal')).map(p => p.name));
  for (const loan of cesenaLoans10) expect(offers.has(loan.name)).toBe(false);
  for (const owner of ['Genoa', 'Udinese', 'Palermo', 'Parma']) {
    const parent = resume(open(owner));
    const loans = cesenaLoans10.filter(l => l.parent === owner);
    expect(parent.loanedOut.map(l => l.player.name).sort()).toEqual(loans.map(l => l.name).sort());
    expect(upcomingLoanReturns(parent).map(l => l.name)).toEqual(loans.filter(l => l.endDate < '2011-06-30').map(l => l.name));
  }
});

it('allows Nagatomo to be bought once and only for the agreed fee', () => {
  const s = resume(open('Cesena'));
  const y = s.squad.find(p => p.name === 'Yuto Nagatomo')!;
  expect(hasCesenaOption(s, y)).toBe(true);
  expect(y.loanOptionFee).toBe(1.3);
  expect(exerciseLoanOption({ ...s, budget: 1 }, y.id)).toBeNull();
  const bought = resume(exerciseLoanOption({ ...s, transferWindow: null }, y.id)!);
  expect(bought.budget).toBeCloseTo(s.budget - nagatomoFee10);
  expect(bought.nagatomoBought10).toBe(true);
  expect(bought.squad.filter(p => p.name === y.name)).toHaveLength(1);
  expect(bought.squad.find(p => p.name === y.name)!.openingLoan).toBeUndefined();
  expect(upcomingLoanReturns(bought)).toHaveLength(3);
  expect(exerciseLoanOption(bought, y.id)).toBeNull();
  expect(upcomingLoanReturns(s)).toHaveLength(4);
});

it('rejects broken loan dates, duplicate owners and fabricated purchases on reload', () => {
  const s = open('Cesena');
  function altered(edit: (v: CareerState) => void) {
    const v = structuredClone(s);
    edit(v);
    expect(loadCareer(JSON.stringify(trimCareer(v)))).toBeNull();
  }
  altered(v => { v.cesenaReturns10 = 1; });
  altered(v => { v.nagatomoBought10 = true; });
  altered(v => { v.loanHandover10 = '2010-12-31'; });
  altered(v => { v.squad.find(p => p.name === 'Yuto Nagatomo')!.loanOptionFee = .1; });
  altered(v => { v.squad.find(p => p.name === 'Odion Ighalo')!.loanFrom = 'Inter Milan'; });
  altered(v => { v.squad.find(p => p.name === 'Fabio Caserta')!.loanOptionFee = 1; });
  altered(v => { v.squad = v.squad.filter(p => p.name !== 'Igor Budan'); });
});
