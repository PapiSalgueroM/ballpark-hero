import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const ALAVES_2005 = 20050906;

// September registrations. ESPN IDs and BDFutbol shirts refer to different
// sources. See scripts/qa/clubManagerAlaves2005.py for shirt changes and
// the two Juanitos. January ages follow the original 2005 snapshot.
export const alaves05 = [
  { id: 69976, bdf: 900, shirt: 1, name: 'Franco Costanzo', position: 'GK', nation: 'Argentina', age: 24,
    from: 'Alavés' },
  { id: 30595, bdf: 523, shirt: 2, name: 'David Coromina', position: 'RB', nation: 'Spain', age: 30,
    from: 'Alavés', other: ['LB'] },
  { id: 12427, bdf: 1952, shirt: 3, name: 'Mauricio Pellegrino', position: 'CB', nation: 'Argentina', age: 33,
    from: 'Alavés' },
  { id: 13885, bdf: 1644, shirt: 4, name: 'Juanito Gutiérrez', position: 'CDM', nation: 'Spain', age: 24,
    priceEur: 300000, asOf: '2004-10-09', other: ['CB'] },
  { id: 68548, bdf: 1574, shirt: 5, name: 'Josu Sarriegi', position: 'CB', nation: 'Spain', age: 25,
    from: 'Alavés' },
  { id: 12260, bdf: 2131, shirt: 6, name: 'Óscar Téllez', position: 'CB', nation: 'Spain', age: 29,
    estimatedGbpM: 1 },
  { id: 24259, bdf: 1755, shirt: 7, name: 'Lluís Carreras', position: 'LB', nation: 'Spain', age: 32,
    estimatedGbpM: 0.8, other: ['CB', 'CDM'] },
  { id: 68357, bdf: 2635, shirt: 8, name: 'Wesley Lopes', position: 'CF', nation: 'Brazil', age: 24,
    estimatedGbpM: 1.4 },
  { id: 12268, bdf: 2414, shirt: 9, name: 'Rubén Navarro', position: 'ST', nation: 'Spain', age: 26,
    estimatedGbpM: 1.5 },
  { id: 12079, bdf: 684, shirt: 10, name: 'Quique de Lucas', position: 'CAM', nation: 'Spain', age: 26,
    from: 'Alavés' },
  { id: 9302, bdf: 2185, shirt: 11, name: 'Pape Thiaw', position: 'ST', nation: 'Senegal', age: 23,
    from: 'Alavés' },
  { id: 12432, bdf: 929, shirt: 12, name: 'Gaspar Gálvez', position: 'CB', nation: 'Spain', age: 25,
    from: 'Alavés', other: ['RB'] },
  { id: 68351, bdf: 4940, shirt: 13, name: 'Nicolas Ardouin', position: 'GK', nation: 'France', age: 26,
    estimatedGbpM: 0.8 },
  { id: 22939, bdf: 1031, shirt: 14, name: 'Henri Antchouet', position: 'ST', nation: 'Gabon', age: 25,
    estimatedGbpM: 1.5 },
  { id: 28606, bdf: 2451, shirt: 15, name: 'Santiago Carpintero', position: 'CM', nation: 'Spain', age: 28,
    estimatedGbpM: 0.8 },
  { id: 24254, bdf: 1033, shirt: 16, name: 'Poli', position: 'LB', nation: 'Spain', age: 27,
    from: 'Mallorca' },
  { id: 12133, bdf: 637, shirt: 17, name: 'Edu Alonso', position: 'RM', nation: 'Spain', age: 30,
    estimatedGbpM: 0.4, other: ['RB'] },
  { id: 12262, bdf: 1939, shirt: 18, name: 'Martín Astudillo', position: 'CM', nation: 'Argentina', age: 27,
    estimatedGbpM: 0.8, other: ['CDM'] },
  { id: 24125, bdf: 2381, shirt: 19, name: 'Rodolfo Bodipo', position: 'ST', nation: 'Equatorial Guinea', age: 27,
    priceEur: 400000, asOf: '2004-10-04' },
  { id: 28620, bdf: 1532, shirt: 20, name: 'José María Mena', position: 'ST', nation: 'Spain', age: 26,
    estimatedGbpM: 1.5 },
  { id: 68354, bdf: 83, shirt: 21, name: 'Jandro Castro', position: 'CAM', nation: 'Spain', age: 25,
    from: 'Celta Vigo' },
  { id: 12174, bdf: 1297, shirt: 22, name: 'John Aloisi', position: 'ST', nation: 'Australia', age: 28,
    from: 'Osasuna' },
  { id: 36805, bdf: 141, shirt: 23, name: 'Nenê', position: 'CAM', nation: 'Brazil', age: 23,
    estimatedGbpM: 0.4, other: ['LM'] },
  { id: 68362, bdf: 286, shirt: 24, name: 'Arthuro', position: 'ST', nation: 'Brazil', age: 22,
    estimatedGbpM: 0.6 },
  { id: 12904, bdf: 2379, shirt: 25, name: 'Roberto Bonano', position: 'GK', nation: 'Argentina', age: 34,
    from: 'Alavés' },
  { id: 68358, bdf: 1962, shirt: 26, name: 'Mehdi Lacen', position: 'CDM', nation: 'Algeria', age: 20,
    estimatedGbpM: 0.8 },
] as const;

// The original snapshot put Romeo at the club that borrowed him in
// 2004/05. He returned to Hamburg and joined Osasuna permanently.
// Navarro and Delibasic are loans. Braga is outside the playable leagues.
export const linkedLoans05 = [
  { name: 'Fernando Navarro', club: 'Mallorca', parent: 'Barcelona', position: 'LB', nation: 'Spain',
    age: 22, endDate: '2006-06-30', other: [] },
  { name: 'Andrija Delibasic', club: 'Braga', parent: 'Mallorca', position: 'ST', nation: 'Montenegro',
    age: 23, endDate: '2006-06-30', other: [], external: true },
] as const;

function moveFrom(squads: Record<string, BakedPlayer[]>, club: string, n: string, a: number, p: string, nation: string) {
  const matches = squads[club].filter(player => player.n === n && player.a === a && player.p === p);
  if (matches.length !== 1) throw new Error('Check 2005 registration for ' + n);
  if (club !== 'Alavés') squads[club] = squads[club].filter(player => player !== matches[0]);
  return { ...matches[0], nation };
}

export function withAlaves05(base: Record<string, BakedPlayer[]>) {
  const squads = { ...base };
  const players = alaves05.map(row => {
    const { name: n, position: p, nation, age: a } = row;
    if ('from' in row) return moveFrom(squads, row.from, n, a, p, nation);
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 3 : 1) };
  });
  // Pape Sarr's spell ended in the Segunda season. Pape Thiaw remained.
  const byValue = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  squads['Alavés'] = players.sort(byValue);
  const romeo = moveFrom(squads, 'Mallorca', 'Bernardo Romeo', 27, 'ST', 'Argentina');
  const navarro = moveFrom(squads, 'Barcelona', 'Fernando Navarro', 22, 'LB', 'Spain');
  moveFrom(squads, 'Mallorca', 'Andrija Delibasic', 23, 'ST', 'Montenegro');
  // Webó has a 4 October 2004 quote. Casadesús has no price before
  // September. Use the same peer calculation as the other estimates.
  const webo = usdOfEur(400000);
  const victor = 1.2 * 1e6 / .75;
  squads.Osasuna = [...squads.Osasuna, romeo, {
    n: 'Pierre Webó', p: 'ST' as const, a: 22, nation: 'Cameroon', r: ratingOf(webo), v: gbpM(webo, 3),
  }].sort(byValue);
  squads.Mallorca = [...squads.Mallorca, navarro, {
    n: 'Víctor Casadesús', p: 'ST' as const, a: 19, nation: 'Spain', r: ratingOf(victor), v: gbpM(victor),
  }].sort(byValue);
  return squads;
}

const roles = new Map(alaves05.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', 'Alavés', row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : []));

export function alavesRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Alavés')) return;
  const key = player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]);
  return roles.get(key);
}
