import { keyedRng } from '../keyedRng';
import type { World } from './engine';
import type { Discipline, SportFormat, Triple } from './format';

export type Focus = { index: number; path: 'strategy' | 'resilience' };
export type FocusAction = Focus & { type: 'specialize'; season: number };

const jobs: Record<Discipline, Triple<string>> = {
  cfb: ['Technique coach', 'Film analyst', 'Performance psychologist'],
  cbb: ['Shooting coach', 'Video coordinator', 'Ball handling coach'],
  afl: ['Kicking coach', 'Stoppage analyst', 'Set shot coach'],
  nrl: ['Skills coach', 'Opposition analyst', 'Kicking coach'],
  f1: ['Qualifying engineer', 'Tyre engineer', 'Driver coach'],
  nascar: ['Simulator coach', 'Fuel strategist', 'Spotter'],
  tennis: ['Serve coach', 'Return analyst', 'Hitting partner'],
  golf: ['Swing coach', 'Course analyst', 'Putting coach'],
  athletics: ['Sprint coach', 'Conditioning coach', 'Movement analyst'],
  mma: ['Pacing coach', 'Grappling coach', 'Conditioning coach'],
};

// Use a separate draw so opening the staff list never advances a contest.
export function candidate(w: World, index: number) {
  const rng = keyedRng([w.seed, w.sport, w.season, 'staff'].join('|'));
  const prep = (index + Math.floor(rng() * 3)) % 3;
  const first = ['Maya', 'Cleo', 'Dani', 'Owen', 'Malik', 'Leon', 'Rowan', 'Sky', 'Ren'];
  const last = ['Costa', 'Singh', 'Price', 'Aoki', 'Silva', 'King', 'Holt', 'Novak', 'Park'];
  const name = first[index * 3 + Math.floor(rng() * 3)] + ' ' + last[(Math.floor(rng() * last.length) + index) % last.length];
  return { name, job: jobs[w.sport][index], prep };
}

// Legacy hires keep their original +4, including any event in progress.
export function mentoring(w: World, prep: number) {
  if (w.staff === null || w.hiredAt === undefined) return null;
  const person = candidate(w, w.staff);
  const sessions = w.events.slice(w.hiredAt).filter(e => e.mentored).length;
  const active = person.prep === prep;
  return { ...person, sessions, active, xp: active ? 8 : 0, bonus: active && sessions >= 2 ? 2 : 0 };
}

export function validDevelopment(w: World) {
  if (w.focus !== undefined && (!w.focus || !Number.isInteger(w.focus.index) || !(w.levels[w.focus.index] >= 2)
    || !['strategy', 'resilience'].includes(w.focus.path))) return false;
  if (w.hiredAt === undefined) return w.events.every(e => e.mentored === undefined);
  if (w.staff === null || !Number.isInteger(w.hiredAt) || w.hiredAt < 0 || w.hiredAt > w.events.length) return false;
  return w.events.slice(0, w.hiredAt).every(e => e.mentored === undefined);
}

export function focusName(f: SportFormat, w: World, focus: Focus) {
  return focus.path === 'strategy' ? 'Game plan · ' + f.plans[w.job][focus.index].name : 'Resilience';
}

export function focusEffect(w: World, tactic: number, energy: number) {
  const focus = w.focus;
  if (!focus) return null;
  const strategy = focus.path === 'strategy';
  const active = strategy ? tactic === focus.index : energy < 80 || w.recovery > 0;
  const bonus = (strategy ? 4 : 5) + (w.levels[focus.index] === 3 ? 2 : 0);
  return { ...focus, active, bonus };
}
