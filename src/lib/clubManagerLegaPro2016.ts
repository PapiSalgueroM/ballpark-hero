import type { TableRow } from './clubManager';
import type { SerieBGame, SerieBPeriod, SerieBTie } from './clubManagerItalianPlayoffs';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// FIGC Comunicato Ufficiale 151/A, 26 April 2017, Annex A, pp. 2-5.
type Table = readonly Pick<TableRow, 'club' | 'pts' | 'w' | 'gf' | 'ga'>[];
type Ages = Readonly<Record<string, number>>;
type Stage = SerieBTie['stage'] | 'Second round';
type Score = [number, number];
export type Lega2016Period = (home: string, away: string, period: Parameters<SerieBPeriod>[2], neutral?: boolean) => Score;
export type Lega2016Edge = {
  clubs: [string, string];
  reason: 'rank' | 'points' | 'wins' | 'goals scored' | 'younger mean age' | 'drawing lots';
  values: [number, number] | null;
};
export type Lega2016Tie = Omit<SerieBTie, 'stage'> & { stage: Stage; neutral?: true; edge?: Lega2016Edge };
export type Lega2016Promotion = {
  seeds: string[];
  byes: string[];
  firstFields: string[][];
  cupBerth: string;
  cupSource: 'winner' | 'runnerUp' | 'best third';
  cupEdge?: Lega2016Edge;
  finalEight: string[];
  ties: Lega2016Tie[];
  winner: string;
};
export type Lega2016Survival = { out: string[]; ties: SerieBTie[]; direct: string[]; gaps: number[] };

function validGroup(table: Table) {
  if (!Array.isArray(table) || table.length !== 20) return false;
  const names = new Set<string>();
  for (const [i, row] of table.entries()) {
    const club = row?.club;
    if (typeof club !== 'string' || !club || club.trim() !== club || club.includes('|') || names.has(club)
      || !Number.isSafeInteger(row.pts) || i > 0 && row.pts > table[i - 1].pts
      || ![row.w, row.gf, row.ga].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
    names.add(club);
  }
  return true;
}

type Placed = Table[number] & { rank: number };

// A cross-group comparison uses the actual league position, even if the
// cup berth shifted the slots. The first criterion to separate the top two
// is also the explanation shown in the review.
function compare(field: Placed[], ages: Ages, seed: number): Lega2016Edge | null {
  const criteria: [Lega2016Edge['reason'], (row: Placed) => number, number][] = [
    ['rank', r => r.rank, 1], ['points', r => r.pts, -1], ['wins', r => r.w, -1],
    ['goals scored', r => r.gf, -1], ['younger mean age', r => ages?.[r.club], 1],
  ];
  let leaders = field;
  for (const [reason, metric, direction] of criteria) {
    if (reason === 'younger mean age' && leaders.some(r => !Number.isFinite(metric(r)) || metric(r) <= 0)) return null;
    const ranked = leaders.slice().sort((a, b) => direction * (metric(a) - metric(b)));
    const [a, b] = ranked;
    if (metric(a) !== metric(b)) return { clubs: [a.club, b.club], reason, values: [metric(a), metric(b)] };
    leaders = ranked.filter(row => metric(row) === metric(a));
  }
  // The circular ends at mean age. Draw lots only for a complete tie.
  const names = leaders.map(r => r.club).sort();
  const [a, b] = shuffled(names, keyedRng(JSON.stringify(['lega-2016-lots', seed, names])));
  return { clubs: [a, b], reason: 'drawing lots', values: null };
}

function validScore(score: Score) {
  return Array.isArray(score) && score.length === 2
    && Number.isSafeInteger(score[0]) && score[0] >= 0 && Number.isSafeInteger(score[1]) && score[1] >= 0;
}

// Home and away are given in the order of the deciding game. With two
// legs a lead on match points also leads on goals. Split wins and two
// draws are level on points, so aggregate difference alone suffices.
function tie<S extends Stage>(stage: S, home: string, away: string, play: Lega2016Period): (Lega2016Tie & { stage: S }) | null {
  const neutral = stage === 'Semifinal' || stage === 'Final';
  const games: SerieBGame[] = [];
  let diff = 0;
  if (!neutral && stage !== 'First round') {
    const goals = play(away, home, 'regulation', false);
    if (!validScore(goals)) return null;
    games.push({ home: away, away: home, goals });
    diff = goals[1] - goals[0];
  }
  const last: SerieBGame = { home, away, goals: play(home, away, 'regulation', neutral) };
  if (!validScore(last.goals)) return null;
  games.push(last);
  diff += last.goals[0] - last.goals[1];
  if (!diff && (neutral || stage === 'Quarterfinal')) {
    last.extra = play(home, away, 'extra', neutral);
    if (!validScore(last.extra)) return null;
    diff = last.extra[0] - last.extra[1];
    if (!diff) {
      last.penalties = play(home, away, 'penalties', neutral);
      if (!validScore(last.penalties)) return null;
      diff = last.penalties[0] - last.penalties[1];
      if (!diff) return null;
    }
  }
  return { stage, games, ...(neutral && { neutral: true as const }), winner: diff >= 0 ? home : away,
    decision: last.penalties ? 'penalties' : diff ? 'score' : 'seed' };
}

export function legaPromotion2016(tables: readonly Table[], seed: number, play: Lega2016Period,
  cup: { winner: string; runnerUp: string }, ages: Ages, draw?: readonly string[]): Lega2016Promotion | null {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Array.isArray(tables) || tables.length !== 3
    || !Array.from(tables).every(validGroup) || !cup || cup.winner === cup.runnerUp) return null;
  const placed = new Map<string, Placed>();
  for (const table of tables) table.forEach((row, i) => placed.set(row.club, { ...row, rank: i + 1 }));
  if (placed.size !== 60 || !placed.has(cup.winner) || !placed.has(cup.runnerUp)) return null;
  if (draw !== undefined && (!Array.isArray(draw) || draw.length !== 8 || new Set(draw).size !== 8)) return null;

  // Second place already has a bye. In this unspecified overlap use the
  // same fallback as a group champion instead of admitting a club twice.
  const eligible = (club: string) => {
    const { rank } = placed.get(club)!;
    return rank >= 3 && rank <= 15;
  };
  const cupSource = eligible(cup.winner) ? 'winner' : eligible(cup.runnerUp) ? 'runnerUp' : 'best third';
  const cupEdge = cupSource === 'best third' ? compare(tables.map(t => placed.get(t[2].club)!), ages, seed) : null;
  if (cupSource === 'best third' && !cupEdge) return null;
  const cupBerth = cupSource === 'best third' ? cupEdge!.clubs[0] : cup[cupSource];
  const byes = [...tables.map(t => t[1].club), cupBerth];
  const firstFields = tables.map(t => t.slice(2, 11).map(r => r.club).filter(c => c !== cupBerth).slice(0, 8));
  const seeds = [...byes, ...firstFields.flat()];
  const ties: Lega2016Tie[] = [];
  for (const group of firstFields) {
    for (let i = 0; i < 4; i++) {
      const result = tie('First round', group[i], group[7 - i], play);
      if (!result) return null;
      ties.push(result);
    }
  }

  // Annex A p. 3. A, B and C each supply four winners in chart order.
  const [a, b, c] = [0, 4, 8].map(i => ties.slice(i, i + 4).map(t => t.winner));
  const chart = [[byes[0], c[2]], [byes[1], a[3]], [byes[2], b[3]], [cupBerth, c[3]],
    [a[0], c[1]], [b[0], a[2]], [c[0], b[2]], [a[1], b[1]]];
  const winners: string[] = [];
  for (const pair of chart) {
    const edge = compare(pair.map(club => placed.get(club)!), ages, seed);
    if (!edge) return null;
    const result = tie('Second round', edge.clubs[0], edge.clubs[1], play);
    if (!result) return null;
    ties.push({ ...result, edge });
    winners.push(result.winner);
  }

  // One draw sets the entire bracket. Archive replays can supply the
  // official draw in first-leg order, but cannot substitute any teams.
  if (draw && !winners.every(c => draw.includes(c))) return null;
  const finalEight = draw ? [...draw] : shuffled(winners, keyedRng(JSON.stringify(['lega-2016-bracket', seed, winners])));
  let round = finalEight;
  for (const stage of ['Quarterfinal', 'Semifinal', 'Final'] as const) {
    const next: string[] = [];
    for (let i = 0; i < round.length; i += 2) {
      const [home, away] = stage === 'Quarterfinal' ? [round[i + 1], round[i]] : [round[i], round[i + 1]];
      const result = tie(stage, home, away, play);
      if (!result) return null;
      ties.push(result);
      next.push(result.winner);
    }
    round = next;
  }
  return { seeds, byes, firstFields, cupBerth, cupSource, ...(cupEdge && { cupEdge }), finalEight, ties, winner: round[0] };
}

export function legaSurvival2016(table: Table, play: SerieBPeriod): Lega2016Survival | null {
  if (!validGroup(table)) return null;
  const direct = new Set([table[19].club]);
  const out = new Set(direct);
  const ties: SerieBTie[] = [];
  const gaps: number[] = [];
  for (const [i, j] of [[15, 18], [16, 17]]) {
    const high = table[i], low = table[j];
    const gap = high.pts - low.pts;
    gaps.push(gap);
    if (gap > 8) {
      direct.add(low.club);
      out.add(low.club);
    } else {
      const result = tie('Survival playoff', high.club, low.club, play);
      if (!result) return null;
      ties.push(result);
      out.add(result.winner === high.club ? low.club : high.club);
    }
  }
  const order = table.map(r => r.club);
  return { out: order.filter(c => out.has(c)), ties, direct: order.filter(c => direct.has(c)), gaps };
}
