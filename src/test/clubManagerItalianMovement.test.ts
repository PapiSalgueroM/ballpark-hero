import { expect, it } from 'vitest';
import { italianFields2011, italianMovement2010, italianPlayoffs2010, italianWinner2010 } from '@/lib/clubManagerItalianMovement';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';

// Higher-ranked clubs normally win both legs of this generated league.
// Vary just enough results to put both playoffs on either side of the cut.
function division(top: boolean, direct = false, playout = false): LeagueFinish {
  const clubs = Array.from({ length: top ? 20 : 22 }, (_, i) => (top ? 'A' : 'B') + (i + 1));
  const table = clubs.map(club => ({ club, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  const results: LeagueFinish['results'] = {};
  for (const [i, h] of table.entries()) {
    for (const [j, a] of table.entries()) {
      if (i === j) continue;
      const draw = direct && i === 3 && (j === 4 || j === 5);
      const upset = playout && i === 17 && j === 19;
      const win = i < j && !upset;
      const hg = Number(!draw && win), ag = Number(!draw && !win);
      results[h.club + '|' + a.club] = [hg, ag];
      h.gf += hg;
      h.ga += ag;
      a.gf += ag;
      a.ga += hg;
      if (draw) {
        h.d++;
        a.d++;
      } else {
        (win ? h : a).w++;
        (win ? a : h).l++;
      }
    }
  }
  for (const t of table) t.pts = t.w * 3 + t.d;
  return { clubs, table: table.reverse(), results, season: 1 };
}
const legs = (high: string, low: string) => [
  { home: low, away: high, hg: 0, ag: 0 },
  { home: high, away: low, hg: 2, ag: 2 },
];
const ties = { thirdSixth: legs('B3', 'B6'), fourthFifth: legs('B4', 'B5'), final: legs('B3', 'B4') };

it('checks both playoff boundaries and rejects inconsistent gaps', () => {
  expect(italianPlayoffs2010(9, 3)).toEqual({ promotion: true, survival: true });
  expect(italianPlayoffs2010(10, 4)).toEqual({ promotion: false, survival: false });
  for (const bad of [-1, 3.25, NaN]) expect(italianPlayoffs2010(bad, 3)).toBeNull();
});

it('takes direct promotion only when the gap reaches ten and refuses extra ties', () => {
  const a = division(true), b = division(false, true);
  const moves = italianMovement2010(a, b, {});
  expect(moves?.up).toEqual(['B1', 'B2', 'B3']);
  expect(moves?.down).toEqual(['A18', 'A19', 'A20']);
  expect(moves?.out).toEqual(['B19', 'B20', 'B21', 'B22']);
  expect(italianMovement2010(a, b, ties)).toBeNull();
  expect(italianFields2011(moves, ['C1', 'C2', 'C3', 'C4'])?.second).toHaveLength(22);
  expect(italianFields2011(moves, ['A18', 'C2', 'C3', 'C4'])).toBeNull();
});

it('settles each of four ties by aggregate then league rank, with no away goals', () => {
  const a = division(true), b = division(false, false, true);
  const all = { ...ties, survival: legs('B18', 'B19') };
  const before = JSON.stringify([a, b, all]);
  const result = italianMovement2010(a, b, all);
  expect(result?.up).toEqual(['B1', 'B2', 'B3']);
  expect(result?.out[0]).toBe('B19');
  expect(JSON.stringify([a, b, all])).toBe(before);
  expect(italianMovement2010(a, b, ties)).toBeNull();
  const changed = structuredClone(all);
  changed.survival[0].hg++;
  changed.final[1].ag++;
  const upset = italianMovement2010(a, b, changed);
  expect(upset?.out[0]).toBe('B18');
  expect(upset?.up[2]).toBe('B4');
  changed.thirdSixth[0].hg++;
  expect(italianMovement2010(a, b, changed)).toBeNull();
  changed.final = legs('B4', 'B6');
  expect(italianMovement2010(a, b, changed)?.up[2]).toBe('B4');
});

it('refuses missing fixtures, changed points, mismatched seasons and invalid second legs', () => {
  const a = division(true), b = division(false);
  expect(italianMovement2010(a, b, ties)).toBeTruthy();
  expect(italianMovement2010(a, { ...b, season: 2 }, ties)).toBeNull();
  const bad = structuredClone(a);
  bad.table[0].pts++;
  expect(italianMovement2010(bad, b, ties)).toBeNull();
  delete a.results['A2|A1'];
  expect(italianMovement2010(a, b, ties)).toBeNull();
  for (const invalid of [-1, 3.5, NaN, Infinity]) {
    const pair = legs('B3', 'B6');
    pair[1].hg = invalid;
    expect(italianWinner2010('B3', 'B6', pair)).toBeNull();
  }
});
