import { NBA_ROTATION_MINUTES, nbaRotationPreferences } from './nbaRotation';
import { setNbaSharedRotation, type NbaSharedSeason, type NbaSharedSeasonRecord } from './nbaSharedSeason';
import { NBA_SHARED_COMPETITION_RULES, NBA_SHARED_ROUNDS, validSimulationRound } from './simulationCompetitionRules';

type RotationPlayer = { id: string; name: string };
type RotationMove = { slot: number; from: RotationPlayer; to: RotationPlayer };

interface RotationCommand {
  worldId: string;
  season: number;
  round: number;
  role: 'career' | 'front-office';
  slot: number;
  playerId: string;
}

export interface NbaSharedRotationEvent {
  kind: 'RotationChanged';
  version: 1;
  id: string;
  worldId: string;
  actor: { kind: 'front-office'; id: string };
  subject: { kind: 'club'; id: string };
  timestamp: { season: number; round: number };
  source: { adapter: 'nba-shared-season'; edition: string; commandId: string; action: 'set-rotation' };
  references: { club: string };
  payload: { selectedSlot: number; moves: RotationMove[] };
}

function rotationEvent(
  worldId: string, record: NbaSharedSeasonRecord, sequence: number, round: number, selectedSlot: number, moves: RotationMove[],
): NbaSharedRotationEvent {
  const { team, league: { season } } = record;
  const edition = `nba-${season}`;
  const commandId = `${worldId}:${edition}:rotation-${sequence}`;
  return {
    kind: 'RotationChanged', version: 1, id: commandId, worldId,
    actor: { kind: 'front-office', id: `${worldId}:front-office:${team}` },
    subject: { kind: 'club', id: `${worldId}:club:${team}` }, timestamp: { season, round },
    source: { adapter: 'nba-shared-season', edition, commandId, action: 'set-rotation' },
    references: { club: team },
    payload: { selectedSlot, moves: moves.map(({ slot, from, to }) => ({
      slot, from: { id: from.id, name: from.name }, to: { id: to.id, name: to.name },
    })) },
  };
}

export function setNbaSharedRotationWithReceipt(world: NbaSharedSeason, command: RotationCommand): NbaSharedSeason {
  const { worldId, season, round, role, slot, playerId } = command;
  if (role !== 'front-office' || world.id !== worldId || world.league.season !== season || world.league.round !== round) return world;
  const next = setNbaSharedRotation(world, slot, playerId);
  if (next === world) return world;
  const before = nbaRotationPreferences(world.league.teams[world.team]);
  const after = nbaRotationPreferences(next.league.teams[world.team]);
  const moves = after.flatMap((to, index) => before[index].id === to.id ? [] : [{ slot: index, from: before[index], to }]);
  const history = world.rotationEvents ?? [];
  return { ...next, rotationEvents: [...history, rotationEvent(worldId, world, history.length + 1, round, slot, moves)] };
}

function validPlayer(value: RotationPlayer | undefined): boolean {
  return !!value && typeof value.id === 'string' && value.id.length > 0 && typeof value.name === 'string' && value.name.length > 0;
}

function samePlayer(a: RotationPlayer, b: RotationPlayer): boolean {
  return a.id === b.id && a.name === b.name;
}

function validMoves(moves: unknown, requestedSlot: unknown): moves is RotationMove[] {
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > 2 || !moves.every(move =>
    Number.isInteger(move?.slot) && move.slot >= 0 && move.slot < NBA_ROTATION_MINUTES.length
    && validPlayer(move.from) && validPlayer(move.to) && move.from.id !== move.to.id)
    || !moves.some(move => move.slot === requestedSlot)) return false;
  const [first, second] = moves;
  return !second || (first.slot < second.slot && samePlayer(first.from, second.to) && samePlayer(first.to, second.from));
}

export function validNbaSharedRotationEvents(worldId: string, record: NbaSharedSeasonRecord): boolean {
  const events = record.rotationEvents;
  if (events === undefined) return true;
  if (!Array.isArray(events) || !events.length) return false;
  let previousRound = 0;
  for (const [index, event] of events.entries()) {
    const round = event?.timestamp?.round;
    const moves = event?.payload?.moves;
    const selectedSlot = event?.payload?.selectedSlot;
    const stage = round === NBA_SHARED_ROUNDS + 1 ? 'postseason' : 'regular';
    if (!validSimulationRound(NBA_SHARED_COMPETITION_RULES, record.league.season, stage, round)
      || round < previousRound || round > record.league.round || !validMoves(moves, selectedSlot)
      || JSON.stringify(event) !== JSON.stringify(rotationEvent(worldId, record, index + 1, round, selectedSlot, moves))) return false;
    previousRound = round;
  }
  return true;
}
