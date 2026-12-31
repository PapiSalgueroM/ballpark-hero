import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BOLOGNA_2010, bologna10, estimatesBologna10, bolognaLoans10 } from '@/data/clubManagerBologna2010';
import { TRANSFERS_2010 } from '@/data/clubManagerTransfers2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, worldRosterFor,
  loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Bologna 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Bologna', old = false) {
  const state = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1,
    ...(old ? { historicalRoster: TRANSFERS_2010, historicalTransferCover: 1 as const } : { historicalRoster: BOLOGNA_2010, historicalTransferCover: 1 as const }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(state)))!;
  expect(saved.historicalRoster).toBe(old ? TRANSFERS_2010 : BOLOGNA_2010);
  return saved;
}

it('keeps the prior squad intact and only changes Bologna in the new edition', () => {
  const old = eraRosters('era2010', TRANSFERS_2010);
  const latest = eraRosters('era2010', BOLOGNA_2010);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(latest[c]))).toEqual(['Bologna']);
  const state = open('Bologna', true);
  expect(state.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(15);
  expect(state.squad.filter(p => p.openingLoan)).toHaveLength(0);
  expect(heldPositions(state.squad.find(p => p.name === 'Albin Ekdal')!)).toEqual(['CDM']);
  for (const p of old.Bologna) {
    expect(latest.Bologna.filter(row => row.n === p.n)).toEqual([expect.objectContaining(p)]);
  }
});

it('matches the September squad, formation choices and preview after a reload', () => {
  const state = open();
  const entry = clubEditions('Bologna').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, state.historicalRoster)!;
  expect(estimatesBologna10).toEqual(['Massimo Mutarelli', 'Andrea Esposito', 'Federico Casarini']);
  expect(preview.players).toHaveLength(28);
  expect(state.squad).toHaveLength(28);
  for (const [, , n, position, nation, age, price, roles, parent] of bologna10) {
    const player = state.squad.find(p => p.name === n)!;
    expect(player).toMatchObject({ position, nation, age });
    expect(player.generated).toBeFalsy();
    expect(player.loanFrom).toBe(parent);
    expect(heldPositions(player)).toEqual([position, ...roles ?? []]);
    expect(preview.players.find(p => p.name === n)?.details).toMatchObject({
      value: player.value, estimated: typeof price === 'number' || price?.[0] === 0, parent,
    });
  }
  for (const f of FORMATIONS) {
    const ids = pickTacticsXI(state.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    ids.forEach((id, i) => expect(heldPositions(state.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)), f.name).toBe(true));
  }
});

it('keeps all four loans at Bologna, off the market and without buy options', () => {
  const visitor = open('Brest');
  const market = buildMarket(visitor);
  const home = open();
  expect(bolognaLoans10).toHaveLength(4);
  expect(home.squad.filter(player => player.openingLoan)).toHaveLength(4);
  for (const loan of bolognaLoans10) {
    expect(market.some(p => p.name === loan.name)).toBe(false);
    expect(worldRosterFor(visitor, 'Bologna').filter(p => p.n === loan.name)).toHaveLength(1);
    expect(worldRosterFor(visitor, loan.parent).some(p => p.n === loan.name)).toBe(false);
    const player = home.squad.find(p => p.name === loan.name)!;
    expect(player.loanFrom).toBe(loan.parent);
    expect(player.openingLoan!.endDate).toBe('2011-06-30');
    expect(exerciseLoanOption(home, player.id)).toBeNull();
    const broken = structuredClone(home);
    broken.squad.find(p => p.name === loan.name)!.loanOptionFee = 1;
    expect(loadCareer(JSON.stringify(trimCareer(broken)))).toBeNull();
  }
});
