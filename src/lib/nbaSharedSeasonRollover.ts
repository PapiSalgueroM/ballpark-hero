import { validNbaSharedCalendar, type NbaSharedCalendar } from './nbaSharedCalendar';
import { startNextNbaSharedSeason, startNextNbaSharedSeasonWithStaffDraft, type NbaSharedSeason, type NbaSharedSeasonArchive } from './nbaSharedSeason';
import { NBA_SHARED_ROUNDS } from './simulationCompetitionRules';
import { nbaSharedPayroll, validNbaSharedOpeningPayroll, type NbaSharedPayrollReceipt } from './nbaSharedPayroll';

type Role = 'career' | 'front-office';

export type NbaSharedRolloverChoice = { choice: 'ordinary' | 'staff-draft' } | { choice: 'manager-draft'; prospectId: string };

type RolloverCommand = NbaSharedRolloverChoice & { worldId: string; season: number; round: number; role: Role; includeOpeningPayroll?: boolean };

export interface NbaSharedSeasonAdvanceEvent {
  kind: 'SeasonAdvanced';
  version: 1;
  id: string;
  worldId: string;
  actor: { kind: 'athlete' | 'front-office'; id: string };
  subject: { kind: 'season'; id: string };
  timestamp: { season: number; round: number };
  source: { adapter: 'nba-shared-season'; edition: string; commandId: string; action: 'start-next-season' };
  references: { club: string };
  payload: { choice: NbaSharedRolloverChoice['choice']; nextSeason: number; nextOpening: string; openingPayroll?: NbaSharedPayrollReceipt };
}

function choiceFromArchive(archive: NbaSharedSeasonArchive): NbaSharedRolloverChoice['choice'] {
  if (!archive.draft) return 'ordinary';
  return archive.draft.source === 'staff' ? 'staff-draft' : 'manager-draft';
}

function receiptRole(archive: NbaSharedSeasonArchive): Role | undefined {
  const actor = archive.seasonAdvance?.actor?.kind;
  if (actor === 'athlete' && choiceFromArchive(archive) !== 'manager-draft') return 'career';
  if (actor === 'front-office') return 'front-office';
}

function seasonAdvanceEvent(
  worldId: string, past: NbaSharedSeasonArchive, calendar: NbaSharedCalendar, role: Role, openingPayroll?: NbaSharedPayrollReceipt,
): NbaSharedSeasonAdvanceEvent {
  const { season, round } = past.league;
  const edition = `nba-${season}`;
  const subjectId = `${worldId}:${edition}`;
  const commandId = `${subjectId}:start-next-season`;
  return {
    kind: 'SeasonAdvanced', version: 1, id: commandId, worldId,
    actor: role === 'career'
      ? { kind: 'athlete', id: `${worldId}:athlete:${past.athleteId}` }
      : { kind: 'front-office', id: `${worldId}:front-office:${past.team}` },
    subject: { kind: 'season', id: subjectId }, timestamp: { season, round },
    source: { adapter: 'nba-shared-season', edition, commandId, action: 'start-next-season' },
    references: { club: past.team },
    payload: { choice: choiceFromArchive(past), nextSeason: season + 1, nextOpening: calendar.regularStart,
      ...(openingPayroll ? { openingPayroll } : {}) },
  };
}

export function rollNbaSharedSeasonWithReceipt(world: NbaSharedSeason, command: RolloverCommand): NbaSharedSeason {
  const { worldId, season, round, role, choice } = command;
  if (world.id !== worldId || world.league.season !== season || world.league.round !== round || world.phase !== 'complete'
    || (role !== 'career' && role !== 'front-office')) return world;
  let next: NbaSharedSeason;
  switch (choice) {
    case 'ordinary': next = startNextNbaSharedSeason(world); break;
    case 'staff-draft': next = startNextNbaSharedSeasonWithStaffDraft(world); break;
    case 'manager-draft':
      if (role !== 'front-office') return world;
      next = startNextNbaSharedSeason(world, command.prospectId);
      break;
    default: return world;
  }
  const archive = next.seasonArchive?.at(-1);
  if (next === world || !archive || !next.calendar || choiceFromArchive(archive) !== choice) return world;
  const openingPayroll = command.includeOpeningPayroll ? nbaSharedPayroll(next.league, next.team) : undefined;
  const seasonAdvance = seasonAdvanceEvent(worldId, archive, next.calendar, role, openingPayroll);
  return { ...next, seasonArchive: [...next.seasonArchive!.slice(0, -1), { ...archive, seasonAdvance }] };
}

export function validNbaSharedSeasonAdvance(worldId: string, archive: NbaSharedSeasonArchive, calendar: unknown): boolean {
  if (archive.seasonAdvance === undefined) return true;
  const role = receiptRole(archive);
  const openingPayroll = archive.seasonAdvance.payload?.openingPayroll;
  return !!role && !!calendar && validNbaSharedCalendar(calendar, archive.league.season + 1, NBA_SHARED_ROUNDS)
    && (openingPayroll === undefined || validNbaSharedOpeningPayroll(openingPayroll, archive))
    && JSON.stringify(archive.seasonAdvance) === JSON.stringify(seasonAdvanceEvent(worldId, archive, calendar, role, openingPayroll));
}

export function matchesNbaSharedSeasonAdvance(current: NbaSharedSeason, next: NbaSharedSeason, archive: NbaSharedSeasonArchive): boolean {
  const role = receiptRole(archive);
  if (!role) return false;
  const choice = choiceFromArchive(archive);
  const command = { worldId: current.id, season: current.league.season, round: current.league.round, role,
    includeOpeningPayroll: archive.seasonAdvance?.payload.openingPayroll !== undefined };
  const expected = choice === 'manager-draft'
    ? rollNbaSharedSeasonWithReceipt(current, { ...command, choice, prospectId: archive.draft!.picks.find(pick => pick.selectedBy === 'manager')!.playerId })
    : rollNbaSharedSeasonWithReceipt(current, { ...command, choice });
  return expected !== current && JSON.stringify({ ...expected, revision: next.revision }) === JSON.stringify(next);
}
