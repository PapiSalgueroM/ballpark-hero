import { keyedRng } from '../keyedRng';
import type { World } from './engine';
import type { SportFormat } from './format';

interface Player {
  id: number;
  name: string;
  rating: number;
  potential: number;
  year: number;
  fitness: number;
  starts: number;
}
interface Unit {
  role: string;
  players: Player[];
  starter: number;
}
export interface Depth {
  units: Unit[];
  reports: number[];
  signing: number | null;
}
export type SquadAction = { type: 'squad'; task: 'start' | 'scout' | 'sign'; role: string; id: number };
export const SCOUT_FEE = 400;
export const isCollege = (w: World) => w.sport === 'cfb' || w.sport === 'cbb';
export const hasSquad = (w: World) => isCollege(w) || w.sport === 'afl' || w.sport === 'nrl';
const key = (w: World) => [w.seed, w.sport, w.field[0].team, 'depth'].join('|');
const first = 'Jordan Theo Luke Kofi Sam Miles Leon Daniel Jesse Hugo Ari Kai Andre Marcus Finn Luca'.split(' ');
const last = 'Ellis King Barrett Hunt Reid Morris Lee Martin Cole Palmer Patel Brooks Chen James Walsh Cruz'.split(' ');

// An odd stride visits every name once over 256 slots. Each season reserves
// ten slots for roster replacements and ten for recruiting.
function player(w: World, slot: number, source: 'squad' | 'rookie' | 'prospect' = 'squad'): Player {
  const prospect = source === 'prospect';
  const id = (w.season - 1) * 20 + slot;
  const index = (Math.floor(keyedRng(key(w))() * 256) + id * 73) % 256;
  const rng = keyedRng(key(w) + '|' + id);
  const rating = (prospect ? 68 : slot % 2 ? 65 : 72) + Math.floor(rng() * (prospect ? 15 : 10));
  const newEntry = source !== 'squad';
  const year = isCollege(w) ? (newEntry ? 1 : 1 + Math.floor(rng() * 4)) : 18 + Math.floor(rng() * (newEntry ? 5 : 17));
  return { id, name: first[index % 16] + ' ' + last[Math.floor(index / 16)], rating, year,
    potential: Math.min(99, rating + Math.floor(rng() * 12) + (prospect ? 6 : 2)), fitness: 100, starts: 0 };
}

export function createDepth(f: SportFormat, w: World): Depth {
  return { reports: [], signing: null, units: f.roles.map((role, i) => ({
    role, starter: 0, players: [player(w, i * 2), player(w, i * 2 + 1)],
  })) };
}

export function prospects(w: World, role: string) {
  const index = w.depth?.units.findIndex(unit => unit.role === role) ?? -1;
  if (index < 0) return [];
  return [0, 1].map(i => {
    const p = player(w, 10 + 2 * index + i, 'prospect');
    const floor = 65 + Math.floor((p.rating - 65) / 6) * 6;
    return { player: p, fee: 1500 + (floor - 65) * 100, range: floor + ' to ' + (floor + 5),
      known: w.depth!.reports.includes(p.id) };
  });
}

export function changeSquad(w: World, action: SquadAction): World {
  const depth = w.depth;
  if (!depth || w.job !== 'manager' || !hasSquad(w)) return w;
  const unit = depth.units.find(row => row.role === action.role);
  if (!unit) return w;
  const update = (patch: Partial<Unit>) => depth.units.map(row => row === unit ? { ...unit, ...patch } : row);
  if (action.task === 'start') {
    const starter = unit.players.findIndex(p => p.id === action.id);
    if (starter < 0 || unit.starter === starter) return w;
    return { ...w, depth: { ...depth, units: update({ starter }) } };
  }
  const offer = prospects(w, action.role).find(o => o.player.id === action.id);
  if (!offer || depth.signing !== null) return w;
  const { player: recruit, known, fee } = offer;
  const record = (note: string, cost: number) =>
    ['S' + w.season + ' · ' + note + ' (' + unit.role + ') · -$' + cost.toLocaleString('en-US'), ...w.ledger].slice(0, 60);
  if (action.task === 'scout' && !known && w.resources >= SCOUT_FEE) {
    return { ...w, resources: w.resources - SCOUT_FEE, ledger: record('Scouted ' + recruit.name, SCOUT_FEE),
      depth: { ...depth, reports: [...depth.reports, action.id] } };
  }
  if (action.task !== 'sign' || !known || w.resources < fee) return w;
  const players = [...unit.players];
  const removed = players[1 - unit.starter];
  players[1 - unit.starter] = recruit;
  return { ...w, resources: w.resources - fee, ledger: record(recruit.name + ' replaced ' + removed.name, fee),
    depth: { ...depth, units: update({ players }), signing: recruit.id } };
}

export const matchGrade = (p: Player) => p.rating - Math.ceil(Math.max(0, 85 - p.fitness) / 4);
export function lineup(depth: Depth, role: string, base: number) {
  const selected = depth.units.map(unit => unit.players[unit.starter]);
  const lead = selected[depth.units.findIndex(unit => unit.role === role)];
  if (!lead) return null;
  const average = selected.reduce((sum, p) => sum + matchGrade(p), 0) / selected.length;
  const adjustment = Math.round((average * 0.6 + matchGrade(lead) * 0.4 - 74) * 0.65);
  const boost = Math.min(99, Math.max(40, base + adjustment)) - base;
  return { lead, boost, average: Math.round(average),
    note: role + ' · ' + lead.name + ' (' + matchGrade(lead) + '). Lineup effect ' + (boost > 0 ? '+' : '') + boost + ' OVR.',
    starters: depth.units.map((unit, i) => unit.role + ' · ' + selected[i].name).join(' / ') };
}

export function rotate(depth: Depth): Depth {
  return { ...depth, units: depth.units.map(unit => {
    const reserve = 1 - unit.starter;
    return matchGrade(unit.players[reserve]) > matchGrade(unit.players[unit.starter]) ? { ...unit, starter: reserve } : unit;
  }) };
}

export function afterGame(depth: Depth): Depth {
  return { ...depth, units: depth.units.map(unit => ({ ...unit, players: unit.players.map((p, i) => {
    if (i !== unit.starter) return { ...p, fitness: Math.min(100, p.fitness + 32) };
    const starts = p.starts + 1;
    return { ...p, starts, fitness: Math.max(0, p.fitness - 14), rating: Math.min(p.potential, p.rating + Number(starts % 3 === 0)) };
  }) })) };
}

export const leaving = (w: World, p: Player) => p.year >= (isCollege(w) ? 4 : 34);
export function renewDepth(w: World, depth: Depth): Depth {
  return rotate({ reports: [], signing: null, units: depth.units.map((unit, i) => ({
    ...unit, players: unit.players.map((p, j) => leaving(w, p) ? player(w, i * 2 + j, 'rookie')
      : { ...p, year: p.year + 1, starts: 0, fitness: 100 }),
  })) });
}

export function selection(w: World, rating: number, trust: number) {
  const seed = key(w) + '|' + w.role;
  const rng = keyedRng(seed);
  const name = first[Math.floor(rng() * 16)] + ' ' + last[Math.floor(rng() * 16)];
  const target = 73 + Math.floor(rng() * 6) + Math.min(4, w.season - 1);
  const recent = w.events.slice(-3);
  const form = recent.length ? Math.round(recent.reduce((sum, e) => sum + e.performance - 50, 0) / recent.length / 12) : 0;
  const confidence = Math.round((trust - 50) / 8);
  const score = rating + form + confidence;
  const status: 'Starter' | 'Rotation' | 'Reserve' = score >= target ? 'Starter' : score >= target - 5 ? 'Rotation' : 'Reserve';
  const usage = status === 'Starter' ? 1 : status === 'Rotation' ? 0.75 : 0.45;
  const rival = name === w.name ? name + ' Jr.' : name;
  const note = status + ' · ' + score + ' vs ' + rival + ' at ' + target + '. ' + (score >= target
    ? 'You earned the start.' : 'Gain ' + (target - score) + ' to start.');
  return { status, score, rival, target, confidence, form, usage, note };
}

export function validDepth(w: World, f: SportFormat, depth: Depth) {
  const ids = new Set<number>();
  const base = (w.season - 1) * 20;
  const validReport = (id: number) => Number.isInteger(id) && id >= base + 10 && id < base + 10 + f.roles.length * 2;
  if (!Array.isArray(depth.reports) || !depth.reports.every(validReport) || new Set(depth.reports).size !== depth.reports.length
    || !Array.isArray(depth.units) || depth.units.length !== f.roles.length) return false;
  for (const [i, unit] of depth.units.entries()) {
    if (unit.role !== f.roles[i] || ![0, 1].includes(unit.starter) || !Array.isArray(unit.players) || unit.players.length !== 2) return false;
    for (const p of unit.players) {
      if (![p.id, p.rating, p.potential, p.year, p.fitness, p.starts].every(Number.isInteger)
        || p.id < 0 || p.id >= base + 20 || ids.has(p.id) || Math.floor(p.id % 10 / 2) !== i
        || (p.id >= base + 10 && p.id !== depth.signing)
        || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 50
        || p.rating < 40 || p.rating > p.potential || p.potential > 99 || p.fitness < 0 || p.fitness > 100
        || p.year < (isCollege(w) ? 1 : 18) || p.year > (isCollege(w) ? 4 : 34)
        || p.starts < 0 || p.starts > w.events.length) return false;
      ids.add(p.id);
    }
    if (unit.players[0].starts + unit.players[1].starts > w.events.length) return false;
  }
  return depth.signing === null || (ids.has(depth.signing) && depth.reports.includes(depth.signing));
}
