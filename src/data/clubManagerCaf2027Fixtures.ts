// The October CAF draw puts these clubs in their published group positions.
// https://www.cafonline.com/caf-champions-league/news/zamalek-mc-alger-and-tunisian-rivals-collide-as-totalenergies-caf-champions-league-group-stage-draw-delivers-blockbuster-clashes/
export const CAF_2027_GROUPS = {
  A: ['Espérance Sportive de Tunis', 'Petro Atlético', 'FC Nouadhibou', 'Wiliete SC'],
  B: ['Zamalek SC', 'Young Africans', 'MC Alger', 'Club Africain'],
  C: ['RS Berkane', 'Simba SC', 'Orlando Pirates', 'Colombe Sportive'],
  D: ['Pyramids FC', 'Al Hilal Omdurman', 'Horoya AC', 'MAS de Fès'],
} as const;

export type Caf2027Group = keyof typeof CAF_2027_GROUPS;
export type Caf2027Club = (typeof CAF_2027_GROUPS)[Caf2027Group][number];

export interface Caf2027Window {
  start: string;
  end: string;
}

interface Caf2027GroupRound extends Caf2027Window {
  pairings: readonly (readonly [homePosition: number, awayPosition: number])[];
  days?: Record<Caf2027Group, readonly [firstDay: number, secondDay: number]>;
}

// CAF published the windows and the first two rounds' days. SuperSport and
// Flashscore agree on the third round. January fixtures still have windows.
// https://www.cafonline.com/news/caf-announces-match-calendar-for-totalenergies-caf-champions-league-2026-27-and-totalenergies-caf-confederation-cup-2026-27-seasons
// https://mobi.supersport.com/football/tour/117dffb0-f4de-4703-bb88-7cbeece0de93/fixtures
const rounds: Caf2027GroupRound[] = [
  { start: '2026-11-27', end: '2026-11-29', pairings: [[0, 3], [1, 2]], days: { A: [28, 29], B: [28, 28], C: [28, 29], D: [28, 29] } },
  { start: '2026-12-04', end: '2026-12-06', pairings: [[2, 0], [3, 1]], days: { A: [6, 6], B: [4, 5], C: [5, 6], D: [6, 5] } },
  { start: '2026-12-18', end: '2026-12-20', pairings: [[3, 2], [0, 1]], days: { A: [20, 18], B: [19, 19], C: [20, 19], D: [19, 18] } },
  { start: '2027-01-08', end: '2027-01-10', pairings: [[2, 3], [1, 0]] },
  { start: '2027-01-15', end: '2027-01-17', pairings: [[3, 0], [2, 1]] },
  { start: '2027-01-22', end: '2027-01-24', pairings: [[0, 2], [1, 3]] },
];

export interface Caf2027GroupFixture extends Caf2027Window {
  group: Caf2027Group;
  round: number;
  home: Caf2027Club;
  away: Caf2027Club;
}

export const CAF_2027_GROUP_FIXTURES = rounds.flatMap(({ start, end, pairings, days }, index) =>
  (Object.keys(CAF_2027_GROUPS) as Caf2027Group[]).flatMap(group => pairings.map(([home, away], slot): Caf2027GroupFixture => {
    const exact = days && `${start.slice(0, 8)}${String(days[group][slot]).padStart(2, '0')}`;
    return { group, round: index + 1, home: CAF_2027_GROUPS[group][home], away: CAF_2027_GROUPS[group][away], start: exact ?? start, end: exact ?? end };
  })));

const finalWindow = { start: '2027-05-09', end: '2027-05-31' };

export const CAF_2027_KNOCKOUT_WINDOWS = {
  'Quarter-final': [{ start: '2027-02-26', end: '2027-02-28' }, { start: '2027-03-05', end: '2027-03-07' }],
  'Semi-final': [{ start: '2027-04-09', end: '2027-04-11' }, { start: '2027-04-16', end: '2027-04-18' }],
  Final: [finalWindow, finalWindow],
} as const;

export const CAF_2027_FINAL_WINDOW = finalWindow;
