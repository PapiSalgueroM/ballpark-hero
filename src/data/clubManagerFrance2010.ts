import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const FRANCE_2010 = 20100916;

// BDFutbol ID and shirt. Ages on 1 January. Keep prior prices for null,
// use last pre-September quotes in euros for pairs and positional peer
// estimates in £m for numbers. See scripts/qa/clubManagerLigue12010.py.
export const brest10: Row[] = [
  [82389, 1, 'Steeve Elana', 'GK', 'France', 29, null],
  [83394, 4, 'Johan Martial', 'CB', 'France', 18, [105388, 500000], [], 'Bastia'],
  [83456, 5, 'Oscar Ewolo', 'CM', 'Congo', 31, 1.5],
  [83385, 6, 'Bruno Grougi', 'CM', 'France', 26, null, ['CAM', 'LM']],
  [83390, 7, 'Grégory Lorenzi', 'CB', 'France', 26, [15567, 400000]],
  [82062, 8, "Granddi N'Goyi", 'CDM', 'France', 21, [55385, 1000000], ['CM', 'LM', 'RM'], 'PSG'],
  [83632, 9, "Théophile N'Tamé", 'CB', 'Cameroon', 24, 1.5],
  [83397, 10, 'Larsen Touré', 'RW', 'Guinea', 25, null],
  [83400, 11, 'Richard Soumah', 'LB', 'France', 23, null, ['LW', 'RM', 'RW', 'ST']],
  [82301, 12, 'Paul Baysse', 'RB', 'France', 21, [43256, 900000], ['CB']],
  [83459, 15, 'Tomas Micola', 'CAM', 'Czechia', 21, null, ['LW', 'ST']],
  [83629, 16, 'Gaëtan Deneuve', 'GK', 'France', 24, 1.2],
  [83628, 17, 'Fodié Traoré', 'RB', 'France', 24, 1.2],
  [83455, 18, 'Moïse Brou Apanga', 'CB', 'Gabon', 27, null],
  [83382, 19, 'Benoît Lesoimier', 'LW', 'France', 26, null, ['LM']],
  [83458, 20, 'Romain Poyet', 'RW', 'France', 29, null],
  [83383, 21, 'Brahim Ferradj', 'LB', 'France', 22, null, ['RB']],
  [83399, 22, 'Ousmane Coulibaly', 'RB', 'France', 20, [92569, 100000]],
  [83460, 23, 'Yoann Bigné', 'CM', 'France', 32, 1.5, ['RM']],
  [82744, 24, 'Ahmed Kantari', 'CB', 'Morocco', 24, null],
  [83316, 25, 'Omar Daf', 'RB', 'Senegal', 32, null, ['LB']],
  [82396, 26, 'Nolan Roux', 'ST', 'France', 21, null, ['CAM']],
  [96892, 27, 'Mario Lička', 'CAM', 'Czechia', 27, [22053, 1100000], ['CM', 'LM', 'RM']],
  [83627, 28, 'Filippos Darlas', 'LB', 'Greece', 26, [26562, 900000]],
  [83520, 30, 'Simon Pontdemé', 'GK', 'France', 21, 1.2],
];

export const arles10: Row[] = [
  [83701, 1, 'Vincent Planté', 'GK', 'France', 29, 0.8, [], 'Saint-Étienne'],
  [128, 2, 'Álvaro Mejía', 'CB', 'Spain', 27, null, ['RB']],
  [828, 3, 'Francisco Pavón', 'CB', 'Spain', 29, null],
  [83689, 4, 'Elamine Erbate', 'CB', 'Morocco', 28, 1, ['CDM', 'CM', 'LM', 'RM']],
  [83685, 5, 'Bakary Soro', 'CB', 'Ivory Coast', 24, null, ['RB', 'CDM', 'CM']],
  [83693, 6, 'Jamel Aït Ben Idir', 'RM', 'France', 25, 0.5, ['CM', 'LM', 'RB']],
  [83360, 7, 'Benjamin Psaume', 'RW', 'France', 24, null, ['LW', 'RM', 'ST']],
  [83700, 8, 'Sébastien Piocelle', 'CM', 'France', 31, 1, ['CDM', 'LM', 'RM']],
  [92080, 9, 'Angelos Charisteas', 'ST', 'Greece', 29, 0.8],
  [9304, 10, 'Kamel Ghilas', 'CF', 'Algeria', 25, null, ['CAM', 'LW', 'RW', 'ST'], 'Hull City'],
  [16382, 11, 'Hamer Bouazza', 'RW', 'Algeria', 24, null, ['LM', 'RM']],
  [83695, 13, 'Loïc Abenzoar', 'RB', 'France', 20, [60506, 50000], ['RW'], 'Lyon B'],
  [83686, 14, 'Chafik Najih', 'LM', 'France', 26, 0.9],
  [83691, 15, 'Fabien Laurenti', 'RB', 'France', 26, null],
  [83688, 16, 'Cyrille Merville', 'GK', 'France', 27, null],
  [83354, 17, 'Thomas Ayasse', 'CDM', 'France', 22, [57348, 900000], ['CAM', 'CM', 'LM', 'RB', 'RM']],
  [25045, 18, 'Yann Kermorgant', 'ST', 'France', 28, [57410, 900000], ['CAM', 'CB', 'CM', 'LW', 'RM'], 'Leicester City'],
  [4560, 19, 'Kaba Diawara', 'ST', 'Guinea', 34, 0.8, ['LW']],
  [84019, 20, 'Rémy Cabella', 'CAM', 'France', 19, [113707, 400000], ['LM', 'LW', 'RW', 'ST'], 'Montpellier'],
  [83692, 22, 'Gaël Germany', 'CM', 'France', 24, 0.8],
  [85092, 23, 'Jean-Alain Fanchone', 'LB', 'France', 21, null, ['LM'], 'Strasbourg'],
  [83690, 24, 'Emmanuel Corrèze', 'LB', 'France', 27, 0.7],
  [83694, 25, 'Johnathan', 'ST', 'Brazil', 19, 1, [], 'Goiás'],
  [192, 26, 'Angelos Basinas', 'CM', 'Greece', 33, 0.8, ['LM', 'RM']],
  [82751, 27, "Démé N'Diaye", 'LW', 'Senegal', 24, null, ['CM', 'LM', 'RW', 'ST']],
  [83230, 28, 'Camel Meriem', 'CAM', 'France', 30, null, ['CM', 'LM', 'LW', 'RM', 'RW', 'ST']],
  [83233, 29, 'Franck Dja Djédjé', 'RW', 'Ivory Coast', 23, null, ['LM', 'LW', 'ST']],
];

export const promotedFrance10: Readonly<Record<string, Row[]>> = {
  Brest: brest10, 'Arles-Avignon': arles10,
};

const roles = new Map<string, BakedPlayer['p'][]>();
export const promotedLoans10 = Object.entries(promotedFrance10).flatMap(([club, rows]) =>
  rows.flatMap(([, , name, position, nation, age, , other, parent]) => {
    if (other?.length) roles.set(JSON.stringify(['era2010', club, name, position, 2010 - age, 0]), other);
    return parent ? [{ club, name, position, nation, age, other: other ?? [], parent, endDate: '2011-06-30' } as const] : [];
  }));

// The season boundary is a simulation date when the precise day is unknown.
export function loanTermNote10(name: string) {
  if (name === 'Jean-Alain Fanchone') return 'Season loan, no buy option. The exact return date is unknown.';
  if (name === 'Loïc Abenzoar' || name === 'Johnathan') return 'Back after the season in this save. The exact return date is unknown.';
}

export const martialPurchase10 = 'Brest bought him in a separate deal the following summer.';

export function promotedNote10(name: string) {
  if (name === 'Johan Martial') return 'Back to Bastia on 30 June. ' + martialPurchase10;
  if (name === 'Angelos Basinas') return 'He played into October before retiring. His career can play out differently here.';
  return loanTermNote10(name) ?? (promotedLoans10.some(l => l.name === name) ? 'Loan ends on 30 June.' : undefined);
}

export function promotedEstimates10(club: string) {
  if (!Object.prototype.hasOwnProperty.call(promotedFrance10, club)) return;
  return promotedFrance10[club].filter(row => typeof row[6] === 'number' || row[0] === 828).map(row => row[2]);
}

export function promotedRoles10(club: string, years: number, p: {
  name: string; position: string; age: number; worldRosterKey?: string; generated?: boolean; isYouth?: boolean;
}) {
  if (p.generated || p.isYouth) return;
  return roles.get(p.worldRosterKey ?? JSON.stringify(['era2010', club, p.name, p.position, 2010 + years - p.age, 0]));
}

export function withPromotedFrance10(base: Record<string, BakedPlayer[]>) {
  const result = { ...base };
  for (const [club, rows] of Object.entries(promotedFrance10)) {
    result[club] = openingPlayers10(base, club, rows).sort((a, b) => b.v - a.v);
  }
  return result;
}
