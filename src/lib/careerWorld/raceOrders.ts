import type { Plan, World } from './engine';
import { grandPrixTour, stockTour } from './racingCalendar';
import type { Discipline, Job } from './format';
import { calls, isRace, leadStrategies } from './garage';

export interface RaceOrder { lead: number; second?: number }
export type RaceAction = { season: number; round: number } & (
  { type: 'qualify'; plan: Plan } | { type: 'radio'; step: number; order: RaceOrder }
);
export const venue = (sport: Discipline, round: number) => (sport === 'f1' ? grandPrixTour : stockTour)[round];
export const decisions = (w: World) => venue(w.sport, w.events.length).stages ?? 2;

export function validOrder(job: Job, order: RaceOrder) {
  return !!order && [0,1,2].includes(order.lead) && (job === 'manager'
    ? [0,1,2].includes(order.second!) : order.second === undefined);
}

export function validRadio(w: World) {
  const live = w.live;
  return !!live && !live.halftime && isRace(w.sport) && Array.isArray(live.race)
    && live.race.length < decisions(w) && live.race.every(o => validOrder(w.job, o));
}

const closing = [
  { name: 'Attack the out-lap', description: 'Push for a quick overtake. Gains time in traffic but raises the chance of a track limits penalty.' },
  { name: 'Hold the pace', description: 'Stay on the original strategy. No extra wear or penalty risk.' },
  { name: 'Save the tyres', description: 'Give up 3 seconds to cut the remaining wear cost. Works best on worn softs.' },
];
const stages = [
  { name: 'Hunt stage points', description: 'Push for a top-ten bonus. Increases the chance of retiring.' },
  { name: 'Hold the inside', description: 'Give up time now. Drivers on tight ovals gain ground on the restart.' },
  { name: 'Find a tow', description: 'Run close to a teammate to gain time. A drafting collision can take out both cars.' },
];

export function radioChoices(sport: Discipline, step: number, total: number) {
  if (sport === 'f1') return step ? closing : leadStrategies(sport);
  if (step < total - 1) return stages;
  return [
    { name: 'Four tyres', description: 'Longest service. Fresh rubber helps under a late caution or high wear. Fuel is tight.' },
    { name: 'Two tyres', description: 'Pit early for track position. Faster service with moderate tyre fade.' },
    { name: 'Fuel only', description: 'Fast stop. Old tyres cost pace. A teammate within five seconds can help you draft.' },
  ];
}
export function radioLog(sport: Discipline, orders: RaceOrder[]) {
  return orders.map((order, i) => {
    const labels = sport === 'f1' && !i ? calls(sport) : radioChoices(sport, i, orders.length).map(o => o.name);
    return labels[order.lead] + (order.second === undefined ? '' : ' / ' + labels[order.second]);
  }).join(' → ');
}
