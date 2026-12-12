import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { holdPendingSave } from '@/lib/safeStorage';
import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';

type SaveResult = 'written' | 'moved' | 'failed';
type Options = {
  prepare?: (current: string | null) => boolean;
  finish?: (result: SaveResult) => void;
  retry?: boolean;
  failureMessage?: string;
  continueOnFailure?: boolean;
};
type Task = Options & {
  bytes: string | null;
  expected: string | null | undefined;
  attempted: boolean;
  earlierAttempts?: Set<string | null>;
};

export function useFrontOfficeSave(saveKey: string) {
  const confirmed = useRef<string | null>();
  const held = useRef<Task | null>(null);
  const writing = useRef(false);
  const hold = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<'idle' | 'pending' | 'failed' | 'moved'>('idle');

  const release = useCallback(() => {
    hold.current?.();
    hold.current = null;
  }, []);
  useLayoutEffect(() => () => {
    writing.current = false;
    held.current = null;
    release();
  }, [release]);

  const retry = useCallback(function retry(): boolean {
    const task = held.current;
    if (!task) return true;
    if (writing.current) return false;
    const mutate = (): SaveResult => {
      if (held.current !== task) return 'failed';
      try {
        const current = localStorage.getItem(saveKey);
        const acknowledged = task.attempted && current === task.bytes;
        if (task.expected === undefined) return 'failed';
        if (current !== task.expected && !acknowledged && !task.earlierAttempts?.has(current)) return 'moved';
        if (task.prepare) {
          const ready = task.prepare(current);
          if (localStorage.getItem(saveKey) !== current) return 'moved';
          if (!ready) return 'failed';
        }
        if (!acknowledged) {
          task.attempted = true;
          if (task.bytes === null) localStorage.removeItem(saveKey);
          else localStorage.setItem(saveKey, task.bytes);
        }
        if (localStorage.getItem(saveKey) !== task.bytes) return 'failed';
        confirmed.current = task.bytes;
        return 'written';
      } catch {
        return 'failed';
      }
    };
    const finish = (result: SaveResult) => {
      if (held.current !== task) return;
      writing.current = false;
      const keep = result === 'failed' && task.retry !== false;
      if (!keep) {
        held.current = null;
        release();
      }
      setStatus(keep ? 'failed' : result === 'moved' ? 'moved' : 'idle');
      task.finish?.(result);
    };

    if (!hasCareerSaveLock()) {
      const result = mutate();
      if (result === 'failed' && task.retry !== false) hold.current ??= holdPendingSave(retry);
      finish(result);
      return result === 'written';
    }
    writing.current = true;
    hold.current ??= holdPendingSave(retry);
    setStatus('pending');
    void withCareerSaveLock(localCareerSaveLockName(saveKey), mutate).then(finish, () => finish('failed'));
    return false;
  }, [release, saveKey]);

  const write = useCallback((bytes: string | null, options?: Options) => {
    const previous = held.current;
    if (writing.current || (previous && (!previous.continueOnFailure || !options?.continueOnFailure))) return false;
    const earlierAttempts = previous?.earlierAttempts ?? (previous ? new Set<string | null>() : undefined);
    if (previous?.attempted) earlierAttempts?.add(previous.bytes);
    held.current = { bytes, expected: confirmed.current, attempted: false, earlierAttempts, ...options };
    return retry();
  }, [retry]);

  return {
    confirmed, status, failureMessage: held.current?.failureMessage,
    canContinue: held.current?.continueOnFailure === true, retry, write,
  };
}

export type FrontOfficeSave = ReturnType<typeof useFrontOfficeSave>;

/** Preserve the exact old recap once before installing its generated draft. */
export function keepFrontOfficeRecap(path: string, raw: string, current: string | null): boolean {
  const entry = routeSaveEntry(path);
  if (!entry) return false;
  const backup = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === raw);
  if (backup !== undefined) return true;
  if (current !== raw) return false;
  const copy = copyAside(entry, localStorage, undefined, false, { raw, slot: 1 });
  return !!(copy.ok && copy.backupKey && localStorage.getItem(copy.backupKey) === raw);
}
