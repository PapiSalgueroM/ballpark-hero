import { signRefusal } from './frontOfficeCuts';
import { askYears } from './gmContracts';
import { NBA_ROSTER_MAX, nbaCapRoom, nbaMinContract, nbaSign, type NbaGmPlayer, type NbaPos } from './nbaFrontOffice';
import type { NbaSharedSeason } from './nbaSharedSeason';

interface NbaSharedSigningDetails {
  season: number;
  team: string;
  playerId: string;
  name: string;
  position: NbaPos;
  salary: number;
}

export type NbaSharedSigningReceipt = NbaSharedSigningDetails & (
  | { years: 1; terms?: undefined }
  | { years: number; terms: 'cap-room'; marketAge: number; capRoomBefore: number }
);

interface NbaSharedCapRoomCommand {
  worldId: string;
  season: number;
  round: number;
  role: 'career' | 'front-office';
  playerId: string;
}

function openingAgents(world: NbaSharedSeason): NbaGmPlayer[] {
  const { league } = world;
  const club = league.teams[world.team];
  if (world.phase !== 'regular' || league.round !== 1 || world.games.length || world.results.length
    || world.openingSigning || club?.players?.length !== NBA_ROSTER_MAX - 1) return [];

  const teams = Object.values(league.teams);
  if (teams.some(team => !Array.isArray(team?.players))) return [];
  const rostered = new Set(teams.flatMap(team => team.players.map(player => player?.id)));
  return league.freeAgents.filter(player => !!player && typeof player.id === 'string' && player.id.length > 0
    && typeof player.name === 'string' && player.name.length > 0 && ['G', 'F', 'C'].includes(player.pos)
    && !rostered.has(player.id) && !signRefusal(club, player.id)
    && league.freeAgents.filter(agent => agent?.id === player.id).length === 1);
}

export function nbaSharedMinimumAgents(world: NbaSharedSeason) {
  const minimum = nbaMinContract(world.league.cap);
  return Number.isFinite(minimum) && minimum > 0
    ? openingAgents(world).filter(player => player.salary === minimum) : [];
}

export function nbaSharedCapRoomOffers(world: NbaSharedSeason) {
  const { league, team } = world;
  const agents = openingAgents(world);
  if (!agents.length) return [];
  const minimum = nbaMinContract(league.cap);
  const room = nbaCapRoom(league.teams[team], league.cap);
  if (!Number.isFinite(minimum) || minimum <= 0 || !Number.isFinite(room)) return [];
  return agents.flatMap(player => {
    if (!Number.isSafeInteger(player.age) || player.age < 1 || !Number.isFinite(player.salary)
      || player.salary < minimum || player.salary > room) return [];
    const years = askYears(player.age);
    return years > 1 ? [{ player, years, capRoomBefore: room }] : [];
  });
}

function signingDetails(world: NbaSharedSeason, player: NbaGmPlayer): NbaSharedSigningDetails {
  return { season: world.league.season, team: world.team, playerId: player.id, name: player.name, position: player.pos, salary: player.salary };
}

function bookOpeningSigning(world: NbaSharedSeason, openingSigning: NbaSharedSigningReceipt): NbaSharedSeason {
  const held = world.league.teams[world.team];
  const club = { ...held, players: [...held.players] };
  const freeAgents = world.league.freeAgents.map(player => openingSigning.terms === 'cap-room' && player.id === openingSigning.playerId
    ? { ...player, years: openingSigning.years } : player);
  if (!nbaSign(club, freeAgents, openingSigning.playerId, world.league.cap, openingSigning.terms ?? 'minimum-exception')) return world;
  return { ...world, openingSigning, league: { ...world.league, teams: { ...world.league.teams, [world.team]: club }, freeAgents } };
}

export function signNbaSharedMinimum(world: NbaSharedSeason, playerId: string): NbaSharedSeason {
  const player = nbaSharedMinimumAgents(world).find(candidate => candidate.id === playerId);
  return player ? bookOpeningSigning(world, { ...signingDetails(world, player), years: 1 }) : world;
}

export function signNbaSharedCapRoom(world: NbaSharedSeason, command: NbaSharedCapRoomCommand): NbaSharedSeason {
  if (command.role !== 'front-office' || command.worldId !== world.id
    || command.season !== world.league.season || command.round !== world.league.round) return world;
  const offer = nbaSharedCapRoomOffers(world).find(candidate => candidate.player.id === command.playerId);
  if (!offer) return world;
  const { player, years, capRoomBefore } = offer;
  return bookOpeningSigning(world, { ...signingDetails(world, player), years, terms: 'cap-room', marketAge: player.age, capRoomBefore });
}
