import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { getTodayET } from '@/lib/dateUtils';
import { CbbProgramPuzzle, CbbProgramState, MAX_CLUES, POINTS_BY_CLUE } from '@/types/cbbProgram';
import { supabase } from '@/integrations/supabase/client';
import { ensureAnswerInList } from '@/lib/ensureAnswerInOptions';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useDailyClueProgress } from '@/hooks/useDailyClueProgress';
import { readDailyRecord, writeDailyRecord } from '@/lib/dailyRecord';
import { markRestoredFinish } from '@/lib/restoredFinish';
import { dedupePrograms, type CbbProgramRowLike } from '@/lib/cbbPrograms';

const SLUG = 'guess-cbb-team';

function mapRow(row: any): CbbProgramPuzzle {
  return {
    id: row.id,
    school_name: row.school_name,
    common_names: row.common_names ?? [],
    clues: [
      row.vibe_word,
      row.region_hint,
      row.conference_hint,
      row.tournament_hint,
      row.championships_hint,
      row.mascot_hint,
    ],
  };
}

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

/* ROUND 428: today's daily record, read fail closed. Nothing was kept across
   a refresh, so a finished daily came back as a fresh puzzle with the answer
   already known and every replay recorded and paid the score again. The
   puzzle is stored whole because the pool is remote and cbb_daily can
   change under a session; every field is range checked because
   scripts/simDailyReload.mjs assertion 5 reloads this route with the key set to garbage. */
function validate(f: Record<string, unknown>): CbbProgramState | null {
  const p = f.puzzle;
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const { id, school_name, common_names, clues } = p as Record<string, unknown>;
  if (typeof id !== 'string' || typeof school_name !== 'string') return null;
  if (!isStringArray(common_names) || !isStringArray(clues) || clues.length !== MAX_CLUES) return null;
  const { revealedClues, guesses, gameStatus, score } = f;
  if (typeof revealedClues !== 'number' || !Number.isInteger(revealedClues) || revealedClues < 1 || revealedClues > MAX_CLUES) return null;
  if (!isStringArray(guesses)) return null;
  if (gameStatus !== 'playing' && gameStatus !== 'won' && gameStatus !== 'lost') return null;
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  return { puzzle: { id, school_name, common_names, clues }, revealedClues, guesses, gameStatus, score, mode: 'daily' };
}

export function useCbbProgram() {
  /* Round 428 part two: TODAY IS PINNED AT MOUNT, and every read, write and
     deal in this hook uses it. Calling the clock again at write time was the
     bug the review caught: a daily dealt before midnight ET and finished after
     it was filed under TOMORROW, so the next day opened already finished with
     yesterday something on screen and that day never got dealt. Pinning is the
     convention useDailyPuzzle already follows (its own todayStr ref).
     A session that crosses midnight therefore finishes the day it started, and
     a reload after midnight deals the new day fresh. */
  const todayStr = useRef(getTodayET()).current;
  const [gameState, setGameState] = useState<CbbProgramState | null>(null);
  const restoredRound = useRef<CbbProgramState | null>(null);
  const { takeSavedProgress, isAdopted } = useDailyClueProgress(SLUG, todayStr, gameState, setGameState, validate);
  const [allPrograms, setAllPrograms] = useState<CbbProgramPuzzle[]>([]);
  const [loading, setLoading] = useState(false);
  const [programsStatus, setProgramsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  /* Round 706: a twin row hidden by dedupePrograms, to the row kept in its place. */
  const replacedByRef = useRef<Map<string, CbbProgramRowLike>>(new Map());
  /* Round 706: the daily pool, one entry per ROW in id order (a hidden twin's
     slot holds its kept row), so hiding a twin moves no date's puzzle. The
     pool only changes length when the migration deletes the rows. */
  const dailyPoolRef = useRef<CbbProgramPuzzle[]>([]);

  // Load all programs on mount (for autocomplete + puzzle selection).
  const loadPrograms = useCallback(async () => {
    setProgramsStatus('loading');
    const { data, error } = await supabase
      .from('cbb_programs')
      .select('*')
      /* ROUND 362: THE DAILY INDEX NEEDS A GUARANTEED ORDER.
         The daily puzzle is pool[dateSeed % pool.length], which is this site's
         documented standard (see dateUtils.ts) and is correct. It rests
         entirely on the pool arriving in the same order every time, and a
         select without an order by gives no such guarantee: Postgres returns
         heap order, which looks stable only until a row is edited, because an
         UPDATE rewrites that tuple to the end of the heap and shifts every
         index after it. The mapping from date to puzzle would then change
         silently, and two players on the same date could be served different
         puzzles. Ordering by id rather than by a name, because a name can be
         corrected and an id cannot. */
      .order('id', { ascending: true });
    if (error) {
      setProgramsStatus('error');
      return;
    }
    /* ROUND 706: one program, one row. Three schools were filed twice (both
       Loyolas and Seattle), so the search offered both twins and the dashed
       Loyola Chicago taught "0 titles". See src/lib/cbbPrograms.ts. */
    const rows: CbbProgramRowLike[] = data ?? [];
    const { programs, replacedBy } = dedupePrograms(rows);
    replacedByRef.current = replacedBy;
    const keptById = new Map(programs.map(p => [p.id, p]));
    dailyPoolRef.current = rows.map(row => mapRow(keptById.get(row.id) ?? replacedBy.get(row.id) ?? row));
    setAllPrograms(programs.map(mapRow));
    setProgramsStatus('ready');
  }, []);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  const startGame = useCallback(async (mode: 'daily' | 'unlimited') => {
    setLoading(true);
    try {
      if (mode === 'daily') {
        const today = todayStr;
        /* ROUND 428: a daily already played today comes back as it was left,
           and a finished one says so before it is set, because this restore
           runs in a click handler after mount and useGameCompletion would
           otherwise record it as a new finish (the Round 399 double record). */
        const restoreSavedDaily = () => {
          const saved = readDailyRecord(SLUG, today, validate);
          if (!saved) return false;
          if (saved.gameStatus !== 'playing') markRestoredFinish(SLUG);
          restoredRound.current = saved;
          setGameState(saved);
          return true;
        };
        if (restoreSavedDaily()) return;
        /* Round 706: the twin map and the daily pool are filled by
           loadPrograms, so a Daily click that beats the mount load waits for
           it rather than dealing a hidden twin or an empty pool. */
        if (dailyPoolRef.current.length === 0) await loadPrograms();
        const { data: daily } = await supabase
          .from('cbb_daily')
          .select('program_id')
          .eq('puzzle_date', today)
          .maybeSingle();

        let puzzle: CbbProgramPuzzle | undefined;
        if (daily?.program_id) {
          const { data: prog } = await supabase
            .from('cbb_programs')
            .select('*')
            .eq('id', daily.program_id)
            .single();
          if (prog) {
            const kept = replacedByRef.current.get(prog.id) ?? prog;
            puzzle = mapRow(kept);
          }
        }
        // Another tab can finish this daily while the request is in flight.
        if (restoreSavedDaily()) return;
        // Fallback: deterministic pick over the rows as they arrived (Round 706: a hidden twin's slot deals its kept row)
        const pool = dailyPoolRef.current;
        if (!puzzle && pool.length > 0) {
          const seed = parseInt(today.replace(/-/g, ''), 10);
          puzzle = pool[seed % pool.length];
        }
        if (puzzle) setGameState({ puzzle, revealedClues: 1, guesses: [], gameStatus: 'playing', score: 0, mode });
      } else {
        if (allPrograms.length > 0) {
          const puzzle = allPrograms[Math.floor(Math.random() * allPrograms.length)];
          setGameState({ puzzle, revealedClues: 1, guesses: [], gameStatus: 'playing', score: 0, mode });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [allPrograms, loadPrograms]);

  const makeGuess = useCallback((input: string) => {
    if (!gameState || gameState.gameStatus !== 'playing' || takeSavedProgress()) return;

    const norm = input.trim().toLowerCase();
    const isCorrect = gameState.puzzle.common_names.some(n => n.toLowerCase() === norm) ||
      gameState.puzzle.school_name.toLowerCase() === norm;
    const newGuesses = [...gameState.guesses, input];

    if (isCorrect) {
      const score = POINTS_BY_CLUE[gameState.revealedClues - 1] ?? 0;
      setGameState(prev => prev ? { ...prev, guesses: newGuesses, gameStatus: 'won', score } : null);
      // Save score
      const today = todayStr;
      supabase.from('cbb_scores').insert({
        puzzle_date: today,
        clues_used: gameState.revealedClues,
        score: POINTS_BY_CLUE[gameState.revealedClues - 1] ?? 0,
        guessed: true,
        mode: gameState.mode,
      }).then(() => {});
    } else {
      const newRevealed = gameState.revealedClues + 1;
      const isLost = newRevealed > MAX_CLUES;
      if (isLost) {
        const today = todayStr;
        supabase.from('cbb_scores').insert({
          puzzle_date: today,
          clues_used: MAX_CLUES,
          score: 0,
          guessed: false,
          mode: gameState.mode,
        }).then(() => {});
      }
      setGameState(prev =>
        prev ? {
          ...prev,
          guesses: newGuesses,
          revealedClues: Math.min(newRevealed, MAX_CLUES),
          gameStatus: isLost ? 'lost' : 'playing',
          score: 0,
        } : null
      );
    }
  }, [gameState, takeSavedProgress]);

  const giveUp = useCallback(() => {
    if (!gameState || gameState.gameStatus !== 'playing' || takeSavedProgress()) return;
    setGameState(prev => prev ? { ...prev, gameStatus: 'lost', score: 0 } : null);
  }, [gameState, takeSavedProgress]);

  const resetGame = useCallback(() => setGameState(null), []);

  const pointsForCurrentClue =
    gameState ? (POINTS_BY_CLUE[gameState.revealedClues - 1] ?? 0) : POINTS_BY_CLUE[0];

  const validatedPrograms = useMemo(() => {
    if (!gameState?.puzzle) return allPrograms;
    return ensureAnswerInList(allPrograms, gameState.puzzle.school_name, p => p.school_name, gameState.puzzle);
  }, [allPrograms, gameState?.puzzle]);

  useGameCompletion('guess-cbb-team', gameState?.gameStatus === 'won' || gameState?.gameStatus === 'lost', gameState?.score ?? 0);

  /* ROUND 428: the daily board is kept current on every move, the fields
     validate reads back. Unlimited is never written. */
  useEffect(() => {
    if (gameState?.mode !== 'daily' || isAdopted || gameState === restoredRound.current) return;
    writeDailyRecord(SLUG, todayStr, {
      puzzle: gameState.puzzle,
      revealedClues: gameState.revealedClues,
      guesses: gameState.guesses,
      gameStatus: gameState.gameStatus,
      score: gameState.score,
    });
  }, [gameState, isAdopted, todayStr]);

  return { gameState, startGame, makeGuess, giveUp, resetGame, maxClues: MAX_CLUES, pointsForCurrentClue, allPrograms: validatedPrograms, loading, programsStatus, reloadPrograms: loadPrograms, isAdopted };
}
