import type { NbaSharedSeason } from './nbaSharedSeason';
import type { PlayedLeagueView } from './soccerCareerPlayedLeague';

export interface SimulationTeamRecord {
  played: number;
  wins: number;
  losses: number;
  draws?: number;
  overtimeLosses?: number;
}

export interface SimulationTeamProfile {
  name: string;
  competition: string;
  season: number;
  record: SimulationTeamRecord;
  identity?: { worldId: string; teamRef: string };
}

export function soccerPlayedLeagueTeamProfile(
  view: Pick<PlayedLeagueView, 'league' | 'year' | 'table'>, teamRef: string, worldId?: string,
): SimulationTeamProfile | null {
  const standing = view.table.find(row => row.club === teamRef);
  if (!standing) return null;
  const { club, played, wins, draws, losses } = standing;
  return {
    name: club, competition: view.league, season: view.year, record: { played, wins, losses, draws },
    ...(typeof worldId === 'string' && worldId ? { identity: { worldId, teamRef: club } } : {}),
  };
}

export function nbaSharedTeamProfile(
  world: Pick<NbaSharedSeason, 'id' | 'league'>, teamRef: string, teamName: (teamRef: string) => string,
): SimulationTeamProfile | null {
  if (!Object.prototype.hasOwnProperty.call(world.league.teams, teamRef)) return null;
  const team = world.league.teams[teamRef];
  if (!team) return null;
  const { abbr, wins, losses } = team;
  return {
    name: teamName(abbr), competition: 'NBA', season: world.league.season, record: { played: wins + losses, wins, losses },
    identity: { worldId: world.id, teamRef: abbr },
  };
}

export function formatSimulationTeamRecord({ wins, losses, draws, overtimeLosses }: SimulationTeamRecord): string {
  const record = [`${wins} ${wins === 1 ? 'win' : 'wins'}`];
  if (draws !== undefined) record.push(`${draws} ${draws === 1 ? 'draw' : 'draws'}`);
  const lossType = overtimeLosses === undefined ? '' : 'regulation ';
  record.push(`${losses} ${lossType}${losses === 1 ? 'loss' : 'losses'}`);
  if (overtimeLosses !== undefined) record.push(`${overtimeLosses} OT ${overtimeLosses === 1 ? 'loss' : 'losses'}`);
  return record.join(', ');
}
