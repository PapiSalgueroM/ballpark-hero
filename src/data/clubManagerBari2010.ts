import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const BARI_2010 = 20100911;
export const bariExchangeDay = '2011-01-25';
// All 30 players on the autumn league sheets. Retain existing prices,
// use the Italian youth sample for unpriced youngsters and distinguish
// the Parma centre back from Genoa's older midfielder of the same name.
export const bari10: Row[] = [
  [96169, 1, 'Jean-François Gillet', 'GK', 'Belgium', 30, null],
  [96380, 4, 'Sergio Almirón', 'CM', 'Argentina', 29, null, ['CDM', 'LM', 'RM']],
  [96903, 5, 'Andrea Masiello', 'CB', 'Italy', 23, null, ['RB', 'RM']],
  [97662, 6, 'Michele Rinaldi', 'CB', 'Italy', 22, 2.3],
  [97484, 7, 'Emanuel Rivas', 'LW', 'Argentina', 26, null, ['LM', 'RM', 'ST']],
  [96039, 8, 'Massimo Donati', 'CDM', 'Italy', 28, null, ['CM', 'LM', 'RM']],
  [97363, 9, 'José Ignacio Castillo', 'ST', 'Argentina', 34, 2.3, ['LW']],
  [96964, 10, 'Barreto', 'CF', 'Brazil', 24, null, ['ST']],
  [13761, 11, 'Abdelkader Ghezzal', 'ST', 'Algeria', 25, null, ['LM']],
  [97215, 13, 'Nico Pulzetti', 'CM', 'Italy', 25, 2.5, ['LM', 'RB', 'RM'], 'Livorno'],
  [97169, 14, 'Alessandro Gazzi', 'CDM', 'Italy', 26, null, ['CM', 'LM', 'RM']],
  [97460, 15, 'Nicola Belmonte', 'CB', 'Italy', 22, null, ['LB', 'RB']],
  [97012, 17, 'Salvatore Masiello', 'LB', 'Italy', 27, null, ['LM']],
  [97640, 18, 'Francesco Caputo', 'ST', 'Italy', 22, [84765, 1800000]],
  [97649, 19, 'Marco Crimi', 'CM', 'Italy', 19, [149526, 50000], ['LM']],
  [96443, 20, 'Vitali Kutuzov', 'ST', 'Belarus', 29, 4],
  [96748, 21, 'Alessandro Parisi', 'LB', 'Italy', 32, 1.5, ['CB']],
  [95001, 25, 'Daniele Padelli', 'GK', 'Italy', 24, [27807, 100000], [], 'Sampdoria'],
  [96736, 28, 'Gianluca Galasso', 'RB', 'Italy', 25, 1.9, ['LB', 'RM']],
  [97653, 29, 'Nicola Strambelli', 'LW', 'Italy', 21, 1.8, ['CAM']],
  [97652, 30, 'Luigi Rana', 'ST', 'Italy', 23, 3.2],
  [9281, 32, 'Jaime Romero', 'RW', 'Spain', 19, null, ['RM', 'ST']],
  [97000, 33, 'Marco Rossi (1987)', 'CB', 'Italy', 22, 2.3, ['LB'], 'Parma'],
  [85089, 35, 'Antonio Cilfone', 'CB', 'Italy', 17, [0, 87500]],
  [97693, 39, 'Francesco Grandolfo', 'ST', 'Italy', 17, [0, 100000]],
  [85088, 40, 'Luigi Monopoli', 'CB', 'Italy', 17, [0, 87500]],
  [90878, 78, 'Mauro Boerchio', 'GK', 'Italy', 20, [0, 50000]],
  [96991, 84, 'Andrea Raggi', 'CB', 'Italy', 25, [28845, 2200000], ['LB', 'RB'], 'Palermo'],
  [96865, 90, 'Édgar Álvarez', 'RM', 'Honduras', 29, null, ['LM', 'RW', 'ST']],
  [97437, 91, "Marco D'Alessandro", 'RW', 'Italy', 18, [99232, 800000], ['RM'], 'Roma'],
];
export const estimatesBari10 = bari10.filter(r => typeof r[6] === 'number' || r[6]?.[0] === 0).map(r => r[2]);
export const bariLoans10 = bari10.flatMap(([, , name, position, nation, age, , other, parent]) =>
  parent ? [{ club: 'Bari', name, position, nation, age, other: other ?? [], parent,
    endDate: parent === 'Roma' ? '2011-01-30' : '2011-06-30' } as const] : []);
export const dAlessandro10 = bariLoans10.find(l => l.parent === 'Roma')!;
export const pulzetti10 = bariLoans10.find(l => l.parent === 'Livorno')!;
export const bentivoglio10 = {
  name: 'Simone Bentivoglio', position: 'CM', nation: 'Italy', age: 24, parent: 'Chievo Verona',
  club: 'Bari', origin: 'Chievo Verona', other: ['CAM', 'RM'], endDate: '2011-06-30',
} as const;
export const bariSummer = bariLoans10.filter(l => l !== dAlessandro10);
export const bariWinter = [
  ...bariSummer.filter(l => l !== pulzetti10),
  { ...pulzetti10, club: 'Chievo Verona', origin: 'Bari' } as const, bentivoglio10,
];

export function withBari10(base: Record<string, BakedPlayer[]>) {
  const players = openingPlayers10(base, 'Bari', bari10);
  return { ...base, Bari: players.sort((a, b) => b.v - a.v) };
}

const roles = new Map(bari10.map(([, , name, position, , age, , other]) =>
  [JSON.stringify(['era2010', 'Bari', name, position, 2010 - age, 0]), other]));
export function bariRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
