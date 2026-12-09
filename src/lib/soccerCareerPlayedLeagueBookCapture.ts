import { playedPremierCalendar } from './soccerCareerPlayedLeagueCalendar';
import {
  bookPlayerRow, bookPosition, PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V1, type PlayedBookManifest,
} from './soccerCareerPlayedLeagueBook';
import { playedLeagueRoster, type PlayedLeagueRosterPlayer } from './soccerCareerPlayedLeagueRoster';
import type { RivalPlayerAvailability } from './clubManagerRivalAvailability';

function capturePlayer(player: PlayedLeagueRosterPlayer) {
  const pos = bookPosition(player.pos);
  if (!pos) return [];
  const identity = player.source === 'roles' ? 'unknown' : player.source === 'projected' ? 'fictional' : 'real';
  return [bookPlayerRow({ ...player, pos, identity })];
}

export function capturePlayedBook(
  saveKey: string, year: number, members: readonly { club: string; tier: number; country: string }[],
  avatar: { name: string; position: string; rating: number }, priorInjuries: readonly RivalPlayerAvailability[] = [],
  depth?: typeof PLAYED_PREMIER_DEPTH_V1,
): PlayedBookManifest | undefined {
  const calendar = playedPremierCalendar(members, year);
  if (!calendar) return;
  const rosters: PlayedBookManifest['rosters'][number][] = [];
  for (const member of members) {
    const query = { ...member, year, ...(depth ? { depth: true } : {}) };
    const roster = playedLeagueRoster(saveKey, query);
    if (!roster) return;
    const players = roster.players.flatMap(capturePlayer);
    const prior = roster.openingSnapshot && year === 2026
      ? playedLeagueRoster(saveKey, { ...query, beforeOpeningSnapshot: true }) : null;
    rosters.push({
      players,
      ...(prior && roster.openingSnapshot ? { before: { date: roster.openingSnapshot, players: prior.players.flatMap(capturePlayer) } } : {}),
    });
  }
  const activeIds = new Set(rosters.flatMap(roster => [
    ...roster.players.map(row => row[0]), ...(roster.before?.players ?? []).map(row => row[0]),
  ]));
  const carry = priorInjuries.flatMap((row): RivalPlayerAvailability[] => {
    const [id, playedOn, , injury, major] = row;
    if (!injury || injury.returnDate <= calendar.dates[0] || !activeIds.has(id)) return [];
    return [major ? [id, playedOn, 0, injury, major] : [id, playedOn, 0, injury]];
  });
  return {
    version: PLAYED_PREMIER_BOOK_V1, schedule: calendar.schedule,
    avatar: bookPlayerRow({ id: 'career-avatar', name: avatar.name.slice(0, 100), pos: bookPosition(avatar.position) ?? 'CM',
      ovr: Math.max(1, Math.min(100, Math.round(avatar.rating))), identity: 'you' }),
    rosters, ...(carry.length ? { carry } : {}), ...(depth ? { depth } : {}),
  };
}
