import { signRefusal } from './frontOfficeCuts';
import { NBA_ROSTER_MAX, nbaMinContract, nbaSign, type NbaPos } from './nbaFrontOffice';
import type { NbaSharedSeason } from './nbaSharedSeason';

export interface NbaSharedSigningReceipt {
  season: number;
  team: string;
  playerId: string;
  name: string;
  position: NbaPos;
  salary: number;
  years: 1;
}

export function nbaSharedMinimumAgents(world: NbaSharedSeason) {
  const { league } = world;
  const club = league.teams[world.team];
  const minimum = nbaMinContract(league.cap);
  if (world.phase !== 'regular' || league.round !== 1 || world.games.length || world.results.length
    || world.openingSigning || club?.players?.length !== NBA_ROSTER_MAX - 1 || !Number.isFinite(minimum) || minimum <= 0) return [];

  const teams = Object.values(league.teams);
  if (teams.some(team => !Array.isArray(team?.players))) return [];
  const rostered = new Set(teams.flatMap(team => team.players.map(player => player?.id)));
  return league.freeAgents.filter(player => !!player && typeof player.id === 'string' && player.id.length > 0
    && typeof player.name === 'string' && player.name.length > 0 && ['G', 'F', 'C'].includes(player.pos)
    && player.salary === minimum && !rostered.has(player.id) && !signRefusal(club, player.id)
    && league.freeAgents.filter(agent => agent?.id === player.id).length === 1);
}

export function signNbaSharedMinimum(world: NbaSharedSeason, playerId: string): NbaSharedSeason {
  const player = nbaSharedMinimumAgents(world).find(candidate => candidate.id === playerId);
  if (!player) return world;
  const held = world.league.teams[world.team];
  const club = { ...held, players: [...held.players] };
  const freeAgents = [...world.league.freeAgents];
  if (!nbaSign(club, freeAgents, playerId, world.league.cap, 'minimum-exception')) return world;
  const openingSigning: NbaSharedSigningReceipt = {
    season: world.league.season, team: world.team, playerId, name: player.name, position: player.pos, salary: player.salary, years: 1,
  };
  return { ...world, openingSigning, league: { ...world.league, teams: { ...world.league.teams, [world.team]: club }, freeAgents } };
}
