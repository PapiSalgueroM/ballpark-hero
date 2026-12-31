import type { Academy, CareerState, Prospect, Scout } from './clubManager';
import type { Position } from '@/types/game';
import { ALL_POSITIONS } from './positionFit';
import { keyedRng } from './keyedRng';
import type { CalDate } from './calDate';

// These are first-team training sessions for kids already on our books.
// They neither register a senior player nor count as match appearances.
export interface AcademyPath {
  prospectId: string;
  name: string;
  club: string;
  firstRating: number;
  minutes: number;
  matches: number;
  matchGrowth: number;
  trial?: { sessions: number; season: number };
  promoted?: { season: number; rating: number };
}

export interface ScoutMonth {
  month: number;
  year: number;
  scoutId: string;
  scout: string;
  country: string;
  role?: Position;
  rounds: number;
  missed: number;
  status: 'away' | 'home' | 'recalled';
  finds: { id: string; name: string; position: Position; displaced?: string }[];
}

const number = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
const text = (s: string) => typeof s === 'string' && s.length > 0 && s.length <= 200;
const roleOk = (p?: Position) => p === undefined || ALL_POSITIONS.includes(p);

function validMonth(m: ScoutMonth) {
  return m && number(m.month, 1, 12) && number(m.year, 1900, 9999) && text(m.scoutId)
    && text(m.scout) && text(m.country) && roleOk(m.role) && number(m.rounds, 1, 32)
    && number(m.missed, 0, m.rounds) && ['away', 'home', 'recalled'].includes(m.status)
    && Array.isArray(m.finds) && m.finds.length + m.missed <= m.rounds
    && m.finds.every(p => p && text(p.id) && text(p.name) && ALL_POSITIONS.includes(p.position)
      && (p.displaced === undefined || text(p.displaced)));
}

function validPath(path: AcademyPath, name: string) {
  return path && text(path.prospectId) && text(path.club) && path.name === name
    && number(path.firstRating, 1, 99) && number(path.matches, 0, 500)
    && path.minutes === path.matches * 90 && number(path.matchGrowth, 0, path.matches)
    && (!path.trial || (number(path.trial.sessions, 0, 2) && number(path.trial.season, 1, 1000)));
}

export function restoreAcademyPath(c: CareerState) {
  const a = c.academy;
  if (!a || !Array.isArray(a.prospects)) return;
  const cuts = a.intakeCuts;
  if (cuts !== undefined && (!cuts || cuts.season !== c.season || !Array.isArray(cuts.names)
    || !number(cuts.names.length, 1, 4) || !cuts.names.every(text))) delete a.intakeCuts;
  if (a.months !== undefined) {
    if (Array.isArray(a.months)) a.months = a.months.filter(validMonth).slice(0, 36);
    else delete a.months;
  }
  for (const scout of Array.isArray(a.scouts) ? a.scouts : []) if (scout && !roleOk(scout.targetRole)) delete scout.targetRole;
  let held = false, training = false;
  for (const p of a.prospects) {
    if (!p) continue;
    expireTrial(p);
    const path = p.academyPath;
    if (path && (!validPath(path, p.name) || path.prospectId !== p.id || path.club !== c.clubName
      || path.promoted || (path.trial && (path.trial.season > c.season || (training && path.trial.sessions < 2))))) {
      delete p.academyPath;
    }
    if (inTraining(p)) training = true;
    if (p.heldThrough !== undefined) {
      if (held || p.heldThrough !== c.season + 1 || p.age >= 21) delete p.heldThrough;
      else held = true;
    }
  }
  for (const player of c.squad) {
    const path = player.academyPath;
    if (path && (!validPath(path, player.name) || !path.promoted || !number(path.promoted.season, 1, c.season)
      || !number(path.promoted.rating, 1, 99))) delete player.academyPath;
  }
}

export function pathFor(p: Prospect, club: string): AcademyPath {
  return p.academyPath ?? { prospectId: p.id, name: p.name, club, firstRating: p.rating,
    minutes: 0, matches: 0, matchGrowth: 0 };
}

// Each selected player starts the whole 90 in this six-round competition.
// Do not extrapolate from a campaign or from rounds played before tracking.
export function recordYouthStart(p: Prospect, club: string, gain: number) {
  const path = pathFor(p, club);
  p.academyPath = { ...path, minutes: path.minutes + 90, matches: path.matches + 1, matchGrowth: path.matchGrowth + gain };
}

// A completed assessment stays on file. A player who has aged out
// cannot occupy a training spot or earn a second opinion next season.
function expireTrial(p: Prospect) {
  const path = p.academyPath;
  if (p.age >= 21 && path?.trial && path.trial.sessions < 2) delete path.trial;
}

export function inTraining(p: Prospect) {
  const trial = p.academyPath?.trial;
  return p.age < 21 && !!trial && trial.sessions < 2;
}

export function tickAcademyTrial(a: Academy) {
  const p = a.prospects.find(inTraining);
  const trial = p?.academyPath?.trial;
  if (!p || !trial) return;
  trial.sessions++;
  if (trial.sessions !== 2) return;
  // A second opinion can tighten the estimate, never lower the actual ceiling.
  const spread = a.coaching >= 14 ? 3 : 5;
  p.lowGuess = Math.max(p.lowGuess, p.potential - spread);
  p.highGuess = Math.min(p.highGuess, p.potential + spread);
}

export type ProspectPlan = 'trial' | 'hold' | 'unlock';
export function planProspect(c: CareerState, kid: Prospect, action: ProspectPlan): CareerState | null {
  const a = c.academy;
  if (!a || c.live || c.pendingSummary || c.sacked || c.retired || c.wilderness || c.pendingMove
    || !a.prospects.includes(kid) || a.prospects.filter(p => p.id === kid.id).length !== 1) return null;
  const next = { ...kid };
  if (action === 'trial') {
    if (kid.age >= 21 || kid.academyPath?.trial || a.prospects.some(inTraining)) return null;
    next.academyPath = { ...pathFor(kid, c.clubName), trial: { sessions: 0, season: c.season } };
  } else if (action === 'hold') {
    if (kid.age >= 20 || a.prospects.some(p => p.heldThrough)) return null;
    next.heldThrough = c.season + 1;
  } else if (action === 'unlock' && kid.heldThrough === c.season + 1) delete next.heldThrough;
  else return null;
  return { ...c, academy: { ...a, prospects: a.prospects.map(p => p === kid ? next : p) } };
}

// Include the new candidate. As before, equal grades lose the earliest spot.
export function nextOut(a: Academy) {
  let out: Prospect | undefined;
  for (const p of a.prospects) {
    if (p.heldThrough || inTraining(p)) continue;
    if (!out || p.highGuess < out.highGuess) out = p;
  }
  return out;
}

export function startIntake(a: Academy, season: number) {
  for (const p of a.prospects) {
    if (p.season < season) p.age++;
    expireTrial(p);
  }
}

export function finishIntake(a: Academy, season: number) {
  for (const p of a.prospects) if (p.heldThrough && p.heldThrough <= season) delete p.heldThrough;
}

// A narrower search can miss a lead. Use the trip's own roll, never draw from
// the fixture stream or use a wall-clock player ID to decide the outcome.
export function scoutLead(s: Scout, p: Prospect, date: CalDate, club: string) {
  if (!s.targetRole || p.position === s.targetRole) return true;
  const chance = 0.54 + s.network * 0.055;
  if (keyedRng([club, s.regionId, s.name, date.y, date.m, date.d, s.weeksLeft, 'focus'].join('|'))() >= chance) return false;
  p.position = s.targetRole;
  return true;
}

export function logScouting(a: Academy, scout: Scout, date: CalDate, lead?: Prospect, displaced?: Prospect, missed = false) {
  const months = a.months ??= [];
  const earlier = months.find(m => m.scoutId === scout.id && m.year === date.y && m.month === date.m && m.status === 'away');
  const row: ScoutMonth = earlier ?? {
    scoutId: scout.id, scout: scout.name, country: scout.regionName, role: scout.targetRole,
    year: date.y, month: date.m, rounds: 0, missed: 0, finds: [], status: 'away',
  };
  row.rounds++;
  if (missed) row.missed++;
  if (lead) row.finds.push({ id: lead.id, name: lead.name, position: lead.position, displaced: displaced?.name });
  if (scout.weeksLeft <= 0) row.status = 'home';
  if (!earlier) {
    months.unshift(row);
    if (months.length > 36) months.length = 36;
  }
}
