import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BLACKPOOL_2010 } from '@/data/clubManagerBlackpool2010';
import { SUNDERLAND_2010, sunderland10, estimatesSun10, nosworthy10, wearsideLoans10 } from '@/data/clubManagerSunderland2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, worldRosterFor,
  januarySpotNotice, squadPlacesUsed, loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, upcomingLoanReturns,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Sunderland 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Sunderland', old = false) {
  const state = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1,
    ...(old ? { historicalRoster: BLACKPOOL_2010, historicalTransferCover: 1 as const } : { historicalRoster: SUNDERLAND_2010, historicalTransferCover: 1 as const }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(state)))!;
  expect(saved.historicalRoster).toBe(old ? BLACKPOOL_2010 : SUNDERLAND_2010);
  return saved;
}

it('keeps the previous edition and changes only the four linked top-flight squads', () => {
  const prior = eraRosters('era2010', BLACKPOOL_2010);
  const next = eraRosters('era2010', SUNDERLAND_2010);
  expect(Object.keys(prior).filter(c => JSON.stringify(prior[c]) !== JSON.stringify(next[c])).sort())
    .toEqual(['Manchester City', 'Stoke City', 'Sunderland', 'Wigan Athletic']);
  const old = open('Sunderland', true);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(21);
  expect(old.squad.some(p => p.name === 'Kenwyne Jones')).toBe(true);
  expect(upcomingLoanReturns(old)).toEqual([]);
  expect(worldRosterFor(old, 'Wigan Athletic').some(p => p.n === 'Titus Bramble')).toBe(true);
});

it('starts a full recorded team in every formation with the roles and prices on the preview', () => {
  const state = open();
  const entry = clubEditions('Sunderland').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, state.historicalRoster)!;
  expect(estimatesSun10.size).toBe(3);
  expect(preview.players).toHaveLength(29);
  expect(state.squad).toHaveLength(29);
  for (const [, , name, position, nation, age, , roles, parent] of sunderland10) {
    const player = state.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ position, nation, age });
    expect(player.generated).toBeFalsy();
    expect(player.loanFrom).toBe(parent);
    expect(heldPositions(player)).toEqual([position, ...roles ?? []]);
    expect(preview.players.find(p => p.name === name)?.details).toMatchObject({
      value: player.value, estimated: estimatesSun10.has(name), parent,
    });
  }
  for (const f of FORMATIONS) {
    const ids = pickTacticsXI(state.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    ids.forEach((id, i) => expect(heldPositions(state.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos))).toBe(true));
  }
});

it('reserves one place until April, protects all four May loans and refuses an early return', () => {
  const state = open();
  expect(upcomingLoanReturns(state)).toEqual([nosworthy10, ...wearsideLoans10]);
  expect(state.loanedOut.map(l => l.player.name)).toEqual(['Nyron Nosworthy']);
  expect(januarySpotNotice(state)).toBe('Last spot held for Nyron Nosworthy until 16 Apr.');
  expect(squadPlacesUsed(state)).toBe(30);
  for (const p of state.squad.filter(p => p.openingLoan)) {
    expect(p.openingLoan!.endDate).toBe('2011-05-31');
    expect(exerciseLoanOption(state, p.id)).toBeNull();
  }
  const city = open('Manchester City');
  expect(januarySpotNotice(city)).toContain('Nedum Onuoha until 31 May.');
  expect(loadCareer(JSON.stringify({ ...trimCareer(state), cesenaReturns10: 1 }))).toBeNull();
});

it('lists moved players at their September club once and keeps loans off the market', () => {
  const state = open('Arsenal');
  const market = buildMarket(state);
  for (const [name, club] of [['Titus Bramble', 'Sunderland'], ['Kenwyne Jones', 'Stoke City'],
    ['Antolín Alcaraz', 'Wigan Athletic'], ['Márton Fülöp', 'Ipswich Town'], ['Martyn Waghorn', 'Leicester City']]) {
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  }
  for (const name of ['Lorik Cana', nosworthy10.name, ...wearsideLoans10.map(l => l.name)]) {
    expect(market.some(p => p.name === name)).toBe(false);
  }
});
