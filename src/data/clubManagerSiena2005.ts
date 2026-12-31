import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// The summer window closed after round one. Cozza is already at Reggina.
// Shirts, later debuts and conflicting return dates are checked offline
// in clubManagerSiena2005.py. Retained prices come from the earlier roster.
export const SIENA_2005 = 20050916;
export const siena05 = [
  { shirt: 2, bdf: 96041, name: 'Paolo Negro', position: 'CB', nation: 'Italy', age: 32, retained: true, other: ['RB'] },
  { shirt: 3, bdf: 95977, name: 'Gianluca Falsini', position: 'LB', nation: 'Italy', age: 29, retained: true },
  { shirt: 4, bdf: 96639, name: 'Michele Mignani', position: 'CB', nation: 'Italy', age: 32, estimatedGbpM: 0.8 },
  { shirt: 5, bdf: 96181, name: 'Francesco Colonnese', position: 'CB', nation: 'Italy', age: 33, estimatedGbpM: 0.8, other: ['RB'] },
  { shirt: 6, bdf: 96304, name: 'Simone Vergassola', position: 'CDM', nation: 'Italy', age: 28, priceEur: 3500000 },
  { shirt: 7, bdf: 95836, name: 'Igor Tudor', position: 'CB', nation: 'Croatia', age: 26, retained: true, parent: 'Juventus' },
  { shirt: 9, bdf: 5024, name: 'Roberto Nanni', position: 'ST', nation: 'Argentina', age: 23, retained: true, parent: 'Dynamo Kyiv' },
  { shirt: 10, bdf: 96100, name: 'Enrico Chiesa', position: 'ST', nation: 'Italy', age: 34, retained: true },
  { shirt: 11, bdf: 96988, name: 'Rey Volpato', position: 'ST', nation: 'Italy', age: 18, estimatedGbpM: 0.8, parent: 'Juventus' },
  { shirt: 12, bdf: 90859, name: 'Davide Zomer', position: 'GK', nation: 'Italy', age: 27, estimatedGbpM: 0.8 },
  { shirt: 14, bdf: 96720, name: 'Marco Fortin', position: 'GK', nation: 'Italy', age: 30, estimatedGbpM: 0.8 },
  { shirt: 17, bdf: 97060, name: 'Douglas Packer', position: 'CM', nation: 'Brazil', age: 17, estimatedGbpM: 0.4, parent: 'Juventus' },
  { shirt: 18, bdf: 97059, name: 'Pasquale Iadaresta', position: 'ST', nation: 'Italy', age: 18, estimatedGbpM: 0.4 },
  { shirt: 19, bdf: 96609, name: 'Matteo Paro', position: 'CM', nation: 'Italy', age: 21, estimatedGbpM: 0.8, parent: 'Juventus' },
  { shirt: 20, bdf: 95933, name: 'Tomas Locatelli', position: 'CAM', nation: 'Italy', age: 28, retained: true },
  { shirt: 21, bdf: 95890, name: 'Massimo Marazzina', position: 'ST', nation: 'Italy', age: 30, estimatedGbpM: 1.5 },
  { shirt: 23, bdf: 96643, name: 'Roberto D\'Aversa', position: 'CM', nation: 'Italy', age: 29, retained: true },
  { shirt: 26, bdf: 95843, name: 'Jonathan Bachini', position: 'LM', nation: 'Italy', age: 29, estimatedGbpM: 0.8 },
  { shirt: 30, bdf: 93132, name: 'Cristian Molinaro', position: 'LB', nation: 'Italy', age: 21, priceEur: 400000 },
  { shirt: 31, bdf: 96412, name: 'Paolo Foglio', position: 'RB', nation: 'Italy', age: 29, retained: true },
  { shirt: 46, bdf: 96959, name: 'Daniele Gastaldello', position: 'CB', nation: 'Italy', age: 21, priceEur: 350000 },
  { shirt: 65, bdf: 97032, name: 'Gennaro Esposito', position: 'CDM', nation: 'Italy', age: 19, priceEur: 100000 },
  { shirt: 66, bdf: 96411, name: 'Nicola Legrottaglie', position: 'CB', nation: 'Italy', age: 28, priceEur: 5000000, parent: 'Juventus' },
  { shirt: 75, bdf: 95850, name: 'Alberto Valentim', position: 'RM', nation: 'Brazil', age: 29, retained: true, other: ['RB'] },
  { shirt: 81, bdf: 95886, name: 'Erjon Bogdani', position: 'ST', nation: 'Albania', age: 27, priceEur: 1800000 },
  { shirt: 83, bdf: 96958, name: 'Antonio Mirante', position: 'GK', nation: 'Italy', age: 21, priceEur: 1000000, parent: 'Juventus' },
  { shirt: 90, bdf: 96782, name: 'Daniele Portanova', position: 'CB', nation: 'Italy', age: 26, priceEur: 1200000 },
] as const;

export const cozza05 = {
  name: 'Francesco Cozza', position: 'CAM', nation: 'Italy', age: 30, parent: 'Siena',
  club: 'Reggina', other: [], endDate: '2006-06-30',
} as const;
export const sienaLoans05 = siena05.flatMap(row => 'parent' in row ? [{
  name: row.name, position: row.position, age: row.age, nation: row.nation,
  parent: row.parent, club: 'Siena', other: [],
  endDate: row.bdf === 5024 ? '2006-01-30' : row.bdf === 97060 ? '2007-06-30' : '2006-06-30',
} as const] : []);
export const nanni05 = sienaLoans05.find(l => l.name === 'Roberto Nanni')!;
export const sienaSummerLoans05 = [...sienaLoans05.filter(l => l !== nanni05), cozza05];

// First documented match squad after the summer signing and suspension.
// This is a selection date in the game, not a claim about the legal end date.
export const bachini05 = { name: 'Jonathan Bachini', firstSquad: '2005-10-15' } as const;

export function withSiena05(base: Record<string, BakedPlayer[]>) {
  const squad = siena05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const original = base.Siena.filter(player => player.n === n && player.a === a && player.p === (row.bdf === 96041 ? 'RB' : p));
      if (original.length !== 1) throw new Error('Check the 2005 Siena registration for ' + n);
      return { ...original[0], p, nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  }).sort((a, b) => b.v - a.v);
  return { ...base, Siena: squad };
}

const cover = new Map(siena05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Siena', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function sienaRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Siena')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
