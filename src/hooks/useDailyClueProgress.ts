import { useCallback, useEffect, useRef } from 'react';
import { dailyRecordKey, readDailyRecord } from '@/lib/dailyRecord';
import { markRestoredFinish } from '@/lib/restoredFinish';

interface RoundProgress {
  gameStatus: 'playing' | 'won' | 'lost';
  revealedClues: number;
  guesses: readonly unknown[];
}

interface ClueRound extends RoundProgress {
  mode: string;
  puzzle: { id: string };
}

const cluePuzzleKey = (round: ClueRound) => round.puzzle.id;

export function useDailyClueProgress<State extends ClueRound>(
  slug: string,
  date: string,
  round: State | null,
  setRound: (state: NoInfer<State>) => void,
  restore: (fields: Record<string, unknown>, current: NoInfer<State>) => NoInfer<State> | null,
) {
  return useDailyRoundProgress<State>(slug, date, round?.mode === 'daily' ? round : null, setRound, restore, cluePuzzleKey);
}

/** Adopt progress for the same dated puzzle before an older tab can act. */
export function useDailyRoundProgress<State extends RoundProgress>(
  slug: string,
  date: string,
  round: State | null,
  setRound: (state: NoInfer<State>) => void,
  restore: (fields: Record<string, unknown>, current: NoInfer<State>) => NoInfer<State> | null,
  puzzleKey: (round: NoInfer<State>) => string | number,
) {
  const adoptedRound = useRef<State | null>(null);
  const takeSavedProgress = useCallback(() => {
    if (round?.gameStatus !== 'playing') return false;
    const saved = readDailyRecord(slug, date, fields => restore(fields, round));
    if (!saved || puzzleKey(saved) !== puzzleKey(round)) return false;
    if (saved.gameStatus === 'playing' && saved.revealedClues <= round.revealedClues
      && saved.guesses.length <= round.guesses.length) return false;

    if (saved.gameStatus !== 'playing') markRestoredFinish(slug);
    adoptedRound.current = saved;
    setRound(saved);
    return true;
  }, [date, puzzleKey, restore, round, setRound, slug]);

  useEffect(() => {
    const key = dailyRecordKey(slug, date);
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) takeSavedProgress();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [date, slug, takeSavedProgress]);

  return { takeSavedProgress, isAdopted: round !== null && round === adoptedRound.current };
}
