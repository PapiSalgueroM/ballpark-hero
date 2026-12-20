import { SOCCER_IMPERIALISM } from '@/data/soccerConquest';
import { homeWinProb, matchupMomentum, resolveGame, statesOf, totalConquest, type ImperialismTeam, type ImpGame } from './imperialismEngine';
import { fifaRankOf, hasPublishedRank, NATION_CONFED, nationStrength } from './soccerInternational';
import type { ConquestMapSport } from './conquestMapLook';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// A fictional knockout draw. Only use the published table in soccerInternational,
// never its simulation fallback. Freeze the field and strengths when the cup opens.
export const CUP_NATIONS = Object.keys(NATION_CONFED).filter(hasPublishedRank).sort();
export const CUP_KEY = 'dukb-soccer-conquest-cup-v1';
export const CUP_ROUNDS = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
export const CUP_PLANS = [
  { id: 'rest', label: 'Rotate', energy: 1, boost: 0 },
  { id: 'control', label: 'Control midfield', energy: -1, boost: 4 },
  { id: 'press', label: 'High press', energy: -2, boost: 8 },
] as const;
export const MAX_ENERGY = 3;
type Plan = (typeof CUP_PLANS)[number]['id'];
export interface CupRun {
  seed: number;
  team: string;
  field: ImperialismTeam[];
  plans: Plan[];
  // Best win count per nation. Replaying a draw can never duplicate a reward.
  best: Record<string, number>;
}

export function startCup(nation: string, seed: number, best: CupRun['best'] = {}): CupRun {
  if (!CUP_NATIONS.includes(nation)) throw new Error('Choose a ranked nation.');
  const rng = keyedRng('cup-draw-' + seed);
  const rivals = shuffled(CUP_NATIONS.filter(name => name !== nation), rng).slice(0, 15);
  const field = shuffled([nation, ...rivals], rng).map(name => ({
    id: 'R' + fifaRankOf(name), name, overall: nationStrength(name),
  }));
  return { seed, team: 'R' + fifaRankOf(nation), field, plans: [], best };
}

// Rebuild from decisions. Fixtures use separate streams so changing a tactic
// never rerolls a different part of the bracket.
export function cupBoard(run: CupRun) {
  const { field, team, plans } = run;
  const sport = { ...SOCCER_IMPERIALISM, teams: field, homeEdge: 0 };
  let alive = field.map(t => t.id);
  const owners: Record<string, string> = Object.fromEntries(alive.map(id => [id, id]));
  const rounds: ImpGame[][] = [];
  let energy = MAX_ENERGY;
  let wins = 0;
  const fixtures = () => alive.filter((_, i) => i % 2 === 0).map((home, i) => ({ home, away: alive[i * 2 + 1] }));
  const tactics = (boost: number) => ({
    ...sport, teams: field.map(t => t.id === team ? { ...t, overall: t.overall + boost } : t),
  });

  for (let round = 0; round < CUP_ROUNDS.length; round++) {
    const managing = alive.includes(team);
    if (managing && round === plans.length) break;
    const plan = managing ? CUP_PLANS.find(p => p.id === plans[round]) : null;
    if (managing && (!plan || energy + plan.energy < 0)) return null;
    if (plan) energy = Math.min(MAX_ENERGY, energy + plan.energy);
    const matchSport = tactics(plan?.boost ?? 0);
    const games = fixtures().map(({ home, away }, slot) => resolveGame(
      matchSport, home, away, owners, keyedRng('cup-' + run.seed + '-' + round + '-' + slot),
    ));
    rounds.push(games);
    alive = games.map(game => game.winner);
    if (alive.includes(team)) wins++;
  }
  if (plans.length !== Math.min(wins + 1, rounds.length)) return null;
  const champion = totalConquest(owners);
  const pending = fixtures().find(g => g.home === team || g.away === team);
  const options = !champion && pending ? CUP_PLANS.map(plan => {
    const { home, away } = pending;
    const context = matchupMomentum(home, away, owners);
    const chance = homeWinProb(tactics(plan.boost), home, away, context);
    return { ...plan, after: Math.min(MAX_ENERGY, energy + plan.energy), chance: home === team ? chance : 1 - chance };
  }) : [];
  const opponent = !champion && pending ? pending.home === team ? pending.away : pending.home : null;
  return { owners, rounds, energy, wins, champion, options, opponent, fixtures: champion ? [] : fixtures(),
    held: statesOf(owners, team), peak: 2 ** wins };
}

export function playCupRound(run: CupRun, plan: Plan): CupRun | null {
  if (cupBoard(run)?.champion) return null;
  const next = { ...run, plans: [...run.plans, plan] };
  const board = cupBoard(next);
  if (!board) return null;
  if (board.champion) {
    const name = run.field.find(t => t.id === run.team)!.name;
    next.best = { ...run.best, [name]: Math.max(run.best[name] ?? 0, board.wins) };
  }
  return next;
}

export function readCup(raw: string | null): CupRun | null {
  try {
    const run: CupRun = JSON.parse(raw ?? 'null');
    if (!run || !Number.isInteger(run.seed) || run.seed < 0 || run.seed > 0xffffffff ||
        !Array.isArray(run.plans) || run.plans.length > CUP_ROUNDS.length ||
        !Array.isArray(run.field) || run.field.length !== 16 ||
        run.field.some(t => !CUP_NATIONS.includes(t.name) || !/^R([1-9]\d?|100)$/.test(t.id) ||
          !Number.isFinite(t.overall) || t.overall < 55 || t.overall > 95) ||
        new Set(run.field.map(t => t.name)).size !== 16 || new Set(run.field.map(t => t.id)).size !== 16 ||
        !run.field.some(t => t.id === run.team) || !run.best || typeof run.best !== 'object' || Array.isArray(run.best) ||
        Object.entries(run.best).some(([name, wins]) => !CUP_NATIONS.includes(name) || !Number.isInteger(wins) || wins < 0 || wins > 4)) return null;
    return cupBoard(run) ? run : null;
  } catch { return null; }
}

// The shared map renders the draw as tiles in bracket order. Pairs form
// half-rows, then full rows, then halves of the board. Colours mark slots.
const palette = ['#1d4ed8', '#047857', '#be123c', '#7c3aed', '#b45309', '#0369a1', '#be185d', '#4d7c0f'];
export function cupMap(field: ImperialismTeam[]): ConquestMapSport {
  const regions = field.map(({ id, name }, i) => {
    const x = i % 4 * 64, y = Math.floor(i / 4) * 38;
    return { id, name, labelX: x + 32, labelY: y + 19, path: `M${x} ${y}L${x + 64} ${y}L${x + 64} ${y + 38}L${x} ${y + 38}Z` };
  });
  const adjacency = Object.fromEntries(regions.map(r => [r.id, regions.filter(t =>
    Math.abs(t.labelX - r.labelX) / 64 + Math.abs(t.labelY - r.labelY) / 38 === 1).map(t => t.id)]));
  return { key: 'soccer-cup', regions, adjacency, regionNoun: 'nation', viewBox: { width: 256, height: 152 },
    teams: field.map((t, i) => ({ ...t, color: palette[i % palette.length] })) };
}
