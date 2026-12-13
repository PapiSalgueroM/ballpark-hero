import { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { nhlConnectionsPuzzles } from '@/data/nhlConnectionsPuzzles';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useDailyPuzzle } from '@/hooks/useDailyPuzzle';
import { isSportConnectionsLog } from '@/lib/dailySaveShapes';
import { isSameConnectionsGroup } from '@/lib/connectionsSolvedMatch';
import { createConnectionsDraftStorage } from '@/lib/connectionsDraftStorage';
import { fetchNhlConnectionsPuzzles } from '@/lib/fetchNhlConnectionsPuzzles';
import { dailyIndex, getTodayET } from '@/lib/dateUtils';
import { emptyNhlDrafts, nhlDraftKey, nhlDraftScope, parseNhlDrafts, toggleNhlDraft, type NhlConnectionDrafts } from '@/lib/nhlConnectionDrafts';

/**
 * NHL Connections, direct port of useNbaConnections/useNflConnections
 * (task #26). Keep the connections hooks in lockstep.
 */
function isValidNhlPuzzle(p: { groups: { players: string[] }[] }): boolean {
  const all = p.groups.flatMap((g) => g.players);
  const unique = new Set(all);
  const expectedPerGroup = p.groups[0]?.players.length ?? 5;
  return p.groups.length === 4 && p.groups.every((g) => g.players.length === expectedPerGroup) && unique.size === p.groups.length * expectedPerGroup;
}

const validNhlPuzzles = nhlConnectionsPuzzles.filter(isValidNhlPuzzle);
const fallbackNhlPuzzles = validNhlPuzzles.length > 0 ? validNhlPuzzles : nhlConnectionsPuzzles;

export type NhlConnStatus = 'playing' | 'complete';

export type NhlConnMode = 'daily' | 'unlimited';

export interface SolvedGroup {
  theme: string;
  players: string[];
  difficulty: 'yellow' | 'green' | 'blue' | 'purple';
}

// Action events stored in the daily action log
type NhlConnAction =
  | { t: 'ok'; theme: string; players: string[]; diff: 'yellow' | 'green' | 'blue' | 'purple' }
  | { t: 'x' };

type Puzzle = (typeof fallbackNhlPuzzles)[number];

function shufflePlayers(players: string[], seed: number): string[] {
  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = (seed * (i + 1) + 13) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function useNhlConnections() {
  // ---- MODE ----------------------------------------------------------------
  const [mode, setMode] = useState<NhlConnMode>('daily');
  const [warningScope, setWarningScope] = useState<string | null>(null);
  const [draftStorage] = useState(() => createConnectionsDraftStorage(scope => {
    setWarningScope(current => current === scope ? null : current);
  }));
  useLayoutEffect(() => draftStorage.releasePending, [draftStorage]);

  // ---- SUPABASE POOL -------------------------------------------------------
  const [puzzlePool, setPuzzlePool] = useState<Puzzle[]>(fallbackNhlPuzzles);
  const [isLoadingPool, setIsLoadingPool] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchNhlConnectionsPuzzles().then((pool) => {
      if (cancelled) return;
      if (pool.length > 0) setPuzzlePool(pool as Puzzle[]);
      const loadedPool = pool.length > 0 ? pool : fallbackNhlPuzzles;
      try {
        const raw = localStorage.getItem(nhlDraftKey('unlimited'));
        const savedIndex = loadedPool.findIndex(candidate => {
          const names = candidate.groups.flatMap(group => group.players);
          return parseNhlDrafts(raw, nhlDraftScope('unlimited', candidate.id, ''), names, names) !== null;
        });
        if (savedIndex >= 0) setUnlimitedIndex(savedIndex);
      } catch { /* No valid notes: retain the ordinary random draw. */ }
      setIsLoadingPool(false);
    });
    return () => { cancelled = true; };
  }, []);

  const todaysPuzzle = useMemo(
    () => (puzzlePool.length > 0 ? puzzlePool[dailyIndex(getTodayET(), puzzlePool.length)] : null),
    [puzzlePool],
  );

  // ---- DAILY ---------------------------------------------------------------
  const {
    puzzle: dailyPuzzle,
    guesses: dailyActions,
    addGuess: addDailyAction,
    gameStatus: rawDailyStatus,
    isLoading,
    reset: resetDailyHook,
    todayStr,
    takeNewerSave,
  } = useDailyPuzzle<Puzzle, NhlConnAction>({
    gameSlug: 'nhl-connections',
    puzzles: fallbackNhlPuzzles,
    supabasePuzzle: todaysPuzzle,
    getPuzzleId: (p) => p.id,
    maxGuesses: 999, // ends via isWon / isLost only
    isWon: (g, puzzle) => g.filter(a => a.t === 'ok').length >= puzzle.groups.length,
    isLost: (g) => 4 - g.filter(a => a.t === 'x').length <= 0,
    deserializeGuesses: (raw) => raw as NhlConnAction[],
    isValidGuesses: isSportConnectionsLog,
  });

  // Derived daily state
  const dailySolvedGroups: SolvedGroup[] = dailyActions
    .filter((a): a is Extract<NhlConnAction, { t: 'ok' }> => a.t === 'ok')
    .map(a => ({ theme: a.theme, players: a.players, difficulty: a.diff }));
  const dailyLives = 4 - dailyActions.filter(a => a.t === 'x').length;

  // Auto-reveal remaining groups when lives hit 0 (mirrors original behavior)
  const dailySolvedGroupsFinal = useMemo(() => {
    if (dailyLives > 0 || !dailyPuzzle) return dailySolvedGroups;
    const remaining = dailyPuzzle.groups.filter(
      g => !dailySolvedGroups.some(s => isSameConnectionsGroup(s, g))
    );
    return [
      ...dailySolvedGroups,
      ...remaining.map(g => ({ theme: g.theme, players: g.players, difficulty: g.difficulty })),
    ];
  }, [dailyLives, dailySolvedGroups, dailyPuzzle]);

  // ---- UNLIMITED -----------------------------------------------------------
  const [unlimitedIndex, setUnlimitedIndex] = useState(
    () => Math.floor(Math.random() * fallbackNhlPuzzles.length)
  );
  const unlimitedPuzzle = puzzlePool[unlimitedIndex % puzzlePool.length];
  const [unlimitedSolvedGroups, setUnlimitedSolvedGroups] = useState<SolvedGroup[]>([]);
  const [unlimitedLives, setUnlimitedLives] = useState(4);
  /* Round 425 part two: the groups the board REVEALS after an unlimited loss
     are kept apart from the groups the player found, the way the daily side
     keeps dailySolvedGroups apart from dailySolvedGroupsFinal. Padding the
     found list itself is what made an unlimited loss read 4/4 on the counter,
     the result line and the share card. */
  const [unlimitedRevealed, setUnlimitedRevealed] = useState<SolvedGroup[]>([]);
  const unlimitedSolvedGroupsFinal = useMemo(
    () => (unlimitedRevealed.length ? [...unlimitedSolvedGroups, ...unlimitedRevealed] : unlimitedSolvedGroups),
    [unlimitedSolvedGroups, unlimitedRevealed],
  );

  // ---- ACTIVE VALUES -------------------------------------------------------
  const puzzle       = mode === 'daily' ? dailyPuzzle : unlimitedPuzzle;
  const solvedGroups = mode === 'daily' ? dailySolvedGroupsFinal : unlimitedSolvedGroupsFinal;
  /* Round 425: groups the PLAYER actually found. solvedGroups above is
     padded with the unsolved groups when the last life goes, so the board can
     reveal them, which made every loss report 4/4 on screen and on the share
     card. Part two moved the unlimited padding into unlimitedRevealed, so
     this count is honest in both modes. */
  const foundGroups = mode === 'daily' ? dailySolvedGroups.length : unlimitedSolvedGroups.length;
  const lives        = mode === 'daily' ? dailyLives : unlimitedLives;
  const gameStatus: NhlConnStatus = mode === 'daily'
    ? (rawDailyStatus !== 'playing' ? 'complete' : 'playing')
    : (unlimitedSolvedGroups.length === unlimitedPuzzle.groups.length || unlimitedLives <= 0 ? 'complete' : 'playing');

  // ---- SHUFFLED PLAYERS (deterministic by puzzle.id) ----------------------
  const allPlayers = useMemo(() => {
    if (!puzzle) return [];
    const seen = new Set<string>();
    const players = puzzle.groups.flatMap(g => g.players).filter(p => {
      if (seen.has(p)) return false;
      seen.add(p);
      return true;
    });
    const seed = puzzle.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return shufflePlayers(players, seed);
  }, [puzzle]);

  const solvedPlayerNames = useMemo(
    () => new Set(solvedGroups.flatMap(g => g.players)),
    [solvedGroups]
  );

  const remainingPlayers = useMemo(
    () => allPlayers.filter(p => !solvedPlayerNames.has(p)),
    [allPlayers, solvedPlayerNames]
  );

  // ---- SHARED LOCAL STATE --------------------------------------------------
  const scope = puzzle ? nhlDraftScope(mode, puzzle.id, todayStr) : '';
  const roster = puzzle?.groups.flatMap(group => group.players) ?? [];
  const rosterSignature = JSON.stringify([...roster].sort());
  const remainingSignature = JSON.stringify([...remainingPlayers].sort());
  const [drafts, setDrafts] = useState<NhlConnectionDrafts | null>(null);
  const draftsRef = useRef<NhlConnectionDrafts | null>(null);
  const submittedRef = useRef('');
  const [notice, setNotice] = useState({ id: 0, text: '' });
  const notesWarning = warningScope === scope;
  const loadingGame = isLoadingPool || (mode === 'daily' && isLoading);
  const notesReady = !loadingGame && drafts?.scope === scope && JSON.stringify(drafts.roster) === rosterSignature
    && drafts.groups.every(group => group.every(name => remainingPlayers.includes(name)));
  const selected = notesReady ? drafts.groups[drafts.active] : [];

  useEffect(() => {
    if (loadingGame || !puzzle) return;
    if (draftsRef.current?.scope === scope && JSON.stringify(draftsRef.current.roster) === rosterSignature) {
      const next = { ...draftsRef.current, groups: draftsRef.current.groups.map(group => group.filter(name => remainingPlayers.includes(name))) };
      draftsRef.current = next; setDrafts(next);
      return;
    }
    const stored = draftStorage.load(nhlDraftKey(mode), scope);
    setWarningScope(stored.failed ? scope : null);
    const loaded = parseNhlDrafts(stored.raw, scope, roster, remainingPlayers);
    const next = loaded ?? emptyNhlDrafts(scope, roster);
    draftsRef.current = next; setDrafts(next); submittedRef.current = '';
    setNotice(previous => ({ id: previous.id, text: '' }));
    // Only actual player edits write notes. Loading never overwrites saved bytes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingGame, scope, rosterSignature, remainingSignature]);

  const writeDrafts = useCallback((next: NhlConnectionDrafts) => {
    const result = draftStorage.save(nhlDraftKey(mode), next.scope, JSON.stringify(next));
    if (result.kind === 'moved') {
      const current = draftsRef.current;
      if (current) {
        const restored = parseNhlDrafts(result.raw, current.scope, current.roster, remainingPlayers)
          ?? emptyNhlDrafts(current.scope, current.roster);
        draftsRef.current = restored; setDrafts(restored);
      }
      submittedRef.current = '';
      setWarningScope(null);
      return false;
    }
    if (JSON.stringify(next.groups) !== JSON.stringify(draftsRef.current?.groups)) submittedRef.current = '';
    draftsRef.current = next; setDrafts(next);
    setWarningScope(result.kind === 'failed' ? next.scope : null);
    return true;
  }, [mode, draftStorage, remainingPlayers]);

  const selectDraft = useCallback((active: number) => {
    const current = draftsRef.current;
    if (!notesReady || !current || gameStatus !== 'playing' || !Number.isInteger(active) || active < 0 || active > 3) return;
    writeDrafts({ ...current, active });
  }, [notesReady, gameStatus, writeDrafts]);
  const [shakeWrong, setShakeWrong] = useState(false);
  /* Round 503: the shake timer is held so it can be cleared. The 600ms
     timeout used to be fire and forget, so an unmount mid shake (a route
     change, a test teardown) set state on a component that no longer
     existed, and the full vitest run printed "window is not defined"
     whenever the callback landed after jsdom was torn down. A second wrong
     guess inside the window replaces the first timer, so the shake always
     ends 600ms after the LAST miss rather than the first. */
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (shakeTimer.current !== null) clearTimeout(shakeTimer.current);
  }, []);

  // ---- CALLBACKS -----------------------------------------------------------
  const switchMode = useCallback((newMode: NhlConnMode) => {
    setMode(newMode);
  }, []);

  const togglePlayer = useCallback((name: string) => {
    const current = draftsRef.current;
    if (!notesReady || !current || current.scope !== scope || gameStatus !== 'playing' || !remainingPlayers.includes(name)) return;
    const next = toggleNhlDraft(current, name);
    if (next !== current) writeDrafts(next);
  }, [notesReady, scope, gameStatus, remainingPlayers, writeDrafts]);

  const submitSelection = useCallback(() => {
    const current = draftsRef.current;
    const selected = current?.groups[current.active] ?? [];
    if (!notesReady || current?.scope !== scope || selected.length !== 5 || gameStatus !== 'playing' || !puzzle
      || selected.some(name => !remainingPlayers.includes(name))) return;
    const submission = JSON.stringify([scope, [...selected].sort()]);
    if (submittedRef.current === submission) return;
    if (mode === 'daily' && takeNewerSave()) return;
    submittedRef.current = submission;

    const match = puzzle.groups.find(g =>
      !solvedGroups.some(s => isSameConnectionsGroup(s, g)) &&
      g.players.length === 5 &&
      selected.every(p => g.players.includes(p)) &&
      g.players.every(p => selected.includes(p))
    );

    if (match) {
      if (mode === 'daily') {
        addDailyAction({ t: 'ok', theme: match.theme, players: match.players, diff: match.difficulty });
      } else {
        setUnlimitedSolvedGroups(prev => [...prev, { theme: match.theme, players: match.players, difficulty: match.difficulty }]);
      }
      writeDrafts({ ...current, groups: current.groups.map(group => group.filter(name => !match.players.includes(name))) });
      setNotice(previous => ({ id: previous.id + 1, text: `Locked: ${match.theme}. Those five are solved.` }));
    } else {
      if (mode === 'daily') {
        addDailyAction({ t: 'x' });
      } else {
        const newLives = unlimitedLives - 1;
        setUnlimitedLives(newLives);
        if (newLives <= 0) {
          const remaining = puzzle.groups.filter(g => !unlimitedSolvedGroups.some(s => isSameConnectionsGroup(s, g)));
          setUnlimitedRevealed(remaining.map(g => ({ theme: g.theme, players: g.players, difficulty: g.difficulty })));
        }
      }
      setShakeWrong(true);
      setNotice(previous => ({ id: previous.id + 1, text: 'Not a group. One life used. Your draft stays here to revise.' }));
      if (shakeTimer.current !== null) clearTimeout(shakeTimer.current);
      shakeTimer.current = setTimeout(() => {
        shakeTimer.current = null;
        setShakeWrong(false);
      }, 600);
    }
  }, [mode, notesReady, scope, remainingPlayers, gameStatus, puzzle, solvedGroups, unlimitedLives, unlimitedSolvedGroups, addDailyAction, takeNewerSave, writeDrafts]);

  const deselectAll = useCallback(() => {
    const current = draftsRef.current;
    if (!notesReady || !current || gameStatus !== 'playing') return;
    writeDrafts({ ...current, groups: current.groups.map((group, index) => index === current.active ? [] : group) });
  }, [notesReady, gameStatus, writeDrafts]);

  const resetGame = useCallback(() => {
    submittedRef.current = '';
    if (mode === 'daily') {
      resetDailyHook();
      if (puzzle) writeDrafts(emptyNhlDrafts(scope, roster));
    } else {
      const nextIndex = Math.floor(Math.random() * puzzlePool.length);
      const nextPuzzle = puzzlePool[nextIndex];
      if (!writeDrafts(emptyNhlDrafts(nhlDraftScope('unlimited', nextPuzzle.id, todayStr), nextPuzzle.groups.flatMap(group => group.players)))) return;
      setUnlimitedIndex(nextIndex);
      setUnlimitedSolvedGroups([]);
      setUnlimitedRevealed([]);
      setUnlimitedLives(4);
    }
    setNotice(previous => ({ id: previous.id, text: '' }));
  }, [mode, resetDailyHook, puzzlePool, puzzle, scope, roster, todayStr, writeDrafts]);

  // ---- COMPLETION ----------------------------------------------------------
  const dailyWon = rawDailyStatus === 'won';
  const completionScore = dailyWon ? (dailyLives * 250) : 0;
  useGameCompletion('nhl-connections', rawDailyStatus !== 'playing', completionScore);

  return {
    mode,
    switchMode,
    puzzle,
    remainingPlayers,
    selected,
    drafts: notesReady ? drafts : null,
    selectDraft,
    notice,
    notesWarning,
    canSubmit: notesReady && selected.length === 5 && submittedRef.current !== JSON.stringify([scope, [...selected].sort()]),
    togglePlayer,
    submitSelection,
    deselectAll,
    solvedGroups,
    foundGroups,
    lives,
    gameStatus,
    shakeWrong,
    resetGame,
    isLoading: !notesReady,
    isLoadingPool,
  };
}
