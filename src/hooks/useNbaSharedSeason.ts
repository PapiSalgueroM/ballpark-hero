import { useEffect, useRef, useState } from 'react';
import type { NbaSharedSeason } from '@/lib/nbaSharedSeason';
import {
  commitNbaSharedSeason,
  loadNbaSharedSeason,
  NbaSharedSeasonConflict,
  type NbaSharedSeasonChange,
} from '@/lib/nbaSharedSeasonSave';

const CHANNEL = 'dukb-nba-shared-season';

function newest(current: NbaSharedSeason | null, received: NbaSharedSeason | null) {
  return current && received?.id === current.id && received.revision < current.revision ? current : received;
}

export function useNbaSharedSeason() {
  const [world, setWorld] = useState<NbaSharedSeason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const saving = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    let alive = true;
    let generation = 0;
    const refresh = async () => {
      const request = ++generation;
      try {
        const next = await loadNbaSharedSeason();
        if (!alive || request !== generation) return;
        setWorld(previous => newest(previous, next));
        if (!saving.current) {
          setError(null);
          setPending(false);
        }
      } catch {
        if (!alive || request !== generation || saving.current) return;
        setError('The shared season could not be opened. Check that this browser allows storage, then reload.');
        setPending(false);
      }
    };
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel.current = new BroadcastChannel(CHANNEL);
        channel.current.onmessage = () => { void refresh(); };
      }
    } catch {
      // The saved season still loads and refreshes on focus.
    }
    window.addEventListener('focus', refresh);
    void refresh();
    return () => {
      alive = false;
      window.removeEventListener('focus', refresh);
      channel.current?.close();
      channel.current = null;
    };
  }, []);

  const commit = async (change: NbaSharedSeasonChange) => {
    if (pending || saving.current || (error && !world)) return false;
    saving.current = true;
    setPending(true);
    try {
      const next = await commitNbaSharedSeason(world, change);
      setWorld(previous => newest(previous, next));
      setError(null);
      if (!next || next.revision === world?.revision) return false;
      try {
        channel.current?.postMessage(next.revision);
      } catch {
        // A missed notification cannot undo the saved revision.
      }
      return true;
    } catch (failure) {
      if (failure instanceof NbaSharedSeasonConflict) {
        const latest = await loadNbaSharedSeason().catch(() => world);
        setWorld(previous => newest(previous, latest));
        setError(failure.message);
      } else {
        setError('The change could not be saved. Your previous season is safe. Try the action again.');
      }
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  };

  return { world, error, pending, commit };
}
