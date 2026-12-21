import { useState, useCallback, useMemo, useEffect } from 'react';
import fallbackPuzzles from '@/data/transferPathPuzzles';
import type { TransferPathPuzzle, TransferPathRuleHint } from '@/data/transferPathPuzzles';
import { careerPlayers as fallbackPlayers } from '@/data/careerPlayers';
import type { CareerPlayer } from '@/types/career';
import { careerPlayerIdentityKey } from '@/lib/careerPlayerIdentity';
import { fetchTransferPathPuzzles } from '@/lib/fetchTransferPathPuzzles';
import { fetchCareerPlayers } from '@/lib/fetchCareerPlayers';
import {
  buildSeasonIndex,
  clubOfKey,
  clubSeasonsOf,
  doorsFrom,
  linkedFrom,
  moreHelpLines,
  shareClub,
  type TransferPathDoors,
} from '@/lib/transferPathGraph';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useDailyPuzzle } from '@/hooks/useDailyPuzzle';
import { isTransferPathLog } from '@/lib/dailySaveShapes';
import { dateSeed, getTodayET } from '@/lib/dateUtils';
import { hintText } from '../../scripts/lib/transferPathHints.mjs';
import {
  TRANSFER_PATH_RULES,
  isActivePlayer,
  playersUnderRule,
  puzzleUnderRule,
  type TransferPathRule,
  type TransferPathSpecialRule,
} from '@/lib/transferPathModes';

export type TransferPathMode = 'daily' | 'unlimited';
export type { TransferPathRule };

/** Why a name was refused: already in the chain, outside the verified active
 *  identity set, or linked only through a club outside Europe. No reason means
 *  the two never shared a club in the same season. */
export type TransferPathRefusal = 'duplicate' | 'unverified-active' | 'outside-europe';

type TransferStep = { t: 'step'; player: string; club: string; rule?: TransferPathSpecialRule };
type TransferAction =
  | TransferStep
  | { t: 'won' }
  | { t: 'give'; rule?: TransferPathSpecialRule };

export interface RevealStep {
  player: string;
  /** Club shared with the PREVIOUS player in the path; null for the start. */
  club: string | null;
}

export interface TransferPathState {
  puzzle: TransferPathPuzzle;
  chain: string[];
  connections: (string | null)[];
  status: 'building' | 'won' | 'gaveup';
  score: number;
  mode: TransferPathMode;
  unlimitedIndex: number;
  isLoading: boolean;
  isLoadingPool: boolean;
  /* Round 460: the special rules. `rule` is the one picked, `activeRule` the
     one in force: they differ only on a daily whose pair has no path under
     the picked rule, where the daily plays the everyday rule instead. */
  rule: TransferPathRule;
  activeRule: TransferPathRule;
  setRule: (rule: TransferPathRule) => void;
  /** The first daily action locks the rule for the day, including on reload. */
  ruleLocked: boolean;
  /** True when the picked rule cannot reach the daily; the board offers unlimited under it. */
  dailyRuleBlocked: boolean;
  /** Puzzles in the pool with a path under each rule. A rule at 0 cannot be picked. */
  ruleAvailability: Record<TransferPathRule, number>;
  /** The minimum under the rule in force, which is what the target card shows and what unlimited scores against. */
  optimal: number;
  /** The hint for where the chain actually is: the stored one at the start, a
   *  live one from the head once the chain has moved. See the note on `fromHere`. */
  hint: string;
  /** No route left from the head to the target without reusing a name already played. */
  stranded: boolean;
  /** Round 1010a, the "More help" tier: door counts out of the head and into
   *  the target on the rule graph, and the two lines the board shows. Null
   *  unless the chain is building and the head still has a route. */
  moreHelp: { doors: TransferPathDoors; lines: string[] } | null;
  addPlayer: (name: string) => { ok: boolean; club: string | null; reason?: TransferPathRefusal };
  /** Owner 2026-08-05: players can surrender and see a real connecting path. */
  giveUp: () => void;
  /** Shortest valid path A -> B through the temporal-teammate graph, computed
   *  on surrender. Null while playing or if no path exists in the pool. */
  revealPath: RevealStep[] | null;
  canBacktrack: boolean;
  backtrack: () => void;
  switchToUnlimited: () => void;
  nextPuzzle: () => void;
  getAllPlayerNames: () => string[];
  getPlayerAliasNames: (name: string) => string[];
  getPlayerNationality: (name: string) => string;
  getPlayerClubs: (name: string) => Set<string>;
}

export function useTransferPath(): TransferPathState {
  // ── Pool state + dual fetch ────────────────────────────────────────────────
  const [puzzlePool, setPuzzlePool] = useState<TransferPathPuzzle[]>(fallbackPuzzles);
  const [playerPool, setPlayerPool] = useState<CareerPlayer[]>(fallbackPlayers);
  const [isLoadingPool, setIsLoadingPool] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchTransferPathPuzzles(), fetchCareerPlayers()]).then(([puzzles, players]) => {
      if (cancelled) return;
      if (puzzles.length > 0) setPuzzlePool(puzzles);
      if (players.length > 0) setPlayerPool(players);
      setIsLoadingPool(false);
    });
    return () => { cancelled = true; };
  }, []);

  /* ROUND 365: today's puzzle, computed from whichever pool is currently
     loaded. Depends on puzzlePool, so when the 902 row fetch replaces the 21
     entry fallback this recomputes and the daily moves to the live pool, which
     is the pool whose hints and minimums match the live career graph the game
     validates against. Same date seed formula as every other daily on the site
     (see dateUtils), and the same shape useSoccerGrid uses. */
  const [dailySeed] = useState(() => dateSeed(getTodayET()));
  const todaysPuzzle = useMemo(() => puzzlePool[dailySeed % puzzlePool.length] ?? null, [dailySeed, puzzlePool]);

  // ── Mode state ─────────────────────────────────────────────────────────────
  const [mode, setMode] = useState<TransferPathMode>('daily');

  // ── Daily, useDailyPuzzle ─────────────────────────────────────────────────
  const {
    puzzle: dailyPuzzle,
    guesses: dailyActions,
    addGuess: addDailyAction,
    gameStatus: rawDailyStatus,
    isLoading,
  } = useDailyPuzzle<TransferPathPuzzle, TransferAction>({
    gameSlug: 'transfer-path',
    /* ROUND 365: fallbackPuzzles, not puzzlePool, and the real selection goes
       through supabasePuzzle. useDailyPuzzle deliberately leaves `puzzles` out
       of its selection memo's deps and says in a comment that it expects a
       stable module-level array. puzzlePool is STATE: it starts as the 21 entry
       fallback and becomes the 902 row live pool when the fetch lands. Passing
       it here broke that contract silently, because the memo never re-ran, so
       the daily was always drawn from those 21 and 881 puzzles could never
       appear. useSoccerGrid is the hook that gets this right and its comment
       explains the same rule.
       THE HALF THAT MATTERED MORE: both pools are fetched, but only playerPool
       was consumed, so the served puzzle was a FALLBACK puzzle validated
       against LIVE careers. The fallback file's own header says its minimums
       and hints are derived from the fallback player pool, that the live table
       carries its own hints "which differ where the pools differ", and that the
       fallback is served only when the table cannot be read. All of that was
       false in production. It is the Round 294 hint versus rule mismatch
       arriving by a different route. */
    puzzles: fallbackPuzzles,
    supabasePuzzle: todaysPuzzle,
    getPuzzleId: (p) => p.id,
    maxGuesses: 999,
    isWon: (actions) => actions.some(a => a.t === 'won'),
    /* Round 643: a give up ends the daily in the engine's own terms too. It
       was stored as still playing, so the reload restored it with no mark,
       the page derived "gave up" after mount, and the completion hook
       recorded the surrender again on every visit. */
    isLost: (actions) => actions.some(a => a.t === 'give'),
    deserializeGuesses: (raw) => raw as TransferAction[],
    isValidGuesses: isTransferPathLog,
  });

  // Derive chain / connections / status / score from stored actions
  const dailySteps = useMemo(
    () => dailyActions.filter((a): a is TransferStep => a.t === 'step'),
    [dailyActions],
  );
  const dailyChain = useMemo(
    () => [dailyPuzzle?.playerA ?? '', ...dailySteps.map(s => s.player)],
    [dailyPuzzle, dailySteps],
  );
  const dailyConnections = useMemo(
    () => [null, ...dailySteps.map(s => s.club)] as (string | null)[],
    [dailySteps],
  );
  const dailyGaveUp = useMemo(() => dailyActions.some(a => a.t === 'give'), [dailyActions]);
  const dailyStatus: 'building' | 'won' | 'gaveup' =
    rawDailyStatus === 'won' ? 'won' : dailyGaveUp ? 'gaveup' : 'building';
  const dailyScore = useMemo(() => {
    if (dailyStatus !== 'won') return 0;
    const steps = dailyChain.length - 1;
    const extra = Math.max(0, steps - (dailyPuzzle?.minSteps ?? 0));
    return Math.max(0, 1000 - extra * 100);
  }, [dailyStatus, dailyChain, dailyPuzzle]);

  // ── Rule state (Round 460) ─────────────────────────────────────────────────
  // A special rule is a filter on the graph, never a change to the link rule.
  // The first action records a special rule. An older log uses Classic, and the daily score keeps
  // counting steps against the everyday minimum (the shared leaderboard
  // compares everyone on the same puzzle). Unlimited scores against the
  // rule's own minimum.
  const [selectedRule, setRuleState] = useState<TransferPathRule>('classic');
  const ruleLocked = mode === 'daily' && dailyActions.length > 0;
  const firstDailyAction = dailyActions[0];
  const savedRule = firstDailyAction && firstDailyAction.t !== 'won' ? firstDailyAction.rule : undefined;
  const restoredRule = savedRule && dailyPuzzle && puzzleUnderRule(dailyPuzzle, savedRule) ? savedRule : undefined;
  const selectionBlocked = mode === 'daily' && selectedRule !== 'classic' && !!dailyPuzzle && !puzzleUnderRule(dailyPuzzle, selectedRule);
  const rule = ruleLocked ? restoredRule ?? (selectionBlocked ? selectedRule : 'classic') : selectedRule;

  const ruleAvailability = useMemo(() => {
    const counts = { classic: 0, active: 0, europe: 0 } as Record<TransferPathRule, number>;
    for (const p of puzzlePool) for (const r of TRANSFER_PATH_RULES) if (puzzleUnderRule(p, r)) counts[r] += 1;
    return counts;
  }, [puzzlePool]);

  const dailyRuleHint: TransferPathRuleHint | null = useMemo(
    () => (dailyPuzzle ? puzzleUnderRule(dailyPuzzle, rule) : null),
    [dailyPuzzle, rule],
  );
  const dailyRuleBlocked = mode === 'daily' && rule !== 'classic' && dailyRuleHint === null;
  const activeRule: TransferPathRule = dailyRuleBlocked ? 'classic' : rule;
  const openingSpecialRule = !ruleLocked && activeRule !== 'classic' ? activeRule : undefined;

  // ── Career graph, memoized over the pool the rule leaves in play ──────────
  // TEMPORAL teammates only (owner 2026-07-10: "Ronaldo never played with
  // Mbappé", both wore Real Madrid white, six years apart). A connection now
  // requires the SAME club in the SAME season, not just the same club ever.
  const rulePlayers = useMemo(() => playersUnderRule(playerPool, activeRule), [playerPool, activeRule]);

  /* The everyday graph, kept beside the rule graph so a refusal can say why:
     a name the rule removed, or a link the rule does not allow. */
  const everydayClubSeasons = useMemo(() => clubSeasonsOf(playerPool, 'classic'), [playerPool]);
  const verifiedIdentityKeys = useMemo(() => {
    const keys = new Map<string, string | undefined>();
    for (const player of playerPool) {
      const name = player.name.trim().toLowerCase();
      // A case-folded collision cannot borrow another row’s verified identity.
      keys.set(name, keys.has(name) ? undefined : careerPlayerIdentityKey(player));
    }
    return keys;
  }, [playerPool]);
  const verifiedIdentityOf = useCallback((name: string) => verifiedIdentityKeys.get(name.trim().toLowerCase()), [verifiedIdentityKeys]);
  const identityOf = useCallback((name: string) => verifiedIdentityOf(name) ?? name, [verifiedIdentityOf]);
  const activeNames = useMemo(
    () => new Set(playerPool.filter(isActivePlayer).map(p => p.name)),
    [playerPool],
  );

  const playerToClubSeasons = useMemo(() => activeRule === 'classic' ? everydayClubSeasons : clubSeasonsOf(rulePlayers, activeRule),
    [activeRule, everydayClubSeasons, rulePlayers]);

  const playersShareClub = useMemo(
    () => (a: string, b: string): string | null => shareClub(playerToClubSeasons, a, b),
    [playerToClubSeasons],
  );

  // The same keys the other way round: who holds each one. Powers the give-up path search.
  const seasonIndex = useMemo(() => buildSeasonIndex(playerToClubSeasons), [playerToClubSeasons]);

  /** BFS shortest path through the temporal-teammate graph. `skip` holds names
   *  the path may not run through, which is how a search from the head of a
   *  live chain avoids offering a man the board would refuse as a duplicate. */
  const findPath = useMemo(
    () => (from: string, to: string, skip: readonly string[] = []): RevealStep[] | null => {
      if (!playerToClubSeasons.has(from) || !playerToClubSeasons.has(to)) return null;
      if (from === to) return [{ player: from, club: null }];
      const targetIdentity = identityOf(to);
      const prev = new Map<string, { via: string; club: string }>();
      const seen = new Set([from, ...skip].map(identityOf));
      const queue: string[] = [from];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        const keys = playerToClubSeasons.get(cur);
        if (!keys) continue;
        for (const { name: nb, club } of linkedFrom(seasonIndex, keys, cur)) {
          const identity = identityOf(nb);
          // Keep the puzzle's exact endpoint and reject paths through a second label for it.
          if (seen.has(identity) || (identity === targetIdentity && nb !== to)) continue;
          seen.add(identity);
          prev.set(nb, { via: cur, club });
          if (nb === to) {
            const path: RevealStep[] = [];
            let at: string | null = to;
            while (at) {
              const pr = prev.get(at);
              path.unshift({ player: at, club: pr ? pr.club : null });
              at = pr ? pr.via : null;
            }
            return path;
          }
          queue.push(nb);
        }
      }
      return null;
    },
    [playerToClubSeasons, seasonIndex, identityOf],
  );

  // Helpers returned to board.
  const getAllPlayerNames = useMemo(
    () => () => playerPool.map(p => p.name),
    [playerPool],
  );
  const getPlayerAliasNames = useCallback((name: string) => {
    const key = verifiedIdentityOf(name);
    if (!key) return [];
    return playerPool.filter(player => player.name !== name && verifiedIdentityOf(player.name) === key).map(player => player.name);
  }, [playerPool, verifiedIdentityOf]);
  const getPlayerNationality = useMemo(
    () => (name: string) => playerPool.find(p => p.name === name)?.nationality ?? '',
    [playerPool],
  );
  const getPlayerClubs = useMemo(
    () => (name: string): Set<string> => new Set(Array.from(everydayClubSeasons.get(name)?.exact ?? [], clubOfKey)),
    [everydayClubSeasons],
  );

  // ── Unlimited, direct useState ────────────────────────────────────────────
  /* Unlimited draws only from the puzzles that have a path under the picked
     rule, so a rule can never deal a pair it cannot connect (Round 294's
     failure, a hint into a refusal, by another door). */
  const rulePool = useMemo(
    () => puzzlePool.filter(p => puzzleUnderRule(p, rule) !== null),
    [puzzlePool, rule],
  );
  const [unlimitedIndex, setUnlimitedIndex] = useState(0);
  const [unlimitedChain, setUnlimitedChain] = useState<string[]>(
    () => [fallbackPuzzles[0].playerA],
  );
  const [unlimitedConnections, setUnlimitedConnections] = useState<(string | null)[]>([null]);
  const [unlimitedScore, setUnlimitedScore] = useState(0);
  const [unlimitedStatus, setUnlimitedStatus] = useState<'building' | 'won' | 'gaveup'>('building');

  const unlimitedPuzzle = useMemo(() => {
    const pool = rulePool.length > 0 ? rulePool : puzzlePool;
    const idx = (unlimitedIndex + 1) % pool.length;
    return pool[idx];
  }, [unlimitedIndex, rulePool, puzzlePool]);

  // ── Active (mode-dependent) values ────────────────────────────────────────
  const puzzle = mode === 'daily' ? (dailyPuzzle ?? puzzlePool[0]) : unlimitedPuzzle;
  const chain = mode === 'daily' ? dailyChain : unlimitedChain;
  const connections = mode === 'daily' ? dailyConnections : unlimitedConnections;
  const status = mode === 'daily' ? dailyStatus : unlimitedStatus;
  const score = mode === 'daily' ? dailyScore : unlimitedScore;
  const canBacktrack = mode === 'unlimited' && status === 'building' && chain.length > 1;

  const backtrack = useCallback(() => {
    if (!canBacktrack) return;
    setUnlimitedChain(current => current.length > 1 ? current.slice(0, -1) : current);
    setUnlimitedConnections(current => current.length > 1 ? current.slice(0, -1) : current);
  }, [canBacktrack]);

  /* A fetched Active hint can predate a verified link. Local careers can
     prove a shorter path but may lack the stints behind an archived route. */
  const inForce: TransferPathRuleHint = useMemo(() => {
    const stored = puzzleUnderRule(puzzle, activeRule) ?? { minSteps: puzzle.minSteps, hint: puzzle.hint };
    if (activeRule !== 'active' || isLoadingPool) return stored;
    const path = findPath(puzzle.playerA, puzzle.playerB);
    const first = path?.[1]?.club;
    const last = path?.at(-1)?.club;
    if (!path || !first || !last || path.length - 1 === stored.minSteps) return stored;
    const minSteps = path.length - 1;
    if (playerPool === fallbackPlayers && minSteps > stored.minSteps) return stored;
    return { minSteps, hint: hintText(puzzle.playerA, puzzle.playerB, minSteps, first, last) };
  }, [puzzle, activeRule, isLoadingPool, playerPool, findPath]);
  const optimal = inForce.minSteps;

  /* ROUND 536: the hint speaks from where the player actually is.
     ------------------------------------------------------------------------
     A report on 2026-09-11 (tpa-662, Lionel Messi to Mohamed Salah) came in
     from a chain the game had accepted link by link: Messi, Neymar, Mbappé,
     Hakimi, Ronaldo. Every one of those is a real same club same season link.
     But the stored hint is written from playerA and nothing recomputed it, so
     four names later the board still said "One middle man does it. He was at
     Barcelona with Lionel Messi and at Liverpool with Mohamed Salah". The only
     man in the pool who fits that is Philippe Coutinho, and Coutinho from
     Cristiano Ronaldo is a refusal. That is Round 294's defect, a hint into a
     refusal, arriving through a door no fence was watching: not a stale row,
     a row that never moves. Measured over the 885 puzzle pull by
     scripts/simTransferPathGuidance.mjs, ONE legal step off the optimal line
     already leaves the stored hint pointing at a refused man on 463 of 865
     puzzles, and a one to three step wander pushes that to 651 of 884.

     So once the chain has moved, the hint is derived from the head, over the
     rule's own graph, skipping every name already played (offering one would
     be a refusal too). Before the first move, the hint uses the opening route
     for the rule in force. simTransferPathHints holds stored hints to the search.

     The other half is the stranded case. Adding any teammate of the target
     wins on the spot, so the chain can never eat the target's last neighbour,
     but it can still wall its own head in: 5 of 884 deterministic deep wanders
     over the pull ended with no route left, the shortest after five steps, and
     97 of 5310 random ones did. The board said nothing about that and the
     player could type forever. Now it says so and points at the exit that
     already exists. */
  const fromHere = useMemo((): { steps: number; first: string; last: string } | 'stranded' | null => {
    if (status !== 'building' || chain.length < 2) return null;
    const head = chain[chain.length - 1];
    const path = findPath(head, puzzle.playerB, chain.slice(0, -1));
    if (!path) return 'stranded';
    return {
      steps: path.length - 1,
      first: path[1].club ?? '',
      last: path[path.length - 1].club ?? '',
    };
  }, [status, chain, puzzle, findPath]);

  const stranded = fromHere === 'stranded';
  const hint = useMemo(() => {
    if (fromHere === null) return inForce.hint;
    const head = chain[chain.length - 1];
    if (fromHere === 'stranded') {
      return `No route left from ${head} to ${puzzle.playerB} without reusing a name you have played. Give up to see one that works.`;
    }
    if (fromHere.steps === 1) return `You are one away. ${head} and ${puzzle.playerB} were at ${fromHere.first} together.`;
    if (fromHere.steps === 2) {
      return `From ${head} one more man does it. He was at ${fromHere.first} with him and at ${fromHere.last} with ${puzzle.playerB}.`;
    }
    return `From ${head} it takes ${fromHere.steps - 1} more men at least. The first was at ${fromHere.first} with him, the last at ${fromHere.last} with ${puzzle.playerB}.`;
  }, [fromHere, chain, puzzle, inForce]);

  /* Round 1010a: the second hint tier. Counts, never names, on the same rule
     graph and with the same played names left out as the hint above, so it
     cannot point at a refusal or a duplicate. Derived, never stored, no score
     change. Open at the start too, where the stored hint is still showing. */
  const moreHelp = useMemo(() => {
    if (status !== 'building' || stranded) return null;
    const head = chain[chain.length - 1];
    const doors = doorsFrom(seasonIndex, playerToClubSeasons, head, puzzle.playerB, chain, identityOf);
    if (!doors) return null;
    return { doors, lines: moreHelpLines(doors, head, puzzle.playerB) };
  }, [status, stranded, chain, puzzle, seasonIndex, playerToClubSeasons, identityOf]);

  // ── useGameCompletion ──────────────────────────────────────────────────────
  // A surrendered daily still counts as "played today" (score 0, no win).
  /* Round 643 review: the daily status alone, with the daily's own score,
     whatever mode is on screen (the Missing XI shape), so no mode change can
     ever flip the recorder over a daily already recorded. */
  const isComplete = dailyStatus === 'won' || dailyStatus === 'gaveup';
  useGameCompletion('transfer-path', isComplete, dailyStatus === 'won' ? dailyScore : 0, dailyStatus === 'won' ? 1 : 0);

  // ── giveUp + reveal ────────────────────────────────────────────────────────
  const giveUp = useCallback(() => {
    if (status !== 'building') return;
    if (mode === 'daily') addDailyAction(openingSpecialRule ? { t: 'give', rule: openingSpecialRule } : { t: 'give' });
    else setUnlimitedStatus('gaveup');
  }, [status, mode, addDailyAction, openingSpecialRule]);

  const revealPath = useMemo(
    () => (status === 'gaveup' ? findPath(puzzle.playerA, puzzle.playerB) : null),
    [status, puzzle, findPath],
  );

  // ── addPlayer ──────────────────────────────────────────────────────────────
  const addPlayer = useCallback((name: string): { ok: boolean; club: string | null; reason?: TransferPathRefusal } => {
    if (status !== 'building') return { ok: false, club: null };

    const verifiedIdentity = verifiedIdentityOf(name);
    if (chain.some(player => player.toLowerCase() === name.toLowerCase()
      || (verifiedIdentity !== undefined && verifiedIdentityOf(player) === verifiedIdentity))) {
      return { ok: false, club: null, reason: 'duplicate' };
    }

    const lastInChain = chain[chain.length - 1];
    const isTargetAlias = verifiedIdentity !== undefined && verifiedIdentityOf(puzzle.playerB) === verifiedIdentity;
    const picked = isTargetAlias ? puzzle.playerB : name;
    // A spelling still needs its own place in the current rule graph.
    const sharedClub = picked !== name && !playerToClubSeasons.has(name) ? null : playersShareClub(lastInChain, picked);
    if (!sharedClub) {
      if (activeRule === 'active' && everydayClubSeasons.has(name) && !activeNames.has(name)) {
        return { ok: false, club: null, reason: 'unverified-active' };
      }
      if (activeRule === 'europe' && shareClub(everydayClubSeasons, lastInChain, picked)) {
        return { ok: false, club: null, reason: 'outside-europe' };
      }
      return { ok: false, club: null };
    }

    if (mode === 'daily') {
      addDailyAction({ t: 'step', player: picked, club: sharedClub, ...(openingSpecialRule ? { rule: openingSpecialRule } : {}) });
      if (picked === puzzle.playerB) {
        addDailyAction({ t: 'won' });
      } else {
        const finalClub = playersShareClub(name, puzzle.playerB);
        if (finalClub) {
          addDailyAction({ t: 'step', player: puzzle.playerB, club: finalClub });
          addDailyAction({ t: 'won' });
        }
      }
    } else {
      const newChain = [...chain, picked];
      const newConn = [...connections, sharedClub];
      let finalChain = newChain;
      let finalConn = newConn;
      let won = picked === puzzle.playerB;
      if (!won) {
        const finalClub = playersShareClub(name, puzzle.playerB);
        if (finalClub) {
          finalChain = [...newChain, puzzle.playerB];
          finalConn = [...newConn, finalClub];
          won = true;
        }
      }
      setUnlimitedChain(finalChain);
      setUnlimitedConnections(finalConn);
      if (won) {
        const steps = finalChain.length - 1;
        setUnlimitedScore(Math.max(0, 1000 - Math.max(0, steps - optimal) * 100));
        setUnlimitedStatus('won');
      }
    }

    return { ok: true, club: sharedClub };
  }, [mode, status, chain, connections, puzzle, optimal, activeRule, playersShareClub, playerToClubSeasons,
    everydayClubSeasons, activeNames, addDailyAction, openingSpecialRule, verifiedIdentityOf]);

  // ── unlimited resets ───────────────────────────────────────────────────────
  const startUnlimited = useCallback((index: number, pool: TransferPathPuzzle[]) => {
    const source = pool.length > 0 ? pool : puzzlePool;
    const p = source[(index + 1) % source.length];
    setUnlimitedIndex(index);
    setUnlimitedChain([p.playerA]);
    setUnlimitedConnections([null]);
    setUnlimitedScore(0);
    setUnlimitedStatus('building');
  }, [puzzlePool]);

  // ── switchToUnlimited ──────────────────────────────────────────────────────
  const switchToUnlimited = useCallback(() => {
    setRuleState(rule);
    setMode('unlimited');
    startUnlimited(0, rulePool);
  }, [rule, rulePool, startUnlimited]);

  // ── nextPuzzle ─────────────────────────────────────────────────────────────
  const nextPuzzle = useCallback(() => {
    startUnlimited(unlimitedIndex + 1, rulePool);
  }, [unlimitedIndex, rulePool, startUnlimited]);

  // ── setRule ────────────────────────────────────────────────────────────────
  const setRule = useCallback((next: TransferPathRule) => {
    if (next === rule) return;
    if (ruleAvailability[next] === 0) return;
    if (ruleLocked) return;
    setRuleState(next);
    if (mode === 'unlimited') {
      startUnlimited(0, puzzlePool.filter(p => puzzleUnderRule(p, next) !== null));
    }
  }, [rule, ruleAvailability, ruleLocked, mode, puzzlePool, startUnlimited]);

  return {
    puzzle,
    chain,
    connections,
    status,
    score,
    mode,
    unlimitedIndex,
    isLoading,
    isLoadingPool,
    rule,
    activeRule,
    setRule,
    ruleLocked,
    dailyRuleBlocked,
    ruleAvailability,
    optimal,
    hint,
    stranded,
    moreHelp,
    addPlayer,
    giveUp,
    revealPath,
    canBacktrack,
    backtrack,
    switchToUnlimited,
    nextPuzzle,
    getAllPlayerNames,
    getPlayerAliasNames,
    getPlayerNationality,
    getPlayerClubs,
  };
}
