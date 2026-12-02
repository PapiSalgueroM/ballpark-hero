import { RulesGate } from '@/components/game/RulesGate';
import { POINTS_BY_CLUE } from '@/types/tennisPlayer';

export function TennisPlayerHowToPlay() {
  return (
    <RulesGate title="How to Play" triggerLabel="How to Play" floatingTrigger={false} className="inline-flex min-h-11 min-w-11 items-center justify-center">
      <div className="space-y-3 text-sm text-foreground">
        <p>🎾 We're hiding a tennis player behind <strong className="text-primary">6 clues</strong>. Guess who it is.</p>
        <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
          <li>Vibe word</li>
          <li>Nationality & era</li>
          <li>Tour (ATP or WTA)</li>
          <li>Grand Slam wins</li>
          <li>Which Slams they won</li>
          <li>Famous moment</li>
        </ol>
        <p>Wrong guesses and hints reveal the next clue. Miss on the final clue and the round ends.</p>
        <p>Guess early for more points: <strong className="text-primary">1000</strong> on clue 1, down to <strong className="text-primary">100</strong> on clue 6.</p>
      </div>
      <p className="text-sm text-foreground">Fictional example: you have {POINTS_BY_CLUE[0].toLocaleString('en-US')} points available. Take one hint or make one wrong guess, then a correct guess is worth {POINTS_BY_CLUE[1]} points. At clue 6, it is worth {POINTS_BY_CLUE[5]}.</p>
    </RulesGate>
  );
}
