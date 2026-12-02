import type { Mentality } from '@/lib/clubManager';

export const LATE_EQUALIZER_FIRST = 60;
export const LATE_EQUALIZER_LAST = 85;

export type LateEqualizerChoice = 'hold' | 'chase' | 'keep';
export interface LateEqualizerPlan {
  version: 1;
  decision: 'ask' | 'auto';
  fallback: Exclude<LateEqualizerChoice, 'keep'>;
}

export interface LateEqualizerTrigger {
  minute: number;
  goals: number;
}

export type LateEqualizerReceipt =
  | { status: 'not-triggered' }
  | (LateEqualizerTrigger & {
    status: 'used' | 'kept' | 'already-set';
    choice: LateEqualizerChoice;
    before: Mentality;
    after: Mentality;
  });

export function isLateEqualizerPlan(value: unknown): value is LateEqualizerPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<LateEqualizerPlan>;
  return plan.version === 1 && (plan.decision === 'ask' || plan.decision === 'auto')
    && (plan.fallback === 'hold' || plan.fallback === 'chase');
}

export function lateEqualizerMentality(choice: LateEqualizerChoice, before: Mentality): Mentality {
  return choice === 'hold' ? 'defensive' : choice === 'chase' ? 'attacking' : before;
}

export function isLateEqualizerReceipt(value: unknown): value is LateEqualizerReceipt {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Omit<Exclude<LateEqualizerReceipt, { status: 'not-triggered' }>, 'status'>> & { status?: string };
  if (row.status === 'not-triggered') return true;
  const { minute, goals, choice, before, after, status } = row;
  if (!Number.isSafeInteger(minute) || minute! < LATE_EQUALIZER_FIRST || minute! > LATE_EQUALIZER_LAST
    || !Number.isSafeInteger(goals) || goals! < 1
    || (choice !== 'hold' && choice !== 'chase' && choice !== 'keep')
    || (before !== 'defensive' && before !== 'balanced' && before !== 'attacking')
    || after !== lateEqualizerMentality(choice, before)) return false;
  return status === (choice === 'keep' ? 'kept' : after === before ? 'already-set' : 'used');
}

type GoalTime = { minute: number; plus?: number };

/** A lone opposition goal makes the score level after our club led by one.
 *  Match records only order events to the minute, so a double event cannot prove a restart score. */
export function findLateEqualizer(
  firstMine: number, firstOpp: number, mine: readonly GoalTime[], opp: readonly GoalTime[],
  through: number = LATE_EQUALIZER_LAST,
): LateEqualizerTrigger | null {
  if (!Number.isSafeInteger(firstMine) || !Number.isSafeInteger(firstOpp) || firstMine < 0 || firstOpp < 0
    || !Array.isArray(mine) || !Array.isArray(opp) || !Number.isFinite(through)
    || [...mine, ...opp].some(goal => !goal || !Number.isSafeInteger(goal.minute))) return null;
  const goalsAt = (goals: readonly GoalTime[], at: number) => goals.filter(goal => goal.minute === at).length;
  const goalsBefore = (goals: readonly GoalTime[], at: number) => goals.filter(goal => goal.minute < at).length;
  const candidates = opp.filter(goal => goal.minute >= LATE_EQUALIZER_FIRST && goal.minute <= Math.min(through, LATE_EQUALIZER_LAST)
    && (goal.plus === undefined || goal.plus === 0)).sort((a, b) => a.minute - b.minute);
  for (const { minute } of candidates) {
    if (goalsAt(opp, minute) !== 1 || goalsAt(mine, minute) !== 0) continue;
    const goals = firstMine + goalsBefore(mine, minute);
    if (goals === firstOpp + goalsBefore(opp, minute) + 1) return { minute, goals };
  }
  return null;
}
