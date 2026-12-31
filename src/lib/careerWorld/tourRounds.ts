import type { Discipline, EventContext, Job, SportFormat, Triple, Strategy } from './format';
import type { Plan } from './engine';

export interface TourStage {
  title: string;
  tactic: number;
  summary: string;
  stats: { label: string; value: string }[];
  field: string[];
  holes?: number[];
  next?: string;
}

export type TourAction = { season: number; round: number } & (
  { type: 'beginTour'; plan: Plan } |
  { type: 'continueTour'; played: number; tactic: number; finish?: boolean }
);

export const isTour = (sport: Discipline) => sport === 'tennis' || sport === 'golf' || sport === 'athletics' || sport === 'mma';
export const stageTactic = (ctx: EventContext, index: number) => ctx.stageTactics?.[index] ?? ctx.tactic;
export function stageName(sport: Discipline, index: number, role: string) {
  if (sport === 'tennis') return ['Quarterfinal', 'Semifinal', 'Final'][index];
  if (sport === 'golf' || sport === 'mma') return 'Round ' + (index + 1);
  if (role === 'Long jump') return index === 0 ? 'Opening jumps' : 'Final jumps';
  return index === 0 ? 'Heat' : 'Final';
}
const text = (s: string) => typeof s === 'string' && s.length > 0;
export function validStages(stages: TourStage[], sport: Discipline, live: boolean) {
  const max = sport === 'tennis' || sport === 'mma' ? 3 : sport === 'golf' ? 4 : 2;
  if (!isTour(sport) || !Array.isArray(stages) || stages.length < 1 || stages.length > max - Number(live)) return false;
  if (!live && sport === 'golf' && stages.length !== 2 && stages.length !== 4) return false;
  return stages.every((s, i) => text(s.title) && text(s.summary) && [0, 1, 2].includes(s.tactic)
    && (live || i < stages.length - 1 ? text(s.next!) : s.next === undefined)
    && Array.isArray(s.stats) && s.stats.length > 0 && s.stats.every(stat => text(stat.label) && text(stat.value))
    && Array.isArray(s.field) && s.field.length > 0 && s.field.every(text)
    && (sport === 'golf' ? Array.isArray(s.holes) && s.holes.length === 18
      && s.holes.every(n => Number.isInteger(n) && n > 0 && n <= 10) : s.holes === undefined));
}

// The same performance levers have different practical choices between
// matches, when there is no longer time for a camp or a full training block.
export function stagePlans(f: SportFormat, job: Job, index: number): Triple<Strategy> {
  if (index && f.id === 'mma') return [
    { name: job === 'manager' ? 'Call for a surge' : 'Raise the tempo', description: 'Spend 45 reserve for extra pressure. A wider scoring swing and higher stoppage risk can work against you.' },
    { name: job === 'manager' ? 'Settle the corner' : 'Stay composed', description: 'Spend 15 reserve. Reduce volatility and stoppage risk while conceding some initiative.' },
    { name: job === 'manager' ? 'Trust the camp' : 'Stay with the plan', description: 'Spend 28 reserve and keep your original pacing. The closer you are to empty, the harder it is to change gear.' },
  ];
  if (!index || job === 'athlete') return f.plans[job];
  if (f.id === 'athletics') return [
    { name: 'Cool down and rehydrate', description: 'Focus on recovery and managing heat. Leave less time for speed drills.' },
    { name: 'Check technique', description: 'Review the start or takeoff with a coach. Reduce errors but spend some endurance.' },
    { name: 'Adjust the warm-up', description: 'Use wind and surface readings to refine acceleration and timing.' },
  ];
  if (f.id === 'tennis') return [
    { name: 'Study the next opponent', description: 'Read their service patterns to help your player return more effectively.' },
    { name: 'Rehearse first serves', description: 'Warm up the serve for quick points. Extra work can hurt in long sets.' },
    { name: 'Prioritise recovery', description: 'Skip extra drills to conserve energy at the cost of a slower start.' },
  ];
  return f.plans[job];
}
