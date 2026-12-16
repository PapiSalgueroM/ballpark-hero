import { NBA_ROTATION_MINUTES, nbaRotationPreferences } from './nbaRotation';
import type { NbaGmPlayer, NbaGmTeam } from './nbaFrontOffice';
import type { NbaBoxSide } from './nbaSeasonStats';
import type { NbaSharedGame, NbaSharedSeasonRecord } from './nbaSharedSeason';

type MissingStarter = { slot: number; preferred: Pick<NbaGmPlayer, 'id' | 'name'> };
export type NbaSharedStarterCover = MissingStarter & { replacementId: string };

/** Capture the preferred starter immediately before the actual box is played. */
export function nbaSharedMissingStarters(home: NbaGmTeam, away: NbaGmTeam, club: string): MissingStarter[] {
  const team = [home, away].find(side => side.abbr === club);
  if (!team?.rotation) return [];
  return nbaRotationPreferences(team).slice(0, 5).flatMap((player, slot) => (
    player.out > 0 ? [{ slot, preferred: { id: player.id, name: player.name } }] : []
  ));
}

/** Only an actual starter in the settled box can close a missing slot. */
export function nbaSharedSettledStarterCover(missing: readonly MissingStarter[], box: NbaBoxSide): NbaSharedStarterCover[] {
  return missing.flatMap(detail => {
    const replacement = box.men[detail.slot];
    return replacement?.starter && replacement.id !== detail.preferred.id ? [{ ...detail, replacementId: replacement.id }] : [];
  });
}

type Edition = Pick<NbaSharedSeasonRecord, 'team' | 'league' | 'trades'>;

function belongedToClub(edition: Edition, round: number, player: MissingStarter['preferred']): boolean {
  // Moves on a round are accepted before its games. Walk back only later moves.
  let member = edition.league.teams[edition.team]?.players.some(entry => entry.id === player.id && entry.name === player.name) ?? false;
  const trades = edition.trades ?? [];
  for (let i = trades.length - 1; i >= 0; i--) {
    const trade = trades[i];
    if (trade.round <= round) break;
    if (trade.incoming.id === player.id) member = false;
    if (trade.outgoing.id === player.id) member = trade.outgoing.name === player.name;
  }
  return member;
}

/** Earlier or damaged optional details do not change the score or the actual box. */
export function readNbaSharedStarterCover(game: NbaSharedGame, edition: Edition) {
  const details = game.starterCover;
  const box = [game.box.home, game.box.away].find(side => side.team === edition.team);
  if (!box || !Array.isArray(details) || !details.length || details.length > 5) return null;
  const seen = new Set<string>();
  const covers = [];
  let priorSlot = -1;
  for (const entry of details) {
    if (!entry || typeof entry !== 'object' || !Number.isInteger(entry.slot) || entry.slot <= priorSlot || entry.slot >= 5
      || typeof entry.preferred?.id !== 'string' || typeof entry.preferred.name !== 'string'
      || seen.has(entry.preferred.id) || box.men.some(player => player.id === entry.preferred.id)
      || !belongedToClub(edition, game.round, entry.preferred)) return null;
    const starter = box.men[entry.slot];
    if (!starter || starter.id !== entry.replacementId || starter.starter !== true
      || game.minutes[starter.id] !== NBA_ROTATION_MINUTES[entry.slot]) return null;
    covers.push({ slot: entry.slot, preferred: entry.preferred.name, replacement: starter.name });
    priorSlot = entry.slot;
    seen.add(entry.preferred.id);
  }
  return covers;
}
