import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Only new 2015 starts. League participants on the books after the summer window.
// Shirt numbers, positions and prices are checked by scripts/qa/clubManagerEngland2015.py.
export const ENGLAND_2015 = 20150904;
type Position = BakedPlayer['p'];
type Row = readonly [id: number, shirt: number, name: string, position: Position,
  country: string, januaryAge: number, valuationDate: string, euros: number, other: readonly Position[]];

export const englishRows15: Readonly<Record<string, readonly Row[]>> = {
  'Arsenal': [
    [27306, 2, 'Mathieu Debuchy', 'RB', 'France', 29, '2015-07-01', 13000000, []],
    [44792, 3, 'Kieran Gibbs', 'LB', 'England', 25, '2015-07-01', 13000000, ['LM']],
    [6710, 4, 'Per Mertesacker', 'CB', 'Germany', 30, '2015-07-01', 15000000, []],
    [149498, 5, 'Gabriel Paulista', 'CB', 'Brazil', 24, '2015-07-01', 12000000, []],
    [76277, 6, 'Laurent Koscielny', 'CB', 'France', 29, '2015-07-01', 20000000, []],
    [7451, 8, 'Mikel Arteta', 'CM', 'Spain', 32, '2015-07-01', 2500000, []],
    [74223, 10, 'Jack Wilshere', 'CM', 'England', 23, '2015-07-01', 25000000, ['RW']],
    [35664, 11, 'Mesut Özil', 'CAM', 'Germany', 26, '2015-07-01', 40000000, []],
    [82442, 12, 'Olivier Giroud', 'ST', 'France', 28, '2015-07-01', 24000000, []],
    [73396, 13, 'David Ospina', 'GK', 'Colombia', 26, '2015-07-01', 8000000, []],
    [33713, 14, 'Theo Walcott', 'RW', 'England', 25, '2015-07-01', 25000000, ['LW', 'ST']],
    [143424, 15, 'Alex Oxlade-Chamberlain', 'CM', 'England', 21, '2015-07-01', 20000000, ['CAM', 'RM', 'RW']],
    [50057, 16, 'Aaron Ramsey', 'CM', 'Wales', 24, '2015-07-01', 28000000, ['CAM', 'CDM', 'RM']],
    [40433, 17, 'Alexis Sánchez', 'CF', 'Chile', 26, '2015-07-01', 55000000, ['LW', 'RW']],
    [43003, 18, 'Nacho Monreal', 'LB', 'Spain', 28, '2015-07-01', 12000000, []],
    [15799, 19, 'Santi Cazorla', 'CM', 'Spain', 30, '2015-07-01', 26000000, ['CAM', 'LM']],
    [17396, 20, 'Mathieu Flamini', 'CDM', 'France', 30, '2015-07-01', 4000000, []],
    [215118, 21, 'Calum Chambers', 'CB', 'England', 19, '2015-07-01', 12000000, ['CDM']],
    [67063, 23, 'Danny Welbeck', 'ST', 'England', 24, '2015-07-01', 17000000, ['LW']],
    [191217, 24, 'Héctor Bellerín', 'RB', 'Spain', 19, '2015-07-01', 5000000, []],
    [131248, 28, 'Joel Campbell', 'RW', 'Costa Rica', 22, '2015-07-01', 5000000, ['CF', 'LW']],
    [5658, 33, 'Petr Cech', 'GK', 'Czech Republic', 32, '2015-07-01', 12000000, []],
    [74869, 34, 'Francis Coquelin', 'CDM', 'France', 23, '2015-07-01', 7000000, []],
  ],
  'West Brom': [
    [13572, 1, 'Ben Foster', 'GK', 'England', 31, '2015-07-01', 4000000, []],
    [25248, 3, 'Jonas Olsson', 'CB', 'Sweden', 31, '2015-07-01', 1500000, []],
    [73482, 4, 'James Chester', 'LB', 'Wales', 25, '2015-02-12', 2000000, ['CB', 'RB']],
    [45330, 5, 'Claudio Yacob', 'CDM', 'Argentina', 27, '2015-07-01', 4000000, ['CM']],
    [42412, 6, 'Jonny Evans', 'CB', 'Northern Ireland', 26, '2015-07-01', 6000000, ['CDM', 'LB']],
    [27614, 7, 'James Morrison', 'CM', 'Scotland', 28, '2015-07-01', 5000000, ['CAM', 'LM', 'RM']],
    [37171, 8, 'Craig Gardner', 'CM', 'England', 28, '2015-07-01', 3000000, ['CAM', 'LM', 'RM']],
    [39532, 10, 'Victor Anichebe', 'ST', 'Nigeria', 26, '2015-07-01', 3500000, []],
    [36814, 11, 'Chris Brunt', 'CM', 'Northern Ireland', 30, '2015-07-01', 4000000, ['LB', 'LM', 'RM']],
    [3838, 13, 'Boaz Myhill', 'GK', 'Wales', 32, '2015-07-01', 1000000, []],
    [85935, 14, 'James McClean', 'LW', 'Ireland', 25, '2015-07-01', 3000000, ['LM', 'RW']],
    [121686, 16, 'Cristian Gamboa', 'RB', 'Costa Rica', 25, '2015-07-01', 2000000, []],
    [49655, 17, 'Rickie Lambert', 'ST', 'England', 32, '2015-07-01', 3000000, ['CF']],
    [128897, 18, 'Saido Berahino', 'ST', 'Burundi', 21, '2015-07-01', 15000000, ['CF', 'LW']],
    [61711, 19, 'Callum McManaman', 'RW', 'England', 23, '2015-07-01', 5000000, []],
    [40567, 23, 'Gareth McAuley', 'CB', 'Northern Ireland', 35, '2015-07-01', 500000, []],
    [3547, 24, 'Darren Fletcher', 'CM', 'Scotland', 30, '2015-07-01', 2000000, ['CAM', 'CDM', 'RM']],
    [121477, 25, 'Craig Dawson', 'CB', 'England', 24, '2015-07-01', 3000000, ['LB', 'RB']],
    [37157, 29, 'Stéphane Sessègnon', 'CAM', 'Benin', 30, '2015-07-01', 4000000, ['CF', 'RM', 'RW']],
    [159471, 31, 'Serge Gnabry', 'RW', 'Germany', 19, '2015-07-01', 3500000, ['CF']],
    [80197, 33, 'Salomón Rondón', 'ST', 'Venezuela', 25, '2015-06-18', 15000000, []],
  ],
  'Norwich City': [
    [36608, 18, 'Graham Dorrans', 'CM', 'Scotland', 27, '2015-07-01', 2000000, ['CDM']],
    [45272, 21, 'Youssouf Mulumbu', 'CDM', 'DR Congo', 27, '2015-07-01', 3500000, ['CM']],
  ],
  'Aston Villa': [
    [4241, 16, 'Joleon Lescott', 'CB', 'England', 32, '2015-07-01', 4000000, []],
  ],
};

// The previous edition drew from a shared market name. Keep the original
// records in that edition. London and Sarandí are separate clubs.
export const sarandi15 = [
  'Iván Marcone', 'Damián Pérez', 'Ramiro Carrera', 'Claudio Corvalán',
  'Esteban Andrada', 'Ezequiel Ruiz', 'Fabián Muñoz', 'Matías Campos Toro',
] as const;

const releases: Readonly<Record<string, readonly string[]>> = {
  Villarreal: ['Gabriel Paulista', 'Joel Campbell'],
  Liverpool: ['Rickie Lambert'],
  'Manchester United': ['Jonny Evans'],
};

export const gnabry15 = {
  id: 159471, name: 'Serge Gnabry', club: 'West Brom', parent: 'Arsenal',
  age: 19, nation: 'Germany', position: 'RW', other: ['CF'], endDate: '2016-02-01',
} as const;

export function englishClub15(club: string) {
  return Object.prototype.hasOwnProperty.call(englishRows15, club) || Object.prototype.hasOwnProperty.call(releases, club);
}

const roles = new Map<string, readonly Position[]>();
for (const [club, rows] of Object.entries(englishRows15)) {
  for (const [, , name, position, , age, , , other] of rows) {
    if (other.length) roles.set(JSON.stringify(['era2015', club, name, position, 2015 - age, 0]), other);
  }
}

export function englishRoles15(club: string, years: number, p: {
  name: string; position: string; age: number; generated?: boolean; isYouth?: boolean; worldRosterKey?: string;
}) {
  if (p.generated || p.isYouth) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2015', club, p.name, p.position, 2015 + years - p.age, 0]));
}

export function withEngland15(base: Record<string, BakedPlayer[]>) {
  const squads = { ...base };
  for (const [club, names] of Object.entries(releases)) {
    squads[club] = base[club].filter(p => !names.includes(p.n));
  }
  for (const [club, rows] of Object.entries(englishRows15)) {
    const retained = club === 'Arsenal' || club === 'West Brom' ? [] : base[club];
    const additions = rows.map(([, , n, p, nation, a, , euros]) => {
      const usd = usdOfEur(euros);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    });
    squads[club] = [...retained, ...additions].sort((a, b) => b.v - a.v);
  }
  return squads;
}
