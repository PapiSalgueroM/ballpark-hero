import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// September 2005 snapshot. BDFutbol IDs distinguish teammates and reused shirts.
// See scripts/qa/clubManagerLigue12005.py for sources and excluded winter arrivals.
export const FRANCE_2005 = 20050919;
export const ajaccio05 = [
  { bdf: 6114, shirt: 1, name: 'Stéphane Porato', position: 'GK', nation: 'France', age: 31, retained: true },
  { bdf: 84649, shirt: 4, name: 'Antônio Carlos', position: 'CB', nation: 'Brazil', age: 21, retained: true },
  { bdf: 83818, shirt: 5, name: 'Martial Robin', position: 'LM', nation: 'France', age: 27, retained: true, other: ['LB'] },
  { bdf: 84237, shirt: 6, name: 'Ferrugem', position: 'CDM', nation: 'Brazil', age: 24, retained: true },
  { bdf: 82719, shirt: 7, name: 'Romain Rocchi', position: 'CDM', nation: 'France', age: 23, retained: true },
  { bdf: 83864, shirt: 8, name: 'Rafik Saïfi', position: 'ST', nation: 'Algeria', age: 29, estimatedGbpM: 1.5 },
  { bdf: 84659, shirt: 9, name: 'Lucas Pereira', position: 'ST', nation: 'Brazil', age: 22, retained: true },
  { bdf: 84653, shirt: 10, name: 'Marcelo de Faria', position: 'CM', nation: 'Brazil', age: 25, estimatedGbpM: 0.8, other: ['ST'] },
  { bdf: 84658, shirt: 11, name: 'Mathieu Scarpelli', position: 'ST', nation: 'France', age: 23, estimatedGbpM: 0.4 },
  { bdf: 84655, shirt: 12, name: 'Jean-Jacques Mandrichi', position: 'ST', nation: 'France', age: 20, estimatedGbpM: 0.4 },
  { bdf: 904, shirt: 13, name: 'Frédéric Danjou', position: 'CB', nation: 'France', age: 30, estimatedGbpM: 0.8 },
  { bdf: 2531, shirt: 14, name: 'Stéphane Ziani', position: 'CAM', nation: 'France', age: 33, estimatedGbpM: 0.8 },
  { bdf: 83691, shirt: 15, name: 'Fabien Laurenti', position: 'RB', nation: 'France', age: 21, retained: true },
  { bdf: 84383, shirt: 16, name: 'Stéphane Trévisan', position: 'GK', nation: 'France', age: 31, retained: true },
  { bdf: 84657, shirt: 17, name: 'Laurent Merlin', position: 'CAM', nation: 'France', age: 20, estimatedGbpM: 0.4, other: ['ST'] },
  { bdf: 83657, shirt: 18, name: 'Nenad Džodić', position: 'CB', nation: 'Serbia & Montenegro', age: 27, estimatedGbpM: 0.8 },
  { bdf: 4560, shirt: 19, name: 'Kaba Diawara', position: 'ST', nation: 'Guinea', age: 29, estimatedGbpM: 1.5 },
  { bdf: 84373, shirt: 20, name: 'Christophe Bastien', position: 'RM', nation: 'France', age: 28, retained: true },
  { bdf: 83396, shirt: 21, name: 'Kamel Chafni', position: 'CAM', nation: 'Morocco', age: 22, priceEur: 50000 },
  { bdf: 90773, shirt: 22, name: 'Djamel Abdoun', position: 'RW', nation: 'Algeria', age: 18, retained: true },
  { bdf: 84650, shirt: 23, name: 'Franklin Anzité', position: 'CB', nation: 'Central African Republic', age: 19, estimatedGbpM: 0.3 },
  { bdf: 84661, shirt: 24, name: 'Giany Joinville', position: 'CB', nation: 'France', age: 20, estimatedGbpM: 0.3 },
  { bdf: 83659, shirt: 25, name: 'Xavier Collin', position: 'LB', nation: 'France', age: 30, retained: true },
  { bdf: 84651, shirt: 27, name: 'Daouda Jabi', position: 'RB', nation: 'Guinea', age: 23, retained: true, parent: 'Lens' },
  { bdf: 150, shirt: 28, name: 'André Luiz', position: 'CAM', nation: 'Brazil', age: 30, retained: true },
  { bdf: 84660, shirt: 29, name: 'Xavier Bécas', position: 'CAM', nation: 'France', age: 25, estimatedGbpM: 0.4, other: ['ST'] },
  { bdf: 84654, shirt: 30, name: 'Florian Lucchini', position: 'GK', nation: 'France', age: 23, estimatedGbpM: 0.4 },
  { bdf: 82946, shirt: 34, name: 'Jean-Baptiste Pierazzi', position: 'CM', nation: 'France', age: 19, estimatedGbpM: 0.3 },
] as const;

export const leMans05 = [
  { bdf: 97090, shirt: 2, name: 'Luigi Lavecchia', position: 'RM', nation: 'Italy', age: 23, estimatedGbpM: 0.8, parent: 'Juventus' },
  { bdf: 84610, shirt: 3, name: 'Arnaud Lisembart', position: 'RB', nation: 'France', age: 20, estimatedGbpM: 0.3 },
  { bdf: 84606, shirt: 4, name: "Bertrand N'Dzomo", position: 'CDM', nation: 'France', age: 19, estimatedGbpM: 0.3 },
  { bdf: 83798, shirt: 5, name: 'Frédéric Thomas', position: 'CM', nation: 'France', age: 24, estimatedGbpM: 1.5 },
  { bdf: 83893, shirt: 6, name: 'Olivier Thomas', position: 'LB', nation: 'France', age: 30, retained: true },
  { bdf: 83767, shirt: 7, name: 'Yohan Hautcoeur', position: 'CM', nation: 'France', age: 23, retained: true },
  { bdf: 84607, shirt: 8, name: 'Désiré Périatambée', position: 'CDM', nation: 'Mauritius', age: 29, estimatedGbpM: 0.8 },
  { bdf: 82576, shirt: 9, name: 'Ismaël Bangoura', position: 'ST', nation: 'Guinea', age: 19, estimatedGbpM: 0.8 },
  { bdf: 8463, shirt: 11, name: 'Romaric', position: 'CDM', nation: 'Ivory Coast', age: 21, retained: true },
  { bdf: 84609, shirt: 13, name: 'Sébastien Gormond', position: 'CDM', nation: 'France', age: 22, estimatedGbpM: 0.4 },
  { bdf: 84312, shirt: 14, name: 'Chiguy Lucau', position: 'RW', nation: 'DR Congo', age: 20, retained: true, other: ['ST'] },
  { bdf: 82862, shirt: 15, name: 'Grégory Cerdan', position: 'CB', nation: 'France', age: 22, priceEur: 50000 },
  { bdf: 83806, shirt: 16, name: 'Rodolphe Roche', position: 'GK', nation: 'France', age: 25, estimatedGbpM: 0.4 },
  { bdf: 83603, shirt: 17, name: 'James Fanchone', position: 'RW', nation: 'France', age: 24, retained: true },
  { bdf: 20103, shirt: 18, name: 'Túlio de Melo', position: 'ST', nation: 'Brazil', age: 19, retained: true },
  { bdf: 83303, shirt: 19, name: 'Yoann Poulard', position: 'CB', nation: 'France', age: 28, priceEur: 250000 },
  { bdf: 82935, shirt: 20, name: 'Laurent Bonnart', position: 'RB', nation: 'France', age: 25, estimatedGbpM: 1.5, other: ['LB'] },
  { bdf: 82729, shirt: 21, name: 'Jérémy Choplin', position: 'CB', nation: 'France', age: 19, estimatedGbpM: 0.4 },
  { bdf: 83539, shirt: 22, name: 'Daisuke Matsui', position: 'LM', nation: 'Japan', age: 23, retained: true },
  { bdf: 84199, shirt: 23, name: 'Clément Pinault', position: 'CB', nation: 'France', age: 19, estimatedGbpM: 0.4 },
  { bdf: 84313, shirt: 24, name: 'Yannick Fischer', position: 'CB', nation: 'France', age: 30, retained: true },
  { bdf: 82395, shirt: 25, name: 'Marko Baša', position: 'CB', nation: 'Serbia & Montenegro', age: 22, priceEur: 50000 },
  { bdf: 84200, shirt: 26, name: 'Martin Douillard', position: 'LW', nation: 'France', age: 19, estimatedGbpM: 0.4 },
  { bdf: 96723, shirt: 28, name: 'Davide Chiumiento', position: 'CAM', nation: 'Switzerland', age: 20, retained: true, other: ['ST'], parent: 'Juventus' },
  { bdf: 84608, shirt: 29, name: 'Edo', position: 'ST', nation: 'Nigeria', age: 20, estimatedGbpM: 0.4 },
  { bdf: 82897, shirt: 30, name: 'Yohann Pelé', position: 'GK', nation: 'France', age: 22, priceEur: 50000 },
  { bdf: 83481, shirt: 33, name: 'Guillaume Loriot', position: 'CM', nation: 'France', age: 18, estimatedGbpM: 0.3 },
] as const;

const registrations = { 'AC Ajaccio': ajaccio05, 'Le Mans': leMans05 };
type Club = keyof typeof registrations;
export function franceEstimates05(club: Club) {
  return registrations[club].filter(row => 'estimatedGbpM' in row).map(row => row.name);
}

function borrowed(club: Club) {
  return registrations[club].flatMap(row => 'parent' in row ? [{
    name: row.name, position: row.position, age: row.age, nation: row.nation,
    parent: row.parent, club, other: 'other' in row ? row.other : [],
    endDate: '2006-06-30',
  } as const] : []);
}
export const franceLoans05 = [...borrowed('AC Ajaccio'), ...borrowed('Le Mans')];

export function withFrance05(base: Record<string, BakedPlayer[]>) {
  function squad(club: Club): BakedPlayer[] {
    return registrations[club].map(row => {
      const { name: n, age: a, position: p, nation } = row;
      if ('retained' in row) {
        const previous = base[club].filter(player => player.n === n && player.a === a);
        if (previous.length !== 1) throw new Error('Check the 2005 registration for ' + n);
        return { ...previous[0], n, p, nation };
      }
      const usd = 'priceEur' in row ? usdOfEur(row.priceEur) : row.estimatedGbpM * 1e6 / .75;
      return { n, p, a, nation, r: ratingOf(usd), v: gbpM(usd, 'priceEur' in row ? 5 : 1) };
    }).sort((a, b) => b.v - a.v);
  }
  return { ...base, 'AC Ajaccio': squad('AC Ajaccio'), 'Le Mans': squad('Le Mans') };
}

const cover = new Map(Object.entries(registrations).flatMap(([club, players]) => players.flatMap(row => 'other' in row
  ? [[JSON.stringify(['era2005', club, row.name, row.position, 2005 - row.age, 0]), row.other] as const]
  : [])));
export function franceRoles05(club: string, years: number, player: {
  name: string; age: number; position: string; generated?: boolean; worldRosterKey?: string;
}) {
  if (player.generated || (!player.worldRosterKey && club !== 'AC Ajaccio' && club !== 'Le Mans')) return;
  return cover.get(player.worldRosterKey ?? JSON.stringify(['era2005', club, player.name, player.position, 2005 + years - player.age, 0]));
}
