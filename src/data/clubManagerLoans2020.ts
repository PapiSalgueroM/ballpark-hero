import { backLines20, returned20 } from './clubManagerBackLines2020';
import { england20Seller, autumnRegistrations20 } from './clubManagerEngland2020';
import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// New standard careers only. Older editions recorded registration without ownership.
export const LOANS_2020 = 20201031;

// See docs/SOCCER-ACCEPTANCE.md, October 2020 loans (batch 155), transfer and
// appearance records. Ages as of 1 January. Loan end dates are independent
// of the simulated parent contracts. Preserve Ampadu's existing rating.
export const loans20 = [
  { id: 392771, name: 'Ethan Ampadu', parent: 'Chelsea', club: 'Sheffield United',
    position: 'CDM', age: 19, nation: 'Wales', endDate: '2021-05-31', other: ['CB'] },
  { id: 131102, name: 'Jeison Murillo', parent: 'Sampdoria', club: 'Celta Vigo',
    position: 'CB', age: 27, nation: 'Colombia', endDate: '2021-06-30', other: [], eur: 7_000_000 },
  { id: 251896, name: 'Jesús Vallejo', parent: 'Real Madrid', club: 'Granada',
    position: 'CB', age: 22, nation: 'Spain', endDate: '2021-06-30', other: ['RB', 'CDM'], eur: 6_000_000 },
  { id: 491693, name: 'Nehuén Pérez', parent: 'Atlético Madrid', club: 'Granada',
    position: 'CB', age: 19, nation: 'Argentina', endDate: '2021-06-30', other: [], eur: 7_500_000 },
] as const;

// Second October edition. Keep the first four loans on their original saves.
export const PROMOTED_2020 = 2020103102;
export const PAIRINGS_2020 = 2020103103;
export const ENGLAND_2020 = 2020103104;
export const NEWCASTLE_2020 = 2020103105;
export const EIBAR_2020 = 2020103106;
export const VALLADOLID_2020 = 2020103107;
export const GETAFE_2020 = 2020103108;
export const JANUARY_2021 = 2020103109;
export const DEFENCES_2020 = 2020103110;
export function hasJanuary20(version: unknown) {
  return version === JANUARY_2021 || version === DEFENCES_2020;
}
function hasGetafe(version: unknown) {
  return version === GETAFE_2020 || hasJanuary20(version);
}
type EnglishEdition = typeof ENGLAND_2020 | typeof NEWCASTLE_2020 | typeof EIBAR_2020 | typeof VALLADOLID_2020 | typeof GETAFE_2020 | typeof JANUARY_2021 | typeof DEFENCES_2020;
function hasValladolid(version: unknown) {
  return version === VALLADOLID_2020 || hasGetafe(version);
}
function hasEibar(version: unknown) {
  return version === EIBAR_2020 || hasValladolid(version);
}
function hasNewcastle(version: unknown) {
  return version === NEWCASTLE_2020 || hasEibar(version);
}
function hasEngland(version: unknown): version is EnglishEdition {
  return version === ENGLAND_2020 || hasNewcastle(version);
}
export type LoanEdition = typeof LOANS_2020 | typeof PROMOTED_2020 | typeof PAIRINGS_2020 | EnglishEdition;
export function isLoanEdition(version: unknown): version is LoanEdition {
  return version === LOANS_2020 || version === PROMOTED_2020 || version === PAIRINGS_2020 || hasEngland(version);
}

// Transfer dates and opening teams are in docs/SOCCER-ACCEPTANCE.md.
// Ajax and Rosario Central own contracts outside the playable divisions.
// The former listing in the original file can differ from the owner.
const expanded = [
  ...loans20,
  { id: 284342, name: 'Jeremías Ledesma', parent: 'Rosario Central', club: 'Cádiz',
    position: 'GK', age: 26, nation: 'Argentina', endDate: '2021-06-30', other: [], eur: 1_500_000 },
  { id: 66736, name: 'Lisandro Magallán', parent: 'Ajax', club: 'Crotone', previous: 'Alavés',
    position: 'CB', age: 26, nation: 'Argentina', endDate: '2021-06-30', other: [], eur: 4_500_000 },
  { id: 278531, name: 'Sebastiano Luperto', parent: 'Napoli', club: 'Crotone', previous: 'Napoli',
    position: 'CB', age: 23, nation: 'Italy', endDate: '2021-06-30', other: ['LB'], eur: 3_500_000 },
  { id: 183031, name: 'Koffi Djidji', parent: 'Torino', club: 'Crotone', previous: 'Torino',
    position: 'CB', age: 27, nation: "Cote d'Ivoire", endDate: '2021-06-30', other: ['RM'], eur: 3_000_000 },
] as const;
const current = [
  ...expanded,
  { id: 303219, name: 'Jeff Chabot', parent: 'Sampdoria', club: 'Spezia', previous: 'Sampdoria',
    position: 'CB', age: 21, nation: 'Germany', endDate: '2021-06-30', other: [], eur: 3_100_000 },
] as const;
const english = [
  ...current,
  { id: 131978, name: 'Ross Barkley', parent: 'Chelsea', club: 'Aston Villa',
    position: 'CM', age: 26, nation: 'England', endDate: '2021-05-31', other: ['CAM'] },
  // The borrower is outside the five leagues. Keep the original game
  // valuation for the returning striker. No compulsory purchase in July.
  { id: 182201, name: 'Ally Samatta', parent: 'Aston Villa', club: 'Fenerbahçe',
    position: 'ST', age: 27, nation: 'Tanzania', endDate: '2021-06-30', other: [], external: true },
] as const;
// The Newcastle snapshot predates Lazaro's return to Inter and next loan.
// Preserve Inter as owner. Use his 8 April price and 8 October for Spain.
const newcastle = [
  ...english,
  { id: 186368, name: 'Valentino Lazaro', parent: 'Inter Milan', club: 'Gladbach', previous: 'Newcastle',
    position: 'RM', age: 23, nation: 'Austria', endDate: '2021-06-30', other: ['RB'], eur: 15_000_000 },
  { id: 127108, name: 'Florian Lejeune', parent: 'Newcastle', club: 'Alavés', previous: 'Newcastle',
    position: 'CB', age: 28, nation: 'France', endDate: '2021-06-30', other: ['CDM'], eur: 4_500_000 },
  { id: 230541, name: 'Yoshinori Muto', parent: 'Newcastle', club: 'Eibar', previous: 'Newcastle',
    position: 'ST', age: 27, nation: 'Japan', endDate: '2021-06-30', other: ['LW', 'RW'], eur: 3_000_000 },
] as const;
const eibar = [
  ...newcastle,
  { id: 537382, name: 'Bryan Gil', parent: 'Sevilla', club: 'Eibar',
    position: 'LW', age: 18, nation: 'Spain', endDate: '2021-06-30', other: ['RW', 'LM', 'CAM'], eur: 9_000_000 },
  { id: 341272, name: 'Álex Pozo', parent: 'Sevilla', club: 'Eibar',
    position: 'RB', age: 20, nation: 'Spain', endDate: '2021-06-30', other: ['RW', 'LW', 'RM'], eur: 5_000_000 },
  { id: 206947, name: 'Kévin Rodrigues', parent: 'Real Sociedad', club: 'Eibar',
    position: 'LB', age: 25, nation: 'Portugal', endDate: '2021-06-30', other: ['LM', 'LW', 'RM'], eur: 3_500_000 },
  { id: 150948, name: 'Recio', parent: 'Leganés', club: 'Eibar',
    position: 'CM', age: 28, nation: 'Spain', endDate: '2021-06-30', other: ['CAM', 'LM'], eur: 2_000_000 },
  { id: 198006, name: 'Rafa Soares', parent: 'Vitória de Guimarães', club: 'Eibar',
    position: 'LB', age: 24, nation: 'Portugal', endDate: '2021-06-30', other: [], eur: 2_400_000 },
  { id: 290273, name: 'Álvaro Tejero', parent: 'Eibar', club: 'Real Zaragoza',
    position: 'RB', age: 23, nation: 'Spain', endDate: '2021-06-30', other: [], external: true },
] as const;
// City loaned Porro to Sporting for two seasons. Keep the previous
// Valladolid valuation and do not force Sporting's later purchase.
const valladolid = [
  ...eibar,
  { id: 329812, name: 'Jota', parent: 'Benfica', club: 'Valladolid',
    position: 'LW', age: 20, nation: 'Portugal', endDate: '2021-06-30', other: ['RW'], eur: 8_000_000 },
  { id: 553875, name: 'Pedro Porro', parent: 'Manchester City', club: 'Sporting CP', source: 'Valladolid',
    position: 'RB', age: 20, nation: 'Spain', endDate: '2022-06-30', other: [], external: true },
] as const;
const getafe = [
  ...valladolid,
  { id: 459463, name: 'Cucho Hernández', parent: 'Watford', club: 'Getafe',
    position: 'ST', age: 20, nation: 'Colombia', endDate: '2021-06-30', other: ['RW'], eur: 8_000_000 },
  { id: 399780, name: 'Darío Poveda', parent: 'Atlético Madrid B', club: 'Getafe',
    position: 'ST', age: 22, nation: 'Spain', endDate: '2021-06-30', other: [], eur: 400_000 },
  { id: 281404, name: 'Kenedy', parent: 'Chelsea', club: 'Granada', previous: 'Getafe',
    position: 'LW', age: 23, nation: 'Brazil', endDate: '2021-06-30', other: [], eur: 10_000_000 },
  { id: 243541, name: 'Deyverson', parent: 'Palmeiras', club: 'Alavés', previous: 'Getafe',
    position: 'ST', age: 28, nation: 'Brazil', endDate: '2021-05-31', other: [], eur: 3_000_000 },
  { id: 339820, name: 'Amath Ndiaye', parent: 'Getafe', club: 'Mallorca',
    position: 'RW', age: 23, nation: 'Senegal', endDate: '2021-06-30', other: [], external: true },
  { id: 172142, name: 'Hernâni', parent: 'Levante', club: 'Al-Wehda',
    position: 'LW', age: 28, nation: 'Portugal', endDate: '2021-06-30', other: [], external: true },
] as const;
// Ordered by actual return date. Once back, players are under their parent's
// control. A subsequent real-world move is a decision for this career.
export const januaryLoans20 = [
  { id: 148396, name: 'Abdoulay Diaby', parent: 'Sporting CP', club: 'Getafe',
    position: 'RW', age: 28, nation: 'Mali', endDate: '2021-01-17', other: [], eur: 4_000_000 },
  { id: 371003, name: 'Ante Palaversa', parent: 'Manchester City', club: 'Getafe',
    position: 'CDM', age: 19, nation: 'Croatia', endDate: '2021-01-25', other: [], eur: 3_500_000 },
  { id: 505673, name: 'Víctor Mollejo', parent: 'Atlético Madrid', club: 'Getafe',
    position: 'RW', age: 18, nation: 'Spain', endDate: '2021-01-31', other: [], eur: 4_000_000 },
] as const;
const winter = [...getafe, ...januaryLoans20] as const;
const unionLoan = { id: 388198, name: 'Nico Schlotterbeck', parent: 'Freiburg', club: 'Union Berlin', previous: 'Freiburg',
  position: 'CB', age: 20, nation: 'Germany', endDate: '2021-06-30', other: [], eur: 4_000_000 } as const;
const defences = [...winter, unionLoan] as const;
export type Loan20 = typeof defences[number];
const winterRegistrations = januaryLoans20.map((_, i) => [...getafe, ...januaryLoans20.slice(i)]);
const withUnion = [...winterRegistrations, getafe].map(group => [...group, unionLoan]);
const secondSeason = valladolid.filter(loan => loan.endDate.startsWith('2022-'));

export function activeLoans20(version: number | undefined, season: number, returned = 0): readonly Loan20[] {
  if (season === 1 && version === DEFENCES_2020) return withUnion[returned] ?? withUnion[januaryLoans20.length];
  if (season === 1 && version === JANUARY_2021) return winterRegistrations[returned] ?? getafe;
  if (season === 1) return openingDeals20(version);
  return season === 2 && hasValladolid(version) ? secondSeason : [];
}

export function openingDeals20(version?: number): readonly Loan20[] {
  if (version === DEFENCES_2020) return defences;
  if (version === JANUARY_2021) return winter;
  if (version === GETAFE_2020) return getafe;
  if (version === VALLADOLID_2020) return valladolid;
  if (version === EIBAR_2020) return eibar;
  if (version === NEWCASTLE_2020) return newcastle;
  if (version === ENGLAND_2020) return english;
  if (version === PAIRINGS_2020) return current;
  return version === PROMOTED_2020 ? expanded : version === LOANS_2020 ? loans20 : [];
}

// Player ID, name, position, nation, age on 1 January 2020, thousands of EUR.
// Cádiz prices are from 8 October, Crotone from 21 August. Cordaz turned 37
// on the cutoff day. See the opening teams and player profiles in batch 156.
const promoted20 = {
  'Cádiz': [
    [162027, 'David Gil', 'GK', 'Spain', 25, 300],
    [67089, 'Juan Cala', 'CB', 'Spain', 30, 1200],
    [247366, 'Marcos Mauro', 'CB', 'Argentina', 28, 1000],
    [252667, 'Fali', 'CB', 'Spain', 26, 1200],
    [51663, 'Pedro Alcalá', 'CB', 'Spain', 30, 600],
  ],
  Crotone: [
    [16633, 'Alex Cordaz', 'GK', 'Italy', 37, 350],
    [124769, 'Luca Marrone', 'CB', 'Italy', 29, 750],
    [169841, 'Vladimir Golemić', 'CB', 'Serbia', 28, 900],
    [365565, 'Giuseppe Cuomo', 'CB', 'Italy', 21, 1000],
  ],
} as const;

// October team sheets, dated prices and loans are in docs/SOCCER-ACCEPTANCE.md.
// Same fields as promoted20, with an optional additional starting position.
// Use the era's age cutoff in the identity, even for players born later in the year.
const pairings20: Record<string, readonly (readonly [
  number, string, 'GK' | 'CB', string, number, number, ('LB' | 'RB')?,
])[]> = {
  Elche: [
    [184779, 'Gonzalo Verdú', 'CB', 'Spain', 31, 400],
    [326416, 'Dani Calvo', 'CB', 'Spain', 25, 1000],
    [349836, 'Diego González', 'CB', 'Spain', 24, 900],
    [255892, 'Josema', 'CB', 'Spain', 23, 300, 'LB'],
  ],
  Huesca: [
    [52403, 'Dimitrios Siovas', 'CB', 'Greece', 31, 3000],
    [67546, 'Jorge Pulido', 'CB', 'Spain', 28, 2500, 'RB'],
    [171362, 'Pablo Insua', 'CB', 'Spain', 26, 900],
  ],
  Spezia: [
    [16873, 'Claudio Terzi', 'CB', 'Italy', 35, 300],
    [357003, 'Martin Erlić', 'CB', 'Croatia', 21, 2200],
    [435228, 'Ardian Ismajli', 'CB', 'Albania', 23, 1800],
  ],
  Benevento: [
    [46552, 'Kamil Glik', 'CB', 'Poland', 31, 3500],
    [73943, 'Alessandro Tuia', 'CB', 'Italy', 29, 300],
    [88680, 'Luca Caldirola', 'CB', 'Italy', 28, 1700],
    [165873, 'Federico Barba', 'CB', 'Italy', 26, 1300, 'LB'],
  ],
  Angers: [
    [57467, 'Romain Thomas', 'CB', 'France', 31, 2400],
    [57216, 'Ismaël Traoré', 'CB', "Cote d'Ivoire", 33, 1200],
    [69436, 'Mateo Pavlović', 'CB', 'Croatia', 29, 1000],
  ],
  Crotone: [
    [257660, 'Marco Festa', 'GK', 'Italy', 27, 150],
    [504825, 'Gian Marco Crespi', 'GK', 'Italy', 18, 150],
  ],
};

const extraRoles = new Map<string, 'LB' | 'RB'>();
for (const [club, rows] of Object.entries(pairings20)) {
  for (const [, name, position, , age, , role] of rows) {
    if (role) extraRoles.set(JSON.stringify(['era2020', club, name, position, 2020 - age, 0]), role);
  }
}

// Unseeded squads and offers have no world key. Reconstruct only the
// opening identity, using the original age and excluding generated players.
export function additionalRole20(version: number | undefined, club: string, years: number, p: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if ((version !== PAIRINGS_2020 && !hasEngland(version)) || p.generated || p.position !== 'CB') return;
  const key = p.worldRosterKey ?? JSON.stringify(['era2020', club, p.name, p.position, 2020 + years - p.age, 0]);
  if (hasEngland(version) && key === '["era2020","Aston Villa","Ezri Konsa","CB",1998,0]') return 'RB';
  return extraRoles.get(key);
}

// Only attach extra starts to the original player, even after a transfer.
const eibarPositions = new Map<string, ('LB' | 'RB' | 'CB' | 'CM')[]>([
  ['["era2020","Eibar","Anaitz Arbilla","CB",1988,0]', ['LB', 'RB']],
  ['["era2020","Eibar","Pedro Bigas","CB",1991,0]', ['LB']],
  ['["era2020","Eibar","Sergio Álvarez","CDM",1993,0]', ['CM', 'CB']],
  ['["era2020","Eibar","Pape Diop","CDM",1987,0]', ['CM']],
]);
const spanishPositions = new Map<string, BakedPlayer['p'][]>([
  ['["era2020","Getafe","David Timor","CDM",1990,0]', ['CB', 'CM']],
  ['["era2020","Getafe","Erick Cabaco","CB",1996,0]', ['RB']],
  ['["era2020","Getafe","Chema Rodríguez","CB",1993,0]', ['CDM']],
  ['["era2020","Getafe","Dakonam Djené","CB",1992,0]', ['CDM', 'RB']],
  ['["era2020","Getafe","Marc Cucurella","LB",1999,0]', ['LM', 'LW']],
  ['["era2020","Getafe","Allan Nyom","RB",1989,0]', ['RM', 'LB', 'LM']],
  ['["era2020","Getafe","Damián Suárez","RB",1989,0]', ['RM']],
  ['["era2020","Getafe","Nemanja Maksimovic","CM",1996,0]', ['CDM', 'RM']],
  ['["era2020","Getafe","Mauro Arambarri","CM",1996,0]', ['CDM']],
  ['["era2020","Levante","Jorge Miramón","RM",1990,0]', ['RB']],
  ['["era2020","Levante","Róber Pier","CB",1996,0]', ['CDM']],
  ['["era2020","Levante","Coke","RB",1988,0]', ['CB', 'RM']],
  ['["era2020","Levante","José Luis Morales","ST",1988,0]', ['LW']],
  ['["era2020","Levante","Carlos Clerc","LB",1993,0]', ['CB', 'LW']],
  ['["era2020","Levante","Jorge de Frutos","RW",1998,0]', ['LW']],
  ['["era2020","Levante","Mickaël Malsa","CDM",1996,0]', ['CM', 'CAM']],
  ['["era2020","Levante","Enis Bardhi","CM",1996,0]', ['LW', 'LM']],
  ['["era2020","Levante","Rubén Rochina","RW",1992,0]', ['CM', 'CAM', 'LW']],
  ['["era2020","Levante","Toño García","LB",1990,0]', ['LM']],
]);
const defencePositions = new Map<string, readonly BakedPlayer['p'][]>();
for (const [club, rows] of Object.entries(backLines20)) {
  for (const [, name, , age, , , , roles] of rows) {
    if (roles) defencePositions.set(JSON.stringify(['era2020', club, name, 'CB', 2020 - age, 0]), roles);
  }
}

export function additionalRoles20(...args: Parameters<typeof additionalRole20>) {
  const [version, club, years, p] = args;
  if (hasGetafe(version) && !p.generated) {
    const key = p.worldRosterKey ?? JSON.stringify(['era2020', club, p.name, p.position, 2020 + years - p.age, 0]);
    const roles = (version === DEFENCES_2020 && defencePositions.get(key)) || spanishPositions.get(key);
    if (roles) return roles;
  }
  if (hasValladolid(version) && !p.generated && p.position === 'CB') {
    const key = p.worldRosterKey ?? JSON.stringify(['era2020', club, p.name, p.position, 2020 + years - p.age, 0]);
    if (key === '["era2020","Valladolid","Joaquín Fernández","CB",1997,0]') return ['CDM'] as const;
  }
  if (hasEibar(version) && !p.generated && (p.position === 'CB' || p.position === 'CDM')) {
    const key = p.worldRosterKey ?? JSON.stringify(['era2020', club, p.name, p.position, 2020 + years - p.age, 0]);
    const roles = eibarPositions.get(key);
    if (roles) return roles;
  }
  const role = additionalRole20(...args);
  return role ? [role] : undefined;
}

export function revisedPairing20(version: number, club: string) {
  if (version === DEFENCES_2020 && (Object.prototype.hasOwnProperty.call(backLines20, club)
    || returned20.some(row => club === row.from || club === row.to))) return true;
  if (hasGetafe(version) && ['Valencia', 'Levante'].includes(club)) return true;
  if (hasValladolid(version) && ['Getafe', 'Barcelona', 'Huesca'].includes(club)) return true;
  if (hasEibar(version) && (club === 'Valladolid' || club === 'Lazio')) return true;
  if (hasNewcastle(version) && club === 'Eintracht Frankfurt') return true;
  if (hasEngland(version) && england20Seller(club)) return true;
  return (version === PAIRINGS_2020 || hasEngland(version)) && Object.prototype.hasOwnProperty.call(pairings20, club);
}

export function withLoans20(base: Record<string, BakedPlayer[]>, version: LoanEdition) {
  const out = hasEngland(version) ? autumnRegistrations20(base, hasNewcastle(version), hasEibar(version), hasValladolid(version), hasGetafe(version)) : { ...base };
  const additions = version === PAIRINGS_2020 || hasEngland(version) ? [promoted20, pairings20] : version === PROMOTED_2020 ? [promoted20] : [];
  for (const group of additions) {
    for (const [club, rows] of Object.entries(group)) {
      const extra = rows.map(([, n, p, nation, a, euros]) => {
        const usd = usdOfEur(euros * 1000);
        return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
      });
      out[club] = [...out[club], ...extra].sort((a, b) => b.v - a.v);
    }
  }
  if (version === DEFENCES_2020) {
    // Resolve the two expired loans before Nico takes Keven's spot in Berlin.
    for (const { name: n, age: a, nation, from, to, eur } of returned20) {
      const usd = usdOfEur(eur);
      out[from] = out[from].filter(player => player.n !== n);
      out[to] = [...out[to], { n, a, p: 'CB' as const, nation, r: ratingOf(usd), v: gbpM(usd) }].sort((a, b) => b.v - a.v);
    }
    for (const [club, rows] of Object.entries(backLines20)) {
      const centre = rows.map(([, n, nation, a, price]) => {
        const usd = usdOfEur(price * 1000);
        return { n, a, nation, p: 'CB' as const, r: ratingOf(usd), v: gbpM(usd) };
      });
      out[club] = [...out[club], ...centre].sort((a, b) => b.v - a.v);
    }
  }
  for (const loan of openingDeals20(version)) {
    if ('external' in loan) continue;
    const { name: n, position: p, age: a, nation, club } = loan;
    if ('previous' in loan) out[loan.previous] = out[loan.previous].filter(player => player.n !== n);
    if ('eur' in loan) {
      const usd = usdOfEur(loan.eur);
      out[club] = [...out[club], { n, p, a, nation, v: gbpM(usd), r: ratingOf(usd) }].sort((a, b) => b.v - a.v);
    } else {
      out[club] = out[club].map(player => player.n === n ? { ...player, nation } : player);
    }
  }
  return out;
}
