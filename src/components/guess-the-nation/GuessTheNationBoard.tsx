import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGuessTheNation } from '@/hooks/useGuessTheNation';
import { useScrollToGame } from '@/hooks/useScrollToGame';
import { NationSearch } from './NationSearch';
import GuessTheNationHowToPlay from './GuessTheNationHowToPlay';
import { GameShell } from '@/components/game/GameShell';
import { ResultScreen } from '@/components/game/ResultScreen';
import { GameNav } from '@/components/game/GameNav';
import { Button } from '@/components/ui/button';
import { POINTS_BY_CLUE, CLUE_LABELS, MAX_CLUES } from '@/types/guessTheNation';
import { Trophy, Loader2 } from 'lucide-react';
import { FlagImg, FlagFromEmoji } from '@/components/FlagImg';
import type { GuessTheNationState } from '@/types/guessTheNation';
import feedbackStyles from './GuessTheNationFeedback.module.css';

const CONTINENTS = ['Europe', 'Asia', 'North America', 'South America', 'Africa', 'Oceania'];
const continentEmoji: Record<string, string> = {
  Europe: '🇪🇺', Asia: '🌏', 'North America': '🌎',
  'South America': '🌎', Africa: '🌍', Oceania: '🌏',
};

export function GuessTheNationBoard() {
  const {
    countries, loading, error, retryLoad, gameState, streak, currentBadge,
    pointsForCurrentClue, startGame, makeGuess, giveUp, revealHint, resetGame,
  } = useGuessTheNation();

  const gameRef = useScrollToGame(gameState);
  const [difficulty, setDifficulty] = useState<'easy' | 'hard'>('easy');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showGiveUpConfirm, setShowGiveUpConfirm] = useState(false);
  const pending = useRef<{ kind: 'guess' | 'hint' | 'giveup'; state: GuessTheNationState } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'correct' | 'wrong' | 'hint' | 'giveup'; state: GuessTheNationState } | null>(null);

  useLayoutEffect(() => {
    const request = pending.current;
    if (!gameState) { pending.current = null; setFeedback(null); return; }
    if (!request || request.state === gameState) return;
    pending.current = null;
    const before = request.state;
    if (before.puzzle.id !== gameState.puzzle.id || before.mode !== gameState.mode || before.difficulty !== gameState.difficulty) return;
    const appended = gameState.guesses.length === before.guesses.length + 1 && before.guesses.every((g, i) => gameState.guesses[i] === g);
    if (request.kind === 'guess' && (appended || gameState.gameStatus === 'won')) {
      setFeedback({ kind: gameState.gameStatus === 'won' ? 'correct' : 'wrong', state: gameState });
    } else if (request.kind === 'hint' && gameState.gameStatus === 'playing' && gameState.guesses.length === before.guesses.length && gameState.revealedClues === before.revealedClues + 1) {
      setFeedback({ kind: 'hint', state: gameState });
    } else if (request.kind === 'giveup' && gameState.gameStatus === 'lost') {
      setFeedback({ kind: 'giveup', state: gameState });
    }
  }, [gameState]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleGuess = (name: string) => {
    if (!gameState || gameState.gameStatus !== 'playing') return;
    pending.current = { kind: 'guess', state: gameState };
    if (!makeGuess(name)) pending.current = null;
  };

  const handleHint = () => {
    if (!gameState || gameState.gameStatus !== 'playing' || gameState.revealedClues >= MAX_CLUES) return;
    pending.current = { kind: 'hint', state: gameState };
    if (revealHint()) setHintsUsed(h => h + 1);
    else pending.current = null;
  };

  const handleGiveUp = () => {
    if (!gameState || gameState.gameStatus !== 'playing') return;
    pending.current = { kind: 'giveup', state: gameState };
    if (!giveUp()) pending.current = null;
    setShowGiveUpConfirm(false);
  };

  if (loading) {
    return (
      <main id="dukb-main" tabIndex={-1} className="min-h-screen bg-background flex items-center justify-center" aria-live="polite" aria-busy="true">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </main>
    );
  }

  if (error) {
    return (
      <main id="dukb-main" tabIndex={-1} className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <p className="text-destructive font-semibold mb-3">Couldn't load Guess The Nation right now.</p>
          <button
            onClick={retryLoad}
            className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-black rounded-full font-semibold transition-colors"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  /* ─── Mode selection ─── */
  if (!gameState) {
    return (
      <main id="dukb-main" tabIndex={-1} className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto px-4 py-8 max-w-xl">
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🌍</div>
            <h2 className="text-4xl font-bold text-amber-400 font-display mb-2">
              Guess The Nation
            </h2>
            <p className="text-muted-foreground">
              How well do you know the world's greatest sporting nations?
            </p>
            <div className="mt-3 flex justify-center">
              <GuessTheNationHowToPlay />
            </div>
            {streak > 0 && currentBadge && (
              <div className="mt-3 inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-full text-sm">
                <span>{currentBadge.emoji}</span>
                <span className="text-amber-400 font-semibold">{currentBadge.label}</span>
                <span className="text-muted-foreground">({streak} streak)</span>
              </div>
            )}
          </div>

          {/* Difficulty toggle */}
          <div className="flex justify-center gap-2 mb-6">
            <Button
              size="sm"
              variant={difficulty === 'easy' ? 'default' : 'outline'}
              onClick={() => setDifficulty('easy')}
              className={difficulty === 'easy' ? 'bg-amber-500 hover:bg-amber-600 text-black' : 'border-amber-500/30'}
            >
              Easy
            </Button>
            <Button
              size="sm"
              variant={difficulty === 'hard' ? 'default' : 'outline'}
              onClick={() => setDifficulty('hard')}
              className={difficulty === 'hard' ? 'bg-amber-500 hover:bg-amber-600 text-black' : 'border-amber-500/30'}
            >
              Hard
            </Button>
          </div>

          <div className="space-y-3">
            <Button
              className="w-full h-14 text-lg font-semibold bg-amber-500 hover:bg-amber-600 text-black"
              onClick={() => startGame('daily', difficulty)}
            >
              🗓️ Daily Challenge
            </Button>
            <Button
              variant="outline"
              className="w-full h-14 text-lg font-semibold border-amber-500/30 hover:bg-amber-500/10"
              onClick={() => startGame('unlimited', difficulty)}
            >
              🔄 Unlimited
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                className="h-11 text-sm border-amber-500/30 hover:bg-amber-500/10"
                onClick={() => startGame('summer', difficulty)}
              >
                ☀️ Summer Focus
              </Button>
              <Button
                variant="outline"
                className="h-11 text-sm border-amber-500/30 hover:bg-amber-500/10"
                onClick={() => startGame('winter', difficulty)}
              >
                ❄️ Winter Focus
              </Button>
            </div>

            <div className="pt-2">
              <p className="text-center text-sm text-muted-foreground mb-3 font-medium uppercase tracking-wide">
                Filter by Continent
              </p>
              <div className="grid grid-cols-2 gap-2">
                {CONTINENTS.map((cont) => (
                  <Button
                    key={cont}
                    variant="outline"
                    className="h-11 text-sm border-amber-500/30 hover:bg-amber-500/10"
                    onClick={() => startGame('continent', difficulty, cont)}
                  >
                    <FlagFromEmoji emoji={continentEmoji[cont]} size={16} /> {cont}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <GameNav />
        </div>
      </main>
    );
  }

  /* ─── Game playing / game over ─── */
  const isPlaying = gameState.gameStatus === 'playing';
  const isWon = gameState.gameStatus === 'won';
  const isLost = gameState.gameStatus === 'lost';
  const shownFeedback = feedback && feedback.state.puzzle.id === gameState.puzzle.id && feedback.state.mode === gameState.mode && feedback.state.difficulty === gameState.difficulty && feedback.state.gameStatus === gameState.gameStatus && feedback.state.revealedClues === gameState.revealedClues && feedback.state.guesses.length === gameState.guesses.length ? feedback : null;

  const getClueContent = (index: number): string => {
    const { clues } = gameState.puzzle;
    switch (index) {
      case 0: return `"${clues.vibeWord}"`;
      case 1: return clues.continentHint;
      case 2: return clues.populationHint;
      case 3: return clues.gamesAttendedHint;
      case 4: return clues.totalMedalsHint;
      case 5: return clues.bestSportHint;
      case 6: return clues.famousMomentHint;
      case 7: return clues.winterHistoryHint;
      case 8: return clues.goldMedalHint;
      case 9: return clues.flagColorsHint;
      case 10: return clues.countrySizeHint;
      case 11: return gameState.puzzle.countryName;
      default: return '';
    }
  };

  const modeLabel =
    gameState.mode === 'daily' ? '🗓️ Daily Challenge'
    : gameState.mode === 'summer' ? '☀️ Summer Focus'
    : gameState.mode === 'winter' ? '❄️ Winter Focus'
    : gameState.mode === 'continent'
      ? <><FlagFromEmoji emoji={continentEmoji[gameState.continentFilter ?? '']} size={16} /> {gameState.continentFilter}</>
    : '🔄 Unlimited';

  const shareScore = isWon
    ? `I guessed today's Nation in ${gameState.revealedClues} clue${gameState.revealedClues !== 1 ? 's' : ''} on DoUKnowBall!\nScore: ${gameState.score} 🌍`
    : `I couldn't guess today's Nation. It was ${gameState.puzzle.countryName} 🌍`;

  return (
    <div ref={gameRef}>
      <GameShell
        width="narrow"
        showNavbar={false}
        className={feedbackStyles.board}
        title="Guess The Nation"
        headingLevel={2}
        emoji="🌍"
        subtitle={modeLabel}
      >
        {/* Points pill */}
        {isPlaying && (
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 px-4 py-2 rounded-full">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="text-sm text-muted-foreground">Worth</span>
              <span className="text-lg font-bold text-amber-400">{pointsForCurrentClue} pts</span>
            </div>
          </div>
        )}

        {/* Clues */}
        <div className="space-y-2 mb-8">
          {Array.from({ length: MAX_CLUES }).map((_, i) => {
            const isRevealed = i < gameState.revealedClues || isWon || isLost;
            const isFinal = i === MAX_CLUES - 1;

            return (
              <div
                key={i}
                data-nation-clue={i + 1}
                className={`${shownFeedback && (shownFeedback.kind === 'hint' || shownFeedback.kind === 'wrong') && isPlaying && i === gameState.revealedClues - 1 ? feedbackStyles.clue : ''} p-3 rounded-lg border transition-all duration-300 ${
                  isRevealed
                    ? isFinal && (isWon || isLost)
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-card border-border'
                    : 'bg-muted/20 border-border/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                      isRevealed ? 'bg-amber-500 text-black' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    {isRevealed ? (
                      <>
                        <p className="text-xs text-muted-foreground mb-0.5">{CLUE_LABELS[i]}</p>
                        <p
                          className={`text-foreground leading-snug ${
                            isFinal ? 'text-2xl font-bold text-amber-400' : ''
                          }`}
                        >
                          {isFinal ? (
                            <span className="inline-flex items-center gap-2"><FlagImg name={getClueContent(i)} size={28} />{getClueContent(i)}</span>
                          ) : getClueContent(i)}
                        </p>
                      </>
                    ) : (
                      <p className="text-muted-foreground italic text-sm">
                        {CLUE_LABELS[i]} - {POINTS_BY_CLUE[i]} pts
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div role="status" aria-live="polite" className="min-h-[40px] text-center text-sm font-semibold" data-nation-feedback={shownFeedback?.kind}>
          {shownFeedback && <p key={`${shownFeedback.kind}-${gameState.revealedClues}-${gameState.guesses.length}`} className={feedbackStyles.reply}>
            {shownFeedback.kind === 'correct' ? `Correct guess. Nation found. ${gameState.score} points.`
              : shownFeedback.kind === 'giveup' ? 'Answer revealed. You scored 0 points.'
              : isLost ? 'Wrong guess. The answer is below.'
              : shownFeedback.kind === 'hint' ? `Clue ${gameState.revealedClues} is open. ${pointsForCurrentClue} points available.`
              : `Wrong guess. Clue ${gameState.revealedClues} is open.`}
          </p>}
        </div>

        {/* Playing state */}
        {isPlaying && (
          <div className="space-y-4">
            <NationSearch countries={countries} usedGuesses={gameState.guesses} onGuess={handleGuess} />

            <div className="flex items-center justify-center gap-4">
              {gameState.revealedClues < MAX_CLUES && (
                <button
                  onClick={handleHint}
                  className="min-h-[44px] px-2 text-sm text-yellow-500/70 hover:text-yellow-400 transition-colors"
                >
                  💡 Hint (-{(POINTS_BY_CLUE[gameState.revealedClues - 1] ?? 0) - (POINTS_BY_CLUE[gameState.revealedClues] ?? 0)} pts)
                </button>
              )}
              {gameState.guesses.length > 0 && !showGiveUpConfirm && (
                <button
                  onClick={() => setShowGiveUpConfirm(true)}
                  className="min-h-[44px] px-2 text-sm text-muted-foreground hover:text-destructive transition-colors"
                >
                  🏳️ Give Up
                </button>
              )}
            </div>
            {hintsUsed > 0 && (
              <p className="text-center text-xs text-yellow-600">{hintsUsed} hint{hintsUsed > 1 ? 's' : ''} used</p>
            )}

            {showGiveUpConfirm && (
              <div className="text-center space-y-2 p-3 rounded-xl border border-destructive/20 bg-card">
                <p className="text-sm text-muted-foreground">Are you sure? You'll reveal the answer and score 0 points.</p>
                <div className="flex justify-center gap-3">
                  <button onClick={handleGiveUp} className="min-h-[44px] px-4 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-sm font-semibold hover:opacity-90 transition-colors">
                    Yes, Give Up
                  </button>
                  <button onClick={() => setShowGiveUpConfirm(false)} className="min-h-[44px] px-4 py-1.5 rounded-lg border border-border text-muted-foreground text-sm hover:bg-accent transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {gameState.guesses.length > 0 && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-2">Wrong guesses:</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {gameState.guesses.map((g, i) => (
                    <span key={i} data-nation-guess={i} className={`${feedbackStyles.fullName} ${shownFeedback?.kind === 'wrong' && i === gameState.guesses.length - 1 ? feedbackStyles.reply : ''} px-3 py-1 bg-destructive/15 text-destructive rounded-full text-sm`}>
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Game over */}
        {(isWon || isLost) && (
          <div data-nation-result={shownFeedback ? gameState.gameStatus : undefined} className={shownFeedback ? feedbackStyles.result : ''}>
          <ResultScreen
            won={isWon}
            outcomeEmoji={isWon ? '🎉' : '😞'}
            headline={isWon ? 'Correct!' : 'Game Over'}
            statLine={isWon ? <>You scored <span className="text-amber-400 font-bold text-xl">{gameState.score}</span> points!</> : undefined}
            funFact={gameState.puzzle.iconicMoment}
            statRow={currentBadge ? [{ label: 'Badge', value: <>{currentBadge.emoji} {currentBadge.label}</> }] : undefined}
            emojiGrid={isWon ? `Guessed ${gameState.puzzle.countryName} for ${gameState.score} points` : `Missed it. It was ${gameState.puzzle.countryName}`}
            share={{
              score: shareScore,
              gameName: 'Guess The Nation',
              gamePath: '/guess-the-nation',
            }}
            onPlayAgain={() => { resetGame(); setHintsUsed(0); }}
            playAgainLabel={gameState.mode === 'daily' ? 'Back to modes' : 'Play Again'}
            playNext={gameState.mode === 'daily' ? <p className="text-sm text-muted-foreground">Come back tomorrow for a new nation.</p> : undefined}
          />
          </div>
        )}

        <GameNav />
      </GameShell>
    </div>
  );
}
