import { clubKeyOf } from '@/data/clubRivalries';
import { ledgerLeague } from './soccerCareerLeague';
import { playedFormats } from './soccerCareerPlayedFormats';

/** Real participants, simulated fixtures. Never seed the draw or the
 * opening table with the order in which a source listed the final table. */
export function historicalMembers(league: 'Premier League' | 'Bundesliga' | 'La Liga' | 'Serie A', year: number, club: string, opponents: ReadonlyMap<string, string>): string[] | null {
  if (!Number.isInteger(year) || year < 2005 || year > 2025 || typeof club !== 'string' || !club.trim()) return null;
  const field = ledgerLeague(league, year);
  if (!field || field.size !== playedFormats[league].clubs || field.name !== league) return null;
  const names = [...field.clubs];
  for (const keys of field.others) {
    const found = keys.split('|').map(k => opponents.get(k)).find(name => name !== undefined);
    if (!found) return null;
    names.push(found);
  }
  const own = clubKeyOf(club);
  const keys = new Set(names.map(clubKeyOf));
  if (names.length !== field.size || keys.size !== field.size || !keys.has(own)) return null;
  return names.sort().map(name => clubKeyOf(name) === own ? club : name);
}

// Opening strength uses only a completed season. The table in this save takes
// precedence over the reference table. A promoted side starts at the base
// strength, as does a side without a reliable prior top-flight result.
export function priorStrength(table: readonly string[], size: number) {
  const ranks = new Map(table.map((name, index) => [clubKeyOf(name), index]));
  return (name: string) => {
    const index = ranks.get(clubKeyOf(name));
    return index === undefined ? 1 : 4.5 - 3.5 * index / (size - 1);
  };
}
