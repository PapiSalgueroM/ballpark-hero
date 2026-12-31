import type { Plan, World } from './engine';
import type { EventResult, SportFormat } from './format';
import type { BoxScore, Side } from './teamMatch';

export type MatchAction = { season: number; round: number } & (
  { type: 'playHalf'; plan: Plan } |
  { type: 'finishMatch'; tactic: number; unit?: string }
);

export interface Restart {
  tactic: number;
  role: string;
  rating: number;
}

export interface Interval {
  rival: string;
  home: boolean;
  us: number;
  them: number;
  stats: EventResult['stats'];
  opposition: EventResult['stats'];
  // Cumulative scores after each pair of drives, possessions, visits or sets.
  scores: [number, number][];
}

export interface Halves {
  interval: Interval;
  opening: number;
  restart: Restart;
}

export type SecondHalf = { home: Side; away: Side };

// For unchanged tactics the two loops consume exactly the original draws.
// Only the remaining half changes pace, and extra time uses the closing plan.
export function regulation(home: Side, away: Side, count: number, tempoScale: number, restart: SecondHalf | undefined,
  play: (home: Side, away: Side) => void, score: () => [number, number], box: (count: number) => [BoxScore, BoxScore]) {
  if (!restart) {
    for (let i = 0; i < count; i++) play(home, away);
    return { count, home, away, interval: undefined };
  }
  const first = Math.floor(count / 2);
  const scores: Interval['scores'] = [];
  const mine = home.entrant.id === 0;
  for (let i = 0; i < first; i++) {
    play(home, away);
    const [h, a] = score();
    scores.push(mine ? [h, a] : [a, h]);
  }
  const [h, a] = box(first);
  const own = mine ? h : a, other = mine ? a : h;
  const interval: Interval = {
    rival: (mine ? away : home).entrant.team, home: mine, us: own.score, them: other.score,
    stats: own.stats, opposition: other.stats, scores,
  };
  const tempo = (x: Side, y: Side) => Math.round((x.plan.tempo + y.plan.tempo) * tempoScale);
  const change = (tempo(restart.home, restart.away) - tempo(home, away)) / 2;
  const total = Math.max(first + 1, count + Math.sign(change) * Math.round(Math.abs(change)));
  for (let i = first; i < total; i++) play(restart.home, restart.away);
  return { count: total, home: restart.home, away: restart.away, interval };
}

export function validHalves(event: World['events'][number], f: SportFormat, job: World['job']) {
  const report = event.halves;
  if (report === undefined) return true;
  if (!report || !['cfb', 'cbb', 'afl', 'nrl'].includes(f.id)) return false;
  const { interval: half, opening, restart } = report;
  const statsOK = (stats: Interval['stats']) => Array.isArray(stats) && stats.length > 0 && stats.length <= 8
    && stats.every(s => typeof s.label === 'string' && typeof s.value === 'string');
  const mark = /^[WLD] (\d+)-(\d+)$/.exec(event.marks[0]);
  if (!mark || !half || !restart || ![0, 1, 2].includes(opening) || ![0, 1, 2].includes(restart.tactic)
    || !Number.isInteger(restart.rating) || restart.rating < 40 || restart.rating > 99
    || !f.roles.includes(restart.role) || (job === 'athlete' && restart.role !== event.role)
    || typeof half.home !== 'boolean' || typeof half.rival !== 'string' || !half.rival
    || half.us > Number(mark[1]) || half.them > Number(mark[2])
    || !statsOK(half.stats) || !statsOK(half.opposition) || !Array.isArray(half.scores)
    || !half.scores.length || half.scores.length > 64) return false;
  const end = half.scores.at(-1)!;
  return half.scores.every((pair, i) => Array.isArray(pair) && pair.length === 2
    && pair.every((n, j) => Number.isInteger(n) && n >= (i ? half.scores[i - 1][j] : 0)))
    && end[0] === half.us && end[1] === half.them;
}
