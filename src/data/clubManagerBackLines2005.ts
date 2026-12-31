import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Standard September 2005 starts only. See scripts/qa/clubManagerBackLines2005.py.
// String = carry the original row and value from this club. Number = peer
// estimate in £m. Tuple = player-scores ID, date in 2005, thousands of euros.
// Ages as of 1 January 2005. Count only starts on complete, consistent sheets.
// The old feeds often label defenders generically. Check roles separately.
type Price = string | number | readonly [number, string, number];
type Row = readonly [espnId: number, name: string, position: 'GK' | 'CB' | 'LB',
  nation: string, age: number, price: Price, starts: number];

export const DEFENCES_2005 = 20050902;
export const backLines05: Readonly<Record<string, readonly Row[]>> = {
  'Cádiz': [
    [68379, 'Armando Ribeiro', 'GK', 'Spain', 33, 1.5, 23],
    [68376, 'Ramón de Quintana', 'CB', 'Spain', 32, 1.7, 25],
    [68383, 'Abraham Paz', 'CB', 'Spain', 25, 2.1, 18],
  ],
  'Ascoli': [
    [11804, 'Ferdinando Coppola', 'GK', 'Italy', 26, [5986, '01-16', 100], 31],
    [104404, 'Maurizio Domizzi', 'CB', 'Italy', 24, [6750, '01-16', 900], 30],
    [29204, 'Massimo Paci', 'CB', 'Italy', 26, [28026, '07-20', 300], 23],
  ],
  'Treviso': [
    [24239, 'Adriano Zancopè', 'GK', 'Italy', 33, 1, 24],
    [68054, 'Marcello Cottafava', 'CB', 'Italy', 27, 1.2, 28],
    [11954, 'William Viali', 'CB', 'Italy', 30, 1.2, 21],
  ],
  'Nancy': [
    [35781, 'Gennaro Bracigliano', 'GK', 'France', 24, 1.4, 34],
    [31672, 'Pape Diakhaté', 'CB', 'Senegal', 20, 1.5, 29],
    [19495, 'Sébastien Puygrenier', 'CB', 'France', 22, 1.5, 25],
  ],
  'Troyes': [
    [10561, 'Ronan Le Crom', 'GK', 'France', 30, 1.5, 35],
    [31177, 'Florian Boucansaud', 'CB', 'France', 23, 1.5, 29],
    [10621, 'Blaise Kouassi', 'CB', 'Ivory Coast', 29, 1.5, 23],
  ],
  'Alavés': [
    [68548, 'Josu Sarriegi', 'CB', 'Spain', 25, 1.1, 30],
    [12432, 'Gaspar Gálvez', 'CB', 'Spain', 25, 1.1, 19],
    [12427, 'Mauricio Pellegrino', 'CB', 'Argentina', 33, 'Liverpool', 11],
  ],
  'Celta Vigo': [
    [12154, 'José Manuel Pinto', 'GK', 'Spain', 29, 1.5, 34],
    [24261, 'Esteban', 'GK', 'Spain', 29, 'Sevilla', 1],
    [36787, 'Matías Lequi', 'CB', 'Argentina', 23, 'Celta Vigo', 26],
  ],
  'Zaragoza': [
    [11818, 'César Sánchez', 'GK', 'Spain', 33, 'Real Madrid', 34],
    [33351, 'Raúl Valbuena', 'GK', 'Spain', 29, 1.5, 3],
  ],
  'Chievo Verona': [
    [11929, 'Alberto Fontana', 'GK', 'Italy', 37, 0.5, 27],
    [11907, "Lorenzo D'Anna", 'CB', 'Italy', 32, 0.8, 26],
  ],
  'Empoli': [
    [24222, 'Gianluca Berti', 'GK', 'Italy', 37, 0.5, 18],
    [24219, 'Francesco Pratali', 'CB', 'Italy', 25, 1.5, 24],
  ],
  'Parma': [
    [46983, 'Luca Bucci', 'GK', 'Italy', 35, 1.9, 20],
    [12344, 'Fernando Couto', 'CB', 'Portugal', 35, 1.8, 14],
  ],
  'Le Mans': [
    [31180, 'Yohann Pelé', 'GK', 'France', 22, 0.7, 32],
    [33169, 'Marko Baša', 'CB', 'Montenegro', 22, 0.8, 29],
  ],
  'Getafe': [
    [28514, 'Luis García Conde', 'GK', 'Spain', 25, 0.8, 23],
    [13891, 'Juan Calatayud', 'GK', 'Spain', 25, 'Málaga', 12],
    [12102, 'David Belenguer', 'CB', 'Spain', 32, 0.9, 25],
    [24419, 'Rubén Pulido', 'CB', 'Spain', 25, 1.1, 19],
  ],
  'Málaga': [
    [12116, 'Fernando Sanz', 'CB', 'Spain', 30, 1.5, 18],
    [19925, 'César Navas', 'CB', 'Spain', 24, 2.1, 16],
  ],
  'Racing Santander': [
    [24115, 'José Moratón', 'CB', 'Spain', 25, 2.1, 20],
    [68567, 'Samuel San José', 'CB', 'Spain', 20, 2, 4],
  ],
  'Lazio': [
    [28006, 'Guglielmo Stendardo', 'CB', 'Italy', 23, [22093, '07-20', 1200], 12],
    [10294, 'Sebastiano Siviglia', 'CB', 'Italy', 31, 3, 27],
    [24227, 'Cribari', 'CB', 'Brazil', 24, 'Lazio', 26],
  ],
  'Lecce': [
    [11985, 'Lorenzo Stovini', 'CB', 'Italy', 28, 1.5, 27],
    [28020, 'Giuseppe Abruzzese', 'CB', 'Italy', 23, 1.5, 5],
  ],
  'Reggina': [
    [28362, 'Gaetano De Rosa', 'CB', 'Italy', 31, 0.8, 31],
    [24369, 'Ivan Franceschini', 'CB', 'Italy', 27, 0.8, 24],
    [26129, 'Maurizio Lanzaro', 'CB', 'Italy', 22, [6852, '07-21', 500], 16],
  ],
  'Sampdoria': [
    [11797, 'Marcello Castellini', 'CB', 'Italy', 31, 2.3, 29],
    [11780, 'Luigi Sala', 'CB', 'Italy', 30, 2.3, 17],
  ],
  'Köln': [
    [30114, 'Björn Schlicke', 'CB', 'Germany', 23, 1.5, 14],
    [43510, 'Marvin Matip', 'CB', 'Cameroon', 19, [17025, '08-10', 350], 18],
  ],
  'Nürnberg': [
    [10741, 'Marek Nikl', 'CB', 'Czech Republic', 28, 1, 23],
    [24258, 'Javier Pinola', 'LB', 'Argentina', 21, [7358, '07-20', 1000], 21],
  ],
  'AC Ajaccio': [
    [11118, 'Frédéric Danjou', 'CB', 'France', 30, 0.8, 19],
  ],
};

// Mostovoy retired. Broto and Fuchs left the simulated top flights.
const departures = [
  ['Alavés', 'Aleksandr Mostovoy'], ['Getafe', 'Javier Sánchez Broto'],
  ['Racing Santander', 'Argel Fuchs'],
] as const;

function loan05(club: string, parent: string, id: number, endDate = '2006-06-30') {
  const row = backLines05[club].find(r => r[0] === id);
  if (!row) throw new Error('Missing player in the 2005 loan list');
  const [, name, position, nation, age] = row;
  return { id, parent, club, name, position, nation, age, endDate, other: id === 24258 ? ['CB'] as const : [] as const };
}

export const loans05 = [
  loan05('Troyes', 'Guingamp', 10561),
  loan05('Troyes', 'Nice', 31177),
  loan05('Getafe', 'Málaga', 13891),
  loan05('Celta Vigo', 'Lazio', 36787),
  loan05('Lazio', 'Udinese', 24227),
  // Preserve Pinola's left-back role. Both transfer records list centre-back.
  loan05('Nürnberg', 'Atlético Madrid', 24258, '2007-06-30'),
];

export function estimatedBackLine05(club: string): string[] {
  if (!Object.prototype.hasOwnProperty.call(backLines05, club)) return [];
  return backLines05[club].filter(row => typeof row[5] === 'number').map(row => row[1]);
}

export function estimatedPlayers05(club: string, extra: string[] = []) {
  const names = [...estimatedBackLine05(club), ...extra];
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

const revised = new Set([
  ...Object.keys(backLines05), ...departures.map(([from]) => from),
  ...Object.values(backLines05).flatMap(rows => rows.flatMap(([, , , , , price]) =>
    typeof price === 'string' ? [price] : [])),
]);

export function backLineClub05(club: string) {
  return revised.has(club);
}

export function withBackLines05(base: Record<string, BakedPlayer[]>) {
  const out = { ...base };
  function remove(club: string, name: string) {
    const player = out[club].find(p => p.n === name);
    if (!player) throw new Error('Missing 2005 departure for ' + name);
    out[club] = out[club].filter(p => p !== player);
    return player;
  }
  for (const [from, name] of departures) remove(from, name);
  // Rebuild the loan from July's price, before the November valuation.
  remove('Nürnberg', 'Javier Pinola');
  for (const [club, rows] of Object.entries(backLines05)) {
    const extra = rows.map(([, n, p, nation, a, price]) => {
      if (typeof price === 'string') return { ...remove(price, n), p, nation, a };
      const usd = typeof price === 'number' ? price * 1e6 / .75 : usdOfEur(price[2] * 1000);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...out[club], ...extra].sort((a, b) => b.v - a.v);
  }
  return out;
}
