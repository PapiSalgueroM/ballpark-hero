import { CHAMPIONSHIP_SENIOR_SQUAD_DATE, CHAMPIONSHIP_SENIOR_SQUAD_SNAPSHOT, CHAMPIONSHIP_SENIOR_SQUADS_2026 } from '@/data/clubManagerChampionshipSquads2026';
import { clubKeyOf } from '@/data/clubRivalries';
import { playedChampionshipCalendar } from './soccerCareerPlayedLeague';
import { playedPremierCalendar } from './soccerCareerPlayedLeagueCalendar';
import {
  bookPlayerRow, bookPosition, PLAYED_CHAMPIONSHIP_BOOK_V1, PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2,
  type PlayedBookManifest, type PlayedBookRoster, type PlayedPremierDepth,
} from './soccerCareerPlayedLeagueBook';
import { squadCentre } from './soccerClubSquadGen';
import { groupOf } from './soccerClubSquadRoster';
import { playedLeagueRoster, type PlayedLeagueRosterPlayer } from './soccerCareerPlayedLeagueRoster';
import type { RivalPlayerAvailability } from './clubManagerRivalAvailability';

function capturePlayer(player: PlayedLeagueRosterPlayer) {
  const pos = bookPosition(player.pos);
  if (!pos) return [];
  const identity = player.source === 'roles' ? 'unknown' : player.source === 'projected' ? 'fictional' : 'real';
  return [bookPlayerRow({ ...player, pos, identity })];
}

// The Wolves first-team list and FotMob cover these players' more specific roles.
// See docs/audits/WOLVES-CHAMPIONSHIP-PLAYER-CHECK-2026-12-09.md.
const wolvesPositions: ReadonlyMap<string, NonNullable<ReturnType<typeof bookPosition>>> = new Map([
  ['Adam Armstrong', 'ST'],
  ['Jean-Ricner Bellegarde', 'CM'],
  ['Hugo Bueno', 'LB'],
  ['Nasser Djiga', 'CB'],
  ['Tommy Doyle', 'CDM'],
  ['Toti Gomes', 'CB'],
  ['Raúl Jiménez', 'ST'],
  ['Ghislain Konan', 'LB'],
  ['Ladislav Krejčí', 'CB'],
  ['Fer López', 'CAM'],
  ['José Sá', 'GK'],
  ['Rodrigo Gomes', 'RW'],
  ['Yerson Mosquera', 'CB'],
  ['Marshall Munetsi', 'CM'],
  ['Sean Neave', 'ST'],
  ['João Virgínia', 'GK'],
  ['John Ruddy', 'GK'],
  ['Rafiki Saïd', 'LW'],
  ['Boubacar Traoré', 'CDM'],
  ['André', 'CDM'],
  ['Kieran Trippier', 'RB'],
] as const);

const championshipSquads = new Map(Object.entries(CHAMPIONSHIP_SENIOR_SQUADS_2026)
  .map(([club, squad]) => [clubKeyOf(club), squad]));
const modelPositions = { GK: 'GK', DEF: 'CB', MID: 'CM', FWD: 'ST' } as const;

function championshipRoster(club: string, tier: number, players: PlayedBookRoster['players']): PlayedBookRoster {
  const key = clubKeyOf(club);
  const squad = championshipSquads.get(key);
  if (!squad?.length) return { club, players };
  const roles = [...players];
  const named = squad.map(({ id, name, role }) => {
    const verifiedPosition = key === 'wolves' ? wolvesPositions.get(name) : undefined;
    const modelPosition = modelPositions[role];
    const exact = verifiedPosition ? roles.findIndex(player => player[2] === verifiedPosition) : -1;
    const index = exact >= 0 ? exact : roles.findIndex(player => groupOf(player[2]) === groupOf(modelPosition));
    const slot = index >= 0 ? roles.splice(index, 1)[0] : undefined;
    return bookPlayerRow({ id: `opening:${CHAMPIONSHIP_SENIOR_SQUAD_DATE}:${key}:${id}`, name, identity: 'real',
      pos: verifiedPosition ?? slot?.[2] ?? modelPosition, ovr: slot?.[3] ?? squadCentre(tier) - 10 });
  });
  return { club, players: [...named, ...roles], before: { date: CHAMPIONSHIP_SENIOR_SQUAD_DATE, players } };
}

export function capturePlayedBook(
  saveKey: string, year: number, members: readonly { club: string; tier: number; country: string }[],
  avatar: { name: string; position: string; rating: number }, priorInjuries: readonly RivalPlayerAvailability[] = [],
  depth?: PlayedPremierDepth,
): PlayedBookManifest | undefined {
  const calendar = playedPremierCalendar(members, year);
  return calendar && captureBook(saveKey, year, members, avatar, priorInjuries, calendar, PLAYED_PREMIER_BOOK_V1, depth) || undefined;
}

export function captureChampionshipPlayedBook(
  saveKey: string, year: number, members: readonly { club: string; tier: number; country: string }[],
  avatar: { name: string; position: string; rating: number }, priorInjuries: readonly RivalPlayerAvailability[] = [],
): PlayedBookManifest | undefined {
  const calendar = playedChampionshipCalendar(members, year);
  return calendar && captureBook(saveKey, year, members, avatar, priorInjuries, calendar, PLAYED_CHAMPIONSHIP_BOOK_V1) || undefined;
}

function captureBook(
  saveKey: string, year: number, members: readonly { club: string; tier: number; country: string }[],
  avatar: { name: string; position: string; rating: number }, priorInjuries: readonly RivalPlayerAvailability[],
  calendar: { schedule: PlayedBookManifest['schedule']; dates: readonly string[] }, version: PlayedBookManifest['version'],
  depth?: PlayedPremierDepth,
): PlayedBookManifest | undefined {
  const rosters: PlayedBookRoster[] = [];
  for (const member of members) {
    const query = { ...member, year, depth };
    if (version === PLAYED_CHAMPIONSHIP_BOOK_V1) {
      const roles = playedLeagueRoster(saveKey, { ...query, depth: PLAYED_PREMIER_DEPTH_V2, beforeOpeningSnapshot: true });
      if (roles?.source !== 'roles') return;
      rosters.push(championshipRoster(member.club, member.tier, roles.players.flatMap(capturePlayer)));
      continue;
    }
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
    version, schedule: calendar.schedule,
    avatar: bookPlayerRow({ id: 'career-avatar', name: avatar.name.slice(0, 100), pos: bookPosition(avatar.position) ?? 'CM',
      ovr: Math.max(1, Math.min(100, Math.round(avatar.rating))), identity: 'you' }),
    rosters, ...(carry.length ? { carry } : {}), ...(depth ? { depth } : {}),
    ...(version === PLAYED_CHAMPIONSHIP_BOOK_V1 ? { rosterSnapshot: CHAMPIONSHIP_SENIOR_SQUAD_SNAPSHOT } : {}),
  };
}
