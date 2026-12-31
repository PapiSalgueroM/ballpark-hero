import type { CareerState, ClubData } from './soccerCareerEngine';
import { leagueKeyInYear } from './soccerCareerLeague';
import archive from '@/data/italianCareerCalendar.json';
import { historicalMembers, priorStrength } from './soccerCareerHistoricalField';
import { fixtureClock } from './soccerCareerFixtureClock';

const opponents = new Map([
  ['ascoli', 'Ascoli'], ['bari', 'Bari'], ['benevento', 'Benevento'], ['brescia', 'Brescia'],
  ['carpi', 'Carpi'], ['catania', 'Catania'], ['cesena', 'Cesena'], ['chievo verona', 'Chievo Verona'],
  ['cremonese', 'Cremonese'], ['crotone', 'Crotone'], ['empoli', 'Empoli'], ['hellas verona', 'Hellas Verona'],
  ['livorno', 'Livorno'], ['messina', 'Messina'], ['novara', 'Novara'], ['palermo', 'Palermo'],
  ['pescara', 'Pescara'], ['pisa', 'Pisa'], ['reggina', 'Reggina'], ['salernitana', 'Salernitana'],
  ['sampdoria', 'Sampdoria'], ['siena', 'Siena'], ['spal ferrara', 'SPAL'], ['spezia', 'Spezia'], ['treviso', 'Treviso'],
]);
const calendars = new Map<string, ReturnType<typeof fixtureClock>>();

export function historicalSerieAMembers(year: number, club: string) {
  const field = historicalMembers('Serie A', year, club, opponents);
  const list = archive[year]?.clubs;
  return list && field?.every((name, i) => list[i] === name) ? field : null;
}

export function historicalSerieAStrength(year: number, previous?: readonly string[]) {
  return priorStrength(previous ?? archive[year]?.prior ?? [], 20);
}

const colours: Record<string, string> = {
  Ascoli: '#aaaeb2', Bari: '#dc2638', Benevento: '#efb410', Brescia: '#2274b9', Carpi: '#ed3746',
  Catania: '#2c7dcc', Cesena: '#bcbcbc', 'Chievo Verona': '#fad517', Cremonese: '#dc3844',
  Crotone: '#b31f3d', Empoli: '#2884e2', 'Hellas Verona': '#ffdd00', Livorno: '#aa3750',
  Messina: '#eabc30', Novara: '#389edd', Palermo: '#ff9fbc', Pescara: '#50bbea', Pisa: '#2078ca',
  Reggina: '#a53247', Salernitana: '#a5303f', Sampdoria: '#247ae2', Siena: '#afb3ba',
  SPAL: '#60badb', Spezia: '#d6d6d6', Treviso: '#62bbe5',
};

export function italianAcademyLeague(name: string, year: number) {
  return leagueKeyInYear({ name, league: 'Serie A' }, year) === 'Serie A' ? 'Serie A' : '';
}

// Use the senior year only to decide which paths are available. Never
// apply the future division or the finishing position to the youth team.
export function italianIntake(intake: number, age: 13 | 16, regular: ClubData[]): ClubData[] {
  const year = intake + 18 - age;
  if (!Number.isSafeInteger(intake) || (age !== 13 && age !== 16) || !archive[year]) return [];
  const field = historicalSerieAMembers(year, archive[year].clubs[0]);
  if (!field) return [];
  return field.map(name => {
    const club = regular.find(c => c.country === 'Italy' && c.name === name);
    const league = italianAcademyLeague(name, intake);
    if (club) return { ...club, league };
    return { id: 'it-academy-' + name.toLowerCase().replace(/ /g, '-'), name, country: 'Italy',
      tier: 4, color: colours[name] ?? '#5097bf', league };
  });
}

// A placement can extend the offer and trial pool for this academy
// player only. Existing saves without the marker use the original pool.
export function italianAcademyPool(career: CareerState, pool: ClubData[]): ClubData[] {
  const year = career.italianAcademyYear;
  const name = career.academyClubName;
  const first = career.seasons[0];
  if (!year || !archive[year] || !name || career.nationality !== 'Italy' || career.currentClubCountry !== 'Italy'
    || career.currentClub !== name + ' Youth' || first?.club !== career.currentClub || first.type !== 'youth'
    || (first.age !== 13 && first.age !== 16) || first.year + 18 - first.age !== year
    || career.seasons.at(-1)?.year !== year + career.age - 18) return pool;
  const senior = pool.map(c => c.country === 'Italy' ? { ...c, league: italianAcademyLeague(c.name, year) } : c);
  if (senior.some(c => c.name === name)) return senior;
  const parent = italianIntake(first.year, first.age, []).find(c => c.name === name);
  if (!parent) return pool;
  // The contract can use last season's performance, never the debut result.
  const tier = historicalSerieAStrength(year)(name) >= 3 ? 3 : 4;
  return [...senior, { ...parent, league: 'Serie A', tier }];
}

// Apply only the decision in force on the last completed match date.
// April restored all 15 points. May's ten replace the original penalty.
export function juventusRuling(year: number, through?: string) {
  if (year !== 2022 || !through || through < '2023-01-20') return;
  if (through < '2023-04-20') return { date: '2023-01-20', points: 15 } as const;
  if (through < '2023-05-22') return { date: '2023-04-20', points: 0 } as const;
  return { date: '2023-05-22', points: 10 } as const;
}

export function italianCalendar(year: number, club: string) {
  const source = archive[year];
  const mine = source?.clubs.indexOf(club) ?? -1;
  if (mine < 0) return null;
  const key = year + '/' + mine;
  const saved = calendars.get(key);
  if (saved) return saved;
  const matches = fixtureClock(year, source.rounds, mine, year === 2019);
  calendars.set(key, matches);
  return matches;
}
