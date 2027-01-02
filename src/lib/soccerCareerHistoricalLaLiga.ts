import type { ClubData } from './soccerCareerEngine';
import { ledgerLeague } from './soccerCareerLeague';
import { historicalMembers, priorStrength } from './soccerCareerHistoricalField';

// Source aliases fill out the schedule independently of the current club pool.
const opponents = new Map([
  ['albacete', 'Albacete'],
  ['almeria', 'Almería'],
  ['cadiz', 'Cádiz'],
  ['cordoba', 'Córdoba'],
  ['eibar', 'Eibar'],
  ['gimnastic de tarragona', 'Gimnàstic de Tarragona'],
  ['granada', 'Granada'],
  ['hercules', 'Hercules'],
  ['huesca', 'Huesca'],
  ['las palmas', 'Las Palmas'],
  ['leganes', 'Leganés'],
  ['mallorca', 'Mallorca'],
  ['numancia', 'Numancia'],
  ['real murcia', 'Real Murcia'],
  ['real oviedo', 'Real Oviedo'],
  ['real valladolid', 'Real Valladolid'],
  ['real zaragoza', 'Real Zaragoza'],
  ['recreativo huelva', 'Recreativo Huelva'],
  ['sporting gijon', 'Sporting Gijón'],
  ['tenerife', 'Tenerife'],
  ['xerez', 'Xerez'],
]);

// These clubs are opponent-only in the older fields. A dated intake can
// place the new player at one of them without importing a modern squad,
// changing any existing random draw, or putting it on the open market.
const colours: Record<string, string> = {
  'Almería': '#cf303a', 'Cádiz': '#ebc934', 'Córdoba': '#18a761', Eibar: '#8f2242',
  'Gimnàstic de Tarragona': '#c92b38', Granada: '#c8102e', Hercules: '#3384cf',
  Huesca: '#2362a3', 'Las Palmas': '#ffe23e', 'Leganés': '#4381cd', Mallorca: '#e20613',
  Numancia: '#ce394b', 'Real Murcia': '#cb3549', 'Real Oviedo': '#2b7fc4',
  'Real Valladolid': '#a26bd3', 'Real Zaragoza': '#3986d4', 'Recreativo Huelva': '#328cd6',
  'Sporting Gijón': '#d33845', Tenerife: '#315bb1', Xerez: '#3479bc',
};

function archivedClubs(year: number) {
  const field = ledgerLeague('La Liga', year);
  return (field?.others ?? []).flatMap(keys => {
    const key = keys.split('|').find(alias => opponents.has(alias));
    return key ? [{ key, name: opponents.get(key)! }] : [];
  });
}

export function spanishAcademyClubs(intake: number, age: 13 | 16): ClubData[] {
  const first = intake + 18 - age;
  if (!Number.isInteger(intake) || first < 2005 || first > 2025 || (age !== 13 && age !== 16)) return [];
  const atIntake = new Set(archivedClubs(intake).map(c => c.name));
  return archivedClubs(first).map(({ key, name }) => ({
    id: 'es-academy-' + key.replace(/ /g, '-'), name, country: 'Spain',
    // A development placement. No assumption about the lower division
    // when the first team was outside the recorded league at intake.
    tier: 4, color: colours[name] ?? '#5097bf', league: atIntake.has(name) ? 'La Liga' : '',
  })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function spanishGraduateClub(name: string, first: number): ClubData | undefined {
  const club = spanishAcademyClubs(first - 2, 16).find(c => c.name === name);
  if (!club) return;
  // Only the completed campaign before the contract can affect its terms.
  const tier = historicalLaLigaStrength(first)(name) >= 3 ? 3 : 4;
  return { ...club, league: 'La Liga', tier };
}

export function historicalLaLigaMembers(year: number, club: string) {
  return historicalMembers('La Liga', year, club, opponents);
}

export function historicalLaLigaStrength(year: number, previous?: readonly string[]) {
  return priorStrength(previous ?? referenceOrder[year - 1] ?? [], 20);
}

// Only the previous campaign is used. Source positions are from
// scripts/data/leagueSeasons/la-liga.json. For 2010/11 see the six-match
// check in scripts/qa/spanishSeasons.mjs for Zaragoza, Levante and Sociedad.
const referenceOrder: Readonly<Record<number, readonly string[]>> = {
  2004: ['Barcelona', 'Real Madrid', 'Villarreal', 'Real Betis', 'Espanyol', 'Sevilla', 'Valencia', 'Deportivo', 'Athletic Bilbao', 'Malaga', 'Atletico Madrid', 'Real Zaragoza', 'Getafe', 'Real Sociedad', 'Osasuna', 'Racing Santander', 'Mallorca', 'Levante', 'Numancia', 'Albacete'],
  2005: ['Barcelona', 'Real Madrid', 'Valencia', 'Osasuna', 'Sevilla', 'Celta Vigo', 'Villarreal', 'Deportivo', 'Getafe', 'Atletico Madrid', 'Real Zaragoza', 'Athletic Bilbao', 'Mallorca', 'Real Betis', 'Espanyol', 'Real Sociedad', 'Racing Santander', 'Alaves', 'Cádiz', 'Malaga'],
  2006: ['Real Madrid', 'Barcelona', 'Sevilla', 'Valencia', 'Villarreal', 'Real Zaragoza', 'Atletico Madrid', 'Recreativo Huelva', 'Getafe', 'Racing Santander', 'Espanyol', 'Mallorca', 'Deportivo', 'Osasuna', 'Levante', 'Real Betis', 'Athletic Bilbao', 'Celta Vigo', 'Real Sociedad', 'Gimnàstic de Tarragona'],
  2007: ['Real Madrid', 'Villarreal', 'Barcelona', 'Atletico Madrid', 'Sevilla', 'Racing Santander', 'Mallorca', 'Almería', 'Deportivo', 'Valencia', 'Athletic Bilbao', 'Espanyol', 'Real Betis', 'Getafe', 'Real Valladolid', 'Recreativo Huelva', 'Osasuna', 'Real Zaragoza', 'Real Murcia', 'Levante'],
  2008: ['Barcelona', 'Real Madrid', 'Sevilla', 'Atletico Madrid', 'Villarreal', 'Valencia', 'Deportivo', 'Malaga', 'Mallorca', 'Espanyol', 'Almería', 'Racing Santander', 'Athletic Bilbao', 'Sporting Gijón', 'Osasuna', 'Real Valladolid', 'Getafe', 'Real Betis', 'Numancia', 'Recreativo Huelva'],
  2009: ['Barcelona', 'Real Madrid', 'Valencia', 'Sevilla', 'Mallorca', 'Getafe', 'Villarreal', 'Athletic Bilbao', 'Atletico Madrid', 'Deportivo', 'Espanyol', 'Osasuna', 'Almería', 'Real Zaragoza', 'Sporting Gijón', 'Racing Santander', 'Malaga', 'Real Valladolid', 'Tenerife', 'Xerez'],
  2010: ['Barcelona', 'Real Madrid', 'Valencia', 'Villarreal', 'Sevilla', 'Athletic Bilbao', 'Atletico Madrid', 'Espanyol', 'Osasuna', 'Sporting Gijón', 'Malaga', 'Racing Santander', 'Real Zaragoza', 'Levante', 'Real Sociedad', 'Getafe', 'Mallorca', 'Deportivo', 'Hercules', 'Almería'],
  2011: ['Real Madrid', 'Barcelona', 'Valencia', 'Malaga', 'Atletico Madrid', 'Levante', 'Osasuna', 'Mallorca', 'Sevilla', 'Athletic Bilbao', 'Getafe', 'Real Sociedad', 'Real Betis', 'Espanyol', 'Rayo Vallecano', 'Real Zaragoza', 'Granada', 'Villarreal', 'Sporting Gijón', 'Racing Santander'],
  2012: ['Barcelona', 'Real Madrid', 'Atletico Madrid', 'Real Sociedad', 'Valencia', 'Malaga', 'Real Betis', 'Rayo Vallecano', 'Sevilla', 'Getafe', 'Levante', 'Athletic Bilbao', 'Espanyol', 'Real Valladolid', 'Granada', 'Osasuna', 'Celta Vigo', 'Mallorca', 'Deportivo', 'Real Zaragoza'],
  2013: ['Atletico Madrid', 'Barcelona', 'Real Madrid', 'Athletic Bilbao', 'Sevilla', 'Villarreal', 'Real Sociedad', 'Valencia', 'Celta Vigo', 'Levante', 'Malaga', 'Rayo Vallecano', 'Getafe', 'Espanyol', 'Granada', 'Elche', 'Almería', 'Osasuna', 'Real Valladolid', 'Real Betis'],
  2014: ['Barcelona', 'Real Madrid', 'Atletico Madrid', 'Valencia', 'Sevilla', 'Villarreal', 'Athletic Bilbao', 'Celta Vigo', 'Malaga', 'Espanyol', 'Rayo Vallecano', 'Real Sociedad', 'Elche', 'Levante', 'Getafe', 'Deportivo', 'Granada', 'Eibar', 'Almería', 'Córdoba'],
  2015: ['Barcelona', 'Real Madrid', 'Atletico Madrid', 'Villarreal', 'Athletic Bilbao', 'Celta Vigo', 'Sevilla', 'Malaga', 'Real Sociedad', 'Real Betis', 'Las Palmas', 'Valencia', 'Espanyol', 'Eibar', 'Deportivo', 'Granada', 'Sporting Gijón', 'Rayo Vallecano', 'Getafe', 'Levante'],
  2016: ['Real Madrid', 'Barcelona', 'Atletico Madrid', 'Sevilla', 'Villarreal', 'Real Sociedad', 'Athletic Bilbao', 'Espanyol', 'Alaves', 'Eibar', 'Malaga', 'Valencia', 'Celta Vigo', 'Las Palmas', 'Real Betis', 'Deportivo', 'Leganés', 'Sporting Gijón', 'Osasuna', 'Granada'],
  2017: ['Barcelona', 'Atletico Madrid', 'Real Madrid', 'Valencia', 'Villarreal', 'Real Betis', 'Sevilla', 'Getafe', 'Eibar', 'Girona', 'Espanyol', 'Real Sociedad', 'Celta Vigo', 'Alaves', 'Levante', 'Athletic Bilbao', 'Leganés', 'Deportivo', 'Las Palmas', 'Malaga'],
  2018: ['Barcelona', 'Atletico Madrid', 'Real Madrid', 'Valencia', 'Getafe', 'Sevilla', 'Espanyol', 'Athletic Bilbao', 'Real Sociedad', 'Real Betis', 'Alaves', 'Eibar', 'Leganés', 'Villarreal', 'Levante', 'Real Valladolid', 'Celta Vigo', 'Girona', 'Huesca', 'Rayo Vallecano'],
  2019: ['Real Madrid', 'Barcelona', 'Atletico Madrid', 'Sevilla', 'Villarreal', 'Real Sociedad', 'Granada', 'Getafe', 'Valencia', 'Osasuna', 'Athletic Bilbao', 'Levante', 'Real Valladolid', 'Eibar', 'Real Betis', 'Alaves', 'Celta Vigo', 'Leganés', 'Mallorca', 'Espanyol'],
  2020: ['Atletico Madrid', 'Real Madrid', 'Barcelona', 'Sevilla', 'Real Sociedad', 'Real Betis', 'Villarreal', 'Celta Vigo', 'Granada', 'Athletic Bilbao', 'Osasuna', 'Cádiz', 'Valencia', 'Levante', 'Getafe', 'Alaves', 'Elche', 'Huesca', 'Real Valladolid', 'Eibar'],
  2021: ['Real Madrid', 'Barcelona', 'Atletico Madrid', 'Sevilla', 'Real Betis', 'Real Sociedad', 'Villarreal', 'Athletic Bilbao', 'Valencia', 'Osasuna', 'Celta Vigo', 'Rayo Vallecano', 'Elche', 'Espanyol', 'Getafe', 'Mallorca', 'Cádiz', 'Granada', 'Levante', 'Alaves'],
  2022: ['Barcelona', 'Real Madrid', 'Atletico Madrid', 'Real Sociedad', 'Villarreal', 'Real Betis', 'Osasuna', 'Athletic Bilbao', 'Mallorca', 'Girona', 'Rayo Vallecano', 'Sevilla', 'Celta Vigo', 'Cádiz', 'Getafe', 'Valencia', 'Almería', 'Real Valladolid', 'Espanyol', 'Elche'],
  2023: ['Real Madrid', 'Barcelona', 'Girona', 'Atletico Madrid', 'Athletic Bilbao', 'Real Sociedad', 'Real Betis', 'Villarreal', 'Valencia', 'Alaves', 'Osasuna', 'Getafe', 'Celta Vigo', 'Sevilla', 'Mallorca', 'Las Palmas', 'Rayo Vallecano', 'Cádiz', 'Almería', 'Granada'],
  2024: ['Barcelona', 'Real Madrid', 'Atletico Madrid', 'Athletic Bilbao', 'Villarreal', 'Real Betis', 'Celta Vigo', 'Rayo Vallecano', 'Osasuna', 'Mallorca', 'Real Sociedad', 'Valencia', 'Getafe', 'Espanyol', 'Alaves', 'Girona', 'Sevilla', 'Leganés', 'Las Palmas', 'Real Valladolid'],
};
