import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Check these identities with scripts/qa/clubManagerAscoli2005.py. Ages
// follow the January convention. Prices without a dated quote use peers.
// The loan register gives Empoli on both sides of Foggia's loan. His
// profile instead lists Milan. Flag that choice on the opening card.
export const ASCOLI_2005 = 20050912;
export const ascoli05 = [
  { shirt: 1, bdf: 97062, name: 'Alessandro Boccolini', position: 'GK', nation: 'Italy', age: 20, estimatedGbpM: 0.8 },
  { shirt: 2, bdf: 97010, name: 'Mattia Biso', position: 'CM', nation: 'Italy', age: 27, estimatedGbpM: 0.8 },
  { shirt: 3, bdf: 96937, name: 'Cristiano Del Grosso', position: 'LB', nation: 'Italy', age: 21, estimatedGbpM: 1.3 },
  { shirt: 6, bdf: 96934, name: 'Mirko Cudini', position: 'CB', nation: 'Italy', age: 31, estimatedGbpM: 0.8 },
  { shirt: 7, bdf: 96469, name: 'Ivano Della Morte', position: 'CM', nation: 'Italy', age: 30, estimatedGbpM: 0.9 },
  { shirt: 8, bdf: 96936, name: 'Michele Fini', position: 'RM', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 9, bdf: 96235, name: 'Marco Ferrante', position: 'ST', nation: 'Italy', age: 33, estimatedGbpM: 1.3 },
  { shirt: 10, bdf: 96315, name: 'Nicolás Córdova', position: 'CM', nation: 'Chile', age: 25, estimatedGbpM: 0.8, parent: 'Livorno' },
  { shirt: 11, bdf: 96984, name: 'Alfredo Cariello', position: 'LM', nation: 'Italy', age: 25, estimatedGbpM: 0.8, other: ['LB'] },
  { shirt: 13, bdf: 96933, name: 'Francesco Carbone', position: 'RB', nation: 'Italy', age: 24, estimatedGbpM: 0.6, parent: 'Chievo Verona' },
  { shirt: 14, bdf: 96237, name: 'Roberto Guana', position: 'CM', nation: 'Italy', age: 23, priceEur: 1200000 },
  { shirt: 15, bdf: 95991, name: 'Daniele Adani', position: 'CB', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 16, bdf: 96020, name: 'Gianluca Comotto', position: 'RB', nation: 'Italy', age: 26, estimatedGbpM: 0.8, parent: 'Roma' },
  { shirt: 17, bdf: 96660, name: 'Pasquale Foggia', position: 'RW', nation: 'Italy', age: 21, estimatedGbpM: 0.4, parent: 'Empoli', other: ['RM', 'CAM'] },
  { shirt: 18, bdf: 96935, name: 'Andrea Parola', position: 'CDM', nation: 'Italy', age: 25, estimatedGbpM: 0.8 },
  { shirt: 19, bdf: 6195, name: 'Abel Aguilar', position: 'CDM', nation: 'Colombia', age: 19, estimatedGbpM: 0.8, parent: 'Udinese' },
  { shirt: 20, bdf: 99973, name: 'Paul Ramírez', position: 'ST', nation: 'Venezuela', age: 18, estimatedGbpM: 1.5, parent: 'Udinese' },
  { shirt: 21, bdf: 96977, name: 'Nicola Zanini', position: 'CAM', nation: 'Italy', age: 30, estimatedGbpM: 0.9, other: ['ST'] },
  { shirt: 23, bdf: 96932, name: 'Riccardo Corallo', position: 'CB', nation: 'Italy', age: 24, estimatedGbpM: 0.8 },
  { shirt: 24, bdf: 96808, name: 'Massimo Paci', position: 'CB', nation: 'Italy', age: 26, priceEur: 300000, parent: 'Genoa' },
  { shirt: 28, bdf: 95818, name: 'Ferdinando Coppola', position: 'GK', nation: 'Italy', age: 26, priceEur: 100000 },
  { shirt: 32, bdf: 95903, name: 'Corrado Colombo', position: 'ST', nation: 'Italy', age: 25, estimatedGbpM: 2.3 },
  { shirt: 51, bdf: 96603, name: 'Carlo Zotti', position: 'GK', nation: 'Italy', age: 22, estimatedGbpM: 0.8, parent: 'Roma' },
  { shirt: 55, bdf: 96930, name: 'Domenico Cristiano', position: 'CDM', nation: 'Italy', age: 28, estimatedGbpM: 0.8 },
  { shirt: 77, bdf: 96334, name: 'Vittorio Tosto', position: 'LB', nation: 'Italy', age: 30, estimatedGbpM: 0.8, other: ['LM'] },
  { shirt: 79, bdf: 96491, name: 'Saša Bjelanović', position: 'ST', nation: 'Croatia', age: 25, estimatedGbpM: 2.3 },
  { shirt: 80, bdf: 96623, name: 'Maurizio Domizzi', position: 'CB', nation: 'Italy', age: 24, priceEur: 900000, parent: 'Sampdoria' },
  { shirt: 87, bdf: 99970, name: 'Patrick Guglielmelli', position: 'ST', nation: 'Italy', age: 17, estimatedGbpM: 1.5 },
  { shirt: 99, bdf: 96450, name: 'Fabio Quagliarella', position: 'ST', nation: 'Italy', age: 21, priceEur: 1800000, parent: 'Udinese' },
] as const;

const loans = ascoli05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation,
  parent: row.parent, club: 'Ascoli', other: 'other' in row ? row.other : [],
  endDate: row.bdf === 6195 ? '2006-01-04' : '2006-06-30',
} as const] : []);
export const aguilar05 = loans.find(l => l.name === 'Abel Aguilar')!;
export const ascoliSummerLoans05 = loans.filter(l => l !== aguilar05);
// On 14 October the club had clearance for the next match. Use the
// first day of the weekend, before the home fixture on 16 October.
export const aguilarClearance05 = '2005-10-15';

export function withAscoli05(base: Record<string, BakedPlayer[]>) {
  const Ascoli = ascoli05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, Ascoli };
}

const cover = new Map(ascoli05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Ascoli', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function ascoliRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Ascoli')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
