import { useCallback, useState } from 'react';
import { useLocalCareerSave } from '@/hooks/useLocalCareerSave';
import { dailyStorageKey, encodeDailyAttempt, loadDailyAttempt, readDailyAttemptBytes, type DailyAttemptRecord } from '@/lib/perfectSeason';

type DailyResult = Omit<DailyAttemptRecord, 'v' | 'date' | 'receiptId'>;

export function usePerfectSeasonDailyReceipt(sport: string, date: string) {
  const key = dailyStorageKey(sport, date);
  const { confirmed, write, retry, status } = useLocalCareerSave(key);
  const [accepted, setAccepted] = useState(false);

  const save = useCallback((result: DailyResult, credit: () => void, openEarlier: (attempt: DailyAttemptRecord) => void) => {
    let original: string | null = null;
    try { original = localStorage.getItem(key); } catch { /* The locked write checks once more. */ }
    const existing = readDailyAttemptBytes(original, date);
    if (existing) {
      openEarlier(existing);
      return;
    }
    confirmed.current = original;
    // Identical simulations in different tabs still belong to different save commands.
    write(encodeDailyAttempt({ date, ...result, receiptId: crypto.randomUUID() }), {
      finish: outcome => {
        if (outcome === 'written') {
          setAccepted(true);
          credit();
        } else if (outcome === 'moved') {
          const earlier = loadDailyAttempt(sport, date);
          if (earlier) openEarlier(earlier);
        }
      },
    });
  }, [confirmed, date, key, sport, write]);

  return { accepted, reset: () => setAccepted(false), retry, save, status };
}
