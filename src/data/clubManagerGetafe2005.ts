import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Senior registrations at the close of the first transfer window. See
// scripts/qa/clubManagerGetafe2005.py for the dates, shirts and parent clubs.
// Reserve keepers 31 and 32 first made the bench in November and December.
// Shirt 9 went from Yordi (now Mallorca) to Jajá in the winter.
export const GETAFE_2005 = 20050910;
export const getafe05 = [
  { shirt: 1, bdf: 1779, name: 'Luis García Conde', position: 'GK', nation: 'Spain', age: 25, estimatedGbpM: 0.8 },
  { shirt: 2, bdf: 454, name: 'Cosmin Contra', position: 'RB', nation: 'Romania', age: 29, estimatedGbpM: 0.6 },
  { shirt: 3, bdf: 1901, name: 'Mariano Pernía', position: 'LB', nation: 'Spain', age: 27, retained: true },
  { shirt: 4, bdf: 513, name: 'David Belenguer', position: 'CB', nation: 'Spain', age: 32, estimatedGbpM: 0.9 },
  { shirt: 5, bdf: 532, name: 'David Cubillo', position: 'CM', nation: 'Spain', age: 26, estimatedGbpM: 1.2 },
  { shirt: 6, bdf: 584, name: 'Diego Rivas', position: 'CM', nation: 'Spain', age: 24, retained: true, other: ['CDM'] },
  { shirt: 7, bdf: 1910, name: 'Mario Cotelo', position: 'RM', nation: 'Spain', age: 29, retained: true },
  { shirt: 8, bdf: 959, name: 'Gheorghe Craioveanu', position: 'ST', nation: 'Romania', age: 36, estimatedGbpM: 0.9 },
  { shirt: 10, bdf: 2413, name: 'Rubén Pulido', position: 'CB', nation: 'Spain', age: 25, priceEur: 800000, other: ['RB'] },
  { shirt: 11, bdf: 1154, name: 'Riki', position: 'ST', nation: 'Spain', age: 24, priceEur: 2000000 },
  { shirt: 12, bdf: 193, name: 'Aníbal Matellán', position: 'CB', nation: 'Argentina', age: 27, retained: true },
  { shirt: 13, bdf: 1580, name: 'Juan Calatayud', position: 'GK', nation: 'Spain', age: 25, priceEur: 2500000 },
  { shirt: 14, bdf: 2573, name: 'Veljko Paunovic', position: 'ST', nation: 'Serbia', age: 27, retained: true },
  { shirt: 15, bdf: 1212, name: 'Javier Paredes', position: 'LB', nation: 'Spain', age: 22, estimatedGbpM: 0.8, other: ['CB'] },
  { shirt: 16, bdf: 190, name: 'Ángel Vivar Dorado', position: 'CAM', nation: 'Spain', age: 30, retained: true },
  { shirt: 17, bdf: 2569, name: 'Sergio Pachón', position: 'ST', nation: 'Spain', age: 27, estimatedGbpM: 1.6 },
  { shirt: 18, bdf: 2165, name: 'Pablo Redondo', position: 'CAM', nation: 'Spain', age: 22, estimatedGbpM: 0.4 },
  { shirt: 19, bdf: 487, name: 'Dani Güiza', position: 'ST', nation: 'Spain', age: 24, estimatedGbpM: 1.4 },
  { shirt: 20, bdf: 723, name: 'Fabio Celestini', position: 'CDM', nation: 'Switzerland', age: 29, estimatedGbpM: 0.8 },
  { shirt: 21, bdf: 758, name: 'Nano', position: 'LB', nation: 'Spain', age: 22, priceEur: 2500000, other: ['LW', 'CB'] },
  { shirt: 22, bdf: 1170, name: 'Jaime Gavilán', position: 'LW', nation: 'Spain', age: 19, priceEur: 500000, other: ['LM'] },
  { shirt: 23, bdf: 1854, name: 'Manuel Tena', position: 'CB', nation: 'Spain', age: 26, estimatedGbpM: 1 },
  { shirt: 24, bdf: 60, name: 'Alberto Aguilar', position: 'CB', nation: 'Spain', age: 20, estimatedGbpM: 1, other: ['CDM'] },
] as const;

export const getafeMoves05 = [
  { shirt: 15, bdf: 2606, name: 'Nano Rivas', position: 'CB', nation: 'Spain', age: 24, estimatedGbpM: 1.6, club: 'Real Betis' },
  { shirt: 9, bdf: 1336, name: 'Yordi', position: 'ST', nation: 'Spain', age: 30, estimatedGbpM: 2.6, club: 'Mallorca' },
] as const;

// Calatayud is already in loans05. Tenerife was the club at the time
// of Gavilán's valuation. His contract was held by Valencia.
export const gavilan05 = {
  name: 'Jaime Gavilán', position: 'LW', age: 19, nation: 'Spain', other: ['LM'],
  club: 'Getafe', parent: 'Valencia', endDate: '2006-06-30',
} as const;

type Row = typeof getafe05[number] | typeof getafeMoves05[number];
export function withGetafe05(base: Record<string, BakedPlayer[]>): Record<string, BakedPlayer[]> {
  const bake = (row: Row): BakedPlayer & { nation: string } => {
    const { name: n, position: p, nation, age: a } = row;
    if ('retained' in row) {
      const found = base.Getafe.filter(r => r.n === n && r.p === p && r.a === a);
      if (found.length !== 1) throw new Error('Check the Getafe registration of ' + n);
      return { ...found[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  };
  const sort = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  const out: Record<string, BakedPlayer[]> = { ...base, Getafe: getafe05.map(bake).sort(sort) };
  // Atlético's Nano is Fernando Macedo. Victoriano Rivas went to Betis.
  const old = base['Atlético Madrid'];
  const left = old.filter(p => !(p.n === 'Nano' && p.a === 22 && p.p === 'LB'));
  if (left.length !== old.length - 1) throw new Error('Check the 2005 Nano transfer');
  out['Atlético Madrid'] = left;
  for (const row of getafeMoves05) out[row.club] = [...base[row.club], bake(row)].sort(sort);
  return out;
}

const cover = new Map(getafe05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Getafe', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function getafeRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Getafe')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
