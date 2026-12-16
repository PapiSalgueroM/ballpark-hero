import { describe, expect, it } from 'vitest';
import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { canSubstituteSpain1950, resolveSpain1950Tie, SPAIN_1950_LEAGUE, spain1950Points } from '@/lib/clubManagerSpain1950Rules';

type Meeting = Parameters<typeof resolveSpain1950Tie>[1][number];
const game = (home: string, away: string, homeGoals: number, awayGoals: number): Meeting =>
  ({ home, away, homeGoals, awayGoals });

const barcelona = { club: 'CF Barcelona', w: 16, d: 3, gf: 83, ga: 61 };
const sociedad = { club: 'Real Sociedad', w: 15, d: 5, gf: 77, ga: 56 };
const a = { club: 'A', w: 12, d: 3, gf: 40, ga: 20 };
const b = { club: 'B', w: 12, d: 3, gf: 60, ga: 35 };
const c = { club: 'C', w: 12, d: 3, gf: 35, ga: 25 };

describe('1950-51 Spanish Primera División rules', () => {
  it('uses 2-1-0 points in the 16-club, 30-round edition', () => {
    expect(SPAIN_1950_LEAGUE).toEqual({ clubs: 16, rounds: 30, winPoints: 2, drawPoints: 1, lossPoints: 0 });
    expect(spain1950Points(0, 0)).toBe(0);
    expect(spain1950Points(0, 1)).toBe(1);
    expect(spain1950Points(1, 0)).toBe(2);
    // Atlético's published 17 wins, 6 draws and 7 losses earned 40 points.
    expect(spain1950Points(17, 6)).toBe(40);
  });

  it('uses aggregate goals in the real Barcelona and Real Sociedad tie', () => {
    expect(sociedad.gf / sociedad.ga).toBeGreaterThan(barcelona.gf / barcelona.ga);
    expect(resolveSpain1950Tie([sociedad, barcelona], [
      game(barcelona.club, sociedad.club, 8, 2), game(sociedad.club, barcelona.club, 3, 1),
    ])).toEqual({ status: 'ranked', clubs: [barcelona.club, sociedad.club] });
  });

  it('ranks the three real clubs on 30 points by their mini-league', () => {
    // https://www.rsssf.org/tabless/spanhist4959.html, 1950/51 cross-table and standings.
    const racing = { club: 'Real Santander', w: 12, d: 6, gf: 49, ga: 60 };
    const espanol = { club: 'RCD Español', w: 13, d: 4, gf: 82, ga: 72 };
    const coruna = { club: 'Deportivo de La Coruña', w: 13, d: 4, gf: 64, ga: 47 };
    expect(resolveSpain1950Tie([coruna, espanol, racing], [
      game(racing.club, espanol.club, 4, 3), game(espanol.club, racing.club, 2, 1),
      game(racing.club, coruna.club, 4, 2), game(coruna.club, racing.club, 0, 1),
      game(espanol.club, coruna.club, 3, 2), game(coruna.club, espanol.club, 4, 1),
    ])).toEqual({ status: 'ranked', clubs: [racing.club, espanol.club, coruna.club] });
  });

  it('uses the mini-league goal quotient before overall goals when mini-league points are tied', () => {
    // Four mini-league points each. C has 4/2, A 3/4, and B 2/3.
    expect(resolveSpain1950Tie([b, a, c], [
      game('A', 'B', 3, 0), game('B', 'A', 0, 0),
      game('B', 'C', 2, 0), game('C', 'B', 0, 0),
      game('C', 'A', 4, 0), game('A', 'C', 0, 0),
    ])).toEqual({ status: 'ranked', clubs: ['C', 'A', 'B'] });
  });

  it('uses overall goal quotient when two clubs draw both meetings', () => {
    expect(b.gf - b.ga).toBeGreaterThan(a.gf - a.ga);
    expect(resolveSpain1950Tie([b, a], [game('A', 'B', 0, 0), game('B', 'A', 0, 0)]))
      .toEqual({ status: 'ranked', clubs: ['A', 'B'] });
  });

  it('keeps equal quotients for a playoff and declines to rank a zero denominator', () => {
    const meetings = [game('A', 'B', 0, 0), game('B', 'A', 0, 0)];
    expect(resolveSpain1950Tie([a, { ...b, gf: 60, ga: 30 }], meetings))
      .toEqual({ status: 'playoff-required', groups: [['A', 'B']] });
    expect(resolveSpain1950Tie([{ ...a, gf: 0, ga: 0 }, b], meetings))
      .toEqual({ status: 'unresolved', reason: 'undefined-quotient' });
    expect(resolveSpain1950Tie([a, b, c], [
      ...meetings, game('A', 'C', 0, 0), game('C', 'A', 0, 0), game('B', 'C', 0, 0), game('C', 'B', 0, 0),
    ])).toEqual({ status: 'unresolved', reason: 'undefined-quotient' });
  });

  it('requires one settled match in each direction and level league points', () => {
    const first = game('A', 'B', 1, 0);
    expect(resolveSpain1950Tie([a, b], [first])).toEqual({ status: 'unresolved', reason: 'incomplete-meetings' });
    expect(resolveSpain1950Tie([a, b], [first, first])).toEqual({ status: 'unresolved', reason: 'incomplete-meetings' });
    expect(resolveSpain1950Tie([a, { ...b, d: 4 }], [first, game('B', 'A', 1, 0)]))
      .toEqual({ status: 'unresolved', reason: 'invalid-table' });
  });

  it('allows only one injury replacement of a goalkeeper by a goalkeeper', () => {
    const change = { outgoing: 'GK', incoming: 'GK', injury: true, used: 0 } as const;
    expect(canSubstituteSpain1950(change)).toBe(true);
    expect(canSubstituteSpain1950({ ...change, injury: false })).toBe(false);
    expect(canSubstituteSpain1950({ ...change, outgoing: 'CB' })).toBe(false);
    expect(canSubstituteSpain1950({ ...change, incoming: 'CB' })).toBe(false);
    expect(canSubstituteSpain1950({ ...change, used: 1 })).toBe(false);
  });

  it('keeps the exact eight opening-day fixtures and the sixteen period clubs', () => {
    const { date, fixtures } = SPAIN_1950_OPENING;
    expect(date).toBe('1950-09-10');
    expect(fixtures.map(({ home, away }) => [home, away])).toEqual([
      ['CD Alcoyano', 'Real Santander'], ['Atlético de Bilbao', 'Atlético de Madrid'],
      ['CF Barcelona', 'Real Sociedad'], ['Deportivo de La Coruña', 'Real Valladolid Deportivo'],
      ['UD Lérida', 'Celta de Vigo'], ['Real Madrid', 'RCD Español'],
      ['Sevilla FC', 'Real Murcia'], ['Valencia CF', 'CD Málaga'],
    ]);
    expect(new Set(fixtures.flatMap(({ home, away }) => [home, away])).size).toBe(SPAIN_1950_LEAGUE.clubs);
  });
});
