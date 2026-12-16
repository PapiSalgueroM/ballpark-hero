import { MLB_GAME_RULES, MLB_SCORING } from '@/data/usSeasonLedgerMlb';
import type { Rng } from './core';

const INNINGS = MLB_GAME_RULES.innings;
/** After a run scores, the chance the inning brings another (this sim's own):
 *  it is what makes shutouts and ten run games both happen. */
const RUN_ON = 0.42;
/** A side's runs a game are held inside this before the innings are drawn. */
const MEAN_FLOOR = 1.8;
const MEAN_CEILING = 9;
/** The home side's edge in runs (this sim's own). */
const HOME_RUNS = 0.1;
/** The most runs the score law puts in one inning (this sim's own cap). */
const INNING_RUNS_MAX = 9;

export const MLB_MAX_FINAL_RUNS = INNINGS * INNING_RUNS_MAX + 2;

/** The share of its innings a side scores in when it averages `m` runs a game. */
export const scoringShare = (m: number): number => (Math.min(MEAN_CEILING, Math.max(MEAN_FLOOR, m)) / INNINGS) * (1 - RUN_ON);

/** Runs in one inning for a side that scores in a share `q` of its innings. */
function inningRuns(q: number, rng: Rng): number {
  if (rng() >= q) return 0;
  let runs = 1;
  while (runs < INNING_RUNS_MAX && rng() < RUN_ON) runs += 1;
  return runs;
}

/** The chance `inningRuns` gives an inning of exactly `k` runs, as a number
 *  (the same law, read off instead of drawn). `cap` is the most an inning holds. */
function inningChance(k: number, q: number, cap: number): number {
  if (k === 0) return 1 - q;
  return k < cap ? q * (1 - RUN_ON) * RUN_ON ** (k - 1) : q * RUN_ON ** (cap - 1);
}

/** A side's runs through its innings, drawn the way the score law draws them:
 *  every inning by `inningRuns`'s own chances, given that the innings add up to
 *  `total` and that inning `i` holds at least `mins[i]`. So the innings of a
 *  game look like the innings the score came from: a side scores in about the
 *  share of its innings the law gives it, and no inning passes the law's cap
 *  (nine) while the total fits under it. One keyed draw an inning. null: the
 *  minimums cannot hold the total. */
export function mlbSpreadRuns(total: number, mins: readonly number[], q: number, rng: Rng): number[] | null {
  const n = mins.length;
  if (!Number.isInteger(total) || total < 0 || n < 1) return null;
  /* a total that nine runs an inning could not hold (no score here is one) lifts the cap, so every score is laid out */
  const cap = Math.max(INNING_RUNS_MAX, Math.ceil(total / n));
  /* ways[i][t]: the law's chance that innings i to the last add up to t */
  const ways: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(total + 1).fill(0));
  ways[n][0] = 1;
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let t = 0; t <= total; t += 1) {
      let p = 0;
      for (let k = mins[i]; k <= Math.min(cap, t); k += 1) p += inningChance(k, q, cap) * ways[i + 1][t - k];
      ways[i][t] = p;
    }
  }
  if (!(ways[0][total] > 0)) return null;
  const out: number[] = [];
  let left = total;
  for (let i = 0; i < n; i += 1) {
    let at = rng() * ways[i][left];
    let pick = -1;
    for (let k = mins[i]; k <= Math.min(cap, left); k += 1) {
      const w = inningChance(k, q, cap) * ways[i + 1][left - k];
      if (!(w > 0)) continue;
      pick = k;
      at -= w;
      if (at < 0) break;
    }
    if (pick < 0) return null;
    out.push(pick);
    left -= pick;
  }
  return out;
}

/** [his side, the other side] for a side `edge` runs a game stronger. Never
 *  level: a game level after nine goes to extra innings and one side wins it.
 *  Pass null for the park when the simulation has no individual game venue. */
export function mlbScore(edge: number, home: boolean | null, rng: Rng, eraId: string | undefined): [number, number] {
  const mean = MLB_SCORING[eraId ?? 'now'] ?? MLB_SCORING.now;
  const park = home === null ? 0 : home ? HOME_RUNS : -HOME_RUNS;
  const side = (m: number): number => {
    const q = scoringShare(m);
    let runs = 0;
    for (let i = 0; i < INNINGS; i += 1) runs += inningRuns(q, rng);
    return runs;
  };
  let us = side(mean + edge / 2 + park);
  let them = side(mean - edge / 2 - park);
  if (us === them) {
    const more = 1 + (rng() < 0.3 ? 1 : 0);
    if (rng() < 0.5 + (home === null ? 0 : home ? 0.02 : -0.02)) us += more; else them += more;
  }
  return [us, them];
}
