import { SERIES_LENGTH } from './rivals';
import type { World } from './engine';

type Event = World['events'][number];
const milestones = [
  { id: 'stamina', name: 'Second wind', target: 3, goal: 'Finish events with at least 85 readiness',
    count: (event: Event) => event.readiness >= 85 },
  { id: 'study', name: 'Quick study', target: 3, goal: 'Score 65 or better for performance',
    count: (event: Event) => event.performance >= 65 },
  { id: 'trust', name: 'Dependable', target: 2, goal: 'Attend promised events in person',
    count: (event: Event) => event.memory?.state === 'kept' },
  { id: 'rival', name: 'Competitive edge', target: 1, goal: 'Win a three-event rivalry',
    count: (event: Event) => !!event.duel && event.duel.xp > 0 && event.duel.total > event.duel.against },
] as const;

export type Trait = typeof milestones[number]['id'];
export type TraitAction = { type: 'trait'; id: Trait | null; season: number; round: number };

export function careerTraits(w: World) {
  // On the season review screen, events have already entered history.
  const played = w.history.flatMap(h => h.events);
  if (w.history.length < w.season) played.push(...w.events);
  const manager = w.job === 'manager';
  const effects = {
    stamina: '+8 energy during ' + (manager ? 'Intensive camp' : 'Double session'),
    study: '+8 XP from ' + (manager ? 'Review footage' : 'Technical session'),
    trust: '+2 trust when you choose ' + (manager ? 'Rest the squad' : 'Recovery day'),
    rival: '+10 XP per event in an active rivalry',
  };
  return milestones.map(m => {
    const progress = played.filter(m.count).length;
    return { ...m, effect: effects[m.id], progress, unlocked: progress >= m.target };
  });
}

export function traitEffect(w: World, prep: number, energy: number, trust: number) {
  if (!w.trait) return null;
  const trait = careerTraits(w).find(m => m.id === w.trait && m.unlocked);
  if (!trait) return null;
  const vs = w.challenge && w.events.length >= w.challenge.start && w.events.length < w.challenge.start + SERIES_LENGTH;
  const energyGain = w.trait === 'stamina' && prep === 1 ? Math.min(8, 100 - energy) : 0;
  const trustGain = w.trait === 'trust' && prep === 2 ? Math.min(2, 100 - trust) : 0;
  const xp = w.trait === 'study' && prep === 0 ? 8 : w.trait === 'rival' && vs ? 10 : 0;
  const benefit = energyGain ? '+' + energyGain + ' energy' : trustGain ? '+' + trustGain + ' trust' : xp ? '+' + xp + ' XP' : '';
  return { ...trait, energyGain, trustGain, xp, benefit };
}
