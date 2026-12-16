import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { hasCareerSaveLock, withCareerSaveLock } from '@/lib/careerSaveLock';
import { holdPendingSave } from '@/lib/safeStorage';

export function useNrlSaveMutation() {
  const [pending, setPending] = useState(false);
  const job = useRef<{ release: () => void } | null>(null);
  useLayoutEffect(() => () => {
    job.current?.release();
    job.current = null;
  }, []);
  const isPending = useCallback(() => job.current !== null, []);
  const write = useCallback(function write<T>(
    saveKey: string, mutate: () => T, finish: (result: T) => void, failed: T,
  ): T | 'queued' {
    if (job.current) return 'queued';
    if (!hasCareerSaveLock()) {
      const result = mutate();
      finish(result);
      return result;
    }
    const queued = { release: holdPendingSave(() => false) };
    job.current = queued;
    setPending(true);
    const complete = (result: T) => {
      if (job.current !== queued) return;
      job.current = null;
      setPending(false);
      try { finish(result); } finally { queued.release(); }
    };
    void withCareerSaveLock(`dukb-nrl-save:${saveKey}`, () => job.current === queued ? mutate() : failed)
      .then(complete, () => complete(failed));
    return 'queued';
  }, []);
  return { pending, isPending, write };
}
