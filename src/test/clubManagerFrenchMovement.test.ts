import { describe, expect, it } from 'vitest';
import { frenchOrder } from '@/data/ligue1Seasons';
import { clubKeyOf } from '@/data/clubRivalries';
import { frenchDivision, frenchDrop, frenchExchange, frenchMembership, frenchOpening } from '@/lib/clubManagerFrenchMovement';
import { frenchDivisionSquad } from '@/lib/clubManagerEras';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';
import scores from './fixtures/frenchTransition.json';

type Source = [string, number[], ([number, number] | null)[]];
function field(group: '2022-1' | '2022-2'): LeagueFinish {
  const rows = scores[group] as Source[];
  const results: LeagueFinish['results'] = {};
  const table = rows.map(([club, [, w, d, l, gf, ga, pts, adjustment], games]) => {
    for (const [i, score] of games.entries()) if (score) results[club + '|' + rows[i][0]] = [...score];
    // Exercise the equivalent three-point penalty in the simulation. The
    // historical points deduction itself isn't imposed on a new career.
    expect(adjustment).toBe(club === 'Saint-Étienne' ? -3 : 0);
    return { club, w, d, l, gf, ga, pts, ...(adjustment ? {
      financialRuling: { season: 3, deduction: -adjustment, response: 'settle' },
    } : {}) };
  }).reverse();
  return { season: 3, clubs: table.map(r => r.club).sort(), results, table };
}

describe('French league contraction in a saved world', () => {
  it.each([2005, 2010, 2015, 2020])('preserves the %i top flight and fills the lower field without borrowing a finish', year => {
    const top = [...frenchOrder[year]];
    const opening = frenchOpening(top)!;
    const all = [...opening.top, ...opening.second];
    expect(opening.top).toEqual(top);
    expect(new Set(all.map(clubKeyOf)).size).toBe(40);
    expect(frenchOpening([...top].reverse())!.second).toEqual(opening.second);
    expect(opening.second).toEqual([...opening.second].sort());
    const a = 'ligue1' + year, b = 'ligue2' + year;
    const save = { [a]: top, [b]: opening.second };
    expect(frenchMembership(save, year, 2022, top)).toEqual(save);
    expect(frenchMembership(save, year, 2023, top)).toBeNull();
    expect(frenchMembership({ ...save, [b]: [top[0], ...opening.second.slice(1)] }, year, 2022, top)).toBeNull();
    expect(frenchMembership({ ...save, [a]: top.slice(0, 18) }, year, 2023, top)).toBeNull();
    const options = { historicalFrenchPyramid: 1 as const, startYear: year, season: 2023 - year };
    expect(frenchDrop(options, a)).toBe(4);
    expect(frenchDrop(options, b)).toBe(4);
    expect(frenchDivision({ ...options, season: options.season - 1 }, b)).toBeUndefined();
    expect(frenchDivision({ ...options, historicalFrenchPyramid: undefined }, a)).toBeUndefined();
    expect(frenchDrop({ ...options, season: options.season + 1 }, a)).toBe(2);
  });

  it('replays 760 results, keeps sporting exits separate from administrative decisions and admits both entrants', () => {
    const a = field('2022-1'), b = field('2022-2');
    expect(frenchOpening(a.clubs)?.second).toEqual(b.clubs);
    const moves = frenchExchange(2022, a, b)!;
    expect(moves.down).toEqual(['Auxerre', 'AC Ajaccio', 'Troyes', 'Angers']);
    expect(moves.up).toEqual(['Le Havre', 'Metz']);
    expect(moves.top).toEqual([...frenchOrder[2023]].sort());
    expect(moves.out).toEqual(['Annecy', 'Dijon', 'Nîmes', 'Niort']);
    const sporting = scores['2023-2'].map(([c]) => c === 'Annecy' ? 'Sochaux' : c).sort();
    expect(moves.second).toEqual(sporting);
    const save = { ligue12020: moves.top, ligue22020: moves.second };
    expect(frenchMembership(save, 2020, 2023, [...a.clubs])).toEqual(save);
    expect(frenchMembership({ ...save, ligue22020: moves.second.map(c => c === 'Auxerre' ? 'Annecy' : c) },
      2020, 2023, [...a.clubs])).toBeNull();
  });

  it('rejects missing visits, extra games, tampered goals and penalties from another season', () => {
    const a = field('2022-1'), b = field('2022-2');
    const results = { ...a.results };
    delete results['PSG|Lens'];
    expect(frenchExchange(2022, { ...a, results }, b)).toBeNull();
    expect(frenchExchange(2022, { ...a, results: { ...results, 'PSG|PSG': [1, 0] } }, b)).toBeNull();
    expect(frenchExchange(2022, a, { ...b, results: { ...b.results, 'Bastia|PSG': [1, 0] } })).toBeNull();
    expect(frenchExchange(2022, a, { ...b, season: 4 })).toBeNull();
    a.results['PSG|Lens'][0]++;
    expect(frenchExchange(2022, a, b)).toBeNull();
  });

  it('moves the clubs that earned the results in this save', () => {
    const rename = (data: LeagueFinish, one: string, two: string) => {
      const swap = (name: string) => name === one ? two : name === two ? one : name;
      const results = Object.fromEntries(Object.entries(data.results).map(([pair, goals]) => [pair.split('|').map(swap).join('|'), goals]));
      return { ...data, results, table: data.table.map(r => ({ ...r, club: swap(r.club) })) };
    };
    const moves = frenchExchange(2022, rename(field('2022-1'), 'Nantes', 'Auxerre'), rename(field('2022-2'), 'Metz', 'Bordeaux'))!;
    expect(moves.down).toEqual(['Nantes', 'AC Ajaccio', 'Troyes', 'Angers']);
    expect(moves.up).toEqual(['Le Havre', 'Bordeaux']);
    expect(moves.second).toContain('Metz');
    expect(moves.top).toContain('Auxerre');
  });

  it('gives simulated players stable identities, including across a summer', () => {
    const clubs = frenchOpening(frenchOrder[2015])!.second;
    const year = (seed: number, age: number) => frenchDivisionSquad('era2015', seed, clubs, 'Le Havre', age);
    const current = year(12, 7);
    expect(new Set(current.map(p => p.worldRosterKey)).size).toBe(24);
    expect(current.every(p => p.g && p.r >= 40 && p.v > 0)).toBe(true);
    expect(year(25, 7)).not.toEqual(current);
    const next = year(12, 8);
    const held = next.filter(p => current.some(q => q.worldRosterKey === p.worldRosterKey && q.a + 1 === p.a));
    expect(held.length).toBeGreaterThan(10);
    expect(year(12, 7)).toEqual(current);
  });
});
