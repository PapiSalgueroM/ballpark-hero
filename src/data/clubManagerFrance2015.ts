import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// New starts only. player-scores v679 joined by match club and player ID.
// A missing quote date marks a peer estimate. See scripts/qa/clubManagerLigue12015.py.
export const FRANCE_2015 = 20150903;
type Position = BakedPlayer['p'];
type Row15 = readonly [id: number, shirt: number, name: string, position: Position,
  nation: string, age: number, quote: string | null, euros: number, roles: readonly Position[], parent?: string];

export const france15: Readonly<Record<string, readonly Row15[]>> = {
  'GFC Ajaccio': [
    [148597, 1, 'Clément Maury', 'GK', 'France', 29, '2015-06-06', 600000, []],
    [220878, 3, 'Issiaga Sylla', 'LB', 'Guinea', 21, '2015-06-06', 1500000, ['LM', 'RB'], 'Toulouse'],
    [216508, 4, 'Rodéric Filippi', 'CB', 'France', 25, '2015-06-06', 500000, []],
    [5339, 5, 'Jérémie Bréchet', 'CB', 'France', 35, '2015-06-06', 250000, []],
    [23918, 6, 'David Ducourtioux', 'RB', 'France', 36, '2015-06-06', 250000, ['CDM', 'CM', 'RM', 'RW']],
    [198473, 7, 'Kevin Mayi', 'ST', 'Gabon', 21, '2015-06-06', 800000, ['LW', 'RW']],
    [39893, 8, 'Jérôme Le Moigne', 'CDM', 'France', 31, '2015-06-06', 500000, ['CM']],
    [231941, 9, 'Khalid Boutaïb', 'ST', 'Morocco', 27, '2015-06-06', 400000, ['CAM', 'LW', 'RW']],
    [138949, 10, 'Mohamed Larbi', 'CAM', 'Tunisia', 27, '2015-06-06', 600000, ['CM', 'LM']],
    [77740, 13, 'Alassane Touré', 'RB', 'France', 25, '2015-06-06', 300000, ['RM']],
    [4796, 15, 'Kader Mangane', 'CB', 'Senegal', 31, '2015-06-25', 300000, ['CDM']],
    [203540, 18, 'Amos Youga', 'CDM', 'Central African Republic', 22, '2015-06-06', 800000, ['CM']],
    [106181, 19, 'Jacques Zoua', 'ST', 'Cameroon', 23, '2015-06-25', 1500000, ['LW', 'RW']],
    [103054, 20, 'Louis Poggi', 'RM', 'France', 30, '2015-06-06', 250000, ['CDM', 'CM', 'RW']],
    [282900, 21, 'Pablo Martínez', 'CB', 'France', 25, '2015-06-06', 500000, ['LB']],
    [43942, 22, 'Issiar Dia', 'RW', 'Senegal', 27, '2013-04-17', 2000000, ['LW', 'RM', 'ST']],
    [143039, 23, 'Damjan Djokovic', 'CDM', 'Croatia', 24, '2015-06-29', 650000, ['CM', 'LM', 'RM']],
    [111494, 24, 'John Tshibumbu', 'ST', 'DR Congo', 25, '2015-06-06', 300000, ['CF', 'LW', 'RW']],
    [5521, 28, 'Grégory Pujol', 'ST', 'France', 34, '2015-06-06', 250000, ['LW', 'RW']],
    [89450, 29, 'Alexandre Coeff', 'CB', 'France', 22, '2015-01-08', 600000, ['RB', 'RM'], 'Udinese'],
    [63226, 30, 'Jules Goda', 'GK', 'Cameroon', 25, '2015-06-06', 150000, []],
  ],
  'Angers': [
    [12029, 1, 'Ludovic Butelle', 'GK', 'France', 31, '2015-06-06', 1000000, []],
    [111163, 2, 'Gaël Angoula', 'RB', 'France', 32, '2015-06-06', 250000, []],
    [57358, 3, 'Arnold Bouka Moutou', 'LB', 'Congo', 26, '2015-06-06', 600000, ['CM', 'LM', 'LW']],
    [18934, 5, 'Thomas Mangani', 'CM', 'France', 27, '2015-06-06', 1000000, ['CDM']],
    [18298, 7, 'Olivier Auriac', 'CDM', 'France', 31, '2015-06-06', 250000, ['CM']],
    [57216, 8, 'Ismaël Traoré', 'CB', "Cote d'Ivoire", 28, '2015-06-06', 800000, []],
    [60588, 9, 'Abdoul Camara', 'LW', 'Guinea', 24, '2015-06-06', 1250000, ['LM', 'RW']],
    [54933, 10, 'Gilles Sunu', 'RW', 'Togo', 23, '2015-06-06', 1250000, ['LW', 'RM', 'ST']],
    [126704, 11, 'Slimane Sissoko', 'ST', 'France', 23, '2011-07-20', 50000, []],
    [225055, 12, 'Jean-Pierre Nsame', 'ST', 'Cameroon', 21, '2013-05-30', 300000, []],
    [134712, 14, 'Billy Ketkeophomphone', 'ST', 'Laos', 24, '2015-06-06', 800000, ['LM', 'LW', 'RM', 'RW']],
    [214532, 15, 'Pierrick Capelle', 'CM', 'France', 27, '2015-06-06', 400000, ['LM', 'LW', 'RW']],
    [282058, 17, "Cheikh N'Doye", 'CM', 'Senegal', 28, '2015-06-06', 1000000, []],
    [378630, 19, 'Mathias Serin', 'CAM', 'France', 23, '2015-07-07', 100000, []],
    [31069, 20, 'Charles Diers', 'CM', 'France', 33, '2015-06-06', 250000, ['LW']],
    [92385, 21, 'Yoann Andreu', 'LB', 'France', 25, '2015-06-06', 800000, ['RB']],
    [33337, 22, 'Goran Karanovic', 'ST', 'Switzerland', 27, '2015-06-18', 750000, []],
    [57467, 24, 'Romain Thomas', 'CB', 'France', 26, '2015-06-06', 1500000, []],
    [126924, 26, "Guy N'Gosso", 'CM', 'Cameroon', 29, '2015-06-06', 250000, []],
    [139286, 27, 'Férébory Doré', 'ST', 'Congo', 25, '2015-06-01', 600000, ['CAM', 'RW']],
    [204198, 28, 'Romain Saïss', 'CB', 'Morocco', 24, '2015-06-06', 500000, ['CDM']],
    [83132, 29, 'Vincent Manceau', 'RB', 'France', 25, '2015-06-06', 600000, ['LB']],
    [93730, 30, 'Alexandre Letellier', 'GK', 'France', 24, '2015-06-06', 300000, []],
  ],
  'Nantes': [
    [18940, 1, 'Rémy Riou', 'GK', 'France', 27, '2015-06-06', 3000000, []],
    [66052, 3, 'Ermir Lenjani', 'LB', 'Albania', 25, '2015-06-06', 1000000, ['LM'], 'Rennes'],
    [55237, 4, 'Oswaldo Vizcarrondo', 'CB', 'Venezuela', 30, '2015-06-06', 2500000, []],
    [12149, 5, 'Lorik Cana', 'CB', 'Albania', 31, '2015-07-01', 1300000, []],
    [51283, 6, 'Rémi Gomis', 'CDM', 'Senegal', 30, '2015-06-06', 1000000, ['CB']],
    [111783, 7, 'Alejandro Bedoya', 'CM', 'United States', 27, '2015-06-06', 2500000, ['CAM', 'CF', 'RM', 'RW']],
    [215977, 8, 'Adrien Thomasson', 'CM', 'France', 21, '2015-06-06', 1000000, ['CDM', 'LM', 'LW', 'RM', 'RW']],
    [52246, 9, 'Kolbeinn Sigthórsson', 'ST', 'Iceland', 24, '2015-07-01', 3500000, []],
    [276255, 10, 'Yacine Bammou', 'ST', 'Morocco', 23, '2015-06-06', 1500000, ['CAM', 'CF']],
    [229853, 12, 'Birama Touré', 'CDM', 'Mali', 22, '2015-06-06', 1500000, []],
    [66398, 13, 'Wilfried Moimbé', 'LB', 'France', 26, '2015-06-06', 1000000, ['LM']],
    [135492, 14, 'Youssouf Sabaly', 'RB', 'Senegal', 21, '2015-06-06', 2500000, ['LB'], 'PSG'],
    [236400, 15, 'Léo Dubois', 'RB', 'France', 20, '2015-06-06', 150000, ['LB']],
    [247300, 17, 'Anthony Walongwa', 'CB', 'DR Congo', 21, '2014-08-07', 150000, []],
    [57372, 18, 'Lucas Deaux', 'CDM', 'France', 26, '2015-06-06', 3000000, ['CB']],
    [181382, 19, 'Abdoulaye Touré', 'CDM', 'Guinea', 20, '2015-01-14', 150000, []],
    [227240, 20, 'Jules Iloki', 'RM', 'France', 22, null, 150000, ['RW']],
    [5544, 21, 'Johan Audel', 'LW', 'Martinique', 31, '2015-06-06', 500000, ['LM', 'RM', 'ST']],
    [190780, 22, 'Emiliano Sala', 'ST', 'Argentina', 24, '2015-06-06', 1500000, ['CF']],
    [174835, 23, 'Adryan', 'CAM', 'Brazil', 20, '2015-02-24', 2400000, ['LM', 'LW'], 'Flamengo'],
    [183031, 26, 'Koffi Djidji', 'CB', "Cote d'Ivoire", 22, '2015-06-06', 600000, []],
    [332889, 28, 'Valentin Rongier', 'CM', 'France', 20, '2015-06-06', 400000, ['CDM']],
    [127188, 30, 'Maxime Dupé', 'GK', 'France', 21, '2015-06-06', 600000, []],
  ],
};

export function frenchClub15(name: string) {
  return Object.prototype.hasOwnProperty.call(france15, name);
}

const roles15 = new Map<string, readonly Position[]>();
export const frenchLoans15 = Object.entries(france15).flatMap(([club, rows]) =>
  rows.flatMap(([id, , name, position, nation, age, , , other, parent]) => {
    if (other.length) roles15.set(JSON.stringify(['era2015', club, name, position, 2015 - age, 0]), other);
    // Coeff has a confirmed season loan but no precise day in either register.
    return parent ? [{ id, club, parent, name, position, nation, age, other, endDate: '2016-06-30' } as const] : [];
  }));

export function frenchRoles15(club: string, years: number, player: {
  name: string; position: string; age: number; generated?: boolean; isYouth?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || player.isYouth) return;
  return roles15.get(player.worldRosterKey ?? JSON.stringify(['era2015', club, player.name, player.position, 2015 + years - player.age, 0]));
}

export const coeffTerm15 = 'Back to Udinese after the season in this save. The exact return date is unknown.';

export function frenchDetails15(club: string, player: BakedPlayer) {
  const row = france15[club].find(r => r[2] === player.n);
  if (!row) return;
  const [id, , , , , , date, , , parent] = row;
  const older = date && date < '2015-01-01';
  return {
    parent, estimated: !date || !!older, value: player.v,
    note: id === 89450 ? coeffTerm15 : parent ? 'Loan ends on 30 June 2016.'
      : older ? 'Based on the last price available, from ' + date.slice(0, 4) + '.'
      : !date ? 'No price on file yet. Based on similar players at Nantes.' : undefined,
  };
}

export function withFrance15(base: Record<string, BakedPlayer[]>) {
  const result = { ...base };
  for (const [club, rows] of Object.entries(france15)) {
    result[club] = rows.map(([, , n, p, nation, a, , euros]) => {
      const usd = usdOfEur(euros);
      return { n, p, nation, a, r: ratingOf(usd), v: gbpM(usd) };
    }).sort((a, b) => b.v - a.v);
  }
  return result;
}
