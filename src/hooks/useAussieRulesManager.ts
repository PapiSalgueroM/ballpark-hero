import { useRef, useState } from 'react';
import { markRestoredFinish } from '@/lib/restoredFinish';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { createManager, readManagerSave, reduceManager, replayManager, SAVE_KEY, SLUG, type ManagerAction, type ManagerSave, type ManagerState } from '@/lib/aussieRulesManager';

function readBytes() {
  try { return localStorage.getItem(SAVE_KEY); } catch { return undefined; }
}

function load() {
  const raw = readBytes();
  return { raw, loaded: readManagerSave(raw ?? null),
    notice: raw === undefined ? 'This browser could not load your save. You can still play.' : null };
}

export function useAussieRulesManager() {
  const [initial] = useState(load);
  const [state, setState] = useState<ManagerState | null>(initial.loaded?.state ?? null);
  const [storageNotice, setStorageNotice] = useState<string | null>(initial.notice);
  const stateRef = useRef(state);
  const savedBytes = useRef(initial.raw);
  const saveRef = useRef<ManagerSave | null>(initial.loaded?.save ?? null);
  useGameCompletion(SLUG, state?.phase === 'complete', undefined);

  // A second tab may have advanced this exact ten-round save, or
  // replaced it by starting the full league. Never replay a stale click.
  const adoptChangedSave = (current: string | null | undefined) => {
    if (current === undefined || current === (savedBytes.current ?? null)) return false;
    const loaded = readManagerSave(current);
    if (loaded?.state.phase === 'complete' && stateRef.current?.phase !== 'complete') markRestoredFinish(SLUG);
    savedBytes.current = current;
    saveRef.current = loaded?.save ?? null;
    stateRef.current = loaded?.state ?? null;
    setState(stateRef.current);
    setStorageNotice(loaded ? 'Another tab changed your season. The latest save is open.'
      : current === null ? 'Another tab cleared this season. Reload to check for a full league career.'
        : 'The season changed in another tab and could not be read.');
    return true;
  };

  const commit = (next: ManagerState | null, save: ManagerSave | null) => {
    const stored = readBytes();
    if (adoptChangedSave(stored)) return false;
    let written = false;
    if (stored !== undefined) {
      try {
        const bytes = save ? JSON.stringify(save) : null;
        if (bytes === null) localStorage.removeItem(SAVE_KEY);
        else localStorage.setItem(SAVE_KEY, bytes);
        const receipt = readBytes();
        if (receipt === bytes) {
          savedBytes.current = bytes;
          written = true;
        } else if (adoptChangedSave(receipt)) return false;
      } catch { /* Keep the last known value for the next action. */ }
    }
    stateRef.current = next;
    saveRef.current = save;
    setState(next);
    setStorageNotice(written ? null : next ? 'Your season is running here, but this browser could not save it.'
      : 'This browser could not remove your old save.');
    return true;
  };
  const start = (seed: number, clubId: string): boolean => {
    const next = createManager(seed, clubId);
    if (!next) return false;
    const save: ManagerSave = { version: 1, seed, clubId, actions: [] };
    return commit(next, save);
  };
  const dispatch = (action: ManagerAction): boolean => {
    const current = stateRef.current;
    const save = saveRef.current;
    if (!current || !save) return false;
    const next = reduceManager(current, action);
    if (next === current) return false;
    const actions = [...save.actions];
    // Only the final pre-match lineup affects replay; consecutive edits replace it.
    if (action.type === 'lineup') {
      if (actions[actions.length - 1]?.type === 'lineup') actions.pop();
      const beforeLineup = replayManager(save.seed, save.clubId, actions)!;
      const isOriginal = action.starters.every((id, index) => id === beforeLineup.starters[index]) && action.bench.every((id, index) => id === beforeLineup.bench[index]);
      if (!isOriginal) actions.push({ ...action, starters: [...action.starters], bench: [...action.bench] });
    } else actions.push({ ...action });
    const nextSave: ManagerSave = { ...save, actions };
    return commit(next, nextSave);
  };
  const reset = () => commit(null, null);
  return { state, start, dispatch, reset, storageNotice };
}
