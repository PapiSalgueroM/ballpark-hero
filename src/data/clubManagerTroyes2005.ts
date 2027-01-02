import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Standard starts only. The previous edition records Troyes as the
// permanent club of three loanees. Do not change an existing world.
export const TROYES_2005 = 20050903;

// See scripts/qa/clubManagerTroyes2005.py. Dates use the September 1
// cutoff. Prices in pounds are estimates from the original 2005 squads.
// Both Drouin records give age 20 at January 1 despite differing months.
export const troyes05 = [
  { id: 18791, name: 'Sébastien Grax', position: 'ST', nation: 'France', age: 20,
    parent: 'Monaco', priceEur: 850000, date: '2005-04-06' },
  { id: 25286, name: 'Branko Boskovic', position: 'CM', nation: 'Serbia & Montenegro', age: 24,
    parent: 'PSG', carry: true },
  { id: 31559, name: 'Stéphen Drouin', position: 'LB', nation: 'France', age: 20,
    parent: 'Nantes', priceEur: 900000, date: '2005-03-02' },
  { id: 69980, name: 'Ibrahima Faye', position: 'CB', nation: 'Senegal', age: 25,
    parent: 'Caen', estimatedGbpM: 1.5 },
  { id: 10506, name: 'Jean-Louis Montero', position: 'RB', nation: 'France', age: 33, estimatedGbpM: 1.2 },
  { id: 18793, name: 'Benjamin Nivet', position: 'CAM', nation: 'France', age: 27, estimatedGbpM: 2 },
  { id: 85010, name: 'Blaise Matuidi', position: 'CM', nation: 'France', age: 17, estimatedGbpM: 1.5 },
  { id: 10991, name: 'Gharib Amzine', position: 'LM', nation: 'Morocco', age: 31, estimatedGbpM: 1.5 },
  { id: 21735, name: 'Zied Jaziri', position: 'ST', nation: 'Tunisia', age: 26, estimatedGbpM: 2.3 },
] as const;

export const troyesLoans05 = troyes05.flatMap(row => 'parent' in row
  ? [{ ...row, club: 'Troyes', endDate: '2006-06-30', other: [] as const }] : []);

export function troyesEstimates05() {
  return troyes05.filter(row => 'estimatedGbpM' in row).map(row => row.name);
}

export function withTroyes05(base: Record<string, BakedPlayer[]>) {
  const former = base.Troyes;
  const retained = former.filter(p => !troyes05.some(row => row.name === p.n));
  const players = troyes05.map(row => {
    const { name: n, position: p, age: a, nation } = row;
    if ('carry' in row) {
      const prior = former.find(player => player.n === n);
      if (!prior) throw new Error('Missing Troyes price for ' + n);
      return { ...prior, nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd) };
  });
  return { ...base, Troyes: [...retained, ...players].sort((a, b) => b.v - a.v) };
}
