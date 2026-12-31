import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { SPAIN_2010, spain10, estimatesSpain10, ponce10, racingLoans10 } from '@/data/clubManagerSpain2010';
import { SUNDERLAND_2010 } from '@/data/clubManagerSunderland2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, worldRosterFor,
  loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, upcomingLoanReturns,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('La Liga 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Racing Santander', old = false) {
  const state = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1,
    ...(old ? { historicalRoster: SUNDERLAND_2010, historicalTransferCover: 1 as const } : { historicalRoster: SPAIN_2010, historicalTransferCover: 1 as const }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(state)))!;
  expect(saved.historicalRoster).toBe(old ? SUNDERLAND_2010 : SPAIN_2010);
  return saved;
}

it('keeps old saves and limits registration changes to seven clubs', () => {
  const prior = eraRosters('era2010', SUNDERLAND_2010);
  const next = eraRosters('era2010', SPAIN_2010);
  expect(Object.keys(prior).filter(c => JSON.stringify(prior[c]) !== JSON.stringify(next[c])).sort())
    .toEqual(['Almería', 'Birmingham City', 'Newcastle', 'Racing Santander', 'Real Madrid', 'Sporting Gijón', 'Villarreal']);
  const old = open('Racing Santander', true);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(16);
  expect(old.squad.some(p => p.name === 'Sergio Canales')).toBe(true);
  expect(upcomingLoanReturns(old)).toEqual([]);
  expect(worldRosterFor(old, 'Almería').some(p => p.n === 'Domingo Cisma')).toBe(true);
  const sporting = open('Sporting Gijón', true);
  expect(sporting.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(17);
  expect(heldPositions(sporting.squad.find(p => p.name === 'Alberto Lora')!)).toEqual(['CM']);
});

it.each(['Racing Santander', 'Sporting Gijón'])('matches the preview and lineups for %s', name => {
  const state = open(name);
  const entry = clubEditions(name).find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, state.historicalRoster)!;
  const racing = name === 'Racing Santander';
  expect(estimatesSpain10(name)).toHaveLength(racing ? 8 : 10);
  expect(preview.players).toHaveLength(racing ? 24 : 25);
  expect(state.squad).toHaveLength(preview.players.length);
  for (const [, , n, position, nation, age, price, roles, parent] of spain10[name]) {
    const player = state.squad.find(p => p.name === n)!;
    expect(player).toMatchObject({ position, nation, age });
    expect(player.generated).toBeFalsy();
    expect(player.loanFrom).toBe(parent);
    expect(heldPositions(player)).toEqual([position, ...roles ?? []]);
    expect(preview.players.find(p => p.name === n)?.details).toMatchObject({
      value: player.value, estimated: typeof price === 'number', parent,
    });
  }
  for (const f of FORMATIONS) {
    const ids = pickTacticsXI(state.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    ids.forEach((id, i) => expect(heldPositions(state.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)), f.name).toBe(true));
  }
});

it('protects all four Racing loans and refuses changed terms or premature returns', () => {
  const state = open();
  expect(upcomingLoanReturns(state)).toEqual([ponce10]);
  const loans = state.squad.filter(p => p.openingLoan);
  expect(loans).toHaveLength(4);
  expect(loadCareer(JSON.stringify({ ...trimCareer(state), cesenaReturns10: 1 }))).toBeNull();
  for (const p of loans) {
    expect(p.openingLoan!.endDate).toBe(p.name === 'Waldo Ponce' ? '2010-12-31' : '2011-06-30');
    expect(exerciseLoanOption(state, p.id)).toBeNull();
    const edited = structuredClone(state);
    edited.squad.find(r => r.id === p.id)!.loanOptionFee = 1;
    expect(loadCareer(JSON.stringify(trimCareer(edited)))).toBeNull();
  }
});

it('uses one September seller and keeps temporary registrations off the market', () => {
  const market = buildMarket(open('Arsenal'));
  for (const [name, club] of [['Sergio Canales', 'Real Madrid'], ['Xisco', 'Newcastle'],
    ['Míchel Madera', 'Birmingham City'], ['Alberto Botía', 'Sporting Gijón'],
    ['Domingo Cisma', 'Racing Santander'], ['Sebastián Eguren', 'Sporting Gijón']]) {
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  }
  for (const name of ['Kike Mateo', 'Milan Smiljanic', 'Toni Moral', 'Mémé Tchité', ...racingLoans10.map(l => l.name)]) {
    expect(market.some(p => p.name === name)).toBe(false);
  }
});
