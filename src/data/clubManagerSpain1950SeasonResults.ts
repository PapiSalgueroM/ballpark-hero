import { SPAIN_1950_LEAGUE_CALENDAR } from './clubManagerSpain1950Calendar';
import { SPAIN_1950_OPENING_RESULTS } from './clubManagerSpain1950OpeningResults';

type Score = readonly [homeGoals: number, awayGoals: number];

// One row per played-date group, with scores in the calendar's fixture order.
// https://www.rsssf.org/tabless/spanhist4959.html#5051
// https://www.futbol-regional.es/competicion.php?com=10019&modo=completo
// https://www.lefigaro.fr/sports/football/liga/calendrier-resultats/1950-1951
const scoresByMatchday: readonly (readonly Score[])[] = [
  SPAIN_1950_OPENING_RESULTS.map(({ homeGoals, awayGoals }) => [homeGoals, awayGoals]), // Round 1
  [[6, 4], [3, 6], [4, 1], [4, 2], [6, 2], [9, 0], [2, 2], [6, 2]], // Round 2
  [[2, 2], [1, 1], [4, 0], [4, 1], [2, 1], [5, 4], [1, 1], [7, 2]], // Round 3
  [[3, 2], [3, 3], [1, 0], [3, 0], [4, 2], [5, 3], [2, 0], [3, 2]], // Round 4
  [[1, 2], [9, 1], [9, 4], [4, 2], [4, 1], [1, 4], [1, 6], [2, 1]], // Round 5
  [[1, 0], [4, 0], [0, 2], [2, 1], [2, 4], [5, 1], [7, 0], [4, 1]], // Round 6
  [[4, 1], [1, 2], [3, 0], [4, 2], [2, 1], [5, 0], [0, 2], [6, 1]], // Round 7
  [[2, 2], [0, 1], [0, 0], [4, 3], [3, 0], [3, 3], [0, 3], [3, 1]], // Round 8
  [[2, 1], [1, 0], [0, 0], [2, 2], [2, 5], [4, 0], [10, 1], [6, 0]], // Round 9
  [[2, 2], [2, 0], [3, 2], [7, 0], [3, 6], [3, 1], [4, 5], [0, 1]], // Round 10
  [[2, 1], [4, 3], [3, 2], [2, 5], [3, 2], [10, 0], [7, 1], [2, 2]], // Round 11
  [[3, 1], [3, 1], [5, 0], [2, 1], [2, 0], [3, 4], [0, 1], [0, 3]], // Round 12
  [[2, 0], [3, 1], [1, 0], [0, 1], [3, 2], [5, 1], [1, 1], [4, 1]], // Round 13
  [[4, 1], [4, 1], [1, 1], [3, 3], [2, 2], [1, 0], [3, 0], [1, 0]], // Round 14
  [[2, 1], [3, 0], [5, 1], [5, 1], [0, 1], [2, 0], [2, 1], [4, 3]], // Round 15
  [[2, 0], [3, 2], [2, 0], [3, 1], [4, 0], [0, 2], [7, 1], [3, 1]], // Round 16
  [[3, 0], [5, 1], [4, 0], [0, 1], [0, 2], [2, 5], [3, 2], [7, 2]], // Round 17
  [[1, 3], [4, 2], [2, 2], [1, 2], [2, 0], [8, 0], [3, 0], [4, 1]], // Round 18
  [[2, 1], [7, 0], [3, 1], [3, 0], [2, 2], [4, 1], [1, 0], [2, 1]], // Round 19
  [[4, 0], [1, 0], [4, 1], [2, 0], [3, 2], [3, 1], [4, 2]], // Round 20, 1951-01-28
  [[7, 0]], // Round 20, 1951-01-30
  [[3, 1], [2, 0], [3, 2], [3, 1], [5, 2], [1, 1], [2, 1], [1, 6]], // Round 21
  [[4, 1], [4, 1], [2, 1], [3, 2], [1, 0], [2, 1], [4, 1], [0, 3]], // Round 22
  [[2, 1], [3, 1], [4, 0], [1, 1], [7, 1], [4, 0], [1, 0], [6, 2]], // Round 23
  [[1, 0], [0, 0], [7, 0], [1, 1], [2, 2], [4, 0], [1, 0], [0, 1]], // Round 24
  [[3, 1], [0, 0], [1, 1], [2, 1], [4, 0], [4, 1], [5, 0], [4, 0]], // Round 25
  [[1, 2], [2, 1], [5, 2], [6, 0], [1, 0], [0, 3], [1, 1], [2, 0]], // Round 26
  [[7, 2], [2, 0], [1, 1], [0, 1], [2, 4], [7, 1], [8, 1], [3, 1]], // Round 27
  [[4, 2], [5, 1], [0, 1], [4, 1], [3, 2], [1, 2], [4, 0], [4, 0]], // Round 28
  [[6, 0], [4, 1], [2, 2], [0, 2], [2, 0], [3, 1], [5, 2], [3, 0]], // Round 29
  [[1, 4]], // Round 30, 1951-04-21
  [[3, 1], [1, 1], [0, 1], [4, 2], [4, 1], [1, 1], [2, 1]], // Round 30, 1951-04-22
];

export const SPAIN_1950_LEAGUE_RESULTS = scoresByMatchday.flatMap((scores, matchday) => {
  const { round, date, fixtures } = SPAIN_1950_LEAGUE_CALENDAR[matchday];
  return scores.map(([homeGoals, awayGoals], fixture) => ({
    round, date, ...fixtures[fixture], homeGoals, awayGoals,
  }));
});
