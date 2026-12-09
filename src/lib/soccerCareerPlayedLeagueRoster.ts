import { clubKeyOf } from '@/data/clubRivalries';
import { keyedRng } from './keyedRng';
import { PLAYED_PREMIER_DEPTH_V2, type PlayedPremierDepth } from './soccerCareerPlayedLeagueBook';
import { livingSquad, squadClubAlias } from './soccerClubSquadRoster';
import { SQUAD_SOURCE_RECORD } from './soccerClubSquadTypes';

export type PlayedLeagueRosterSource = 'verified-opening' | 'historical' | 'projected' | 'roles';

export interface PlayedLeagueRosterPlayer {
  readonly id: string;
  readonly name: string;
  readonly pos: string;
  readonly ovr: number;
  /** A named person can carry forward into a projected squad. */
  readonly source: PlayedLeagueRosterSource;
  readonly academy?: true;
}

export interface PlayedLeagueRoster {
  readonly club: string;
  readonly source: PlayedLeagueRosterSource;
  readonly openingSnapshot?: '2026-09-03';
  readonly players: readonly PlayedLeagueRosterPlayer[];
}

export interface PlayedLeagueRosterAt {
  club: string;
  country?: string;
  tier: number;
  year: number;
  beforeOpeningSnapshot?: boolean;
  depth?: boolean | PlayedPremierDepth;
}

const MAX_ROSTER_PLAYERS = 31;

export function playedLeagueRoster(saveKey: string, at: PlayedLeagueRosterAt): PlayedLeagueRoster | null {
  if (typeof at.club !== 'string' || !at.club.trim() || !Number.isSafeInteger(at.year)
    || Object.prototype.hasOwnProperty.call(Object.prototype, at.club)) return null;
  const club = squadClubAlias(at.club);
  const country = at.country ?? 'England';
  const edition = at.depth === PLAYED_PREMIER_DEPTH_V2 ? 'verified-field' : at.depth ? 'depth' : 'book';
  const squad = livingSquad(saveKey, { ...at, club, country }, edition, at.beforeOpeningSnapshot);
  if (!squad) return null;
  const siteKey = clubKeyOf(club);
  const seed = Math.floor(keyedRng(saveKey)() * 0x100000000).toString(36);
  const players = squad.men.map((man, index): PlayedLeagueRosterPlayer => {
    const record = man[SQUAD_SOURCE_RECORD];
    const slot = man.id ?? String(index);
    const source = record ? record.startsWith('opening:') ? 'verified-opening' : 'historical'
      : man.role ? 'roles' : 'projected';
    const id = record ?? (source === 'roles' ? `role:${siteKey}:${at.year}:${slot}`
      : slot.startsWith('academy:') ? `academy:${siteKey}:${seed}:${slot.slice('academy:'.length)}`
      : `projected:${siteKey}:${seed}:${slot}`);
    return { id, name: man.name, pos: man.pos, ovr: man.ovr, source, ...(man.academy ? { academy: true } : {}) };
  });
  const bounded = squad.openingCoverage ? players : players.slice(0, MAX_ROSTER_PLAYERS);
  if (!bounded.some(player => player.pos === 'GK')) {
    const keeper = players.find(player => player.pos === 'GK');
    if (keeper) bounded[bounded.length - 1] = keeper;
  }
  const source = squad.source === 'invented' ? 'projected'
    : squad.source === 'roles' ? 'roles' : squad.openingSnapshot ? 'verified-opening' : 'historical';
  return { club, source, ...(squad.openingSnapshot ? { openingSnapshot: squad.openingSnapshot } : {}), players: bounded };
}
