import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BARI_2010, bari10, bariLoans10, estimatesBari10 } from '@/data/clubManagerBari2010';
import { BOLOGNA_2010 } from '@/data/clubManagerBologna2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, playNextEntry, worldRosterFor, canChangeBariExchange, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions,
  loanOutPlayer, loadCareer, pickTacticsXI, registerLeagueOverrides, releasePlayer, renewContract,
  setBariExchange, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Bari 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

const resume = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)));
function open(name = 'Bari', old = false) {
  const state = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalTransferCover: 1,
    ...(old ? { historicalRoster: BOLOGNA_2010 } : { historicalRoster: BARI_2010 }),
  });
  const saved = resume(state)!;
  expect(saved.historicalRoster).toBe(old ? BOLOGNA_2010 : BARI_2010);
  return saved;
}

it('uses the new players only at Bari and keeps existing registrations in a saved match', () => {
  const old = eraRosters('era2010', BOLOGNA_2010);
  const latest = eraRosters('era2010', BARI_2010);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(latest[c]))).toEqual(['Bari']);
  const state = open('Bari', true);
  expect(state.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(12);
  expect(state.bariExchange).toBeUndefined();
  expect(state.squad.filter(p => p.openingLoan).map(p => p.name)).toEqual(['Jaime Romero']);
  for (const p of old.Bari) expect(latest.Bari.filter(row => row.n === p.n)).toEqual([expect.objectContaining(p)]);
});

it('agrees on the 30 autumn players, loan terms, prices and formation roles after reload', () => {
  const state = open();
  const entry = clubEditions('Bari').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, state.historicalRoster)!;
  expect(preview.players).toHaveLength(30);
  expect(state.squad).toHaveLength(30);
  expect(new Set(state.squad.map(p => p.id)).size).toBe(30);
  expect(estimatesBari10).toHaveLength(13);
  for (const [, , name, position, nation, age, , roles, parent] of bari10) {
    const player = state.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ position, nation, age });
    expect(player.generated).toBeFalsy();
    expect(player.loanFrom).toBe(name === 'Jaime Romero' ? 'Udinese' : parent);
    expect(new Set(heldPositions(player))).toEqual(new Set([position, ...(roles ?? [])]));
    const note = preview.players.find(p => p.name === name)!.details!;
    expect(note.estimated).toBe(estimatesBari10.includes(name));
    expect(note.parent).toBe(player.loanFrom);
  }
  for (const f of FORMATIONS) {
    const ids = pickTacticsXI(state.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    ids.forEach((id, i) => expect(heldPositions(state.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)), f.name).toBe(true));
  }
});

it('protects six loans without blocking the older Marco Rossi at Genoa', () => {
  const s = open();
  const market = buildMarket(open('Arsenal'));
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(6);
  expect(bariLoans10).toHaveLength(5);
  for (const loan of bariLoans10) {
    const p = s.squad.find(p => p.name === loan.name)!;
    expect(p).toMatchObject({ onLoan: true, loanFrom: loan.parent, openingLoan: { endDate: loan.endDate } });
    expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(loan.parent);
    expect(market.some(row => row.name === p.name)).toBe(false);
    expect(exerciseLoanOption(s, p.id)).toBeNull();
    expect(loanOutPlayer(s, p.id)).toBeNull();
    expect(releasePlayer(s, p.id)).toBeNull();
    expect(renewContract(s, p.id)).toBeNull();
  }
  expect(market.filter(r => r.name === 'Marco Rossi')).toEqual([expect.objectContaining({
    club: 'Genoa', age: 31, position: 'RM',
  })]);
});

it('lets both managers cancel and restore the exchange before the deadline', () => {
  for (const club of ['Bari', 'Chievo Verona']) {
    const current = open(club);
    const after = resume(setBariExchange(current, false)!)!;
    expect(after.bariExchange).toBe('declined');
    expect(after.budget).toBe(current.budget);
    expect(after.squad.map(p => p.id)).toEqual(current.squad.map(p => p.id));
    expect(setBariExchange(after, false)).toBeNull();
    expect(resume(setBariExchange(after, true)!)!.bariExchange).toBe('scheduled');
    expect(canChangeBariExchange({ ...current, week: current.calendar.length })).toBe(false);
  }
  expect(setBariExchange(open('Roma'), false)).toBeNull();
  expect(setBariExchange(open('Bari', true), false)).toBeNull();
});

it('rejects early completion, a missing decision and fabricated option fees', () => {
  const s = open();
  expect(resume({ ...s, bariExchange: 'completed' })).toBeNull();
  expect(resume({ ...s, bariExchange: undefined })).toBeNull();
  expect(resume({ ...s, historicalRoster: BOLOGNA_2010 })).toBeNull();
  s.squad.find(p => p.name === 'Nico Pulzetti')!.loanOptionFee = 1;
  expect(resume(s)).toBeNull();
});

function throughJanuary(original: CareerState) {
  let s = turnOnNoSack(original);
  for (let i = 0; i < 60 && (s.cesenaReturns10 ?? 0) < 7; i++) {
    const step = playNextEntry(s, { skipHalftime: true });
    expect(step.blocked).toBeFalsy();
    s = step.state;
  }
  expect(s.cesenaReturns10).toBeGreaterThanOrEqual(7);
  return resume(s)!;
}

it('honours a manager cancellation and leaves Pulzetti at Bari after January', () => {
  const s = throughJanuary(resume(setBariExchange(open(), false)!)!);
  expect(s.bariExchange).toBe('declined');
  expect(setBariExchange(s, true)).toBeNull();
  expect(s.squad.filter(p => p.name === 'Nico Pulzetti')).toHaveLength(1);
  expect(worldRosterFor(s, 'Chievo Verona').filter(p => p.n === 'Simone Bentivoglio')).toHaveLength(1);
  expect(s.squad.some(p => p.name === "Marco D'Alessandro")).toBe(false);
});

it('cancels the exchange if the Chievo player signs for a third club', () => {
  const s = open('Arsenal');
  const card = buildMarket(s).find(p => p.name === 'Simone Bentivoglio')!;
  expect(card.club).toBe('Chievo Verona');
  const paid = buyPlayer(s, card);
  expect(paid).not.toBeNull();
  const saved = throughJanuary(resume(paid!)!);
  expect(saved.bariExchange).toBe('cancelled');
  expect(saved.squad.filter(p => p.name === card.name)).toHaveLength(1);
  // An untouched listing can acquire its first key when the transfer is recorded.
  const key = paid!.squad.find(p => p.name === card.name)!.worldRosterKey!;
  expect(key).toBe(JSON.stringify(['era2010', 'Chievo Verona', card.name, 'CM', 1986, 0]));
  if (card.worldRosterKey) expect(key).toBe(card.worldRosterKey);
  expect(saved.squad.find(p => p.name === card.name)!.worldRosterKey).toBe(key);
  expect(worldRosterOwner(saved, key)).toBe('Arsenal');
  expect(worldRosterFor(saved, 'Bari').filter(p => p.n === 'Nico Pulzetti')).toHaveLength(1);
  expect(worldRosterFor(saved, 'Chievo Verona').some(p => p.n === card.name || p.n === 'Nico Pulzetti')).toBe(false);
});
