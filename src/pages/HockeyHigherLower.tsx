import { ConfidenceChallenge } from '@/components/higher-lower/ConfidenceChallenge';
import { hockeyHLPlayers } from '@/data/hockeyHLPlayers';
import { useState, useEffect } from 'react';
import { FlagImg } from '@/components/FlagImg';
import { useHockeyHL } from '@/hooks/useHockeyHL';
import { GameNav } from '@/components/game/GameNav';
import { GameShell } from '@/components/game/GameShell';
import { ResultScreen } from '@/components/game/ResultScreen';
import { HigherLowerThrough } from '@/components/game/HigherLowerThrough';
import PostGameStats from '@/components/game/PostGameStats';
import { HIGHER_LOWER_SCORE_BUCKETS, higherLowerScore } from '@/lib/higherLowerScore';
import AdBanner from '@/components/ads/AdBanner';
import ReportQuestion from '@/components/game/ReportQuestion';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { HelpCircle, ArrowUp, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HockeyHLHowToPlay } from '@/components/hockey-hl/HockeyHLHowToPlay';
import { HockeyMissPractice } from '@/components/hockey-hl/HockeyMissPractice';
import { safeSetItem } from '@/lib/safeStorage';

function roundVerdict(tie: boolean, correct: boolean, points: number) {
  const verdict = tie ? 'Tie. Either pick counts.' : correct ? 'Correct!' : 'Missed.';
  return points > 10 ? `${verdict} +${points} points (10 + ${points - 10} streak bonus)` : `${verdict} +${points} points`;
}

const HockeyHigherLower = () => {
  const {
    mode, switchMode, restartUnlimited, currentPair, currentRound, results,
    showingResult, streak, gameStatus, correctCount, totalScore,
    makeGuess, totalRounds,
    hard, toggleHard,
  } = useHockeyHL();

  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem('hkhl-rules-seen');
    if (!seen) { setShowRules(true); safeSetItem('hkhl-rules-seen', '1'); }
  }, []);

  return (
    <>
      <PageSeo
        title="Hockey Higher or Lower - NHL Career Points Game | DoUKnowBall"
        description="Which hockey player has more career points? Compare players side by side in this daily NHL trivia challenge."
        path="/hockey-higher-lower"
      />
      <GameShell
        width="narrow"
        title="🏒 NHL HIGHER OR LOWER"
        subtitle="Which player has more career points?"
        headerExtra={
          <>
            <ConfidenceChallenge sport="nhl" metric="NHL regular-season career points" cards={() => hockeyHLPlayers.map(p => ({
              name: p.name, value: p.careerPoints, through: p.lastSeason, clue: p.position,
            }))} />
            {/* Mode toggle */}
            <div className="flex items-center justify-center gap-2 mt-3">
              <button
                onClick={() => switchMode('daily')}
                aria-pressed={mode === 'daily'}
                className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold border transition-all',
                  mode === 'daily' ? 'bg-[hsl(var(--hk-blue))] text-[hsl(var(--hk-silver))] border-[hsl(var(--hk-silver)/0.3)]' : 'bg-secondary text-muted-foreground border-border'
                )}
              >Daily</button>
              <button
                onClick={() => { if (mode !== 'unlimited') switchMode('unlimited'); }}
                aria-pressed={mode === 'unlimited'}
                className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold border transition-all',
                  mode === 'unlimited' ? 'bg-[hsl(var(--hk-blue))] text-[hsl(var(--hk-silver))] border-[hsl(var(--hk-silver)/0.3)]' : 'bg-secondary text-muted-foreground border-border'
                )}
              >Unlimited</button>
              <button
                onClick={toggleHard}
                aria-pressed={mode === 'unlimited' && hard}
                title="Hard mode: close-gap pairs (unlimited only)"
                className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all',
                  mode === 'unlimited' && hard ? 'bg-destructive/15 text-destructive border-destructive/40' : 'bg-secondary text-muted-foreground border-border'
                )}
              >😈 Hard</button>
            </div>
            {mode === 'unlimited' && gameStatus === 'playing' && (
              <button type="button" onClick={restartUnlimited}
                className="mt-1 min-h-9 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
                New run
              </button>
            )}

            <div className="flex items-center justify-center gap-4 mt-3 text-sm">
              <span className="text-muted-foreground">Round: <span className="font-semibold text-foreground">{Math.min(currentRound + 1, totalRounds)}</span>/{totalRounds}</span>
              <span className="text-muted-foreground">Score: <span className="font-semibold text-[hsl(var(--hk-silver))]">{totalScore}</span></span>
              {streak > 1 && (
                <span className="flex items-center gap-1 text-[hsl(var(--hk-silver))]">
                  <Flame className="w-4 h-4" /> {streak}🔥
                </span>
              )}
            </div>

            <button
              onClick={() => setShowRules(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-[hsl(var(--hk-silver))] transition-colors"
              aria-label="How to play"
            >
              <HelpCircle className="w-4 h-4" /> How to play
            </button>
          </>
        }
      >

        {/* Current matchup */}
        {gameStatus === 'playing' && currentPair && (
          <div className="grid grid-cols-2 gap-4">
            {currentPair.map((player, i) => {
              const side = i === 0 ? 'left' : 'right';
              const lastResult = showingResult ? results[results.length - 1] : null;
              const isWinner = showingResult && lastResult && (
                (i === 0 && lastResult.player1.careerPoints >= lastResult.player2.careerPoints) ||
                (i === 1 && lastResult.player2.careerPoints >= lastResult.player1.careerPoints)
              );

              return (
                <button
                  key={player.name}
                  onClick={() => !showingResult && makeGuess(side as 'left' | 'right')}
                  disabled={showingResult}
                  className={cn(
                    'flex flex-col items-center gap-3 p-5 rounded-2xl border transition-all text-center',
                    showingResult
                      ? isWinner
                        ? 'bg-correct/20 border-correct/50'
                        : 'bg-destructive/15 border-destructive/40'
                      : 'bg-card border-border hover:border-[hsl(var(--hk-silver)/0.5)] hover:scale-[1.02] cursor-pointer'
                  )}
                >
                  <FlagImg name={player.country} size={36} />
                  <span className="text-lg font-bold text-foreground font-display">{player.name}</span>
                  <span className="text-xs text-muted-foreground">{player.position}</span>
                  <span className="text-xs text-muted-foreground">{player.teams}</span>

                  {showingResult ? (
                    <span className="flex flex-col items-center animate-cell-reveal">
                      <span className="text-2xl font-bold text-[hsl(var(--hk-silver))]">
                        {player.careerPoints} pts
                      </span>
                      {/* Round 662: say what the total runs through; the two
                          goalies say their season is not confirmed. Round 1549
                          lifted the line into the shared component. */}
                      <HigherLowerThrough through={player.lastSeason} />
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-sm font-semibold text-[hsl(var(--hk-silver))]">
                      <ArrowUp className="w-4 h-4" /> Higher?
                    </span>
                  )}
                </button>
              );
            })}
            {showingResult && <p role="status" className="col-span-2 text-center text-sm font-semibold">
              {roundVerdict(currentPair[0].careerPoints === currentPair[1].careerPoints,
                results[results.length - 1].correct, higherLowerScore(results) - totalScore)}
            </p>}
          </div>
        )}

        {/* Game complete */}
        {gameStatus === 'complete' && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <ResultScreen
              won={correctCount >= 5}
              score={totalScore}
              scoreLabel="points"
              outcomeEmoji={correctCount >= 8 ? '🏆' : correctCount >= 5 ? '🏒' : '❄️'}
              headline={`${correctCount}/${totalRounds} Correct!`}
              statLine={<>Total Score: <span className="font-bold text-[hsl(var(--hk-silver))]">{totalScore}</span></>}
              funFact={`(${correctCount}×10 base + ${totalScore - correctCount * 10} streak bonus)`}
              emojiGrid={`🏒 Hockey Higher or Lower: ${totalScore} pts (${correctCount}/${totalRounds})`}
              share={{
                score: `${totalScore} points (${correctCount}/${totalRounds}) on today's Hockey Higher or Lower`,
                gameName: 'Hockey Higher or Lower',
                gamePath: '/hockey-higher-lower',
              }}
              onPlayAgain={mode === 'unlimited' ? restartUnlimited : undefined}
              playNext={mode !== 'unlimited' && <p className="text-sm text-muted-foreground">Come back tomorrow for a new challenge!</p>}
            >
              <PostGameStats
                gameSlug="hockey-higher-lower"
                userScore={totalScore}
                buckets={HIGHER_LOWER_SCORE_BUCKETS}
                isVisible={mode === 'daily'}
              />
            </ResultScreen>
            <HockeyMissPractice key={mode} results={results} />
            <details data-no-prerender="" className="w-full max-w-sm rounded-xl border border-border bg-card px-3">
              <summary className="min-h-11 cursor-pointer rounded-sm py-3 text-sm font-semibold text-foreground focus-visible:outline-primary">
                Review matchups
              </summary>
              <ol role="list" className="divide-y divide-border pb-2">
                {results.map(({ player1, player2, correct }, index) => (
                  <li key={index} className="space-y-1.5 py-2">
                    <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>Round {index + 1}</span>
                      <span className={cn('text-right font-semibold', correct ? 'text-correct' : 'text-destructive')}>
                        {roundVerdict(player1.careerPoints === player2.careerPoints, correct,
                          higherLowerScore(results.slice(0, index + 1)) - higherLowerScore(results.slice(0, index)))}
                      </span>
                    </p>
                    {[player1, player2].map(player => (
                      <div key={player.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <span className={cn('break-words text-sm text-foreground',
                          player.careerPoints >= Math.max(player1.careerPoints, player2.careerPoints) && 'font-bold')}>
                          {player.name}
                        </span>
                        <span className="flex flex-col text-right">
                          <span className="text-sm tabular-nums text-foreground">{player.careerPoints.toLocaleString('en-US')} pts</span>
                          <HigherLowerThrough through={player.lastSeason} />
                        </span>
                      </div>
                    ))}
                  </li>
                ))}
              </ol>
            </details>
          </div>
        )}

        <GameSeoContent
          reportControl={<ReportQuestion gameType="hockey-higher-lower" gameContext={{ mode }} />}
          pageHasOwnH1
          title="Hockey Higher or Lower | DoUKnowBall"
          description="Two hockey players, side by side. Which one has more career points? Daily challenge and unlimited mode with streak bonuses."
          howToPlay={[
            'Two players shown side by side with name, position, and country',
            'Tap the player you think has MORE career points',
            '10 rounds per game: 10 points per correct answer',
            'Build a streak for bonus points (+5 per consecutive correct)',
            'Daily challenge or unlimited random mode',
          ]}
          examples={[
            "Gretzky (2,857 pts) vs Lemieux (1,723 pts)",
            "Crosby vs Ovechkin: Who has more points?",
            "McDavid vs Draisaitl: Who has more points?",
            "Jagr (1,921 pts) vs Howe (1,850 pts)",
            "Malkin vs Stamkos: Who has more career points?",
            "Kane vs Toews: Who finished with more?"
          ]}
        />

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />

        <GameNav />

        <HockeyHLHowToPlay open={showRules} onOpenChange={setShowRules} />
      </GameShell>
    </>
  );
};

export default HockeyHigherLower;
