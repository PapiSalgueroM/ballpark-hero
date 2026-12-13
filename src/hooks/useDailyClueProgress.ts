import { useCallback, useEffect, useRef } from 'react';
import { dailyRecordKey, readDailyRecord } from '@/lib/dailyRecord';
import { markRestoredFinish } from '@/lib/restoredFinish';

interface ClueRound {
  mode: string;
  puzzle: { id: string };
  gameStatus: 'playing' | 'won' | 'lost';
  revealedClues: number;
  guesses: readonly string[];
}

/** Adopt progress for the same dated puzzle before an older tab can act. */
export function useDailyClueProgress<State extends ClueRound>(
  slug: string,
  date: string,
  round: State | null,
  setRound: (state: NoInfer<State>) => void,
  restore: (fields: Record<string, unknown>, current: NoInfer<State>) => NoInfer<State> | null,
) {
  const adoptedRound = useRef<State | null>(null);
  const takeSavedProgress = useCallback(() => {
    if (round?.mode !== 'daily' || round.gameStatus !== 'playing') return false;
    const saved = readDailyRecord(slug, date, fields => restore(fields, round));
    if (!saved || saved.puzzle.id !== round.puzzle.id) return false;
    if (saved.gameStatus === 'playing' && saved.revealedClues <= round.revealedClues
      && saved.guesses.length <= round.guesses.length) return false;

    if (saved.gameStatus !== 'playing') markRestoredFinish(slug);
    adoptedRound.current = saved;
    setRound(saved);
    return true;
  }, [date, restore, round, setRound, slug]);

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
