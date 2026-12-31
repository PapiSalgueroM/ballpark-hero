import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September 2005 registration, not the end-of-season list. The number on a
// shirt can be reused. See scripts/qa/clubManagerTreviso2005.py for identities.
export const TREVISO_2005 = 20050907;
export const treviso05 = [
  { id: 44323, bdf: 96911, shirt: 1, name: 'Samir Handanović', position: 'GK', nation: 'Slovenia', age: 20, priceEur: 400000, parent: 'Udinese' },
  { id: 68054, bdf: 96980, shirt: 4, name: 'Marcello Cottafava', position: 'CB', nation: 'Italy', age: 27, retained: true },
  { id: 68055, bdf: 96981, shirt: 5, name: 'Francesco Parravicini', position: 'CDM', nation: 'Italy', age: 22, retained: true },
  { id: 71632, bdf: 97004, shirt: 6, name: 'Carlos Valdez', position: 'CB', nation: 'Uruguay', age: 21, estimatedGbpM: 1.2 },
  { id: 24235, bdf: 96944, shirt: 7, name: 'Roberto Chiappara', position: 'RM', nation: 'Italy', age: 31, estimatedGbpM: 1.2 },
  { id: 28488, bdf: 96942, shirt: 8, name: 'Jehad Muntasser', position: 'RM', nation: 'Libya', age: 26, estimatedGbpM: 1.2 },
  { id: 68056, bdf: 96621, shirt: 9, name: "Stefano Dall'Acqua", position: 'ST', nation: 'Italy', age: 23, estimatedGbpM: 2.7 },
  { id: 17404, bdf: 96415, shirt: 10, name: 'Luigi Beghetto', position: 'ST', nation: 'Italy', age: 31, estimatedGbpM: 1.8 },
  { id: 38445, bdf: 96173, shirt: 11, name: 'Fabio Gallo', position: 'CDM', nation: 'Italy', age: 34, estimatedGbpM: 0.9 },
  { id: 68047, bdf: 99992, shirt: 13, name: 'Daniele Lorenzini', position: 'GK', nation: 'Italy', age: 24, estimatedGbpM: 1.2 },
  { id: 10986, bdf: 95870, shirt: 14, name: 'Antonio Filippini', position: 'RM', nation: 'Italy', age: 31, retained: true },
  { id: 68045, bdf: 96618, shirt: 17, name: 'Anderson Cavalheiro', position: 'LB', nation: 'Brazil', age: 21, estimatedGbpM: 1.9 },
  { id: 68044, bdf: 96985, shirt: 20, name: 'Alberto Giuliatto', position: 'LB', nation: 'Italy', age: 21, estimatedGbpM: 1.9 },
  { id: 51851, bdf: 96890, shirt: 21, name: 'Gustavo Lazzaretti', position: 'CB', nation: 'Brazil', age: 20, parent: 'Botafogo', estimatedGbpM: 1.2 },
  { id: 68050, bdf: 96941, shirt: 22, name: 'Francesco Galeoto', position: 'RB', nation: 'Italy', age: 32, estimatedGbpM: 1.2 },
  { id: 68042, bdf: 97052, shirt: 23, name: 'Marco Mallus', position: 'CB', nation: 'Italy', age: 22, estimatedGbpM: 1.2 },
  { id: 14357, bdf: 95170, shirt: 24, name: 'Andrea Dossena', position: 'LB', nation: 'Italy', age: 23, priceEur: 600000, other: ['LM'] },
  { id: 68046, bdf: 96943, shirt: 25, name: 'Paolo Dellafiore', position: 'CB', nation: 'Italy', age: 19, priceEur: 50000, parent: 'Inter Milan', other: ['RB'] },
  { id: 104320, bdf: 18029, shirt: 26, name: 'Robert Acquafresca', position: 'ST', nation: 'Italy', age: 17, estimatedGbpM: 2.2 },
  { id: 40450, bdf: 96945, shirt: 27, name: 'Reginaldo', position: 'ST', nation: 'Brazil', age: 21, retained: true },
  { id: 12028, bdf: 96358, shirt: 28, name: 'André Pinga', position: 'CAM', nation: 'Brazil', age: 23, retained: true, parent: 'Torino' },
  { id: 40709, bdf: 96853, shirt: 29, name: 'Raffaele De Martino', position: 'CDM', nation: 'Italy', age: 18, parent: 'Udinese', estimatedGbpM: 1.2 },
  { id: 28502, bdf: 96664, shirt: 31, name: 'Dino Fava', position: 'ST', nation: 'Italy', age: 27, estimatedGbpM: 2.2 },
  { id: 68573, bdf: 97048, shirt: 33, name: 'Andrea Russotto', position: 'CAM', nation: 'Italy', age: 16, parent: 'Bellinzona', estimatedGbpM: 0.6 },
  { id: 24239, bdf: 96671, shirt: 34, name: 'Adriano Zancopè', position: 'GK', nation: 'Italy', age: 33, retained: true },
  { id: 12479, bdf: 96124, shirt: 35, name: 'Stefano Lorenzi', position: 'CB', nation: 'Italy', age: 27, estimatedGbpM: 1.2 },
  { id: 11954, bdf: 95960, shirt: 55, name: 'William Viali', position: 'CB', nation: 'Italy', age: 30, retained: true },
  { id: 10985, bdf: 95863, shirt: 75, name: 'Emanuele Filippini', position: 'CM', nation: 'Italy', age: 31, retained: true },
] as const;

const loanRows = treviso05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation, parent: row.parent,
  club: 'Treviso', endDate: '2006-06-30', other: 'other' in row ? row.other : [],
} as const] : []);

// The loans run to the summer. If the January exchange goes through,
// Handanović changes borrower and Sereni leaves Lazio on a separate loan.
// Neither player changes owner or identity.
export const handanovic05 = loanRows.find(row => row.name === 'Samir Handanović')!;
export const sereni05 = {
  name: 'Matteo Sereni', position: 'GK', age: 29, nation: 'Italy', parent: 'Lazio',
  club: 'Treviso', origin: 'Lazio', endDate: '2006-06-30', other: [],
} as const;
export const trevisoLoans05 = loanRows;
export const afterExchange05 = [
  ...loanRows.filter(row => row !== handanovic05),
  { ...handanovic05, club: 'Lazio', origin: 'Treviso' } as const, sereni05,
];

export function withTreviso05(base: Record<string, BakedPlayer[]>) {
  const Treviso = treviso05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const found = base.Treviso.filter(r => r.n === n && r.a === a && r.p === p);
      if (found.length !== 1) throw new Error('Check the 2005 Treviso registration for ' + n);
      return { ...found[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 4 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, Treviso };
}

const cover = new Map(treviso05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Treviso', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function trevisoRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Treviso')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
