import { applyCopaSheets, validCopaSheet, type CopaSheet } from './soccerCareerCopaLeg';
import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerCareerContinental';
import { recordCupMoments, shootoutScore, simulateShootout } from './soccerCareerCupMoments';
import { uclTieOutcome } from './uclTieRule';
import type { CupRun, CupRunInput, CupStage, CupTie } from './soccerCareerCup';
import { twoCopaLegs, type Legs } from './soccerCareerCopa';

type Pair = [number, number];
type Fixture = [day: number, home: string, away: string];
type Edition = {
  fixtures: Fixture[];
  lower: Record<string, 2 | 3 | 4>;
  // Follow the side that knocked this club out until the last 16.
  successor: Record<string, string>;
};

// Opening day numbers refer to January except for the December 2010 and 2012
// first legs. See docs/LA-LIGA.md for the two match lists
// per season and the suspended Seville derby. Never import historical scores.
const editions: Record<number, Edition> = {
  2005: {
    fixtures: [
      [3, 'Athletic Bilbao', 'Real Madrid'],
      [3, 'Zamora', 'Barcelona'],
      [4, 'Villarreal', 'Valencia'],
      [4, 'Celta Vigo', 'Real Betis'],
      [4, 'Getafe', 'Espanyol'],
      [4, 'Deportivo', 'Osasuna'],
      [4, 'Cádiz', 'Sevilla'],
      [11, 'Atletico Madrid', 'Real Zaragoza'],
    ],
    lower: { Zamora: 3 },
    successor: {
      Alaves: 'Zamora', 'Real Sociedad': 'Zamora', Malaga: 'Celta Vigo',
      'Racing Santander': 'Cádiz', Mallorca: 'Atletico Madrid',
    },
  },
  2006: {
    fixtures: [
      [9, 'Atletico Madrid', 'Osasuna'],
      [10, 'Malaga', 'Real Zaragoza'],
      [10, 'Real Valladolid', 'Villarreal'],
      [10, 'Rayo Vallecano', 'Sevilla'],
      [10, 'Mallorca', 'Deportivo'],
      [10, 'Alaves', 'Barcelona'],
      [10, 'Getafe', 'Valencia'],
      [11, 'Real Betis', 'Real Madrid'],
    ],
    lower: { Malaga: 2, 'Real Valladolid': 2, 'Rayo Vallecano': 3, Alaves: 2 },
    successor: {
      'Celta Vigo': 'Alaves',
      'Levante': 'Atletico Madrid',
      'Espanyol': 'Rayo Vallecano',
      'Real Sociedad': 'Malaga',
      'Gimnàstic de Tarragona': 'Real Valladolid',
      'Racing Santander': 'Deportivo',
      'Recreativo Huelva': 'Real Betis',
      'Athletic Bilbao': 'Mallorca',
    },
  },
  2007: {
    fixtures: [
      [9, 'Athletic Bilbao', 'Espanyol'],
      [9, 'Getafe', 'Levante'],
      [9, 'Real Betis', 'Valencia'],
      [9, 'Real Zaragoza', 'Racing Santander'],
      [9, 'Recreativo Huelva', 'Villarreal'],
      [9, 'Sevilla', 'Barcelona'],
      [10, 'Atletico Madrid', 'Real Valladolid'],
      [10, 'Mallorca', 'Real Madrid'],
    ],
    lower: {},
    successor: {
      'Almería': 'Levante',
      'Real Murcia': 'Real Valladolid',
      'Osasuna': 'Mallorca',
      'Deportivo': 'Espanyol',
    },
  },
  2008: {
    fixtures: [
      [6, 'Atletico Madrid', 'Barcelona'],
      [7, 'Poli Ejido', 'Espanyol'],
      [7, 'Real Unión', 'Real Betis'],
      [7, 'Racing Santander', 'Valencia'],
      [7, 'Sevilla', 'Deportivo'],
      [7, 'Sporting Gijón', 'Real Valladolid'],
      [8, 'Mallorca', 'Almería'],
      [8, 'Osasuna', 'Athletic Bilbao'],
    ],
    lower: { 'Poli Ejido': 3, 'Real Unión': 3 },
    successor: {
      'Villarreal': 'Poli Ejido',
      'Recreativo Huelva': 'Athletic Bilbao',
      'Getafe': 'Osasuna',
      'Numancia': 'Sporting Gijón',
      'Malaga': 'Mallorca',
      'Real Madrid': 'Real Unión',
    },
  },
  2009: {
    fixtures: [
      [5, 'Barcelona', 'Sevilla'],
      [6, 'Celta Vigo', 'Villarreal'],
      [6, 'Alcorcón', 'Racing Santander'],
      [6, 'Valencia', 'Deportivo'],
      [6, 'Recreativo Huelva', 'Atletico Madrid'],
      [7, 'Hércules', 'Osasuna'],
      [7, 'Rayo Vallecano', 'Mallorca'],
      [7, 'Malaga', 'Getafe'],
    ],
    lower: { 'Celta Vigo': 2, 'Alcorcón': 3, 'Recreativo Huelva': 2, 'Hércules': 2, 'Rayo Vallecano': 2 },
    successor: {
      'Sporting Gijón': 'Recreativo Huelva',
      'Real Madrid': 'Alcorcón',
      'Athletic Bilbao': 'Rayo Vallecano',
      'Tenerife': 'Celta Vigo',
      'Almería': 'Hércules',
      'Xerez': 'Osasuna',
      'Real Zaragoza': 'Malaga',
      'Espanyol': 'Getafe',
      'Real Valladolid': 'Mallorca',
    },
  },
  2010: {
    fixtures: [
      [21, 'Barcelona', 'Athletic Bilbao'],
      [21, 'Córdoba', 'Deportivo'],
      [21, 'Valencia', 'Villarreal'],
      [22, 'Real Betis', 'Getafe'],
      [22, 'Almería', 'Mallorca'],
      [22, 'Sevilla', 'Malaga'],
      [22, 'Atletico Madrid', 'Espanyol'],
      [22, 'Real Madrid', 'Levante'],
    ],
    lower: { 'Córdoba': 2, 'Real Betis': 2 },
    successor: {
      'Sporting Gijón': 'Mallorca',
      'Hercules': 'Malaga',
      'Racing Santander': 'Córdoba',
      'Real Zaragoza': 'Real Betis',
      'Real Sociedad': 'Almería',
      'Osasuna': 'Deportivo',
    },
  },
  2011: {
    fixtures: [
      [3, 'Albacete', 'Athletic Bilbao'],
      [3, 'Alcorcón', 'Levante'],
      [3, 'Mirandés', 'Racing Santander'],
      [3, 'Real Madrid', 'Malaga'],
      [4, 'Real Sociedad', 'Mallorca'],
      [4, 'Barcelona', 'Osasuna'],
      [5, 'Córdoba', 'Espanyol'],
      [5, 'Valencia', 'Sevilla'],
    ],
    lower: { Albacete: 3, 'Alcorcón': 2, 'Mirandés': 3, 'Córdoba': 2 },
    successor: {
      'Atletico Madrid': 'Albacete',
      'Real Zaragoza': 'Alcorcón',
      'Villarreal': 'Mirandés',
      'Real Betis': 'Córdoba',
      'Getafe': 'Malaga',
      'Rayo Vallecano': 'Racing Santander',
      'Sporting Gijón': 'Mallorca',
      'Granada': 'Real Sociedad',
    },
  },
  2012: {
    fixtures: [
      [11, 'Osasuna', 'Valencia'],
      [12, 'Córdoba', 'Barcelona'],
      [12, 'Mallorca', 'Sevilla'],
      [12, 'Atletico Madrid', 'Getafe'],
      [12, 'Celta Vigo', 'Real Madrid'],
      [13, 'Levante', 'Real Zaragoza'],
      [13, 'Las Palmas', 'Real Betis'],
      [18, 'Eibar', 'Malaga'],
    ],
    lower: { 'Córdoba': 2, 'Las Palmas': 2, Eibar: 3 },
    successor: {
      'Granada': 'Real Zaragoza',
      'Rayo Vallecano': 'Las Palmas',
      'Athletic Bilbao': 'Eibar',
      'Real Valladolid': 'Real Betis',
      'Real Sociedad': 'Córdoba',
      'Espanyol': 'Sevilla',
      'Deportivo': 'Mallorca',
    },
  },
  2013: {
    fixtures: [
      [7, 'Valencia', 'Atletico Madrid'],
      [8, 'Alcorcón', 'Espanyol'],
      [8, 'Real Betis', 'Athletic Bilbao'],
      [8, 'Barcelona', 'Getafe'],
      [8, 'Racing Santander', 'Almería'],
      [9, 'Real Sociedad', 'Villarreal'],
      [9, 'Rayo Vallecano', 'Levante'],
      [9, 'Real Madrid', 'Osasuna'],
    ],
    lower: { 'Alcorcón': 2, 'Racing Santander': 3 },
    successor: {
      'Elche': 'Villarreal',
      'Sevilla': 'Racing Santander',
      'Real Valladolid': 'Rayo Vallecano',
      'Celta Vigo': 'Athletic Bilbao',
      'Granada': 'Alcorcón',
      'Malaga': 'Osasuna',
    },
  },
  2014: {
    fixtures: [
      [6, 'Celta Vigo', 'Athletic Bilbao'],
      [6, 'Malaga', 'Levante'],
      [7, 'Villarreal', 'Real Sociedad'],
      [7, 'Atletico Madrid', 'Real Madrid'],
      [7, 'Almería', 'Getafe'],
      [7, 'Valencia', 'Espanyol'],
      [8, 'Granada', 'Sevilla'],
      [8, 'Barcelona', 'Elche'],
    ],
    lower: {},
    successor: {
      'Deportivo': 'Malaga',
      'Córdoba': 'Granada',
      'Rayo Vallecano': 'Valencia',
      'Eibar': 'Getafe',
    },
  },
  2015: {
    fixtures: [
      [6, 'Athletic Bilbao', 'Villarreal'],
      [6, 'Mirandés', 'Deportivo'],
      [6, 'Valencia', 'Granada'],
      [6, 'Real Betis', 'Sevilla'],
      [6, 'Barcelona', 'Espanyol'],
      [6, 'Rayo Vallecano', 'Atletico Madrid'],
      [7, 'Cádiz', 'Celta Vigo'],
      [7, 'Eibar', 'Las Palmas'],
    ],
    lower: { 'Mirandés': 2, 'Cádiz': 3 },
    // Cádiz advanced by walkover. Madrid only enters in a Madrid career.
    successor: { Getafe: 'Rayo Vallecano', 'Sporting Gijón': 'Real Betis', 'Real Madrid': 'Cádiz',
      Malaga: 'Mirandés', Levante: 'Espanyol', 'Real Sociedad': 'Las Palmas' },
  },
  2016: {
    fixtures: [
      [3, 'Osasuna', 'Eibar'],
      [3, 'Valencia', 'Celta Vigo'],
      [3, 'Deportivo', 'Alaves'],
      [3, 'Las Palmas', 'Atletico Madrid'],
      [4, 'Alcorcón', 'Córdoba'],
      [4, 'Real Sociedad', 'Villarreal'],
      [4, 'Real Madrid', 'Sevilla'],
      [5, 'Athletic Bilbao', 'Barcelona'],
    ],
    lower: { 'Alcorcón': 2, 'Córdoba': 2 },
    successor: { 'Leganés': 'Valencia', Espanyol: 'Alcorcón', 'Sporting Gijón': 'Eibar',
      'Real Betis': 'Deportivo', Malaga: 'Córdoba', Granada: 'Osasuna' },
  },
  2017: {
    fixtures: [
      [3, 'Lleida Esportiu', 'Atletico Madrid'],
      [3, 'Formentera', 'Alaves'],
      [3, 'Cádiz', 'Sevilla'],
      [3, 'Las Palmas', 'Valencia'],
      [4, 'Leganés', 'Villarreal'],
      [4, 'Celta Vigo', 'Barcelona'],
      [4, 'Numancia', 'Real Madrid'],
      [4, 'Espanyol', 'Levante'],
    ],
    lower: { 'Lleida Esportiu': 3, Formentera: 3, 'Cádiz': 2, Numancia: 2 },
    successor: { Malaga: 'Numancia', Getafe: 'Alaves', 'Real Betis': 'Cádiz', 'Athletic Bilbao': 'Formentera',
      Eibar: 'Celta Vigo', 'Real Sociedad': 'Lleida Esportiu', Girona: 'Levante', Deportivo: 'Las Palmas' },
  },
  2018: {
    fixtures: [
      [8, 'Sporting Gijón', 'Valencia'],
      [9, 'Girona', 'Atletico Madrid'],
      [9, 'Getafe', 'Real Valladolid'],
      [9, 'Villarreal', 'Espanyol'],
      [9, 'Real Madrid', 'Leganés'],
      [10, 'Athletic Bilbao', 'Sevilla'],
      [10, 'Real Betis', 'Real Sociedad'],
      [10, 'Levante', 'Barcelona'],
    ],
    lower: { 'Sporting Gijón': 2 },
    successor: { Alaves: 'Girona', 'Celta Vigo': 'Real Sociedad', Eibar: 'Sporting Gijón',
      Huesca: 'Athletic Bilbao', 'Rayo Vallecano': 'Leganés' },
  },
  2019: {
    fixtures: [
      [28, 'Tenerife', 'Athletic Bilbao'],
      [29, 'Cultural Leonesa', 'Valencia'],
      [29, 'Rayo Vallecano', 'Villarreal'],
      [29, 'Badajoz', 'Granada'],
      [29, 'Real Sociedad', 'Osasuna'],
      [29, 'Real Zaragoza', 'Real Madrid'],
      [30, 'Barcelona', 'Leganés'],
      [30, 'Mirandés', 'Sevilla'],
    ],
    lower: { 'Tenerife': 2, 'Cultural Leonesa': 3, 'Rayo Vallecano': 2, 'Badajoz': 3, 'Real Zaragoza': 2, 'Mirandés': 2 },
    successor: {
      'Alaves': 'Sevilla',
      'Atletico Madrid': 'Cultural Leonesa',
      'Celta Vigo': 'Mirandés',
      'Eibar': 'Badajoz',
      'Espanyol': 'Real Sociedad',
      'Getafe': 'Granada',
      'Levante': 'Sevilla',
      'Mallorca': 'Real Zaragoza',
      'Real Betis': 'Rayo Vallecano',
      'Real Valladolid': 'Tenerife',
    },
  },
  2020: {
    fixtures: [
      [26, 'Real Valladolid', 'Levante'], [26, 'Real Betis', 'Real Sociedad'],
      [26, 'Girona', 'Villarreal'], [27, 'Sevilla', 'Valencia'],
      [27, 'Rayo Vallecano', 'Barcelona'], [27, 'Almería', 'Osasuna'],
      [28, 'Navalcarnero', 'Granada'], [28, 'Alcoyano', 'Athletic Bilbao'],
    ],
    lower: { Girona: 2, 'Rayo Vallecano': 2, 'Almería': 2, Navalcarnero: 3, Alcoyano: 3 },
    successor: { Alaves: 'Almería', 'Atletico Madrid': 'Barcelona', 'Celta Vigo': 'Athletic Bilbao',
      'Cádiz': 'Girona', Eibar: 'Navalcarnero', Elche: 'Rayo Vallecano', Getafe: 'Real Sociedad',
      Huesca: 'Alcoyano', 'Real Madrid': 'Alcoyano' },
  },
  2021: {
    fixtures: [
      [15, 'Mallorca', 'Espanyol'], [15, 'Girona', 'Rayo Vallecano'], [15, 'Sporting Gijón', 'Cádiz'],
      [16, 'Atlético Baleares', 'Valencia'], [16, 'Real Betis', 'Sevilla'],
      [19, 'Real Sociedad', 'Atletico Madrid'], [20, 'Elche', 'Real Madrid'], [20, 'Athletic Bilbao', 'Barcelona'],
    ],
    lower: { Girona: 2, 'Sporting Gijón': 2, 'Atlético Baleares': 3 },
    successor: { Alaves: 'Barcelona', 'Celta Vigo': 'Atlético Baleares', Getafe: 'Atlético Baleares',
      Granada: 'Athletic Bilbao', Levante: 'Real Madrid', Osasuna: 'Girona', Villarreal: 'Sporting Gijón' },
  },
  2022: {
    fixtures: [
      [17, 'Real Sociedad', 'Mallorca'],
      [17, 'Alaves', 'Sevilla'],
      [18, 'Sporting Gijón', 'Valencia'],
      [18, 'Athletic Bilbao', 'Espanyol'],
      [18, 'Levante', 'Atletico Madrid'],
      [18, 'Real Betis', 'Osasuna'],
      [19, 'Ceuta', 'Barcelona'],
      [19, 'Villarreal', 'Real Madrid'],
    ],
    lower: { 'Alaves': 2, 'Sporting Gijón': 2, 'Levante': 2, 'Ceuta': 3 },
    successor: {
      'Almería': 'Atletico Madrid',
      'Celta Vigo': 'Espanyol',
      'Cádiz': 'Mallorca',
      'Elche': 'Ceuta',
      'Getafe': 'Levante',
      'Girona': 'Real Madrid',
      'Rayo Vallecano': 'Sporting Gijón',
      'Real Valladolid': 'Alaves',
    },
  },
  2023: {
    fixtures: [
      [16, 'Getafe', 'Sevilla'],
      [16, 'Athletic Bilbao', 'Alaves'],
      [16, 'Tenerife', 'Mallorca'],
      [17, 'Valencia', 'Celta Vigo'],
      [17, 'Osasuna', 'Real Sociedad'],
      [17, 'Girona', 'Rayo Vallecano'],
      [18, 'Unionistas', 'Barcelona'],
      [18, 'Atletico Madrid', 'Real Madrid'],
    ],
    lower: { 'Tenerife': 2, 'Unionistas': 3 },
    successor: {
      'Almería': 'Barcelona',
      'Cádiz': 'Real Madrid',
      'Granada': 'Valencia',
      'Las Palmas': 'Tenerife',
      'Real Betis': 'Alaves',
      'Villarreal': 'Unionistas',
    },
  },
  2024: {
    fixtures: [
      [14, 'Ourense CF', 'Valencia'],
      [15, 'Pontevedra', 'Getafe'],
      [15, 'Almería', 'Leganés'],
      [15, 'Barcelona', 'Real Betis'],
      [15, 'Elche', 'Atletico Madrid'],
      [16, 'Athletic Bilbao', 'Osasuna'],
      [16, 'Real Sociedad', 'Rayo Vallecano'],
      [16, 'Real Madrid', 'Celta Vigo'],
    ],
    lower: { 'Ourense CF': 3, 'Almería': 2, 'Pontevedra': 4, 'Elche': 2 },
    successor: {
      'Alaves': 'Real Madrid',
      'Espanyol': 'Barcelona',
      'Girona': 'Athletic Bilbao',
      'Las Palmas': 'Elche',
      'Mallorca': 'Pontevedra',
      'Real Valladolid': 'Ourense CF',
      'Sevilla': 'Almería',
      'Villarreal': 'Pontevedra',
    },
  },
  2025: {
    fixtures: [
      [13, 'Cultural Leonesa', 'Athletic Bilbao'],
      [13, 'Deportivo La Coruña', 'Atletico Madrid'],
      [13, 'Real Sociedad', 'Osasuna'],
      [14, 'Albacete', 'Real Madrid'],
      [14, 'Alaves', 'Rayo Vallecano'],
      [14, 'Real Betis', 'Elche'],
      [15, 'Burgos', 'Valencia'],
      [15, 'Racing Santander', 'Barcelona'],
    ],
    lower: { 'Cultural Leonesa': 2, 'Deportivo La Coruña': 2, 'Albacete': 2, 'Racing Santander': 2, 'Burgos': 2 },
    successor: {
      'Celta Vigo': 'Albacete',
      'Espanyol': 'Atletico Madrid',
      'Getafe': 'Burgos',
      'Girona': 'Athletic Bilbao',
      'Levante': 'Cultural Leonesa',
      'Mallorca': 'Deportivo La Coruña',
      'Real Oviedo': 'Athletic Bilbao',
      'Sevilla': 'Alaves',
      'Villarreal': 'Racing Santander',
    },
  },
};

// The career option selects available editions. Completed draws keep format v2.
const starts = { 2: 2019, 3: 2018, 4: 2017, 5: 2016, 6: 2012, 7: 2010, 8: 2007, 9: 2006, 10: 2005 } as const;
export type CopaEdition = 1 | keyof typeof starts;

export function hasCopaField(year: number, version?: CopaEdition) {
  if (version === 1) return year === 2020 || year === 2021;
  return typeof version === 'number' && year >= starts[version] && Object.prototype.hasOwnProperty.call(editions, year);
}

export function copaField(year: number, club: string, version: CopaEdition = 1) {
  return hasCopaField(year, version) ? archivedCopaField(year, club) : null;
}

// A saved v2 bracket describes the complete tournament, regardless of
// which edition the career selected when it was first created.
export function archivedCopaField(year: number, club: string) {
  const edition = editions[year];
  if (!edition || Object.prototype.hasOwnProperty.call(edition.lower, club)) return null;
  const replaced = Object.prototype.hasOwnProperty.call(edition.successor, club) ? edition.successor[club] : undefined;
  const fixtures = edition.fixtures.map(([day, a, b]): Fixture =>
    [day, a === replaced ? club : a, b === replaced ? club : b]);
  return fixtures.some(([, a, b]) => a === club || b === club) ? { fixtures, replaced } : null;
}

export function copaDivision(year: number, club: string) {
  return editions[year]?.lower[club] ?? 1;
}

export function copaRouteNote(year: number, club: string, replaced?: string) {
  if (year === 2008 && club === 'Real Madrid' && replaced === 'Real Unión') {
    return 'Real Unión knocked Madrid out on away goals in 2008. In your career, Madrid took their spot.';
  }
  if (year === 2009 && club === 'Real Madrid' && replaced === 'Alcorcón') {
    return 'Alcorcón beat Madrid 4-1 on aggregate in 2009. In your career, Madrid took their spot.';
  }
  if (year === 2015 && club === 'Real Madrid' && replaced === 'Cádiz') {
    return 'In real life, Madrid fielded a suspended player and Cádiz went through. In your career, Madrid took their spot.';
  }
  return replaced ? club + ' went out earlier in real life. In your season, they took ' + replaced + '’s spot.' : null;
}

export const copaOpensInDecember = (year: number) => year === 2010 || year === 2012;

// In 2013-14 Real Sociedad hosted Racing first. In 2015-16 Sevilla
// hosted Mirandés first. Use draw order for these older seasons.
// From 2016 through 2019 the eight clubs share a pot, then the lower division hosts.
// For 2016 to 2018 this is an assumption for alternate quarter-finalists.
// In 2020 to 2022 the draw order alone sets the ground. From 2023 draw
// the lowest remaining tier against the highest until only one tier remains.
export function quarterRule(year: number) {
  return year <= 2015 ? 'open' : year <= 2019 ? 'lowerHosts' : year >= 2023 ? 'byDivision' : 'open';
}

function validQuarter(year: number, pool: Set<string>, a: string, b: string) {
  if (!pool.has(a) || !pool.has(b)) return false;
  const rule = quarterRule(year);
  if (rule === 'open') return true;
  const home = copaDivision(year, a), away = copaDivision(year, b);
  if (rule === 'lowerHosts') return home >= away;
  const tiers = Array.from(pool, name => copaDivision(year, name));
  return home === Math.max(...tiers) && away === Math.min(...tiers);
}

function drawPair(year: number, stage: 'QF' | 'SF', pool: string[], rng: () => number): [string, string] {
  const rule = stage === 'QF' ? quarterRule(year) : 'open';
  const take = (tier?: number) => {
    const pot = tier === undefined ? pool : pool.filter(name => copaDivision(year, name) === tier);
    const club = pot[Math.floor(rng() * pot.length)];
    pool.splice(pool.indexOf(club), 1);
    return club;
  };
  if (rule === 'byDivision') {
    const tiers = pool.map(name => copaDivision(year, name));
    return [take(Math.max(...tiers)), take(Math.min(...tiers))];
  }
  const a = take(), b = take();
  return rule === 'lowerHosts' && copaDivision(year, a) < copaDivision(year, b) ? [b, a] : [a, b];
}

// All scores use the first club's perspective, including the return at B.
// "extra" contains only goals in minutes 91 to 120. A takes the first kick.
export type CopaGame = { a: string; b: string; first: Pair; second?: Pair; extra?: Pair; kicks?: string; single?: CopaSheet; sheets?: [CopaSheet, CopaSheet] };
export type CopaDraw = { v: 2; calendar?: 1; year: number; legs: Legs[]; games: CopaGame[] };
const sum = (a: Pair, b: Pair): Pair => [a[0] + b[0], a[1] + b[1]];
const valid = (s: Pair) => Array.isArray(s) && s.length === 2 && [s[0], s[1]].every(n => Number.isInteger(n) && n >= 0 && n <= 30);
const leg = ([homeGoals, awayGoals]: Pair) => ({ homeGoals, awayGoals });

function decision(year: number, game: CopaGame) {
  const last = game.second ?? game.first;
  return uclTieOutcome({
    ...(game.second && { leg1: leg(game.first) }),
    leg2: leg(game.extra ? sum(last, game.extra) : last),
  }, !!game.second && year <= 2020);
}

export function copaResult(year: number, game: CopaGame) {
  if (!valid(game.first) || (game.second !== undefined && !valid(game.second))
    || (game.extra !== undefined && !valid(game.extra))) return null;
  const normal = decision(year, { ...game, extra: undefined });
  if (!!game.extra !== !normal.winner) return null;
  const result = game.extra ? decision(year, game) : normal;
  const goals: Pair = [result.homeAgg, result.awayAgg];
  if (!valid(goals)) return null;
  const pens = game.kicks !== undefined ? shootoutScore(0, game.kicks) : null;
  if (result.winner ? game.kicks !== undefined : !pens?.finished) return null;
  const firstWins = result.winner ? result.winner === 'home' : pens!.score[0] > pens!.score[1];
  return { goals, winner: firstWins ? game.a : game.b, awayGoals: result.byAwayGoals, pens: pens?.score };
}

const order: CupStage[] = ['early', 'QF', 'SF', 'F'];
export function copaSingle(draw: CopaDraw, stage: CupStage) {
  return draw.games.find((game, i) => game.single && copaStageAt(i) === stage)?.single;
}

export const copaStageAt = (i: number) => order[i < 8 ? 0 : i < 12 ? 1 : i < 14 ? 2 : 3];

export function copaGameFor(draw: CopaDraw, club: string, stage: CupStage) {
  return draw.games.find((g, i) => copaStageAt(i) === stage && (g.a === club || g.b === club));
}

export const copaOpeningDays = (year: number) => twoCopaLegs(year, 'early') ? 4 : 2;

// Rebuild the player's path from the saved matches, never from today's
// ratings or random stream. A player final lives only in CupRun.final.
function project(year: number, club: string, games: CopaGame[]) {
  const field = archivedCopaField(year, club);
  if (!field || !Array.isArray(games) || (games.length !== 14 && games.length !== 15)) return null;
  const copa: CopaDraw = { v: 2, year, legs: [], games };
  const run: CupRun = { cup: 'Copa del Rey', copa, stages: [] };
  const kicks: Partial<Record<CupStage, { first: 0 | 1; kicks: string }>> = {};
  let pool = new Set(field.fixtures.flatMap(([, a, b]) => [a, b]));
  let winners: string[] = [];
  for (const [i, game] of games.entries()) {
    const stage = copaStageAt(i);
    if (!pool.size) {
      pool = new Set(winners);
      winners = [];
    }
    if (!game || (stage === 'QF' && !validQuarter(year, pool, game.a, game.b))
      || !pool.delete(game.a) || !pool.delete(game.b) || (game.second !== undefined) !== twoCopaLegs(year, stage)
      || (i < 8 && (game.a !== field.fixtures[i][1] || game.b !== field.fixtures[i][2]))) return null;
    const result = copaResult(year, game);
    if (!result) return null;
    if (game.single !== undefined && (game.second || (stage !== 'early' && stage !== 'QF') || (game.a !== club && game.b !== club)
      || !validCopaSheet(game.single, game, club, false))) return null;
    if (game.sheets !== undefined && (!game.second || (game.a !== club && game.b !== club)
      || !Array.isArray(game.sheets) || game.sheets.length !== 2
      || !validCopaSheet(game.sheets[0], game, club, false) || !validCopaSheet(game.sheets[1], game, club, true))) return null;
    winners.push(result.winner);
    if (game.a !== club && game.b !== club) continue;
    if (stage === 'F') return null;
    const home = game.a === club;
    const ours = (s: Pair): Pair => home ? s : [s[1], s[0]];
    const opp = home ? game.b : game.a;
    const won = result.winner === club;
    const [gf, ga] = ours(result.goals);
    const tie: CupTie = { stage, won };
    if (stage === 'early') {
      const league = ['La Liga', 'Segunda División', year < 2021 ? 'Segunda B' : 'Primera RFEF', 'Segunda Federación'][copaDivision(year, opp) - 1];
      run.opening = { opp, country: 'Spain', league, won, for: gf, against: ga, home };
    } else Object.assign(tie, { opp, for: gf, against: ga, ...(stage === 'QF' && { home }) });
    if (game.second) {
      copa.legs.push({ stage, homeFirst: home, first: ours(game.first),
        second: ours(game.extra ? sum(game.second, game.extra) : game.second),
        ...(game.extra && { at90: ours(game.second) }), ...(result.awayGoals && { awayGoals: true }),
        ...(game.kicks && { shootout: { first: home ? 0 : 1, kicks: game.kicks } }) });
    } else if (game.extra) tie.regulation = ours(game.first);
    if (game.kicks && result.pens) {
      [tie.pensFor, tie.pensAgainst] = ours(result.pens);
      kicks[stage] = { first: home ? 0 : 1, kicks: game.kicks };
    }
    run.stages.push(tie);
  }
  const opponent = winners.includes(club) ? winners.find(n => n !== club) : undefined;
  if (!!opponent !== (games.length === 14) || !run.opening) return null;
  return { run, kicks, opponent };
}

export function copaStrength(year: number, name: string, members: readonly { club: string; strength: number }[]) {
  const tier = copaDivision(year, name);
  return members.find(m => m.club === name)?.strength ?? (tier === 4 ? 34 : tier === 3 ? 40 : 47);
}

export function drawCopaField(input: CupRunInput, members: readonly { club: string; strength: number }[],
  version: CopaEdition = 1, sheets?: CopaSheet[], opening?: CopaSheet[]): CupRun | null {
  const { year, club, seedKey } = input;
  const field = copaField(year, club, version);
  if (!field) return null;
  const strength = (name: string) => copaStrength(year, name, members);
  const games: CopaGame[] = [];
  let applied = 0;
  if ([...(opening ?? []), ...(sheets ?? [])].some(s => !s || !valid(s.regulation)
    || (s.extra !== undefined && !valid(s.extra)))) return null;
  const random = keyedRng(seedKey + '|copa-field-2');
  function play(a: string, b: string, stage: CupStage) {
    const gap = Math.max(-1, Math.min(1, (strength(a) - strength(b)) / 26));
    const goals = (home: number, time = 1): Pair => {
      const edge = gap * 0.72 + home * 0.16;
      return [poissonGoals((1.29 + edge) * time, random), poissonGoals((1.29 - edge) * time, random)];
    };
    const host = stage === 'F' ? 0 : 1;
    const game: CopaGame = { a, b, first: goals(host) };
    if (twoCopaLegs(year, stage)) game.second = goals(-1);
    if (!decision(year, game).winner) {
      game.extra = goals(game.second ? -1 : host, 1 / 3);
      if (!decision(year, game).winner) game.kicks = simulateShootout(random).kicks;
    }
    // Consume the normal draw first. Only replace this club's match, before drawing the next round.
    if ((a === club || b === club) && stage !== 'F') {
      const size = game.second ? 2 : 1;
      const start = stage === 'early' ? 0 : size;
      const records = stage === 'SF' ? sheets : opening?.slice(start, start + size);
      if (records?.length) {
        applied += records.length;
        if (game.second) {
          const seed = year < 2019 ? seedKey + '|' + stage : seedKey;
          applyCopaSheets(year, game, records, seed, gap);
          // The return isn't recorded yet, so project() cannot check this leg.
          if (records.length === 1 && !validCopaSheet(records[0], game, club, false)) return undefined;
        } else {
          const [single] = records;
          game.single = single;
          game.first = single.regulation;
          if (single.extra !== undefined) game.extra = single.extra;
          else delete game.extra;
          if (single.kicks !== undefined) game.kicks = single.kicks;
          else delete game.kicks;
        }
      }
    }
    games.push(game);
    return copaResult(year, game)?.winner;
  }
  let pool: string[] = [];
  for (const [, a, b] of field.fixtures) {
    const winner = play(a, b, 'early');
    if (!winner) return null;
    pool.push(winner);
  }
  for (const stage of ['QF', 'SF'] as const) {
    const next: string[] = [];
    while (pool.length) {
      const [a, b] = drawPair(year, stage, pool, random);
      const winner = play(a, b, stage);
      if (!winner) return null;
      next.push(winner);
    }
    pool = next;
  }
  const finalist = pool.includes(club);
  if (!finalist && !play(pool[0], pool[1], 'F')) return null;
  if (applied !== (opening?.length ?? 0) + (sheets?.length ?? 0) || (sheets?.length ?? 0) > 2) return null;
  const path = project(year, club, games);
  if (!path) return null;
  const { run, kicks, opponent } = path;
  if (opponent) {
    const champion = play(club, opponent, 'F');
    if (!champion) return null;
    const won = champion === club;
    const final = games.pop()!;
    const { goals, pens } = copaResult(year, final)!;
    run.stages.push({ stage: 'F', opp: opponent, won, ...(final.extra && { regulation: final.first }) });
    run.final = { legs: 1, for: goals[0], against: goals[1] };
    if (pens) {
      Object.assign(run.final, { decidedBy: 'penalties', pensFor: pens[0], pensAgainst: pens[1] });
      kicks.F = { first: 0, kicks: final.kicks! };
    }
    if (goals[0] && input.goals > 0 && random() < Math.min(.8, input.goals / Math.max(1, input.apps))) run.final.scored = true;
  }
  if (input.recordMoments) run.moments = recordCupMoments(run, year, club, seedKey, false, kicks);
  return run;
}

export function copaChampion(run: CupRun, club: string) {
  if (run.copa?.v !== 2) return;
  const end = run.stages.at(-1)!;
  if (run.final) return end.won ? club : end.opp;
  return copaResult(run.copa.year, run.copa.games[14])?.winner;
}

// Compare facts independently of JSON key order. No extra fields (such as a
// second saved winner) are allowed in the player's denormalised score lines.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(b);
  return Object.keys(a).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(a, k) && same(a[k], b[k]));
}

export function readCopaField(raw: CupRun, year: number, club: string, won: boolean) {
  const draw = raw.copa;
  if (draw?.v !== 2 || draw.year !== year || raw.cup !== 'Copa del Rey') return null;
  const path = project(year, club, draw.games);
  if (!path || !same(raw.opening, path.run.opening) || !same(draw.legs, path.run.copa!.legs)) return null;
  if (!draw.calendar && draw.games.some(g => g.sheets || g.single)) return null;
  if (draw.calendar !== undefined) {
    if (draw.calendar !== 1 || path.run.copa?.v !== 2) return null;
    path.run.copa.calendar = 1;
  }
  if (path.opponent) {
    const regulation = raw.stages[3]?.regulation;
    if (regulation !== undefined && (!valid(regulation) || regulation[0] !== regulation[1]
      || !raw.final || Math.min(raw.final.for, raw.final.against) < regulation[0])) return null;
    path.run.stages.push({ stage: 'F', opp: path.opponent, won, ...(regulation && { regulation }) });
  } else if (won) return null;
  if (!!path.opponent !== (raw.final !== undefined) || !same(raw.stages, path.run.stages)) return null;
  return path.run;
}

export function copaDecision(tie: CupTie, legs?: Legs) {
  if (tie.pensFor !== undefined) return tie.pensFor + '-' + tie.pensAgainst + ' on penalties';
  if (legs?.awayGoals) return 'on away goals';
  if (tie.regulation || legs?.at90) return 'after extra time';
  return '';
}
