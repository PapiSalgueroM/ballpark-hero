import type { Position } from '@/types/game';
import { isoDate, parseIsoDate } from './calDate';
import { ASSIST_SHARE } from './clubManagerGoalWeight';
import { dealAssist, dealGoals, type BookGoalKind, type BookMan } from './clubManagerLeagueBook';
import {
  readRivalAvailability, rivalSelectionPreferences,
  type RivalAvailability, type RivalCandidate, type RivalPlayerAvailability, type RivalSelectionContext,
} from './clubManagerRivalAvailability';
import { keyedRng } from './keyedRng';
import type { PlayedLeagueAppearance, PlayedLeagueGoalEvent } from './soccerCareerPlayedLeague';

export const PLAYED_PREMIER_BOOK_V1 = 'premier-league-match-book-v1';

export interface PlayedBookPlayer {
  id: string;
  name: string;
  pos: Position;
  ovr: number;
  identity: 'real' | 'fictional' | 'unknown' | 'you';
}

type BookPlayerRow = readonly [
  id: string, name: string, pos: Position, ovr: number, identity: PlayedBookPlayer['identity'],
];

export interface PlayedBookRoster {
  players: readonly BookPlayerRow[];
  before?: { date: string; players: readonly BookPlayerRow[] };
}

export interface PlayedBookManifest {
  version: typeof PLAYED_PREMIER_BOOK_V1;
  schedule: PlayedLeagueBookView['schedule'];
  avatar: BookPlayerRow;
  rosters: readonly PlayedBookRoster[];
  carry?: readonly RivalPlayerAvailability[];
}

const positions: readonly Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST'];

export function bookPosition(value: string): Position | undefined {
  return positions.find(position => position === value);
}

export function bookPlayerRow({ id, name, pos, ovr, identity }: PlayedBookPlayer): BookPlayerRow {
  return [id, name, pos, ovr, identity];
}

export function readBookPlayer([id, name, pos, ovr, identity]: BookPlayerRow): PlayedBookPlayer {
  return { id, name, pos, ovr, identity };
}

function validPlayerRow(row: unknown, avatar = false): row is BookPlayerRow {
  return Array.isArray(row) && row.length === 5
    && typeof row[0] === 'string' && row[0].length > 0 && row[0].length <= 512
    && typeof row[1] === 'string' && row[1].length > 0 && row[1].length <= 100
    && positions.includes(row[2]) && Number.isInteger(row[3]) && row[3] >= 1 && row[3] <= 100
    && (avatar ? row[4] === 'you' : row[4] === 'real' || row[4] === 'fictional' || row[4] === 'unknown');
}

function validRosterRows(rows: unknown): rows is readonly BookPlayerRow[] {
  return Array.isArray(rows) && rows.length >= 11 && rows.length <= 32
    && Array.from(rows).every(row => validPlayerRow(row))
    && new Set(rows.map(row => row[0])).size === rows.length;
}

export function validBookManifest(raw: unknown, clubs: number, year: number): raw is PlayedBookManifest {
  if (!raw || typeof raw !== 'object') return false;
  const book = raw as PlayedBookManifest;
  if (book.version !== PLAYED_PREMIER_BOOK_V1 || !validPlayerRow(book.avatar, true)
    || !Array.isArray(book.rosters) || book.rosters.length !== clubs) return false;
  if (!Array.from(book.rosters).every(roster => {
    if (!roster || !validRosterRows(roster.players)) return false;
    if (roster.before === undefined) return true;
    if (!roster.before || typeof roster.before.date !== 'string' || !validRosterRows(roster.before.players)) return false;
    try { return isoDate(parseIsoDate(roster.before.date)) === roster.before.date; } catch { return false; }
  })) return false;
  const ids = new Set([book.avatar[0]]);
  for (const roster of book.rosters as readonly PlayedBookRoster[]) {
    const rosterIds = new Set([...roster.players, ...(roster.before?.players ?? [])].map(row => row[0]));
    for (const id of rosterIds) {
      if (ids.has(id)) return false;
      ids.add(id);
    }
  }
  return book.carry === undefined || (!!readRivalAvailability({ version: 1, season: year, clubs: [], players: book.carry })
    && book.carry.every(([id, , minutes, injury]) => ids.has(id) && minutes === 0 && !!injury));
}

export interface PlayedBookAppearance extends PlayedLeagueAppearance {
  player: PlayedBookPlayer;
}

export interface PlayedBookSide {
  club: string;
  starters: PlayedBookPlayer[];
  bench: PlayedBookPlayer[];
  appearances: PlayedBookAppearance[];
  unavailable: { id: string; name: string; returnDate: string; identity: PlayedBookPlayer['identity'] }[];
}

export interface PlayedBookAvatar {
  player: PlayedBookPlayer;
  appearance: PlayedLeagueAppearance | null;
  unusedSubstitute?: boolean;
}

type Role = RivalCandidate['role'];
const roleSlots: Record<Role, readonly (readonly Position[])[]> = {
  GK: [['GK']],
  DEF: [['LB', 'LWB'], ['CB'], ['CB'], ['RB', 'RWB']],
  MID: [['CDM', 'CM'], ['CM', 'LM', 'RM'], ['CAM', 'CM']],
  ATT: [['LW'], ['ST', 'CF'], ['RW']],
};
const teamRoles: Role[] = ['GK', 'DEF', 'MID', 'ATT'];

function roleOf(pos: Position): Role {
  if (pos === 'GK') return 'GK';
  if (pos === 'LB' || pos === 'CB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM' || pos === 'LM' || pos === 'RM') return 'MID';
  return 'ATT';
}

function readyPlayers(availability: RivalAvailability, match: RivalSelectionContext, roster: readonly PlayedBookPlayer[]) {
  const ready = rivalSelectionPreferences(availability, match, roster.map(player => ({
    key: player.id, rating: player.ovr, role: roleOf(player.pos), player,
  })));
  return ready.map(row => row.player.player);
}

function startersOf(ready: readonly PlayedBookPlayer[], avatar?: PlayedBookPlayer): PlayedBookPlayer[] {
  const starters: PlayedBookPlayer[] = [];
  const used = new Set<string>();
  for (const role of teamRoles) {
    const candidates = ready.filter(player => roleOf(player.pos) === role);
    if (avatar && roleOf(avatar.pos) === role) candidates.unshift(avatar);
    const selected = roleSlots[role].map(positions => {
      const match = candidates.find(player => !used.has(player.id) && positions.includes(player.pos));
      if (match) used.add(match.id);
      return match;
    });
    for (const natural of selected) {
      const player = natural ?? candidates.find(row => !used.has(row.id));
      if (player) {
        starters.push(player);
        used.add(player.id);
      }
    }
  }
  if (!starters.some(player => player.pos === 'GK')) {
    const standIn = [...ready].reverse().find(player => !used.has(player.id)) ?? starters.pop();
    if (standIn) {
      starters.unshift({ ...standIn, pos: 'GK' });
      used.add(standIn.id);
    }
  }
  for (const player of ready) {
    if (starters.length === 11) break;
    if (!used.has(player.id) && player.pos !== 'GK') {
      starters.push(player);
      used.add(player.id);
    }
  }
  for (const player of ready) {
    if (starters.length === 11) break;
    if (!used.has(player.id) && player.pos === 'GK') starters.push({ ...player, pos: 'CB' });
  }
  return starters;
}

function chooseBench(ready: readonly PlayedBookPlayer[], starters: readonly PlayedBookPlayer[], avatar?: PlayedBookPlayer): PlayedBookPlayer[] {
  const startingIds = new Set(starters.map(player => player.id));
  const remaining = ready.filter(player => !startingIds.has(player.id));
  const bench = avatar ? [avatar] : [];
  const keeper = remaining.find(player => player.pos === 'GK');
  if (keeper && avatar?.pos !== 'GK') bench.push(keeper);
  for (const role of teamRoles.slice(1)) {
    const cover = remaining.find(player => roleOf(player.pos) === role);
    if (cover) bench.push(cover);
  }
  for (const player of remaining) {
    if (bench.length === 9) break;
    if (player.pos !== 'GK' && !bench.includes(player)) bench.push(player);
  }
  return bench;
}

function playedMinutes(match: RivalSelectionContext, starters: readonly PlayedBookPlayer[], bench: readonly PlayedBookPlayer[],
  avatar?: PlayedBookAvatar): PlayedBookAppearance[] {
  const rows: PlayedBookAppearance[] = starters.map(player => ({ player, onAt: 1, offAt: 91 }));
  const benchPool = [...bench];
  const windows = new Set<number>();
  const avatarPlay = avatar?.appearance;
  const avatarId = avatar?.player.id;
  const forcedMinutes = (avatarPlay ? [avatarPlay.onAt, avatarPlay.offAt] : []).filter(minute => minute > 1 && minute < 91);
  const random = keyedRng(`${match.seed}|substitutions|${match.round}|${match.club}`);
  const subRoll = random();
  const target = subRoll < 0.10 ? 3 : subRoll < 0.74 ? 4 : 5;
  const early = 60 + Math.floor(random() * 8);
  const middle = 71 + Math.floor(random() * 8);
  const late = 82 + Math.floor(random() * 7);
  const npcMinutes = [early, middle, middle, late, late].slice(0, Math.max(0, target - forcedMinutes.length));
  const allMinutes = [...new Set([...forcedMinutes, ...npcMinutes])].sort((a, b) => a - b);

  function change(out: PlayedBookAppearance, replacement: PlayedBookPlayer, minute: number) {
    out.offAt = minute;
    rows.push({ player: replacement, onAt: minute, offAt: 91 });
    const benchIndex = benchPool.findIndex(player => player.id === replacement.id);
    benchPool.splice(benchIndex, 1);
    if (minute !== 46) windows.add(minute);
  }

  for (const minute of allMinutes) {
    const active = rows.filter(row => row.onAt < minute && row.offAt === 91);
    if (forcedMinutes.includes(minute)) {
      if (avatarPlay?.onAt === minute && avatar) {
        const available = active.filter(row => (row.player.pos === 'GK') === (avatar.player.pos === 'GK'));
        const replaced = available.filter(row => roleOf(row.player.pos) === roleOf(avatar.player.pos)).at(-1) ?? available.at(-1);
        if (replaced) change(replaced, avatar.player, minute);
      } else {
        const player = active.find(row => row.player.id === avatarId);
        const replacements = benchPool.filter(sub => sub.id !== avatarId && (sub.pos === 'GK') === (player?.player.pos === 'GK'));
        const cover = replacements.find(sub => player && roleOf(sub.pos) === roleOf(player.player.pos)) ?? replacements[0];
        const outfieldCover = player?.player.pos === 'GK' ? benchPool.find(sub => sub.id !== avatarId) : undefined;
        const replacement = cover ?? (outfieldCover ? { ...outfieldCover, pos: 'GK' as const } : undefined);
        if (player && replacement) change(player, replacement, minute);
      }
    }

    const remainingForced = forcedMinutes.filter(value => value > minute && value !== 46).length;
    if (!windows.has(minute) && windows.size + remainingForced >= 3) continue;
    for (const subMinute of npcMinutes) {
      if (subMinute !== minute) continue;
      const replacement = benchPool.find(player => player.id !== avatarId && player.pos !== 'GK');
      if (!replacement) break;
      const available = active.filter(row => row.offAt === 91 && row.player.id !== avatarId && row.player.pos !== 'GK');
      const removed = available.filter(row => roleOf(row.player.pos) === roleOf(replacement.pos)).at(-1) ?? available.at(-1);
      if (removed) change(removed, replacement, minute);
    }
  }
  if (avatarPlay && avatarPlay.offAt < 91) {
    const player = rows.find(row => row.player.id === avatarId);
    if (player) player.offAt = avatarPlay.offAt;
  }
  return rows;
}

export function playedBookSide(availability: RivalAvailability, match: RivalSelectionContext,
  roster: readonly PlayedBookPlayer[], avatar?: PlayedBookAvatar,
): PlayedBookSide | null {
  const ready = readyPlayers(availability, match, roster);
  const avatarStarts = avatar?.appearance?.onAt === 1;
  const starters = startersOf(ready, avatarStarts ? avatar?.player : undefined);
  if (starters.length < 7) return null;
  const avatarOnBench = !avatarStarts && (avatar?.appearance || avatar?.unusedSubstitute);
  const bench = chooseBench(ready, starters, avatarOnBench ? avatar?.player : undefined);
  const day = isoDate(match.date);
  const dates = new Map(availability.players.flatMap(([id, , , injury]) => (
    injury && injury.injuredOn <= day && day < injury.returnDate ? [[id, injury.returnDate] as const] : []
  )));
  const unavailable = roster.flatMap(({ id, name, identity }) => {
    const returnDate = dates.get(id);
    return returnDate ? [{ id, name, identity, returnDate }] : [];
  });
  return { club: match.club, starters, bench, appearances: playedMinutes(match, starters, bench, avatar), unavailable };
}

export interface PlayedBookGoal {
  kind: BookGoalKind;
  scorer: PlayedBookPlayer | null;
  assist: PlayedBookPlayer | null;
}

export interface PlayedBookFixtureView {
  date: string;
  played: boolean;
  home: PlayedBookSide;
  away: PlayedBookSide;
  goals: (PlayedBookGoal & { minute: number; side: 'home' | 'away' })[];
  injuries: { club: string; player: PlayedBookPlayer; returnDate: string; days: number }[];
}

export interface PlayedBookLeader {
  player: PlayedBookPlayer;
  club: string;
  goals: number;
  assists: number;
}

export interface PlayedBookLeaders {
  players: PlayedBookLeader[];
  named: number;
  unnamed: number;
  ownGoals: number;
  matches: number;
}

export interface PlayedLeagueBookView {
  schedule: 'published-2026-27-pairs-v1' | 'premier-simulated-rounds-v1';
  fixture: (id: string) => PlayedBookFixtureView | null;
  leaders: () => PlayedBookLeaders;
}

const normalGoalRules = { pen: 0.08, fk: 0.04, ownGoalOneIn: 32, assist: ASSIST_SHARE, taker: true };
const assistedGoalRules = { ...normalGoalRules, pen: 0, fk: 0, ownGoalOneIn: Infinity, assist: 0, taker: false };

export function bookMan(player: PlayedBookPlayer): BookMan {
  return { n: player.name, p: player.pos, r: player.ovr, g: player.identity === 'fictional',
    e: player.identity === 'unknown' ? true : undefined, key: player.id };
}

export function creditPlayedBookGoal(key: string, appearances: readonly PlayedBookAppearance[],
  minute: number, avatarCredit?: PlayedLeagueGoalEvent['credit'],
): PlayedBookGoal | null {
  const onPitch = appearances.filter(row => row.onAt <= minute && minute < row.offAt).map(row => row.player);
  const avatar = onPitch.find(player => player.identity === 'you');
  if (avatarCredit && !avatar) return null;
  const teammates = onPitch.filter(player => player.identity !== 'you').map(bookMan);
  const named = (player: BookMan | null) => (player && !player.e ? onPitch.find(row => row.id === player.key) ?? null : null);
  if (avatarCredit === 'player' && avatar) {
    return { kind: 'open', scorer: avatar, assist: named(dealAssist(key, bookMan(avatar), teammates, normalGoalRules)) };
  }
  const [goal] = dealGoals(key, 1, teammates, avatarCredit === 'assist' ? assistedGoalRules : normalGoalRules);
  return { kind: goal.kind, scorer: named(goal.scorer), assist: avatarCredit === 'assist' && avatar ? avatar : named(goal.assist) };
}
