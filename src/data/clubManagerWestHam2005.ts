import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Available at the end of 31 August. Profiles are numeric 11v11 IDs.
// scripts/qa/clubManagerWestHam2005.py checks playing dates and prices.
// The age convention is shared with the original 2005 bake.
export const WEST_HAM_2005 = 20050909;
export const westHam05 = [
  { shirt: 1, profile: 944, name: 'Roy Carroll', position: 'GK', nation: 'Northern Ireland', age: 27, priceEur: 2500000, from: 'Manchester United' },
  { shirt: 2, profile: 2232, name: 'Tomas Repka', position: 'CB', nation: 'Czech Republic', age: 30, retained: true, other: ['RB'] },
  { shirt: 3, profile: 3793, name: 'Paul Konchesky', position: 'LB', nation: 'England', age: 23, priceEur: 3500000, from: 'Charlton Athletic' },
  { shirt: 4, profile: 1823, name: 'Danny Gabbidon', position: 'CB', nation: 'Wales', age: 25, priceEur: 600000 },
  { shirt: 5, profile: 20377, name: 'Anton Ferdinand', position: 'CB', nation: 'England', age: 19, priceEur: 350000 },
  { shirt: 6, profile: 4295, name: 'Carl Fletcher', position: 'CDM', nation: 'Wales', age: 24, retained: true },
  { shirt: 7, profile: 1070, name: 'Christian Dailly', position: 'CB', nation: 'Scotland', age: 31, retained: true },
  { shirt: 8, profile: 329, name: 'Teddy Sheringham', position: 'ST', nation: 'England', age: 38, estimatedGbpM: 0.9 },
  { shirt: 10, profile: 1399, name: 'Marlon Harewood', position: 'ST', nation: 'England', age: 25, retained: true },
  { shirt: 11, profile: 506, name: 'Matthew Etherington', position: 'LM', nation: 'England', age: 23, priceEur: 1000000 },
  { shirt: 14, profile: 20866, name: 'Chris Cohen', position: 'CM', nation: 'England', age: 17, estimatedGbpM: 0.4 },
  { shirt: 15, profile: 15812, name: 'Yossi Benayoun', position: 'RW', nation: 'Israel', age: 24, priceEur: 4000000, from: 'Racing Santander' },
  { shirt: 16, profile: 2671, name: 'Gavin Williams', position: 'CM', nation: 'Wales', age: 24, estimatedGbpM: 0.8 },
  { shirt: 17, profile: 1974, name: 'Hayden Mullins', position: 'CDM', nation: 'England', age: 25, estimatedGbpM: 0.8, other: ['RB'] },
  { shirt: 19, profile: 11236, name: 'James Collins', position: 'CB', nation: 'Wales', age: 21, priceEur: 600000 },
  { shirt: 20, profile: 18900, name: 'Nigel Reo-Coker', position: 'CM', nation: 'England', age: 20, retained: true },
  { shirt: 21, profile: 14977, name: 'David Bellion', position: 'ST', nation: 'France', age: 22, priceEur: 2250000, from: 'Manchester United', parent: 'Manchester United', endDate: '2006-01-09' },
  { shirt: 22, profile: 39552, name: 'Elliott Ward', position: 'CB', nation: 'England', age: 19, priceEur: 50000 },
  { shirt: 23, profile: 2638, name: 'Jimmy Walker', position: 'GK', nation: 'England', age: 31, retained: true },
  { shirt: 24, profile: 21535, name: 'Mark Noble', position: 'CM', nation: 'England', age: 17, priceEur: 800000 },
  { shirt: 25, profile: 6348, name: 'Bobby Zamora', position: 'ST', nation: 'England', age: 23, priceEur: 3500000 },
  { shirt: 26, profile: 2013, name: 'Shaun Newton', position: 'RM', nation: 'England', age: 29, retained: true },
  { shirt: 27, profile: 49086, name: 'Petr Mikolanda', position: 'ST', nation: 'Czech Republic', age: 20, estimatedGbpM: 1.1 },
  { shirt: 29, profile: 49095, name: 'Hogan Ephraim', position: 'LM', nation: 'England', age: 16, priceEur: 50000 },
  { shirt: 30, profile: 983, name: 'Clive Clarke', position: 'LB', nation: 'Ireland', age: 24, estimatedGbpM: 1 },
  { shirt: 31, profile: 49096, name: 'Tony Stokes', position: 'CM', nation: 'England', age: 17, estimatedGbpM: 0.4 },
  { shirt: 34, profile: 578, name: 'Shaka Hislop', position: 'GK', nation: 'Trinidad and Tobago', age: 35, retained: true, from: 'Portsmouth' },
  { shirt: 35, profile: 49830, name: 'Kyel Reid', position: 'LM', nation: 'England', age: 17, estimatedGbpM: 0.4 },
  { shirt: 39, profile: 18520, name: 'Jérémie Aliadière', position: 'ST', nation: 'France', age: 21, priceEur: 1250000, parent: 'Arsenal', endDate: '2006-01-31' },
  { shirt: 41, profile: 49111, name: 'Matt Reed', position: 'GK', nation: 'England', age: 18, estimatedGbpM: 0.4 },
] as const;

// Return at the first entry on or after the effective date. Bywater is
// registered at Coventry, using his original data from the older bake.
// Bellion and Aliadière return to their owners before any new loan decision.
export const westHamLoans05 = [
  { name: 'Stephen Bywater', position: 'GK', age: 23, nation: 'England',
    club: 'Coventry City', parent: 'West Ham', other: [], external: true, source: 'West Ham', endDate: '2005-10-20' } as const,
  ...westHam05.flatMap(row => 'parent' in row ? [{
    name: row.name, position: row.position, age: row.age, nation: row.nation,
    club: 'West Ham', parent: row.parent, other: [], endDate: row.endDate,
  } as const] : []),
];

export function withWestHam05(base: Record<string, BakedPlayer[]>): Record<string, BakedPlayer[]> {
  const out = { ...base };
  const squad = westHam05.map(row => {
    const { name: n, position: p, age: a, nation } = row;
    const source = 'from' in row ? row.from : 'West Ham';
    if ('retained' in row || 'from' in row) {
      const found = out[source].filter(r => r.n === n && r.a === a && r.p === p);
      if (found.length !== 1) throw new Error('Check the 2005 registration of ' + n + ' at ' + source);
      if ('from' in row) out[source] = out[source].filter(r => r !== found[0]);
      if ('retained' in row) return { ...found[0], nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  });
  out['West Ham'] = squad.sort((a, b) => b.v - a.v);
  return out;
}

const cover = new Map(westHam05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'West Ham', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function westHamRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'West Ham')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
