import type { CareerState, Mentality } from './clubManager';

// The tournament sponsor pays the home club in the following summer's books.
// Money is derived from the two results, never a user-supplied award amount.
export const SUMMER_CUPS = {
  harbour: { name: 'Harbour Cup', prizes: [0.45, 0.25, 0.15, 0.08] },
  summit: { name: 'Summit Trophy', prizes: [1, 0.4, 0, 0] },
} as const;
export type SummerCupId = keyof typeof SUMMER_CUPS;
export interface CupTie {
  goals: [number, number];
  penalties?: [number, number];
}
export interface CupRound {
  mentality: Mentality;
  mine: CupTie;
  other: CupTie;
}
export interface SummerCup {
  id: SummerCupId;
  opponents: [string, string, string];
  semi: CupRound;
  decider?: CupRound;
}

function validPair(pair: number[], max: number): boolean {
  return Array.isArray(pair) && pair.length === 2 && pair.every(n => Number.isInteger(n) && n >= 0 && n <= max);
}

function validTie(tie: CupTie) {
  if (!tie || !validPair(tie.goals, 7)) return false;
  if (tie.goals[0] !== tie.goals[1]) return tie.penalties === undefined;
  return !!tie.penalties && validPair(tie.penalties, 51) && tie.penalties[0] !== tie.penalties[1];
}

function validRound(round: CupRound): boolean {
  return !!round && ['attacking', 'balanced', 'defensive'].includes(round.mentality)
    && validTie(round.mine) && validTie(round.other);
}

export function validSummerCup(host: string, cup: SummerCup): boolean {
  return !!cup && (cup.id === 'harbour' || cup.id === 'summit')
    && Array.isArray(cup.opponents) && cup.opponents.length === 3
    && cup.opponents.every(name => typeof name === 'string' && name.trim() && name !== host)
    && new Set(cup.opponents).size === 3 && validRound(cup.semi)
    && (cup.decider === undefined || validRound(cup.decider));
}

export function firstWon(tie: CupTie): boolean {
  const [left, right] = tie.penalties ?? tie.goals;
  return left > right;
}

/** The manager's club is always listed first. Pair winners and losers separately. */
export function summerCupDraw(cup: SummerCup) {
  const [opener, left, right] = cup.opponents;
  const final = firstWon(cup.semi.mine);
  const same = final === firstWon(cup.semi.other);
  return { final, opponent: same ? left : right, other: [opener, same ? right : left] as const };
}

export function summerCupResult(host: string, cup: SummerCup) {
  if (!cup.decider) return null;
  const draw = summerCupDraw(cup);
  const won = firstWon(cup.decider.mine);
  const place = (draw.final ? 1 : 3) + (won ? 0 : 1);
  const winner = draw.final ? (won ? host : draw.opponent) : draw.other[firstWon(cup.decider.other) ? 0 : 1];
  return { winner, place, prize: SUMMER_CUPS[cup.id].prizes[place - 1] };
}

export function summerCupIncome(career: CareerState): number {
  const saved = career.offseasonFriendlies;
  if (saved?.afterSeason !== career.season || saved.host !== career.clubName || !saved.cup
    || !validSummerCup(saved.host, saved.cup)) return 0;
  return summerCupResult(saved.host, saved.cup)?.prize ?? 0;
}
