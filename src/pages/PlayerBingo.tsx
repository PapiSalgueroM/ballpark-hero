import { FlagFromEmoji } from '@/components/FlagImg';
import { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Loader2, SkipForward, X } from 'lucide-react';
import { GameNav } from '@/components/game/GameNav';
import { GameShell } from '@/components/game/GameShell';
import { ResultScreen } from '@/components/game/ResultScreen';
import { RulesGate } from '@/components/game/RulesGate';
import { GiveUpButton } from '@/components/game/GiveUpButton';
import AdBanner from '@/components/ads/AdBanner';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import {
  BingoCriterion,
  BingoData,
  BingoPlayer,
  BOARD_SIZE,
  START_LIVES,
  bingoPriceFeedback,
  bingoSeasonFeedback,
  buildCriteria,
  buildDeck,
  buildShareGrid,
  countCompletedLines,
  fetchBingoData,
  generateBoard,
  layoutGrid,
} from '@/lib/playerBingo';
import { FirstLineBanner, LineFlash } from '@/components/player-bingo/LineBanner';

/** Why the run ended, for result-screen copy. */
import { BoardRecall } from '@/components/player-bingo/BoardRecall';
import { answerBingoRecall, clearFinishedBingo, FINISHED_BINGO_KEY, readFinishedBingo, saveFinishedBingo, withBingoLock, type BingoEnd, type BingoTile } from '@/lib/playerBingoRecall';

type EndReason = BingoEnd | null;

type Phase = 'boot' | 'error' | 'playing' | 'won' | 'lost';

const BEST_KEY = 'player_bingo_best_lines_v2';
const LOAD_TIMEOUT_MS = 30_000;
const RetroBingo = lazy(() => import('@/components/player-bingo/RetroBingo'));
const FormulaBingo = lazy(() => import('@/components/player-bingo/FormulaBingo'));

function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

const PlayerBingo = () => {
  // Keep visited boards mounted after the first switch. Returning to a result
  // must not remount its completion recorder or lose a live football board.
  const [sport, setSport] = useState<'football' | 'retro' | 'formula'>('football');
  const [visited, setVisited] = useState({ retro: false, formula: false });
  const [retroReport, setRetroReport] = useState<Record<string, unknown>>({ mode: 'retro-2005' });
  const football = sport === 'football';
  const racing = sport === 'formula';
  const [raceReport, setRaceReport] = useState<Record<string, unknown>>({ mode: 'formula' });
  // Every hook sits above any conditional rendering, so the hook count can
  // never change between renders (the React error #310 trap documented in
  // CLAUDE.md: the loading check must sit below every hook).
  const [restored, setRestored] = useState(readFinishedBingo);
  const archiveAtEntry = useRef(!!restored);
  const boardId = useRef(restored?.id ?? '');
  const [answers, setAnswers] = useState<string[]>(restored?.answers ?? []);
  const [phase, setPhase] = useState<Phase>(restored?.phase ?? 'boot');
  const [data, setData] = useState<BingoData | null>(null);
  const [board, setBoard] = useState<BingoCriterion[]>([]);
  const [locked, setLocked] = useState<Record<string, string>>(restored?.locked ?? {}); // criterion id -> player name
  const [deck, setDeck] = useState<BingoPlayer[]>([]);
  const [pos, setPos] = useState(0);
  const [strikes, setStrikes] = useState(restored?.strikes ?? 0);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [priceFeedback, setPriceFeedback] = useState('');
  const [gaveUp, setGaveUp] = useState(restored?.gaveUp ?? false);
  const [best, setBest] = useState(() => loadBest());
  const [extended, setExtended] = useState(restored?.extended ?? false); // accepted "keep playing" after the first bingo
  const [choice, setChoice] = useState(false); // first-line bank/continue prompt is open
  const [lineFlash, setLineFlash] = useState<{ lines: number; points: number } | null>(null); // transient extra-line banner
  const [endReason, setEndReason] = useState<EndReason>(restored?.endReason ?? null);
  const [lastRejected, setLastRejected] = useState<{ playerName: string; playerYear: number; playerNationality: string; playerPosition: string; playerClub: string; criterionId: string } | null>(null);
  const loadRef = useRef<{ controller: AbortController; timer: ReturnType<typeof setTimeout> } | null>(null);

  const criteria = useMemo(() => (data ? buildCriteria(data) : []), [data]);
  const shownTiles: BingoTile[] = restored?.tiles ?? board;
  const cells = useMemo(() => layoutGrid(shownTiles), [shownTiles]);

  const boot = useCallback(async () => {
    if (loadRef.current) return;
    const request = { controller: new AbortController(), timer: null as ReturnType<typeof setTimeout> | null };
    loadRef.current = request;
    setPhase('boot');
    setData(null);
    request.timer = setTimeout(() => {
      if (loadRef.current !== request) return;
      loadRef.current = null;
      request.controller.abort();
      setPhase('error');
    }, LOAD_TIMEOUT_MS);
    try {
      const d = await fetchBingoData(request.controller.signal);
      if (loadRef.current !== request || request.controller.signal.aborted) return;
      if (!d) {
        setPhase('error');
        return;
      }
      setData(d);
      setPhase('boot');
    } catch {
      if (loadRef.current === request && !request.controller.signal.aborted) setPhase('error');
    } finally {
      clearTimeout(request.timer);
      if (loadRef.current === request) loadRef.current = null;
    }
  }, []);

  const start = useCallback(
    (sourceData: BingoData, sourceCriteria: BingoCriterion[]) => {
      const b = generateBoard(sourceCriteria);
      if (b.length < BOARD_SIZE) {
        setPhase('error');
        return;
      }
      if (boardId.current) clearFinishedBingo(boardId.current);
      boardId.current = '';
      setRestored(null);
      setAnswers([]);
      setBoard(b);
      setDeck(buildDeck(sourceData.pool, b));
      setLocked({});
      setPos(0);
      setStrikes(0);
      setGaveUp(false);
      setPriceFeedback('');
      setShakeId(null);
      setExtended(false);
      setChoice(false);
      setLineFlash(null);
      setEndReason(null);
      setLastRejected(null);
      setPhase('playing');
    },
    [],
  );

  useEffect(() => {
    if (!archiveAtEntry.current) void boot();
    return () => {
      const request = loadRef.current;
      loadRef.current = null;
      if (request) {
        clearTimeout(request.timer);
        request.controller.abort();
      }
    };
  }, [boot]);

  // Once data + criteria are ready, generate the first board.
  useEffect(() => {
    if (phase === 'boot' && data && criteria.length > 0 && board.length === 0) {
      start(data, criteria);
    }
  }, [phase, data, criteria, board.length, start]);

  // Clear the wrong-tap shake after the animation plays.
  useEffect(() => {
    if (!shakeId) return;
    const t = setTimeout(() => setShakeId(null), 450);
    return () => clearTimeout(t);
  }, [shakeId]);

  // Clear the extra-line flash after it has had its moment.
  useEffect(() => {
    if (lineFlash === null) return;
    const t = setTimeout(() => setLineFlash(null), 1800);
    return () => clearTimeout(t);
  }, [lineFlash]);

  const current = deck[pos];
  const seenCount = restored?.seen ?? (deck.length > 0 ? Math.min(pos + 1, deck.length) : 0);

  const lockedIndexes = useMemo(() => {
    const idxs = new Set<number>();
    cells.forEach((cell, i) => {
      if (cell && locked[cell.id]) idxs.add(i);
    });
    return idxs;
  }, [cells, locked]);

  const linesCompleted = useMemo(() => countCompletedLines(lockedIndexes), [lockedIndexes]);
  const tilesFilled = Object.keys(locked).length;

  // Extended-run rules (owner spec 2026-07-08): the first bingo pauses the
  // game with a bank-or-continue choice. Continuing grants +1 strike, every
  // line is worth 100 points, and clearing all 24 tiles is a blackout worth
  // a +500 bonus on top.
  const maxStrikes = START_LIVES + (extended ? 1 : 0);
  const blackout = tilesFilled >= BOARD_SIZE;
  const score = linesCompleted * 100 + (blackout ? 500 : 0);
  useEffect(() => {
    if ((phase !== 'won' && phase !== 'lost') || !endReason || boardId.current) return;
    boardId.current = crypto.randomUUID();
    saveFinishedBingo({ id: boardId.current, phase, endReason,
      tiles: shownTiles.map(({ id, label, icon }) => ({ id, label, icon })), locked, strikes,
      seen: seenCount, gaveUp, extended, answers: [] });
  }, [phase, endReason, shownTiles, locked, strikes, seenCount, gaveUp, extended]);
  useEffect(() => {
    if (phase !== 'won' && phase !== 'lost') return;
    const syncRecall = (event: StorageEvent) => {
      if (event.key !== FINISHED_BINGO_KEY) return;
      const saved = readFinishedBingo();
      if (saved && saved.id === boardId.current) setAnswers(saved.answers);
    };
    window.addEventListener('storage', syncRecall);
    return () => window.removeEventListener('storage', syncRecall);
  }, [phase]);
  const answerRecall = (index: number, answer: string) => {
    if (index !== answers.length) return;
    const id = boardId.current;
    answerBingoRecall(id, answers, answer, next => {
      if (id === boardId.current) setAnswers(next);
    });
  };
  const newBoard = () => { if (data) start(data, criteria); else void boot(); };

  /** Move to the next reveal, or end the run if the deck is spent. */
  const advanceOrEnd = (linesNow: number) => {
    if (pos + 1 >= deck.length) {
      setEndReason('deck');
      setPhase(linesNow > 0 ? 'won' : 'lost');
      return;
    }
    setPos(p => p + 1);
  };

  const tapTile = (cell: BingoCriterion) => {
    if (phase !== 'playing' || !current || !data || locked[cell.id] || choice) return;
    const matched = cell.test(current, data);
    setPriceFeedback(cell.kind === 'value' ? bingoPriceFeedback(current, cell.label, matched)
      : matched && cell.kind === 'season-stat' ? bingoSeasonFeedback(current, cell, data) : '');
    if (matched) {
      const next = { ...locked, [cell.id]: current.name };
      setLocked(next);
      const nextIdxs = new Set(lockedIndexes);
      cells.forEach((c, i) => { if (c && next[c.id]) nextIdxs.add(i); });
      const linesNow = countCompletedLines(nextIdxs);
      if (linesNow > 0) {
        const updateBest = () => {
          const savedBest = loadBest();
          const nextBest = Math.max(best, savedBest, linesNow);
          if (nextBest > savedBest) {
            try { localStorage.setItem(BEST_KEY, String(nextBest)); } catch { /* private mode */ }
          }
          setBest(previous => Math.max(previous, nextBest));
        };
        withBingoLock(BEST_KEY, updateBest);
      }
      // Blackout: the whole board is filled, instant win with the big bonus.
      if (Object.keys(next).length >= BOARD_SIZE) {
        setEndReason('blackout');
        setPhase('won');
        return;
      }
      // First completed line pauses the game: bank the win or keep playing.
      if (linesNow > 0 && linesCompleted === 0 && !extended) {
        setChoice(true);
        return;
      }
      if (linesNow > linesCompleted) setLineFlash({ lines: linesNow, points: (linesNow - linesCompleted) * 100 });
      advanceOrEnd(linesNow);
    } else {
      setLastRejected({ playerName: current.name, playerYear: current.year, playerNationality: current.nationality, playerPosition: current.position, playerClub: current.club, criterionId: cell.id });
      setShakeId(cell.id);
      const s = strikes + 1;
      setStrikes(s);
      if (s >= maxStrikes) {
        // Busting with a bingo already on the board keeps the win; strikes
        // only end the run. With zero lines it's a loss, exactly as before.
        setEndReason('strikes');
        setPhase(linesCompleted > 0 ? 'won' : 'lost');
        return;
      }
      advanceOrEnd(linesCompleted);
    }
  };

  const skip = () => {
    if (phase !== 'playing' || choice) return;
    setPriceFeedback('');
    advanceOrEnd(linesCompleted);
  };

  const giveUp = () => {
    if (phase !== 'playing' || choice) return;
    setGaveUp(true);
    // Stopping with at least one completed line banks it as a win, not a loss.
    setEndReason('banked');
    setPhase(linesCompleted > 0 ? 'won' : 'lost');
  };

  /** First-line prompt: cash out now. */
  const bankWin = () => {
    setChoice(false);
    setEndReason('banked');
    setPhase('won');
  };

  /** First-line prompt: extend the run on the same board (+1 strike granted). */
  const continueRun = () => {
    setChoice(false);
    setExtended(true);
    if (pos + 1 >= deck.length) {
      setEndReason('deck');
      setPhase('won');
      return;
    }
    setPos(p => p + 1);
  };

  const emojiGrid = `${buildShareGrid(shownTiles, locked)}\n${linesCompleted}/12 lines · ${score} pts${blackout ? ' · BLACKOUT' : ''} · ${strikes}/${maxStrikes} strikes · ${seenCount} players seen`;

  const lostHeadline = strikes >= START_LIVES ? 'Three strikes' : gaveUp ? 'Gave up' : 'Out of players';
  const lostCopy =
    strikes >= START_LIVES
      ? 'Three wrong placements. The board wins this one.'
      : gaveUp
      ? 'You bailed before the board got you.'
      : 'You saw every scout report we had without completing a line.';

  return (
    <>
      <PageSeo
        title="Player Bingo: Football Criteria Board Game | DoUKnowBall"
        description="Fill a 5x5 bingo board of hard football criteria. Real players are revealed by name only, one at a time. Complete a row, column, or diagonal to call bingo before three wrong placements end your game."
        path="/player-bingo"
      />
      <GameShell
        help="none"
        width="wide"
        title="PLAYER BINGO"
        subtitle="Complete a row, column, or diagonal, then keep the board alive for bonus lines and a blackout."
        showReportQuestion
        reportGameContext={racing ? raceReport : sport === 'retro' ? retroReport : {
          mode: extended ? 'extended' : 'standard', phase,
          currentPlayer: current ? { name: current.name, nationality: current.nationality, position: current.position, club: current.club, year: current.year } : null,
          playerIndex: restored ? seenCount - 1 : pos, strikes, criterionIds: shownTiles.map(cell => cell.id), claimedCells: [...lockedIndexes], choice, endReason, lastRejected,
        }}
        headerExtra={
          <>
            {football && <RulesGate title="How to Play Player Bingo" floatingTrigger>
              <section>
                <h3 className="font-bold text-foreground mb-2">The board</h3>
                <p className="mb-2 text-muted-foreground">Switch to Retro football for the 2005–06 squads or Formula racing for Grand Prix results through 2025. Each has its own rules and save.</p>
                <p className="text-muted-foreground">
                  24 hard football categories plus a FREE center square, laid out 5 by 5. You do not need to
                  fill the whole board. Complete any single row, column, or diagonal (12 possible lines) to
                  call bingo.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">The reveal</h3>
                <p className="text-muted-foreground">
                  Real footballers are revealed one at a time by name only. No flag, no club, no position:
                  you have to know your ball, not just read the card.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Placing a player</h3>
                <p className="text-muted-foreground">
                  Tap a category the player fits to lock it with their name. A wrong tap costs a strike.
                  Three strikes and the game ends. A player is not guaranteed to fit anything on your
                  board, so weigh the risk before you tap.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Market value squares</h3>
                <p className="text-muted-foreground">
                  Use the latest market value in our records, in US dollars. A past peak or a transfer fee
                  alone does not qualify a player for a higher value square.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Club squares</h3>
                <p className="text-muted-foreground">
                  Played for (a club), One-club man and Played for 4+ clubs count senior first teams only,
                  and loans count. A club counts once however many times he went back. Youth, academy and B
                  teams do not count.
                </p>
                <p className="text-muted-foreground mt-2">
                  Example: Tyler Morton came through Liverpool, went on loan to Blackburn Rovers and then Hull
                  City, and joined Lyon. That is four clubs, so he fits Played for 4+ clubs, and he is not a
                  One-club man.
                </p>
                <p className="text-muted-foreground mt-2">
                  Some players' early clubs and loans are still missing from our lists, so now and then the
                  board can say no to a club he really played for. If it does, use Report a problem.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Cards and trophies</h3>
                <p className="text-muted-foreground">
                  A verified straight red or second yellow in a senior club or international match counts for
                  Sent off in a senior match. Squares that combine appearances or cards in a season use club
                  season totals. World Cup winner means a player was on a winning senior men’s World Cup squad.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Skipping</h3>
                <p className="text-muted-foreground">
                  Skips are free and unlimited. If a player fits nowhere useful, skip and wait for a better
                  fit. Running out of players without a completed line also ends the game.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">After your first bingo</h3>
                <p className="text-muted-foreground">
                  Your first completed line banks the win on the spot. Cash out, or keep playing the same
                  board: every completed line is worth 100 points, the extended run grants one bonus strike
                  (4 total), and filling all 24 tiles is a BLACKOUT worth a +500 bonus. Busting on strikes
                  after a bingo never takes the win away.
                </p>
              </section>
              <section><h3 className="font-bold text-foreground mb-2">Recall your board</h3><p className="text-muted-foreground">Place two different players and finish your board to quiz yourself on who you put where. Your bingo points stay banked.</p></section>
            </RulesGate>}
            {football && best > 0 && (
              <p className="text-xs text-muted-foreground mt-3">
                Best run <span className="text-primary font-bold">{best}/12</span> lines completed
              </p>
            )}
          </>
        }
      >
        <div role="group" aria-label="Bingo sport" className="mx-auto mb-4 grid max-w-md grid-cols-3 gap-1.5">
          {(['football', 'retro', 'formula'] as const).map(option => {
            const selected = sport === option;
            return <button type="button" key={option} aria-pressed={selected} onClick={() => {
              if (selected) return;
              if (option !== 'football') setVisited(prev => ({ ...prev, [option]: true }));
              setSport(option);
            }}
              className={cn('min-h-11 rounded-2xl border px-2 text-xs font-semibold sm:rounded-full sm:px-4 sm:text-sm', selected
                ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary')}>
              {option === 'formula' ? 'Formula racing' : option === 'retro' ? 'Retro football' : 'Football'}
            </button>;
          })}
        </div>
        {visited.retro && <div hidden={sport !== 'retro'}>
          <Suspense fallback={<p role="status">Loading 2005–06 squads…</p>}>
            <RetroBingo active={sport === 'retro'} onReport={setRetroReport} />
          </Suspense>
        </div>}
        {visited.formula && <div hidden={!racing}>
          <Suspense fallback={<p role="status">Loading racing board...</p>}>
            <FormulaBingo onReport={setRaceReport} />
          </Suspense>
        </div>}
        <div hidden={!football}>
        {phase === 'boot' && (
          <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        )}

        {phase === 'error' && (
          <div className="text-center py-12">
            <p className="text-destructive font-semibold mb-3">Couldn't load the player pool right now.</p>
            <button onClick={boot} className="px-6 py-2.5 bg-primary text-primary-foreground rounded-full font-semibold">
              Try again
            </button>
          </div>
        )}

        {(phase === 'playing' || phase === 'won' || phase === 'lost') && (
          <>
            <div className="flex items-center justify-between text-sm mb-3 flex-wrap gap-2">
              <span aria-label={`${strikes} of ${maxStrikes} strikes used`} className="flex items-center gap-1">
                {Array.from({ length: maxStrikes }, (_, i) => (
                  <X
                    key={i}
                    className={cn(
                      'w-4 h-4',
                      i < strikes
                        ? 'text-destructive'
                        : i >= START_LIVES
                        ? 'text-primary/50' // the bonus strike earned by extending the run
                        : 'text-muted-foreground/30',
                    )}
                    strokeWidth={3}
                  />
                ))}
              </span>
              <span className="text-muted-foreground">
                Lines <span className="text-primary font-bold">{linesCompleted}/12</span>
                {' · '}Tiles <span className="text-primary font-bold">{tilesFilled}/{BOARD_SIZE}</span>
                {' · '}Score <span className="text-primary font-bold">{score}</span>
                {' · '}Seen <span className="text-primary font-bold">{seenCount}</span>
              </span>
            </div>

            {priceFeedback && <p role="status" className="mb-3 rounded-xl border bg-card px-3 py-2 text-sm">{priceFeedback}</p>}
            {phase === 'playing' && choice && <FirstLineBanner onBank={bankWin} onContinue={continueRun} />}
            {phase === 'playing' && !choice && lineFlash !== null && <LineFlash lines={lineFlash.lines} points={lineFlash.points} />}

            {phase === 'playing' && !choice && current && (
              <div className="bg-card border border-border rounded-2xl p-5 text-center mb-4">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                  Player {seenCount} · Tap a matching category below, or skip
                </div>
                <div className="font-bold text-foreground text-2xl leading-tight">{current.name}</div>
                <div className="flex items-center justify-center gap-3 mt-3">
                  <button
                    onClick={skip}
                    className="inline-flex items-center gap-2 px-6 py-2 bg-secondary text-foreground rounded-full font-semibold hover:bg-secondary/70 transition-colors"
                  >
                    <SkipForward className="w-4 h-4" /> Skip player
                  </button>
                  <GiveUpButton onGiveUp={giveUp} />
                </div>
              </div>
            )}

            {/* Release BS fix BS-mix-3: on phones a tile gives its label the room its side padding held,
                and under 360 px the gap and the type step down, so every word of every label fits whole
                (measured in Inter: Manchester is the widest word, 52 px at 9 px and 47 px at 8 px). */}
            <div className="grid grid-cols-5 gap-1 min-[360px]:gap-1.5 md:gap-2 mb-5">
              {cells.map((cell, i) => {
                if (cell === null) {
                  return (
                    <div
                      key={`free-${i}`}
                      className="rounded-xl border border-primary bg-primary/10 p-1.5 min-h-[76px] md:min-h-[92px] flex flex-col items-center justify-center text-center"
                    >
                      <span className="text-lg leading-none mb-1">⭐</span>
                      <span className="text-[10px] md:text-[11px] font-bold text-primary">FREE</span>
                    </div>
                  );
                }
                const lockedBy = locked[cell.id];
                return (
                  <button
                    key={cell.id}
                    onClick={() => { const playable = board.find(tile => tile.id === cell.id); if (playable) tapTile(playable); }}
                    disabled={phase !== 'playing' || !!lockedBy || choice}
                    title={cell.label}
                    className={cn(
                      'rounded-xl border px-0.5 py-1.5 sm:px-1.5 min-h-[76px] md:min-h-[92px] flex flex-col items-center justify-center text-center transition-colors',
                      lockedBy ? 'bg-primary/10 border-primary' : 'bg-card border-border',
                      phase === 'playing' && !lockedBy && 'hover:border-primary/50',
                      shakeId === cell.id && 'border-destructive',
                    )}
                    style={shakeId === cell.id ? { animation: 'pb-shake 0.4s' } : undefined}
                  >
                    <span className="text-base md:text-lg leading-none mb-1"><FlagFromEmoji emoji={cell.icon} size={18} /></span>
                    <span className="w-full min-w-0 break-words text-[8px] min-[360px]:text-[9px] md:text-[10px] font-semibold leading-tight text-foreground">
                      {cell.label}
                    </span>
                    {lockedBy && (
                      <span className="text-[8px] md:text-[9px] text-primary font-bold mt-1 truncate max-w-full px-0.5">
                        {lockedBy}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(phase === 'won' || phase === 'lost') && <div className="text-center">
              <BoardRecall tiles={shownTiles} locked={locked} answers={answers} onAnswer={answerRecall} />
            </div>}
            {/* Round 644: both screens record the score they show. Before it
                neither passed one, so 1,966 finishes stored no score and a
                blackout earned nothing on the board. The most a board pays is
                1,700: all twelve lines at 100 plus the 500 blackout bonus. */}
            {phase === 'won' && (
              <ResultScreen
                recordCompletionOnMount={!restored}
                completionScore={score}
                won
                outcomeEmoji={blackout ? '🏆' : linesCompleted >= 3 ? '🎉' : linesCompleted >= 2 ? '🔥' : '🐐'}
                headline={blackout ? 'BLACKOUT!' : 'BINGO!'}
                statLine={
                  <>
                    {linesCompleted} {linesCompleted === 1 ? 'line' : 'lines'} · {tilesFilled}/{BOARD_SIZE} tiles ·{' '}
                    {strikes} {strikes === 1 ? 'strike' : 'strikes'} ·{' '}
                    <span className="font-bold text-primary">{score} pts</span>
                  </>
                }
                funFact={
                  blackout
                    ? `Full board cleared in ${seenCount} players: ${linesCompleted * 100} line points + 500 blackout bonus.`
                    : endReason === 'strikes'
                    ? 'The extended run ended on strikes, but the bingo stays banked.'
                    : endReason === 'deck'
                    ? `You saw all ${seenCount} players we had.`
                    : best === linesCompleted
                    ? 'That matches your best run yet.'
                    : best > 0
                    ? `Your best is ${best}/12 lines.`
                    : undefined
                }
                emojiGrid={emojiGrid}
                share={{ score: `${linesCompleted}/12 lines · ${score} pts`, gameName: 'Player Bingo', gamePath: '/player-bingo' }}
                onPlayAgain={newBoard}
                playAgainLabel="New board"
              />
            )}

            {phase === 'lost' && (
              <ResultScreen
                recordCompletionOnMount={!restored}
                completionScore={score}
                won={false}
                outcomeEmoji={tilesFilled >= 8 ? '😩' : tilesFilled >= 4 ? '😅' : '🫠'}
                headline={lostHeadline}
                statLine={
                  <>
                    {tilesFilled}/{BOARD_SIZE} tiles filled, {linesCompleted}/12 lines completed, {score} pts.
                  </>
                }
                funFact={`${lostCopy} You saw ${seenCount} players.`}
                emojiGrid={emojiGrid}
                share={{ score: `${linesCompleted}/12 lines`, gameName: 'Player Bingo', gamePath: '/player-bingo' }}
                onPlayAgain={newBoard}
                playAgainLabel="Try a new board"
              />
            )}
          </>
        )}

        <style>{'@keyframes pb-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-5px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }'}</style>
        </div>

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />

        <GameSeoContent
          pageHasOwnH1
          title="Player Bingo: Fill a Line with Real Footballers"
          description="A 5 by 5 bingo board built from hard football facts. Real players are revealed by name only, one at a time, and completing any row, column, or diagonal calls bingo. After your first line you can keep the same board alive for bonus lines and a full-board blackout."
          howToPlay={[
            'The board has 24 hard category tiles around a FREE center square, arranged 5 by 5.',
            'Real footballers are revealed one at a time by name only, no flag, no club, no position shown.',
            'Tap a category the player fits to lock it in with their name.',
            'A wrong tap costs a strike. Three strikes ends the game.',
            'Skips are free and unlimited. Not every player fits your board, so skipping is often the right call.',
            'Complete any single row, column, or diagonal to call bingo. You do not need the whole board.',
            'After your first bingo, keep playing the same board for +100 per extra line, one bonus strike, and a +500 blackout bonus for all 24 tiles.',
          ]}
          examples={[
            'A one-club veteran centre-back with 20+ yellow-card seasons could lock One-club man, Centre-Back, or 10+ yellow cards in a season. Pick the box that helps your line, not just any match.',
            'Stuck with a player who fits nothing useful? Skip and wait for a better fit rather than wasting a tile.',
          ]}
        />
        <GameNav />
      </GameShell>
    </>
  );
};

export default PlayerBingo;
