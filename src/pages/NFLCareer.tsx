import { useState } from 'react';
import { useNFLCareer } from '@/hooks/useNFLCareer';
import { NFLCareerHowToPlay } from '@/components/nfl-career/NFLCareerHowToPlay';
import { GameNav } from '@/components/game/GameNav';
import { GiveUpButton } from '@/components/game/GiveUpButton';
import { GameShell } from '@/components/game/GameShell';
import { CareerShortlist } from '@/components/game/CareerShortlist';
import { footballScout } from '@/lib/careerShortlistFacts';
import { nflCareerPlayers } from '@/data/nflCareerPlayers';
import { ResultScreen } from '@/components/game/ResultScreen';
import { PlayerAutocomplete } from '@/components/game/PlayerAutocomplete';
import { NFL_ROSTER_SOURCE, type PlayerEntity } from '@/lib/playerSearch';
import { HelpCircle } from 'lucide-react';
import AdBanner from '@/components/ads/AdBanner';
import ReportQuestion from '@/components/game/ReportQuestion';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';

const NFLCareer = () => {
  const {
    targetPlayer,
    clues,
    nextClueLabel,
    cluesRevealed,
    totalClues,
    score,
    gameStatus,
    guessHistory,
    saveWarning,
    retrySave,
    excludedNames,
    playerNames,
    makeGuess,
    requestClue,
    giveUp,
    shareText,
    hard, toggleHard,
    mode, switchMode, nextUnlimited,
  } = useNFLCareer();

  const [showHelp, setShowHelp] = useState(false);
  const [input, setInput] = useState('');

  const handleSelect = (entity: PlayerEntity) => {
    makeGuess(entity.name);
    setInput('');
  };

  return (
    <>
      <PageSeo
        title="NFL Career Path - Guess the NFL Player | DoUKnowBall"
        description="Identify the NFL player from progressive career clues. Draft info, teams, stats, and awards. Free daily trivia."
        path="/nfl-career"
      />
      <GameShell help="none"
        width="narrow"
        emoji="🏈"
        title="NFL CAREER PATH"
        subtitle="Guess the mystery NFL player from career clues!"
        headerExtra={
          <>
            <CareerShortlist sport="nfl" labels={["Draft round", "Draft year", "First NFL club", "Listed college"]}
              players={() => nflCareerPlayers.map(footballScout)} />
            <button
              onClick={() => setShowHelp(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-muted-foreground transition-colors hover:text-primary"
              aria-label="How to play"
            >
              <HelpCircle className="w-4 h-4" /> How to play
            </button>
            <div className="flex items-center justify-center gap-2 mt-2">
              <button
                onClick={() => switchMode('daily')}
                className={'px-3 py-2 rounded-full text-xs font-semibold border transition-all ' + (mode === 'daily' ? 'bg-primary text-primary-foreground border-primary/40' : 'bg-secondary text-muted-foreground border-border')}
              >Daily</button>
              <button
                onClick={() => switchMode('unlimited')}
                className={'px-3 py-2 rounded-full text-xs font-semibold border transition-all ' + (mode === 'unlimited' ? 'bg-primary text-primary-foreground border-primary/40' : 'bg-secondary text-muted-foreground border-border')}
              >Unlimited</button>
              <button
                onClick={toggleHard}
                title="Hard mode: the easiest clues stay hidden"
                className={'text-xs px-3 py-2 rounded-full border transition-all ' + (hard ? 'border-destructive text-destructive bg-destructive/10 font-semibold' : 'border-border text-muted-foreground hover:text-foreground')}
              >😈 Hard: {hard ? 'ON' : 'off'}</button>
            </div>
            <div aria-live="polite" aria-atomic="true" className="flex items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
              <span>Clue <span className="text-foreground font-semibold">{cluesRevealed}/{totalClues}</span></span>
              <span>Score if correct: <span className="text-correct font-semibold">{score}</span></span>
            </div>
          </>
        }
      >
        {/* Clue cards */}
        <div className="space-y-3 mb-8">
          {clues.map((clue, i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-xl px-5 py-4 flex items-center gap-4 animate-fade-in"
            >
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider w-24 shrink-0">
                {clue.label}
              </span>
              <span className="text-foreground font-semibold text-sm md:text-base">{clue.value}</span>
            </div>
          ))}
          {/* Unrevealed placeholders */}
          {Array.from({ length: totalClues - cluesRevealed }).map((_, i) => (
            <div
              key={`hidden-${i}`}
              className="bg-card/40 border border-border/50 rounded-xl px-5 py-4 flex items-center gap-4"
            >
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider w-24 shrink-0">
                Clue {cluesRevealed + i + 1}
              </span>
              <span className="text-muted-foreground text-sm">???</span>
            </div>
          ))}
        </div>

        {/* Guess input */}
        {gameStatus === 'playing' && (
          <div className="mb-8 max-w-md mx-auto">
            <PlayerAutocomplete
              value={input}
              onChange={setInput}
              onSelect={handleSelect}
              searchOptions={{ source: NFL_ROSTER_SOURCE, exclude: excludedNames }}
              placeholder="Type player name to guess..."
              validateOnly
              localNames={playerNames}
            />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {nextClueLabel ? (
                <button type="button" onClick={event => { if (event.detail <= 1) requestClue(); }}
                  className="min-h-11 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:border-primary">
                  Reveal next clue · {nextClueLabel}
                  <span className="block text-xs font-normal text-muted-foreground">Costs 1 point · {score - 1} left if correct</span>
                </button>
              ) : <p className="text-sm text-muted-foreground">Final clue. Your next guess decides the round.</p>}
              <GiveUpButton onGiveUp={giveUp} />
            </div>
          </div>
        )}

        {/* Guess history */}
        {guessHistory.length > 0 && gameStatus === 'playing' && (
          <div className="mb-6 max-w-md mx-auto">
            <p className="text-xs text-muted-foreground mb-2">Previous guesses:</p>
            <div className="flex flex-wrap gap-2">
              {guessHistory.map((g, i) => (
                <span key={i} className="px-3 py-1 rounded-full bg-destructive/20 text-destructive text-xs">
                  {g}
                </span>
              ))}
            </div>
          </div>
        )}
        {saveWarning && (
          <div role="alert" className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-border px-3 text-sm">
            Keep this tab open. Daily progress could not be saved.
            <button type="button" onClick={retrySave} className="min-h-[44px] shrink-0 px-1 font-semibold text-primary">Retry save</button>
          </div>
        )}

        {/* Game Over */}
        {gameStatus !== 'playing' && (
          <div className="flex justify-center">
            <ResultScreen
              won={gameStatus === 'won'}
              outcomeEmoji={gameStatus === 'won' ? '🎉' : '😞'}
              headline={gameStatus === 'won' ? 'Correct!' : 'Game Over'}
              statLine={
                gameStatus === 'won' ? (
                  <>
                    The player was <span className="font-bold text-primary">{targetPlayer.name}</span>. You got it in{' '}
                    {cluesRevealed} clue{cluesRevealed > 1 ? 's' : ''}, {score} {score === 1 ? 'point' : 'points'}!
                  </>
                ) : (
                  <>The player was <span className="font-bold text-primary">{targetPlayer.name}</span></>
                )
              }
              funFact={
                <>Your last clue was <strong>{clues[clues.length - 1].label}</strong> · {clues[clues.length - 1].value}</>
              }
              emojiGrid={gameStatus === 'won' ? `NFL Career Path: solved in ${cluesRevealed} clue${cluesRevealed > 1 ? 's' : ''}` : 'NFL Career Path: not solved'}
              share={{
                score: gameStatus === 'won' ? `${score} pts (${cluesRevealed} clues)` : '0 pts',
                gameName: 'NFL Career Path',
                gamePath: '/nfl-career',
              }}
              onPlayAgain={nextUnlimited}
              playAgainLabel={mode === 'unlimited' ? 'Next Player' : 'Play Unlimited'}
            />
          </div>
        )}

        <GameSeoContent
          reportControl={<ReportQuestion gameType="nfl-career" gameContext={{ targetPlayer: targetPlayer?.name }} />}
          pageHasOwnH1
          title="NFL Career Path | DoUKnowBall"
          description="Guess the mystery NFL player from progressive career clues. Draft round, college, teams, stats, and jersey numbers."
          howToPlay={[
            "Each round reveals a new clue about the mystery NFL player",
            "Guess a player or reveal the next clue. A miss and a requested clue each cost 1 point until the final clue.",
            "Clues progress: Draft → College → First Team → Stats → Teams → Jersey #",
            "The fewer clues you need, the higher your score!",
          ]}
          examples={[
            "Tom Brady: 6th Round, Michigan, Patriots → Buccaneers, 649 TD passes",
            "Patrick Mahomes: 1st Round, Texas Tech, Chiefs, 250+ TD passes",
            "Aaron Donald: 1st Round, Pittsburgh, St. Louis Rams → Los Angeles Rams, 110+ career sacks",
            "Derrick Henry: 2nd Round, Alabama, Titans → Ravens, 10,000+ rushing yards",
            "Justin Jefferson: 1st Round, LSU, Vikings, 5,000+ receiving yards",
            "Travis Kelce: 3rd Round, Cincinnati, Chiefs, 11,000+ receiving yards"
          ]}
        />

        <AdBanner slot="7540487748" format="horizontal" className="mt-8" />
        <NFLCareerHowToPlay open={showHelp} onOpenChange={setShowHelp} />

        <GameNav />
      </GameShell>
    </>
  );
};

export default NFLCareer;
