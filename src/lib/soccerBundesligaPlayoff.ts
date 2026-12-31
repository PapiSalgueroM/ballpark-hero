import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerInternational';
import { settleSurvivalTie as settleGermanPlayoff, simulateSurvivalTie, type Score, type Result } from './soccerSurvivalTie';

export { settleGermanPlayoff };
export { survivalAggregate as germanAggregate } from './soccerSurvivalTie';

// Both scores are home team first. The challenger hosts leg two and
// the shootout. Sources and name crosswalk in docs/SOCCER-ACCEPTANCE.md.
const results: readonly Result[] = [
  [2008, 'Energie Cottbus', 'Nurnberg', [0, 3], [2, 0]],
  [2009, 'Nurnberg', 'Augsburg', [1, 0], [0, 2]],
  [2010, 'Gladbach', 'Bochum', [1, 0], [1, 1]],
  [2011, 'Hertha Berlin', 'Fortuna Düsseldorf', [1, 2], [2, 2]],
  [2012, 'Hoffenheim', 'Kaiserslautern', [3, 1], [1, 2]],
  [2013, 'Hamburg', 'Greuther Fürth', [0, 0], [1, 1]],
  [2014, 'Hamburg', 'Karlsruhe', [1, 1], [1, 2], true],
  [2015, 'Frankfurt', 'Nurnberg', [1, 1], [0, 1]],
  [2016, 'Wolfsburg', 'Braunschweig', [1, 0], [0, 1]],
  [2017, 'Wolfsburg', 'Holstein Kiel', [3, 1], [0, 1]],
  [2018, 'Stuttgart', 'Union Berlin', [2, 2], [0, 0]],
  [2019, 'Werder Bremen', 'Heidenheim', [0, 0], [2, 2]],
  [2020, 'Koln', 'Holstein Kiel', [0, 1], [1, 5]],
  [2021, 'Hertha Berlin', 'Hamburg', [0, 1], [0, 2]],
  [2022, 'Stuttgart', 'Hamburg', [3, 0], [1, 3]],
  [2023, 'Bochum', 'Fortuna Düsseldorf', [0, 3], [0, 3], true, [5, 6]],
  [2024, 'Heidenheim', 'Elversberg', [2, 2], [1, 2]],
  [2025, 'Wolfsburg', 'Paderborn', [0, 0], [2, 1], true],
];

export function recordedGermanPlayoff(year: number) {
  const row = results.find(result => result[0] === year);
  return row ? settleGermanPlayoff(row) : null;
}

// Only the second division representative comes from history. The saved
// league's edition and sixteenth place determine both new legs, even on reload.
export function drawGermanPlayoff(year: number, first: string, edition: string) {
  const row = results.find(result => result[0] === year);
  if (!row || !first || !edition || first === row[2]) return null;
  const second = row[2];
  const rng = keyedRng(JSON.stringify(['bundesliga-playoff-1', edition, year, first, second]));
  const leg1: Score = [poissonGoals(1.65, rng), poissonGoals(1.05, rng)];
  const leg2: [number, number] = [poissonGoals(1.35, rng), poissonGoals(1.35, rng)];
  const extraGoals: Score = [poissonGoals(0.45, rng), poissonGoals(0.45, rng)];
  return { leg1, leg2, extraGoals, second, rng };
}

export function simulateGermanPlayoff(year: number, first: string, edition: string) {
  const draw = drawGermanPlayoff(year, first, edition);
  return draw && simulateSurvivalTie(year, first, draw);
}
