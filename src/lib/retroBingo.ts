import { retro2005 } from '@/data/retroBingo2005';
import { shuffledRange } from '@/lib/dateUtils';
import { BOARD_SIZE, countCompletedLines, layoutGrid, START_LIVES } from '@/lib/playerBingo';
import { recallQuestions, type BingoEnd, type BingoTile } from '@/lib/playerBingoRecall';

export const RETRO_KEY = 'player_bingo_retro_2005_v1';
export const RETRO_DECK = 60;
export const SCOUTS = 3;
const positions = {
  GK: 'Goalkeeper', CB: 'Centre-back', RB: 'Right-back', LB: 'Left-back',
  CM: 'Central mid', CAM: 'Attacking mid', CDM: 'Defensive mid', LM: 'Left mid', RM: 'Right mid',
  LW: 'Left wing', RW: 'Right wing', CF: 'Centre forward', ST: 'Striker',
};
type Position = keyof typeof positions;

export const veterans = retro2005.map(([name, club, league, nation, code, age]) => {
  const role = positions[code as Position];
  if (!role) throw new Error('Unknown retro position ' + code);
  const unit = ['CB', 'LB', 'RB'].includes(code) ? 'defence'
    : ['ST', 'CF', 'LW', 'RW'].includes(code) ? 'attack' : code === 'GK' ? 'goal' : 'midfield';
  return { name, club, league, nation, code, role, unit, age };
});

export type Veteran = typeof veterans[number];
type Group = 'club' | 'nation' | 'league' | 'role' | 'pair';
interface Clue extends BingoTile {
  group: Group;
  test: (player: Veteran) => boolean;
}
const quotas = { club: 7, nation: 5, league: 3, role: 5, pair: 4 };
const icons = { club: '👕', nation: '🌐', league: '🏆', role: '⚽', pair: '◎' };
const units = { defence: 'Defender', midfield: 'Midfielder', attack: 'Forward' };

function buildClues(): Clue[] {
  const clues: Clue[] = [];
  const add = (group: Group, label: string, test: Clue['test']) => {
    if (veterans.filter(test).length < 5) return;
    clues.push({ id: group + '-' + clues.length, label, icon: icons[group], group, test });
  };
  for (const group of ['club', 'nation', 'league', 'role'] as const) {
    for (const field of new Set(veterans.map(p => p[group]))) add(group, field, p => p[group] === field);
  }
  for (const league of new Set(veterans.map(p => p.league))) {
    for (const [unit, label] of Object.entries(units)) {
      add('pair', league + ' · ' + label, p => p.league === league && p.unit === unit);
    }
  }
  return clues;
}

export const retroClues = buildClues();
const shuffle = <T>(list: T[], key: string) => shuffledRange(list.length, key).map(i => list[i]);

export interface RetroBoard {
  seed: number;
  practice: boolean;
  tiles: Clue[];
  deck: Veteran[];
  moves: string[];
  answers: string[];
  locked: Record<string, string>;
  history: { player: Veteran; tile?: Clue; matched: boolean; points: number }[];
  strikes: number;
  lines: number;
  choice: boolean;
  extended: boolean;
  scouts: number;
  report: 'club' | 'profile' | null;
  end: BingoEnd | null;
}

/** Match every square to its own player, even where a less restrictive clue
 * needs to release a player to a scarce club. Only shuffle the deck afterwards. */
export function dealRetro(seed: number, practice = false): RetroBoard {
  const key = 'retro-05-v1:' + seed;
  const pool = shuffle(veterans, key + ':pool');
  const assigned = new Map<Veteran, Clue>();
  function reserve(tile: Clue, tried: Set<Veteran>): boolean {
    for (const player of pool) {
      if (tried.has(player) || !tile.test(player)) continue;
      tried.add(player);
      const previous = assigned.get(player);
      if (!previous || reserve(previous, tried)) {
        assigned.set(player, tile);
        return true;
      }
    }
    return false;
  }
  const tiles: Clue[] = [];
  const left = { ...quotas };
  for (const tile of shuffle(retroClues, key + ':grid')) {
    if (!left[tile.group] || !reserve(tile, new Set())) continue;
    left[tile.group]--;
    tiles.push(tile);
  }
  if (tiles.length !== BOARD_SIZE || assigned.size !== BOARD_SIZE) throw new Error('Incomplete retro board');
  const cards = [...assigned.keys(), ...pool.filter(p => !assigned.has(p))].slice(0, RETRO_DECK);
  return {
    seed, practice, tiles: shuffle(tiles, key + ':positions'), deck: shuffle(cards, key + ':cards'),
    moves: [], answers: [], locked: {}, history: [], strikes: 0, lines: 0, choice: false,
    extended: false, scouts: SCOUTS, report: null, end: null,
  };
}

export function retroScore(run: RetroBoard) {
  return run.lines * 100 + (run.end === 'blackout' ? 500 : 0);
}

export function playRetro(run: RetroBoard, move: string): RetroBoard {
  if (run.end) return run;
  const next = { ...run, moves: [...run.moves, move] };
  if (move === 'finish') return { ...next, choice: false, end: 'banked' };
  if (run.choice) return move === 'extend' ? { ...next, choice: false, extended: true } : run;
  const player = run.deck[run.history.length];
  if (!player) return run;
  if (move === 'club' || move === 'profile') {
    if (run.report || !run.scouts) return run;
    return { ...next, scouts: run.scouts - 1, report: move };
  }
  const tile = run.tiles.find(t => t.id === move);
  if (move !== 'skip' && (!tile || run.locked[move])) return run;
  const matched = !!tile?.test(player);
  next.report = null;
  if (matched) {
    next.locked = { ...run.locked, [move]: player.name };
    const claimed = new Set<number>();
    layoutGrid(run.tiles).forEach((cell, i) => { if (cell && next.locked[cell.id]) claimed.add(i); });
    next.lines = countCompletedLines(claimed);
    if (claimed.size === BOARD_SIZE) next.end = 'blackout';
    else if (!run.lines && next.lines && run.history.length + 1 < run.deck.length) next.choice = true;
  } else if (tile) {
    next.strikes++;
    if (next.strikes === START_LIVES + Number(run.extended)) next.end = 'strikes';
  }
  next.history = [...run.history, { player, tile, matched, points: retroScore(next) - retroScore(run) }];
  if (!next.end && next.history.length === run.deck.length) next.end = 'deck';
  return next;
}

export function recallRetro(run: RetroBoard, index: number, answer: string): RetroBoard {
  if (!run.end || index !== run.answers.length) return run;
  const q = recallQuestions(run.tiles, run.locked)[index];
  return q?.options.includes(answer) ? { ...run, answers: [...run.answers, answer] } : run;
}

export function encodeRetro({ seed, practice, moves, answers }: RetroBoard) {
  return JSON.stringify({ v: 1, seed, practice, moves, answers });
}

// Rebuild scores and eligibility from bounded choices. No result is trusted
// from local storage and a damaged save is never overwritten on load.
export function restoreRetro(raw: string | null): RetroBoard | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const { v, seed, practice, moves, answers } = JSON.parse(raw);
    if (v !== 1 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof practice !== 'boolean'
      || !Array.isArray(moves) || moves.length > RETRO_DECK + SCOUTS + 2 || !Array.isArray(answers) || answers.length > 3) return null;
    let run = dealRetro(seed, practice);
    for (const move of moves) {
      const next = playRetro(run, move);
      if (next === run) return null;
      run = next;
    }
    for (const answer of answers) {
      const next = recallRetro(run, run.answers.length, answer);
      if (next === run) return null;
      run = next;
    }
    return encodeRetro(run) === raw ? run : null;
  } catch { return null; }
}
