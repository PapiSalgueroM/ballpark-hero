import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September 1 cutoff. The revision distinguishes new careers from earlier saves.
// Source cross-checks and the winter exclusions are in clubManagerSpain2015.py.
export const LAS_PALMAS_2015 = 20150906;
type Position = BakedPlayer['p'];
type Row = readonly [id: number, shirt: number, name: string, position: Position,
  country: string, januaryAge: number, valuationDate: string, euros: number, other: readonly Position[]];
export const lasPalmasRows15: readonly Row[] = [
  [167228, 1, 'Raúl Lizoain', 'GK', 'Spain', 23, '2015-07-01', 400000, []],
  [228584, 2, 'David Simón', 'RB', 'Spain', 26, '2015-07-01', 1000000, []],
  [14259, 3, 'Antolín Alcaraz', 'CB', 'Paraguay', 32, '2015-07-08', 1000000, []],
  [153236, 4, 'Vicente Gómez', 'CDM', 'Spain', 26, '2015-07-01', 1000000, ['CM']],
  [44012, 5, 'David García', 'CB', 'Spain', 32, '2015-07-01', 400000, ['RB']],
  [15500, 6, 'Ángel López', 'RB', 'Spain', 33, '2015-07-01', 300000, []],
  [45775, 7, 'Nauzet Alemán', 'RW', 'Spain', 29, '2015-07-01', 1000000, ['LW']],
  [122155, 8, 'Willian José', 'ST', 'Brazil', 23, '2015-07-03', 1500000, []],
  [274771, 9, 'Asdrúbal Padrón', 'ST', 'Spain', 23, '2015-07-01', 300000, []],
  [110366, 10, 'Sergio Araujo', 'ST', 'Argentina', 22, '2015-07-01', 3000000, []],
  [25319, 11, 'Momo', 'LW', 'Spain', 32, '2015-07-01', 500000, ['CDM', 'RW']],
  [45639, 12, 'Mubarak Wakaso', 'CM', 'Ghana', 24, '2015-06-18', 5000000, ['LM', 'RM']],
  [58341, 13, 'Javi Varas', 'GK', 'Spain', 32, '2015-07-03', 800000, []],
  [176133, 14, 'Hernán Santana', 'CM', 'Spain', 24, '2015-07-01', 1000000, ['CB', 'CDM']],
  [202984, 15, 'Roque Mesa', 'CM', 'Spain', 25, '2015-07-01', 700000, ['CAM', 'CDM', 'RM']],
  [44735, 16, 'Aythami Artiles', 'CB', 'Spain', 28, '2015-07-01', 1200000, []],
  [203043, 17, 'Pedro Bigas', 'CB', 'Spain', 24, '2015-07-01', 1000000, []],
  [65489, 18, 'Javi Castellano', 'CM', 'Spain', 27, '2015-07-01', 1500000, ['CDM']],
  [30846, 19, 'Emmanuel Culio', 'CM', 'Argentina', 31, '2015-07-01', 800000, ['LM']],
  [153238, 20, 'Jonathan Viera', 'CAM', 'Spain', 25, '2015-07-03', 3500000, ['CF', 'LW', 'RW', 'ST']],
  [7501, 21, 'Juan Carlos Valerón', 'CAM', 'Spain', 39, '2015-07-01', 100000, ['CM']],
  [23218, 22, 'Javier Garrido', 'LB', 'Spain', 29, '2015-02-24', 1500000, ['CB']],
  [64363, 23, 'Dani Castellano', 'LB', 'Spain', 27, '2015-07-01', 400000, ['CB']],
  [223068, 24, 'Tana', 'CAM', 'Spain', 24, '2015-07-01', 200000, ['CF', 'RW']],
  [37917, 25, 'Nabil El Zhar', 'RW', 'Morocco', 28, '2015-07-01', 1500000, ['LW']],
];
const club = 'Las Palmas';
const parents = new Map([[122155, 'Deportivo Maldonado'], [45639, 'Rubin Kazan']]);
const roles = new Map<string, readonly Position[]>();
export const lasPalmasLoans15 = lasPalmasRows15.flatMap(([id, , name, position, nation, age, , , other]) => {
  if (other.length) roles.set(JSON.stringify(['era2015', club, name, position, 2015 - age, 0]), other);
  const parent = parents.get(id);
  return parent ? [{ id, name, position, nation, age, other, club, parent, endDate: '2016-06-30' } as const] : [];
});

export function lasPalmasRoles15(team: string, years: number, player: {
  name: string; position: string; age: number; generated?: boolean; isYouth?: boolean; worldRosterKey?: string;
}) {
  if (player.isYouth || player.generated) return;
  return roles.get(player.worldRosterKey ?? JSON.stringify(['era2015', team, player.name, player.position, 2015 + years - player.age, 0]));
}

// Match the outgoing player's original identity. Keep the earlier edition's
// arrays intact, including when an older and a new save are open together.
export function withLasPalmas15(base: Record<string, BakedPlayer[]>) {
  const without = (team: string, id: number) => {
    const row = lasPalmasRows15.find(r => r[0] === id)!;
    return base[team].filter(p => p.n !== row[2] || p.p !== row[3] || p.a !== row[5]);
  };
  const players = lasPalmasRows15.map(([, , n, p, nation, a, , euros]) => {
    const usd = usdOfEur(euros);
    return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
  });
  return { ...base, [club]: players.sort((a, b) => b.v - a.v),
    Levante: without('Levante', 37917), 'Norwich City': without('Norwich City', 23218) };
}
