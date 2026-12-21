import { keyedRng } from '../keyedRng';
import type { Job } from '../careerWorld/format';
import { fixtures, scout, strength, type Edition, type Match } from './years';
import { indexes, response, scenes, type Skill } from './scenarios';

export interface Lineup {
  xi: string[];
  captain: string;
  role: Skill;
  training: Skill;
}
export interface Sheet extends Lineup {
  calls: Skill[];
  adjustment?: Skill;
}
export interface Campaign {
  version: 1;
  name: string;
  side: string;
  year: number;
  seed: string;
  job: Job;
  games: Sheet[];
}

export const clock = [12, 28, 44, 56, 73, 89];
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)));
export const points = (a: number, b: number, kicks?: number[] | null) => a === b
  ? kicks ? (kicks[0] > kicks[1] ? 2 : 0) : 1 : a > b ? 2 : 0;
export function defaultLineup(m: Match): Lineup {
  return { xi: [...m.xi], captain: m.xi.includes(m.captain) ? m.captain : m.xi[0], role: 1, training: 0 };
}

export function validCampaign(c: Campaign, year: number, job: Job, data: Edition) {
  if (!c || c.version !== 1 || c.job !== job || c.year !== year || typeof c.name !== 'string' || !c.name.trim()
    || c.name.length > 28 || typeof c.seed !== 'string' || !c.seed || !Array.isArray(c.games)) return false;
  const matches = fixtures(data, c.side);
  const pool = new Set(matches.flatMap(m => m.xi));
  const keepers = new Set(matches.map(m => m.xi[0]));
  return matches.length > 0 && c.games.length <= matches.length && c.games.every((g, i) =>
    g && Array.isArray(g.xi) && g.xi.length === matches[i].xi.length && new Set(g.xi).size === g.xi.length
    && g.xi.every((n, slot) => pool.has(n) && keepers.has(n) === (slot === 0)
      && (job === 'manager' || matches[i].xi[slot] === n))
    && g.xi.includes(g.captain) && (job === 'manager' || g.captain === matches[i].captain)
    && indexes.includes(g.training) && indexes.includes(g.role)
    && Array.isArray(g.calls) && g.calls.every(n => indexes.includes(n)) && g.calls.length <= clock.length
    && (i === c.games.length - 1 || g.calls.length === clock.length)
    && (g.calls.length < 3 ? g.adjustment === undefined : g.calls.length === 3 && g.adjustment === undefined || indexes.includes(g.adjustment!)));
}

function sequence(seed: string) {
  const rng = keyedRng(seed);
  const bag = [...scenes];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag.slice(0, clock.length);
}

export function ratings(c: Campaign, count: number, training?: Skill) {
  const sessions = c.games.slice(0, count).map(g => g.training);
  if (training !== undefined) sessions.push(training);
  return indexes.map(i => {
    const rank = sessions.filter(s => s === i).length;
    return { rank, rating: Math.min(97, 73 + rank * 6), trait: rank >= 2 };
  });
}

export function gameReport(c: Campaign, data: Edition, index: number) {
  const schedule = fixtures(data, c.side);
  const match = schedule[index];
  const sheet = c.games[index];
  const roster = scout(schedule);
  const own = strength(schedule);
  const away = strength(fixtures(data, match.opponent));
  const players = sheet.xi.map(name => roster.find(p => p.name === name)!);
  const captain = players.find(p => p.name === sheet.captain)!;
  const managed = c.job === 'manager';
  const cohesion = players.filter(p => match.xi.includes(p.name)).length;
  const squad = managed ? Math.round(players.reduce((sum, p) => sum + p.rating - 78, 0) / players.length)
    + (captain.captain ? 2 : 0) - (players.length - cohesion) : 0;
  const levels = ratings(c, index, sheet.training);
  const seed = [c.seed, c.year, c.side, index].join('|');
  const moments = sequence(seed);
  let ours = 0, theirs = 0, energy = 94, reads = 0, goals = 0, assists = 0, stops = 0, momentum = 0;
  function preview(step: number, call: Skill) {
    const scene = moments[step];
    const lead = ours - theirs;
    const late = step >= 4;
    const tactic = step >= 3 ? sheet.adjustment ?? sheet.role : sheet.role;
    const matched = call === scene.best;
    const ability = levels[call];
    const effect = (ability.rating - 73) / 2 + (tactic === call ? 5 : 0);
    const swing = (own - away) * 0.42 + squad + momentum / 2 - Math.max(0, 52 - energy) * 0.35;
    const attack = clamp([30, 20, 9][call] + swing + (matched ? 11 : -3) + effect
      + (call === 0 && ability.trait ? 6 : 0) + (late && lead > 0 ? 3 : 0) - scene.danger / 3, 3, 72);
    const concede = clamp([23, 14, 8][call] + scene.danger - swing - (matched ? 8 : 0) - effect / 2
      - (call === 2 && ability.trait ? 5 : 0) + (late && lead > 0 ? 5 : 0), 3, 58);
    const drain = [19, 7, 12][call] - (call === 1 && ability.trait ? 5 : 0);
    return { call, attack, concede, drain, matched, title: scene[c.job][call] };
  }
  const log = sheet.calls.map((call, step) => {
    const shot = preview(step, call);
    const rng = keyedRng(seed + '|play|' + step);
    const scored = rng() * 100 < shot.attack;
    const allowed = rng() * 100 < shot.concede;
    const personal = !managed && call !== 2 && rng() < (shot.matched ? 0.8 : 0.46);
    const finishers = players.slice(1);
    const scorer = finishers[Math.floor(rng() * finishers.length)].name;
    const hero = scored && personal && call === 0;
    const assist = scored && personal && call === 1;
    const stop = !allowed && call === 2 && shot.matched;
    if (hero) goals++;
    if (assist) assists++;
    if (stop) stops++;
    if (shot.matched) reads++;
    ours += Number(scored);
    theirs += Number(allowed);
    energy = clamp(energy - shot.drain + (step === 2 ? 22 : 0), 0, 100);
    momentum = clamp(momentum + (shot.matched ? 3 : -2) + (Number(scored) - Number(allowed)) * 3, -10, 10);
    const goal = scored ? (hero ? c.name : scorer) + ' scores' + (assist ? ' from your pass.' : '.') : '';
    const against = allowed ? match.opponent + ' score.' : stop ? 'The danger is cleared.' : '';
    return { ...shot, minute: clock[step], ours, theirs, detail: [response(c.job, call, shot.matched), goal, against].filter(Boolean).join(' ') };
  });
  const complete = sheet.calls.length === clock.length;
  const next = moments[sheet.calls.length];
  const options = complete ? [] : indexes.map(i => preview(sheet.calls.length, i));
  const target = points(match.ours, match.theirs, match.kicks);
  const knockout = /^(Round of 16|Quarter-final|Semi-final|Match for third place|Final)$/.test(match.stage);
  const tied = complete && knockout && ours === theirs;
  // A simplified decider lets the historical itinerary stand regardless of the result.
  const decider = tied ? (keyedRng(seed + '|tie')() < (0.44 + reads * 0.02) ? [5, 4] : [4, 5]) : null;
  const result = points(ours, theirs, decider);
  const grade = Math.round(Math.min(10, 5 + 0.48 * reads + result * 0.65 + 0.25 * (goals + assists + stops)) * 10) / 10;
  return { match, ours, theirs, log, levels, energy, reads, goals, assists, stops, momentum, grade, squad,
    complete, next, options, decider, result, target, own, away, interval: sheet.calls.length === 3 && sheet.adjustment === undefined };
}

// The saved choices are the source of truth. Reopening a match reproduces the
// score without consuming random draws or crediting goals a second time.
export function campaignTable(c: Campaign, data: Edition) {
  const schedule = fixtures(data, c.side);
  const reports = c.games.map((_, i) => gameReport(c, data, i));
  const played = reports.filter(r => r.complete);
  const live = reports.find(r => !r.complete);
  const total = (read: (g: ReturnType<typeof gameReport>) => number) => played.reduce((n, r) => n + read(r), 0);
  return { schedule, played, live, finished: schedule.length === played.length, score: total(r => r.result),
    target: total(r => r.target), wins: total(r => Number(r.result === 2)), goals: total(r => r.goals),
    assists: total(r => r.assists), stops: total(r => r.stops), reads: total(r => r.reads),
    difference: total(r => r.ours - r.theirs), historicDifference: total(r => r.match.ours - r.match.theirs) };
}
