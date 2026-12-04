import {
  OFF_BOARD, openPortal, openTrail, runTrailWeek, sanitizeTrail,
  type ProgramPitchContext, type RecruitingSchool, type RecruitingSport, type RecruitingTrail,
  type RosterMan, type TrailAction, type TrailRecruit, type TrailWeek, type TrailWeekResult,
} from './collegeRecruiting';
import { keyedRng } from './keyedRng';

export interface CollegeRecruitingCycle {
  version: 1;
  seed: string;
  highSchool: RecruitingTrail;
  portal: RecruitingTrail | null;
  retained: string[];
  lost: string[];
  lastWeek: TrailWeekResult | null;
}

type GenName = (rng: () => number) => string;

function trailDeps(seed: string, season: number, board: 'hs' | 'portal', genName: GenName) {
  let nextId = 0;
  return {
    rng: keyedRng(`${seed}:${board}:opening`),
    genName,
    newId: () => `recruit-${season}-${board}-${nextId++}`,
  };
}

export function createCollegeRecruiting(
  sport: RecruitingSport, schools: RecruitingSchool[], context: ProgramPitchContext,
  season: number, seed: string, genName: GenName,
): CollegeRecruitingCycle {
  const highSchool = openTrail(sport, schools, context, season, trailDeps(seed, season, 'hs', genName));
  return { version: 1, seed, highSchool, portal: null, retained: [], lost: [], lastWeek: null };
}

export function advanceCollegeRecruiting(
  sport: RecruitingSport, cycle: CollegeRecruitingCycle, actions: TrailAction[], context: ProgramPitchContext,
  game: TrailWeek, schools: RecruitingSchool[],
): CollegeRecruitingCycle | null {
  const current = cycle.portal ?? cycle.highSchool;
  if (current.done || current.sport !== sport.sport || current.mySchool !== context.schoolId) return null;
  const trail = structuredClone(current);
  const rng = keyedRng(`${cycle.seed}:${trail.phase}:${trail.week}`);
  const lastWeek = runTrailWeek(sport, trail, actions, context, game, schools, rng);
  return cycle.portal ? { ...cycle, portal: trail, lastWeek } : { ...cycle, highSchool: trail, lastWeek };
}

export function beginCollegePortal(
  sport: RecruitingSport, cycle: CollegeRecruitingCycle, roster: RosterMan[], retainIds: string[],
  schools: RecruitingSchool[], context: ProgramPitchContext, genName: GenName,
): CollegeRecruitingCycle | null {
  const high = cycle.highSchool;
  if (!high.done || cycle.portal || high.sport !== sport.sport || high.mySchool !== context.schoolId) return null;
  const window = openPortal(sport, roster, retainIds, schools, { ...context, nilPot: high.nilLeft },
    high.season, trailDeps(cycle.seed, high.season, 'portal', genName));
  return { ...cycle, portal: window.trail, retained: window.retained, lost: window.lost.map(player => player.id), lastWeek: null };
}

export interface CollegeTrailSigning {
  source: 'highSchool' | 'portal';
  player: TrailRecruit;
}

export function finishCollegeRecruiting(cycle: CollegeRecruitingCycle) {
  if (!cycle.highSchool.done || !cycle.portal?.done) return null;
  const signings: CollegeTrailSigning[] = [];
  for (const [source, trail] of [['highSchool', cycle.highSchool], ['portal', cycle.portal]] as const) {
    for (const player of trail.recruits) {
      if (player.signedWith && player.signedWith !== OFF_BOARD) signings.push({ source, player });
    }
  }
  return { signings, paid: cycle.highSchool.nilPaid + cycle.portal.nilPaid, budgetLeft: cycle.portal.nilLeft };
}

function reportIsValid(raw: unknown): raw is TrailWeekResult | null {
  if (raw === null) return true;
  if (typeof raw !== 'object' || !raw) return false;
  const { spent, refused, notes } = raw as TrailWeekResult;
  return Number.isSafeInteger(spent) && spent >= 0 && Number.isSafeInteger(refused) && refused >= 0
    && Array.isArray(notes) && notes.every(note => typeof note === 'string');
}

const idsAreValid = (raw: unknown): raw is string[] => Array.isArray(raw)
  && raw.every(id => typeof id === 'string' && id.length > 0) && new Set(raw).size === raw.length;

export function readCollegeRecruiting(raw: unknown, sport: RecruitingSport, schoolId: string, season: number): CollegeRecruitingCycle | null {
  if (!raw || typeof raw !== 'object') return null;
  const cycle = raw as CollegeRecruitingCycle;
  if (cycle.version !== 1 || typeof cycle.seed !== 'string' || !cycle.seed || cycle.seed.length > 120
    || !idsAreValid(cycle.retained) || !idsAreValid(cycle.lost) || !reportIsValid(cycle.lastWeek)) return null;
  if (cycle.retained.length > sport.retainSlots || cycle.retained.some(id => cycle.lost.includes(id))) return null;
  const highSchool = sanitizeTrail(cycle.highSchool, sport);
  if (!highSchool || highSchool.phase !== 'hs' || highSchool.mySchool !== schoolId || highSchool.season !== season) return null;
  const portal = cycle.portal === null ? null : sanitizeTrail(cycle.portal, sport);
  if (portal) {
    const reserved = portal.done ? portal.nilPaid : portal.recruits.reduce((total, player) => total + player.nilOffer, 0);
    if (!highSchool.done || portal.phase !== 'portal' || portal.mySchool !== schoolId || portal.season !== season
      || portal.nilLeft + reserved !== highSchool.nilLeft) return null;
  } else if (cycle.portal !== null || cycle.retained.length || cycle.lost.length) return null;
  if (highSchool.recruits.some(player => !sport.positions.includes(player.pos))
    || portal?.recruits.some(player => !sport.portalPositions.includes(player.pos))) return null;
  return { ...cycle, highSchool, portal };
}
