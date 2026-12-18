import type { Interval, SecondHalf } from './halftime';
import type { Entrant, EventContext, EventResult, Strategy, Triple } from './format';

export interface GamePlan extends Strategy {
  tempo: number;
  attack: number;
  defence: number;
  risk: number;
  usage: number;
}

export type TeamPlans = Record<EventContext['job'], Triple<GamePlan>>;

export interface Side {
  entrant: Entrant;
  role?: string;
  opportunity?: number;
  coachRole?: string;
  plan: GamePlan;
  strength: number;
  execution: number;
  creativity: number;
  composure: number;
}

export interface BoxScore {
  score: number;
  mark?: string;
  stats: EventResult['stats'];
  note: string;
  performance: number;
}

export interface TeamMatch {
  interval?: Interval;
  home: BoxScore;
  away: BoxScore;
  finish?: string;
}

export type MatchEngine = (home: Side, away: Side, rng: () => number, restart?: SecondHalf) => TeamMatch;

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const roll = (rng: () => number, min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
export const hit = (rng: () => number, chance: number) => rng() < clamp(chance, 0.01, 0.99);
export const stat = (label: string, value: number | string) => ({ label, value: String(value) });
export const quality = (rating: number) => (rating - 70) / 100;
export const gap = (a: Side, b: Side) => a.strength - b.strength + a.plan.attack - b.plan.defence;
export const onFieldShare = (side: Side, share: number) => clamp(share + side.plan.usage + side.execution * 0.14, 0.04, 0.95);
export const involvement = (side: Side, share: number) => onFieldShare(side, share) * (side.opportunity ?? 1);
export const graded = (value: number) => clamp(Math.round(value), 0, 100);

export const balanced = (name: string, description: string): GamePlan => ({
  name, description, tempo: 0, attack: 0, defence: 0, risk: 0, usage: 0,
});

export function opponentPlan(entrant: Entrant, plans: TeamPlans): GamePlan {
  return plans.manager[(entrant.id - 1) % plans.manager.length] ?? plans.manager[0];
}

export function matchSide(entrant: Entrant, ctx: EventContext, plans: TeamPlans, home: boolean): Side {
  const mine = entrant.id === 0;
  const plan = mine ? plans[ctx.job][ctx.tactic] ?? plans[ctx.job][0] : opponentPlan(entrant, plans);
  return {
    opportunity: mine && ctx.job === 'athlete' ? ctx.opportunity : undefined,
    entrant, plan, role: mine && ctx.job === 'athlete' ? ctx.role : undefined,
    coachRole: mine && ctx.job === 'manager' ? ctx.role : undefined,
    strength: quality(entrant.rating) + (home ? 0.033 : 0),
    execution: quality(entrant.skills[0]), creativity: quality(entrant.skills[1]), composure: quality(entrant.skills[2]),
  };
}
