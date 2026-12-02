import startingXisV1 from '@/data/soccerGridStartingXisV1.json';
import { foldSpecialLatin } from './nameFold';

export const STARTING_XIS_MODE_ID = 'soccer-grid-starting-xis-v1';

export interface StartingXisRow {
  id: string;
  label: string;
  kind: 'club' | 'country';
}

export interface StartingXisClue { id: string; label: string }
export interface StartingXisPlayer { id: string; name: string }

export interface StartingXisPuzzle {
  id: string;
  date: string;
  rows: readonly StartingXisRow[];
  cols: readonly StartingXisClue[];
}

export type StartingXisVerdict =
  | 'listed-for-both'
  | 'not-listed-for-both-in-this-archive'
  | 'unverified-identity'
  | 'unverified-puzzle';

type PackedPlayer = [id: string, name: string, rowBits: number, clueBits: number, ...aliases: string[]];

interface StartingXisKey {
  version: 1;
  calendarStart: string;
  coverage: {
    lineups: number;
    identities: number;
    firstMatch: string;
    lastMatch: string;
  };
  rows: [id: string, label: string, kind: StartingXisRow['kind']][];
  cols: [id: string, label: string][];
  /** Six base-36 indices. The first three are teams and the last three are clues. */
  boards: string[];
  players: PackedPlayer[];
}

const key = startingXisV1 as unknown as StartingXisKey;
export const STARTING_XIS_ARCHIVE = Object.freeze({ ...key.coverage });

const rows = key.rows.map(([id, label, kind]) => Object.freeze({ id, label, kind }));
const cols = key.cols.map(([id, label]) => Object.freeze({ id, label }));
const normalize = (value: string) => foldSpecialLatin(value).normalize('NFKD').toLowerCase().replace(/[’']/g, '')
  .replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const players = key.players.map(([id, name, rowBits, clueBits, ...aliases]) => ({
  player: Object.freeze({ id, name }),
  rowBits,
  clueBits,
  names: [name, ...aliases].map(normalize),
}));
const indexed = new Map(players.map(player => [player.player.id, player]));
const PADDED_DAY = /^\d{4}-\d{2}-\d{2}$/;
const RELEASED_BOARD_ID = /^soccer-grid-starting-xis-v1-(\d{4})(\d{2})(\d{2})$/;
const DAY_MS = 86_400_000;

function utcDay(date: string): number | null {
  if (!PADDED_DAY.test(date)) return null;
  const instant = new Date(date + 'T00:00:00Z');
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === date
    ? instant.getTime() / DAY_MS : null;
}

const calendarStart = utcDay(key.calendarStart);

function indicesFor(date: string): number[] | null {
  const day = utcDay(date);
  if (day === null || calendarStart === null || key.version !== 1 || key.boards.length === 0) return null;
  const offset = day - calendarStart;
  const size = key.boards.length;
  const recipe = key.boards[((offset % size) + size) % size];
  if (!/^[0-9a-z]{6}$/.test(recipe)) return null;
  const indices = Array.from(recipe, digit => parseInt(digit, 36));
  return indices.every((i, slot) => slot < 3 ? Boolean(rows[i]) : Boolean(cols[i])) ? indices : null;
}

/** Give the engine an ISO date in the site's Eastern daily calendar. */
export function buildStartingXisPuzzle(date: string): StartingXisPuzzle | null {
  const indices = indicesFor(date);
  return indices && {
    id: STARTING_XIS_MODE_ID + '-' + date.replace(/-/g, ''),
    date,
    rows: indices.slice(0, 3).map(i => rows[i]),
    cols: indices.slice(3, 6).map(i => cols[i]),
  };
}

export function lookupStartingXisPlayer(id: string): StartingXisPlayer | null {
  return indexed.get(id)?.player ?? null;
}

function searchRank(name: string, query: string): number {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(' ' + query)) return 2;
  return name.includes(query) ? 3 : 4;
}

/** Search every anchored player, including those who match neither clue. */
export function searchStartingXisPlayers(query: string, limit = 15): StartingXisPlayer[] {
  const term = normalize(query);
  if (term.length < 2 || !Number.isSafeInteger(limit) || limit <= 0) return [];
  return players.map(({ player, names }) => ({ player, rank: Math.min(...names.map(name => searchRank(name, term))) }))
    .filter(item => item.rank < 4)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, Math.min(limit, 50))
    .map(item => item.player);
}

/** Absence applies only to the indexed starts. It never rules out a real career appearance. */
export function judgeStartingXisGuess(puzzleId: string, cellIndex: number, playerId: string): StartingXisVerdict {
  const id = RELEASED_BOARD_ID.exec(puzzleId);
  if (!id || !Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) return 'unverified-puzzle';
  const indices = indicesFor([id[1], id[2], id[3]].join('-'));
  if (!indices) return 'unverified-puzzle';
  const known = indexed.get(playerId);
  if (!known) return 'unverified-identity';
  const row = indices[Math.floor(cellIndex / 3)];
  const col = indices[3 + cellIndex % 3];
  return (known.rowBits & (1 << row)) !== 0 && (known.clueBits & (1 << col)) !== 0
    ? 'listed-for-both' : 'not-listed-for-both-in-this-archive';
}
