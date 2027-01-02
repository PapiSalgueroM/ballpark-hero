import { DEFAULT_ERA_ID, isAvailable, uclParticipant, uclProgressRank, worldYear, type CareerState, type CalendarEntry, type CMPlayer } from './clubManager';
import { UCL_LEAGUE } from './uclLeaguePhase';
import { trainingStatus } from './clubManagerTrainingHistory';

export const UCL_SQUAD_CAP = 25;
const NEW_KNOCKOUT_NAMES = 3;

type Phase = 'league' | 'knockout';
export interface UclRegistration {
  v: 1;
  club: string;
  season: number;
  draw: number;
  phase: Phase;
  ids: string[];
  youth?: string[];
  /** Manager opted in to counting only the training seasons on file. */
  recordedLimits?: true;
  locked?: true;
  leagueIds?: string[];
}

export const canRegisterUcl = (c: CareerState) => ((c.eraId ?? DEFAULT_ERA_ID) === DEFAULT_ERA_ID
    || (c.historicalEuropeanLists === 1 && c.europeanSeasonRules === true && worldYear(c) >= 2024))
  && c.worldComps?.ucl?.f === 'l36' && uclParticipant(c);
function phaseOf(c: CareerState): Phase {
  const draw = c.worldComps?.ucl;
  return draw?.mine?.[UCL_LEAGUE.games - 1] || (c.historicalEuropeanLists === 1 && (draw?.seen ?? 0) >= UCL_LEAGUE.games)
    ? 'knockout' : 'league';
}
function validIds(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= UCL_SQUAD_CAP
    && Array.from(ids).every(validId) && new Set(ids).size === ids.length;
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0;
}

function belongsToDraw(c: CareerState, sheet: UclRegistration | undefined): sheet is UclRegistration {
  return !!sheet && sheet.club === c.clubName && sheet.season === c.season
    && sheet.draw === c.worldComps?.ucl?.seed && canRegisterUcl(c);
}

function readSheet(c: CareerState): UclRegistration | null {
  const sheet = c.uclRegistration;
  return sheet?.v === 1 && belongsToDraw(c, sheet) && (sheet.phase === 'league' || sheet.phase === 'knockout')
    && (sheet.locked === undefined || sheet.locked === true)
    && (sheet.recordedLimits === undefined || sheet.recordedLimits === true)
    && (sheet.leagueIds === undefined || validIds(sheet.leagueIds)) && validIds(sheet.ids)
    && (sheet.youth === undefined || (Array.isArray(sheet.youth) && sheet.youth.length <= 30
      && new Set(sheet.youth).size === sheet.youth.length
      && Array.from(sheet.youth).every(id => validId(id) && !sheet.ids.includes(id)))) ? sheet : null;
}

// Only a confirmed list admits extra players. A departure, recall, missing
// history or reused ID must never confer eligibility on a replacement.
function youthList(c: CareerState, senior: string[], submitted?: string[]): string[] {
  return c.squad.filter(p => !senior.includes(p.id) && (!submitted || submitted.includes(p.id))
    && trainingStatus(c, p).youth).map(p => p.id);
}

export function uclMatchIds(c: CareerState, entry: CalendarEntry): string[] | undefined {
  if (entry.type !== 'uclNight' || entry.night?.k !== 'ucl' || !belongsToDraw(c, c.uclRegistration)) return undefined;
  // Undefined means automatic selection. An unreadable list for this
  // draw must never reopen the full squad, even in Quick Sim.
  const sheet = readSheet(c);
  return sheet ? [...sheet.ids, ...youthList(c, sheet.ids, sheet.youth ?? [])] : [];
}

/** Recover only unambiguous places. Keep the original lock, knockout
 * baseline and departed names. Never replace a missing name with a new
 * signing or overwrite a newer format. The manager must confirm first. */
export function repairUclList(c: CareerState): CareerState | null {
  const sheet = c.uclRegistration;
  if (!belongsToDraw(c, sheet) || sheet.v !== 1 || readSheet(c) || c.live || c.sacked
    || !uclProgressRank(c).alive || !Array.isArray(sheet.ids)
    || sheet.ids.some(id => id != null && typeof id !== 'string')) return null;
  const ids = [...new Set(sheet.ids.filter(validId))];
  const next = { ...c, uclRegistration: { ...sheet, ids } };
  return readSheet(next) ? next : null;
}

/** Called on a real managed kickoff, including Quick Sim. Domestic matches never close the window. */
export function lockUclList(c: CareerState, entry: CalendarEntry): string[] | undefined {
  const ids = uclMatchIds(c, entry);
  if (!ids?.length) return ids;
  const sheet = c.uclRegistration!;
  const phase = entry.night!.n >= UCL_LEAGUE.games ? 'knockout' : 'league';
  if (!sheet.locked || phase !== sheet.phase) c.uclRegistration = {
    ...sheet, ...(phase !== sheet.phase ? { leagueIds: [...sheet.ids] } : {}), phase, locked: true,
  };
  return [...ids];
}

/** Preserve the complete career roster in storage. This is only the team sheet for one fixture. */
export function uclMatchSelection(c: CareerState, ids?: string[]): CareerState {
  return Array.isArray(ids) ? { ...c, squad: c.squad.filter(p => ids.includes(p.id)) } : c;
}

function byPriority(c: CareerState, a: CMPlayer, b: CMPlayer) {
  return Number(isAvailable(b)) - Number(isAvailable(a))
    || Number(c.xiIds.includes(b.id)) - Number(c.xiIds.includes(a.id))
    || b.rating - a.rating || b.fitness - a.fitness || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function requirements(c: CareerState) {
  const keepers = c.squad.filter(p => p.position === 'GK');
  return {
    fit: Math.min(11, c.squad.filter(isAvailable).length),
    keepers: Math.min(2, keepers.length),
    fitKeeper: keepers.some(isAvailable),
  };
}

function coverage(c: CareerState, ids: string[]) {
  const listed = c.squad.filter(p => ids.includes(p.id));
  const fit = listed.filter(isAvailable);
  const keepers = listed.filter(p => p.position === 'GK');
  return { listed, fit, keepers, fitKeeper: keepers.some(isAvailable) };
}

export const UCL_COVER_NOTICE = 'Your European list needs available cover. Open Cups, choose Champions League, then review your European squad list before kickoff.';
export function uclNeedsCover(c: CareerState, ids?: string[]): boolean {
  if (!ids) return false;
  if (!ids.length) return true;
  const have = coverage(c, ids), need = requirements(c);
  return have.fit.length < need.fit || (need.fitKeeper && !have.fitKeeper);
}

function initialSelection(c: CareerState): string[] {
  const all = [...c.squad].sort((a, b) => byPriority(c, a, b));
  const ranked = all.filter(p => !trainingStatus(c, p).youth);
  const keepers = [...ranked, ...all.filter(p => !ranked.includes(p))].filter(p => p.position === 'GK').slice(0, 2);
  return [...new Set([...keepers, ...ranked].map(p => p.id))].slice(0, UCL_SQUAD_CAP);
}

/** 2026/27 UCL 31.04-08. The cap applies to the selected senior list
 * alone. No nationality shortcut and no credit for extra List B names. */
export function uclRecordedPlaces(c: CareerState, ids: readonly string[]) {
  const selected = new Set(ids);
  let club = 0, association = 0, unknown = 0;
  for (const p of c.squad) {
    if (!selected.has(p.id)) continue;
    selected.delete(p.id);
    const status = trainingStatus(c, p);
    if (status.club >= 3) club++;
    else if (status.association >= 3) association++;
    else if (!status.years.length) unknown++;
  }
  const reserved = Math.min(8, club + Math.min(4, association));
  return { club, association, unknown, reserved, limit: UCL_SQUAD_CAP - 8 + reserved };
}

/** Smallest emergency change. A fit replacement keeper also counts toward the eleven. */
function emergencyCover(c: CareerState, ids: string[], youth: string[]): string[] {
  const need = requirements(c);
  const selected = coverage(c, [...ids, ...youth]);
  const free = c.squad.filter(p => !ids.includes(p.id) && !youth.includes(p.id) && isAvailable(p)).sort((a, b) => byPriority(c, a, b));
  const keeper = need.fitKeeper && !selected.fitKeeper ? free.find(p => p.position === 'GK') : undefined;
  const additions = [...(keeper ? [keeper] : []), ...free.filter(p => p !== keeper)]
    .slice(0, Math.max(keeper ? 1 : 0, need.fit - selected.fit.length));
  if (!additions.length) return [];
  const removals = Math.max(0, ids.length + additions.length - UCL_SQUAD_CAP);
  const keeperPlaces = Math.max(0, need.keepers - additions.filter(p => p.position === 'GK').length);
  const keepers = new Set(selected.keepers.filter(p => ids.includes(p.id)).sort((a, b) => byPriority(c, a, b)).slice(0, keeperPlaces).map(p => p.id));
  const fit = new Set(selected.fit.map(p => p.id));
  const present = new Set(selected.listed.map(p => p.id));
  const lose = [...ids].sort((a, b) => Number(keepers.has(a)) - Number(keepers.has(b))
    || Number(fit.has(a)) - Number(fit.has(b)) || Number(present.has(a)) - Number(present.has(b))).slice(0, removals);
  return [...ids.filter(id => !lose.includes(id)), ...additions.map(p => p.id)];
}

export function uclRegistrationDesk(c: CareerState) {
  if (!canRegisterUcl(c)) return null;
  const sheet = readSheet(c), phase = phaseOf(c);
  const ids = sheet?.ids ?? [];
  const locked = !!sheet?.locked && sheet.phase === phase;
  const alive = !c.sacked && uclProgressRank(c).alive;
  const youth = youthList(c, ids, sheet?.youth ?? []);
  const repair = alive && locked && !c.live ? emergencyCover(c, ids, youth) : [];
  const leagueIds = phase === 'knockout' ? sheet?.phase === 'league' ? sheet.ids : sheet?.leagueIds : undefined;
  const damaged = !sheet && belongsToDraw(c, c.uclRegistration);
  const status = !alive ? 'finished' : c.live ? 'live' : damaged ? 'damaged'
    : repair.length ? 'emergency' : locked ? 'locked' : 'open';
  return { phase, status, active: !!sheet, recordedLimits: !!sheet?.recordedLimits, ids, leagueIds, suggested: repair.length ? repair : sheet ? ids : initialSelection(c),
    youth, coverage: coverage(c, [...ids, ...youth]), required: requirements(c) } as const;
}

type Desk = NonNullable<ReturnType<typeof uclRegistrationDesk>>;
export function uclYouthPlaces(c: CareerState, desk: Desk, ids: string[]) {
  return desk.status === 'open' ? youthList(c, ids) : desk.youth;
}

export function uclListIssue(c: CareerState, desk: Desk, ids: string[], recordedLimits = desk.recordedLimits): string | null {
  if (desk.status === 'damaged') return 'Check your saved European squad list before kickoff.';
  if (desk.status === 'live') return 'Finish the current fixture before changing the list.';
  if (desk.status === 'finished') return 'Your European campaign has finished.';
  if (desk.status === 'locked') return 'This list is locked for the phase.';
  if (desk.status === 'emergency') {
    const ok = ids.length === desk.suggested.length && desk.suggested.every(id => ids.includes(id));
    return ok ? null : 'Only the listed emergency cover can be submitted.';
  }
  if (ids.length > UCL_SQUAD_CAP) return `Leave out ${ids.length - UCL_SQUAD_CAP} to reach 25.`;
  const youth = uclYouthPlaces(c, desk, ids);
  if (!validIds(ids) || youth.length > 30 || [...ids, ...youth].some(id => !validId(id) || c.squad.filter(p => p.id === id).length !== 1))
    return 'Choose current squad players, once each. Remove any departed names.';
  const have = coverage(c, [...ids, ...youth]);
  const mainKeepers = have.keepers.filter(p => ids.includes(p.id)).length;
  if (mainKeepers < desk.required.keepers) return `Register ${desk.required.keepers} goalkeepers on the main list.`;
  if (recordedLimits) {
    const { limit } = uclRecordedPlaces(c, ids);
    if (ids.length > limit) return `Leave out ${ids.length - limit} or swap in homegrown players. Your recorded limit is ${limit}.`;
    if (mainKeepers < 2 || have.keepers.length < 3)
      return 'With recorded limits on, you need two keepers on the main list and three across both lists.';
  }
  if (desk.required.fitKeeper && !have.fitKeeper) return 'Add an available goalkeeper.';
  if (have.fit.length < desk.required.fit) return `Add ${desk.required.fit - have.fit.length} available players to cover the starting eleven.`;
  if (desk.leagueIds && ids.filter(id => !desk.leagueIds!.includes(id)).length > NEW_KNOCKOUT_NAMES) return 'Only three players outside your league-phase list can be added for the knockouts.';
  return null;
}

export function submitUclList(c: CareerState, ids: string[], recordedLimits?: boolean): CareerState | null {
  const desk = uclRegistrationDesk(c);
  if (!desk) return null;
  // Emergency cover can’t change the manager's registration settings.
  const limited = desk.status === 'emergency' ? desk.recordedLimits : recordedLimits ?? desk.recordedLimits;
  if (uclListIssue(c, desk, ids, limited)) return null;
  const youth = uclYouthPlaces(c, desk, ids);
  return { ...c, uclRegistration: { v: 1, club: c.clubName, season: c.season, draw: c.worldComps!.ucl!.seed,
    ...(youth.length ? { youth } : {}),
    ...(limited ? { recordedLimits: true as const } : {}),
    phase: desk.phase, ids: [...ids], ...(desk.leagueIds ? { leagueIds: [...desk.leagueIds] } : {}),
    ...(desk.status === 'emergency' ? { locked: true as const } : {}) } };
}

export function uclTransferOutlook(c: CareerState): string | null {
  if (!c.uclRegistration) return null;
  const desk = uclRegistrationDesk(c);
  if (!desk?.active || desk.status === 'finished') return null;
  if (desk.status === 'locked' || desk.status === 'emergency' || desk.status === 'live')
    return 'Your submitted European list is locked for this match. New signings and loans do not join it automatically.';
  const newNames = desk.leagueIds ? desk.ids.filter(id => !desk.leagueIds!.includes(id)).length : 0;
  return `New signings and loans need a place on your European list. ${desk.ids.length}/25 selected.`
    + (desk.leagueIds ? ` ${Math.max(0, NEW_KNOCKOUT_NAMES - newNames)} of three new knockout places unused.` : '');
}

export function uclDepartureOutlook(c: CareerState, id: string): string | null {
  const sheet = readSheet(c);
  if (!sheet) return null;
  const ids = [...sheet.ids, ...youthList(c, sheet.ids, sheet.youth ?? [])];
  if (!ids.includes(id)) return null;
  const remaining = c.squad.filter(p => p.id !== id && ids.includes(p.id) && isAvailable(p));
  return `Registered in Europe. A sale or loan leaves ${remaining.length} available listed players, including ${remaining.filter(p => p.position === 'GK').length} keepers.`;
}
