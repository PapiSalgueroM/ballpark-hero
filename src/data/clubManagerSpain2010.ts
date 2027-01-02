import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

export const SPAIN_2010 = 20100907;
type Role = BakedPlayer['p'];
// Senior shirts at the end of August. See scripts/qa/clubManagerSpain2010.py.
// Null keeps the existing price, a number is an estimate in £m,
// a pair is [player-scores ID, euros]. Age on 1 January.
type Row = [bdf: number, shirt: number, name: string, role: Role, nation: string, age: number,
  price: null | number | [number, number], starts?: Role[], parent?: string];

const racing: Row[] = [
  [4104, 1, 'Fabio Coltorti', 'GK', 'Switzerland', 29, null],
  [12490, 2, 'Henrique', 'CB', 'Brazil', 23, null, [], 'Barcelona'],
  [456, 3, 'Bolaño', 'LB', 'Spain', 24, null],
  [12492, 4, 'Osmar Barba', 'CB', 'Spain', 21, 3.0],
  [1962, 5, 'Mehdi Lacen', 'CDM', 'Algeria', 25, null, ['CAM', 'CM', 'LW', 'RW']],
  [4022, 6, 'Domingo Cisma', 'LB', 'Spain', 27, null, ['CM', 'LW']],
  [6085, 7, 'Manuel Arana', 'RW', 'Spain', 25, null, ['LM', 'LW', 'RM']],
  [970, 8, 'Gonzalo Colsa', 'CDM', 'Spain', 30, null, ['CAM', 'CM']],
  [4102, 9, 'Iván Bolado', 'ST', 'Equatorial Guinea', 20, 3.0, ['CAM', 'RW']],
  [2219, 10, 'Pedro Munitis', 'CF', 'Spain', 34, null, ['CAM', 'LM', 'LW', 'RM', 'RW', 'ST']],
  [2134, 11, 'Óscar Serrano', 'LM', 'Spain', 28, null],
  [8618, 12, 'Markus Rosenberg', 'ST', 'Sweden', 27, null, ['CAM'], 'Werder Bremen'],
  [244, 13, 'Toño', 'GK', 'Spain', 30, null],
  [2164, 14, 'Pablo Pinillos', 'RB', 'Spain', 35, 1.5],
  [4840, 15, 'Francis Pérez', 'RB', 'Spain', 28, 3.0, ['RM']],
  [8614, 16, 'Kennedy Bakircioglu', 'RM', 'Sweden', 29, 3.0, ['CM', 'RW']],
  [8497, 18, 'Edu Bedia', 'CM', 'Spain', 20, 3.0],
  [1868, 19, 'Marc Torrejón', 'CB', 'Spain', 23, null],
  [8620, 20, 'Alexandros Tziolis', 'CDM', 'Greece', 24, [12883, 2600000], ['CM'], 'Siena'],
  [6238, 21, 'Pape Diop', 'CDM', 'Senegal', 23, null, ['CM']],
  [8615, 22, 'Ariel Nahuelpán', 'ST', 'Argentina', 22, 3.0, ['CAM', 'LW']],
  [6156, 23, 'Adrián González', 'CM', 'Spain', 21, [44073, 900000], ['CAM', 'LM', 'LW']],
  [8616, 24, 'Waldo Ponce', 'CB', 'Chile', 27, 3.9, [], "O'Higgins"],
  [6902, 25, 'Mario Fernández', 'GK', 'Spain', 21, [57693, 300000]],
];
const sporting: Row[] = [
  [1687, 1, 'Juan Pablo Colinas', 'GK', 'Spain', 31, null],
  [6848, 2, 'Alberto Botía', 'CB', 'Spain', 20, null],
  [8510, 3, 'Cote', 'LB', 'Spain', 20, null],
  [5618, 4, 'Jorge García', 'CB', 'Spain', 25, 2.3],
  [72, 5, 'Alberto Rivera', 'CM', 'Spain', 31, null, ['CAM']],
  [398, 6, 'Carmelo', 'CAM', 'Spain', 26, null, ['RM', 'RW']],
  [4796, 7, 'Ayoze García', 'LB', 'Spain', 24, 2.3, ['LW', 'RW']],
  [8624, 8, 'Gastón Sangoy', 'RW', 'Argentina', 25, 1.1, ['CAM', 'ST']],
  [1942, 9, 'Mate Bilic', 'ST', 'Croatia', 29, null],
  [8622, 10, 'Nacho Novo', 'RW', 'Spain', 30, 1.1, ['CAM']],
  [6222, 11, 'Alberto Lora', 'CM', 'Spain', 22, null, ['CAM', 'LM', 'RB']],
  [12494, 12, 'Grégory Arnolin', 'CB', 'Martinique', 29, null],
  [1140, 13, 'Iván Cuéllar', 'GK', 'Spain', 25, null],
  [4902, 14, 'Iván Hernández', 'CB', 'Spain', 29, 3.0],
  [6172, 15, 'Roberto Canella', 'LB', 'Spain', 21, null],
  [458, 16, 'Cristian Portilla', 'CM', 'Spain', 21, 2.3],
  [571, 17, 'Diego Castro', 'LW', 'Spain', 27, null, ['LM', 'RW']],
  [6170, 18, 'Luis Morán', 'ST', 'Spain', 22, null, ['RM', 'RW']],
  [4030, 19, 'Sebastián Eguren', 'CDM', 'Uruguay', 28, null, ['CM']],
  [4122, 20, 'Miguel de las Cuevas', 'RW', 'Spain', 23, null, ['CAM', 'LW', 'RM']],
  [5622, 21, 'Marcos Landeira', 'CM', 'Spain', 22, 2.3],
  [4601, 22, 'Rafel Sastre', 'RB', 'Spain', 34, 1.2],
  [5643, 23, 'David Barral', 'ST', 'Spain', 26, null],
  [2493, 24, 'Sergio Matabuena', 'CDM', 'Spain', 30, 2.6, ['CM']],
  [100267, 25, 'Javi Poves', 'CB', 'Spain', 23, 2.3],
];
export const spain10: Readonly<Record<string, Row[]>> = { 'Racing Santander': racing, 'Sporting Gijón': sporting };
export const spanishChanges10 = ['Racing Santander', 'Sporting Gijón', 'Villarreal', 'Almería',
  'Real Madrid', 'Newcastle', 'Birmingham City'];

export const racingLoans10 = racing.flatMap(([id, , name, position, nation, age, , other, parent]) => parent
  ? [{ name, position, nation, age, other: other ?? [], parent, club: 'Racing Santander',
    endDate: id === 8616 ? '2010-12-31' : '2011-06-30' } as const] : []);
export const ponce10 = racingLoans10.find(l => l.endDate === '2010-12-31')!;
export const juneRacing10 = racingLoans10.filter(l => l.endDate === '2011-06-30');
export function estimatesSpain10(club: string) {
  return spain10[club]?.filter(r => typeof r[6] === 'number').map(r => r[2]);
}

export function withSpain10(base: Record<string, BakedPlayer[]>) {
  const byValue = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  function retained(from: string, n: string) {
    const players = base[from].filter(p => p.n === n);
    if (players.length !== 1) throw new Error('Check 2010 registration for ' + n);
    return players[0];
  }
  const result = { ...base };
  for (const [club, entries] of Object.entries(spain10)) {
    result[club] = entries.map(([, , n, p, nation, a, price]): BakedPlayer & { nation: string } => {
      if (price === null) {
        const from = n === 'Domingo Cisma' ? 'Almería' : n === 'Sebastián Eguren' ? 'Villarreal' : club;
        const old = retained(from, n);
        if (old.a !== a || old.p !== p) throw new Error('Check 2010 player identity for ' + n);
        return { ...old, nation };
      }
      const quoted = Array.isArray(price);
      const usd = quoted ? usdOfEur(price[1]) : price * 1e6 / .75;
      return { n, p, a, nation, v: gbpM(usd, quoted ? 5 : 1), r: ratingOf(usd) };
    }).sort(byValue);
  }
  for (const [from, to, n] of [['Racing Santander', 'Real Madrid', 'Sergio Canales'],
    ['Racing Santander', 'Newcastle', 'Xisco'], ['Sporting Gijón', 'Birmingham City', 'Míchel Madera']]) {
    result[to] = [...base[to], { ...retained(from, n), nation: 'Spain' }].sort(byValue);
  }
  result.Almería = base.Almería.filter(p => p.n !== 'Domingo Cisma');
  result.Villarreal = base.Villarreal.filter(p => p.n !== 'Sebastián Eguren');
  return result;
}

const cover = new Map(Object.entries(spain10).flatMap(([club, rows]) =>
  rows.map(([, , name, pos, , age, , roles]) =>
    [JSON.stringify(['era2010', club, name, pos, 2010 - age, 0]), roles] as const)));
export function spanishRoles10(club: string, years: number, p: {
  generated?: boolean; name: string; position: string; age: number; worldRosterKey?: string;
}) {
  if (p.generated || (!p.worldRosterKey && !spain10[club])) return;
  return cover.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}
