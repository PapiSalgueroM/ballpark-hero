import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CellState, FootballGridGameStatus, GridAttribute, GridPuzzle } from '@/types/footballGrid';
import { supabase } from '@/integrations/supabase/client';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useDailyPuzzle } from '@/hooks/useDailyPuzzle';
import { toast } from 'sonner';
import { rarityPercent } from '@/lib/gridRarity';
import { dateSeed, getTodayET } from '@/lib/dateUtils';
import { normalizeGridName, pickNamesake, type GridCategory } from '@/lib/gridEngine';
import { buildGridPuzzle, buildNflDeepCutsPuzzle, canSolveNflDeepCutsPuzzle, fetchNflGridData, playerMatchesCell, type NflGridData } from '@/lib/nflGrid';
import { safeLocalStorage } from '@/lib/safeStorage';

/**
 * The NFL grid, on the shared engine (Round 406, phase 3 of
 * docs/designs/NFL-GRID-ENGINE-DESIGN.md).
 *
 * Until this round the board came from a hand authored pool of 72 puzzles
 * walked on a 72 day cycle, and every guess went to an edge function that
 * asked a free tier AI, which Round 378 measured running out of quota for
 * the rest of the day. Now the board is built from the date seed by
 * src/lib/nflGrid.ts (never repeating, same board for everyone) and every
 * guess is judged in memory against the answer key in nfl_grid_players
 * (22,008 careers from 1970, every rule written on the key file). Rarity,
 * the guess budget, the unlimited toggle, the daily save and the completion
 * are exactly what they were.
 *
 * The daily board is not drawn from a pool, so useDailyPuzzle receives it as
 * supabasePuzzle (its runtime puzzle door, the one the soccer grid uses) and
 * an empty module level array as the fallback its contract requires.
 */

type GridPick = { t: 'ok'; cellIndex: number; playerName: string; rarity: number | null };
type GridAction = GridPick | { t: 'x' };

const CLASSIC_GUESS_LIMIT = 15;
const DEEP_CUT_GUESS_LIMIT = 9;

export type FootballGridMode = 'classic' | 'deep';

function selectionKey(name: string): string {
  const key = name.toLowerCase();
  // The career span changed. Saved picks and rarity still use the same identity.
  return key === 'adrian peterson (2007-2021)' ? 'adrian peterson (2007-2020)' : key;
}

function filledSquares(actions: GridAction[]): GridPick[] {
  const cells = new Set<number>();
  const players = new Set<string>();
  return actions.filter((action): action is GridPick => {
    if (action.t !== 'ok' || !Number.isInteger(action.cellIndex) || action.cellIndex < 0 || action.cellIndex > 8
      || typeof action.playerName !== 'string' || cells.has(action.cellIndex)) return false;
    const player = selectionKey(action.playerName);
    if (players.has(player)) return false;
    players.add(player);
    cells.add(action.cellIndex);
    return true;
  });
}

/** The board the page renders, with the engine's categories kept beside the labels for matching. */
export interface DailyBoard extends GridPuzzle {
  engine: { rows: GridCategory[]; cols: GridCategory[] };
}

const NO_POOL: DailyBoard[] = [];

function attributeOf(c: GridCategory): GridAttribute {
  if (c.kind === 'franchise') return { label: `Played for ${c.label}`, type: 'team' };
  if (c.id.startsWith('deep:')) return { label: c.label, type: 'misc' };
  if (c.id.startsWith('pos:')) return { label: c.label, type: 'position' };
  if (c.id === 'sb') return { label: c.label, type: 'superbowl' };
  return { label: c.label, type: 'draft' };
}

/** Today's board from the date seed: the same nine questions for everyone on the same Eastern date. */
export function dailyBoardFor(todayStr: string, mode: FootballGridMode = 'classic'): DailyBoard {
  const seed = dateSeed(todayStr);
  const built = mode === 'deep' ? buildNflDeepCutsPuzzle(seed) : buildGridPuzzle(seed);
  return {
    id: built.id,
    rows: built.rows.map(attributeOf),
    cols: built.cols.map(attributeOf),
    engine: { rows: built.rows, cols: built.cols },
  };
}

export function useFootballGrid(mode: FootballGridMode = 'classic') {
  const deep = mode === 'deep';
  const guessLimit = deep ? DEEP_CUT_GUESS_LIMIT : CLASSIC_GUESS_LIMIT;
  const [classicUnlimited, setUnlimited] = useState<boolean>(() => {
    try { return localStorage.getItem('football-grid-unlimited') === '1'; } catch { return false; }
  });
  const unlimited = !deep && classicUnlimited;

  const toggleUnlimited = useCallback(() => {
    setUnlimited((prev) => {
      const next = !prev;
      try { localStorage.setItem('football-grid-unlimited', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  /* The answer key, fetched once. null while loading; an error card when
     it cannot load, because a grid with no way to judge a guess is not a
     game. */
  const [gridData, setGridData] = useState<NflGridData | null>(null);
  const [dataError, setDataError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchNflGridData().then((d) => {
      if (cancelled) return;
      if (d) setGridData(d); else setDataError(true);
    });
    return () => { cancelled = true; };
  }, []);

  const todayStr = useMemo(() => getTodayET(), []);
  const board = useMemo(() => dailyBoardFor(todayStr, mode), [todayStr, mode]);
  const dailySlug = deep ? 'football-grid-deep-cuts' : 'football-grid';
  const saveKey = `${dailySlug}-daily-${todayStr}`;

  const {
    puzzle: dailyPuzzle,
    guesses: dailyActions,
    addGuess: addDailyGuess,
    takeNewerSave,
    gameStatus: rawDailyStatus,
    isLoading: dailyLoading,
  } = useDailyPuzzle<DailyBoard, GridAction>({
    gameSlug: dailySlug,
    puzzles: NO_POOL,
    supabasePuzzle: board,
    getPuzzleId: (p) => p.id,
    maxGuesses: unlimited ? Infinity : guessLimit,
    isWon: (g) => filledSquares(g).length === 9,
    deserializeGuesses: (raw) => raw as GridAction[],
  });

  const puzzle = dailyPuzzle ?? board;
  const isLoading = dailyLoading || (!gridData && !dataError);
  const boardError = useMemo(() => deep && gridData !== null && !canSolveNflDeepCutsPuzzle({ id: puzzle.id, ...puzzle.engine }, gridData.players), [deep, gridData, puzzle]);

  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [validating, setValidating] = useState(false);
  const checking = useRef(false);
  const [wrongFlash, setWrongFlash] = useState<{ cellIndex: number; playerName: string } | null>(null);

  const correctActions = useMemo(() => filledSquares(dailyActions), [dailyActions]);

  const cells = useMemo<CellState[]>(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const ok = correctActions.find((a) => a.cellIndex === i);
        if (ok) return { index: i, playerName: ok.playerName, status: 'correct' as const, rarity: ok.rarity };
        if (wrongFlash?.cellIndex === i)
          return { index: i, playerName: wrongFlash.playerName, status: 'wrong' as const, rarity: null };
        return { index: i, playerName: null, status: 'empty' as const, rarity: null };
      }),
    [correctActions, wrongFlash],
  );

  const correctCount = correctActions.length;
  const guessesLeft = unlimited ? null : Math.max(0, guessLimit - dailyActions.length);
  const gameStatus: FootballGridGameStatus = rawDailyStatus !== 'playing' ? 'complete' : 'playing';

  const rarityScore = useMemo(() => {
    const scores = correctActions.map((action) => action.rarity);
    if (scores.length === 0 || !scores.every((score): score is number => typeof score === 'number' && Number.isFinite(score))) return null;
    return Math.round(scores.reduce((sum, score) => sum + Math.min(score, 100), 0) / scores.length);
  }, [correctActions]);

  const getRowCol = useCallback(
    (cellIndex: number) => {
      const row = Math.floor(cellIndex / 3);
      const col = cellIndex % 3;
      return { row, col, rowAttr: puzzle.rows[row], colAttr: puzzle.cols[col] };
    },
    [puzzle],
  );

  const fetchRarity = useCallback(
    async (puzzleId: string, cellIndex: number, playerKey: string): Promise<number | null> => {
      try {
        const { count: totalCount, error: totalError } = await supabase
          .from('football_grid_selections')
          .select('*', { count: 'exact', head: true })
          .eq('puzzle_id', puzzleId)
          .eq('cell_index', cellIndex);
        const { count: playerCount, error: playerError } = await supabase
          .from('football_grid_selections')
          .select('*', { count: 'exact', head: true })
          .eq('puzzle_id', puzzleId)
          .eq('cell_index', cellIndex)
          .eq('player_name', playerKey);
        if (totalError || playerError || totalCount == null || playerCount == null || playerCount > totalCount) return null;
        return rarityPercent(totalCount, playerCount);
      } catch {
        return null;
      }
    },
    [],
  );

  const submitGuess = useCallback(
    async (playerName: string) => {
      if (activeCell === null || gameStatus !== 'playing' || checking.current || !gridData || boardError || takeNewerSave()) return;
      if (cells[activeCell].status === 'correct') return;

      /* Judged here, against the key: no network round trip, no quota. The
         search box offers the key's own display names, so a miss here is a
         typed name the key does not carry, and it costs nothing. Round 653:
         every player under the name, the one who fits the cell judged (the
         key's display names are distinct, so this is one player today). */
      const { row, col } = getRowCol(activeCell);
      const engineCell = { row: puzzle.engine.rows[row], col: puzzle.engine.cols[col] };
      const player = pickNamesake(gridData.byNormalizedName.get(normalizeGridName(playerName)), (p) => playerMatchesCell(p, engineCell));
      if (!player) {
        toast.error('Pick a player from the suggestions.');
        return;
      }
      const playerKey = selectionKey(player.name);
      if (cells.some((cell) => cell.status === 'correct' && cell.playerName != null && selectionKey(cell.playerName) === playerKey)) {
        toast.error(`${player.name} is already on your board.`);
        return;
      }

      checking.current = true;
      setValidating(true);
      const capturedCell = activeCell;
      const fits = playerMatchesCell(player, engineCell);

      try {
        if (fits) {
          /* Round 401: measure the crowd BEFORE this row joins it. The
             formula adds the player's own row itself; inserting first counted
             it twice (a first pick read 100 instead of the unicorn 101). */
          const saveAtSubmission = safeLocalStorage.getItem(saveKey);
          const rarity = await fetchRarity(puzzle.id, capturedCell, playerKey);
          if (takeNewerSave() || safeLocalStorage.getItem(saveKey) !== saveAtSubmission) return;
          addDailyGuess({ t: 'ok', cellIndex: capturedCell, playerName: player.name, rarity });
          try {
            await supabase.from('football_grid_selections').insert({
              puzzle_id: puzzle.id, cell_index: capturedCell, player_name: playerKey,
            });
          } catch { /* The local verdict was already saved. */ }
        } else {
          setWrongFlash({ cellIndex: capturedCell, playerName: player.name });
          setTimeout(() => setWrongFlash(null), 1500);
          addDailyGuess({ t: 'x' });
        }
      } finally {
        checking.current = false;
        setValidating(false);
        setActiveCell(null);
      }
    },
    [activeCell, gameStatus, gridData, boardError, takeNewerSave, cells, puzzle, getRowCol, fetchRarity, addDailyGuess, saveKey],
  );

  useGameCompletion('football-grid', !deep && rawDailyStatus !== 'playing', correctCount * 100);

  return {
    puzzle, cells, activeCell, setActiveCell, submitGuess,
    validating, gameStatus, guessesLeft, correctCount, rarityScore, getRowCol, isLoading, dataError, boardError,
    unlimited, toggleUnlimited,
  };
}
