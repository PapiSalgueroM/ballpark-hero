import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { VISIBLE_CATEGORIES } from '@/data/gameRegistry';
import { holdPendingSave } from '@/lib/safeStorage';

export const GAME_PICKS_KEY = 'dukb-game-picks-v1';
export const GAME_PICKS_STORAGE_WARNING = 'Picks last for this visit. This browser could not save them.';

type PicksState = { base: string[]; paths: string[]; storageFailed: boolean };

// Keep unsaved picks through route changes for the rest of this visit.
let visitPicks: { base: string[]; paths: string[] } | null = null;
let releasePickHold: (() => void) | null = null;

function isGamePath(path: string): boolean {
  return VISIBLE_CATEGORIES.some(category => category.games.some(game => game.path === path));
}

function readPaths(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((path): path is string => typeof path === 'string' && isGamePath(path)))];
  } catch {
    return [];
  }
}

function mergeVisitPicks(saved: string[]): string[] {
  if (!visitPicks) return saved;
  const { base, paths } = visitPicks;
  const kept = saved.filter(path => !base.includes(path) || paths.includes(path));
  return [...kept, ...paths.filter(path => !base.includes(path) && !kept.includes(path))];
}

function savePaths(paths: string[]): boolean {
  try {
    const bytes = JSON.stringify(paths);
    window.localStorage.setItem(GAME_PICKS_KEY, bytes);
    if (window.localStorage.getItem(GAME_PICKS_KEY) !== bytes) return false;
    visitPicks = null;
    releasePickHold?.();
    releasePickHold = null;
    return true;
  } catch {
    return false;
  }
}

function storedPicks(raw: string | null): PicksState {
  const base = readPaths(raw);
  return { base, paths: mergeVisitPicks(base), storageFailed: visitPicks !== null };
}

function retryPickSave(): boolean {
  if (!visitPicks) return true;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(GAME_PICKS_KEY);
  } catch {
    return false;
  }
  if (!savePaths(storedPicks(raw).paths)) return false;
  window.dispatchEvent(new StorageEvent('storage', { key: GAME_PICKS_KEY }));
  return true;
}

function initialPicks(): PicksState {
  if (typeof window === 'undefined') return { base: [], paths: [], storageFailed: false };
  try {
    return storedPicks(window.localStorage.getItem(GAME_PICKS_KEY));
  } catch {
    return { base: visitPicks?.base ?? [], paths: visitPicks?.paths ?? [], storageFailed: true };
  }
}

export function useGamePicks() {
  const [state, setState] = useState<PicksState>(initialPicks);
  const current = useRef(state);

  const update = useCallback((next: PicksState) => {
    current.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key !== GAME_PICKS_KEY && event.key !== null) return;
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
        // A queued event may describe older bytes than a local pick just saved.
        update(storedPicks(window.localStorage.getItem(GAME_PICKS_KEY)));
      } catch {
        update({ ...current.current, storageFailed: true });
      }
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [update]);

  const toggle = useCallback((path: string) => {
    if (!isGamePath(path)) return;
    const wantsPinned = !current.current.paths.includes(path);
    let base = current.current.base;
    let held = current.current.paths;
    let canRead = false;
    try {
      base = readPaths(window.localStorage.getItem(GAME_PICKS_KEY));
      held = mergeVisitPicks(base);
      canRead = true;
    } catch { /* keep the current visit's picks when reading is blocked */ }
    const paths = wantsPinned ? held.includes(path) ? held : [...held, path] : held.filter(item => item !== path);
    const storageFailed = !canRead || !savePaths(paths);
    if (storageFailed) {
      visitPicks = { base, paths };
      releasePickHold ??= holdPendingSave(retryPickSave);
      toast.warning(GAME_PICKS_STORAGE_WARNING, { id: 'game-picks-storage' });
    }
    update({ base: storageFailed ? base : paths, paths, storageFailed });
  }, [update]);

  return { paths: state.paths, storageFailed: state.storageFailed, toggle };
}
