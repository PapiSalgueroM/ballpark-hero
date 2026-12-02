import { useState, useEffect } from 'react';
import { useCollegeGrid, type CollegeGridMode } from '@/hooks/useCollegeGrid';
import { GridBoard } from '@/components/football-grid/GridBoard';
import gridStyles from '@/components/football-grid/GridBoard.module.css';
import { CollegeGridSearch } from '@/components/college-grid/CollegeGridSearch';
import { CollegeGridHowToPlay } from '@/components/college-grid/CollegeGridHowToPlay';
import { CollegeGridScouting } from '@/components/college-grid/CollegeGridScouting';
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
import { getTodayET } from '@/lib/dateUtils';
import { SCOUT_KEY } from '@/lib/collegeGridScouting';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';

const RULES_SEEN_KEY = 'cg-rules-seen-611';
const MODE_KEY = 'college-grid-mode';

function initialMode(): CollegeGridMode {
  const preferred = safeLocalStorage.getItem(MODE_KEY);
  if (preferred === 'classic' || preferred === 'draft') return preferred;
  if (safeLocalStorage.getItem(`college-grid-daily-${getTodayET()}`) || safeLocalStorage.getItem(SCOUT_KEY)) return 'classic';
  return 'draft';
}

function CollegeGridGame({ mode, onMode }: { mode: CollegeGridMode; onMode: (mode: CollegeGridMode) => void }) {
  const draft = mode === 'draft';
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
    missedExamples,
    gridData, loadKey,
  } = useCollegeGrid(mode);

  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    const rulesKey = draft ? 'cg-draft-windows-rules-seen' : RULES_SEEN_KEY;
    if (!safeLocalStorage.getItem(rulesKey)) {
      setShowRules(true);
      safeSetItem(rulesKey, '1');
    }
  }, [draft]);

  return (
    <>
      <PageSeo
        title="College Football Grid Game - Daily CFB Grid | DoUKnowBall"
        description="Play the daily free College Football Grid. Draft Windows asks for a college, position and NFL draft-pick range in every square."
        path="/college-grid"
      />
      <GameShell
        width="narrow"
        emoji="🏈"
        title="COLLEGE FOOTBALL GRID"
        subtitle={draft ? 'Find nine players who match the school, position and draft-pick range.' : 'Fill the 3×3 grid with college football players matching the row and column.'}
        help="none"
        headerExtra={
          <>
            <div className="mx-auto mt-3 grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1" role="group" aria-label="College Football Grid mode">
              <button type="button" aria-pressed={draft} disabled={validating} onClick={() => onMode('draft')}
                className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:text-foreground aria-pressed:bg-[#19453e] aria-pressed:text-[#d4fcec]">Draft Windows</button>
              <button type="button" aria-pressed={!draft} disabled={validating} onClick={() => onMode('classic')}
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
                Guesses left: <span className="font-semibold text-foreground">{guessesLeft}</span>
              </span>
            </div>
          </>
        }
      >
        {dataError ? (
          <div className="space-y-3 py-8 text-center text-sm text-muted-foreground" role="status">
            <p>We couldn't verify every square in today's Draft Windows board.</p>
            <button type="button" onClick={() => onMode('classic')} className="min-h-11 rounded-lg border border-border px-4 font-semibold text-foreground">Play Classic</button>
          </div>
        ) : isLoading ? (
          <GridBoardSkeleton variant="square" />
        ) : (
          <>
            <GridBoard
              puzzle={puzzle}
              cells={cells}
              activeCell={activeCell}
              onCellClick={setActiveCell}
              variant={draft ? 'college-draft' : undefined}
              accentVar="--cg-green"
              headerBgVar="--cg-header"
            />

            {activeCell !== null && gameStatus === 'playing' && (
              <div
                className={draft ? `mt-6 ${gridStyles.draftAnswer}` : 'mt-6'}
                role={draft ? 'region' : undefined}
                aria-labelledby={draft ? 'college-draft-answer-clue' : undefined}
              >
                {draft ? (
                  <p id="college-draft-answer-clue" className="mb-2 text-center text-sm leading-snug" aria-live="polite">
                    <span className="block text-xs">Find a player matching</span>
                    <strong>{puzzle.rows[Math.floor(activeCell / 3)].label}</strong>
                    {' and '}
                    <strong>{puzzle.cols[activeCell % 3].label.replace(' + ', ' and ')}</strong>
                  </p>
                ) : (
                  <p className="text-center text-xs text-muted-foreground mb-2">
                    Find a player who: <span className="text-[hsl(var(--cg-green))] font-semibold">{puzzle.rows[Math.floor(activeCell / 3)].label}</span>{' '}
                    + <span className="text-[hsl(var(--cg-green))] font-semibold">{puzzle.cols[activeCell % 3].label}</span>
                  </p>
                )}
                <CollegeGridSearch onSelect={submitGuess} disabled={validating} />
              </div>
            )}

            {gameStatus === 'complete' && (
              <div className="mt-8 flex flex-col items-center gap-3">
                <ResultScreen
                  won={correctCount === 9}
                  outcomeEmoji={correctCount === 9 ? '🏆' : '⏱️'}
                  headline={correctCount === 9 ? 'Grid Complete!' : 'Out of Guesses!'}
                  statLine={<>You filled <span className="font-bold text-[hsl(var(--cg-green))]">{correctCount}</span>/9 cells</>}
                  funFact={
                    rarityScore !== null ? (
                      <span className="inline-flex items-center justify-center gap-2">
                        <Trophy className="w-4 h-4 text-[hsl(var(--cg-green))]" />
                        Rarity Score: {rarityScore}% (lower rarity = more impressive picks!)
                      </span>
                    ) : undefined
                  }
                  emojiGrid={gridCellsToEmoji(cells)}
                  share={{
                    score: rarityScore !== null ? `a Rarity Score of ${rarityScore}% (${correctCount}/9)` : `${correctCount}/9 cells`,
                    gameName: draft ? 'College Grid Draft Windows' : 'College Football Grid',
                    gamePath: '/college-grid',
                  }}
                  playNext={<p className="text-sm text-muted-foreground">Come back tomorrow for a new puzzle!</p>}
                />
                {missedExamples.length > 0 && (
                  <details key={puzzle.id} data-no-prerender="" className="w-full max-w-sm rounded-xl border border-border bg-card px-3">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-sm text-sm font-semibold text-foreground focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                      Review missed cells
                      <span aria-hidden="true" className="text-muted-foreground">{missedExamples.length}</span>
                    </summary>
                    <dl className="divide-y divide-border pb-2">
                      {missedExamples.map(({ index, school, criterion, names, missedPicks }) => (
                        <div key={index} className="py-2">
                          <dt className="text-sm font-semibold text-foreground">{school} + {criterion}</dt>
                          {missedPicks.length > 0 && (
                            <dd className="mt-1 text-xs leading-5 text-muted-foreground">
                              <span className="font-medium text-foreground">Your misses</span> · {missedPicks.join(', ')}
                            </dd>
                          )}
                          <dd className="mt-1 text-xs leading-5 text-muted-foreground">
                            {names.length ? <><span className="font-medium text-foreground">Possible picks</span> · {names.join(', ')}</> : 'No unused example on record.'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            )}
          </>
        )}

        {!draft && !isLoading && <CollegeGridScouting puzzle={puzzle} data={gridData} loadKey={loadKey} />}

        <GameSeoContent
          reportControl={<ReportQuestion gameType="college-grid" gameContext={{ puzzleId: puzzle.id }} />}
          pageHasOwnH1
          title="College Football Grid | DoUKnowBall"
          description="Two daily college football grids. Draft Windows asks for a school, a position and an NFL draft-pick range. Classic has its own puzzle and Scouting Challenge."
          howToPlay={[
            'In Draft Windows, match the school, career position and best recorded NFL draft pick. Both ends of the displayed pick range count.',
            'Classic columns ask for positions, Heisman winners or draft picks like First Round Pick and Top 10 Pick.',
            'A verified pick costs one guess. If the records cannot settle it, it is free.',
            'Correct answers show a rarity percentage. Rarer picks earn a better overall score',
            'Each mode gets a fresh board at midnight Eastern. Draft Windows has nine guesses, and Classic has 15. Use each player once.',
          ]}
          examples={[
            "Alabama + Heisman Winner = Derrick Henry, DeVonta Smith",
            "Ohio State + First Round Pick = Chase Young, Joey Bosa",
            "LSU + Quarterback = Joe Burrow, JaMarcus Russell",
            "Clemson + Wide Receiver = DeAndre Hopkins, Sammy Watkins",
            "Florida State + Defensive Back = Deion Sanders, Jalen Ramsey",
            "Notre Dame + Linebacker = Manti Te'o, Jeremiah Owusu-Koramoah"
          ]}
        />

        <p className="text-sm text-muted-foreground mt-4 max-w-2xl mx-auto">
          DoUKnowBall's College Football Grid is a free daily CFB puzzle game where you name football players who went to a given college program and fit a second column: a position, the Heisman, or where they went in the NFL draft. Where the pro version asks which team a player suited up for, this college one asks which campus he came from, and it tests your knowledge of players from Alabama, Ohio State, Clemson, Georgia, and dozens more programs. A new grid is available every day.
        </p>

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />


        <GameNav />
      </GameShell>

      <CollegeGridHowToPlay open={showRules} onOpenChange={setShowRules} draft={draft} />
    </>
  );
}

const CollegeGrid = () => {
  const [mode, setMode] = useState(initialMode);
  const chooseMode = (next: CollegeGridMode) => {
    setMode(next);
    safeSetItem(MODE_KEY, next);
  };
  return <CollegeGridGame key={mode} mode={mode} onMode={chooseMode} />;
};

export default CollegeGrid;
