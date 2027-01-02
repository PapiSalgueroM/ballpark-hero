import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';
import { sortedTable, type TableRow } from './clubManager';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';

// Italian second division, 2010-11 only. Do not carry the old six-team
// promotion boundary into seasons that use the later format.
// https://www.rsssf.org/tablesi/ital2011.html#serieb
export interface ItalianLeg {
  home: string;
  away: string;
  hg: number;
  ag: number;
}

export function italianPlayoffs2010(thirdGap: number, survivalGap: number) {
  if (![thirdGap, survivalGap].every(g => Number.isSafeInteger(g) && g >= 0)) return null;
  return { promotion: thirdGap < 10, survival: survivalGap < 4 };
}

// Higher seed hosts the return. A level aggregate goes to the club
// with the better league finish, including in the relegation playoff.
export function italianWinner2010(higher: string, lower: string, legs: readonly ItalianLeg[]) {
  if (!higher || !lower || higher === lower || !Array.isArray(legs) || legs.length !== 2
    || legs[0]?.home !== lower || legs[0]?.away !== higher || legs[1]?.home !== higher || legs[1]?.away !== lower
    || !legs.every(g => [g.hg, g.ag].every(n => Number.isSafeInteger(n) && n >= 0))) return null;
  const high = legs[0].ag + legs[1].hg, low = legs[0].hg + legs[1].ag;
  if (!Number.isSafeInteger(high) || !Number.isSafeInteger(low)) return null;
  return high >= low ? higher : lower;
}

function order(field: LeagueFinish, size: number, cutoffs: number[], archived = false, seed?: number) {
  if (!field || !Array.isArray(field.table)) return null;
  // Restore the historical sanctions only for the ledger check. A new
  // simulation does not inherit off-field decisions from a recorded table.
  const penalised = size === 20 ? 'Bologna' : 'Ascoli';
  if (archived && (!field.table.some(r => r?.club === penalised) || field.table.some(r => r?.financialRuling))) return null;
  const check = archived ? { ...field, table: field.table.map(r => r?.club === penalised
    ? { ...r, pts: r.pts + (size === 20 ? 3 : 6) } : r) } : field;
  if (!completeLeagueFinish(check, size)) return null;
  return orderItalianRows(field, cutoffs, archived ? undefined : seed);
}

// Call only after checking the ledger. Published tables may include
// deductions, so resolve tied places using the points supplied by the caller.
export function orderItalianRows(field: Pick<LeagueFinish, 'table' | 'results'>, cutoffs: number[],
  seed?: number, extra?: (a: TableRow, b: TableRow) => number) {
  const size = field.table.length;
  const rows = sortedTable(field.table.map(({ club, w, d, l, gf, ga, pts }) =>
    ({ club, w, d, l, gf, ga, pts })), { rule: 'h2h', pairs: field.results });
  // Apply season-specific tests only after head-to-head points and GD,
  // overall GD and goals. Never settle a berth alphabetically.
  // An archive cannot invent a draw and old callers have no draw seed.
  const canDraw = seed !== undefined && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
  const mini = (club: string, points: number) => {
    let pts = 0, gd = 0;
    for (const other of rows) {
      if (other.pts !== points || other.club === club) continue;
      const [h, v] = field.results[club + '|' + other.club];
      const [x, y] = field.results[other.club + '|' + club];
      for (const diff of [h - v, y - x]) {
        pts += diff > 0 ? 3 : diff === 0 ? 1 : 0;
        gd += diff;
      }
    }
    return [pts, gd];
  };
  for (let i = 0; i < size;) {
    const a = rows[i];
    let end = i + 1;
    while (end < size) {
      const b = rows[end];
      if (a.pts !== b.pts || a.gf !== b.gf || a.ga !== b.ga) break;
      const [p, d] = mini(a.club, a.pts);
      const [q, e] = mini(b.club, b.pts);
      if (p !== q || d !== e) break;
      end++;
    }
    if (end > i + 1) {
      if (canDraw) {
        const tied = rows.slice(i, end).sort((x, y) => x.club < y.club ? -1 : 1);
        const key = JSON.stringify(['italian-lots-2010', seed, size, tied.map(r => r.club)]);
        const drawn = shuffled(tied, keyedRng(key));
        // Stable sorting preserves the draw only for clubs that are still tied.
        rows.splice(i, end - i, ...(extra ? drawn.sort(extra) : drawn));
      } else if (cutoffs.some(c => i < c && c < end)) return null;
    }
    i = end;
  }
  return rows;
}

// Both 2011/12 Prima Divisione groups used the same head-to-head
// criteria as Serie B. A draw breaks a complete tie in a simulated table.
export function italianPrimaOrder(field: LeagueFinish, seed: number, year = 2011) {
  const size = field.clubs.length;
  if (year === 2011 ? size !== 18 : ![2012, 2013].includes(year) || ![16, 17].includes(size)) return null;
  return sortItalianGroup(field, size, seed);
}

export function sortItalianGroup(field: LeagueFinish, size: number, seed: number) {
  if (![7, 12, 16, 17, 18, 20, 24, 25, 31, 33, 36].includes(size)) return null;
  return order(field, size, Array.from({ length: size - 1 }, (_, i) => i + 1), false, seed);
}

export function italianTopOrder(field: LeagueFinish, seed: number) {
  return order(field, 20, [17], false, seed);
}

// Keep the opening archive restricted to 22 clubs. Subsequent seasons
// use the actual field, also when a club sits out the final round.
export function italianSerieBOrder(field: LeagueFinish, seed: number) {
  const size = field.clubs.length;
  if (size === 22) return italianSecondOrder2010(field, seed);
  if (size !== 19 && size !== 20) return null;
  return order(field, size, [2, 3, 4, 5, 6, 7, 8], false, seed);
}

export function italianSecondOrder2010(field: LeagueFinish, seed: number) {
  return order(field, 22, [2, 3, 4, 5, 6, 17, 18, 19], false, seed);
}

export interface ItalianTies2010 {
  thirdSixth?: ItalianLeg[];
  fourthFifth?: ItalianLeg[];
  final?: ItalianLeg[];
  survival?: ItalianLeg[];
}

// Do not change either field until both ledgers and all necessary ties
// agree. Four clubs leave B for the third tier, whose entrants are separate.
export function italianMovement2010(a: LeagueFinish, b: LeagueFinish, ties: ItalianTies2010, mode: 'career' | 'archive' = 'career', seed?: number) {
  if (!a || !b || a.season !== b.season || !ties || typeof ties !== 'object' || Array.isArray(ties)) return null;
  const top = order(a, 20, [17], mode === 'archive', seed);
  const second = order(b, 22, [2, 3, 4, 5, 6, 17, 18, 19], mode === 'archive', seed);
  if (!top || !second || new Set([...a.clubs, ...b.clubs]).size !== 42) return null;
  const playoffs = italianPlayoffs2010(second[2].pts - second[3].pts, second[17].pts - second[18].pts);
  if (!playoffs) return null;
  const names = second.map(row => row.club);
  const up = names.slice(0, 2);
  if (playoffs.promotion) {
    const first = italianWinner2010(names[2], names[5], ties.thirdSixth ?? []);
    const other = italianWinner2010(names[3], names[4], ties.fourthFifth ?? []);
    if (!first || !other) return null;
    const [high, low] = names.indexOf(first) < names.indexOf(other) ? [first, other] : [other, first];
    const winner = italianWinner2010(high, low, ties.final ?? []);
    if (!winner) return null;
    up.push(winner);
  } else {
    if (ties.thirdSixth || ties.fourthFifth || ties.final) return null;
    up.push(names[2]);
  }
  const out = names.slice(19);
  if (playoffs.survival) {
    const winner = italianWinner2010(names[17], names[18], ties.survival ?? []);
    if (!winner) return null;
    out.unshift(winner === names[17] ? names[18] : names[17]);
  } else {
    if (ties.survival) return null;
    out.unshift(names[18]);
  }
  const down = top.slice(17).map(r => r.club);
  return { up, down, out, top: [...a.clubs.filter(c => !down.includes(c)), ...up],
    retainedSecond: [...b.clubs.filter(c => !up.includes(c) && !out.includes(c)), ...down] };
}

export function italianFields2011(moves: ReturnType<typeof italianMovement2010>, entrants: readonly string[]) {
  if (!moves || !Array.isArray(entrants) || entrants.length !== 4) return null;
  const second = [...moves.retainedSecond, ...entrants];
  const names = [...moves.top, ...second, ...moves.out];
  if (moves.top.length !== 20 || second.length !== 22 || moves.out.length !== 4
    || names.some(n => typeof n !== 'string' || !n || n.trim() !== n || n.includes('|'))
    || new Set(names.map(n => n.normalize('NFC').toLowerCase())).size !== 46) return null;
  return { top: [...moves.top], second };
}
