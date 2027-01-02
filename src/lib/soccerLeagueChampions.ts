// Actual top-flight titles. Keep these results separate from simulated tables,
// awards, cup access and the transfer market. See docs/audits/league-winners.md.
import { LAST_PLAYED_SEASON } from '@/lib/soccerWorldTruth';

export const COUNTRIES = ['England', 'Spain', 'Italy', 'Germany', 'France'] as const;
type Champion = string | null;
type Winners = readonly [number, Champion, Champion, Champion, Champion, Champion];

// Start year, England, Spain, Italy, Germany, France. Null means formally unawarded.
const winners: readonly Winners[] = [
  [1990, 'Arsenal', 'Barcelona', 'Sampdoria', 'Kaiserslautern', 'Marseille'],
  [1991, 'Leeds United', 'Barcelona', 'AC Milan', 'VfB Stuttgart', 'Marseille'],
  [1992, 'Manchester United', 'Barcelona', 'AC Milan', 'Werder Bremen', null],
  [1993, 'Manchester United', 'Barcelona', 'AC Milan', 'Bayern Munich', 'Paris Saint-Germain'],
  [1994, 'Blackburn Rovers', 'Real Madrid', 'Juventus', 'Borussia Dortmund', 'Nantes'],
  [1995, 'Manchester United', 'Atlético Madrid', 'AC Milan', 'Borussia Dortmund', 'Auxerre'],
  [1996, 'Manchester United', 'Real Madrid', 'Juventus', 'Bayern Munich', 'Monaco'],
  [1997, 'Arsenal', 'Barcelona', 'Juventus', 'Kaiserslautern', 'Lens'],
  [1998, 'Manchester United', 'Barcelona', 'AC Milan', 'Bayern Munich', 'Bordeaux'],
  [1999, 'Manchester United', 'Deportivo La Coruña', 'Lazio', 'Bayern Munich', 'Monaco'],
  [2000, 'Manchester United', 'Real Madrid', 'Roma', 'Bayern Munich', 'Nantes'],
  [2001, 'Arsenal', 'Valencia', 'Juventus', 'Borussia Dortmund', 'Lyon'],
  [2002, 'Manchester United', 'Real Madrid', 'Juventus', 'Bayern Munich', 'Lyon'],
  [2003, 'Arsenal', 'Valencia', 'AC Milan', 'Werder Bremen', 'Lyon'],
  [2004, 'Chelsea', 'Barcelona', null, 'Bayern Munich', 'Lyon'],
  [2005, 'Chelsea', 'Barcelona', 'Inter Milan', 'Bayern Munich', 'Lyon'],
  [2006, 'Manchester United', 'Real Madrid', 'Inter Milan', 'VfB Stuttgart', 'Lyon'],
  [2007, 'Manchester United', 'Real Madrid', 'Inter Milan', 'Bayern Munich', 'Lyon'],
  [2008, 'Manchester United', 'Barcelona', 'Inter Milan', 'VfL Wolfsburg', 'Bordeaux'],
  [2009, 'Chelsea', 'Barcelona', 'Inter Milan', 'Bayern Munich', 'Marseille'],
  [2010, 'Manchester United', 'Barcelona', 'AC Milan', 'Borussia Dortmund', 'Lille'],
  [2011, 'Manchester City', 'Real Madrid', 'Juventus', 'Borussia Dortmund', 'Montpellier'],
  [2012, 'Manchester United', 'Barcelona', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2013, 'Manchester City', 'Atlético Madrid', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2014, 'Chelsea', 'Barcelona', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2015, 'Leicester City', 'Barcelona', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2016, 'Chelsea', 'Real Madrid', 'Juventus', 'Bayern Munich', 'Monaco'],
  [2017, 'Manchester City', 'Barcelona', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2018, 'Manchester City', 'Barcelona', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2019, 'Liverpool', 'Real Madrid', 'Juventus', 'Bayern Munich', 'Paris Saint-Germain'],
  [2020, 'Manchester City', 'Atlético Madrid', 'Inter Milan', 'Bayern Munich', 'Lille'],
  [2021, 'Manchester City', 'Real Madrid', 'AC Milan', 'Bayern Munich', 'Paris Saint-Germain'],
  [2022, 'Manchester City', 'Barcelona', 'Napoli', 'Bayern Munich', 'Paris Saint-Germain'],
  [2023, 'Manchester City', 'Real Madrid', 'Inter Milan', 'Bayer Leverkusen', 'Paris Saint-Germain'],
  [2024, 'Liverpool', 'Barcelona', 'Napoli', 'Bayern Munich', 'Paris Saint-Germain'],
  [2025, 'Arsenal', 'Barcelona', 'Inter Milan', 'Bayern Munich', 'Paris Saint-Germain'],
];

export function countryLeague(country: typeof COUNTRIES[number], year: number) {
  switch (country) {
    case 'England': return year < 1992 ? 'First Division' : 'Premier League';
    case 'Spain': return 'La Liga';
    case 'Italy': return 'Serie A';
    case 'Germany': return 'Bundesliga';
    case 'France': return year < 2002 ? 'Division 1' : 'Ligue 1';
  }
}

// The two games store dates differently. Derive a cutoff only from an
// established start or a finished year. Never reveal future results.
export function playerArchiveYear(rows: readonly { year?: number; type?: string }[]): number | null {
  let last: number | null = null;
  for (const row of rows) {
    if (!row || row.type !== 'playing' || !Number.isSafeInteger(row.year)) continue;
    const year = row.year!;
    if (year >= 1990 && (last === null || year > last)) last = year;
  }
  return last;
}

export function managerArchiveYear(start: number | undefined, season: number, complete: boolean): number | null {
  if (start == null || !Number.isSafeInteger(start) || start < 1990
    || !Number.isSafeInteger(season) || season < 1) return null;
  return start + season - (complete ? 1 : 2);
}

export function titleSeasons(through: number | null) {
  if (through === null || !Number.isSafeInteger(through)) return [];
  return winners.filter(([year]) => year <= through && year <= LAST_PLAYED_SEASON)
    .map(([year, ...titles]) => ({ year, titles })).reverse();
}

export function recordedTitles(through: number | null, country: typeof COUNTRIES[number]) {
  const counts = new Map<string, number>();
  const column = COUNTRIES.indexOf(country);
  for (const { titles } of titleSeasons(through)) {
    const winner = titles[column];
    if (winner) counts.set(winner, (counts.get(winner) ?? 0) + 1);
  }
  return [...counts].sort(([a, left], [b, right]) => right - left || a.localeCompare(b, 'en'));
}
