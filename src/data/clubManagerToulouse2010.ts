import type { BakedPlayer } from './clubManagerRosters';
import { openingPlayers10, type Row } from './clubManagerUdinese2010';

export const TOULOUSE_2010 = 20100915;
export const benYedder10 = { name: 'Wissam Ben Yedder', callUp: '2010-08-21', firstSquad: '2010-10-15' } as const;

// BDFutbol ID and shirt, age on 1 January. Null keeps the previous
// edition's fee. Pairs give the player-scores ID and euros. No opening
// quote for Ahamada or Regattin. Use the two young reserves with
// a €150k quote and at most 90 league minutes the year before.
export const toulouse10: Row[] = [
  [83416, 1, 'Mathieu Valverde', 'GK', 'France', 26, null],
  [82595, 2, 'Mohamed Fofana', 'CB', 'France', 24, null],
  [82403, 3, 'Daniel Congré', 'CB', 'France', 24, null, ['LB', 'RB']],
  [97754, 4, 'Mauro Cetto', 'CB', 'Argentina', 27, null],
  [83424, 5, 'Paulo Machado', 'CM', 'Portugal', 23, null, ['LM', 'RM', 'ST']],
  [82597, 6, 'Antoine Devaux', 'CM', 'France', 24, null, ['LM']],
  [402427, 7, 'Fodé Mansaré', 'LW', 'Guinea', 28, null, ['LM']],
  [82666, 8, 'Étienne Didot', 'CM', 'France', 26, null, ['LM', 'RM']],
  [83241, 9, 'Xavier Pentecôte', 'ST', 'France', 23, [33907, 1200000]],
  [83615, 10, 'Yannis Tafer', 'RM', 'France', 18, null, ['RW', 'ST'], 'Lyon'],
  [83611, 11, 'Federico Santander', 'ST', 'Paraguay', 18, [99180, 300000], ['LW'], 'Guaraní'],
  [82435, 12, "Cheikh M'Bengue", 'LB', 'France', 21, null],
  [82688, 14, 'Pantxi Sirieix', 'CM', 'France', 29, null],
  [82672, 16, 'Marc Vidal', 'GK', 'France', 18, [123160, 150000]],
  [92453, 18, 'Søren Larsen', 'ST', 'Denmark', 28, [24282, 1500000]],
  [16307, 21, 'Adrián Gunino', 'RB', 'Uruguay', 20, null, [], 'Danubio'],
  [95754, 22, 'Moussa Sissoko', 'CM', 'France', 20, null, ['LM', 'RM', 'RW', 'ST']],
  [95044, 25, 'Daniel Braaten', 'RW', 'Norway', 27, null, ['LW', 'RM', 'ST']],
  [82668, 26, 'Wissam Ben Yedder', 'ST', 'France', 19, [146854, 150000]],
  [82304, 27, 'Franck Tabanou', 'LB', 'France', 20, null, ['LM', 'ST']],
  [91017, 29, 'Étienne Capoue', 'CDM', 'France', 21, null, ['CB', 'CM']],
  [82897, 30, 'Yohann Pelé', 'GK', 'France', 27, null],
  [82673, 34, 'Adrien Regattin', 'RW', 'France', 18, [0, 150000]],
  [82681, 50, 'Ali Ahamada', 'GK', 'France', 18, [0, 150000]],
];

// Gunino's recorded return is to Danubio. The announcement names Boca.
// Use the return destination for settlement without claiming ownership.
export const toulouseLoans10 = toulouse10.flatMap(([, , name, position, nation, age, , other, parent]) =>
  parent ? [{ club: 'Toulouse', name, position, nation, age, other: other ?? [], parent, endDate: '2011-06-30' } as const] : []);

export function toulouseNote10(name: string) {
  if (name === 'Adrián Gunino') return 'Toulouse announced a loan with Boca Juniors. He returns to Danubio on 30 June. Ownership is unclear.';
  if (name === 'Federico Santander') return 'Loan ends on 30 June. A buy option was reported, but the price is unknown.';
  if (name === 'Yannis Tafer') return 'Back to Lyon on 30 June.';
  if (name === benYedder10.name) return 'Call him up from 21 August or wait for him to join on 15 October.';
  if (name === 'Yohann Pelé') return 'He missed the league season in real life. Fitness in your save can play out differently.';
}

export const estimatesToulouse10 = toulouse10.filter(row => Array.isArray(row[6]) && !row[6][0]).map(row => row[2]);

const origin = (club: string, name: string, position: string, age: number) =>
  JSON.stringify(['era2010', club, name, position, 2010 - age, 0]);
const roles = new Map(toulouse10.flatMap(([, , name, position, , age, , extra]) =>
  extra ? [[origin('Toulouse', name, position, age), extra] as const] : []));

export function toulouseRoles10(club: string, years: number, p: {
  name: string; position: string; age: number; worldRosterKey?: string; generated?: boolean; isYouth?: boolean;
}) {
  if (p.generated || p.isYouth) return;
  return roles.get(p.worldRosterKey ?? origin(club, p.name, p.position, p.age - years));
}

export function withToulouse10(base: Record<string, BakedPlayer[]>) {
  return { ...base, Toulouse: openingPlayers10(base, 'Toulouse', toulouse10).sort((a, b) => b.v - a.v) };
}
