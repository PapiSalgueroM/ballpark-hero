import type { BakedPlayer } from './clubManagerRosters';

// Club on the playing registration at the September cutoff. The accompanying
// check uses both sides of the permanent deal and a match sheet for the buyer.
// Keep each original January age, value, rating and primary position.
export const TRANSFERS_2010 = 20100909;
type Role = BakedPlayer['p'];
type Move = readonly [name: string, position: Role, age: number, from: string, to: string];
export const transfers10: readonly Move[] = [
  ['Paul Scharner', 'CDM', 29, 'Wigan Athletic', 'West Brom'],
  ['Ben Foster', 'GK', 26, 'Manchester United', 'Birmingham City'],
  ['Chris Smalling', 'CB', 20, 'Fulham', 'Manchester United'],
  ['Paul Konchesky', 'LB', 28, 'Fulham', 'Liverpool'],
  ['Fran Mérida', 'CM', 19, 'Arsenal', 'Atlético Madrid'],
  ['Stephen Ireland', 'CAM', 23, 'Manchester City', 'Aston Villa'],
  ['Martin Petrov', 'LW', 30, 'Manchester City', 'Bolton Wanderers'],
  ['Benjani', 'ST', 31, 'Manchester City', 'Blackburn Rovers'],
  ['Steven Reid', 'RB', 28, 'Blackburn Rovers', 'West Brom'],
  ['Lars Jacobsen', 'RB', 30, 'Blackburn Rovers', 'West Ham'],
  ['Dan Gosling', 'CM', 19, 'Everton', 'Newcastle'],
  ['Raúl Tamudo', 'ST', 32, 'Espanyol', 'Real Sociedad'],
  ['Roberto Soldado', 'ST', 24, 'Getafe', 'Valencia'],
  ['Pedro León', 'RW', 23, 'Getafe', 'Real Madrid'],
  ['David Cortés', 'RB', 30, 'Getafe', 'Hércules'],
  ['Fernando Soriano', 'CAM', 30, 'Almería', 'Osasuna'],
  ['Diego Godín', 'CB', 23, 'Villarreal', 'Atlético Madrid'],
  ['Joseba Llorente', 'ST', 30, 'Villarreal', 'Real Sociedad'],
  ['Nikola Zigic', 'ST', 29, 'Valencia', 'Birmingham City'],
  ['Alexis Ruano', 'CB', 24, 'Valencia', 'Sevilla'],
  ['Carlos Marchena', 'CB', 30, 'Valencia', 'Villarreal'],
  ['Filipe Luís', 'LB', 24, 'Deportivo La Coruña', 'Atlético Madrid'],
  ['Asier Riesgo', 'GK', 26, 'Real Sociedad', 'Osasuna'],
  ['Aldo Duscher', 'CDM', 30, 'Sevilla', 'Espanyol'],
  ['Aritz Aduriz', 'ST', 28, 'Mallorca', 'Valencia'],
  ['Mario Suárez', 'CDM', 22, 'Mallorca', 'Atlético Madrid'],
  ['Javier Arizmendi', 'ST', 25, 'Zaragoza', 'Getafe'],
  ['Yaya Touré', 'CM', 26, 'Barcelona', 'Manchester City'],
];
export const transferClubs10 = new Set(transfers10.flatMap(([, , , from, to]) => [from, to]));
export function withTransfers10(base: Record<string, BakedPlayer[]>) {
  const next = { ...base };
  for (const [name, position, age, from, to] of transfers10) {
    const matches = next[from].filter(r => r.n === name && r.a === age && r.p === position);
    if (matches.length !== 1 || next[to].some(r => r.n === name)) throw new Error('Check the 2010 transfer for ' + name);
    next[from] = next[from].filter(r => r !== matches[0]);
    next[to] = [...next[to], matches[0]].sort((a, b) => b.v - a.v);
  }
  return next;
}

// Limit additional positions to the player's origin even if a later club
// signs someone else with the same name or a generated replacement.
const positions = new Map<string, Role[]>([
  [JSON.stringify(['era2010', 'Manchester City', 'Yaya Touré', 'CM', 1984, 0]), ['CAM', 'LM', 'RM']],
  [JSON.stringify(['era2010', 'Deportivo La Coruña', 'Diego Seoane', 'RB', 1989, 0]), ['LB']],
]);
export function transferRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated) return;
  return positions.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
