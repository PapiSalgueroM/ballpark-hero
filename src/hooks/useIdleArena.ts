/**
 * Round 288: the running arena. The engine is src/lib/idleArena.ts; this is
 * the clock, the save and the floaters.
 *
 * The clock ticks every 100ms off the real time (not a fixed step). Round 438:
 * a tick that lands hours late did not measure hours of play, it measured a tab
 * that was hidden, frozen or asleep, so tick pays that gap as away time (half
 * rate, eight hours an absence) exactly as a closed tab is paid. The save is
 * written for each player action, every five seconds, and on close when the
 * slot is available. The load path pays elapsed time since the saved tick.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOwnedTimeouts } from '@/hooks/useOwnedTimeouts';
import { useLocalCareerSave } from '@/hooks/useLocalCareerSave';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { recordCompletion } from '@/lib/completions';
import {
  SAVE_KEY, TICK_MS, type ArenaState,
  newState, loadSave, serialize, tick, applyOffline, tap, buyGen, buyUpgrade, buyPerk, lift, affordable, growthOf,
  GENERATORS, type Perk,
} from '@/lib/idleArena';

export interface Floater { id: number; text: string; x: number; y: number }

/** Round 530: what the last trophy lift produced, for the lift card. Both
 *  numbers are read off the engine's own before and after states, never
 *  recomputed on the page. */
export interface LiftResult { lifted: number; total: number; seq: number }

const SAVE_EVERY_MS = 5000;
const SAVE_LOCK = localCareerSaveLockName(SAVE_KEY);

type ArenaAction = {
  apply: (state: ArenaState) => ArenaState;
  onSaved?: (previous: ArenaState, next: ArenaState) => void;
};

function readState() {
  const now = Date.now();
  let raw: string | null = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { /* storage blocked: a fresh arena every visit */ }
  const loaded = loadSave(raw, now);
  if (!loaded) return { raw, state: newState(now), offline: null, fresh: true };
  const { state, earned, seconds } = applyOffline(loaded, now);
  return { raw, state, offline: earned > 0 ? { earned, seconds } : null, fresh: false };
}

export function useIdleArena() {
  const [boot] = useState(readState);
  const [state, setState] = useState<ArenaState>(boot.state);
  const [offline, setOffline] = useState(boot.offline);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [lastLift, setLastLift] = useState<LiftResult | null>(null);
  const stateRef = useRef(state);
  const floaterId = useRef(0);
  const liftSeq = useRef(0);
  const { confirmed, status, retry, write } = useLocalCareerSave(SAVE_KEY);
  if (confirmed.current === undefined) confirmed.current = boot.raw;
  const writing = useRef(false);
  const stale = useRef(false);
  const actions = useRef<ArenaAction[]>([]);
  const publish = useCallback((next: ArenaState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const save = useCallback(function save() {
    if (writing.current || stale.current) return;
    const previous = stateRef.current;
    const queued = actions.current.splice(0);
    const received: (() => void)[] = [];
    let next = previous;
    for (const action of queued) {
      const before = next;
      const after = action.apply(before);
      if (after !== before && action.onSaved) received.push(() => action.onSaved?.(before, after));
      next = after;
    }
    const foreground = next !== previous;
    const bytes = serialize(next);
    if (bytes === confirmed.current) return;
    writing.current = true;
    write(bytes, {
      retry: foreground,
      finish: result => {
        if (foreground && result === 'failed') return;
        writing.current = false;
        if (result === 'moved') {
          stale.current = true;
          actions.current = [];
          return;
        }
        if (result === 'written' && foreground) {
          publish(next);
          received.forEach(accept => accept());
        }
        if (actions.current.length) save();
      },
    });
  }, [confirmed, publish, write]);

  const play = useCallback((apply: ArenaAction['apply'], onSaved?: ArenaAction['onSaved']) => {
    if (stale.current || status === 'failed') return;
    actions.current.push({ apply, onSaved });
    save();
  }, [save, status]);

  // A pending snapshot owns its exact state. The next tick still uses elapsed time.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (!writing.current && !stale.current) publish(tick(stateRef.current, Date.now()).state);
    }, TICK_MS);
    return () => window.clearInterval(t);
  }, [publish]);

  useEffect(() => {
    // Closing may end the document before a queued lock is granted.
    const close = () => {
      if (writing.current || stale.current) return;
      const expected = confirmed.current;
      const bytes = serialize(stateRef.current);
      const flush = () => {
        if (writing.current || stale.current || confirmed.current !== expected) return;
        try {
          const active = localStorage.getItem(SAVE_KEY);
          if (active !== expected || active === bytes) return;
          localStorage.setItem(SAVE_KEY, bytes);
          if (localStorage.getItem(SAVE_KEY) === bytes) confirmed.current = bytes;
        } catch { /* The active writer handles storage trouble. */ }
      };
      const locks = navigator.locks;
      if (typeof locks?.request !== 'function') { flush(); return; }
      void locks.request(SAVE_LOCK, { mode: 'exclusive', ifAvailable: true }, lock => {
        if (lock) flush();
      }).catch(() => undefined);
    };
    const t = window.setInterval(save, SAVE_EVERY_MS);
    window.addEventListener('beforeunload', close);
    window.addEventListener('pagehide', close);
    document.addEventListener('visibilitychange', close);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('beforeunload', close);
      window.removeEventListener('pagehide', close);
      document.removeEventListener('visibilitychange', close);
      close();
    };
  }, [confirmed, save]);

  /* Round 195's rule, the tycoon shape (see useHallOfChampions): one unscored
     mark per sitting, on the first signing, behind a ref so marking never
     re-renders the loop. Taps do not count as a sitting; a signing does. */
  const sessionMarkedRef = useRef(false);
  const markSessionPlay = useCallback(() => {
    if (sessionMarkedRef.current) return;
    sessionMarkedRef.current = true;
    recordCompletion('/idle-arena');
  }, []);

  /* Round 657: the floater timer is owned by the page (useOwnedTimeouts). */
  const later = useOwnedTimeouts();

  const doTap = useCallback((x: number, y: number) => {
    play(tap, (previous, next) => {
      const gained = next.points - previous.points;
      const id = ++floaterId.current;
      setFloaters(f => [...f.slice(-11), { id, text: `+${gained < 10 ? gained.toFixed(1) : Math.floor(gained)}`, x, y }]);
      later(() => setFloaters(f => f.filter(fl => fl.id !== id)), 700);
    });
  }, [later, play]);

  const doBuy = useCallback((genId: string, mode: 1 | 10 | 'max') => {
    play(s => {
      const g = GENERATORS.find(x => x.id === genId);
      if (!g) return s;
      const n = mode === 'max' ? affordable(g, s.owned[g.id] ?? 0, s.points, growthOf(s, g.id)) : mode;
      return n > 0 ? buyGen(s, genId, n) : s;
    }, markSessionPlay);
  }, [markSessionPlay, play]);

  const doUpgrade = useCallback((id: string) => play(s => buyUpgrade(s, id)), [play]);
  const doLift = useCallback(() => play(s => lift(s, Date.now()), (previous, next) => {
    setLastLift({ lifted: next.trophies - previous.trophies, total: next.trophies, seq: ++liftSeq.current });
  }), [play]);
  const dismissLift = useCallback(() => setLastLift(null), []);
  const dismissOffline = useCallback(() => setOffline(null), []);
  /* Round 957: the trophy room. The engine refuses a level the cabinet cannot
     cover and hands the same state back, so a double tap cannot overspend. */
  const doPerk = useCallback((id: Perk['id']) => play(s => buyPerk(s, id)), [play]);

  return {
    state, fresh: boot.fresh, offline, dismissOffline, floaters, doTap, doBuy, doUpgrade, doLift, lastLift, dismissLift, doPerk,
    saveStatus: status, retrySave: retry,
  };
}
