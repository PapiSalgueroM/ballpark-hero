import { NBA_SHARED_TRAINING_LIMIT, type NbaSharedSeason } from './nbaSharedSeason';

export interface NbaSharedRehabReceipt {
  athleteId: string;
  round: number;
  from: 2 | 3;
  to: 1 | 2;
}

interface RehabCommand {
  worldId: string;
  season: number;
  round: number;
  role: 'career' | 'front-office';
}

export function availableNbaSharedRehab(world: NbaSharedSeason): 2 | 3 | null {
  if (world.phase !== 'regular' || world.trainedRound === world.league.round
    || !Number.isInteger(world.trainingSessions) || world.trainingSessions < 0
    || world.trainingSessions >= NBA_SHARED_TRAINING_LIMIT) return null;
  const out = world.league.teams[world.team]?.players.find(player => player.id === world.athleteId)?.out;
  return out === 2 || out === 3 ? out : null;
}

export function rehabNbaSharedAthlete(world: NbaSharedSeason, command: RehabCommand): NbaSharedSeason {
  if (command.role !== 'career' || command.worldId !== world.id
    || command.season !== world.league.season || command.round !== world.league.round) return world;
  const from = availableNbaSharedRehab(world);
  if (from === null) return world;

  const to = from === 2 ? 1 : 2;
  const club = world.league.teams[world.team];
  const players = club.players.map(player => player.id === world.athleteId ? { ...player, out: to } : player);
  const receipt: NbaSharedRehabReceipt = { athleteId: world.athleteId, round: command.round, from, to };
  return {
    ...world,
    league: { ...world.league, teams: { ...world.league.teams, [world.team]: { ...club, players } } },
    trainedRound: command.round, trainingSessions: world.trainingSessions + 1,
    rehabSessions: [...(world.rehabSessions ?? []), receipt],
  };
}
