import { italianPrimaOrder } from './clubManagerItalianMovement';
import { serieBMatchStream, type SerieBPeriod, type SerieBGame, type SerieBTie } from './clubManagerItalianPlayoffs';
import { prima2011 } from './clubManagerPrimaClubs';
import type { LeagueFinish } from './clubManagerLeagueFinish';

// Lega Pro Prima Divisione, 2011/12 only. The first 18 in prima2011 are
// group A. The 14 in B share it with this save's four first-summer exits.
// https://it.wikipedia.org/wiki/Lega_Pro_Prima_Divisione_2011-2012
export function primaGroups(field: readonly string[]) {
  if (!Array.isArray(field) || field.length !== 36 || new Set(field).size !== 36
    || !field.every(c => typeof c === 'string' && c.trim() && !c.includes('|'))
    || !prima2011.every(c => field.includes(c))) return null;
  const exits = field.filter(c => !prima2011.includes(c)).sort();
  // Use the score matrix order (SPAL before Sorrento) without changing
  // the external list used to seed rosters in previous saves.
  return [prima2011.slice(0, 18).sort(), [...prima2011.slice(18), ...exits]];
}

type Score = [number, number];
type Leg = (home: string, away: string) => Score;

// Keep a complete home and away ledger for the head-to-head calculation.
export function primaSeason(clubs: readonly string[], play: Leg): LeagueFinish {
  const table = clubs.map(club => ({ club, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }));
  const results: LeagueFinish['results'] = {};
  for (const home of table) for (const away of table) {
    if (home === away) continue;
    const score = play(home.club, away.club);
    results[home.club + '|' + away.club] = score;
    const [a, b] = score;
    for (const side of [home, away]) {
      const gf = side === home ? a : b, ga = side === home ? b : a;
      side.gf += gf;
      side.ga += ga;
      side.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
      side[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
    }
  }
  return { clubs, results, table };
}

// Home advantage belongs to the higher finisher on the deciding leg.
// The 2013/14 bracket replaced the league-position tiebreak with kicks.
export function primaTie(order: readonly string[], a: number, b: number, stage: SerieBTie['stage'],
  play: SerieBPeriod, expanded = false): SerieBTie {
  const high = order[Math.min(a, b)], low = order[Math.max(a, b)];
  const games: SerieBGame[] = [];
  let diff = 0;
  if (stage !== 'Quarterfinal') {
    const first = play(low, high, 'regulation');
    games.push({ home: low, away: high, goals: first });
    diff = first[1] - first[0];
  }
  const last: SerieBGame = { home: high, away: low, goals: play(high, low, 'regulation') };
  games.push(last);
  diff += last.goals[0] - last.goals[1];
  if (!diff && (expanded || stage === 'Final')) {
    last.extra = play(high, low, 'extra');
    diff = last.extra[0] - last.extra[1];
    if (!diff && expanded) {
      last.penalties = play(high, low, 'penalties');
      diff = last.penalties[0] - last.penalties[1];
    }
  }
  return { stage, games, winner: diff >= 0 ? high : low, decision: last.penalties ? 'penalties' : diff ? 'score' : 'seed' };
}

function validOrder(clubs: readonly string[], year: number) {
  return (year === 2011 ? clubs.length === 18 : (year === 2012 || year === 2013) && [16, 17].includes(clubs.length))
    && new Set(clubs).size === clubs.length && clubs.every(c => typeof c === 'string' && c.trim() && !c.includes('|'));
}

export function primaPlayoffs(order: readonly string[], play: SerieBPeriod, year = 2011) {
  if (!validOrder(order, year)) return null;
  const ties: SerieBTie[] = [];
  const round = (a: number, b: number, stage: SerieBTie['stage']) => {
    const tie = primaTie(order, a, b, stage, play, year === 2013);
    ties.push(tie);
    return order.indexOf(tie.winner);
  };
  // Fixed halves, even after an upset. Zero-based 1 v 8 means second v ninth.
  const sides = year === 2013
    ? [[1, 8], [4, 5], [3, 6], [2, 7]].map(([a, b]) => round(a, b, 'Quarterfinal'))
    : [1, 4, 2, 3];
  const left = round(sides[0], sides[1], 'Semifinal');
  const right = round(sides[2], sides[3], 'Semifinal');
  return { direct: order[0], playoff: order[round(left, right, 'Final')], ties };
}

// Bottom goes down directly. Fifth-last meets second-last, fourth-last
// meets third-last. A level aggregate keeps the higher finisher safe.
export function primaSurvival(order: readonly string[], play: SerieBPeriod, year: number) {
  if (year === 2013 || !validOrder(order, year)) return null;
  const n = order.length;
  const ties = [primaTie(order, n - 5, n - 2, 'Survival playoff', play),
    primaTie(order, n - 4, n - 3, 'Survival playoff', play)];
  const out = [order[n - 1], ...ties.map(({ games: [first], winner }) => first.home === winner ? first.away : first.home)];
  return { ties, out };
}

export type PrimaTable = {
  results: LeagueFinish['results'];
  table: NonNullable<ReturnType<typeof italianPrimaOrder>>;
};
export type PrimaReport = {
  year: number;
  groups: (PrimaTable & NonNullable<ReturnType<typeof primaPlayoffs>> & {
    survival?: NonNullable<ReturnType<typeof primaSurvival>>;
  })[];
  promoted: string[];
  entries?: string[];
  intake?: PrimaTable & { places: number };
  legaNext?: true;
};

export function runPrima(draw: string[][], seed: number, strengths: Record<string, number>,
  year: number, survival: boolean): PrimaReport | null {
  if (draw.length !== 2 || (year === 2011 ? [18, 18] : year === 2012 ? [17, 16] : [16, 17])
    .some((n, i) => draw[i]?.length !== n) || new Set(draw.flat()).size !== draw.flat().length) return null;
  const league = serieBMatchStream(year, seed, strengths, 'prima-league');
  const knockout = serieBMatchStream(year, seed, strengths, 'prima-playoff');
  const playout = serieBMatchStream(year, seed, strengths, 'prima-survival');
  const groups: PrimaReport['groups'] = [];
  for (const clubs of draw) {
    const finish = primaSeason(clubs, (home, away) => league(home, away, 'regulation'));
    const table = italianPrimaOrder(finish, seed, year);
    if (!table) return null;
    const order = table.map(r => r.club);
    const result = primaPlayoffs(order, knockout, year);
    const drop = survival ? primaSurvival(order, playout, year) : null;
    if (!result || survival && !drop) return null;
    groups.push({ table, results: finish.results, ...result, ...(drop && { survival: drop }) });
  }
  return { year, groups, promoted: groups.flatMap(g => [g.direct, g.playoff]) };
}

export function primaDivisione2011(field: readonly string[], seed: number, strengths: Record<string, number>) {
  const draw = primaGroups(field);
  return draw && runPrima(draw, seed, strengths, 2011, false);
}

// Compare adjacent places using all teams tied on points, even when
// the tie spans the playoff line. Scores come from the actual group.
export function primaTiebreak(group: PrimaTable, place: number) {
  const { table, results } = group;
  const a = table[place - 1], b = table[place];
  if (!a || !b || a.pts !== b.pts) return null;
  const level = table.filter(r => r.pts === a.pts);
  const metrics = (row: typeof a) => {
    let pts = 0, gd = 0;
    for (const opponent of level) {
      if (opponent.club === row.club) continue;
      const h = results[row.club + '|' + opponent.club];
      const v = results[opponent.club + '|' + row.club];
      for (const diff of [h[0] - h[1], v[1] - v[0]]) {
        pts += diff > 0 ? 3 : diff === 0 ? 1 : 0;
        gd += diff;
      }
    }
    return [pts, gd, row.gf - row.ga, row.gf];
  };
  const x = metrics(a), y = metrics(b);
  const index = x.findIndex((v, i) => v !== y[i]);
  const reason = ['head-to-head points', 'head-to-head goal difference', 'goal difference', 'goals scored'][index];
  return { higher: a.club, lower: b.club, count: level.length,
    reason: reason ?? 'drawing lots', values: index === -1 ? null : [x[index], y[index]] };
}
