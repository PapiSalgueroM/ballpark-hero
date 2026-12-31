import type { BakedPlayer } from './clubManagerRosters';
import { gbpM, ratingOf, usdOfEur } from '../../scripts/lib/cmValueCurve.mjs';

// Premier League, 20 Oct 2020, Sheffield United's senior list and three U21s.
// https://www.premierleague.com/news/1869523
// Transfermarkt datasets v679, players and player_valuations, 13 Oct 2020.
// https://www.kaggle.com/datasets/davidcariboo/player-scores/versions/679
// Player ID, name, position, age on 1 January, value in thousands of euros,
// and citizenship for the new names absent from the original country index.
export const sheffield2020: ReadonlyArray<readonly [number, string, BakedPlayer['p'], number, number, string?]> = [
  [146690, 'George Baldock', 'RB', 26, 6500],
  [52495, 'Chris Basham', 'CB', 31, 3000, 'England'],
  [333014, 'Sander Berge', 'CDM', 21, 18000],
  [214928, 'Kean Bryan', 'CB', 23, 250, 'England'],
  [341317, 'Oliver Burke', 'ST', 22, 5500],
  [121324, 'John Egan', 'CB', 27, 13000, 'Ireland'],
  [54383, 'John Fleck', 'CM', 28, 8000],
  [61697, 'Wes Foderingham', 'GK', 28, 400, 'England'],
  [13520, 'Phil Jagielka', 'CB', 37, 350, 'England'],
  [258885, 'Max Lowe', 'LB', 22, 3500, 'England'],
  [156941, 'John Lundstram', 'CDM', 25, 8000],
  [298477, 'Oli McBurnie', 'ST', 23, 15000],
  [35416, 'David McGoldrick', 'ST', 32, 2000, 'Ireland'],
  [291422, 'Lys Mousset', 'ST', 23, 14000],
  [73547, 'Oliver Norwood', 'CM', 28, 9000],
  [218087, 'Ben Osborn', 'CM', 25, 2000],
  [427568, 'Aaron Ramsdale', 'GK', 21, 16000, 'England'],
  [128909, 'Jack Robinson', 'CB', 26, 2000, 'England'],
  [57079, 'Jack Rodwell', 'CDM', 28, 1200, 'England'],
  [49542, 'Billy Sharp', 'ST', 33, 1000, 'England'],
  [85706, 'Enda Stevens', 'LB', 29, 5500],
  [288259, 'Michael Verrips', 'GK', 23, 800, 'Netherlands'],
  [392771, 'Ethan Ampadu', 'CDM', 19, 9000],
  [465717, 'Jayden Bogle', 'RB', 19, 6300, 'England'],
  [406560, 'Rhian Brewster', 'ST', 19, 15000, 'England'],
];

export function withSheffield2020(base: Record<string, BakedPlayer[]>) {
  const out = { ...base };
  const team = 'Sheffield United';
  const players: (BakedPlayer & { nation?: string })[] = sheffield2020.map(([, n, p, a, eur, nation]) => {
    const usd = usdOfEur(eur * 1000);
    return { n, p, a, ...(nation ? { nation } : {}), r: ratingOf(usd), v: gbpM(usd) };
  });
  const byValue = (a: BakedPlayer, b: BakedPlayer) => b.v - a.v;
  out[team] = players.sort(byValue);
  out['RB Leipzig'] = base['RB Leipzig'].filter(p => p.n !== 'Ethan Ampadu');
  out['Alavés'] = base['Alavés'].filter(p => p.n !== 'Oliver Burke');
  // The same list registers these two at their new clubs. Keep the existing
  // market rows. The three other departures lack a Premier League registration.
  for (const [name, club] of [['Dean Henderson', 'Manchester United'], ['Callum Robinson', 'West Brom']]) {
    const player = base[team].find(p => p.n === name);
    if (player && !base[club].some(p => p.n === name)) out[club] = [...base[club], player].sort(byValue);
  }
  return out;
}
