import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const BOLOGNA_2010 = 20100910;
// Original January ages and market quotes before 1 September. The three
// numeric estimates use the same peer groups as Udinese and Chievo.
export const bologna10: Row[] = [
  [97465, 1, 'Emiliano Viviano', 'GK', 'Italy', 24, null],
  [97658, 3, 'Archimede Morleo', 'LB', 'Italy', 26, [85066, 500000]],
  [97497, 4, 'Rene Krhin', 'CDM', 'Slovenia', 19, null, ['RM']],
  [96777, 5, 'Massimo Mutarelli', 'CM', 'Italy', 31, 2.1, ['LM', 'RM']],
  [97380, 6, 'Miguel Britos', 'CB', 'Uruguay', 24, null],
  [97576, 7, 'Francesco Della Rocca', 'CM', 'Italy', 22, [56889, 250000], ['CAM', 'CDM', 'LM']],
  [97225, 8, 'György Garics', 'RB', 'Austria', 25, null, ['RM']],
  [1881, 9, 'Marco Di Vaio', 'ST', 'Italy', 33, null, ['LW']],
  [95702, 10, 'Gastón Ramírez', 'CAM', 'Uruguay', 19, [123742, 700000], ['LW', 'RW', 'ST']],
  [400146, 11, 'Manuel Gavilán', 'ST', 'Spain', 18, [67537, 350000]],
  [97390, 12, 'Albin Ekdal', 'CDM', 'Sweden', 20, null, ['CAM', 'CM', 'LM']],
  [96782, 13, 'Daniele Portanova', 'CB', 'Italy', 31, null],
  [96864, 14, 'Andrea Pisanu', 'RM', 'Italy', 27, null],
  [97621, 15, 'Diego Pérez', 'CDM', 'Uruguay', 29, null, ['CM', 'LM', 'RM']],
  [96706, 16, 'Andrea Esposito', 'CB', 'Italy', 23, 2.3, ['RB'], 'Genoa'],
  [97500, 17, 'Ivan Radovanović', 'CDM', 'Serbia', 21, [46105, 500000], ['CM'], 'Atalanta'],
  [95601, 18, 'Vangelis Moras', 'CB', 'Greece', 28, null, ['RB']],
  [97220, 19, 'Matteo Rubin', 'LB', 'Italy', 22, null, ['LM'], 'Torino'],
  [97512, 20, 'Henry Giménez', 'ST', 'Uruguay', 23, [74253, 1800000], ['LM', 'LW', 'RW']],
  [97265, 21, 'Nicolò Cherubin', 'CB', 'Italy', 23, [56854, 1000000], ['LB']],
  [96179, 22, 'Cristiano Lupatelli', 'GK', 'Italy', 31, [5908, 300000]],
  [96516, 24, 'Antonio Buscè', 'RM', 'Italy', 34, null, ['RB', 'RW']],
  [96997, 26, 'Gaby Mudingayi', 'CDM', 'Belgium', 28, null, ['CM', 'LM', 'RM']],
  [97412, 32, 'Federico Casarini', 'CM', 'Italy', 20, 2.5, ['CAM', 'LM', 'RB', 'RM']],
  [97001, 35, 'Daniele Paponi', 'ST', 'Italy', 21, [35853, 450000], ['LM', 'RW']],
  [90888, 44, 'Filippo Lombardi', 'GK', 'Italy', 19, [134382, 50000]],
  [96862, 69, 'Riccardo Meggiorini', 'ST', 'Italy', 24, null, ['LW', 'RM']],
  [97575, 77, 'Luca Siligardi', 'RW', 'Italy', 21, null, ['RM', 'ST'], 'Inter Milan'],
];
export const estimatesBologna10 = bologna10.filter(r => typeof r[6] === 'number').map(r => r[2]);
export const bolognaLoans10 = bologna10.flatMap(([, , name, position, nation, age, , other, parent]) =>
  parent ? [{ club: 'Bologna', name, position, nation, age, other: other ?? [], parent, endDate: '2011-06-30' } as const] : []);

export function withBologna10(base: Record<string, BakedPlayer[]>) {
  const players = openingPlayers10(base, 'Bologna', bologna10);
  return { ...base, Bologna: players.sort((a, b) => b.v - a.v) };
}

const roles = new Map(bologna10.map(([, , name, position, , age, , other]) =>
  [JSON.stringify(['era2010', 'Bologna', name, position, 2010 - age, 0]), other]));
export function bolognaRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
