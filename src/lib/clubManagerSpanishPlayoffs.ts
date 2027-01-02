import { uclTieOutcome } from './uclTieRule';
import type { SettleableTie } from './worldCompetition';

// Calendar rounds 0–5 belong to other promotion formats. Persist the stage
// on each date so the first leg of the final cannot read a semi-final score.
export const SPANISH_ROUNDS = [6, 7, 8, 9] as const;
export const SPANISH_LABELS = [
  'Segunda playoff semi-final · first leg', 'Segunda playoff semi-final · second leg',
  'Segunda playoff final · first leg', 'Segunda playoff final · second leg',
] as const;

export interface SpanishPlayoffs {
  season: number;
  /** Third to sixth in final table order. Lower finishers host first. */
  seeds: string[];
  semis: [SettleableTie, SettleableTie];
  final?: SettleableTie;
}

function tie(lower: string, higher: string): SettleableTie {
  return { home: lower, away: higher, legs: 2, homeGoals: null, awayGoals: null, winner: null };
}

export function openSpanishPlayoffs(season: number, seeds: string[]): SpanishPlayoffs {
  if (seeds.length !== 4 || new Set(seeds).size !== 4 || seeds.some(name => !name)) {
    throw new Error('The Segunda playoffs need four distinct clubs.');
  }
  return { season, seeds: [...seeds], semis: [tie(seeds[3], seeds[0]), tie(seeds[2], seeds[1])] };
}

export function spanishTies(field: SpanishPlayoffs, round: number): SettleableTie[] {
  if (round === 6 || round === 7) return field.semis;
  return (round === 8 || round === 9) && field.final ? [field.final] : [];
}

export function drawSpanishFinal(field: SpanishPlayoffs): void {
  const [a, b] = field.semis.map(match => match.winner);
  if (field.final || !a || !b || a === b) return;
  const higherA = field.seeds.indexOf(a) < field.seeds.indexOf(b);
  field.final = higherA ? tie(b, a) : tie(a, b);
}

export function spanishLeg(round: number): 1 | 2 {
  return round === 6 || round === 8 ? 1 : 2;
}

type Score = [number, number];
/** Keep both legs in the first host's orientation. Extra time is played
 * at the higher finisher's home. If still level that club progresses. */
export function simulateSpanishLeg(
  match: SettleableTie, leg: 1 | 2,
  play: (host: string, visitors: string, period: 'first' | 'return' | 'extra') => Score,
): void {
  if (match.winner) return;
  if (leg === 1) {
    if (match.leg1) return;
    const [homeGoals, awayGoals] = play(match.home, match.away, 'first');
    match.leg1 = { homeGoals, awayGoals };
    return;
  }
  if (!match.leg1) return;
  const [awayGoals, homeGoals] = play(match.away, match.home, 'return');
  match.leg2 = { homeGoals, awayGoals };
  let totals = uclTieOutcome(match, false);
  if (!totals.winner) {
    const [higher, lower] = play(match.away, match.home, 'extra');
    match.leg2.homeGoals += lower;
    match.leg2.awayGoals += higher;
    match.aet = true;
    totals = uclTieOutcome(match, false);
  }
  match.homeGoals = totals.homeAgg;
  match.awayGoals = totals.awayAgg;
  match.winner = totals.winner === 'home' ? match.home : match.away;
}
