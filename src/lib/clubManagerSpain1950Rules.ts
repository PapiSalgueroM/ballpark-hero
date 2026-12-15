import type { Position } from '@/types/game';

// 1950-51 table: https://www.rsssf.org/tabless/spanhist4959.html
// LaLiga's historical almanac, 1950/51 table:
// https://assets.laliga.com/assets/2019/12/17/originals/9a0f7782c1b200e81776eeb7be0ee540.pdf#page=69
const clubs = 16;
export const SPAIN_1950_LEAGUE = {
  clubs,
  rounds: 2 * (clubs - 1),
  winPoints: 2,
  drawPoints: 1,
  lossPoints: 0,
} as const;

export function spain1950Points(wins: number, draws: number): number {
  return SPAIN_1950_LEAGUE.winPoints * wins + SPAIN_1950_LEAGUE.drawPoints * draws;
}

// The 1948 change allowed one injury replacement, keeper for keeper.
// https://blog.bdfutbol.com/2020/06/13/historia-de-las-substituciones/
// https://www.futboldesdemallorca.com/blog/2020/05/12/historias-de-100-anos-104-hablando-de-sustituciones-y-convocados/
// https://www.lavanguardia.com/deportes/20200601/481527138282/revolucion-sustituciones-leyendas-futbol-relevos-tacticos.html
export function canSubstituteSpain1950({
  outgoing, incoming, injury, used,
}: {
  outgoing: Position;
  incoming: Position;
  injury: boolean;
  used: number;
}): boolean {
  return injury && outgoing === 'GK' && incoming === 'GK' && used === 0;
}

type Goals = Readonly<{ gf: number; ga: number }>;
type Row = Goals & Readonly<{ club: string; w: number; d: number }>;
type Meeting = Readonly<{ home: string; away: string; homeGoals: number; awayGoals: number }>;
type MiniTableRow = { gf: number; ga: number; points: number };
type TieResult =
  | { status: 'ranked'; clubs: string[] }
  | { status: 'playoff-required'; groups: string[][] }
  | { status: 'unresolved'; reason: 'invalid-table' | 'incomplete-meetings' | 'undefined-quotient' };

function groupByOrder(rows: readonly Row[], compare: (a: Row, b: Row) => number): Row[][] {
  const groups: Row[][] = [];
  for (const row of [...rows].sort(compare)) {
    const group = groups.at(-1);
    if (group && compare(group[0], row) === 0) group.push(row);
    else groups.push([row]);
  }
  return groups;
}

function orderByQuotient(groups: Row[][], goals: (row: Row) => Goals): Row[][] | null {
  const result: Row[][] = [];
  for (const group of groups) {
    if (group.length === 1) {
      result.push(group);
      continue;
    }
    // The period sources do not stipulate how to order a zero denominator.
    if (group.some(row => goals(row).ga === 0)) return null;
    result.push(...groupByOrder(group, (a, b) => {
      const first = goals(a);
      const second = goals(b);
      return second.gf * first.ga - first.gf * second.ga;
    }));
  }
  return result;
}

const isCount = (value: number) => Number.isSafeInteger(value) && value >= 0;

/**
 * Orders clubs level on final league points. The contemporary system first
 * used aggregate direct goals for two teams, or points and goal quotient
 * within the original mini-league for three or more. An overall goal quotient
 * follows, and a remaining tie requires a playoff.
 * https://www.cuadernosdefutbol.com/2016/04/sistemas-de-clasificacion-en-espana-a-lo-largo-del-tiempo/?format=pdf&print=pdf
 */
export function resolveSpain1950Tie(rows: readonly Row[], meetings: readonly Meeting[]): TieResult {
  const points = rows[0] && spain1950Points(rows[0].w, rows[0].d);
  const mini = new Map<string, MiniTableRow>(rows.map(row => [row.club, { gf: 0, ga: 0, points: 0 }]));
  if (rows.length < 2 || rows.length > clubs || rows.length !== mini.size || rows.some(row =>
    !row.club.trim() || ![row.w, row.d, row.gf, row.ga].every(isCount) || spain1950Points(row.w, row.d) !== points)) {
    return { status: 'unresolved', reason: 'invalid-table' };
  }

  const played = new Set<string>();
  for (const match of meetings) {
    const { home, away, homeGoals, awayGoals } = match;
    const first = mini.get(home);
    const second = mini.get(away);
    if (!first || !second) continue;
    const key = JSON.stringify([home, away]);
    if (home === away || played.has(key) || ![homeGoals, awayGoals].every(isCount)) {
      return { status: 'unresolved', reason: 'incomplete-meetings' };
    }
    played.add(key);
    first.gf += homeGoals;
    first.ga += awayGoals;
    second.gf += awayGoals;
    second.ga += homeGoals;
    first.points += spain1950Points(Number(homeGoals > awayGoals), Number(homeGoals === awayGoals));
    second.points += spain1950Points(Number(awayGoals > homeGoals), Number(homeGoals === awayGoals));
  }
  if (played.size !== rows.length * (rows.length - 1)) return { status: 'unresolved', reason: 'incomplete-meetings' };

  const direct = (row: Row) => mini.get(row.club)!;
  const byMeetings = rows.length === 2
    ? groupByOrder(rows, (a, b) => direct(b).gf - direct(a).gf)
    : orderByQuotient(groupByOrder(rows, (a, b) => direct(b).points - direct(a).points), direct);
  const ranked = byMeetings && orderByQuotient(byMeetings, row => row);
  if (!ranked) return { status: 'unresolved', reason: 'undefined-quotient' };
  if (ranked.some(group => group.length > 1)) {
    return { status: 'playoff-required', groups: ranked.map(group => group.map(row => row.club)) };
  }
  return { status: 'ranked', clubs: ranked.map(([row]) => row.club) };
}
