import type { UsSport } from './usCareerToCoach';

const optionalStats = {
  nba: ['mpg', 'spg', 'bpg', 'restGames', 'benchAppearances', 'clubWins', 'clubLosses',
    'poGames', 'poPpg', 'poRpg', 'poApg', 'poMpg', 'poSpg', 'poBpg'],
  mlb: ['slate', 'ab', 'hits', 'avg', 'hr', 'rbi', 'sb', 'wins', 'lossesP', 'era', 'so', 'saves', 'holds', 'obp',
    'doubles', 'poGames', 'poAppearances', 'poStrikeouts', 'poEra'],
  nfl: ['passYds', 'passTd', 'ints', 'rushYds', 'rushTd', 'rec', 'recYds', 'recTd', 'tackles', 'sacks', 'picks',
    'passDef', 'forcedFum', 'fgMade', 'fgAtt', 'longFg', 'poGames', 'poPlayerGames'],
  nhl: ['slate', 'goals', 'assists', 'points', 'wins', 'svpct', 'tandemStarts', 'poGames', 'poGoals', 'poAssists',
    'poPoints', 'poStarts', 'poWins', 'poSvpct'],
} satisfies Record<UsSport, readonly string[]>;

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const numeric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Check the saved lines before career totals or recaps read them. Earlier seasons may omit individual stats. */
export function readableUsCareerSeasonHistory(value: unknown, sport: UsSport): boolean {
  return Array.isArray(value) && value.every(row => record(row)
    && typeof row.team === 'string' && typeof row.teamResult === 'string'
    && Number.isSafeInteger(row.year) && numeric(row.age) && numeric(row.ovr) && numeric(row.salary)
    && numeric(row.games) && Number.isSafeInteger(row.games) && row.games >= 0
    && Array.isArray(row.awards) && row.awards.every(award => typeof award === 'string')
    && optionalStats[sport].every(key => row[key] === undefined || numeric(row[key]))
    && (sport !== 'nba' || (numeric(row.ppg) && numeric(row.rpg) && numeric(row.apg)))
    && (sport !== 'nfl' || row.poStats === undefined || (record(row.poStats) && Object.values(row.poStats).every(numeric))));
}
