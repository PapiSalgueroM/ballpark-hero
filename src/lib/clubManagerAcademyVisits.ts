import type { Academy, CareerState, Prospect, Scout } from './clubManager';
import { restoreAcademyPath } from './clubManagerAcademyPath';
import { restoreYouthTeam, YOUTH_MATCHES } from './clubManagerYouthTeam';
import { restoreMentoring } from './clubManagerMentoring';
import { academySpend, booksOf, signingSpend, validAcademyFee } from './clubManagerFinances';
import { ALL_POSITIONS } from './positionFit';
import { plainCopy, recordWorldRosterTransfer, worldRosterView } from './clubManagerWorldRoster';

// A midseason appointment rebuilds the destination from its fixtures.
// Keep only the club's academy. Never restore a saved copy of its senior
// roster, budget or other clubs' results over transfers made since leaving.
export interface AcademyVisit {
  club: string;
  season: number;
  era: string;
  startYear: number;
  academy: Academy;
  graduates: number;
  youthSpend: number;
  academySpend?: number;
  academySignings?: number;
}

const whole = (x: number, lo: number, hi: number) => Number.isSafeInteger(x) && x >= lo && x <= hi;
const name = (x: string) => typeof x === 'string' && x.length > 0 && x.length <= 200;
function validScout(s: Scout) {
  return s && name(s.id) && name(s.name) && whole(s.judgement, 1, 5) && whole(s.network, 1, 5)
    && Number.isFinite(s.fee) && s.fee >= 0 && whole(s.weeksLeft, 0, 32) && whole(s.found, 0, 32)
    && [s.regionId, s.regionFlag, s.regionName].every(v => typeof v === 'string');
}
function validKid(p: Prospect, season: number) {
  return p && name(p.id) && name(p.name) && name(p.source) && typeof p.flag === 'string'
    && whole(p.age, 1, 99) && whole(p.season, 1, season) && ALL_POSITIONS.includes(p.position)
    && whole(p.rating, 1, 99) && whole(p.potential, p.rating, 99)
    && whole(p.lowGuess, 1, 99) && whole(p.highGuess, p.lowGuess, 99) && Number.isFinite(p.fee) && p.fee >= 0;
}
function eligible(v: AcademyVisit, c: CareerState) {
  if (!v || !name(v.club) || v.season !== c.season || v.era !== c.eraId || v.startYear !== c.startYear
    || !whole(v.graduates, 0, 10000) || !whole(v.youthSpend, 0, 63)
    || (v.academySignings !== undefined && !validAcademyFee(v.academySignings))
    || (v.academySpend !== undefined && !whole(v.academySpend, 1, Number.MAX_SAFE_INTEGER))) return false;
  const a = v.academy;
  return a && (!v.youthSpend || !!a.youthTeam) && [a.coaching, a.recruitment, a.facilities].every(n => whole(n, 1, 20))
    && whole(a.lastIntakeSeason, 0, c.season)
    && Array.isArray(a.scouts) && a.scouts.length <= 3 && a.scouts.every(validScout)
    && Array.isArray(a.candidates) && a.candidates.every(validScout)
    && Array.isArray(a.prospects) && a.prospects.every(p => validKid(p, c.season))
    && new Set(a.prospects.map(p => p.id)).size === a.prospects.length
    && (!a.youthTeam || a.youthTeam.club === v.club)
    && (!a.familyTrial || (a.familyTrial.club === v.club && name(a.familyTrial.name) && name(a.familyTrial.parent)))
    && a.prospects.every(p => !p.academyPath || p.academyPath.club === v.club);
}

function visitsOf(c: CareerState) {
  if (!Array.isArray(c.academyVisits)) return [];
  const known = new Set(Array.isArray(c.careerStats?.clubsManaged) ? c.careerStats.clubsManaged : []);
  const rows = c.academyVisits.filter(v => eligible(v, c) && v.club !== c.clubName && known.has(v.club));
  const seen = new Set<string>(), repeated = new Set<string>();
  for (const v of rows) {
    if (seen.has(v.club)) repeated.add(v.club);
    seen.add(v.club);
  }
  return rows.filter(v => !repeated.has(v.club));
}

export function restoreAcademyVisits(c: CareerState) {
  if (c.academyVisits === undefined) return;
  const visits = visitsOf(c);
  if (visits.length) c.academyVisits = visits;
  else delete c.academyVisits;
}

// Older careers can have a new graduate without an ownership row. Register
// only an actual promoted player of this club with no competing identity.
export function rememberGraduates(c: CareerState): CareerState {
  if (c.customClub || (c.inSeasonRatings === true && c.worldRatingSeason === c.season)) return c;
  let next = c;
  for (const p of c.squad) {
    if (!p.academyGrad || !p.academyPath?.promoted || p.academyPath.club !== c.clubName
      || p.worldRosterKey || p.onLoan || p.name !== p.academyPath.name) continue;
    const world = worldRosterView(next);
    if ((next.worldRoster && !world) || world?.records.some(r => r.player.name === p.name || r.origin.name === p.name)
      || c.squad.some(other => other !== p && (other.id === p.id || other.name === p.name))) continue;
    next = recordWorldRosterTransfer(next, { kind: 'snapshot', player: p, from: c.clubName, to: c.clubName });
  }
  return next;
}

export function exchangeAcademies(from: CareerState, to: CareerState, intake?: (club: string, academy: Academy) => void) {
  const summer = !!intake;
  if (to.season !== from.season + Number(summer) || to.eraId !== from.eraId || to.startYear !== from.startYear
    || (!summer && to.clubName === from.clubName)) return;
  const visits = visitsOf(from);
  const saved = visits.find(v => v.club === to.clubName);
  const carry = visits.filter(v => v.club !== to.clubName);
  if (from.clubName !== to.clubName && !from.customClub && from.academy) {
    const a = from.academy;
    const s = booksOf(from).season;
    const paid = academySpend(s), signings = signingSpend(s);
    const departing = { club: from.clubName, season: from.season, era: from.eraId, startYear: from.startYear,
      academy: a, graduates: from.academyGraduates ?? 0, youthSpend: s.youthProgramme ?? 0,
      ...(paid && { academySpend: paid }), ...(signings && { academySignings: signings }) };
    if (eligible(departing, from) && (a.prospects.length || a.scouts.length || a.months?.length
      || a.youthTeam || a.mentoring || a.familyTrial || departing.graduates || paid || signings)) carry.push(departing);
  }
  if (carry.length) {
    to.academyVisits = plainCopy(carry);
    if (intake) for (const row of to.academyVisits) {
      const a = row.academy;
      // Advance last year's academy once, with no spending, extra sessions
      // or fictitious youth appearances during the manager's absence.
      delete a.familyTrial;
      delete a.mentoring;
      if (a.youthTeam?.campaign && a.youthTeam.campaign.fixtures.length < YOUTH_MATCHES) delete a.youthTeam.campaign;
      intake(row.club, a);
      row.season = to.season;
      row.youthSpend = 0;
      delete row.academySpend;
      delete row.academySignings;
    }
  } else delete to.academyVisits;
  if (!saved || to.customClub) return;
  to.academy = plainCopy(saved.academy);
  if (summer || to.transferWindow !== 'summer') delete to.academy.familyTrial;
  if (summer) {
    delete to.academy.mentoring;
    if (to.academy.youthTeam?.campaign && to.academy.youthTeam.campaign.fixtures.length < YOUTH_MATCHES) delete to.academy.youthTeam.campaign;
  }
  to.academyGraduates = saved.graduates;
  restoreYouthTeam(to);
  if (!summer) restoreAcademyPath(to);
  restoreMentoring(to);
  if (summer) return;
  // Only recover spending missing from the replayed ledger. A scout's
  // remaining time cannot tell us the fee a manager paid on an older save.
  const books = booksOf(to);
  const youth = Math.max(0, saved.youthSpend - (books.season.youthProgramme ?? 0));
  const academy = Math.max(0, (saved.academySpend ?? 0) - academySpend(books.season));
  const signings = Math.max(0, (saved.academySignings ?? 0) - signingSpend(books.season));
  if (youth || academy || signings) {
    const season = { ...books.season };
    if (youth) season.youthProgramme = saved.youthSpend;
    if (academy) season.academySpend = saved.academySpend;
    if (signings) season.academySignings = saved.academySignings;
    to.books = { ...books, season };
    to.budget = Math.max(0, Math.round((to.budget - youth - academy - signings) * 100) / 100);
  }
}
