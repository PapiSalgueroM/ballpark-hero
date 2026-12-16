import type { CHAMPIONSHIP_SENIOR_SQUAD_SNAPSHOT } from '@/data/clubManagerChampionshipSquads2026';
import type { Position } from '@/types/game';
import { daysBetween, isoDate, parseIsoDate } from './calDate';
import { ASSIST_SHARE } from './clubManagerGoalWeight';
import { dealAssist, dealGoals, type BookGoalKind, type BookMan } from './clubManagerLeagueBook';
import {
  readRivalAvailability, rivalSelectionPreferences,
  type RivalAvailability, type RivalCandidate, type RivalPlayerAvailability, type RivalSelectionContext,
} from './clubManagerRivalAvailability';
import { keyedRng } from './keyedRng';
import type { PlayedChampionshipBookFixture } from './soccerCareerChampionshipBook';
import type { PlayedLeagueAppearance, PlayedLeagueGoalEvent } from './soccerCareerPlayedLeague';

export const PLAYED_PREMIER_BOOK_V1 = 'premier-league-match-book-v1';
export const PLAYED_CHAMPIONSHIP_BOOK_V1 = 'championship-match-book-v1';
export const PLAYED_PREMIER_DEPTH_V1 = 'premier-league-squad-depth-v1';
export const PLAYED_PREMIER_DEPTH_V2 = 'premier-league-squad-depth-v2';
export type PlayedPremierDepth = typeof PLAYED_PREMIER_DEPTH_V1 | typeof PLAYED_PREMIER_DEPTH_V2;
type PlayedBookDepth = PlayedPremierDepth | typeof PLAYED_CHAMPIONSHIP_BOOK_V1;

export function isPlayedPremierDepth(value: unknown): value is PlayedPremierDepth {
  return value === PLAYED_PREMIER_DEPTH_V1 || value === PLAYED_PREMIER_DEPTH_V2;
}

export interface PlayedBookPlayer {
  id: string;
  name: string;
  pos: Position;
  ovr: number;
  identity: 'real' | 'fictional' | 'unknown' | 'you';
  academy?: true;
}

type BookPlayerRow = readonly [
  id: string, name: string, pos: Position, ovr: number, identity: PlayedBookPlayer['identity'], academy?: true,
];

export interface PlayedBookRoster {
  club?: string;
  players: readonly BookPlayerRow[];
  before?: { date: string; players: readonly BookPlayerRow[] };
}

export interface PlayedBookManifest {
  version: typeof PLAYED_PREMIER_BOOK_V1 | typeof PLAYED_CHAMPIONSHIP_BOOK_V1;
  schedule: PlayedLeagueBookView['schedule'];
  avatar: BookPlayerRow;
  rosters: readonly PlayedBookRoster[];
  carry?: readonly RivalPlayerAvailability[];
  depth?: PlayedPremierDepth;
  rosterSnapshot?: typeof CHAMPIONSHIP_SENIOR_SQUAD_SNAPSHOT;
}

const positions: readonly Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST'];

export function bookPosition(value: string): Position | undefined {
  return positions.find(position => position === value);
}

export function bookPlayerRow({ id, name, pos, ovr, identity, academy }: PlayedBookPlayer): BookPlayerRow {
  return academy ? [id, name, pos, ovr, identity, true] : [id, name, pos, ovr, identity];
}

export function readBookPlayer([id, name, pos, ovr, identity, academy]: BookPlayerRow): PlayedBookPlayer {
  return { id, name, pos, ovr, identity, ...(academy ? { academy } : {}) };
}

function validPlayerRow(row: unknown, avatar = false, depth = false): row is BookPlayerRow {
  return Array.isArray(row) && (row.length === 5 || (depth && !avatar && row.length === 6 && row[5] === true))
    && typeof row[0] === 'string' && row[0].length > 0 && row[0].length <= 512
    && typeof row[1] === 'string' && row[1].length > 0 && row[1].length <= 100
    && positions.includes(row[2]) && Number.isInteger(row[3]) && row[3] >= 1 && row[3] <= 100
    && (avatar ? row[4] === 'you' : row[4] === 'real' || row[4] === 'fictional' || row[4] === 'unknown');
}

function validRosterRows(rows: unknown, depth: boolean): rows is readonly BookPlayerRow[] {
  return Array.isArray(rows) && rows.length >= 11 && rows.length <= 32
    && Array.from(rows).every(row => validPlayerRow(row, false, depth))
    && new Set(rows.map(row => row[0])).size === rows.length;
}

export function validBookManifest(raw: unknown, clubs: number, year: number): raw is PlayedBookManifest {
  if (!raw || typeof raw !== 'object') return false;
  const book = raw as PlayedBookManifest;
  const depth = isPlayedPremierDepth(book.depth);
  const championship = book.version === PLAYED_CHAMPIONSHIP_BOOK_V1;
  if (championship ? clubs !== 24 || year !== 2026 || book.depth !== undefined || book.schedule !== 'championship-2026-27-v1'
    : book.version !== PLAYED_PREMIER_BOOK_V1 || (book.depth !== undefined && !depth)) return false;
  if (book.rosterSnapshot !== undefined && (!championship || book.rosterSnapshot !== 'eng-championship-2026-09-08-senior-v1')) return false;
  if (!validPlayerRow(book.avatar, true) || !Array.isArray(book.rosters) || book.rosters.length !== clubs) return false;
  if (!Array.from(book.rosters).every(roster => {
    if (!roster || (championship && (typeof roster.club !== 'string' || !roster.club.trim()))
      || !validRosterRows(roster.players, depth)) return false;
    if (roster.before === undefined) return true;
    if (!roster.before || typeof roster.before.date !== 'string' || !validRosterRows(roster.before.players, depth)) return false;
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

export interface PlayedBookCallUp {
  player: PlayedBookPlayer;
  reason: 'injury-cover' | 'recent-load' | 'starting-cover' | 'bench-cover';
  role: 'starter' | 'bench';
  replaces?: PlayedBookPlayer;
}

export interface PlayedBookSubstitution {
  minute: number;
  incoming: PlayedBookPlayer;
  outgoing: PlayedBookPlayer;
}

export type PlayedBookUse = { starts: number; minutes: number; matches: number; bench: number };

export interface PlayedBookSide {
  club: string;
  starters: PlayedBookPlayer[];
  bench: PlayedBookPlayer[];
  appearances: PlayedBookAppearance[];
  unavailable: { id: string; name: string; returnDate: string; identity: PlayedBookPlayer['identity'] }[];
  callUps?: PlayedBookCallUp[];
  substitutions?: PlayedBookSubstitution[];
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
export { roleOf as playedBookRole };

function readyPlayers(availability: RivalAvailability, match: RivalSelectionContext, roster: readonly PlayedBookPlayer[]) {
  return rivalSelectionPreferences(availability, match, roster.map(player => ({
    key: player.id, rating: player.ovr, role: roleOf(player.pos), player,
  })));
}

function naturalCover(candidate: PlayedBookPlayer, incumbent: PlayedBookPlayer): boolean {
  return roleSlots[roleOf(incumbent.pos)].some(positions => positions.includes(incumbent.pos) && positions.includes(candidate.pos))
    || candidate.pos === incumbent.pos;
}

function rotateStarter(availability: RivalAvailability, match: RivalSelectionContext,
  ranked: ReturnType<typeof readyPlayers>, starters: PlayedBookPlayer[], usage: ReadonlyMap<string, PlayedBookUse> | undefined,
  verifiedField: boolean,
) {
  const prior = availability.clubs.find(row => row[0] === match.club && row[1] < match.round);
  if (!prior) return;
  const short = daysBetween(parseIsoDate(prior[2]), match.date) <= 4;
  const oldXI = new Set(prior[3]);
  const selected = new Set(starters.map(player => player.id));
  const changes = starters.filter(player => player.identity !== 'you' && !oldXI.has(player.id)).length;
  const rotate = keyedRng(`${match.seed}|depth-start|${match.round}|${match.club}`);
  // A vacancy may have more than one competitive natural cover. This does not add another XI change.
  const vacancies = ranked.filter(({ player }) => selected.has(player.key) && !oldXI.has(player.key) && player.role !== 'GK');
  const ratingGap = verifiedField ? 16 : 7;
  const preferenceGap = verifiedField ? 15 : 7;
  const alternatives = vacancies.flatMap(incumbent => ranked.flatMap(alternate => {
    const fresh = alternate.player.player;
    if (selected.has(fresh.id) || oldXI.has(fresh.id) || !naturalCover(fresh, incumbent.player.player)
      || fresh.ovr < incumbent.player.rating - ratingGap || alternate.preference < incumbent.preference - preferenceGap) return [];
    const priorStarts = (usage?.get(incumbent.player.key)?.starts ?? 0) - (usage?.get(fresh.id)?.starts ?? 0);
    if (priorStarts < 1) return [];
    return [{ incumbent: incumbent.player.player, fresh, preference: Math.min(priorStarts, 5) + rotate() * 2 }];
  }));
  const cover = alternatives.sort((a, b) => b.preference - a.preference)[0];
  if (cover && rotate() < (short ? 0.82 : 0.94)) {
    starters[starters.indexOf(cover.incumbent)] = cover.fresh;
    return;
  }
  if (changes >= (short ? 2 : 3)) return;
  let choice: { fresh: PlayedBookPlayer; incumbent: PlayedBookPlayer; score: number } | undefined;
  for (const row of ranked) {
    const incumbent = row.player.player;
    if (!selected.has(incumbent.id) || !oldXI.has(incumbent.id) || incumbent.pos === 'GK' || row.recentLoad < 55) continue;
    for (const alternate of ranked) {
      const fresh = alternate.player.player;
      const recovery = row.recentLoad - alternate.recentLoad;
      if (selected.has(fresh.id) || !naturalCover(fresh, incumbent) || recovery < 42 || fresh.ovr < incumbent.ovr - 7) continue;
      const advantage = alternate.preference - row.preference + Math.min(3.6, recovery * 0.036);
      if (advantage <= 0) continue;
      const score = advantage + rotate() * 2 - Math.min(4, usage?.get(fresh.id)?.starts ?? 0) * 0.45;
      if (score > (choice?.score ?? 0)) choice = { fresh, incumbent, score };
    }
  }
  if (!choice) return;
  starters[starters.indexOf(choice.incumbent)] = choice.fresh;
  return choice;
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

function addBenchCover(match: RivalSelectionContext, ranked: ReturnType<typeof readyPlayers>,
  starters: readonly PlayedBookPlayer[], bench: PlayedBookPlayer[], usage: ReadonlyMap<string, PlayedBookUse> | undefined,
  verifiedField: boolean,
) {
  if (bench.length < 9) return;
  const selected = new Set([...starters, ...bench].map(player => player.id));
  const rotation = keyedRng(`${match.seed}|depth-bench|${match.round}|${match.club}`);
  const cover = ranked.filter(row => {
    const player = row.player.player;
    const ahead = starters.find(starter => naturalCover(player, starter));
    const support = bench.find(sub => naturalCover(player, sub));
    const firstMinutes = verifiedField && !usage?.get(player.id)?.matches;
    const gap = support && !firstMinutes ? 9 : 18;
    return !selected.has(player.id) && player.pos !== 'GK' && ahead
      && player.ovr >= (support?.ovr ?? ahead.ovr) - gap;
  });
  const extras = cover.map(row => ({ player: row.player.player,
    preference: row.preference - row.recentLoad * 0.035 - Math.min(10, (usage?.get(row.player.key)?.minutes ?? 0) / 30) + rotation() * 8 }))
    .sort((a, b) => b.preference - a.preference);
  const unused = verifiedField ? extras.find(row => !usage?.get(row.player.id)?.matches) : undefined;
  const first = unused?.player ?? extras[0]?.player;
  if (!first) return;
  bench[bench.length - 1] = first;
  const second = extras.find(row => roleOf(row.player.pos) !== roleOf(first.pos))?.player;
  if (second && rotation() < 0.65) bench[bench.length - 2] = second;
}

function playedMinutes(match: RivalSelectionContext, starters: readonly PlayedBookPlayer[], bench: readonly PlayedBookPlayer[],
  avatar?: PlayedBookAvatar, substitutions?: PlayedBookSubstitution[], usage?: ReadonlyMap<string, PlayedBookUse>,
  verifiedField = false,
): PlayedBookAppearance[] {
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
    substitutions?.push({ minute, incoming: replacement, outgoing: out.player });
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
      const available = active.filter(row => row.offAt === 91 && row.player.id !== avatarId && row.player.pos !== 'GK');
      const candidates = benchPool.filter(player => player.id !== avatarId && player.pos !== 'GK');
      let replacement = candidates[0];
      if (!replacement) break;
      if (substitutions && minute >= 81) {
        const late = keyedRng(`${match.seed}|depth-late|${match.round}|${match.club}|${minute}|${benchPool.length}`);
        const cover = candidates.filter(candidate => available.some(({ player }) => roleOf(candidate.pos) === roleOf(player.pos)
          && candidate.ovr >= player.ovr - 17));
        const natural = cover.filter(candidate => available.some(({ player }) => naturalCover(candidate, player)));
        const pool = natural.length && late() < 0.6 ? natural : cover;
        if (pool.length && late() < 0.85) {
          replacement = pool.map(player => ({ player, priority: late() * 5 - Math.min(8, (usage?.get(player.id)?.minutes ?? 0) / 32) }))
            .sort((a, b) => b.priority - a.priority)[0].player;
        }
        if (verifiedField) {
          const firstMinutes = (player: PlayedBookPlayer) => !usage?.get(player.id)?.matches;
          const hasNewAppearance = rows.some(row => row.onAt > 1 && row.player.id !== avatarId && firstMinutes(row.player));
          if (!hasNewAppearance) {
            const options = candidates.filter(candidate => firstMinutes(candidate) && available.some(({ player }) =>
              roleOf(candidate.pos) === roleOf(player.pos) && candidate.ovr >= player.ovr - 20));
            replacement = options.find(candidate => natural.includes(candidate)) ?? options[0] ?? replacement;
          }
        }
      }
      const natural = substitutions ? available.find(row => naturalCover(replacement, row.player)) : undefined;
      const removed = natural ?? available.filter(row => roleOf(row.player.pos) === roleOf(replacement.pos)).at(-1) ?? available.at(-1);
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
  roster: readonly PlayedBookPlayer[], avatar?: PlayedBookAvatar, depth?: PlayedBookDepth,
  usage?: ReadonlyMap<string, PlayedBookUse>,
): PlayedBookSide | null {
  const ranked = readyPlayers(availability, match, roster);
  const ready = ranked.map(row => row.player.player);
  const verifiedField = depth === PLAYED_PREMIER_DEPTH_V2 || depth === PLAYED_CHAMPIONSHIP_BOOK_V1;
  const avatarStarts = avatar?.appearance?.onAt === 1;
  const starters = startersOf(ready, avatarStarts ? avatar?.player : undefined);
  if (starters.length < 7) return null;
  const change = depth ? rotateStarter(availability, match, ranked, starters, usage, verifiedField) : undefined;
  const avatarOnBench = !avatarStarts && (avatar?.appearance || avatar?.unusedSubstitute);
  const bench = chooseBench(ready, starters, avatarOnBench ? avatar?.player : undefined);
  if (depth) addBenchCover(match, ranked, starters, bench, usage, verifiedField);
  const day = isoDate(match.date);
  const dates = new Map(availability.players.flatMap(([id, , , injury]) => (
    injury && injury.injuredOn <= day && day < injury.returnDate ? [[id, injury.returnDate] as const] : []
  )));
  const unavailable = roster.flatMap(({ id, name, identity }) => {
    const returnDate = dates.get(id);
    return returnDate ? [{ id, name, identity, returnDate }] : [];
  });
  const substitutions: PlayedBookSubstitution[] | undefined = depth ? [] : undefined;
  const appearances = playedMinutes(match, starters, bench, avatar, substitutions, usage, verifiedField);
  if (!depth) return { club: match.club, starters, bench, appearances, unavailable };
  const callUps: PlayedBookCallUp[] = [];
  for (const player of starters.filter(player => player.academy)) {
    const injured = roster.filter(senior => !senior.academy && senior.ovr >= player.ovr && dates.has(senior.id)
      && naturalCover(player, senior)).sort((a, b) => b.ovr - a.ovr)[0];
    const rested = change?.fresh.id === player.id ? change.incumbent : undefined;
    callUps.push(injured ? { player, role: 'starter', reason: 'injury-cover', replaces: injured }
      : rested ? { player, role: 'starter', reason: 'recent-load', replaces: rested }
        : { player, role: 'starter', reason: 'starting-cover' });
  }
  for (const player of bench.filter(player => player.academy)) callUps.push({ player, role: 'bench', reason: 'bench-cover' });
  return { club: match.club, starters, bench, appearances, unavailable, callUps, substitutions };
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
  halfTime?: [number, number];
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
  schedule: 'published-2026-27-pairs-v1' | 'premier-simulated-rounds-v1' | 'championship-2026-27-v1';
  depth?: PlayedBookDepth;
  avatarPosition?: Position;
  fixture: (id: string) => PlayedBookFixtureView | null;
  leaders: () => PlayedBookLeaders;
  withPlayoffs?: (matches: readonly PlayedChampionshipBookFixture[]) => PlayedLeagueBookView;
  playoffLeaders?: () => PlayedBookLeaders;
  carryInjuries?: () => readonly RivalPlayerAvailability[];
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
