import { useState, useEffect } from 'react';
import { useSoccerGrid } from '@/hooks/useSoccerGrid';
import { fetchCareerPlayers } from '@/lib/fetchCareerPlayers';
import { SoccerGridBoard } from '@/components/soccer-grid/SoccerGridBoard';
import { SoccerGridSearch } from '@/components/soccer-grid/SoccerGridSearch';
import { SoccerStartingXis } from '@/components/soccer-grid/SoccerStartingXis';
import { GameShell } from '@/components/game/GameShell';
import { GridAnswerReview } from '@/components/game/GridAnswerReview';
import { GridBoardSkeleton } from '@/components/game/GridBoardSkeleton';
import { ResultScreen } from '@/components/game/ResultScreen';
import { HowToPlayPopover } from '@/components/game/HowToPlayPopover';
import { GameNav } from '@/components/game/GameNav';
import { gridCellsToEmoji } from '@/lib/shareGrids';
import AdBanner from '@/components/ads/AdBanner';
import ReportQuestion from '@/components/game/ReportQuestion';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { Trophy, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DIFFICULTY_TIERS,
  TIMER_MODES,
  formatTimeLeft,
  loadTimerExpired,
  loadTimerStartedAt,
} from '@/lib/soccerGridDifficulty';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import { getTodayET } from '@/lib/dateUtils';
import { STARTING_XIS_MODE_ID, buildStartingXisPuzzle } from '@/lib/soccerGridStartingXis';

type GridMode = 'classic' | 'starting-xis';
const MODE_KEY = 'soccer-grid-mode';
const CLASSIC_RULES_KEY = 'sg-rules-seen';

function initialMode(): GridMode {
  const preferred = safeLocalStorage.getItem(MODE_KEY);
  if (preferred === 'classic' || preferred === 'starting-xis') return preferred;
  const today = getTodayET();
  const started = loadTimerStartedAt(today);
  if (safeLocalStorage.getItem(CLASSIC_RULES_KEY) === '1') return 'classic';
  if (safeLocalStorage.getItem(`soccer-grid-daily-${today}`) || loadTimerExpired(today) || Number.isFinite(started)) return 'classic';
  return 'starting-xis';
}

function ModeSwitch({ mode, onMode, disabled = false }: { mode: GridMode; onMode: (mode: GridMode) => void; disabled?: boolean }) {
  return (
    <div className="mx-auto mt-3 grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1" role="group" aria-label="Soccer Grid mode">
      <button type="button" aria-pressed={mode === 'starting-xis'} disabled={disabled} onClick={() => onMode('starting-xis')}
        className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:text-foreground aria-pressed:bg-[#343049] aria-pressed:text-[#fff0bf]">Starting XIs</button>
      <button type="button" aria-pressed={mode === 'classic'} disabled={disabled} onClick={() => onMode('classic')}
        className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:text-foreground aria-pressed:bg-[#203b53] aria-pressed:text-[#dff0ff]">Classic</button>
    </div>
  );
}

function SoccerGridClassic({ onMode }: { onMode: (mode: GridMode) => void }) {
  const {
    puzzle, cells, mainCells, activeCell, setActiveCell, submitGuess,
    validating, gameStatus, guessesLeft, correctCount, rarityScore, isLoading, isLoadingPool,
    settings, setDifficulty, setTimerMode, timeLeft, timeUp,
    isOvertime, overtimeActive, startOvertime, overtimeCorrectCount,
    checkingDown, review, retryGuess,
  } = useSoccerGrid();

  type CareerPlayerSlim = { name: string; nationality: string; position: string };
  const [careerPlayerList, setCareerPlayerList] = useState<CareerPlayerSlim[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchCareerPlayers().then((pool) => {
      if (cancelled) return;
      setCareerPlayerList(pool.map(p => ({ name: p.name, nationality: p.nationality, position: p.position })));
    });
    return () => { cancelled = true; };
  }, []);

  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    const seen = safeLocalStorage.getItem(CLASSIC_RULES_KEY);
    if (!seen) {
      setShowRules(true);
      safeSetItem(CLASSIC_RULES_KEY, '1');
    }
  }, []);

  // Pre-play settings (difficulty + timer) are only offered before the first
  // guess of the day. Once a guess has been made, the puzzle and timer are
  // locked in for the day so switching mid-run can't be used to dodge a
  // ticking clock or reroll into an easier puzzle.
  const hasStarted = guessesLeft < 15;
  const showSettingsPanel = !isLoadingPool && !isLoading && gameStatus === 'playing' && !hasStarted;

  const mainGameOver = gameStatus === 'complete';
  const showOvertimeOffer = mainGameOver && !overtimeActive && correctCount < 9;
  const showOvertimeBoard = mainGameOver && overtimeActive && correctCount + overtimeCorrectCount < 9;
  const showResult = mainGameOver && !showOvertimeBoard;

  const endReason: 'won' | 'timeUp' | 'outOfGuesses' =
    correctCount === 9 ? 'won' : timeUp ? 'timeUp' : 'outOfGuesses';

  return (
    <>
      <GameShell help="none"
        width="narrow"
        emoji="⚽"
        title="SOCCER GRID"
        subtitle="Fill the 3×3 grid. Each cell needs a player matching both the row and column. Daily challenge!"
        headerExtra={
          <>
            <ModeSwitch mode="classic" onMode={onMode} disabled={validating} />
            <HowToPlayPopover title="How to Play Soccer Grid" open={showRules} onOpenChange={setShowRules}>
              <p className="text-muted-foreground text-center">
                Fill the 3×3 soccer grid with valid players!
              </p>
              <section>
                <h3 className="font-bold text-foreground mb-2">Rules</h3>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>Each cell needs a player who matches both the row and column attribute</li>
                  <li>Tap a cell, type a player name, and submit</li>
                  <li>Correct answers turn green and show a rarity percentage</li>
                  <li>Wrong answers cost a guess</li>
                  <li>You have 15 guesses to complete the grid</li>
                </ul>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Difficulty</h3>
                <ul className="space-y-1.5 text-muted-foreground">
                  {DIFFICULTY_TIERS.map((d) => (
                    <li key={d.tier}><span className="text-foreground font-semibold">{d.label}:</span> {d.hint}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Timer Modes</h3>
                <p className="text-muted-foreground">
                  Pick Unlimited or race the clock at 90s, 60s, or 40s. The clock starts on your first guess, not when the page loads. Running out of time ends the round just like running out of guesses.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Overtime</h3>
                <p className="text-muted-foreground">
                  If cells are still empty when the round ends, you can start Overtime to keep filling them in. Your recorded score and rarity are frozen from the main round. Overtime picks are just for fun.
                </p>
              </section>
              <section>
                <h3 className="font-bold text-foreground mb-2">Rarity System</h3>
                <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                  <li>Under 5% of players picked the same answer: rare pick</li>
                  <li>5 to 25% of players: uncommon</li>
                  <li>Over 25% of players: standard</li>
                </ul>
              </section>
              <p className="text-muted-foreground text-center">A new grid drops every day at midnight.</p>
            </HowToPlayPopover>

            <div className="flex items-center justify-center gap-4 mt-3 text-sm">
              <span className="text-muted-foreground">
                Correct: <span className="font-semibold text-correct">{correctCount}</span>/9
              </span>
              <span className="text-muted-foreground">
                Guesses left: <span className="font-semibold text-foreground">{guessesLeft}</span>
              </span>
              {settings.timerMode !== 0 && gameStatus === 'playing' && timeLeft !== null && (
                <span className={cn('inline-flex items-center gap-1 font-semibold', timeLeft <= 10 ? 'text-destructive' : 'text-foreground')}>
                  <Clock className="w-3.5 h-3.5" />
                  {formatTimeLeft(timeLeft)}
                </span>
              )}
            </div>
          </>
        }
      >
        {(isLoadingPool || isLoading) ? (
          <GridBoardSkeleton variant="square" withSettings />
        ) : (
          <>
            {showSettingsPanel && (
              <div className="mb-6 bg-surface-1 border border-border rounded-2xl p-4 max-w-md mx-auto">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 text-center">
                  Difficulty
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
                  {DIFFICULTY_TIERS.map((d) => (
                    <button
                      key={d.tier}
                      onClick={() => setDifficulty(d.tier)}
                      disabled={validating}
                      className={cn(
                        'px-4 py-2 rounded-full text-sm font-semibold transition-all',
                        settings.difficulty === d.tier
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                      )}
                      title={d.hint}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 text-center">
                  Timer
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {TIMER_MODES.map((t) => (
                    <button
                      key={t.mode}
                      onClick={() => setTimerMode(t.mode)}
                      disabled={validating}
                      className={cn(
                        'px-4 py-2 rounded-full text-sm font-semibold transition-all',
                        settings.timerMode === t.mode
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground text-center mt-3">
                  Your first guess locks in these settings for today's puzzle.
                </p>
              </div>
            )}

            <SoccerGridBoard
              puzzle={puzzle}
              cells={cells}
              activeCell={activeCell}
              onCellClick={index => { if (!showResult) setActiveCell(index); }}
            />

            {isOvertime && (
              <p className="text-center text-xs font-semibold uppercase tracking-wider text-amber-500 mt-3">
                Overtime: picks below don't change your recorded score
              </p>
            )}

            {review && <GridAnswerReview game="soccer-grid" mode={isOvertime ? 'overtime' : 'classic'}
              cellIndex={review.cellIndex} outcome={review.outcome}
              row={puzzle.rows[Math.floor(review.cellIndex / 3)].label} column={puzzle.cols[review.cellIndex % 3].label}
              rosterName={careerPlayerList.find(player => player.name === review.playerName)?.name}
              timed={!isOvertime && settings.timerMode !== 0}
              onRetry={retryGuess}
              onChoose={showResult ? undefined : () => setActiveCell(review.cellIndex)} />}

            {activeCell !== null && (gameStatus === 'playing' || isOvertime) && (
              <div className="mt-6">
                <p className="text-center text-xs text-muted-foreground mb-2">
                  Find a player who: <span className="text-primary font-semibold">{puzzle.rows[Math.floor(activeCell / 3)].label}</span>{' '}
                  + <span className="text-primary font-semibold">{puzzle.cols[activeCell % 3].label}</span>
                </p>
                {checkingDown && (
                  <p className="mb-2 text-center text-sm text-muted-foreground">The fallback checker has used its allowance for today. Some answers can still be checked against records.</p>
                )}
                <SoccerGridSearch onSelect={submitGuess} disabled={validating} players={careerPlayerList} />
              </div>
            )}

            {showOvertimeOffer && (
              <div className="mt-8 flex justify-center">
                <div className="bg-surface-1 border border-border rounded-2xl p-6 max-w-md w-full text-center">
                  <p className="text-foreground text-sm mb-3">
                    {9 - correctCount} {9 - correctCount === 1 ? 'cell' : 'cells'} still empty. Keep going in Overtime? Your recorded score stays exactly as it is now.
                  </p>
                  <button
                    onClick={startOvertime}
                    className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] bg-amber-500 text-black rounded-full font-semibold hover:opacity-90 transition-opacity"
                  >
                    Start Overtime
                  </button>
                </div>
              </div>
            )}

            {showResult && (
              <div className="mt-8 flex justify-center">
                <ResultScreen
                  won={endReason === 'won'}
                  outcomeEmoji={endReason === 'won' ? '🏆' : endReason === 'timeUp' ? '⏰' : '⏱️'}
                  headline={
                    endReason === 'won'
                      ? 'Grid Complete!'
                      : endReason === 'timeUp'
                        ? "Time's Up!"
                        : 'Out of Guesses!'
                  }
                  statLine={
                    <>
                      You filled <span className="font-bold text-primary">{correctCount}</span>/9 cells
                      {overtimeActive && overtimeCorrectCount > 0 && (
                        <span className="block text-muted-foreground text-sm mt-1">
                          Plus {overtimeCorrectCount} in Overtime (not scored)
                        </span>
                      )}
                    </>
                  }
                  funFact={
                    rarityScore !== null ? (
                      <span className="inline-flex items-center justify-center gap-2">
                        <Trophy className="w-4 h-4 text-primary" />
                        Rarity Score: {rarityScore}% (lower is more impressive)
                      </span>
                    ) : undefined
                  }
                  emojiGrid={gridCellsToEmoji(mainCells)}
                  share={{
                    score: rarityScore !== null ? `a Rarity Score of ${rarityScore}% (${correctCount}/9)` : `${correctCount}/9 cells`,
                    gameName: 'Soccer Grid',
                    gamePath: '/soccer-grid',
                  }}
                  playNext={<p className="text-sm text-muted-foreground">Come back tomorrow for a new puzzle!</p>}
                />
              </div>
            )}
          </>
        )}

        <SoccerGridGuide puzzleId={puzzle.id} />

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />


        <GameNav />
      </GameShell>
    </>
  );
}

function SoccerGridGuide({ puzzleId }: { puzzleId: string }) {
  return (
    <GameSeoContent
      reportControl={<ReportQuestion gameType="soccer-grid" gameContext={{ puzzleId }} />}
      pageHasOwnH1
      title="Soccer Grid | DoUKnowBall"
      description="Play Starting XIs for compound clues from verified football lineups. Classic has its own daily puzzle, difficulty settings and optional timer."
      howToPlay={[
        'Starting XIs asks for a player who matches the row team and both parts of the column in the selected lineup archive.',
        'Starting XIs gives you nine guesses. Substitutes do not count as starters.',
        'Classic uses clubs, leagues, positions, nationalities and achievements. You have 15 guesses, with an optional timer.',
        'If Classic ends with empty squares, play Overtime without changing your recorded score.',
        'Both modes reset at midnight Eastern and keep separate progress.',
      ]}
      examples={[
        "Real Madrid + France = Karim Benzema, Zinedine Zidane",
        "Barcelona + Brazil = Neymar, Ronaldinho, Rivaldo",
        "Premier League + Golden Boot = Mohamed Salah, Harry Kane",
        "Serie A + Goalkeeper = Gianluigi Buffon, Alisson",
        "Bundesliga + Netherlands = Arjen Robben, Memphis Depay",
        "Champions League Winner + Argentina = Lionel Messi, Di María"
      ]}
    />
  );
}

function SoccerGridArchive({ onMode }: { onMode: (mode: GridMode) => void }) {
  const [puzzle] = useState(() => buildStartingXisPuzzle(getTodayET()));
  return (
    <GameShell help="none" width="narrow" emoji="⚽" title="SOCCER GRID"
      subtitle="Find starters who match the team and both parts of each clue."
      headerExtra={<ModeSwitch mode="starting-xis" onMode={onMode} />}>
      <SoccerStartingXis puzzle={puzzle} />
      <SoccerGridGuide puzzleId={puzzle?.id ?? STARTING_XIS_MODE_ID} />
      <GameNav />
    </GameShell>
  );
}

const SoccerGrid = () => {
  const [mode, setMode] = useState(initialMode);
  function chooseMode(next: GridMode) {
    setMode(next);
    safeSetItem(MODE_KEY, next);
  }

  return (
    <>
      <PageSeo
        title="Soccer Grid - Daily Football Team Grid Game | DoUKnowBall"
        description="Play Starting XIs with verified lineup clues, or match clubs, leagues and achievements in Classic Soccer Grid."
        path="/soccer-grid"
      />
      {mode === 'classic' ? <SoccerGridClassic onMode={chooseMode} /> : <SoccerGridArchive onMode={chooseMode} />}
    </>
  );
};

export default SoccerGrid;
