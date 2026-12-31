import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September registration. The last two players have separate dates below.
// The edition key is a revision, not the day the window closed.
export const DARMSTADT_2015 = 20150905;
type Position = BakedPlayer['p'];
type Row = readonly [id: number, shirt: number, name: string, position: Position,
  country: string, januaryAge: number, valuationDate: string, euros: number, other: readonly Position[]];
export const darmstadtRows15: readonly Row[] = [
  [1743, 1, 'Patrick Platins', 'GK', 'Germany', 31, '2015-07-01', 250000, []],
  [16628, 3, 'Michael Stegmayer', 'LB', 'Germany', 29, '2015-07-01', 400000, []],
  [11765, 4, 'Aytac Sulu', 'CB', 'Germany', 29, '2015-07-01', 1000000, []],
  [31123, 5, 'Benjamin Gorka', 'CB', 'Germany', 30, '2015-07-01', 400000, []],
  [39372, 6, 'Mario Vrancic', 'CAM', 'Bosnia-Herzegovina', 25, '2015-07-01', 1750000, ['CM']],
  [18277, 7, 'Marco Sailer', 'CF', 'Germany', 29, '2015-07-01', 500000, []],
  [77108, 8, 'Jérôme Gondorf', 'CM', 'Germany', 26, '2015-07-01', 1000000, ['CDM']],
  [19736, 9, 'Dominik Stroh-Engel', 'ST', 'Germany', 29, '2015-07-01', 800000, []],
  [31173, 10, 'Jan Rosenthal', 'CF', 'Germany', 28, '2015-07-01', 800000, ['CAM']],
  [42072, 11, 'Tobias Kempe', 'LM', 'Germany', 25, '2015-07-01', 1000000, ['CAM', 'CM', 'RM']],
  [2926, 13, 'György Garics', 'RB', 'Austria', 30, '2015-06-29', 600000, []],
  [39743, 14, 'Sandro Wagner', 'ST', 'Germany', 27, '2015-07-01', 500000, []],
  [35383, 15, 'Júnior Díaz', 'LB', 'Costa Rica', 31, '2015-03-29', 1000000, ['CB']],
  [4691, 18, 'Peter Niemeyer', 'CDM', 'Germany', 31, '2015-07-01', 500000, []],
  [32207, 20, 'Marcel Heller', 'RM', 'Germany', 28, '2015-07-01', 1000000, ['CAM', 'LM', 'RW']],
  [40456, 21, 'Sandro Sirigu', 'RM', 'Germany', 26, '2015-07-01', 500000, ['CDM']],
  [33078, 23, 'Florian Jungwirth', 'RB', 'Germany', 25, '2015-07-01', 850000, ['CB', 'CDM']],
  [21039, 27, 'Milan Ivana', 'RM', 'Slovakia', 31, '2015-07-01', 400000, []],
  [82361, 31, 'Christian Mathenia', 'GK', 'Germany', 22, '2015-07-01', 1200000, []],
  [54846, 32, 'Fabian Holland', 'LB', 'Germany', 24, '2015-07-01', 900000, ['CDM']],
  [88680, 33, 'Luca Caldirola', 'CB', 'Italy', 23, '2015-07-01', 1500000, ['LB']],
  [45668, 34, 'Konstantin Rausch', 'LM', 'Russia', 24, '2015-07-01', 1000000, ['LB', 'LW']],
  [32273, 40, 'Lukasz Zaluska', 'GK', 'Poland', 32, '2014-10-07', 350000, []],
];

export const caldirola15 = {
  name: 'Luca Caldirola', club: 'Darmstadt', parent: 'Werder Bremen', nation: 'Italy',
  position: 'CB', age: 23, other: ['LB'], endDate: '2016-06-30',
} as const;
export const rajkovic15 = {
  name: 'Slobodan Rajković', club: 'Darmstadt', firstSquad: '2015-09-29', shirt: 35,
} as const;
export const platte15 = {
  name: 'Felix Platte', club: 'Darmstadt', parent: 'Schalke 04', origin: 'Schalke 04', nation: 'Germany',
  position: 'ST', age: 18, other: [], firstSquad: '2016-02-01', endDate: '2017-06-30', shirt: 19, parentShirt: 36,
} as const;
const extra: Row = [35934, rajkovic15.shirt, rajkovic15.name, 'CB', 'Serbia', 25, '2015-07-01', 1000000, []];
const parent: Row = [195782, platte15.parentShirt, platte15.name, 'ST', 'Germany', 18, '2015-07-01', 300000, []];

function bake([, , n, p, nation, a, , euros]: Row): BakedPlayer & { nation: string } {
  const usd = usdOfEur(euros);
  return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
}

export function withDarmstadt15(base: Record<string, BakedPlayer[]>) {
  // Keep the projected row for the later registration. Availability in the
  // squad, market and opposition is determined by the save's calendar.
  return { ...base,
    Darmstadt: [...darmstadtRows15, extra].map(bake).sort((a, b) => b.v - a.v),
    [platte15.parent]: [...base[platte15.parent], bake(parent)].sort((a, b) => b.v - a.v),
  };
}

const roles = new Map<string, readonly Position[]>();
for (const [, , name, position, , age, , , other] of darmstadtRows15) {
  if (other.length) roles.set(JSON.stringify(['era2015', 'Darmstadt', name, position, 2015 - age, 0]), other);
}
export function darmstadtRoles15(club: string, years: number, p: {
  name: string; position: string; age: number; generated?: boolean; isYouth?: boolean; worldRosterKey?: string;
}) {
  if (p.generated || p.isYouth) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2015', club, p.name, p.position, 2015 + years - p.age, 0]));
}
