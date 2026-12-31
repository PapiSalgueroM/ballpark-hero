import { keyedRng } from '../keyedRng';
import { eventDeal } from './agreements';
import { prepareEvent, type Plan, type World } from './engine';
import type { SportFormat } from './format';
import { isRace, leadStrategies } from './garage';

export const PRACTICE_RUNS = 48;
export interface PracticeReport {
  tactic: number;
  name: string;
  wins: number;
  bonuses: number;
  points: number;
  partnerPoints: number;
  performance: number;
  lower: number;
  upper: number;
  rating: number;
}

// One iteration per paired trial lets the UI yield between batches. All three
// tactics start on the same stream, entirely separate from the saved event.
export function* practiceTrials(f: SportFormat, w: World, setup: Omit<Plan, 'tactic'>): Generator<number, PracticeReport[] | null> {
  if (w.live) return null;
  const target = eventDeal(w.job, w.contract, w.agreement).target;
  const plans = w.garage?.secondCall != null ? leadStrategies(w.sport) : f.plans[w.job];
  const entries = plans.map(({ name }, tactic) => ({
    name, tactic, event: prepareEvent(f, w, { ...setup, tactic }),
    wins: 0, bonuses: 0, points: 0, partnerPoints: 0, scores: [] as number[],
  }));
  const both = isRace(w.sport) && w.job === 'manager';
  for (let i = 0; i < PRACTICE_RUNS; i++) {
    const key = [w.version, w.seed, w.sport, w.season, w.events.length, 'practice', i].join('|');
    for (const row of entries) {
      if (!row.event) return null;
      const result = row.event.play(keyedRng(key));
      const own = result.results.find(r => r.id === 0);
      if (!own || own.bye) return null;
      const score = Math.min(100, Math.max(0, Math.round(result.performance)));
      row.wins += Number(own.win);
      row.bonuses += Number(score >= target);
      row.scores.push(score);
      // The stock-car playoff reset changes standings, not points earned here.
      row.points += own.eventPoints ?? own.points;
      if (both) {
        const mate = result.results.find(r => r.id === 1)!;
        row.partnerPoints += mate.eventPoints ?? mate.points;
      }
    }
    yield i + 1;
  }
  return entries.map(row => {
    const scores = row.scores.sort((a, b) => a - b);
    return {
      name: row.name, tactic: row.tactic, rating: row.event!.quote.effective.rating,
      wins: row.wins, bonuses: row.bonuses, points: row.points / PRACTICE_RUNS,
      partnerPoints: row.partnerPoints / PRACTICE_RUNS,
      performance: scores.reduce((sum, v) => sum + v, 0) / PRACTICE_RUNS,
      lower: scores[Math.floor(scores.length / 4)], upper: scores[Math.ceil(scores.length * 0.75) - 1],
    };
  });
}
