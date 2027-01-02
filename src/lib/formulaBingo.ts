import { racingDrivers, type RacingDriver } from '@/data/formulaBingo';
import { shuffledRange } from '@/lib/dateUtils';
import { BOARD_SIZE, countCompletedLines, layoutGrid, START_LIVES } from '@/lib/playerBingo';
import { recallQuestions, type BingoEnd, type BingoTile } from '@/lib/playerBingoRecall';

export const FORMULA_KEY = 'player_bingo_formula_2025_v1';
export const PIT_STOPS = 2;

interface DriverTile extends BingoTile {
  test: (driver: RacingDriver) => boolean;
}

const tile = (id: string, label: string, test: DriverTile['test']): DriverTile => ({ id, label, test, icon: '🏁' });
export const driverTiles = [
  ...Array.from({ length: 8 }, (_, i) => {
    const year = 1950 + 10 * i;
    return tile('won' + year, 'Won in ' + year + 's', d => d.winYears.some(y => y >= year && y < year + 10));
  }),
  tile('two-eras', 'Won in 2+ decades', d => new Set(d.winYears.map(y => Math.floor(y / 10))).size >= 2),
  tile('eight', '8 or 9 wins', d => d.wins === 8 || d.wins === 9),
  tile('ten', '10 wins', d => d.wins === 10),
  tile('teens', '11 to 15 wins', d => d.wins >= 11 && d.wins <= 15),
  tile('twenty', '20+ wins', d => d.wins >= 20),
  tile('thirty', '30+ wins', d => d.wins >= 30),
  tile('winless-title', '10+ wins, no title', d => d.wins >= 10 && !d.titles.length),
  tile('peak3', 'Peak 3 or less', d => d.peak <= 3),
  tile('peak4', 'Peak 4', d => d.peak === 4),
  tile('peak5', 'Peak 5 or 6', d => d.peak === 5 || d.peak === 6),
  tile('peak7', 'Peak 7+', d => d.peak >= 7),
  tile('peak9', 'Peak 9+', d => d.peak >= 9),
  tile('early', '2 or 3 win years', d => d.winYears.length <= 3),
  tile('five', '5 win years', d => d.winYears.length === 5),
  tile('seven', '7+ win years', d => d.winYears.length >= 7),
  tile('ten-years', '10+ win years', d => d.winYears.length >= 10),
  tile('short', 'Under 10 years', d => d.seasons < 10),
  tile('long', '15+ years', d => d.seasons >= 15),
  tile('champion', 'Won title', d => d.titles.length > 0),
  tile('no-title', 'No title', d => !d.titles.length),
  tile('one', '1 title', d => d.titles.length === 1),
  tile('two', '2 titles', d => d.titles.length === 2),
  tile('three', '3+ titles', d => d.titles.length >= 3),
  tile('defend', 'Back to back titles', d => d.titles.some((y, i) => y === d.titles[i - 1] + 1)),
  tile('classic', 'Title by 1979', d => d.titles.some(y => y <= 1979)),
  tile('modern', 'Title in 2000s', d => d.titles.some(y => y >= 2000 && y < 2010)),
  tile('recent', 'Title since 2010', d => d.titles.some(y => y >= 2010)),
  tile('second', 'P2 once', d => d.second === 1),
  tile('near', 'P2 twice', d => d.second === 2),
  tile('three-p2', 'P2 3+ times', d => d.second >= 3),
  tile('no-p2', 'Never P2', d => d.second === 0),
  tile('third', 'Top 3 twice', d => d.topThree === 2),
  tile('six', 'Top 3 in 6+ years', d => d.topThree >= 6),
];

// Reserve a different driver for each accepted square. A greedy first fit
// can strand a scarce clue even when a previous driver could be reassigned.
function dealGrid(seed: number): DriverTile[] {
  const owner = new Map<RacingDriver, DriverTile>();
  function assign(clue: DriverTile, tried: Set<RacingDriver>): boolean {
    for (const driver of racingDrivers) {
      if (tried.has(driver) || !clue.test(driver)) continue;
      tried.add(driver);
      const previous = owner.get(driver);
      if (!previous || assign(previous, tried)) {
        owner.set(driver, clue);
        return true;
      }
    }
    return false;
  }

  const grid: DriverTile[] = [];
  for (const index of shuffledRange(driverTiles.length, 'formula-grid:' + seed)) {
    const clue = driverTiles[index];
    if (assign(clue, new Set())) grid.push(clue);
    if (grid.length === BOARD_SIZE) return grid;
  }
  throw new Error('Cannot deal a complete Formula board.');
}

export interface FormulaBoard {
  seed: number;
  tiles: DriverTile[];
  queue: RacingDriver[];
  locked: Record<string, string>;
  moves: string[];
  answers: string[];
  strikes: number;
  stops: number;
  lines: number;
  extended: boolean;
  choice: boolean;
  end: BingoEnd | null;
  feedback: { driver: RacingDriver; text: string } | null;
}

export function dealFormula(seed: number): FormulaBoard {
  return {
    seed, tiles: dealGrid(seed), queue: shuffledRange(racingDrivers.length, 'formula-deck:' + seed).map(i => racingDrivers[i]),
    locked: {}, moves: [], answers: [], strikes: 0, stops: 0, lines: 0,
    extended: false, choice: false, end: null, feedback: null,
  };
}

export const formulaScore = (run: FormulaBoard) => 100 * run.lines + (run.end === 'blackout' ? 500 : 0);

export function playFormula(run: FormulaBoard, move: string): FormulaBoard {
  if (run.end) return run;
  const next = { ...run, moves: [...run.moves, move] };
  if (move === 'finish') return { ...next, choice: false, end: 'banked' };
  if (run.choice) return move === 'extend' ? { ...next, choice: false, extended: true } : run;
  const [driver, ...rest] = run.queue;
  if (!driver) return run;
  if (move === 'pit') {
    if (run.stops >= PIT_STOPS || !rest.length) return run;
    return { ...next, queue: [...rest, driver], stops: run.stops + 1, feedback: null };
  }

  next.queue = rest;
  if (move === 'skip') {
    next.feedback = { driver, text: 'Skipped.' };
  } else {
    const clue = run.tiles.find(t => t.id === move);
    if (!clue || run.locked[move]) return run;
    if (clue.test(driver)) {
      next.locked = { ...run.locked, [move]: driver.name };
      const indexes = new Set<number>();
      layoutGrid(run.tiles).forEach((t, i) => { if (t && next.locked[t.id]) indexes.add(i); });
      next.lines = countCompletedLines(indexes);
      const points = (next.lines - run.lines) * 100;
      next.feedback = { driver, text: 'Matched ' + clue.label + '.' + (points ? ' +' + points + ' line points.' : '') };
      if (indexes.size === BOARD_SIZE) next.end = 'blackout';
      else if (!run.lines && next.lines && rest.length) next.choice = true;
    } else {
      next.strikes += 1;
      next.feedback = { driver, text: 'Strike on ' + clue.label + '.' };
      if (next.strikes >= START_LIVES + Number(run.extended)) next.end = 'strikes';
    }
  }
  if (!rest.length && !next.end) next.end = 'deck';
  return next;
}

export function formulaRecall(run: FormulaBoard, index: number, answer: string): FormulaBoard {
  if (!run.end || index !== run.answers.length) return run;
  const question = recallQuestions(run.tiles, run.locked)[index];
  return question?.options.includes(answer) ? { ...run, answers: [...run.answers, answer] } : run;
}

// Store player decisions only. A reload must regenerate the exact deck and
// legality of every move, including the first-line choice and limited stops.
export function encodeFormula({ seed, moves, answers }: FormulaBoard) {
  return JSON.stringify({ seed, moves, answers });
}

export function restoreFormula(raw: string | null): FormulaBoard | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const { seed, moves, answers } = JSON.parse(raw);
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Array.isArray(moves)
      || moves.length > racingDrivers.length + PIT_STOPS + 2 || !Array.isArray(answers) || answers.length > 3) return null;
    let run = dealFormula(seed);
    for (const move of moves) {
      const next = playFormula(run, move);
      if (next === run) return null;
      run = next;
    }
    for (const answer of answers) {
      const next = formulaRecall(run, run.answers.length, answer);
      if (next === run) return null;
      run = next;
    }
    return encodeFormula(run) === raw ? run : null;
  } catch { return null; }
}
