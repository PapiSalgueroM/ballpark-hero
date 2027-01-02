import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const UDINESE_2010 = 20100908;
type Role = BakedPlayer['p'];
// BDFutbol ID and shirt, January age. A number is the peer estimate in
// £m. Pairs hold a player-scores ID and euros, with ID zero for a youth
// estimate. Null keeps the original value. See clubManagerUdinese2010.py.
export type Row = [id: number, shirt: number, name: string, position: Role, nation: string, age: number,
  price: number | [number, number] | null, other?: Role[], parent?: string];
const udinese: Row[] = [
  [96911, 1, 'Samir Handanovič', 'GK', 'Slovenia', 25, null],
  [13749, 2, 'Cristian Zapata', 'CB', 'Colombia', 23, null],
  [97296, 3, 'Mauricio Isla', 'RB', 'Chile', 21, null, ['LB', 'RM']],
  [97510, 4, 'Juan Cuadrado', 'RM', 'Colombia', 21, [91970, 800000], ['ST']],
  [96276, 6, 'Emanuele Belardi', 'GK', 'Italy', 32, 4.5],
  [13710, 7, 'Alexis Sánchez', 'CF', 'Chile', 21, null, ['CAM', 'ST']],
  [97396, 8, 'Dusan Basta', 'RB', 'Serbia', 25, null],
  [318, 9, 'Bernardo Corradi', 'ST', 'Italy', 33, 5.1],
  [96520, 10, 'Antonio Di Natale', 'ST', 'Italy', 32, null],
  [96623, 11, 'Maurizio Domizzi', 'CB', 'Italy', 29, null, ['LB']],
  [97435, 12, 'Jan Koprivec', 'GK', 'Slovenia', 21, [50286, 400000]],
  [96966, 13, 'Andrea Coda', 'CB', 'Italy', 24, null],
  [85060, 15, 'Steve Beleck', 'ST', 'Cameroon', 16, [0, 100000]],
  [97358, 16, 'Germán Denis', 'ST', 'Argentina', 28, null],
  [97617, 17, 'Medhi Benatia', 'CB', 'Morocco', 22, [45124, 1200000], ['RB']],
  [97550, 19, 'Emmanuel Badu', 'CM', 'Ghana', 19, [108484, 1000000], ['CAM']],
  [97405, 20, 'Kwadwo Asamoah', 'LM', 'Ghana', 21, null, ['CAM', 'CDM', 'CM']],
  [97689, 21, 'Matej Vydra', 'ST', 'Czech Republic', 17, [101500, 50000]],
  [12406, 22, 'Fernando Forestieri', 'CF', 'Argentina', 19, null],
  [97602, 23, 'Almen Abdi', 'CM', 'Switzerland', 23, [9966, 1600000], ['CAM']],
  [97005, 25, 'Piermario Morosini', 'CM', 'Italy', 23, 4.9],
  [96553, 26, 'Giovanni Pasquale', 'LM', 'Italy', 27, null],
  [97629, 27, 'Pablo Armero', 'LM', 'Colombia', 23, null, ['CAM', 'CM', 'LB']],
  [96565, 32, 'Damiano Ferronetti', 'CB', 'Italy', 25, [5948, 1500000]],
  [97618, 45, 'Gabriele Angella', 'CB', 'Italy', 20, [86793, 800000]],
  [96167, 66, 'Giampiero Pinzi', 'CM', 'Italy', 28, null, ['CAM', 'RM']],
  [18051, 83, 'Antonio Floro Flores', 'ST', 'Italy', 26, null],
  [97209, 88, 'Gökhan Inler', 'CDM', 'Switzerland', 25, null, ['CAM', 'CM', 'RM']],
];
const chievo: Row[] = [
  [98126, 1, 'Marco Silvestri', 'GK', 'Italy', 18, [85528, 50000], [], 'Modena'],
  [97399, 2, 'Santiago Morero', 'CB', 'Argentina', 27, [53139, 1500000]],
  [96916, 3, 'Marco Andreolli', 'CB', 'Italy', 23, null],
  [96576, 4, 'Andrea Mantovani', 'CB', 'Italy', 25, null, ['LB']],
  [96766, 5, 'Davide Mandelli', 'CB', 'Italy', 32, 1.9],
  [95074, 6, 'Gelson Fernandes', 'CDM', 'Switzerland', 23, null, ['CM', 'RM'], 'Saint-Étienne'],
  [96148, 7, 'Michele Marcolini', 'CM', 'Italy', 34, 1.5, ['CAM', 'LM']],
  [96666, 8, 'Mirco Gasparetto', 'ST', 'Italy', 29, 3.3],
  [97348, 9, 'Simone Bentivoglio', 'CM', 'Italy', 24, null, ['CAM', 'RM']],
  [96346, 10, 'Luciano', 'RM', 'Brazil', 34, null],
  [97472, 11, 'Pablo Granoche', 'ST', 'Uruguay', 26, null],
  [97578, 12, 'Bostjan Cesar', 'CB', 'Slovenia', 27, [24606, 1500000]],
  [97535, 13, 'Bojan Jokic', 'LB', 'Slovenia', 23, null, ['LM']],
  [96237, 14, 'Roberto Guana', 'CM', 'Italy', 28, [5976, 2300000], ['CDM', 'RM'], 'Palermo'],
  [96950, 16, 'Luca Rigoni', 'CM', 'Italy', 25, null, ['CAM', 'CDM', 'RM']],
  [96971, 18, 'Lorenzo Squizzi', 'GK', 'Italy', 35, [22092, 100000]],
  [97083, 20, 'Gennaro Sardo', 'RB', 'Italy', 30, [21770, 700000], ['RM']],
  [97389, 21, 'Nicolas Frey', 'RB', 'France', 25, null, ['CB']],
  [97633, 23, 'Kévin Constant', 'LB', 'Guinea', 22, null, ['CAM', 'LM', 'ST'], 'Châteauroux'],
  [4854, 26, 'Mariano Bogliacino', 'CAM', 'Uruguay', 29, 1.9, ['CM', 'LM'], 'Napoli'],
  [4077, 28, 'Stefano Sorrentino', 'GK', 'Italy', 30, null],
  [96538, 31, 'Sergio Pellissier', 'ST', 'Italy', 30, null],
  [94485, 39, 'Domenico Girardi', 'ST', 'Italy', 24, 2.7],
  [97634, 77, 'Cyril Théréau', 'CF', 'France', 26, [29316, 1200000], ['LW', 'ST']],
  [97579, 80, 'Davide Moscardelli', 'ST', 'Italy', 29, [21942, 1400000], ['RW']],
  [96591, 83, 'Marcos De Paula', 'ST', 'Brazil', 26, [7103, 800000]],
  [94256, 88, 'Ledian Memushaj', 'CM', 'Albania', 23, [139634, 200000]],
  [81915, 89, 'Rincón', 'CB', 'Brazil', 22, [47653, 1000000]],
  [98139, 90, 'Diego Farias', 'LW', 'Brazil', 19, [83877, 225000]],
];
// The two forwards Málaga bought the summer Forestieri's loan ended.
export const malagaForwards10: Row[] = [
  [8611, 11, 'Sebastián Fernández', 'CF', 'Uruguay', 24, [64545, 3600000], ['CAM', 'LW', 'RM', 'RW', 'ST']],
  [9374, 23, 'Salomón Rondón', 'ST', 'Venezuela', 20, [80197, 3500000], ['LW']],
];
export const serieA10: Readonly<Record<string, Row[]>> = { Udinese: udinese, 'Chievo Verona': chievo };
export const italianChanges10 = ['Udinese', 'Chievo Verona', 'Málaga', 'Bari', 'Parma', 'Juventus',
  'Arsenal', 'Tottenham', 'Liverpool', 'Chelsea', 'Real Madrid'];
export const estimatesItaly10 = (club: string) =>
  serieA10[club]?.filter(r => typeof r[6] === 'number' || r[6]?.[0] === 0).map(r => r[2]);

export const chievoLoans10 = chievo.flatMap(([, , name, position, nation, age, , other, parent]) =>
  parent ? [{ club: 'Chievo Verona', name, position, nation, age, other: other ?? [], parent, endDate: '2011-06-30' } as const] : []);

// Ighalo already has a December return from Cesena. For Romero the next
// summer loan is recorded without a return day. Use the season boundary.
export const udineseLoans10 = [
  { club: 'Juventus', name: 'Simone Pepe', position: 'RW', nation: 'Italy', age: 26, other: [] },
  { club: 'Juventus', name: 'Marco Motta', position: 'RB', nation: 'Italy', age: 23, other: [] },
  { club: 'Parma', name: 'Antonio Candreva', position: 'RW', nation: 'Italy', age: 22, other: ['RM', 'LM', 'CAM', 'ST'] },
  { club: 'Bari', name: 'Jaime Romero', position: 'RW', nation: 'Spain', age: 19, other: ['RM', 'ST'] },
] as const;
export const matic10 = {
  club: 'Vitesse', parent: 'Chelsea', name: 'Nemanja Matić', nation: 'Serbia', age: 21, position: 'CDM',
  external: true, other: [], endDate: '2011-06-30',
} as const;
export const italianLoans10 = [...chievoLoans10, ...udineseLoans10.map(loan =>
  ({ ...loan, parent: 'Udinese', endDate: '2011-06-30' } as const))];

export function openingPlayers10(base: Record<string, BakedPlayer[]>, club: string, entries: Row[]) {
  return entries.map(([, , n, p, nation, a, price]): BakedPlayer & { nation: string } => {
    if (price === null) {
      const source = n === 'Fernando Forestieri' ? 'Málaga' : club;
      const rows = base[source].filter(r => r.n === n && r.p === p && r.a === a);
      if (rows.length !== 1) throw new Error('Check 2010 player identity for ' + n);
      return { ...rows[0], nation };
    }
    const usd = typeof price === 'number' ? price * 1e6 / .75 : usdOfEur(price[1]);
    return { n, p, a, nation, v: gbpM(usd, typeof price === 'number' ? 1 : 5), r: ratingOf(usd) };
  });
}

export function withUdinese10(base: Record<string, BakedPlayer[]>) {
  const result = { ...base };
  for (const [club, entries] of Object.entries({ ...serieA10, Málaga: malagaForwards10 })) {
    const group = openingPlayers10(base, club, entries);
    const keep = club === 'Málaga' ? base.Málaga.filter(r => r.n !== 'Fernando Forestieri') : [];
    result[club] = [...keep, ...group].sort((a, b) => b.v - a.v);
  }
  for (const loan of udineseLoans10) {
    result[loan.club] = result[loan.club].map(r => r.n === loan.name ? { ...r, nation: loan.nation } : r);
  }
  // Permanent moves that affect the September market. Both Fluminense
  // signings are outside this edition's five playable leagues.
  result.Chelsea = base.Chelsea.filter(r => r.n !== 'Deco' && r.n !== 'Juliano Belletti' && r.n !== matic10.name);
  for (const [from, to, name] of [
    ['Chelsea', 'Real Madrid', 'Ricardo Carvalho'], ['Liverpool', 'Chelsea', 'Yossi Benayoun'],
    ['Arsenal', 'Tottenham', 'William Gallas'],
  ]) {
    const matches = result[from].filter(r => r.n === name);
    if (matches.length !== 1 || result[to].some(r => r.n === name)) throw new Error('Check 2010 transfer for ' + name);
    result[from] = result[from].filter(r => r.n !== name);
    result[to] = [...result[to], ...matches].sort((a, b) => b.v - a.v);
  }
  const usd = usdOfEur(14000000);
  const ramires = { n: 'Ramires', p: 'CM' as const, nation: 'Brazil', a: 22, v: gbpM(usd, 5), r: ratingOf(usd) };
  result.Chelsea = [...result.Chelsea, ramires].sort((a, b) => b.v - a.v);
  return result;
}

const cover = new Map<string, readonly Role[]>();
for (const [club, rows] of Object.entries({ ...serieA10, Málaga: malagaForwards10 })) {
  for (const [, , name, position, , age, , roles] of rows) {
    if (roles) cover.set(JSON.stringify(['era2010', club, name, position, 2010 - age, 0]), roles);
  }
}
for (const loan of udineseLoans10) {
  cover.set(JSON.stringify(['era2010', loan.club, loan.name, loan.position, 2010 - loan.age, 0]), loan.other);
}
export function italianRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated) return;
  return cover.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
