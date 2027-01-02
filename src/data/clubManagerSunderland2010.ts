import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const SUNDERLAND_2010 = 20100906;
type Role = BakedPlayer['p'];
// 11v11 ID, shirt (0 when unlisted), name, primary role, nation, Jan age,
// [player-scores ID, euros] or null to keep the existing price. ID 0 is
// an estimate from the pre-window English 17-19 age group in this position.
type Row = [number, number, string, Role, string, number, [number, number] | null, Role[]?, string?];
export const sunderland10: Row[] = [
  [16797, 1, 'Craig Gordon', 'GK', 'Scotland', 27, null],
  [21341, 2, 'Phil Bardsley', 'RB', 'Scotland', 24, null, ['LB']],
  [20012, 3, 'Kieran Richardson', 'LB', 'England', 25, null, ['CM', 'LM', 'RM', 'CAM']],
  [20212, 4, 'Michael Turner', 'CB', 'England', 26, null],
  [19743, 5, 'John Mensah', 'CB', 'Ghana', 27, null, [], 'Lyon'],
  [49650, 6, 'Lee Cattermole', 'CDM', 'England', 21, null, ['CM', 'LM']],
  [2723, 7, 'Boudewijn Zenden', 'LW', 'Netherlands', 33, null, ['CM', 'LM', 'RM']],
  [1785, 8, 'Steed Malbranque', 'LM', 'France', 29, null, ['CAM', 'LW', 'CM', 'RM', 'ST']],
  [49711, 9, 'Fraizer Campbell', 'ST', 'England', 22, null, ['LW']],
  [229072, 10, 'Jordan Henderson', 'CDM', 'England', 19, null, ['CM', 'RM', 'CAM', 'RW']],
  [16526, 11, 'Darren Bent', 'ST', 'England', 25, null],
  [229766, 12, 'Marcos Angeleri', 'CB', 'Argentina', 26, [27448, 3500000]],
  [16600, 14, 'Paulo da Silva', 'CB', 'Paraguay', 29, null],
  [42417, 15, 'Nedum Onuoha', 'CB', 'England', 23, [28810, 4500000], ['RB'], 'Manchester City'],
  [213322, 16, 'Cristian Riveros', 'CDM', 'Paraguay', 27, [37713, 3000000], ['CM']],
  [228565, 17, 'Danny Welbeck', 'ST', 'England', 19, [67063, 2500000], ['LM'], 'Manchester United'],
  [228743, 18, 'David Meyler', 'CM', 'Ireland', 20, [68183, 1000000]],
  [3807, 19, 'Titus Bramble', 'CB', 'England', 28, [3130, 4000000]],
  [11338, 20, 'Andy Reid', 'LM', 'Ireland', 27, null],
  [236206, 22, 'Simon Mignolet', 'GK', 'Belgium', 21, [50219, 2500000]],
  [42874, 24, 'Trevor Carson', 'GK', 'Northern Ireland', 21, [41131, 250000]],
  [229460, 25, 'Jack Colback', 'CDM', 'England', 20, null, ['CM', 'LB', 'RM']],
  [230218, 26, 'Jordan Cook', 'ST', 'England', 19, [0, 50000]],
  [225252, 27, 'Ahmed Elmohamady', 'RB', 'Egypt', 22, [66333, 2000000], ['RW', 'RM', 'LM'], 'ENPPI'],
  [20377, 29, 'Anton Ferdinand', 'CB', 'England', 24, null, ['RB', 'LB']],
  [131137, 33, 'Asamoah Gyan', 'ST', 'Ghana', 24, null],
  [236848, 34, 'Blair Adams', 'LB', 'England', 18, [0, 62500]],
  [230565, 37, 'Adam Reed', 'CM', 'Philippines', 18, [0, 162500]],
  [6264, 0, 'George McCartney', 'LB', 'Northern Ireland', 28, null],
];

export const estimatesSun10 = new Set(sunderland10.filter(t => t[6]?.[0] === 0).map(t => t[2]));
export const nosworthy10 = { name: 'Nyron Nosworthy', position: 'CB', age: 29, nation: 'Jamaica',
  club: 'Sheffield United', parent: 'Sunderland', other: [], external: true,
  source: 'Sunderland', endDate: '2011-04-16' } as const;
export const wearsideLoans10 = sunderland10.flatMap(([, , name, position, nation, age, , other, parent]) =>
  parent ? [{ name, position, nation, age, other: other ?? [], parent, club: 'Sunderland', endDate: '2011-05-31' } as const] : []);

function quoted(n: string, p: Role, a: number, nation: string, euros: number): BakedPlayer & { nation: string } {
  const usd = usdOfEur(euros);
  return { n, p, a, nation, v: gbpM(usd, 5), r: ratingOf(usd) };
}

// These two clubs use generated squads in the Championship. Record the
// permanent deals in the same ownership book as the opening loans.
export const championshipMoves10 = [
  { to: 'Ipswich Town', row: quoted('Márton Fülöp', 'GK', 26, 'Hungary', 3000000) },
  { to: 'Leicester City', row: quoted('Martyn Waghorn', 'ST', 19, 'England', 900000) },
];

export function withSunderland10(base: Record<string, BakedPlayer[]>) {
  const squad = sunderland10.map(([, , n, p, nation, a, price]) => {
    if (price) return quoted(n, p, a, nation, price[1]);
    const old = base.Sunderland.find(r => r.n === n && r.p === p && r.a === a);
    if (!old) throw new Error('Check Sunderland registration for ' + n);
    return { ...old, nation };
  });
  const byValue = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  return {
    ...base, Sunderland: squad.sort(byValue),
    'Wigan Athletic': [...base['Wigan Athletic'].filter(p => p.n !== 'Titus Bramble'),
      quoted('Antolín Alcaraz', 'CB', 27, 'Paraguay', 3500000)].sort(byValue),
    'Manchester City': base['Manchester City'].filter(p => p.n !== 'Nedum Onuoha'),
    'Stoke City': [...base['Stoke City'], quoted('Kenwyne Jones', 'ST', 25, 'Trinidad and Tobago', 10000000)].sort(byValue),
  };
}

const cover = new Map(sunderland10.map(([, , name, pos, , age, , other]) =>
  [JSON.stringify(['era2010', 'Sunderland', name, pos, 2010 - age, 0]), other]));
export function sunderlandRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated || (!p.worldRosterKey && club !== 'Sunderland')) return;
  return cover.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
