import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September registrations, with ages on 1 January. See clubManagerSerieA2010.py.
// source is the player-scores ID for a value recorded before September.
export const BRESCIA_2010 = 20100903;
export const brescia10 = [
  { bdf: 97645, shirt: 1, name: 'Michele Arcari', nation: 'Italy', age: 31, position: 'GK', retained: true },
  { bdf: 96825, shirt: 2, name: 'Davide Zoboli', nation: 'Italy', age: 28, position: 'CB', estimatedGbpM: 1.5 },
  { bdf: 95375, shirt: 3, name: 'Fabio Daprelà', nation: 'Switzerland', age: 18, position: 'LB', other: ['LM'], source: 66109, priceEur: 750000 },
  { bdf: 95870, shirt: 4, name: 'Antonio Filippini', nation: 'Italy', age: 36, position: 'LM', other: ['CM', 'CAM', 'RM'], estimatedGbpM: 1.0 },
  { bdf: 95916, shirt: 5, name: 'Jonathan Zebina', nation: 'France', age: 31, position: 'CB', other: ['RB'], source: 5942, priceEur: 1300000 },
  { bdf: 96792, shirt: 6, name: 'Francesco Bega', nation: 'Italy', age: 35, position: 'CB', retained: true },
  { bdf: 97176, shirt: 7, name: 'Éder', nation: 'Italy', age: 23, position: 'ST', other: ['LM'], source: 37418, priceEur: 6000000 },
  { bdf: 97593, shirt: 8, name: 'Ádám Vass', nation: 'Hungary', age: 21, position: 'CM', other: ['RM', 'LM', 'CAM'], source: 49031, priceEur: 1000000 },
  { bdf: 96430, shirt: 9, name: 'Andrea Caracciolo', nation: 'Italy', age: 28, position: 'ST', retained: true },
  { bdf: 96315, shirt: 11, name: 'Nicolás Córdova', nation: 'Chile', age: 30, position: 'CDM', other: ['CM', 'CAM'], estimatedGbpM: 1.5 },
  { bdf: 97697, shirt: 12, name: 'Nicola Leali', nation: 'Italy', age: 16, position: 'GK', source: 136111, priceEur: 50000 },
  { bdf: 97594, shirt: 14, name: 'Róbert Feczesin', nation: 'Hungary', age: 23, position: 'ST', estimatedGbpM: 2.1 },
  { bdf: 96826, shirt: 15, name: 'Marco Zambelli', nation: 'Italy', age: 24, position: 'RB', other: ['RM', 'LB'], source: 28031, priceEur: 2000000 },
  { bdf: 96550, shirt: 16, name: 'Víctor Mareco', nation: 'Paraguay', age: 25, position: 'CB', estimatedGbpM: 1.5 },
  { bdf: 95943, shirt: 17, name: 'Davide Baiocco', nation: 'Italy', age: 34, position: 'RM', other: ['CM', 'LM'], estimatedGbpM: 1.1 },
  { bdf: 95885, shirt: 18, name: 'Davide Possanzini', nation: 'Italy', age: 33, position: 'ST', estimatedGbpM: 1.7 },
  { bdf: 96631, shirt: 19, name: 'Alessandro Budel', nation: 'Italy', age: 28, position: 'CDM', other: ['CM'], estimatedGbpM: 1.5 },
  { bdf: 97624, shirt: 21, name: 'Sebastian De Maio', nation: 'France', age: 22, position: 'CB', source: 56830, priceEur: 700000 },
  { bdf: 94116, shirt: 22, name: 'Matteo Sereni', nation: 'Italy', age: 34, position: 'GK', estimatedGbpM: 1.0 },
  { bdf: 96811, shirt: 23, name: 'Simone Dallamano', nation: 'Italy', age: 26, position: 'LB', retained: true },
  { bdf: 96477, shirt: 26, name: 'Gilberto Martínez', nation: 'Costa Rica', age: 30, position: 'CB', other: ['RB', 'LB'], estimatedGbpM: 1.5 },
  { bdf: 85086, shirt: 27, name: 'Frank Kamalu', nation: 'Ghana', age: 18, position: 'CB', estimatedGbpM: 1.5 },
  { bdf: 97607, shirt: 28, name: 'Gaetano Berardi', nation: 'Switzerland', age: 21, position: 'RB', other: ['LB', 'LM', 'RM', 'CM'], source: 43084, priceEur: 1000000 },
  { bdf: 96287, shirt: 31, name: 'Riccardo Taddei', nation: 'Italy', age: 29, position: 'LW', retained: true },
  { bdf: 95338, shirt: 32, name: 'Alessandro Diamanti', nation: 'Italy', age: 26, position: 'CAM', other: ['ST', 'RM'], source: 23197, priceEur: 4000000 },
  { bdf: 97592, shirt: 33, name: 'Panagiotis Kone', nation: 'Greece', age: 22, position: 'CM', other: ['RM', 'CAM', 'ST'], source: 19636, priceEur: 800000 },
  { bdf: 97608, shirt: 56, name: 'Përparim Hetemaj', nation: 'Finland', age: 23, position: 'CM', other: ['LM', 'CDM', 'CAM', 'RM'], source: 37295, priceEur: 350000 },
] as const;

export const estimatesBrescia10 = new Set<string>(
  brescia10.filter(p => 'estimatedGbpM' in p).map(p => p.name),
);

export function withBrescia10(base: Record<string, BakedPlayer[]>) {
  const squad = brescia10.map((row): BakedPlayer & { nation: string } => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const previous = base.Brescia.filter(player => player.n === n && player.a === a);
      if (previous.length !== 1) throw new Error('Check Brescia registration for ' + n);
      return { ...previous[0], n, a, p, nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, a, p, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  });
  return { ...base, Brescia: squad.sort((a, b) => b.v - a.v) };
}

const cover = new Map(brescia10.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2010', 'Brescia', row.name, row.position, 2010 - row.age, 0]), row.other] as const]
  : []));

export function bresciaRoles10(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Brescia')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2010', club, player.name, player.position, 2010 + years - player.age, 0]));
}
