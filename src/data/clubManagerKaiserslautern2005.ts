import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// The 31 August roster from both DFB competitions. Three registered players
// only appeared for the reserves in the league. Zandi has no linked DFB ID.
// See scripts/qa/clubManagerKaiserslautern2005.py for the evidence.
export const KAISERSLAUTERN_2005 = 20050908;
export const kaiserslautern05 = [
  { shirt: 1, dfb: 1127, name: 'Jürgen Macho', position: 'GK', nation: 'Austria', age: 27, retained: true },
  { shirt: 21, dfb: 40796, name: 'Thomas Ernst', position: 'GK', nation: 'Germany', age: 37, estimatedGbpM: 0.5 },
  { shirt: 27, dfb: 14540, name: 'Florian Fromlowitz', position: 'GK', nation: 'Germany', age: 18, estimatedGbpM: 0.6 },
  { shirt: 2, dfb: 13416, name: 'Hervé Lembi', position: 'CB', nation: 'DR Congo', age: 29, retained: true, other: ['RB', 'CDM', 'CM'] },
  { shirt: 4, dfb: 40789, name: 'Timo Wenzel', position: 'CB', nation: 'Germany', age: 27, estimatedGbpM: 1, other: ['LB'] },
  { shirt: 5, dfb: 9040, name: 'Ingo Hertzsch', position: 'CB', nation: 'Germany', age: 27, estimatedGbpM: 1, other: ['RB'] },
  { shirt: 15, dfb: 20134, name: 'Marcelo Pletsch', position: 'CB', nation: 'Brazil', age: 28, estimatedGbpM: 1 },
  { shirt: 24, dfb: 8071, name: 'Matthias Henn', position: 'CB', nation: 'Germany', age: 19, priceEur: 50000 },
  { shirt: 32, dfb: 28064, name: 'Lucién Mettomo', position: 'CB', nation: 'Cameroon', age: 27, retained: true },
  { shirt: 33, dfb: 40785, name: 'Stefan Blank', position: 'LB', nation: 'Germany', age: 27, retained: true },
  { shirt: 34, dfb: 96, name: 'Fabian Schönheim', position: 'CB', nation: 'Germany', age: 17, estimatedGbpM: 0.9, other: ['LB'] },
  { shirt: 6, dfb: 40684, name: 'Christian Nerlinger', position: 'CDM', nation: 'Germany', age: 31, retained: true },
  { shirt: 7, dfb: 8389, name: 'Ervin Skela', position: 'CAM', nation: 'Albania', age: 28, retained: true },
  { shirt: 10, espn: 30147, name: 'Ferydoon Zandi', position: 'CAM', nation: 'Iran', age: 25, retained: true },
  { shirt: 13, dfb: 10026, name: 'Ciriaco Sforza', position: 'CM', nation: 'Switzerland', age: 34, retained: true },
  { shirt: 14, dfb: 46860, name: 'Mihael Mikic', position: 'RM', nation: 'Croatia', age: 24, retained: true, other: ['RW'] },
  { shirt: 16, dfb: 97, name: 'Axel Bellinghausen', position: 'LM', nation: 'Germany', age: 21, priceEur: 75000, other: ['LB', 'LW'] },
  { shirt: 17, dfb: 485, name: 'Jochen Seitz', position: 'LW', nation: 'Germany', age: 28, retained: true },
  { shirt: 20, dfb: 254, name: 'Marco Engelhardt', position: 'CDM', nation: 'Germany', age: 24, retained: true, other: ['LM', 'CM', 'LB'] },
  { shirt: 22, dfb: 129, name: 'Torsten Reuter', position: 'CDM', nation: 'Germany', age: 22, estimatedGbpM: 0.8 },
  { shirt: 23, dfb: 23887, name: 'Thomas Riedl', position: 'CDM', nation: 'Germany', age: 28, retained: true, other: ['RB', 'RM'] },
  { shirt: 25, dfb: 11060, name: 'Michael Lehmann', position: 'CM', nation: 'Germany', age: 20, estimatedGbpM: 0.8 },
  { shirt: 26, dfb: 16758, name: 'Daniel Damm', position: 'CDM', nation: 'Germany', age: 23, estimatedGbpM: 0.8 },
  { shirt: 8, dfb: 26802, name: 'Berkant Göktan', position: 'ST', nation: 'Turkey', age: 24, estimatedGbpM: 1.4, other: ['RW'] },
  { shirt: 9, dfb: 25745, name: 'Carsten Jancker', position: 'ST', nation: 'Germany', age: 30, estimatedGbpM: 1 },
  { shirt: 18, dfb: 8323, name: 'Boubacar Sanogo', position: 'ST', nation: 'Ivory Coast', age: 22, estimatedGbpM: 1.2 },
  { shirt: 19, dfb: 10454, name: 'Halil Altıntop', position: 'CAM', nation: 'Turkey', age: 22, priceEur: 2750000, other: ['ST', 'RW'] },
] as const;

function quote(euros: number) {
  const usd = usdOfEur(euros);
  return { v: gbpM(usd, 5), r: ratingOf(usd) };
}

export function withKaiserslautern05(base: Record<string, BakedPlayer[]>) {
  const Kaiserslautern = kaiserslautern05.map(row => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const source = base.Kaiserslautern.filter(player => player.n === n && player.p === p && player.a === a);
      if (source.length !== 1) throw new Error('Check the 2005 Kaiserslautern registration for ' + n);
      return { ...source[0], nation };
    }
    if ('priceEur' in row) return { n, p, a, nation, ...quote(row.priceEur) };
    const usd = row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: row.estimatedGbpM };
  }).sort((a, b) => b.v - a.v);
  // Both twins were priced on 11 August and started against one another.
  const schalke = base['Schalke 04'].map(p => p.n === 'Hamit Altıntop' && p.p === 'RM' && p.a === 22
    ? { ...p, nation: 'Turkey', ...quote(2200000) } : p).sort((a, b) => b.v - a.v);
  return { ...base, Kaiserslautern, 'Schalke 04': schalke };
}

// Keep the original player's positions after a transfer. A generated
// namesake or a player with a different world identity cannot inherit them.
const cover = new Map(kaiserslautern05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Kaiserslautern', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));
export function kaiserslauternRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Kaiserslautern')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
