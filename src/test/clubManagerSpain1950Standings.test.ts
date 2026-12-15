import { describe, expect, it, vi } from 'vitest';
import * as rules from '@/lib/clubManagerSpain1950Rules';
import { SPAIN_1950_PLAYED_DATES, spain1950StandingsThrough, type Spain1950Standing } from '@/lib/clubManagerSpain1950Standings';

const fixtureCount = (standings: Spain1950Standing[]) => standings.reduce((sum, row) => sum + row.played, 0) / 2;
const club = (standings: Spain1950Standing[], name: string) => standings.find(row => row.club === name);

describe('1950-51 standings by played date', () => {
  it('offers only unique played dates and keeps interim points ties at the same rank', () => {
    expect(SPAIN_1950_PLAYED_DATES).toHaveLength(32);
    expect(SPAIN_1950_PLAYED_DATES).toEqual([...new Set(SPAIN_1950_PLAYED_DATES)].sort());
    expect(SPAIN_1950_PLAYED_DATES[0]).toBe('1950-09-10');
    expect(SPAIN_1950_PLAYED_DATES.at(-1)).toBe('1951-04-22');
    expect(SPAIN_1950_PLAYED_DATES).toEqual(expect.arrayContaining(['1951-01-30', '1951-04-21']));
    expect(SPAIN_1950_PLAYED_DATES).not.toContain('1951-01-29');

    const beforeOpening = spain1950StandingsThrough('1950-09-09');
    expect(beforeOpening).toHaveLength(16);
    expect(fixtureCount(beforeOpening)).toBe(0);
    expect(beforeOpening.every(row => row.rank === 1 && row.points === 0)).toBe(true);

    const opening = spain1950StandingsThrough('1950-09-10');
    expect(fixtureCount(opening)).toBe(8);
    expect(opening.map(row => row.rank)).toEqual([1, 1, 1, 1, 1, 1, 1, 8, 8, 10, 10, 10, 10, 10, 10, 10]);
    expect(opening.slice(0, 3).map(row => row.club)).toEqual(['Atlético de Bilbao', 'Celta de Vigo', 'CF Barcelona']);
    expect(club(opening, 'CD Alcoyano')).toMatchObject({ played: 1, w: 0, d: 1, l: 0, gf: 3, ga: 3, points: 1 });
  });

  it('applies the January postponed fixture only on January 30', () => {
    const sunday = spain1950StandingsThrough('1951-01-28');
    const monday = spain1950StandingsThrough('1951-01-29');
    const tuesday = spain1950StandingsThrough('1951-01-30');
    expect(fixtureCount(spain1950StandingsThrough('1951-01-27'))).toBe(152);
    expect(fixtureCount(sunday)).toBe(159);
    expect(monday).toEqual(sunday);
    expect(fixtureCount(tuesday)).toBe(160);
    expect(club(monday, 'Real Madrid')).toMatchObject({ played: 19, w: 9, gf: 58, ga: 54, points: 20 });
    expect(club(tuesday, 'Real Madrid')).toMatchObject({ played: 20, w: 10, gf: 65, ga: 54, points: 22 });
    expect(club(monday, 'UD Lérida')).toMatchObject({ played: 19, l: 15, gf: 29, ga: 91, points: 7 });
    expect(club(tuesday, 'UD Lérida')).toMatchObject({ played: 20, l: 16, gf: 29, ga: 98, points: 7 });
    expect(tuesday.every(row => row.played === 20)).toBe(true);
  });

  it('applies the April early fixture before the rest of the closing round', () => {
    const friday = spain1950StandingsThrough('1951-04-20');
    const saturday = spain1950StandingsThrough('1951-04-21');
    const sunday = spain1950StandingsThrough('1951-04-22');
    expect([friday, saturday, sunday].map(fixtureCount)).toEqual([232, 233, 240]);
    expect(saturday.filter(row => row.played === 30).map(row => row.club)).toEqual(['Real Valladolid Deportivo', 'CD Alcoyano']);
    expect(club(friday, 'Real Valladolid Deportivo')).toMatchObject({ played: 29, w: 13, gf: 47, ga: 50, points: 31 });
    expect(club(saturday, 'Real Valladolid Deportivo')).toMatchObject({ played: 30, w: 14, gf: 51, ga: 51, points: 33 });
    expect(club(friday, 'CD Alcoyano')).toMatchObject({ played: 29, l: 21, gf: 35, ga: 88, points: 14 });
    expect(club(saturday, 'CD Alcoyano')).toMatchObject({ played: 30, l: 22, gf: 36, ga: 92, points: 14 });
    expect(saturday.filter(row => row.points === 33).map(row => [row.club, row.rank])).toEqual([
      ['Atlético de Bilbao', 4], ['CF Barcelona', 4], ['Real Sociedad', 4], ['Real Valladolid Deportivo', 4],
    ]);
  });

  it('reproduces every official final table row including the three equal-points groups', () => {
    // RSSSF final table and LaLiga's almanac, Clasificación 1950/51.
    // https://www.rsssf.org/tabless/spanhist4959.html#5051
    // https://assets.laliga.com/assets/2019/12/17/originals/9a0f7782c1b200e81776eeb7be0ee540.pdf#page=69
    const official = [
      ['Atlético de Madrid', 17, 6, 7, 87, 50, 40],
      ['Sevilla FC', 17, 4, 9, 79, 46, 38],
      ['Valencia CF', 17, 3, 10, 64, 48, 37],
      ['CF Barcelona', 16, 3, 11, 83, 61, 35],
      ['Real Sociedad', 15, 5, 10, 77, 56, 35],
      ['Real Valladolid Deportivo', 14, 5, 11, 51, 51, 33],
      ['Atlético de Bilbao', 15, 3, 12, 88, 56, 33],
      ['Celta de Vigo', 15, 3, 12, 62, 56, 33],
      ['Real Madrid', 13, 5, 12, 80, 71, 31],
      ['Real Santander', 12, 6, 12, 49, 60, 30],
      ['RCD Español', 13, 4, 13, 82, 72, 30],
      ['Deportivo de La Coruña', 13, 4, 13, 64, 47, 30],
      ['CD Málaga', 12, 5, 13, 55, 52, 29],
      ['Real Murcia', 8, 3, 19, 40, 86, 19],
      ['CD Alcoyano', 6, 2, 22, 36, 92, 14],
      ['UD Lérida', 6, 1, 23, 41, 134, 13],
    ];
    const final = spain1950StandingsThrough('1951-04-22');
    expect(final.map(({ club, played, w, d, l, gf, ga, points, rank }) => [rank, played, club, w, d, l, gf, ga, points]))
      .toEqual(official.map((row, index) => [index + 1, 30, ...row]));
    expect(final.reduce((sum, row) => sum + row.gf, 0)).toBe(1038);
    expect(final.reduce((sum, row) => sum + row.ga, 0)).toBe(1038);
    expect(final.reduce((sum, row) => sum + row.points, 0)).toBe(480);
  });

  it('uses the tie rule only at completion and preserves unresolved or playoff ranks', () => {
    const resolve = rules.resolveSpain1950Tie;
    const spy = vi.spyOn(rules, 'resolveSpain1950Tie').mockImplementation((rows, meetings) => {
      const clubs = rows.map(row => row.club);
      if (clubs.includes('CF Barcelona')) return { status: 'unresolved', reason: 'undefined-quotient' };
      if (clubs.includes('Real Santander')) {
        return { status: 'playoff-required', groups: [['Real Santander', 'Deportivo de La Coruña'], ['RCD Español']] };
      }
      return resolve(rows, meetings);
    });
    try {
      spain1950StandingsThrough('1951-04-21');
      expect(spy).not.toHaveBeenCalled();
      const after = spain1950StandingsThrough('1951-04-22');
      expect(spy).toHaveBeenCalledTimes(3);
      expect(spy.mock.calls.every(([, matches]) => matches.length === 240)).toBe(true);
      expect(after.filter(row => row.points === 35).map(row => [row.club, row.rank])).toEqual([
        ['CF Barcelona', 4], ['Real Sociedad', 4],
      ]);
      expect(after.filter(row => row.points === 30).map(row => [row.club, row.rank])).toEqual([
        ['Deportivo de La Coruña', 10], ['Real Santander', 10], ['RCD Español', 12],
      ]);
    } finally {
      spy.mockRestore();
    }
  });
});
