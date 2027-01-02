import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Bundesliga and cup registrations as of 31 August. See clubManagerLeverkusen2005.py.
// The DFB records Lazović through 26 January, later than the transfer ledger.
// Retained prices come from the original 2005 bake, not a fresh August quote.
export const BAYER_2005 = 20050914;
export const bayer05 = [
  { shirt: 1, dfb: 3184, name: 'Hans Jörg Butt', position: 'GK', nation: 'Germany', age: 30, retained: true },
  { shirt: 3, dfb: 41209, name: 'Roque Júnior', position: 'CB', nation: 'Brazil', age: 28, retained: true },
  { shirt: 4, dfb: 2164, name: 'Juan', position: 'CB', nation: 'Brazil', age: 25, retained: true },
  { shirt: 5, dfb: 7502, name: 'Jens Nowotny', position: 'CB', nation: 'Germany', age: 30, estimatedGbpM: 2.7 },
  { shirt: 6, dfb: 3127, name: 'Simon Rolfes', position: 'CDM', nation: 'Germany', age: 22, priceEur: 1500000, other: ['CM'] },
  { shirt: 7, dfb: 3123, name: 'Tranquillo Barnetta', position: 'CAM', nation: 'Switzerland', age: 19, priceEur: 1000000, other: ['CM', 'RM', 'RW', 'LW'] },
  { shirt: 8, dfb: 20923, name: 'Jacek Krzynowek', position: 'LM', nation: 'Poland', age: 28, retained: true, other: ['LW'] },
  { shirt: 9, dfb: 26466, name: 'Dimitar Berbatov', position: 'ST', nation: 'Bulgaria', age: 23, priceEur: 12000000 },
  { shirt: 10, dfb: 28396, name: 'Paul Freier', position: 'RM', nation: 'Germany', age: 25, retained: true, other: ['RW'] },
  { shirt: 11, dfb: 21258, name: 'Danko Lazović', position: 'CF', nation: 'Serbia', age: 21, priceEur: 2500000, other: ['ST'], parent: 'Feyenoord' },
  { shirt: 12, dfb: 17993, name: 'Andriy Voronin', position: 'CF', nation: 'Ukraine', age: 25, priceEur: 6500000, other: ['ST', 'RW', 'CAM'] },
  { shirt: 13, dfb: 42045, name: 'Athirson', position: 'LB', nation: 'Brazil', age: 27, retained: true, other: ['LM', 'LW'] },
  { shirt: 14, dfb: 7679, name: 'Josip Tadić', position: 'ST', nation: 'Croatia', age: 17, estimatedGbpM: 2.6 },
  { shirt: 17, dfb: 7512, name: 'Clemens Fritz', position: 'RB', nation: 'Germany', age: 24, priceEur: 1250000, other: ['CDM'] },
  { shirt: 19, dfb: 16938, name: 'Marko Babic', position: 'LM', nation: 'Croatia', age: 23, retained: true, other: ['LW'] },
  { shirt: 20, dfb: 19064, name: 'Tom Starke', position: 'GK', nation: 'Germany', age: 23, priceEur: 300000 },
  { shirt: 22, dfb: 3113, name: 'René Adler', position: 'GK', nation: 'Germany', age: 19, priceEur: 500000 },
  { shirt: 23, dfb: 40871, name: 'Ahmed Madouni', position: 'CB', nation: 'Algeria', age: 24, estimatedGbpM: 3.9 },
  { shirt: 25, dfb: 3128, name: 'Bernd Schneider', position: 'RM', nation: 'Germany', age: 31, retained: true, other: ['RB', 'CM', 'CAM'] },
  { shirt: 26, dfb: 3124, name: 'Sascha Dum', position: 'LM', nation: 'Germany', age: 18, retained: true },
  { shirt: 27, dfb: 3116, name: 'Gonzalo Castro', position: 'CM', nation: 'Germany', age: 17, priceEur: 1000000, other: ['RB', 'LB', 'CDM', 'RM'] },
  { shirt: 28, dfb: 40674, name: 'Carsten Ramelow', position: 'CDM', nation: 'Germany', age: 30, retained: true, other: ['CM', 'CB'] },
  { shirt: 29, dfb: 3870, name: 'Jan-Ingwer Callsen-Bracker', position: 'CB', nation: 'Germany', age: 20, priceEur: 500000 },
  { shirt: 40, dfb: 7913, name: 'Timo Röttger', position: 'RM', nation: 'Germany', age: 19, estimatedGbpM: 1.3 },
] as const;

export const bayerLoans05 = bayer05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation,
  parent: row.parent, club: 'Bayer Leverkusen', other: row.other, endDate: '2006-01-26',
} as const] : []);

export function withBayer05(base: Record<string, BakedPlayer[]>) {
  const squad = bayer05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const original = base['Bayer Leverkusen'].filter(player => player.n === n && player.a === a && player.p === p);
      if (original.length !== 1) throw new Error('Check the 2005 Leverkusen registration for ' + n);
      return { ...original[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, 'Bayer Leverkusen': squad };
}

const cover = new Map(bayer05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Bayer Leverkusen', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function bayerRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Bayer Leverkusen')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
