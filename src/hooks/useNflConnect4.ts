import { useState, useCallback, useEffect, useRef } from 'react';
import { nflRecordMatch, knownNflReportName } from '@/lib/nflConnect4Records';
import { makeFirstDraw } from '@/lib/firstDraw';
import { getRandomConnect4Board } from '@/data/nflConnect4Boards';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { normalizeName } from '@/lib/playerSearch';
import { normalizeValidationReason } from '@/lib/validationReason';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
import type {
  Connect4Team,
  Connect4Grid,
  Connect4Phase,
  Connect4Board,
  Connect4WinInfo,
} from '@/types/nflConnect4';

/**
 * NFL Connect 4, port of useMlbConnect4 (task #22 follow-on) against the
 * nfl-connect4-validate edge function (attribute-pair AI validator).
 * Keep the connect-4 hooks in lockstep if the mechanic changes.
 */
const ROWS = 6;
const COLS = 7;

function createEmptyGrid(): Connect4Grid {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function checkWin(grid: Connect4Grid, team: Connect4Team): [number, number][] | null {
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      if (
        grid[r][c]?.team === team &&
        grid[r][c + 1]?.team === team &&
        grid[r][c + 2]?.team === team &&
        grid[r][c + 3]?.team === team
      ) {
        return [[r, c], [r, c + 1], [r, c + 2], [r, c + 3]];
      }
    }
  }
  // Vertical
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c < COLS; c++) {
      if (
        grid[r][c]?.team === team &&
        grid[r + 1][c]?.team === team &&
        grid[r + 2][c]?.team === team &&
        grid[r + 3][c]?.team === team
      ) {
        return [[r, c], [r + 1, c], [r + 2, c], [r + 3, c]];
      }
    }
  }
  // Diagonal down-right
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      if (
        grid[r][c]?.team === team &&
        grid[r + 1][c + 1]?.team === team &&
        grid[r + 2][c + 2]?.team === team &&
        grid[r + 3][c + 3]?.team === team
      ) {
        return [[r, c], [r + 1, c + 1], [r + 2, c + 2], [r + 3, c + 3]];
      }
    }
  }
  // Diagonal down-left
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 3; c < COLS; c++) {
      if (
        grid[r][c]?.team === team &&
        grid[r + 1][c - 1]?.team === team &&
        grid[r + 2][c - 2]?.team === team &&
        grid[r + 3][c - 3]?.team === team
      ) {
        return [[r, c], [r + 1, c - 1], [r + 2, c - 2], [r + 3, c - 3]];
      }
    }
  }
  return null;
}

function getLowestEmptyRow(grid: Connect4Grid, col: number): number | null {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (!grid[r][col]) return r;
  }
  return null;
}

/* Round 421: drawn once per MOUNT, not once per render attempt. A discarded
   render that drew again shifted the prerenderer's seeded generator and
   changed the pick, which made the snapshot disagree with itself. The
   measurement and the reasoning live in src/lib/firstDraw.ts. */
const firstBoard = makeFirstDraw(getRandomConnect4Board);

export function useNflConnect4() {
  const [board, setBoard] = useState<Connect4Board>(firstBoard.get);
  useEffect(firstBoard.release, []);
  const [grid, setGrid] = useState<Connect4Grid>(createEmptyGrid);
  const [currentTeam, setCurrentTeam] = useState<Connect4Team>('red');
  const [phase, setPhase] = useState<Connect4Phase>('playing');
  const [winInfo, setWinInfo] = useState<Connect4WinInfo | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const validationInFlight = useRef(false);
  const [turn, setTurn] = useState(1);
  const [refusal, setRefusal] = useState<{
    message: string;
    details: { player?: string; outcome: string; turn: number; team: Connect4Team; column: string; row: string };
  } | null>(null);
  const [selectedCol, setSelectedCol] = useState<number | null>(null);
  const [usedPlayers, setUsedPlayers] = useState<Set<string>>(new Set());

  // Get the target row for a column (where the piece would land)
  const getTargetRow = useCallback(
    (col: number) => getLowestEmptyRow(grid, col),
    [grid]
  );

  const selectColumn = useCallback(
    (col: number) => {
      if (phase !== 'playing' || validationInFlight.current) return;
      const row = getLowestEmptyRow(grid, col);
      if (row === null) return; // column full
      setSelectedCol(col);
      setRefusal(null);
    },
    [grid, phase]
  );

  const submitPlayer = useCallback(
    async (playerName: string) => {
      if (selectedCol === null || phase !== 'playing' || validationInFlight.current) return;
      const targetRow = getLowestEmptyRow(grid, selectedCol);
      if (targetRow === null) return;

      const trimmed = playerName.trim();
      if (!trimmed) return;
      const normalized = normalizeName(trimmed);

      // Keep the same clues and side as the refused move. Never attach
      // arbitrary typed input, provider text or an unverified display name.
      const colAttr = board.columnAttributes[selectedCol];
      const rowAttr = board.rowAttributes[targetRow];
      const refuse = (outcome: 'duplicate' | 'unverified' | 'busy' | 'rejected', message: string) => {
        setRefusal({ message, details: { outcome, turn, team: currentTeam, column: colAttr, row: rowAttr,
          player: knownNflReportName(normalized) } });
      };

      // Check duplicate
      if (usedPlayers.has(normalized)) {
        refuse('duplicate', `${trimmed} has already been used!`);
        return;
      }

      validationInFlight.current = true;
      setIsValidating(true);
      setRefusal(null);

      let displayName = trimmed;

      try {
        const known = nflRecordMatch(normalized, colAttr, rowAttr);
        if (known) {
          displayName = known;
        } else {
          const resp = await fetch(
            `${SUPABASE_URL}/functions/v1/nfl-connect4-validate`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
              },
              body: JSON.stringify({
                playerName: trimmed,
                columnAttribute: colAttr,
                rowAttribute: rowAttr,
              }),
            }
          );

          if (!resp.ok) {
            refuse(resp.status === 429 ? 'busy' : 'unverified', resp.status === 429
              ? 'The answer checker is busy. Try again in a minute.'
              : "Couldn't verify your answer right now. Try again.");
            return;
          }

          const result = await resp.json();
          if (result?.valid !== true || result.unverified === true) {
            /* The reason may be an object keyed by the two attributes (a
               records or cache decided refusal), never render it raw. */
            const fallback = result?.valid === false && !result.unverified
              ? `${trimmed} doesn't match both "${colAttr}" and "${rowAttr}"`
              : "Couldn't verify your answer right now. Try again.";
            refuse(result?.valid === false && !result.unverified ? 'rejected' : 'unverified',
              normalizeValidationReason(result?.reason, fallback)
            );
            return;
          }

          // Use the full proper name from AI if available
          if (typeof result.fullName === 'string' && result.fullName.trim()) displayName = result.fullName.trim();
        }
      } catch {
        // FAIL CLOSED: a network/parse failure must NOT let an unchecked answer
        // through, reject with a retry message instead of placing the piece.
        refuse('unverified', "Couldn't verify your answer right now. Try again.");
        return;
      } finally {
        validationInFlight.current = false;
        setIsValidating(false);
      }

      // Re-check duplicate against the resolved display name too, in case the
      // fact-check normalized/corrected it to a name already on the board.
      const normalizedDisplayName = normalizeName(displayName);
      if (usedPlayers.has(normalizedDisplayName)) {
        refuse('duplicate', `${displayName} has already been used!`);
        return;
      }

      // Place the piece
      const newGrid = grid.map((row) => [...row]);
      newGrid[targetRow][selectedCol] = { team: currentTeam, playerName: displayName };
      setGrid(newGrid);
      setUsedPlayers((prev) => new Set(prev).add(normalizedDisplayName));

      // Check win
      const winCells = checkWin(newGrid, currentTeam);
      if (winCells) {
        setWinInfo({ winner: currentTeam, cells: winCells });
        setPhase('won');
      } else {
        const isFull = newGrid.every((row) => row.every((cell) => cell !== null));
        if (isFull) {
          setPhase('draw');
        } else {
          setTurn(n => n + 1);
          setCurrentTeam((t) => (t === 'red' ? 'blue' : 'red'));
        }
      }

      setSelectedCol(null);
      setRefusal(null);
    },
    [selectedCol, grid, currentTeam, phase, board, usedPlayers, turn]
  );

  const skipTurn = useCallback(() => {
    if (phase !== 'playing' || validationInFlight.current) return;
    setTurn(n => n + 1);
    setCurrentTeam((t) => (t === 'red' ? 'blue' : 'red'));
    setSelectedCol(null);
    setRefusal(null);
  }, [phase]);

  const resetGame = useCallback(() => {
    if (validationInFlight.current) return;
    setTurn(1);
    setBoard(getRandomConnect4Board());
    setGrid(createEmptyGrid());
    setCurrentTeam('red');
    setPhase('playing');
    setWinInfo(null);
    setIsValidating(false);
    setRefusal(null);
    setSelectedCol(null);
    setUsedPlayers(new Set());
  }, []);

  useGameCompletion('nfl-connect-4', phase === 'won' || phase === 'draw', phase === 'won' ? 500 : 200);

  return {
    board,
    grid,
    currentTeam,
    phase,
    winInfo,
    isValidating,
    validationError: refusal?.message ?? null,
    refusedMove: refusal?.details,
    selectedCol,
    usedPlayers,
    getTargetRow,
    selectColumn,
    submitPlayer,
    skipTurn,
    resetGame,
  };
}
