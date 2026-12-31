import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Standard 2015 jobs only. Keep the September 2015 edition playable.
// ID, name, position, citizenship, 1 January age, price in thousands of euros,
// 2015 valuation date, starts in this position, other observed starting roles.
type Record15 = readonly [number, string, 'CB' | 'GK', string, number, number, string, number,
  (readonly ('LB' | 'RB' | 'LM' | 'CDM')[])?];

export const DEFENCES_2015 = 20150902;
export const backLines15: Readonly<Record<string, readonly Record15[]>> = {
  'Watford': [
    [19059, 'Heurelho Gomes', 'GK', 'Brazil', 33, 750, '07-01', 38],
    [59606, 'Craig Cathcart', 'CB', 'Northern Ireland', 25, 1000, '07-01', 32, ['RB']],
  ],
  'Bournemouth': [
    [37152, 'Tommy Elphick', 'CB', 'England', 27, 1000, '07-01', 11],
    [3356, 'Sylvain Distin', 'CB', 'France', 37, 750, '07-01', 9],
  ],
  'Crystal Palace': [
    [36861, 'Damien Delaney', 'CB', 'Ireland', 33, 1000, '07-01', 32],
    [25553, 'Brede Hangeland', 'CB', 'Norway', 33, 1000, '07-01', 7],
  ],
  'Las Palmas': [
    [44735, 'Aythami Artiles', 'CB', 'Spain', 28, 1200, '07-01', 30],
    [58341, 'Javi Varas', 'GK', 'Spain', 32, 800, '07-03', 31],
    [203043, 'Pedro Bigas', 'CB', 'Spain', 24, 1000, '07-01', 26],
    [167228, 'Raúl Lizoain', 'GK', 'Spain', 23, 400, '07-01', 7],
  ],
  'Eibar': [
    [55240, 'Mauro dos Santos', 'CB', 'Argentina', 25, 2500, '07-01', 30],
    [26066, 'Iván Ramis', 'CB', 'Spain', 30, 2000, '07-01', 21],
  ],
  'Getafe': [
    [67089, 'Juan Cala', 'CB', 'Spain', 25, 600, '07-01', 21],
    [189458, 'Emiliano Velázquez', 'CB', 'Uruguay', 20, 4000, '07-01', 11],
  ],
  'Granada': [
    [63723, 'David Lombán', 'CB', 'Spain', 27, 3000, '07-01', 27, ['RB', 'LB']],
  ],
  'Levante': [
    [129386, 'Zouhair Feddal', 'CB', 'Morocco', 25, 600, '07-16', 28],
    [7568, 'David Navarro', 'CB', 'Spain', 34, 400, '07-01', 20],
    [101742, 'Ángel Trujillo', 'CB', 'Spain', 27, 3000, '07-01', 8],
  ],
  'Málaga': [
    [22550, 'Weligton', 'CB', 'Brazil', 35, 1000, '07-01', 30],
    [77026, 'Raúl Albentosa', 'CB', 'Spain', 26, 1500, '02-24', 27],
  ],
  'Rayo Vallecano': [
    [13872, 'Zé Castro', 'CB', 'Portugal', 31, 2000, '07-01', 22],
    [71904, 'Antonio Amaya', 'CB', 'Spain', 31, 1500, '07-01', 10],
  ],
  'Bologna': [
    [22141, 'Antonio Mirante', 'GK', 'Italy', 31, 3000, '07-01', 33],
    [60128, 'Luca Rossettini', 'CB', 'Italy', 29, 2000, '07-01', 14, ['RB']],
    [7096, 'Daniele Gastaldello', 'CB', 'Italy', 31, 1000, '06-29', 26],
    [174488, 'Marios Ikonomou', 'CB', 'Greece', 22, 1700, '06-29', 17],
    [22140, 'Domenico Maietta', 'CB', 'Italy', 32, 500, '06-29', 18],
    [82693, 'Angelo da Costa', 'GK', 'Brazil', 31, 600, '06-29', 5],
  ],
  'Frosinone': [
    [136111, 'Nicola Leali', 'GK', 'Italy', 21, 5000, '07-01', 33],
    [43237, 'Massimo Zappino', 'GK', 'Italy', 33, 100, '06-29', 3],
    [119366, 'Leonardo Blanchard', 'CB', 'Italy', 26, 1200, '06-29', 27],
    [41749, 'Modibo Diakité', 'CB', 'France', 27, 1000, '07-01', 18],
    [44281, 'Adriano Russo', 'CB', 'Italy', 27, 400, '06-29', 9],
  ],
  'Chievo Verona': [
    [24606, 'Bostjan Cesar', 'CB', 'Slovenia', 32, 800, '07-01', 30],
    [16868, 'Alessandro Gamberini', 'CB', 'Italy', 33, 500, '07-01', 22],
    [5970, 'Dario Dainelli', 'CB', 'Italy', 35, 300, '07-01', 15],
  ],
  'Carpi': [
    [240786, 'Riccardo Gagliolo', 'CB', 'Sweden', 24, 1600, '06-29', 14, ['LB', 'LM']],
    [88706, 'Simone Romagnoli', 'CB', 'Italy', 24, 1600, '06-29', 30],
    [5993, 'Cristian Zaccardo', 'CB', 'Italy', 33, 400, '07-01', 17, ['RB']],
  ],
  'Eintracht Frankfurt': [
    [48015, 'Lukas Hradecky', 'GK', 'Finland', 25, 1250, '02-06', 34],
  ],
  'Ingolstadt': [
    [17025, 'Marvin Matip', 'CB', 'Cameroon', 29, 1000, '07-01', 32],
    [52348, 'Benjamin Hübner', 'CB', 'Germany', 25, 1500, '07-01', 30],
    [43257, 'Romain Brégerie', 'CB', 'France', 28, 1100, '07-01', 6, ['CDM']],
  ],
  'Darmstadt': [
    [11765, 'Aytac Sulu', 'CB', 'Germany', 29, 1000, '07-01', 33],
  ],
  'Angers': [
    [57467, 'Romain Thomas', 'CB', 'France', 26, 1500, '06-06', 36],
    [57216, 'Ismaël Traoré', 'CB', 'Cote d\'Ivoire', 28, 800, '06-06', 34],
  ],
  'Bastia': [
    [5293, 'Sébastien Squillaci', 'CB', 'France', 34, 500, '06-06', 29],
    [18542, 'François Modesto', 'CB', 'France', 36, 250, '06-06', 24, ['RB', 'CDM']],
    [111026, 'Mathieu Peybernes', 'CB', 'France', 24, 1500, '06-06', 22, ['RB']],
  ],
  'GFC Ajaccio': [
    [4796, 'Kader Mangane', 'CB', 'Senegal', 31, 300, '06-25', 23, ['CDM']],
    [282900, 'Pablo Martínez', 'CB', 'France', 25, 500, '06-06', 8, ['LB']],
    [216508, 'Rodéric Filippi', 'CB', 'France', 25, 500, '06-06', 21],
    [5339, 'Jérémie Bréchet', 'CB', 'France', 35, 250, '06-06', 23],
  ],
  'Troyes': [
    [93759, 'Matthieu Saunier', 'CB', 'France', 24, 1000, '06-06', 28],
    [47653, 'Rincón', 'CB', 'Brazil', 27, 1250, '06-06', 8],
  ],
  'Monaco': [
    [9828, 'Ricardo Carvalho', 'CB', 'Portugal', 36, 500, '06-06', 33],
    [28845, 'Andrea Raggi', 'CB', 'Italy', 30, 2000, '06-06', 15, ['LB', 'RB']],
  ],
  'Nice': [
    [60558, 'Maxime Le Marchand', 'CB', 'France', 25, 800, '06-06', 26],
  ],
  'Lille': [
    [30757, 'Renato Civelli', 'CB', 'Argentina', 31, 2500, '06-25', 32],
    [126673, 'Adama Soumaoro', 'CB', 'France', 22, 250, '06-06', 22, ['RB', 'LB']],
  ],
  'Caen': [
    [5451, 'Alaeddine Yahia', 'CB', 'Tunisia', 33, 250, '06-06', 26],
    [133078, 'Syam Ben Youssef', 'CB', 'Tunisia', 25, 1600, '06-01', 16],
  ],
  'Nantes': [
    [183031, 'Koffi Djidji', 'CB', 'Cote d\'Ivoire', 22, 600, '06-06', 20],
  ],
  'Guingamp': [
    [56820, 'Jérémy Sorbon', 'CB', 'France', 31, 1000, '06-05', 34],
    [55046, 'Benjamin Angoua', 'CB', 'Cote d\'Ivoire', 28, 1500, '06-05', 10, ['LB', 'RB']],
  ],
  'Sampdoria': [
    [5017, 'Niklas Moisander', 'CB', 'Finland', 29, 5000, '07-01', 19],
  ],
};

const remove: Record<string, readonly string[]> = {
  'Málaga': ['Sergio Sánchez'], Eibar: ['Raúl Navas'], Levante: ['Iván Ramis'],
  Getafe: ['Emiliano Velázquez'], Sampdoria: ['Daniele Gastaldello'],
};

// Loan dates come from the transfer records. Player data comes from the same
// versioned squad rows as the club preview.
function loan15(id: number, parent: string, club: string) {
  const row = backLines15[club].find(r => r[0] === id);
  if (!row) throw new Error('Missing player in the September 2015 loan list');
  const [, name, position, nation, age] = row;
  return { id, parent, club, name, position, nation, age, endDate: '2016-06-30', other: [] as const };
}

export const loans15 = [
  loan15(136111, 'Juventus', 'Frosinone'),
  loan15(189458, 'Atlético Madrid', 'Getafe'),
  loan15(77026, 'Derby County', 'Málaga'),
];

const roles15 = new Map<string, NonNullable<Record15[8]>>();
for (const [club, rows] of Object.entries(backLines15)) {
  for (const [, name, position, , age, , , , roles] of rows) {
    if (roles) roles15.set(JSON.stringify(['era2015', club, name, position, 2015 - age, 0]), roles);
  }
}

export function additionalRoles15(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated) return;
  const key = player.worldRosterKey ?? JSON.stringify(['era2015', club, player.name, player.position, 2015 + years - player.age, 0]);
  return roles15.get(key);
}

export function backLineClub15(club: string) {
  return Object.prototype.hasOwnProperty.call(backLines15, club)
    || club === 'Real Sociedad' || loans15.some(loan => loan.parent === club);
}

export function withBackLines15(base: Record<string, BakedPlayer[]>) {
  const out = { ...base };
  const order = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  for (const [club, names] of Object.entries(remove)) {
    out[club] = base[club].filter(player => !names.includes(player.n));
  }
  // Navas returned to Real Sociedad in June. He made no league starts in 2015-16.
  const navas = base.Eibar.find(player => player.n === 'Raúl Navas');
  if (!navas) throw new Error('Missing Real Sociedad return in the 2015 roster');
  out['Real Sociedad'] = [...base['Real Sociedad'], { ...navas, nation: 'Spain' }].sort(order);
  for (const [club, rows] of Object.entries(backLines15)) {
    const extra = rows.map(([, n, p, nation, a, price]) => {
      const usd = usdOfEur(price * 1000);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    });
    out[club] = [...out[club], ...extra].sort(order);
  }
  return out;
}
