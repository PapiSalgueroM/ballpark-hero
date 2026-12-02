import { useState, useEffect } from 'react';
import { useFootballGrid, type FootballGridMode } from '@/hooks/useFootballGrid';
import { GridBoard } from '@/components/football-grid/GridBoard';
import { GridPlayerSearch } from '@/components/football-grid/GridPlayerSearch';
import { FootballGridHowToPlay } from '@/components/football-grid/FootballGridHowToPlay';
import { GameNav } from '@/components/game/GameNav';
import { GameShell } from '@/components/game/GameShell';
import { GridBoardSkeleton } from '@/components/game/GridBoardSkeleton';
import { ResultScreen } from '@/components/game/ResultScreen';
import { gridCellsToEmoji } from '@/lib/shareGrids';
import AdBanner from '@/components/ads/AdBanner';
import ReportQuestion from '@/components/game/ReportQuestion';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { HelpCircle, Trophy } from 'lucide-react';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import { getTodayET } from '@/lib/dateUtils';

const MODE_KEY = 'football-grid-mode';

function initialMode(): FootballGridMode {
  const preferred = safeLocalStorage.getItem(MODE_KEY);
  if (preferred === 'classic' || preferred === 'deep') return preferred;
  return safeLocalStorage.getItem(`football-grid-daily-${getTodayET()}`) === null ? 'deep' : 'classic';
}

function FootballGridGame({ mode, onMode }: { mode: FootballGridMode; onMode: (mode: FootballGridMode) => void }) {
  const deep = mode === 'deep';
  const {
    puzzle,
    cells,
    activeCell,
    setActiveCell,
    submitGuess,
    validating,
    gameStatus,
    guessesLeft,
    correctCount,
    rarityScore,
    isLoading,
    dataError,
    boardError,
    unlimited,
    toggleUnlimited,
  } = useFootballGrid(mode);

  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    const key = deep ? 'fg-deep-cuts-rules-seen' : 'fg-rules-seen';
    if (!safeLocalStorage.getItem(key)) {
      setShowRules(true);
      safeSetItem(key, '1');
    }
  }, [deep]);

  return (
    <>
      <PageSeo
        title="NFL Grid - Daily Football Team Grid Game | DoUKnowBall"
        description="Daily NFL grid game. Play Deep Cuts for tougher combinations of team history, season milestones, draft rounds and Super Bowls, or play the Classic grid."
        path="/football-grid"
      />
      <GameShell
        width="narrow"
        emoji="🏈"
        title="NFL GRID"
        subtitle="Pick a different player for each square. Each one has to match the row and the full column clue."
        help="none"
        headerExtra={
          <>
            <div className="mx-auto mt-3 grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1" role="group" aria-label="NFL Grid mode">
              <button type="button" aria-pressed={deep} disabled={validating} onClick={() => onMode('deep')}
                className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:text-foreground aria-pressed:bg-[#15304a] aria-pressed:text-[#cae8ff]">Deep Cuts</button>
              <button type="button" aria-pressed={!deep} disabled={validating} onClick={() => onMode('classic')}
                className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:text-foreground aria-pressed:bg-[#362735] aria-pressed:text-[#ffe7ab]">Classic</button>
            </div>
            <button
              onClick={() => setShowRules(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground transition-colors"
              aria-label="How to play"
            >
              <HelpCircle className="w-4 h-4" /> How to play
            </button>
            <div className="flex items-center justify-center gap-4 text-sm" aria-live="polite">
              <span className="text-muted-foreground">
                Correct: <span className="font-semibold text-correct">{correctCount}</span>/9
              </span>
              <span className="text-muted-foreground">
                Guesses left: <span className="font-semibold text-foreground">{guessesLeft === null ? '∞' : guessesLeft}</span>
              </span>
            </div>
            {deep ? <p className="mx-auto mt-2 max-w-sm text-xs text-muted-foreground">Stats use NFL regular seasons from 1999 to 2024. The team and milestones can come from different years.</p> : <div className="flex items-center justify-center mt-2">
              <button
                onClick={toggleUnlimited} disabled={validating}
                className="min-h-11 rounded-full border border-border px-3 text-xs text-muted-foreground transition-colors hover:text-foreground"
                aria-pressed={unlimited}
              >
                {unlimited ? '∞ Unlimited guesses: ON' : 'Unlimited guesses: OFF'}
              </button>
            </div>}
          </>
        }
      >
        {dataError ? (
          <p className="text-center text-sm text-muted-foreground py-10">
            The player records could not load. Refresh the page to try again.
          </p>
        ) : boardError ? (
          <div role="status" className="space-y-3 py-8 text-center text-sm text-muted-foreground">
            <p>We couldn’t verify all nine squares in today’s Deep Cuts grid.</p>
            <button type="button" onClick={() => onMode('classic')} className="min-h-11 rounded-lg border border-border px-4 font-semibold text-foreground">Play Classic</button>
          </div>
        ) : isLoading ? (
          <GridBoardSkeleton variant="square" />
        ) : (
          <>
            {/* Grid */}
            <GridBoard
              puzzle={puzzle}
              cells={cells}
              activeCell={activeCell}
              onCellClick={(cell) => { if (!validating) setActiveCell(cell); }}
              variant="nfl"
            />

            {/* Search input when a cell is active */}
            {activeCell !== null && gameStatus === 'playing' && (
              <div className="mt-4 rounded-xl border border-sky-700/30 bg-sky-500/5 p-3" role="region" aria-label="Answer the selected square" data-nfl-grid-answer>
                <p className="mb-2 text-xs font-semibold text-foreground">{puzzle.rows[Math.floor(activeCell / 3)].label}</p>
                <p className="mb-3 text-xs text-muted-foreground">Also matches {puzzle.cols[activeCell % 3].label}</p>
                <GridPlayerSearch key={`${puzzle.id}:${activeCell}`} onSelect={submitGuess} disabled={validating} />
              </div>
            )}

            {/* Result */}
            {gameStatus === 'complete' && (
              <div className="mt-8 flex justify-center">
                <ResultScreen
                  won={correctCount === 9}
                  outcomeEmoji={correctCount === 9 ? '🏆' : '⏱️'}
                  headline={correctCount === 9 ? 'Grid Complete!' : 'Out of Guesses!'}
                  statLine={<>You filled <span className="font-bold text-[hsl(var(--fg-gold))]">{correctCount}</span>/9 cells</>}
                  funFact={
                    rarityScore !== null ? (
                      <span className="inline-flex items-center justify-center gap-2">
                        <Trophy className="w-4 h-4 text-[hsl(var(--fg-gold))]" />
                        Rarity Score: {rarityScore}% (lower rarity = more impressive picks!)
                      </span>
                    ) : undefined
                  }
                  emojiGrid={gridCellsToEmoji(cells)}
                  share={{
                    score: rarityScore !== null ? `a Rarity Score of ${rarityScore}% (${correctCount}/9)` : `${correctCount}/9 cells`,
                    gameName: deep ? 'NFL Grid Deep Cuts' : 'NFL Grid',
                    gamePath: '/football-grid',
                  }}
                  playNext={<p className="text-sm text-muted-foreground">Come back tomorrow for a new puzzle!</p>}
                />
              </div>
            )}
          </>
        )}

        <GameSeoContent
          reportControl={<ReportQuestion gameType="football-grid" gameContext={{ puzzleId: puzzle.id }} />}
          pageHasOwnH1
          title="NFL Grid | DoUKnowBall"
          description="Daily pro football grids with real player records. Deep Cuts gives you nine guesses for combinations of career teams, yardage seasons, draft facts and achievements. Classic has its own separate board and progress."
          howToPlay={[
            'Each cell in the 3×3 grid requires a player who satisfies both the row and column attribute',
            'Correct answers show a rarity percentage. Rarer picks earn a better overall score',
            'Deep Cuts gives you nine guesses. Meet every part of a compound clue using the player’s career. Yardage milestones count NFL regular seasons from 1999 to 2024.',
            'Classic starts with 15 guesses and has a separate unlimited option. Wrong answers cost a guess in either mode.',
            'Both grids change at midnight Eastern time',
          ]}
          examples={[
            "Played for Cowboys + Quarterback = Tony Romo, Troy Aikman, Dak Prescott",
            "Played for Patriots + Won a Super Bowl = Tom Brady, Corey Dillon, Deion Branch",
            "Played for Packers + Undrafted = Tramon Williams",
            "First Round Pick + Played for Colts = Peyton Manning",
            "Played for Titans + Running Back = Earl Campbell, Derrick Henry",
            "Round 6 or Later Pick + Played for Patriots = Tom Brady"
          ]}
        />

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />


        <GameNav />
      </GameShell>

      <FootballGridHowToPlay open={showRules} onOpenChange={setShowRules} deep={deep} />
    </>
  );
}

const FootballGrid = () => {
  const [mode, setMode] = useState(initialMode);
  const chooseMode = (next: FootballGridMode) => {
    setMode(next);
    safeSetItem(MODE_KEY, next);
  };
  return <FootballGridGame key={mode} mode={mode} onMode={chooseMode} />;
};

export default FootballGrid;
