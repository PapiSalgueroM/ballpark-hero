import { addDays, daysBetween, isoDate, parseIsoDate, type CalDate } from '@/lib/calDate';
import { modelMatchInjury, readMajorInjury, readMatchInjury, type MajorInjury, type MatchInjury } from '@/lib/clubManagerInjuries';
import { keyedRng } from '@/lib/keyedRng';

const CLUBS = 20;
const ROUNDS = 38;
const CHAMPIONSHIP_LEAGUE_ROUNDS = 46;
const CHAMPIONSHIP_PLAYOFF_ROUNDS = 4;
export const CHAMPIONSHIP_AVAILABILITY_2026 = 'championship-2026-27-v1';
const MIN_STARTERS = 7;
const STARTERS = 11;
const PLAYERS_PER_SIDE = 16;
const MATCH_MINUTES = 90;
const MAX_PLAYERS = 640;
const LOAD_DAYS = 14;
const LOAD_CAP = 270;
const MATCH_INJURIES_PER_HOUR = 24.9 / 1000;

export type RivalPlayerAvailability = readonly [key: string, playedOn: string, load: number, matchInjury?: MatchInjury, majorInjury?: MajorInjury];
type RivalClubAvailability = readonly [club: string, round: number, date: string, startedKeys: readonly string[]];

export interface RivalAvailability {
  readonly version: 1;
  readonly season: number;
  readonly edition?: typeof CHAMPIONSHIP_AVAILABILITY_2026;
  readonly clubs: readonly RivalClubAvailability[];
  readonly players: readonly RivalPlayerAvailability[];
}

interface RivalRound {
  season: number;
  round: number;
  date: CalDate;
  seed: string | number;
}

export interface RivalSelectionContext extends RivalRound {
  club: string;
}

export interface RivalCandidate {
  key: string;
  rating: number;
  role: 'GK' | 'DEF' | 'MID' | 'ATT';
}

export interface RivalFixtureSide {
  club: string;
  startedKeys: readonly string[];
  players: readonly { key: string; minutes: number }[];
}

export interface RivalFixture extends RivalRound {
  key: string;
  duration?: 120;
  sides: readonly RivalFixtureSide[];
}

export interface RivalInjuryReceipt {
  club: string;
  key: string;
  matchInjury: MatchInjury;
  majorInjury?: MajorInjury;
}

export interface RivalFixtureSettlement {
  state: RivalAvailability;
  settled: boolean;
  injuries: readonly RivalInjuryReceipt[];
}

const playerIndexes = new WeakMap<RivalAvailability, ReadonlyMap<string, RivalPlayerAvailability>>();

function indexedPlayers(state: RivalAvailability): ReadonlyMap<string, RivalPlayerAvailability> {
  let players = playerIndexes.get(state);
  if (!players) {
    players = new Map(state.players.map(row => [row[0], row]));
    playerIndexes.set(state, players);
  }
  return players;
}

const validIdentity = (key: unknown): key is string => typeof key === 'string' && key.length > 0 && key.length <= 512;
const clubLimit = (state: RivalAvailability) => state.edition === CHAMPIONSHIP_AVAILABILITY_2026 ? 24 : CLUBS;
const playerLimit = (state: RivalAvailability) => state.edition === CHAMPIONSHIP_AVAILABILITY_2026 ? 768 : MAX_PLAYERS;
const validRound = (round: number, state: RivalAvailability) => Number.isInteger(round) && round >= 0
  && round < (state.edition === CHAMPIONSHIP_AVAILABILITY_2026 ? CHAMPIONSHIP_LEAGUE_ROUNDS + CHAMPIONSHIP_PLAYOFF_ROUNDS : ROUNDS);
const stableOrder = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function calendarDate(value: unknown): CalDate | null {
  if (typeof value !== 'string') return null;
  try { return parseIsoDate(value); } catch { return null; }
}

function validStarters(keys: readonly string[]): boolean {
  return Array.isArray(keys) && keys.length >= MIN_STARTERS && keys.length <= STARTERS
    && keys.every(validIdentity) && new Set(keys).size === keys.length;
}

function validPlayerRow(row: RivalPlayerAvailability): boolean {
  if (!Array.isArray(row) || row.length < 3 || row.length > 5 || !validIdentity(row[0])
    || !calendarDate(row[1]) || !Number.isInteger(row[2]) || row[2] < 0 || row[2] > LOAD_CAP) return false;
  if (row.length > 3 && (!readMatchInjury(row[3]) || row[3]?.injuredOn !== row[1])) return false;
  return row.length < 5 || (!!readMajorInjury(row[4]) && row[4]?.returnDate === row[3]?.returnDate);
}

export function readRivalAvailability(raw: unknown): RivalAvailability | null {
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as RivalAvailability;
  if (value.version !== 1 || !Number.isSafeInteger(value.season) || value.season < 1
    || (value.edition !== undefined && (value.edition !== CHAMPIONSHIP_AVAILABILITY_2026 || value.season !== 2026))
    || !Array.isArray(value.clubs) || value.clubs.length > clubLimit(value) || !Array.isArray(value.players) || value.players.length > playerLimit(value)) return null;
  if (!value.clubs.every(row => Array.isArray(row) && row.length === 4 && validIdentity(row[0])
    && validRound(row[1], value) && !!calendarDate(row[2]) && validStarters(row[3])) || new Set(value.clubs.map(row => row[0])).size !== value.clubs.length) return null;
  if (!value.players.every(validPlayerRow) || new Set(value.players.map(row => row[0])).size !== value.players.length) return null;
  return value;
}

/** A summer resets match load and XI continuity. A player can still be on the same dated injury. */
export function createRivalAvailability(season: number, carry?: RivalAvailability, openingDate?: CalDate): RivalAvailability {
  if (carry && carry.season >= season) return carry;
  const opening = openingDate ? isoDate(openingDate) : undefined;
  const players = carry?.players.flatMap((row): RivalPlayerAvailability[] => {
    const [key, playedOn, , injury, major] = row;
    if (!injury || (opening && injury.returnDate <= opening)) return [];
    return [major ? [key, playedOn, 0, injury, major] : [key, playedOn, 0, injury]];
  }) ?? [];
  return { version: 1, season, clubs: [], players };
}

function injuryOn(row: RivalPlayerAvailability | undefined, day: string): boolean {
  const injury = row?.[3];
  return !!injury && injury.injuredOn <= day && day < injury.returnDate;
}

export function rivalPlayerReady(state: RivalAvailability, key: string, date: CalDate): boolean {
  return !injuryOn(indexedPlayers(state).get(key), isoDate(date));
}

function recentMinutes(row: RivalPlayerAvailability | undefined, date: CalDate): number {
  if (!row) return 0;
  const played = calendarDate(row[1]);
  if (!played) return 0;
  const elapsed = daysBetween(played, date);
  return elapsed < 0 ? 0 : row[2] * Math.max(0, 1 - elapsed / LOAD_DAYS);
}

/** Selection priority only. The original row and rating remain available for match calculations. */
export function rivalSelectionPreferences<T extends RivalCandidate>(state: RivalAvailability, context: RivalSelectionContext,
  candidates: readonly T[],
): { player: T; preference: number; recentLoad: number }[] {
  const day = isoDate(context.date);
  if (context.season !== state.season || !validRound(context.round, state) || !calendarDate(day)) return [];
  const played = indexedPlayers(state);
  const previous = state.clubs.find(row => row[0] === context.club && row[1] < context.round && row[2] <= day);
  const starters = new Set(previous?.[3]);
  const managerPreference = keyedRng(`cm-rival-continuity|${context.seed}|${context.season}|${context.club}`)();
  const continuity = 0.55 + 1.6 * managerPreference;
  const lastFixture = previous ? calendarDate(previous[2]) : null;
  const shortTurnaround = lastFixture !== null && daysBetween(lastFixture, context.date) <= 4;
  // A short turnaround leaves less practice time for wholesale changes.
  const keepStarter = continuity + (shortTurnaround ? 1.15 : 0);
  const outfieldLoadCost = 0.055 + (0.5 - managerPreference) * 0.016;
  const seen = new Set<string>();
  return candidates.flatMap(player => {
    if (!validIdentity(player.key) || seen.has(player.key) || !Number.isFinite(player.rating)) return [];
    seen.add(player.key);
    const row = played.get(player.key);
    if (injuryOn(row, day)) return [];
    const recentLoad = recentMinutes(row, context.date);
    const preference = player.rating + (starters.has(player.key) ? keepStarter : 0) - recentLoad * (player.role === 'GK' ? 0.01 : outfieldLoadCost);
    return [{ player, preference, recentLoad }];
  }).sort((a, b) => b.preference - a.preference || b.player.rating - a.player.rating || stableOrder(a.player.key, b.player.key));
}

export function settleRivalFixture(state: RivalAvailability, fixture: RivalFixture): RivalFixtureSettlement {
  const rejected = { state, settled: false, injuries: [] };
  const day = isoDate(fixture.date);
  if (fixture.season !== state.season || !validRound(fixture.round, state) || !calendarDate(day) || !validIdentity(fixture.key)
    || fixture.sides.length < 1 || fixture.sides.length > 2) return rejected;
  const duration = fixture.duration ?? MATCH_MINUTES;
  if (duration !== MATCH_MINUTES && (duration !== 120 || state.edition !== CHAMPIONSHIP_AVAILABILITY_2026
    || fixture.round < CHAMPIONSHIP_LEAGUE_ROUNDS)) return rejected;

  const savedPlayers = indexedPlayers(state);
  const clubs = new Map(state.clubs.map(row => [row[0], row]));
  const seenClubs = new Set<string>();
  const seenPlayers = new Set<string>();
  // Every league round shares one calendar day. Check the whole fixture before adding either side.
  if (state.clubs.some(row => row[2] > day)) return rejected;
  for (const side of fixture.sides) {
    const previous = clubs.get(side.club);
    if (!validIdentity(side.club) || seenClubs.has(side.club) || (previous && previous[1] >= fixture.round)
      || !validStarters(side.startedKeys) || side.players.length > PLAYERS_PER_SIDE) return rejected;
    seenClubs.add(side.club);
    const participants = new Set(side.players.map(p => p.key));
    if (!side.startedKeys.every(key => participants.has(key))) return rejected;
    const starts = new Set(side.startedKeys);
    let minutesPlayed = 0;
    for (const p of side.players) {
      if (!validIdentity(p.key) || seenPlayers.has(p.key) || !Number.isInteger(p.minutes) || p.minutes < 0 || p.minutes > duration
        || (p.minutes === 0 && starts.has(p.key)) || injuryOn(savedPlayers.get(p.key), day)) return rejected;
      seenPlayers.add(p.key);
      minutesPlayed += p.minutes;
    }
    if (minutesPlayed > STARTERS * duration) return rejected;
  }

  const players = new Map(savedPlayers);
  if (!state.clubs.some(row => row[2] === day)) {
    const deadline = isoDate(addDays(fixture.date, -LOAD_DAYS));
    for (const [key, row] of players) {
      if (row[3] && row[3].returnDate > day) continue;
      if (row[1] <= deadline || row[2] === 0) players.delete(key);
      else if (row[3]) players.set(key, [row[0], row[1], row[2]]);
    }
  }
  const injuries: RivalInjuryReceipt[] = [];
  for (const side of fixture.sides) {
    clubs.set(side.club, [side.club, fixture.round, day, [...side.startedKeys]]);
    for (const { key, minutes } of side.players) {
      // A substitute on in added time can appear without nominal 90-minute exposure.
      if (!minutes) continue;
      const load = Math.min(LOAD_CAP, Math.round(recentMinutes(players.get(key), fixture.date) + minutes));
      const random = keyedRng(`cm-rival-match-injury|${fixture.seed}|${fixture.season}|${fixture.round}|${fixture.key}|${side.club}|${key}`);
      if (random() < (minutes / 60) * MATCH_INJURIES_PER_HOUR) {
        const outcome = modelMatchInjury(fixture.date, random);
        injuries.push({ club: side.club, key, ...outcome });
        players.set(key, outcome.majorInjury ? [key, day, load, outcome.matchInjury, outcome.majorInjury] : [key, day, load, outcome.matchInjury]);
      } else players.set(key, [key, day, load]);
    }
  }

  if (clubs.size > clubLimit(state) || players.size > playerLimit(state)) return rejected;
  const next: RivalAvailability = {
    version: 1, season: state.season,
    ...(state.edition ? { edition: state.edition } : {}),
    clubs: [...clubs.values()].sort((a, b) => stableOrder(a[0], b[0])),
    players: [...players.values()].sort((a, b) => stableOrder(a[0], b[0])),
  };
  playerIndexes.set(next, players);
  return {
    state: next,
    settled: true,
    injuries: injuries.sort((a, b) => stableOrder(a.key, b.key)),
  };
}
