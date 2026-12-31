import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf } from '../../scripts/lib/cmValueCurve.mjs';

export const CADIZ_2005 = 20050904;

// September opening only. ESPN starter IDs, shirt numbers and BDFutbol
// profiles are reconciled in scripts/qa/clubManagerCadiz2005.py. The game
// uses January ages. Broad midfield roles are approximations, including
// Pavoni between the midfield on the sheets and his forward profile.
export const cadiz05 = [
  { id: 68385, shirt: 21, bdf: 93, name: 'Alejandro Varela', position: 'RB', nation: 'Spain', age: 31,
    estimatedGbpM: 1.2 },
  { id: 68382, shirt: 3, bdf: 2300, name: 'Raúl López', position: 'LB', nation: 'Spain', age: 28,
    estimatedGbpM: 1.5 },
  { id: 68387, shirt: 8, bdf: 695, name: 'Enrique Ortiz', position: 'CM', nation: 'Spain', age: 27,
    estimatedGbpM: 1.5 },
  { id: 21986, shirt: 16, bdf: 1387, name: 'Andrés Fleurquin', position: 'CM', nation: 'Uruguay', age: 29,
    estimatedGbpM: 1.5 },
  { id: 68389, shirt: 6, bdf: 2367, name: 'Roberto Suárez', position: 'CM', nation: 'Spain', age: 30,
    estimatedGbpM: 1.5 },
  { id: 68395, shirt: 24, bdf: 1646, name: 'Juanjo Bezares', position: 'CM', nation: 'Spain', age: 23,
    estimatedGbpM: 2.2 },
  { id: 68390, shirt: 19, bdf: 1317, name: 'Jonathan Sesma', position: 'LM', nation: 'Spain', age: 26,
    estimatedGbpM: 1.5 },
  { id: 68388, shirt: 11, bdf: 1946, name: 'Matías Pavoni', position: 'CAM', nation: 'Argentina', age: 24,
    estimatedGbpM: 0.8 },
  { id: 68374, shirt: 9, bdf: 2105, name: 'Oli Álvarez', position: 'ST', nation: 'Spain', age: 32,
    estimatedGbpM: 2.3 },
  { id: 68386, shirt: 2, bdf: 1455, name: 'José de la Cuesta', position: 'CB', nation: 'Colombia', age: 21,
    estimatedGbpM: 2 },
  { id: 68396, shirt: 20, bdf: 106, name: 'Alexander Medina', position: 'ST', nation: 'Uruguay', age: 26,
    estimatedGbpM: 2.8 },
  { id: 12146, shirt: 7, bdf: 1825, name: 'Eduardo Berizzo', position: 'CB', nation: 'Argentina', age: 35,
    estimatedGbpM: 1.7 },
  { id: 19144, shirt: 10, bdf: 716, name: 'Fabián Estoyanoff', position: 'RM', nation: 'Uruguay', age: 22,
    parent: 'Valencia', estimatedGbpM: 0.8 },
  { id: 9451, shirt: 15, bdf: 312, name: 'Benjamín', position: 'LM', nation: 'Equatorial Guinea', age: 28,
    parent: 'Real Betis', from: 'Real Betis' },
  { id: 24110, shirt: 23, bdf: 762, name: 'Fernando Morán', position: 'RM', nation: 'Spain', age: 28,
    from: 'Racing Santander' },
] as const;

export const cadizLoans05 = cadiz05.flatMap(row => 'parent' in row
  ? [{ ...row, club: 'Cádiz', endDate: '2006-06-30', other: [] as const }] : []);

const varelaKey = JSON.stringify(['era2005', 'Cádiz', 'Alejandro Varela', 'RB', 1974, 0]);

export function additionalRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || player.name !== 'Alejandro Varela') return;
  // World roster keys use the start year minus the January age.
  const key = player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]);
  if (key === varelaKey) return ['LB'] as const;
}

export function withCadiz05(base: Record<string, BakedPlayer[]>) {
  const squads = { ...base };
  const retained = base['Cádiz'].filter(p => p.n !== 'Fredi Lobeiras');
  const arrivals = cadiz05.map(row => {
    const { name: n, position: p, age: a, nation } = row;
    if ('from' in row) {
      const former = squads[row.from];
      const matches = former.filter(player => player.n === n && player.a === a);
      if (matches.length !== 1) throw new Error('Check the previous registration for ' + n);
      squads[row.from] = former.filter(player => player !== matches[0]);
      return { ...matches[0], p, nation };
    }
    const usd = row.estimatedGbpM * 1e6 / .75;
    return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd) };
  });
  squads['Cádiz'] = [...retained, ...arrivals].sort((a, b) => b.v - a.v);
  return squads;
}
