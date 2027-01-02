import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Messina at the close of the 2005 summer window. The league register
// reuses shirts 10 and 25 during the winter. See clubManagerMessina2005.py.
// Retained prices use the original season bake, not a new August quote.
export const MESSINA_2005 = 20050915;
export const messina05 = [
  { shirt: 1, bdf: 4144, name: 'Marco Storari', position: 'GK', nation: 'Italy', age: 27, priceEur: 1700000 },
  { shirt: 2, bdf: 96400, name: 'Rahman Rezaei', position: 'CB', nation: 'Iran', age: 29, retained: true },
  { shirt: 3, bdf: 97018, name: 'Mathew Olorunleke', position: 'CB', nation: 'Nigeria', age: 21, estimatedGbpM: 1.5 },
  { shirt: 4, bdf: 96333, name: 'Filippo Cristante', position: 'CB', nation: 'Italy', age: 27, retained: true },
  { shirt: 5, bdf: 96039, name: 'Massimo Donati', position: 'CDM', nation: 'Italy', age: 23, priceEur: 1800000, parent: 'AC Milan' },
  { shirt: 6, bdf: 96836, name: 'Salvatore Aronica', position: 'CB', nation: 'Italy', age: 26, priceEur: 800000, other: ['LB'] },
  { shirt: 7, bdf: 96146, name: 'Gaetano D\'Agostino', position: 'CM', nation: 'Italy', age: 22, priceEur: 7000000, parent: 'Roma' },
  { shirt: 8, bdf: 96749, name: 'Marco Zoro', position: 'CB', nation: 'Ivory Coast', age: 21, priceEur: 1500000, other: ['RB'] },
  { shirt: 9, bdf: 96804, name: 'Riccardo Zampagna', position: 'ST', nation: 'Italy', age: 30, retained: true },
  { shirt: 10, bdf: 92933, name: 'Ivica Iliev', position: 'CF', nation: 'Serbia', age: 25, retained: true },
  { shirt: 11, bdf: 96326, name: 'Arturo Di Napoli', position: 'ST', nation: 'Italy', age: 30, retained: true },
  { shirt: 13, bdf: 96625, name: 'Atsushi Yanagisawa', position: 'ST', nation: 'Japan', age: 27, retained: true },
  { shirt: 14, bdf: 96505, name: 'Giuseppe Sculli', position: 'LW', nation: 'Italy', age: 23, priceEur: 2000000, parent: 'Juventus' },
  { shirt: 17, bdf: 96753, name: 'Domenico Giampà', position: 'RM', nation: 'Italy', age: 27, estimatedGbpM: 1.5 },
  { shirt: 19, bdf: 96748, name: 'Alessandro Parisi', position: 'LB', nation: 'Italy', age: 27, retained: true },
  { shirt: 20, bdf: 96234, name: 'Zlatan Muslimović', position: 'ST', nation: 'Bosnia-Herzegovina', age: 23, estimatedGbpM: 3.6, parent: 'Udinese' },
  { shirt: 24, bdf: 96752, name: 'Carmine Coppola', position: 'CM', nation: 'Italy', age: 25, retained: true },
  { shirt: 25, bdf: 96747, name: 'Luca Fusco', position: 'CB', nation: 'Italy', age: 27, estimatedGbpM: 1.5 },
  { shirt: 27, bdf: 95840, name: 'Marco Zanchi', position: 'CB', nation: 'Italy', age: 27, estimatedGbpM: 1.5 },
  { shirt: 30, bdf: 99987, name: 'Francesco Girillo', position: 'CM', nation: 'Italy', age: 18, estimatedGbpM: 1.5 },
  { shirt: 31, bdf: 96182, name: 'José Mamede', position: 'CM', nation: 'Portugal', age: 30, estimatedGbpM: 1.7 },
  { shirt: 41, bdf: 96750, name: 'Salvatore Sullo', position: 'CAM', nation: 'Italy', age: 33, estimatedGbpM: 1.5 },
  { shirt: 46, bdf: 97024, name: 'Andrea Tummiolo', position: 'CM', nation: 'Italy', age: 20, estimatedGbpM: 1.5 },
  { shirt: 79, bdf: 97067, name: 'Andrea Pansera', position: 'GK', nation: 'Italy', age: 25, estimatedGbpM: 1.5 },
  { shirt: 88, bdf: 96948, name: 'Nicholas Caglioni', position: 'GK', nation: 'Italy', age: 21, estimatedGbpM: 1.5 },
  { shirt: 90, bdf: 96751, name: 'Rafael Pereira da Silva', position: 'RB', nation: 'Brazil', age: 24, estimatedGbpM: 1.2 },
] as const;

export const messinaLoans05 = messina05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation,
  parent: row.parent, club: 'Messina', other: [], endDate: '2006-06-30',
} as const] : []);

export function withMessina05(base: Record<string, BakedPlayer[]>) {
  const squad = messina05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const original = base.Messina.filter(player => player.n === n && player.a === a && player.p === p);
      if (original.length !== 1) throw new Error('Check the 2005 Messina registration for ' + n);
      return { ...original[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, Messina: squad };
}

const cover = new Map(messina05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Messina', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function messinaRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Messina')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
