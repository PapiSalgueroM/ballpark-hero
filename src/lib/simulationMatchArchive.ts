type MatchEdition = { startYear: number } & (
  | { sport: 'soccer'; competition: 'premier-league' | 'championship' }
  | { sport: 'basketball'; competition: 'nba'; worldId: string }
);

interface MatchRow {
  id: string;
  stage: 'regular' | 'postseason';
  round: number;
  /** The simulated calendar day supplied by the original fixture, when available. */
  date?: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}

/** Read view of an outcome already settled by its original sport engine. */
export interface MatchCompletedV1 extends MatchRow {
  kind: 'MatchCompleted';
  version: 1;
  edition: MatchEdition;
  homeScore: number;
  awayScore: number;
}

function isScore(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

/** Fixture IDs are scoped to the edition and save supplying these rows. */
export function indexCompletedMatches(edition: MatchEdition, rows: readonly MatchRow[]): ReadonlyMap<string, MatchCompletedV1> {
  const seen = new Set<string>();
  const completed = new Map<string, MatchCompletedV1>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new Error(`Duplicate fixture ${row.id}.`);
    seen.add(row.id);
    const { homeScore, awayScore } = row;
    if (homeScore === null && awayScore === null) continue;
    if (!isScore(homeScore) || !isScore(awayScore)) throw new Error(`Incomplete or invalid score for ${row.id}.`);
    completed.set(row.id, { ...row, kind: 'MatchCompleted', version: 1, edition, homeScore, awayScore });
  }
  return completed;
}
