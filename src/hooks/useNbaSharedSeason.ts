import { useEffect, useRef, useState } from 'react';
import { NBA_SHARED_ROUNDS, type NbaSharedSeason } from '@/lib/nbaSharedSeason';
import { nbaSharedRoundWindows } from '@/lib/nbaSharedCalendar';
import { advanceNbaSharedSeasonWithEvents, type NbaSharedTurnCommand } from '@/lib/nbaSharedSeasonEvents';
import {
  commitNbaSharedSeason,
  loadNbaSharedSeason,
  NbaSharedSeasonConflict,
  type NbaSharedSeasonChange,
} from '@/lib/nbaSharedSeasonSave';

const CHANNEL = 'dukb-nba-shared-season';
const REGULAR_SEASON_BATCH_ROUNDS = 5;

function newest(current: NbaSharedSeason | null, received: NbaSharedSeason | null) {
  return current && received?.id === current.id && received.revision < current.revision ? current : received;
}

export function useNbaSharedSeason() {
  const [world, setWorld] = useState<NbaSharedSeason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [simulationTargetRound, setSimulationTargetRound] = useState<number | null>(null);
  const saving = useRef(false);
  const pauseRequested = useRef(false);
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
      pauseRequested.current = true;
      window.removeEventListener('focus', refresh);
      channel.current?.close();
      channel.current = null;
    };
  }, []);

  const runSave = async (change: NbaSharedSeasonChange, shouldContinue?: (latest: NbaSharedSeason) => boolean) => {
    if (pending || saving.current || (error && !world)) return false;
    saving.current = true;
    setPending(true);
    let previous = world;
    let wrote = false;
    try {
      do {
        const next = await commitNbaSharedSeason(previous, change);
        setWorld(current => newest(current, next));
        if (!next || next.revision === previous?.revision) break;
        previous = next;
        wrote = true;
        try {
          channel.current?.postMessage(next.revision);
        } catch {
          // A missed notification cannot undo the saved revision.
        }
      } while (previous && shouldContinue?.(previous));
      setError(null);
      return wrote;
    } catch (failure) {
      if (failure instanceof NbaSharedSeasonConflict) {
        const latest = await loadNbaSharedSeason().catch(() => previous);
        setWorld(current => newest(current, latest));
        setError(failure.message);
      } else if (shouldContinue && wrote && previous) {
        setError(`Saved through round ${previous.league.round - 1}. Try again to continue.`);
      } else {
        setError('The change could not be saved. Your previous season is safe. Try the action again.');
      }
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  };

  const commit = (change: NbaSharedSeasonChange) => runSave(change);

  const simulateRegularSeason = async (role: NbaSharedTurnCommand['role'], throughDate?: string) => {
    if (pending || saving.current || world?.phase !== 'regular') return false;
    const throughRound = throughDate === undefined ? NBA_SHARED_ROUNDS
      : nbaSharedRoundWindows(world).find(window => window.end === throughDate)?.round;
    if (throughRound === undefined || throughRound < world.league.round) return false;
    pauseRequested.current = false;
    setSimulationTargetRound(throughRound);
    try {
      return await runSave(current => current && advanceNbaSharedSeasonWithEvents(current, {
        worldId: current.id, season: current.league.season, round: current.league.round,
        action: 'sim-regular-season', role,
      }, Math.min(REGULAR_SEASON_BATCH_ROUNDS, throughRound - current.league.round + 1)),
      latest => !pauseRequested.current && latest.phase === 'regular' && latest.league.round <= throughRound);
    } finally {
      setSimulationTargetRound(null);
    }
  };

  const pauseRegularSeason = () => { pauseRequested.current = true; };

  return {
    world, error, pending, commit, simulateRegularSeason, pauseRegularSeason,
    simulationTargetRound, simulatingRegularSeason: simulationTargetRound !== null,
  };
}
