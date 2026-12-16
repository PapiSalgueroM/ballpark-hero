import { f1HLDrivers, type F1HLDriver } from '@/data/f1HLDrivers';
import { keyedRng } from '@/lib/keyedRng';
import { shuffled } from '@/lib/keyedShuffle';

type Clue = { label: string; fits: (driver: F1HLDriver) => boolean };

export const F1_BINGO_CLUES: readonly Clue[] = [
  { label: 'World champion', fits: d => d.titles >= 1 },
  { label: 'Exactly 1 title', fits: d => d.titles === 1 },
  { label: '2+ world titles', fits: d => d.titles >= 2 },
  { label: 'No world title', fits: d => d.titles === 0 },
  { label: '8 to 12 GP wins', fits: d => d.careerWins >= 8 && d.careerWins <= 12 },
  { label: '10 to 20 GP wins', fits: d => d.careerWins >= 10 && d.careerWins <= 20 },
  { label: '13 to 24 GP wins', fits: d => d.careerWins >= 13 && d.careerWins <= 24 },
  { label: '15+ GP wins', fits: d => d.careerWins >= 15 },
  { label: '20+ GP wins', fits: d => d.careerWins >= 20 },
  { label: '25+ GP wins', fits: d => d.careerWins >= 25 },
  { label: 'Champion with 20+ wins', fits: d => d.titles >= 1 && d.careerWins >= 20 },
];

export const F1_BINGO_FREE = 4;
export const F1_BINGO_STRIKES = 3;
const DECK_SIZE = 18;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6],
  [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
];

export interface F1BingoGame {
  clues: (Clue | null)[];
  deck: F1HLDriver[];
  marked: (string | null)[];
  next: number;
  strikes: number;
  feedback: string;
}

export function dealF1Bingo(seed: string): F1BingoGame {
  const rng = keyedRng(seed);
  const drivers = shuffled(f1HLDrivers.filter(driver => driver.careerWins >= 8), rng);
  const clues: (Clue | null)[] = [];
  const reserved = new Set<F1HLDriver>();
  for (const clue of shuffled(F1_BINGO_CLUES, rng)) {
    const witness = drivers.find(driver => !reserved.has(driver) && clue.fits(driver));
    if (!witness) continue;
    clues.push(clue);
    reserved.add(witness);
    if (clues.length === 8) break;
  }
  if (clues.length !== 8) throw new Error('F1 Bingo needs eight clues with distinct drivers');
  clues.splice(F1_BINGO_FREE, 0, null);
  const fillers = drivers.filter(driver => !reserved.has(driver)).slice(0, DECK_SIZE - reserved.size);
  return { clues, deck: shuffled([...reserved, ...fillers], rng), marked: Array(9).fill(null), next: 0, strikes: 0, feedback: '' };
}

export function f1BingoLine(game: F1BingoGame): number[] | undefined {
  return LINES.find(line => line.every(index => index === F1_BINGO_FREE || game.marked[index]));
}

export function f1BingoFinished(game: F1BingoGame): boolean {
  return Boolean(f1BingoLine(game)) || game.strikes >= F1_BINGO_STRIKES || game.next >= game.deck.length;
}

export function playF1Bingo(game: F1BingoGame, index: number | null): F1BingoGame {
  if (f1BingoFinished(game)) return game;
  const driver = game.deck[game.next];
  const next = game.next + 1;
  if (index === null) return { ...game, next, feedback: '' };
  const clue = game.clues[index];
  if (!clue || game.marked[index]) return game;
  if (!clue.fits(driver)) return { ...game, next, strikes: game.strikes + 1,
    feedback: `${driver.name} does not fit “${clue.label}”.` };
  return { ...game, next, marked: game.marked.map((name, at) => at === index ? driver.name : name),
    feedback: `${driver.name} fits “${clue.label}”.` };
}

export function f1BingoScore(game: F1BingoGame): number {
  return f1BingoLine(game) ? 100 : game.marked.filter(Boolean).length * 10;
}
