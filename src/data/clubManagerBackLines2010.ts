import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Standard September 2010 starts. See scripts/qa/clubManagerBackLines2010.py.
// A quoted price is [player-scores ID, month and day, thousands of euros].
// A single number is a peer estimate in £m. Ages on 1 January 2010.
// For keepers and centre-backs count starts at that position only.
type Price = readonly [number, string, number] | number;
type Row = readonly [espnId: number, name: string, position: 'GK' | 'CB' | 'CDM' | 'RW',
  nation: string, age: number, price: Price, starts: number, other?: readonly ('LB' | 'RB' | 'CDM')[]];

export const DEFENCES_2010 = 20100902;
export const backLines10: Readonly<Record<string, readonly Row[]>> = {
  'Cesena': [
    [102361, 'Francesco Antonioli', 'GK', 'Italy', 40, 1.2, 37],
    [105777, 'Steve von Bergen', 'CB', 'Switzerland', 26, [4793, '08-29', 2200], 33],
    [34292, 'Maximiliano Pellegrino', 'CB', 'Argentina', 29, 2.3, 23],
    [97498, 'Yohan Benalouane', 'CB', 'Tunisia', 22, [50477, '05-18', 2200], 10],
  ],
  'Blackpool': [
    [6516, 'Matt Gilks', 'GK', 'Scotland', 27, 1, 18],
    [30643, 'Richard Kingson', 'GK', 'Ghana', 31, 0.9, 19],
    [5688, 'Ian Evatt', 'CB', 'England', 28, 0.9, 36],
    [98359, 'Craig Cathcart', 'CB', 'Northern Ireland', 20, 0.8, 28],
    [26361, 'Alex Baptiste', 'CB', 'England', 23, [16660, '07-19', 500], 8, ['RB']],
  ],
  'Levante': [
    [21006, 'Gustavo Munúa', 'GK', 'Uruguay', 31, [9091, '08-20', 2500], 20],
    [12357, 'Sergio Ballesteros', 'CB', 'Spain', 34, [7828, '08-20', 500], 35],
    [28587, 'Nano', 'CB', 'Spain', 29, 2, 28],
    [113675, 'Héctor Rodas', 'CB', 'Spain', 21, [72286, '08-20', 1000], 5],
    [129940, 'Xavi Torres', 'CDM', 'Spain', 23, [65301, '08-20', 900], 34],
    [14941, 'Valdo', 'RW', 'Cape Verde', 28, [7528, '08-20', 1200], 25],
  ],
  'Arles-Avignon': [
    [13809, 'Francisco Pavón', 'CB', 'Spain', 29, 1, 26],
    [36908, 'Álvaro Mejía', 'CB', 'Spain', 27, [16634, '08-01', 1200], 11, ['RB']],
    [99808, 'Bakary Soro', 'CB', 'Ivory Coast', 24, [39194, '08-01', 900], 12, ['RB', 'CDM']],
  ],
  'Almería': [
    [38580, 'Carlos García', 'CB', 'Spain', 25, [15762, '08-20', 2500], 33],
    [88374, 'Marcelo Silva', 'CB', 'Uruguay', 20, [76743, '08-20', 1000], 20, ['RB']],
    [41775, 'Santiago Acasiete', 'CB', 'Peru', 32, 3.9, 17],
  ],
  'Osasuna': [
    [12145, 'Sergio Fernández', 'CB', 'Spain', 32, 3.5, 22],
    [25062, 'Lolo', 'CB', 'Spain', 25, [58789, '08-27', 1500], 20, ['CDM']],
  ],
  'Zaragoza': [
    [11716, 'Leo Franco', 'GK', 'Argentina', 32, [7669, '08-20', 3000], 21],
    [14479, 'Toni Doblas', 'GK', 'Spain', 29, [7642, '08-20', 500], 17],
    [86435, 'Jiří Jarošík', 'CB', 'Czech Republic', 32, 3.9, 35, ['RB']],
  ],
  'Lazio': [
    [38023, 'Giuseppe Biava', 'CB', 'Italy', 32, [20913, '07-19', 1200], 35],
  ],
  'Brescia': [
    [44379, 'Davide Zoboli', 'CB', 'Italy', 28, 1.5, 18],
    [12031, 'Jonathan Zebina', 'CB', 'France', 31, [5942, '08-02', 1300], 25, ['RB']],
  ],
  'Bari': [
    [121402, 'Nicola Belmonte', 'CB', 'Italy', 22, [43082, '06-30', 600], 16, ['RB', 'LB']],
  ],
  'St. Pauli': [
    [89487, 'Markus Thorandt', 'CB', 'Germany', 28, 2, 22, ['RB']],
  ],
  'Málaga': [
    [140288, 'Rubén Martínez', 'GK', 'Spain', 25, [8184, '08-31', 1300], 7],
    [12554, 'Francesc Arnau', 'GK', 'Spain', 34, 2.5, 7],
  ],
  'Lorient': [
    [84904, 'Grégory Bourillon', 'CB', 'France', 25, [12386, '01-09', 1000], 32],
  ],
  'Valenciennes': [
    [120116, 'Benjamin Angoua', 'CB', 'Ivory Coast', 23, [55046, '07-16', 1800], 25, ['RB', 'LB']],
  ],
  'Nancy': [
    [88986, 'Jordan Lotiès', 'CB', 'France', 25, [49804, '05-18', 1600], 16, ['RB', 'LB']],
  ],
  'Caen': [
    [138550, 'Thomas Heurtaux', 'CB', 'France', 21, [109598, '05-18', 1200], 29],
    [101363, 'Jérémy Sorbon', 'CB', 'France', 26, 2, 12, ['RB', 'LB']],
  ],
  'Nice': [
    [85486, 'Renato Civelli', 'CB', 'Argentina', 26, 3, 31],
  ],
};

// Departure without a destination here means the player is in the table
// above at his new club or has left the five simulated top flights.
const departures = [
  ['Málaga', 'Gustavo Munúa'], ['Málaga', 'Xavi Torres'], ['Málaga', 'Valdo'],
  ['Sevilla', 'Lolo'], ['Zaragoza', 'Roberto'], ['Zaragoza', 'Juan Pablo Carrizo'],
  ['Blackpool', 'Hamer Bouazza', 'Arles-Avignon', 'Algeria'],
  ['Liverpool', 'Diego Cavalieri', 'Cesena', 'Brazil'],
  ['Levante', 'Pau Cendrós', 'Mallorca', 'Spain'],
] as const;

function loan10(club: string, parent: string, id: number, endDate: string) {
  const row = backLines10[club].find(r => r[0] === id);
  if (!row) throw new Error('Missing player in the September 2010 loan list');
  const [, name, position, nation, age] = row;
  return { id, parent, club, name, position, nation, age, endDate, other: [] as const };
}

export const loans10 = [
  loan10('Cesena', 'Atalanta', 34292, '2011-06-30'),
  loan10('Levante', 'Málaga', 129940, '2012-06-30'),
];

const roles10 = new Map<string, NonNullable<Row[7]>>();
for (const [club, rows] of Object.entries(backLines10)) {
  for (const [, name, position, , age, , , roles] of rows) {
    if (roles) roles10.set(JSON.stringify(['era2010', club, name, position, 2010 - age, 0]), roles);
  }
}

export function additionalRoles10(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated) return;
  const key = player.worldRosterKey ?? JSON.stringify(['era2010', club, player.name, player.position, 2010 + years - player.age, 0]);
  return roles10.get(key);
}

export function estimatedPlayers10(club: string) {
  if (!Object.prototype.hasOwnProperty.call(backLines10, club)) return '';
  const names = backLines10[club].filter(row => typeof row[5] === 'number').map(row => row[1]);
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

export function backLineClub10(club: string) {
  return Object.prototype.hasOwnProperty.call(backLines10, club)
    || departures.some(([from, , to]) => club === from || club === to);
}

export function withBackLines10(base: Record<string, BakedPlayer[]>) {
  const out = { ...base };
  const order = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  for (const [from, name, to, nation] of departures) {
    const player = out[from].find(p => p.n === name);
    if (!player) throw new Error('Missing 2010 departure for ' + name);
    out[from] = out[from].filter(p => p !== player);
    if (to) out[to] = [...out[to], { ...player, nation }].sort(order);
  }
  for (const [club, rows] of Object.entries(backLines10)) {
    const extra = rows.map(([, n, p, nation, a, price]) => {
      const usd = typeof price === 'number' ? price * 1e6 / .75 : usdOfEur(price[2] * 1000);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...out[club], ...extra].sort(order);
  }
  return out;
}
