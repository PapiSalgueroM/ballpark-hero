import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September registrations, with ages on 1 January. See clubManagerSerieA2010.py.
// source is the player-scores ID for a value recorded before September.
export const CESENA_2010 = 20100904;
export const cesena10 = [
  { bdf: 95908, shirt: 1, name: 'Francesco Antonioli', nation: 'Italy', age: 40, position: 'GK', estimatedGbpM: 1.2 },
  { bdf: 97255, shirt: 3, name: 'Maximiliano Pellegrino', nation: 'Argentina', age: 29, position: 'CB', estimatedGbpM: 2.3, parent: 'Atalanta', endDate: '2011-06-30' },
  { bdf: 95978, shirt: 4, name: 'Stephen Appiah', nation: 'Ghana', age: 29, position: 'RM', other: ['CM', 'LM'], estimatedGbpM: 2.3 },
  { bdf: 97596, shirt: 5, name: 'Yuto Nagatomo', nation: 'Japan', age: 23, position: 'LB', other: ['RB'], source: 79522, priceEur: 2600000, parent: 'FC Tokyo', endDate: '2011-01-27' },
  { bdf: 96931, shirt: 6, name: 'Maurizio Lauro', nation: 'Italy', age: 28, position: 'LB', other: ['CB'], estimatedGbpM: 1.5 },
  { bdf: 97597, shirt: 7, name: 'Ezequiel Schelotto', nation: 'Italy', age: 20, position: 'RM', other: ['RB'], source: 119164, priceEur: 3000000, parent: 'Atalanta', endDate: '2011-01-24' },
  { bdf: 97105, shirt: 8, name: 'Fabio Caserta', nation: 'Italy', age: 31, position: 'RM', other: ['CM', 'LM'], estimatedGbpM: 2.3, parent: 'Atalanta', endDate: '2011-06-30' },
  { bdf: 90877, shirt: 9, name: 'Gabriele Paonessa', nation: 'Italy', age: 22, position: 'CAM', estimatedGbpM: 2.3, parent: 'Parma', endDate: '2011-06-30' },
  { bdf: 95311, shirt: 10, name: 'Luis Jiménez', nation: 'Chile', age: 25, position: 'CAM', other: ['ST', 'LM'], retained: true, parent: 'Ternana', endDate: '2011-06-30' },
  { bdf: 96386, shirt: 11, name: 'Igor Budan', nation: 'Croatia', age: 29, position: 'ST', source: 19437, priceEur: 2300000, parent: 'Palermo', endDate: '2011-06-30' },
  { bdf: 97488, shirt: 13, name: 'Ivan Fatić', nation: 'Montenegro', age: 21, position: 'CB', estimatedGbpM: 2.3, parent: 'Genoa', endDate: '2011-06-30' },
  { bdf: 96080, shirt: 14, name: 'Giuseppe Colucci', nation: 'Italy', age: 29, position: 'CM', other: ['CDM', 'LM'], source: 6717, priceEur: 700000 },
  { bdf: 97641, shirt: 15, name: 'Yohan Benalouane', nation: 'Tunisia', age: 22, position: 'CB', source: 50477, priceEur: 2200000 },
  { bdf: 400301, shirt: 16, name: 'Odion Ighalo', nation: 'Nigeria', age: 20, position: 'ST', source: 62121, priceEur: 500000, parent: 'Udinese', endDate: '2010-12-01' },
  { bdf: 97259, shirt: 17, name: 'Dominique Malonga', nation: 'Congo', age: 20, position: 'ST', estimatedGbpM: 3.1 },
  { bdf: 97598, shirt: 18, name: 'Marco Parolo', nation: 'Italy', age: 24, position: 'CM', other: ['LM', 'RM'], source: 84545, priceEur: 1200000 },
  { bdf: 97700, shirt: 19, name: 'Nicolás Gorobsov', nation: 'Argentina', age: 20, position: 'CM', other: ['CDM'], source: 75611, priceEur: 350000, parent: 'Torino', endDate: '2011-06-30' },
  { bdf: 97599, shirt: 23, name: 'Emanuele Giaccherini', nation: 'Italy', age: 24, position: 'LM', other: ['ST'], source: 84835, priceEur: 1500000 },
  { bdf: 92787, shirt: 25, name: 'Steve von Bergen', nation: 'Switzerland', age: 26, position: 'CB', source: 4793, priceEur: 2200000 },
  { bdf: 85079, shirt: 27, name: 'Martin Petráš', nation: 'Slovakia', age: 30, position: 'RB', estimatedGbpM: 1.9 },
  { bdf: 90779, shirt: 28, name: 'Diego Cavalieri', nation: 'Brazil', age: 27, position: 'GK', source: 53231, priceEur: 1000000 },
  { bdf: 300125, shirt: 30, name: 'Alejandro Rodríguez', nation: 'Spain', age: 18, position: 'CM', estimatedGbpM: 2.5 },
  { bdf: 97896, shirt: 34, name: 'Panagiotis Tachtsidis', nation: 'Greece', age: 18, position: 'CDM', source: 62415, priceEur: 1000000, parent: 'Genoa', endDate: '2010-12-31' },
  { bdf: 95959, shirt: 44, name: 'Luigi Piangerelli', nation: 'Italy', age: 36, position: 'CM', estimatedGbpM: 1.5 },
  { bdf: 95886, shirt: 70, name: 'Erjon Bogdani', nation: 'Albania', age: 32, position: 'ST', source: 6075, priceEur: 1000000 },
  { bdf: 96396, shirt: 77, name: 'Luca Ceccarelli', nation: 'Italy', age: 26, position: 'RB', source: 41994, priceEur: 400000 },
  { bdf: 85082, shirt: 91, name: 'Alex Teodorani', nation: 'Italy', age: 18, position: 'GK', estimatedGbpM: 1.2 },
] as const;

export const estimatesCesena10 = new Set<string>(
  cesena10.filter(p => 'estimatedGbpM' in p).map(p => p.name),
);

export function withCesena10(base: Record<string, BakedPlayer[]>) {
  const squad = cesena10.map((row): BakedPlayer & { nation: string } => {
    const { name: n, age: a, position: p, nation } = row;
    if ('retained' in row) {
      const previous = base.Cesena.filter(player => player.n === n && player.a === a);
      if (previous.length !== 1) throw new Error('Check Cesena registration for ' + n);
      return { ...previous[0], n, a, p, nation };
    }
    const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
    return { n, a, p, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
  });
  return { ...base, Cesena: squad.sort((a, b) => b.v - a.v) };
}

const cover = new Map(cesena10.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2010', 'Cesena', row.name, row.position, 2010 - row.age, 0]), row.other] as const]
  : []));

export function cesenaRoles10(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'Cesena')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2010', club, player.name, player.position, 2010 + years - player.age, 0]));
}

// Dated returns precede June contracts. Nagatomo is the final early
// return, so buying him never changes the index of a previous departure.
export const cesenaLoans10 = cesena10.flatMap(p => 'parent' in p ? [{
  name: p.name, position: p.position, nation: p.nation, age: p.age, club: 'Cesena',
  parent: p.parent, endDate: p.endDate, other: 'other' in p ? p.other : [],
} as const] : []).sort((a, b) => a.endDate.localeCompare(b.endDate));
const early = cesenaLoans10.filter(p => p.endDate < '2011-06-30');
export const nagatomo10 = early.find(p => p.name === 'Yuto Nagatomo')!;
export const summerCesena10 = cesenaLoans10.filter(p => p.endDate === '2011-06-30');
export const nagatomoFee10 = gbpM(usdOfEur(1600000), 1);
export const returnsCesena10 = (bought = false) => bought ? early.filter(p => p !== nagatomo10) : early;
