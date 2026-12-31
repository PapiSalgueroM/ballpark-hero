import { uclTieOutcome } from './uclTieRule';
import type { SettleableTie } from './worldCompetition';

export type PlayoffStage = 'eliminator' | 'semi' | 'final';
export const PLAYOFF_STAGES: readonly PlayoffStage[] = ['eliminator', 'semi', 'semi', 'final'];
export const PLAYOFF_LABELS = [
  'Championship playoff eliminator', 'Championship playoff semi-final · first leg',
  'Championship playoff semi-final · second leg', 'Championship playoff final',
] as const;

export interface PromotionTie extends SettleableTie {
  stage: PlayoffStage;
}

export interface ChampionshipPlayoffs {
  season: number;
  /** National League seeds run from second to seventh. */
  national?: true;
  /** Only the linked 2025-26 Championship draw with this specific pairing. */
  southamptonDecision?: true;
  seeds: string[];
  ties: PromotionTie[];
}

function drawTie(stage: PlayoffStage, home: string, away: string): PromotionTie {
  return { stage, home, away, homeGoals: null, awayGoals: null, winner: null };
}

export function openChampionshipPlayoffs(season: number, seeds: string[]): ChampionshipPlayoffs {
  return {
    season, seeds,
    ties: [drawTie('eliminator', seeds[2], seeds[5]), drawTie('eliminator', seeds[3], seeds[4])],
  };
}

// With one ineligible club the highest three eligible seeds receive byes.
// Do not invent a score or a played match for a walkover.
export function openNationalPlayoffs(season: number, seeds: string[]): ChampionshipPlayoffs {
  if (seeds.length === 5) return {
    season, national: true, seeds, ties: [drawTie('eliminator', seeds[3], seeds[4])],
  };
  return { ...openChampionshipPlayoffs(season, seeds), national: true };
}

// The higher seed hosts leg two. The final is neutral.
export function openEarlyChampionshipPlayoffs(season: number, seeds: string[]): ChampionshipPlayoffs {
  if (seeds.length !== 4 || new Set(seeds).size !== 4) throw new Error('Expected four playoff teams');
  return {
    season, seeds: [...seeds],
    ties: [drawTie('semi', seeds[3], seeds[0]), drawTie('semi', seeds[2], seeds[1])],
  };
}

export function promotionTieAt(playoffs: ChampionshipPlayoffs | undefined, round: number, club: string): PromotionTie | undefined {
  return playoffs?.ties.find(tie => tie.stage === PLAYOFF_STAGES[round] && (tie.home === club || tie.away === club));
}

export function promotionWinner(playoffs: ChampionshipPlayoffs | undefined): string | null {
  return playoffs?.ties.find(tie => tie.stage === 'final')?.winner ?? null;
}

export function promotionRounds(field: ChampionshipPlayoffs, seed: number) {
  if (field.national) return seed >= 0 && seed < 8 - field.seeds.length ? [2, 3] : [0, 2, 3];
  return field.seeds.length === 4 || seed === 0 || seed === 1 ? [1, 2, 3] : [0, 1, 2, 3];
}

// Keep both legs and the football result intact. The EFL reinstated
// Middlesbrough for the final after the semi, including after appeal.
export function promotionQualifier(field: ChampionshipPlayoffs, tie: PromotionTie, winner = tie.winner) {
  if (field.southamptonDecision && tie.stage === 'semi' && winner === 'Southampton'
    && (tie.home === 'Middlesbrough' || tie.away === 'Middlesbrough')) return 'Middlesbrough';
  return winner;
}

export const middlesbroughDecision = 'Southampton won the tie. The EFL ruled them out for filming training without permission. Middlesbrough take their place in the final.';

/** The 2026/27 EFL rules reseed the semi-finals after the eliminators. */
export function drawNextPlayoffRound(playoffs: ChampionshipPlayoffs, round: number): void {
  if (round !== 0 && round !== 2) return;
  const stage = PLAYOFF_STAGES[round];
  const next = round === 0 ? 'semi' : 'final';
  if (playoffs.ties.some(tie => tie.stage === next)) return;
  const winners = playoffs.ties.filter(tie => tie.stage === stage).map(tie => promotionQualifier(playoffs, tie));
  if (next === 'semi' && playoffs.national && playoffs.seeds.length === 5) {
    const [first, second, third] = playoffs.seeds;
    if (winners.length === 1 && winners[0]) {
      playoffs.ties.push(drawTie('semi', first, winners[0]), drawTie('semi', second, third));
    }
    return;
  }
  const [a, b] = winners;
  if (!a || !b || winners.length !== 2) return;
  if (next === 'semi' && playoffs.national) {
    // Second hosts the 5 v 6 winner, third hosts the 4 v 7 winner.
    playoffs.ties.push(drawTie('semi', playoffs.seeds[0], b), drawTie('semi', playoffs.seeds[1], a));
  } else if (next === 'semi') {
    const rank = (club: string) => playoffs.seeds.indexOf(club);
    const [lower, higher] = rank(a) > rank(b) ? [a, b] : [b, a];
    playoffs.ties.push(drawTie('semi', lower, playoffs.seeds[0]), drawTie('semi', higher, playoffs.seeds[1]));
  } else {
    playoffs.ties.push(drawTie('final', a, b));
  }
}

export function recordPromotionResult(tie: SettleableTie, round: number, myClub: string, myGoals: number, oppGoals: number,
  advanced: boolean, extraTime: boolean, penalties: boolean): void {
  const mineHome = tie.home === myClub;
  const score = { homeGoals: mineHome ? myGoals : oppGoals, awayGoals: mineHome ? oppGoals : myGoals };
  if (round === 1) {
    tie.legs = 2;
    tie.leg1 = score;
    return;
  }
  if (round === 2) tie.leg2 = score;
  const total = round === 2 ? uclTieOutcome(tie, false) : null;
  tie.homeGoals = total?.homeAgg ?? score.homeGoals;
  tie.awayGoals = total?.awayAgg ?? score.awayGoals;
  if (extraTime) tie.aet = true;
  if (penalties) tie.pens = true;
  tie.winner = advanced ? myClub : mineHome ? tie.away : tie.home;
}
