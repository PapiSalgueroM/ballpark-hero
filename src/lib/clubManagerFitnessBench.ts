export const FITNESS_BENCH_THRESHOLDS = [55, 60, 65, 70, 75] as const;
export const FITNESS_BENCH_FIRST_MINUTE = 46;
export const FITNESS_BENCH_LAST_MINUTE = 85;

type FitnessBenchThreshold = typeof FITNESS_BENCH_THRESHOLDS[number];

export type FitnessBenchPlan = {
  outId: string;
  inId: string;
  threshold: FitnessBenchThreshold;
  decision: 'auto' | 'ask';
};

export type FitnessBenchTrigger = {
  minute: number;
  estimate: number;
  threshold: FitnessBenchThreshold;
  outName: string;
  inName: string;
};

export type FitnessBenchReceipt = FitnessBenchTrigger & {
  status: 'used' | 'stood-down' | 'unavailable' | 'not-triggered';
  reason?: string;
  chargeSaving?: number;
};

export const isFitnessBenchBaseline = (value: unknown): value is number => typeof value === 'number'
  && Number.isFinite(value) && value >= 20 && value <= 100;
const named = (value: unknown): value is string => typeof value === 'string' && !!value.trim();

export function isFitnessBenchPlan(value: unknown): value is FitnessBenchPlan {
  if (!value || typeof value !== 'object') return false;
  const p = value as FitnessBenchPlan;
  return named(p.outId) && named(p.inId) && p.outId !== p.inId && FITNESS_BENCH_THRESHOLDS.includes(p.threshold)
    && (p.decision === 'auto' || p.decision === 'ask');
}

export function isFitnessBenchReceipt(value: unknown): value is FitnessBenchReceipt {
  if (!value || typeof value !== 'object') return false;
  const r = value as FitnessBenchReceipt;
  return Number.isInteger(r.minute) && r.minute >= FITNESS_BENCH_FIRST_MINUTE && r.minute <= FITNESS_BENCH_LAST_MINUTE
    && isFitnessBenchBaseline(r.estimate) && FITNESS_BENCH_THRESHOLDS.includes(r.threshold) && named(r.outName) && named(r.inName)
    && (r.status === 'used' || r.status === 'stood-down' || r.status === 'unavailable' || r.status === 'not-triggered')
    && (r.reason === undefined || named(r.reason))
    && (r.chargeSaving === undefined || (r.status === 'used' && Number.isInteger(r.chargeSaving) && r.chargeSaving >= 0));
}

export function fitnessBenchEstimate(kickoffFitness: number, minute: number, ordinaryCost: number): number {
  return Math.max(20, kickoffFitness - ordinaryCost * minute / 90);
}

export function fitnessBenchCrossing(kickoffFitness: number, threshold: FitnessBenchThreshold, ordinaryCost: number): number | null {
  for (let minute = FITNESS_BENCH_FIRST_MINUTE; minute <= FITNESS_BENCH_LAST_MINUTE; minute++) {
    if (fitnessBenchEstimate(kickoffFitness, minute, ordinaryCost) <= threshold) return minute;
  }
  return null;
}
