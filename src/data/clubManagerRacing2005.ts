import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Opening registration after the 2005 summer window. The three reserves
// on the first league sheet are included. The two Dalmats are brothers.
// scripts/qa/clubManagerRacing2005.py checks these IDs against BDFutbol.
export const RACING_2005 = 20050911;
export const racing05 = [
  { shirt: 1, bdf: 627, name: 'Dudu Aouate', position: 'GK', nation: 'Israel', age: 27, priceEur: 2000000 },
  { shirt: 3, bdf: 2109, name: 'Oriol Lozano', position: 'CB', nation: 'Spain', age: 23, estimatedGbpM: 2 },
  { shirt: 5, bdf: 329, name: 'Neru', position: 'CB', nation: 'Spain', age: 30, estimatedGbpM: 1.5, other: ['LB'] },
  { shirt: 6, bdf: 2598, name: 'Vitolo', position: 'CM', nation: 'Spain', age: 21, estimatedGbpM: 2.2, other: ['CDM'] },
  { shirt: 7, bdf: 1429, name: 'Fernando Marqués', position: 'RW', nation: 'Spain', age: 20, priceEur: 500000 },
  { shirt: 8, bdf: 1034, name: 'Walid Regragui', position: 'RB', nation: 'Morocco', age: 29, estimatedGbpM: 1.2 },
  { shirt: 9, bdf: 509, name: 'David Aganzo', position: 'ST', nation: 'Spain', age: 23, priceEur: 1500000 },
  { shirt: 10, bdf: 1319, name: 'Jonathan Valle', position: 'CAM', nation: 'Spain', age: 20, retained: true, other: ['ST'] },
  { shirt: 11, bdf: 2134, name: 'Óscar Serrano', position: 'LM', nation: 'Spain', age: 23, priceEur: 300000, other: ['LW'] },
  { shirt: 13, bdf: 244, name: 'Toño', position: 'GK', nation: 'Spain', age: 25, estimatedGbpM: 1.5 },
  { shirt: 14, bdf: 2164, name: 'Pablo Pinillos', position: 'RB', nation: 'Spain', age: 30, estimatedGbpM: 1.2, other: ['LB'] },
  { shirt: 17, bdf: 2637, name: 'Wilfried Dalmat', position: 'RW', nation: 'France', age: 22, priceEur: 500000 },
  { shirt: 18, bdf: 2530, name: 'Stéphane Dalmat', position: 'CM', nation: 'France', age: 25, retained: true },
  { shirt: 19, bdf: 844, name: 'Javi Casquero', position: 'CDM', nation: 'Spain', age: 28, estimatedGbpM: 1.5 },
  { shirt: 20, bdf: 241, name: 'Antoñito', position: 'ST', nation: 'Spain', age: 26, estimatedGbpM: 2.8 },
  { shirt: 21, bdf: 304, name: 'Ayoze Díaz', position: 'LB', nation: 'Spain', age: 22, priceEur: 150000 },
  { shirt: 22, bdf: 1369, name: 'José Moratón', position: 'CB', nation: 'Spain', age: 25, estimatedGbpM: 2.1 },
  { shirt: 23, bdf: 742, name: 'Felipe Melo', position: 'CDM', nation: 'Brazil', age: 21, estimatedGbpM: 1.5, other: ['CB'] },
  { shirt: 24, bdf: 2493, name: 'Sergio Matabuena', position: 'CDM', nation: 'Spain', age: 25, estimatedGbpM: 1.5 },
  { shirt: 27, bdf: 2302, name: 'Raúl Martín', position: 'RM', nation: 'Spain', age: 22, retained: true },
  { shirt: 28, bdf: 2445, name: 'Samuel San José', position: 'CB', nation: 'Spain', age: 20, estimatedGbpM: 2 },
  { shirt: 32, bdf: 1652, name: 'Juanjo Expósito', position: 'ST', nation: 'Spain', age: 19, estimatedGbpM: 1.2 },
] as const;

// Morán and Benayoun already moved in earlier editions. Parri went on
// to Albacete and Torrado to Cruz Azul, both outside this starting pool.
export const racingMoves05 = [
  { bdf: 854, name: 'Javi Guerrero', position: 'ST', nation: 'Spain', age: 28, club: 'Celta Vigo', retained: true },
  { bdf: 1920, name: 'Mario Regueiro', position: 'LW', nation: 'Uruguay', age: 26, club: 'Valencia', retained: true },
  { bdf: 1963, name: 'Mehdi Nafti', position: 'CDM', nation: 'Tunisia', age: 26, club: 'Birmingham City', retained: true },
  { bdf: 181, name: 'Javier Arizmendi', position: 'ST', nation: 'Spain', age: 20, club: 'Atlético Madrid', priceEur: 1500000 },
] as const;

export const antonito05 = {
  name: 'Antoñito', position: 'ST', nation: 'Spain', age: 26, other: [],
  club: 'Racing Santander', parent: 'Sevilla', endDate: '2006-06-30',
} as const;

const racing = antonito05.club;
type Row = typeof racing05[number] | typeof racingMoves05[number];
export function withRacing05(base: Record<string, BakedPlayer[]>): Record<string, BakedPlayer[]> {
  const bake = (row: Row): BakedPlayer & { nation: string } => {
    const { name: n, position: p, nation, age: a } = row;
    if ('retained' in row) {
      const found = base[racing].filter(r => r.n === n && r.a === a && r.p === p);
      if (found.length !== 1) throw new Error('Check the Racing Santander registration of ' + n);
      return { ...found[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  };
  const sort = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  const out: Record<string, BakedPlayer[]> = { ...base, [racing]: racing05.map(bake).sort(sort) };
  const former = base.Espanyol;
  out.Espanyol = former.filter(p => !(p.n === 'Óscar Serrano' && p.a === 23 && p.p === 'LM'));
  if (out.Espanyol.length !== former.length - 1) throw new Error('Check the 2005 Serrano transfer');
  for (const row of racingMoves05) {
    if (base[row.club].some(p => p.n === row.name)) throw new Error('Duplicate transfer for ' + row.name);
    out[row.club] = [...base[row.club], bake(row)].sort(sort);
  }
  return out;
}

const cover = new Map(racing05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', racing, row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function racingRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== racing)) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
