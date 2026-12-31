import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { UDINESE_2010, serieA10, estimatesItaly10, italianLoans10 } from '@/data/clubManagerUdinese2010';
import { SPAIN_2010 } from '@/data/clubManagerSpain2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, worldRosterFor,
  loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, upcomingLoanReturns,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Udinese 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Udinese', old = false) {
  const state = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalEnglishPyramid: 1,
    historicalGermanTier: 1, historicalGermanPyramid: 1,
    ...(old ? { historicalRoster: SPAIN_2010, historicalTransferCover: 1 as const } : { historicalRoster: UDINESE_2010, historicalTransferCover: 1 as const }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(state)))!;
  expect(saved.historicalRoster).toBe(old ? SPAIN_2010 : UDINESE_2010);
  return saved;
}

it('limits player changes to eleven squads and reopens the old edition', () => {
  const prior = eraRosters('era2010', SPAIN_2010);
  const next = eraRosters('era2010', UDINESE_2010);
  expect(Object.keys(prior).filter(c => JSON.stringify(prior[c]) !== JSON.stringify(next[c])).sort())
    .toEqual(['Arsenal', 'Bari', 'Chelsea', 'Chievo Verona', 'Juventus', 'Liverpool', 'Málaga', 'Parma',
      'Real Madrid', 'Tottenham', 'Udinese']);
  expect(next.Málaga.filter(r => ['Sebastián Fernández', 'Salomón Rondón'].includes(r.n))).toHaveLength(2);
  expect(next.Málaga.some(p => p.n === 'Fernando Forestieri')).toBe(false);
  const previous = open('Udinese', true);
  expect(previous.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(15);
  expect(previous.loanedOut.map(p => p.player.name)).toEqual(['Odion Ighalo']);
  expect(worldRosterFor(previous, 'Málaga').some(p => p.n === 'Fernando Forestieri')).toBe(true);
  expect(heldPositions(previous.squad.find(p => p.name === 'Mauricio Isla')!)).toEqual(['RB']);
  const chievo = open('Chievo Verona', true);
  expect(chievo.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(12);
  expect(chievo.squad.some(p => p.openingLoan)).toBe(false);
});

it('keeps the London transfers in the right edition and Matić at Vitesse', () => {
  const old = open('Chelsea', true);
  expect(old.squad.map(p => p.name)).toEqual(expect.arrayContaining(
    ['Deco', 'Juliano Belletti', 'Ricardo Carvalho', 'Nemanja Matić']));
  const chelsea = open('Chelsea');
  expect(chelsea.squad.map(p => p.name)).toEqual(expect.arrayContaining(['Yossi Benayoun', 'Ramires']));
  expect(chelsea.loanedOut.map(l => [l.player.name, l.club, l.player.openingLoan?.endDate]))
    .toEqual([['Nemanja Matić', 'Vitesse', '2011-06-30']]);
  expect(chelsea.squad.find(p => p.name === 'Ramires')).toMatchObject({ nation: 'Brazil', age: 22, position: 'CM' });
  const market = buildMarket(open('Udinese'));
  const clubs = (name: string) => market.filter(p => p.name === name).map(p => p.club);
  expect(clubs('Ramires')).toEqual(['Chelsea']);
  expect(clubs('Yossi Benayoun')).toEqual(['Chelsea']);
  expect(clubs('William Gallas')).toEqual(['Tottenham']);
  expect(clubs('Ricardo Carvalho')).toEqual(['Real Madrid']);
  for (const player of ['Deco', 'Juliano Belletti', 'Nemanja Matić']) expect(clubs(player)).toEqual([]);
});

it.each(['Udinese', 'Chievo Verona'])('matches the preview and lineups for %s', name => {
  const state = open(name);
  const entry = clubEditions(name).find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, state.historicalRoster)!;
  const home = name === 'Udinese';
  expect(estimatesItaly10(name)).toHaveLength(home ? 4 : 5);
  expect(preview.players).toHaveLength(home ? 28 : 29);
  expect(state.squad).toHaveLength(preview.players.length);
  for (const [, , n, position, nation, age, price, roles, parent] of serieA10[name]) {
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

it('keeps June loans at the borrower, with no sale or early buy', () => {
  const market = buildMarket(open('Arsenal'));
  expect(market.filter(p => p.name === 'Fernando Forestieri').map(p => p.club)).toEqual(['Udinese']);
  const udinese = open();
  expect(upcomingLoanReturns(udinese).map(l => l.name)).toEqual(['Odion Ighalo']);
  expect(udinese.loanedOut).toHaveLength(5);
  expect(italianLoans10).toHaveLength(9);
  for (const loan of italianLoans10) {
    expect(market.some(p => p.name === loan.name)).toBe(false);
    const state = open(loan.club);
    const player = state.squad.find(p => p.name === loan.name)!;
    expect(player.loanFrom).toBe(loan.parent);
    expect(player.openingLoan!.endDate).toBe('2011-06-30');
    expect(exerciseLoanOption(state, player.id)).toBeNull();
    player.loanOptionFee = 1;
    expect(loadCareer(JSON.stringify(trimCareer(state)))).toBeNull();
  }
});
