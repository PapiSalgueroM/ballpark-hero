import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// The September playing registrations, including Noviello's summer
// arrival. Check shirt changes, loans and prices with clubManagerEmpoli2005.py.
// Pozzi's last quoted value predates his move. It does not identify his lender.
export const EMPOLI_2005 = 20050913;
export const empoli05 = [
  { shirt: 1, bdf: 96509, name: 'Gianluca Berti', position: 'GK', nation: 'Italy', age: 37, estimatedGbpM: 0.5 },
  { shirt: 3, bdf: 96510, name: 'Stefano Lucchini', position: 'CB', nation: 'Italy', age: 24, priceEur: 600000 },
  { shirt: 4, bdf: 96380, name: 'Sergio Almirón', position: 'CM', nation: 'Argentina', age: 24, priceEur: 1000000 },
  { shirt: 5, bdf: 96974, name: 'Davide Moro', position: 'CM', nation: 'Italy', age: 22, priceEur: 1200000 },
  { shirt: 6, bdf: 96966, name: 'Andrea Coda', position: 'CB', nation: 'Italy', age: 19, priceEur: 2000000 },
  { shirt: 7, bdf: 96965, name: 'Nicola Pozzi', position: 'ST', nation: 'Italy', age: 18, priceEur: 2000000, parent: 'AC Milan' },
  { shirt: 8, bdf: 96967, name: 'Riccardo Bonetto', position: 'LB', nation: 'Italy', age: 25, estimatedGbpM: 1.3, other: ['LM', 'LW'] },
  { shirt: 9, bdf: 96666, name: 'Mirco Gasparetto', position: 'ST', nation: 'Italy', age: 24, estimatedGbpM: 2.3 },
  { shirt: 10, bdf: 804, name: 'Francesco Tavano', position: 'ST', nation: 'Italy', age: 25, priceEur: 4000000 },
  { shirt: 15, bdf: 96968, name: 'Richard Vanigli', position: 'RB', nation: 'Italy', age: 33, estimatedGbpM: 0.8, other: ['CB'] },
  { shirt: 18, bdf: 96829, name: 'Matteo Serafini', position: 'CAM', nation: 'Italy', age: 26, estimatedGbpM: 0.9, other: ['ST'] },
  { shirt: 20, bdf: 97061, name: 'Daniele Buzzegoli', position: 'CDM', nation: 'Italy', age: 21, estimatedGbpM: 0.8 },
  { shirt: 21, bdf: 96681, name: 'Francesco Lodi', position: 'CDM', nation: 'Italy', age: 20, priceEur: 1200000 },
  { shirt: 22, bdf: 99979, name: 'Giorgio Noviello', position: 'LW', nation: 'Italy', age: 20, estimatedGbpM: 0.4 },
  { shirt: 23, bdf: 96715, name: 'Daniele Balli', position: 'GK', nation: 'Italy', age: 37, estimatedGbpM: 0.5 },
  { shirt: 24, bdf: 96516, name: 'Antonio Buscè', position: 'RM', nation: 'Italy', age: 29, estimatedGbpM: 0.8, other: ['RB'] },
  { shirt: 27, bdf: 96525, name: 'Fabrizio Ficini', position: 'CDM', nation: 'Italy', age: 31, estimatedGbpM: 0.8 },
  { shirt: 33, bdf: 96221, name: 'Paolo Zanetti', position: 'CDM', nation: 'Italy', age: 22, estimatedGbpM: 0.8 },
  { shirt: 36, bdf: 97023, name: 'Nicola Ascoli', position: 'LB', nation: 'Italy', age: 25, estimatedGbpM: 1.3 },
  { shirt: 46, bdf: 96991, name: 'Andrea Raggi', position: 'CB', nation: 'Italy', age: 20, priceEur: 200000, other: ['RB'] },
  { shirt: 50, bdf: 96552, name: 'Francesco Pratali', position: 'CB', nation: 'Italy', age: 25, estimatedGbpM: 1.5 },
  { shirt: 80, bdf: 96318, name: 'Ighli Vannucchi', position: 'CAM', nation: 'Italy', age: 27, estimatedGbpM: 0.9, other: ['LM', 'RM'] },
  { shirt: 99, bdf: 4142, name: 'Christian Riganò', position: 'ST', nation: 'Italy', age: 30, estimatedGbpM: 0.8, parent: 'Fiorentina' },
] as const;

export const empoliLoans05 = empoli05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation,
  parent: row.parent, club: 'Empoli', other: [], endDate: '2006-06-30',
} as const] : []);

export function withEmpoli05(base: Record<string, BakedPlayer[]>) {
  const Empoli = empoli05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, Empoli };
}

const cover = new Map(empoli05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Empoli', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function empoliRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Empoli')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
