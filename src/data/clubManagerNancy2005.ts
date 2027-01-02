import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const NANCY_2005 = 20050905;

// Only the September squad. See scripts/qa/clubManagerNancy2005.py for the
// shirt and player IDs, match evidence and date conflicts. These are January
// ages. The namesakes at Rennes and Ajaccio are separate players.
export const nancy05 = [
  { bdf: 83335, shirt: 5, name: 'André Luiz Silva', position: 'CB', nation: 'Brazil', age: 24,
    estimatedGbpM: 1.5 },
  { bdf: 84173, shirt: 25, name: 'Adaílton Santos', position: 'RB', nation: 'Brazil', age: 25,
    estimatedGbpM: 1.5 },
  { bdf: 83449, shirt: 20, name: 'Michaël Chrétien', position: 'RB', nation: 'Morocco', age: 20,
    priceEur: 50000, asOf: '2004-10-04' },
  { bdf: 84171, shirt: 7, name: 'Emmanuel Duchemin', position: 'CDM', nation: 'France', age: 25,
    estimatedGbpM: 1.5 },
  { bdf: 84330, shirt: 15, name: 'Abdoulaye Keita', position: 'CDM', nation: 'Senegal', age: 26,
    estimatedGbpM: 1.5 },
  { bdf: 84168, shirt: 9, name: 'Kim', position: 'ST', nation: 'Brazil', age: 24,
    estimatedGbpM: 2.3 },
  { bdf: 82298, shirt: 23, name: 'Jonathan Brison', position: 'LM', nation: 'France', age: 21,
    estimatedGbpM: 0.8, other: ['LB'] },
  { bdf: 82294, shirt: 26, name: "Landry N'Guémo", position: 'CDM', nation: 'Cameroon', age: 19,
    estimatedGbpM: 1.5 },
  { bdf: 84617, shirt: 22, name: 'Éli Kroupi', position: 'ST', nation: 'Ivory Coast', age: 25,
    estimatedGbpM: 2.3 },
  { bdf: 83747, shirt: 17, name: 'Gastón Curbelo', position: 'ST', nation: 'France', age: 28,
    estimatedGbpM: 2.3 },
  { bdf: 83897, shirt: 8, name: 'Frédéric Biancalani', position: 'LB', nation: 'France', age: 30,
    estimatedGbpM: 1.5 },
  { bdf: 84331, shirt: 4, name: 'Cédric Lecluse', position: 'CB', nation: 'France', age: 32,
    estimatedGbpM: 1.5 },
  { bdf: 83899, shirt: 11, name: 'Monsef Zerka', position: 'RM', nation: 'Morocco', age: 23,
    estimatedGbpM: 1, other: ['RB', 'ST'] },
  { bdf: 82444, shirt: 16, name: 'Olivier Sorin', position: 'GK', nation: 'France', age: 23,
    estimatedGbpM: 1.4 },
] as const;

export function withNancy05(base: Record<string, BakedPlayer[]>) {
  const arrivals = nancy05.map(row => {
    const { name: n, position: p, nation, age: a } = row;
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    // The one pre-cutoff valuation rounds to zero at the usual £0.1m precision.
    return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 4 : 1) };
  });
  return { ...base, Nancy: [...base.Nancy, ...arrivals].sort((a, b) => b.v - a.v) };
}

const roles = new Map(nancy05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Nancy', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));

export function nancyRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Nancy')) return;
  const key = player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]);
  return roles.get(key);
}
