import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const SOCHAUX_2010 = 20100914;

// BDFutbol ID, shirt, name, opening role, country and age on 1 January.
// Null retains the previous edition's price. Pairs are player-scores IDs
// and pre-window euros. Tulasne had 52 minutes in 2009/10, no archived
// quote. Use the three young reserves with fewer than 90 minutes and
// matching €150k quotes. See scripts/qa/clubManagerLigue12010.py.
export const sochaux10: Row[] = [
  [82875, 1, 'Pierrick Cros', 'GK', 'France', 18, null],
  [83312, 2, 'Frédéric Duplus', 'RB', 'France', 19, [77829, 600000]],
  [9398, 4, 'Boukary Dramé', 'LB', 'Senegal', 24, null],
  [83236, 6, 'Kévin Anin', 'CM', 'France', 23, null, ['CDM', 'RM']],
  [83573, 7, 'Geoffrey Tulasne', 'LW', 'France', 21, [0, 150000]],
  [82876, 8, 'Carlão', 'CDM', 'Brazil', 23, [52893, 1400000], ['CB', 'CM', 'LM', 'RM']],
  [82494, 10, 'Ryad Boudebouz', 'CAM', 'Algeria', 19, null, ['CM', 'LM', 'RM', 'RW']],
  [82359, 11, 'Nicolas Maurice-Belay', 'LM', 'France', 24, null],
  [84057, 12, 'Brown Ideye', 'ST', 'Nigeria', 21, null],
  [1231, 13, 'Jérémie Bréchet', 'CB', 'France', 30, null],
  [82384, 14, 'Marvin Martin', 'CAM', 'France', 21, null],
  [95679, 15, 'Modibo Maïga', 'ST', 'Mali', 22, null],
  [83487, 16, 'Teddy Richert', 'GK', 'France', 35, null],
  [83574, 17, 'Maxime Josse', 'RB', 'France', 22, [33921, 500000]],
  [82887, 18, 'Cédric Bakambu', 'ST', 'France', 18, [127048, 150000]],
  [83274, 19, 'Jacques Faty', 'CB', 'Senegal', 25, null, ['RB']],
  [82886, 20, 'Édouard Butin', 'ST', 'France', 21, [74684, 900000]],
  [82899, 21, 'Vincent Nogueira', 'CM', 'France', 21, [56806, 1500000], ['CDM']],
  [83317, 22, 'Yassin Mikari', 'LB', 'Tunisia', 26, null],
  [82888, 23, 'David Sauget', 'LB', 'France', 30, null, ['RB', 'RM', 'RW']],
  [18020, 24, 'Damien Perquis', 'CB', 'France', 25, null, ['CDM', 'CM', 'RM']],
  [92187, 25, 'Vaclav Sverkos', 'ST', 'Czechia', 26, null],
  [82890, 27, 'Loïc Poujol', 'CDM', 'France', 20, [109039, 700000], ['LM']],
  [82898, 28, 'Rafaël Dias', 'CAM', 'Portugal', 18, [127053, 150000]],
  [82500, 29, 'Mathieu Peybernes', 'CB', 'France', 19, [111026, 150000]],
  [83369, 30, 'Matthieu Dreyer', 'GK', 'France', 20, null],
];

export const estimatesSochaux10 = sochaux10.filter(row => Array.isArray(row[6]) && !row[6][0]).map(row => row[2]);

const origin = (club: string, name: string, position: string, age: number) =>
  JSON.stringify(['era2010', club, name, position, 2010 - age, 0]);
const roles = new Map(sochaux10.flatMap(([, , name, position, , age, , extra]) =>
  extra ? [[origin('Sochaux', name, position, age), extra] as const] : []));

export function sochauxRoles10(club: string, years: number, p: {
  name: string; position: string; age: number; worldRosterKey?: string; generated?: boolean; isYouth?: boolean;
}) {
  if (p.generated || p.isYouth) return;
  return roles.get(p.worldRosterKey ?? origin(club, p.name, p.position, p.age - years));
}

export function withSochaux10(base: Record<string, BakedPlayer[]>) {
  return { ...base, Sochaux: openingPlayers10(base, 'Sochaux', sochaux10).sort((a, b) => b.v - a.v) };
}
