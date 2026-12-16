import { guessKey, HELD_LINEUP_IDS, isCorrectGuess, LINEUPS, MAX_GUESSES, type ActivePuzzle } from '@/lib/missingXi';
import { getStorageTrouble, safeLocalStorage, safeSetItem } from '@/lib/safeStorage';

export const MISSING_XI_UNLIMITED_DRAFT_KEY = 'dukb-missing-xi-unlimited-v1';

type Draft = {
  puzzle: ActivePuzzle;
  misses: string[];
  active: boolean;
};

export function loadMissingXiUnlimitedDraft(): { raw: string | null; draft: Draft | null } {
  const raw = safeLocalStorage.getItem(MISSING_XI_UNLIMITED_DRAFT_KEY);
  if (raw === null) return { raw, draft: null };
  try {
    const value: unknown = JSON.parse(raw);
    if (value === null || typeof value !== 'object') return { raw, draft: null };
    const { lineupId, slotIndex, misses, active } = value as Record<string, unknown>;
    if (typeof lineupId !== 'string' || HELD_LINEUP_IDS.has(lineupId) || typeof active !== 'boolean'
      || !Array.isArray(misses) || misses.length >= MAX_GUESSES) return { raw, draft: null };
    const lineup = LINEUPS.find(row => row.id === lineupId);
    const candidate = lineup?.blankCandidates.find(blank => blank.slotIndex === slotIndex);
    if (!lineup || !candidate || !misses.every((name): name is string =>
      typeof name === 'string' && !!name.trim() && !isCorrectGuess(name, candidate))) return { raw, draft: null };
    if (new Set(misses.map(name => guessKey(name, lineup))).size !== misses.length) return { raw, draft: null };
    return { raw, draft: { puzzle: { lineup, candidate }, misses, active } };
  } catch {
    return { raw, draft: null };
  }
}

export function encodeMissingXiUnlimitedDraft({ puzzle, misses, active }: Draft): string {
  return JSON.stringify({ lineupId: puzzle.lineup.id, slotIndex: puzzle.candidate.slotIndex, misses, active });
}

export function writeMissingXiUnlimitedDraft(previous: string | null, next: string | null): 'saved' | 'moved' | 'refused' {
  const key = MISSING_XI_UNLIMITED_DRAFT_KEY;
  const temporary = getStorageTrouble() === 'blocked';
  try {
    const store = temporary ? safeLocalStorage : localStorage;
    if (store.getItem(key) !== previous) return 'moved';
    if (next === previous) return 'saved';
    if (next === null) store.removeItem(key);
    else if (temporary) store.setItem(key, next);
    else if (!safeSetItem(key, next)) return 'refused';
    const observed = store.getItem(key);
    if (observed === next) return 'saved';
    return observed === previous ? 'refused' : 'moved';
  } catch {
    return 'refused';
  }
}
