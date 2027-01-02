import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { RecordedBallot } from './soccerBallonHistory';

// Each block is self-contained. A player who changes clubs gets another
// entry. Never consult the current roster or substitute a newer identity.
const PER_BLOCK = 12;
const MAX_PACKED = 2304;
const MAX_TEXT = 48000;
const PREFIX = '1:';
type Identity = [name: string, nation: string, club: string, position: string];
type Performance = [apps: number, rating: number, cleanSheets?: number];
type Line = [identity: number, goals: number, assists: number, rolePoints: number,
  points: number, titles: number, performance: Performance | null,
  protection?: 'dominant' | 'podium' | null, careerRival?: true];
type Night = [year: number, rank: number | null, points: number, goals: number,
  assists: number, rolePoints: number, titles: number, flags: number, lines: Line[]];
type Block = [people: Identity[], honours: string[][], ballots: Night[]];

function dictionary<T extends string[]>() {
  const entries: T[] = [];
  const ids = new Map<string, number>();
  function index(item: T) {
    const key = JSON.stringify(item);
    const id = ids.get(key);
    if (id !== undefined) return id;
    ids.set(key, entries.length);
    return entries.push(item) - 1;
  }
  return { entries, index };
}

export function packBallots(records: RecordedBallot[]): string | null {
  if (!records.length || records.length > PER_BLOCK) return null;
  const people = dictionary<Identity>();
  const honours = dictionary<string[]>();
  const ballots: Night[] = records.map(({ year, playerRank, playerPoints, vote, nominees }) => {
    const flags = (vote.competitive ? 1 : 0) | (vote.eligible ? 2 : 0) | (vote.noAppearances ? 4 : 0);
    return [year, playerRank, playerPoints, vote.goals, vote.assists, vote.rolePoints,
      honours.index(vote.trophies), flags, nominees.map(n => {
        const p = n.performance;
        const stats: Performance | null = p ? [p.apps, p.rating] : null;
        if (stats && p?.cleanSheets !== undefined) stats.push(p.cleanSheets);
        const line: Line = [people.index([n.name, n.nationality, n.club, n.position]),
          n.goals, n.assists!, n.rolePoints!, n.points, honours.index(n.trophies), stats];
        if (n.protection || n.isCareerRival) line.push(n.protection ?? null);
        if (n.isCareerRival) line.push(true);
        return line;
      })];
  });
  const text = JSON.stringify([people.entries, honours.entries, ballots] satisfies Block);
  if (text.length > MAX_TEXT) return null;
  const packed = PREFIX + compressToUTF16(text);
  return packed.length <= MAX_PACKED ? packed : null;
}

// The caller also checks the recorded year, rank, points and nominees against
// the season and voting rules. A malformed page must never break career load.
export function unpackBallots(value: unknown): RecordedBallot[] | null {
  if (typeof value !== 'string' || !value.startsWith(PREFIX) || value.length > MAX_PACKED) return null;
  try {
    const raw = decompressFromUTF16(value.slice(PREFIX.length));
    if (!raw || raw.length > MAX_TEXT) return null;
    const [people, honours, ballots] = JSON.parse(raw) as Block;
    if (!Array.isArray(people) || !Array.isArray(honours) || !Array.isArray(ballots)
      || !ballots.length || ballots.length > PER_BLOCK) return null;
    return ballots.map(([year, playerRank, playerPoints, goals, assists, rolePoints, titles, flags, lines]) => {
      if (!Number.isInteger(flags) || flags < 0 || flags > 7 || !Array.isArray(lines) || lines.length !== 10)
        throw new Error('Invalid ballot');
      return {
        rules: 1, year, playerRank, playerPoints, playerNominated: playerRank !== null && playerRank <= 10,
        vote: { goals, assists, rolePoints, trophies: honours[titles], competitive: !!(flags & 1),
          eligible: !!(flags & 2), ...(flags & 4 ? { noAppearances: true } : {}) },
        nominees: lines.map(([id, scored, created, role, points, cups, stats, protection, rival], i) => {
          const [name, nationality, club, position] = people[id];
          return {
            name, nationality, club, position, isPlayer: i + 1 === playerRank, goals: scored, assists: created,
            rolePoints: role, points, trophies: honours[cups],
            ...(stats && { performance: { apps: stats[0], rating: stats[1],
              ...(stats[2] !== undefined && { cleanSheets: stats[2] }) } }),
            ...(protection && { protection }), ...(rival && { isCareerRival: true }),
          };
        }),
      };
    });
  } catch {
    return null;
  }
}
