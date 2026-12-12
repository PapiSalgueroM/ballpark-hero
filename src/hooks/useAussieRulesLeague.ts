import { useLayoutEffect, useRef, useState } from 'react';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { createLeague, CURRENT_CLUB_SET, LEGACY_SAVE_KEY, readLeagueSave, reduceLeague, SAVE_KEY, SLUG, switchClubSet, type LeagueAction, type LeagueState } from '@/lib/aussieRulesLeague';
import { markRestoredFinish } from '@/lib/restoredFinish';
import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { holdPendingSave } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';

const unreadableSave = 'This save could not be read. Start a new career below; the old save is left where it is.';
const lockRefused = 'This browser could not reserve the career save. Try the action again.';
const nameRefused = 'Could not save the club name change. Your saved career is still available. Try Switch again.';
const SAVE_LOCK = localCareerSaveLockName(SAVE_KEY);
type PendingWrite = { bytes: string | null; attempted: boolean; legacy?: string };

function readBytes(key = SAVE_KEY): string | null | undefined {
  try { return localStorage.getItem(key); }
  catch { return undefined; }
}

function load() {
  const raw = readBytes();
  const loaded = readLeagueSave(raw ?? null);
  const notice = raw === undefined ? 'This browser could not load your save. You can still play.' : raw && !loaded ? unreadableSave : null;
  return { raw, loaded, notice };
}

export function useAussieRulesLeague() {
  const [initial] = useState(load);
  const [state, setState] = useState<LeagueState | null>(initial.loaded);
  const [storageNotice, setStorageNotice] = useState<string | null>(initial.notice);
  const [savePending, setSavePending] = useState(false);
  const stateRef = useRef(state);
  const savedBytes = useRef(initial.raw);
  const lockJob = useRef<object | null>(null);
  const pendingWrite = useRef<PendingWrite | null>(null);
  const saveHold = useRef<(() => void) | null>(null);
  const nameSwitch = useRef<{ before: string; from: LeagueState; next: LeagueState; bytes: string; attempted: boolean } | null>(null);
  useLayoutEffect(() => () => {
    lockJob.current = null;
    pendingWrite.current = null;
    saveHold.current?.();
    saveHold.current = null;
  }, []);
  // One record per season: the hook only counts a finish it watched happen, so a restore stays quiet.
  useGameCompletion(SLUG, state?.phase === 'seasonOver', undefined);

  const activate = (next: LeagueState | null) => {
    stateRef.current = next;
    setState(next);
  };

  const adoptNewSave = (raw: string | null | undefined): boolean => {
    if (raw === undefined || raw === (savedBytes.current ?? null)) return false;
    const loaded = readLeagueSave(raw);
    if (loaded?.phase === 'seasonOver' && stateRef.current?.phase !== 'seasonOver') markRestoredFinish(SLUG);
    savedBytes.current = raw;
    pendingWrite.current = null;
    nameSwitch.current = null;
    refreshSaveHold();
    activate(loaded);
    setStorageNotice(loaded ? 'This career changed in another tab. The latest save is open.'
      : raw === null ? 'This career was cleared in another tab.' : unreadableSave);
    return true;
  };

  function refreshSaveHold() {
    if (lockJob.current || pendingWrite.current) {
      saveHold.current ??= holdPendingSave(() => {
        if (lockJob.current) return false;
        return !pendingWrite.current || guarded(savePrepared);
      });
    } else {
      saveHold.current?.();
      saveHold.current = null;
    }
  }

  function guarded(mutate: () => boolean, applied?: () => void, refused = lockRefused): boolean {
    if (lockJob.current) return false;
    const run = () => {
      const changed = mutate();
      if (changed) applied?.();
      return changed;
    };
    if (!hasCareerSaveLock()) return run();
    const job = {};
    lockJob.current = job;
    setSavePending(true);
    refreshSaveHold();
    const finish = () => {
      if (lockJob.current !== job) return;
      lockJob.current = null;
      setSavePending(false);
      refreshSaveHold();
    };
    void withCareerSaveLock(SAVE_LOCK, () => lockJob.current === job && run()).then(finish, () => {
      if (lockJob.current === job) setStorageNotice(refused);
      finish();
    });
    return false;
  }

  function acknowledgeWrite(pending: PendingWrite) {
    savedBytes.current = pending.bytes;
    pendingWrite.current = null;
    setStorageNotice(null);
    if (pending.legacy !== undefined && readBytes(LEGACY_SAVE_KEY) === pending.legacy) {
      try { localStorage.removeItem(LEGACY_SAVE_KEY); } catch { /* A verified full season opens first anyway. */ }
    }
    refreshSaveHold();
  }

  function sourceMoved(raw: string | null | undefined): boolean {
    const pending = pendingWrite.current;
    if (pending?.attempted && raw === pending.bytes) {
      acknowledgeWrite(pending);
      return false;
    }
    // An uncertain readback after a write is neither a receipt nor a newer readable career.
    if (pending?.attempted && typeof raw === 'string' && raw !== savedBytes.current && !readLeagueSave(raw)) return false;
    return adoptNewSave(raw);
  }

  function savePrepared(): boolean {
    const pending = pendingWrite.current;
    if (!pending) return true;
    const stored = readBytes();
    if (sourceMoved(stored)) return false;
    if (!pendingWrite.current) return true;
    const refuse = () => {
      setStorageNotice(pending.bytes === null ? 'This browser could not remove your old save.'
        : 'Your season is running here, but this browser could not save it.');
      refreshSaveHold();
      return false;
    };
    if (stored === undefined || stored !== (savedBytes.current ?? null)) return refuse();
    try {
      pending.attempted = true;
      if (pending.bytes === null) localStorage.removeItem(SAVE_KEY);
      else localStorage.setItem(SAVE_KEY, pending.bytes);
      if (localStorage.getItem(SAVE_KEY) !== pending.bytes) return refuse();
      acknowledgeWrite(pending);
      return true;
    } catch { return refuse(); }
  }

  function retrySave(): boolean {
    return !lockJob.current && (!pendingWrite.current || guarded(savePrepared));
  }

  const write = (next: LeagueState | null, legacy?: string): boolean => {
    const stored = readBytes();
    // Recheck the exact base after the reducer before publishing or saving the next state.
    if (sourceMoved(stored)) return false;
    if (stored !== undefined && stored !== (savedBytes.current ?? null)) return false;
    const pending = { bytes: next ? JSON.stringify(next) : null, attempted: false, legacy };
    pendingWrite.current = pending;
    if (!savePrepared() && pendingWrite.current !== pending) return false;
    activate(next);
    return true;
  };

  const start = (seed: number, clubId: string, applied?: () => void): boolean => {
    const legacy = readBytes(LEGACY_SAVE_KEY) ?? undefined;
    return guarded(() => {
      // A new career uses the current clubs. An existing one keeps its saved club set.
      const next = createLeague(seed, clubId, CURRENT_CLUB_SET, true);
      return next !== null && write({ ...next, worldId: newSimulationWorldId() }, legacy);
    }, applied);
  };
  const dispatch = (action: LeagueAction, applied?: () => void): boolean => guarded(() => {
    if (sourceMoved(readBytes())) return false;
    const current = stateRef.current;
    if (!current) return false;
    const next = reduceLeague(current, action);
    return next !== current && write(next);
  }, applied);
  const reset = (applied?: () => void) => guarded(() => write(null), applied);
  /** Round 1572: an invented league career plays on under the real AFL names; nothing else changes. */
  function writeClubNames(): boolean {
    if (pendingWrite.current && !savePrepared()) return false;
    const current = stateRef.current;
    const before = savedBytes.current;
    if (!current || current.clubSet) return false;
    const refuse = () => {
      setStorageNotice(nameRefused);
      return false;
    };
    if (!before) return refuse();
    let pending = nameSwitch.current;
    if (!pending || pending.before !== before || pending.from !== current) {
      const next = switchClubSet(current);
      const bytes = JSON.stringify(next);
      if (!readLeagueSave(bytes)) return refuse();
      pending = { before, from: current, next, bytes, attempted: false };
      nameSwitch.current = pending;
    }
    const { bytes } = pending;
    const owns = (raw: string | null) => raw === before || (pending.attempted && raw === bytes);
    const moved = (raw: string | null) => {
      // A write that landed without a receipt can face the same unreadable response on retry.
      if (pending.attempted && raw !== null && !readLeagueSave(raw)) return refuse();
      nameSwitch.current = null;
      adoptNewSave(raw);
      return false;
    };
    try {
      const stored = localStorage.getItem(SAVE_KEY);
      if (!owns(stored)) return moved(stored);
      const entry = routeSaveEntry('/aussie-rules-manager');
      if (!entry) return refuse();
      let backup = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === before);
      if (backup === undefined && stored === before) {
        const copy = copyAside(entry, localStorage, undefined, false, { raw: before, slot: 1 });
        if (copy.ok && copy.backupKey) backup = copy.backupKey;
      }
      const kept = backup !== undefined && localStorage.getItem(backup) === before;
      const active = localStorage.getItem(SAVE_KEY);
      if (!owns(active)) return moved(active);
      if (!kept) return refuse();
      if (active === before) {
        pending.attempted = true;
        localStorage.setItem(SAVE_KEY, bytes);
      }
      if (localStorage.getItem(SAVE_KEY) !== bytes) return refuse();
      savedBytes.current = bytes;
      nameSwitch.current = null;
      activate(pending.next);
      setStorageNotice(null);
      return true;
    } catch { return refuse(); }
  }
  const switchNames = (applied?: () => void): boolean => guarded(writeClubNames, applied, nameRefused);
  return { state, start, dispatch, reset, switchNames, storageNotice, savePending, saveFailed: pendingWrite.current !== null, retrySave };
}
