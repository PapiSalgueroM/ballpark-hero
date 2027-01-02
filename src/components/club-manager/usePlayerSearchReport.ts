import { useLayoutEffect } from 'react';
import { registerGameScreenReport } from '@/lib/reportContext';
import { CM_ERAS } from '@/lib/clubManagerEras';

interface SearchReport {
  eraId?: string;
  phase: 'squad' | 'buy' | 'free';
  active: boolean;
  matches: number;
  closed: boolean;
  hidden?: number;
  onLoan?: number;
  page?: number;
}

// A report never needs the typed search, player, club or financial terms.
export function usePlayerSearchReport({
  eraId, phase, active, matches, closed, hidden = 0, onLoan = 0, page = 1,
}: SearchReport) {
  useLayoutEffect(() => {
    if (!active) return;
    return registerGameScreenReport('club-manager', () => ({
      phase, searchActive: true, matches, closed, hidden, onLoan, page,
      startYear: CM_ERAS.find(era => era.id === eraId)?.startYear,
    }));
  }, [eraId, phase, active, matches, closed, hidden, onLoan, page]);
}
