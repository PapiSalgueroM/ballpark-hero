import { DEFAULT_ERA_ID, isAvailable, uclParticipant, uclProgressRank, type CareerState, type CalendarEntry, type CMPlayer } from './clubManager';
import { UCL_LEAGUE } from './uclLeaguePhase';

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
  locked?: true;
  leagueIds?: string[];
}

export const canRegisterUcl = (c: CareerState) => (c.eraId ?? DEFAULT_ERA_ID) === DEFAULT_ERA_ID
  && c.worldComps?.ucl?.f === 'l36' && uclParticipant(c);
function phaseOf(c: CareerState): Phase {
  return c.worldComps?.ucl?.mine?.[UCL_LEAGUE.games - 1] ? 'knockout' : 'league';
}
function validIds(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= UCL_SQUAD_CAP
    && ids.every(id => typeof id === 'string' && id.length > 0) && new Set(ids).size === ids.length;
}

function readSheet(c: CareerState): UclRegistration | null {
  const sheet = c.uclRegistration;
  return sheet?.v === 1 && canRegisterUcl(c) && sheet.club === c.clubName && sheet.season === c.season
    && sheet.draw === c.worldComps?.ucl?.seed && (sheet.phase === 'league' || sheet.phase === 'knockout')
    && (sheet.locked === undefined || sheet.locked === true)
    && (sheet.leagueIds === undefined || validIds(sheet.leagueIds)) && validIds(sheet.ids) ? sheet : null;
}

export function uclMatchIds(c: CareerState, entry: CalendarEntry): string[] | undefined {
  if (!c.uclRegistration || entry.type !== 'uclNight' || entry.night?.k !== 'ucl') return undefined;
  return readSheet(c)?.ids;
}

/** Called on a real managed kickoff, including Quick Sim. Domestic matches never close the window. */
export function lockUclList(c: CareerState, entry: CalendarEntry): string[] | undefined {
  const ids = uclMatchIds(c, entry);
  if (!ids) return undefined;
  const sheet = c.uclRegistration!;
  const phase = entry.night!.n >= UCL_LEAGUE.games ? 'knockout' : 'league';
  if (!sheet.locked || phase !== sheet.phase) c.uclRegistration = {
    ...sheet, ...(phase !== sheet.phase ? { leagueIds: [...ids] } : {}), phase, locked: true,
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
  const have = coverage(c, ids), need = requirements(c);
  return have.fit.length < need.fit || (need.fitKeeper && !have.fitKeeper);
}

function initialSelection(c: CareerState): string[] {
  const ranked = [...c.squad].sort((a, b) => byPriority(c, a, b));
  const keepers = ranked.filter(p => p.position === 'GK').slice(0, 2);
  return [...new Set([...keepers, ...ranked].map(p => p.id))].slice(0, UCL_SQUAD_CAP);
}

/** Smallest emergency change. A fit replacement keeper also counts toward the eleven. */
function emergencyCover(c: CareerState, ids: string[]): string[] {
  const need = requirements(c);
  const selected = coverage(c, ids);
  const free = c.squad.filter(p => !ids.includes(p.id) && isAvailable(p)).sort((a, b) => byPriority(c, a, b));
  const keeper = need.fitKeeper && !selected.fitKeeper ? free.find(p => p.position === 'GK') : undefined;
  const additions = [...(keeper ? [keeper] : []), ...free.filter(p => p !== keeper)]
    .slice(0, Math.max(keeper ? 1 : 0, need.fit - selected.fit.length));
  if (!additions.length) return [];
  const removals = Math.max(0, ids.length + additions.length - UCL_SQUAD_CAP);
  const keeperPlaces = Math.max(0, need.keepers - additions.filter(p => p.position === 'GK').length);
  const keepers = new Set([...selected.keepers].sort((a, b) => byPriority(c, a, b)).slice(0, keeperPlaces).map(p => p.id));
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
  const repair = alive && locked && !c.live ? emergencyCover(c, ids) : [];
  const leagueIds = phase === 'knockout' ? sheet?.phase === 'league' ? sheet.ids : sheet?.leagueIds : undefined;
  const status = !alive ? 'finished' : c.live ? 'live' : repair.length ? 'emergency' : locked ? 'locked' : 'open';
  return { phase, status, active: !!sheet, ids, leagueIds, suggested: repair.length ? repair : sheet ? ids : initialSelection(c),
    coverage: coverage(c, ids), required: requirements(c) } as const;
}

type Desk = NonNullable<ReturnType<typeof uclRegistrationDesk>>;
export function uclListIssue(c: CareerState, desk: Desk, ids: string[]): string | null {
  if (desk.status === 'live') return 'Finish the current fixture before changing the list.';
  if (desk.status === 'finished') return 'Your European campaign has finished.';
  if (desk.status === 'locked') return 'This list is locked for the phase.';
  if (desk.status === 'emergency') {
    const ok = ids.length === desk.suggested.length && desk.suggested.every(id => ids.includes(id));
    return ok ? null : 'Only the listed emergency cover can be submitted.';
  }
  if (ids.length > UCL_SQUAD_CAP) return `Leave out ${ids.length - UCL_SQUAD_CAP} to reach 25.`;
  if (!validIds(ids) || ids.some(id => !c.squad.some(p => p.id === id))) return 'Choose current squad players, once each. Remove any departed names.';
  const have = coverage(c, ids);
  if (have.keepers.length < desk.required.keepers) return `Register ${desk.required.keepers} goalkeepers from this squad.`;
  if (desk.required.fitKeeper && !have.fitKeeper) return 'Add an available goalkeeper.';
  if (have.fit.length < desk.required.fit) return `Add ${desk.required.fit - have.fit.length} available players to cover the starting eleven.`;
  if (desk.leagueIds && ids.filter(id => !desk.leagueIds!.includes(id)).length > NEW_KNOCKOUT_NAMES) return 'Only three players outside your league-phase list can be added for the knockouts.';
  return null;
}

export function submitUclList(c: CareerState, ids: string[]): CareerState | null {
  const desk = uclRegistrationDesk(c);
  if (!desk || uclListIssue(c, desk, ids)) return null;
  return { ...c, uclRegistration: { v: 1, club: c.clubName, season: c.season, draw: c.worldComps!.ucl!.seed,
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
  const ids = readSheet(c)?.ids;
  if (!ids?.includes(id)) return null;
  const remaining = c.squad.filter(p => p.id !== id && ids.includes(p.id) && isAvailable(p));
  return `Registered in Europe. A sale or loan leaves ${remaining.length} available listed players, including ${remaining.filter(p => p.position === 'GK').length} keepers.`;
}
