import { expect, it } from 'vitest';
import { cupCreditsFit, drawAwayCup } from '@/lib/clubManagerLinkedCups';

function season(): Parameters<typeof drawAwayCup>[0] {
  const field = (name: string) => Array.from({ length: 18 }, (_, i) => name + i);
  return {
    startYear: 2020, season: 5, clubName: 'Paris0', historicalGermanPyramid: 1,
    historicalFrenchPyramid: 1, historicalFrenchPlayoffs: 1,
    leagueOverrides: {
      ligue12020: field('Paris'), ligue22020: field('Lyon'), national2020: field('Rouen').slice(1),
      bundesliga2020: field('Berlin'), zweite2020: field('Hamburg'),
    },
  };
}

it('uses the same opposing draw across divisions and the actual saved membership', () => {
  const state = season();
  const before = JSON.stringify(state);
  const other = drawAwayCup(state, 'summer')!;
  expect(other.nation).toBe('germany');
  expect(other.bracket).toHaveLength(8);
  const names = other.bracket.flatMap(t => [t.home, t.away]);
  expect(new Set(names).size).toBe(16);
  expect(names.every(name => /^(Berlin|Hamburg)/.test(name))).toBe(true);
  expect([2, 3]).toContain(names.filter(name => name.startsWith('Hamburg')).length);
  expect(other.bracket.every(t => !t.mine && t.winner === null)).toBe(true);
  expect(drawAwayCup({ ...state, clubName: 'Rouen4' }, 'summer')).toEqual(other);
  expect(JSON.stringify(state)).toBe(before);
  const frenchCup = drawAwayCup({ ...state, clubName: 'Hamburg4' }, 'summer')!;
  expect(frenchCup.nation).toBe('france');
  expect(frenchCup.bracket.flatMap(t => [t.home, t.away]).every(n => /^(Paris|Lyon|Rouen)/.test(n))).toBe(true);
});

it('leaves separate archives and earlier career rules alone', () => {
  const state = season();
  expect(drawAwayCup({ ...state, clubName: 'Ajax' }, 'summer')).toBeUndefined();
  expect(drawAwayCup({ ...state, historicalFrenchPlayoffs: undefined }, 'summer')).toBeUndefined();
  delete state.leagueOverrides!.ligue22020;
  expect(drawAwayCup({ ...state, clubName: 'Berlin0' }, 'summer')).toBeUndefined();
});

it('requires the right round, participating clubs and exact scorer total, excluding shootouts', () => {
  const cup = drawAwayCup(season(), 'summer')!;
  const bracket = cup.bracket.map(t => ({ ...t, homeGoals: 1, awayGoals: 1, winner: t.home, pens: true }));
  const ledger = cup.scorers!;
  ledger.nights = 1;
  ledger.players = [['id', 'Player', bracket[0].home, 1]];
  ledger.ownGoals = 1;
  ledger.unresolved = 14;
  expect(cupCreditsFit(bracket, ledger, 1)).toBe(true);
  expect(cupCreditsFit(bracket, ledger, 2)).toBe(false);
  expect(cupCreditsFit(bracket, { ...ledger, ownGoals: 2 }, 1)).toBe(false);
  ledger.players[0][2] = 'Paris0';
  expect(cupCreditsFit(bracket, ledger, 1)).toBe(false);
});
