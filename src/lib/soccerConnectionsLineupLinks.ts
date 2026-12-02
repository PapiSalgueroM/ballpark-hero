import packedDeck from '@/data/soccerConnectionsLineupLinksV1.json';
import { getTodayET, shuffledRange } from './dateUtils';

interface PackedDeck {
  calendarStart: string;
  fixtures: [id: string, team: string, opponent: string, date: string, competition: string, href: string][];
  players: [id: string, name: string][];
  groups: [first: number, second: number, eligiblePlayers: number[]][];
  // Four group indices followed by each group's four assigned player indices.
  boards: number[][];
}

export interface LineupLinksFixture {
  id: string;
  team: string;
  opponent: string;
  label: string;
  date: string;
  competition: string;
  href: string;
}

export interface LineupLinksGroup {
  id: string;
  fixtures: [LineupLinksFixture, LineupLinksFixture];
  playerIds: string[];
  eligiblePlayerIds: string[];
}

export interface LineupLinksPuzzle {
  id: string;
  day: string;
  players: { id: string; name: string }[];
  groups: LineupLinksGroup[];
}

/** Strings refer to Eastern calendar days. Dates refer to absolute instants. */
export function getLineupLinksPuzzle(date: string | Date = getTodayET()): LineupLinksPuzzle | null {
  if (date instanceof Date && !Number.isFinite(date.getTime())) return null;
  const day = typeof date === 'string' ? date : getTodayET(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const instant = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(instant) || new Date(instant).toISOString().slice(0, 10) !== day) return null;
  const deck = packedDeck as unknown as PackedDeck;
  function fixtureAt(index: number): LineupLinksFixture {
    const [id, team, opponent, date, competition, href] = deck.fixtures[index];
    return { id, team, opponent, label: team + ' vs ' + opponent, date, competition, href };
  }
  const offset = (instant - Date.parse(deck.calendarStart + 'T00:00:00Z')) / 86_400_000;
  const count = deck.boards.length;
  const board = deck.boards[((offset % count) + count) % count];
  const tiles = board.slice(4).map(index => {
    const [id, name] = deck.players[index];
    return { id, name };
  });
  const groups = board.slice(0, 4).map((groupIndex, slot): LineupLinksGroup => {
    const [first, second, eligible] = deck.groups[groupIndex];
    return {
      id: String(groupIndex),
      fixtures: [fixtureAt(first), fixtureAt(second)],
      playerIds: tiles.slice(slot * 4, slot * 4 + 4).map(tile => tile.id),
      eligiblePlayerIds: eligible.map(index => deck.players[index][0]),
    };
  });
  const id = 'lineup-links-v1-' + day;
  return { id, day, groups, players: shuffledRange(tiles.length, id).map(index => tiles[index]) };
}

export function judgeLineupLinksGuess(puzzle: LineupLinksPuzzle, playerIds: readonly string[], solvedGroupIds: readonly string[]):
  { kind: 'correct'; groupId: string } | { kind: 'miss' | 'overlap' } {
  if (playerIds.length !== 4 || new Set(playerIds).size !== 4) return { kind: 'miss' };
  const open = puzzle.groups.filter(group => !solvedGroupIds.includes(group.id));
  const available = new Set(open.flatMap(group => group.playerIds));
  if (!playerIds.every(id => available.has(id))) return { kind: 'miss' };
  const match = open.find(group => playerIds.every(id => group.playerIds.includes(id)));
  if (match) return { kind: 'correct', groupId: match.id };
  // Each board has one complete partition. Another eligible quartet blocks its completion.
  if (open.some(group => playerIds.every(id => group.eligiblePlayerIds.includes(id)))) return { kind: 'overlap' };
  return { kind: 'miss' };
}
