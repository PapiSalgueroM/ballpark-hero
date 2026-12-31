import type { CareerState, ClubData } from './soccerCareerEngine';
import { leagueKeyInYear } from './soccerCareerLeague';
import { clubKeyOf } from '@/data/clubRivalries';
import { frenchOrder } from '@/data/ligue1Seasons';
import { priorStrength } from './soccerCareerHistoricalField';

// A boolean opt-in was already used for 2004. Only the new intake opens the prior year.
type FrenchStart = boolean | 'from2003';
const firstSeason = (start: FrenchStart) => start === 'from2003' ? 2003 : start ? 2004 : 2005;
export function historicalLigue1Members(year: number, club: string, start: FrenchStart = false): string[] | null {
  if (!Number.isInteger(year) || year < firstSeason(start) || year > 2025 || typeof club !== 'string') return null;
  const field = frenchOrder[year];
  const own = clubKeyOf(club);
  if (!field.some(name => clubKeyOf(name) === own)) return null;
  // Replace aliases only after sorting. Fixture indices always use the canonical order.
  return [...field].sort().map(name => clubKeyOf(name) === own ? club : name);
}

export function historicalLigue1Strength(year: number, previous?: readonly string[]) {
  const order = previous ?? frenchOrder[year - 1] ?? [];
  return priorStrength(order, frenchOrder[year - 1]?.length ?? 20);
}

const frenchClub = (club: ClubData) => club.country === 'France' || club.name === 'Monaco';

export function frenchAcademyLeague(name: string, year: number) {
  return leagueKeyInYear({ name, league: 'Ligue 1' }, year) === 'Ligue 1' ? 'Ligue 1' : '';
}

// A club in the debut field need not be in the top flight at intake.
// Sort before displaying it so the future table cannot affect the choices.
export function frenchIntake(intake: number, age: 13 | 16, regular: ClubData[], start: FrenchStart = false): ClubData[] {
  const year = intake + 18 - age;
  if (!Number.isSafeInteger(intake) || (age !== 13 && age !== 16) || year < firstSeason(start) || year > 2025) return [];
  return [...frenchOrder[year]].sort((a, b) => a.localeCompare(b, 'fr')).map(name => {
    const club = regular.find(c => frenchClub(c) && c.name === name);
    const league = frenchAcademyLeague(name, intake);
    if (club) return { ...club, league };
    return { id: 'fr-academy-' + clubKeyOf(name).replace(/ /g, '-'), name, country: name === 'Monaco' ? 'Monaco' : 'France',
      tier: 4, color: '#5097bf', league };
  });
}

// Add only the selected academy to this player's offers. Do not put a
// current roster into the past, or use the debut season to price a deal.
export function frenchAcademyPool(career: CareerState, pool: ClubData[]): ClubData[] {
  const year = career.frenchAcademyYear;
  const name = career.academyClubName;
  const first = career.seasons[0];
  if (!year || !name || career.nationality !== 'France' || career.currentClub !== name + ' Youth'
    || first?.club !== career.currentClub || first.type !== 'youth' || first.clubCountry !== career.currentClubCountry
    || (first.age !== 13 && first.age !== 16) || first.year + 18 - first.age !== year
    || career.seasons.at(-1)?.year !== year + career.age - 18) return pool;
  const parent = frenchIntake(first.year, first.age, pool, career.frenchCalendar2003 === 1 ? 'from2003' : career.frenchCalendar2004 === 1).find(c => c.name === name);
  if (!parent || parent.country !== career.currentClubCountry) return pool;
  const senior = pool.map(c => frenchClub(c) ? { ...c, league: frenchAcademyLeague(c.name, year) } : c);
  if (senior.some(c => c.name === name)) return senior;
  const tier = historicalLigue1Strength(year)(name) >= 3 ? 3 : 4;
  return [...senior.filter(c => clubKeyOf(c.name) !== clubKeyOf(name)), { ...parent, league: 'Ligue 1', tier }];
}
