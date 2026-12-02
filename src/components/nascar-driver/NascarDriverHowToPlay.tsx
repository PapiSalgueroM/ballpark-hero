import { RulesGate } from '@/components/game/RulesGate';

export function NascarDriverHowToPlay() {
  return (
    <RulesGate title="How to Play" triggerLabel="How to Play" floatingTrigger={false} className="inline-flex min-h-11 min-w-11 items-center justify-center">
      <ol className="text-sm text-foreground space-y-2 list-decimal list-inside">
        <li>We pick a mystery NASCAR driver</li>
        <li>6 clues reveal one at a time</li>
        <li>Guess the driver after each clue</li>
        <li>Guess early for more points</li>
        <li>Clues go from the years they were winning, to their title count, to three races they actually won</li>
      </ol>
      <div className="rounded-xl border border-border bg-muted p-3 text-xs text-foreground space-y-1">
        <p className="font-semibold text-primary">Worked example</p>
        <p>Clue 1 says "Has race wins on record between 1970 and 1984". Clue 2 says "Won the Cup Series championship 7 times". Only a handful of drivers have seven, so you are already close. Clue 3 says "Took a title year driving a Plymouth", which dates him further. Clue 4 says "Won the Daytona 500 in 1973".</p>
        <p className="text-muted-foreground">That one is Richard Petty. Answering on clue 2 scores 800; waiting until clue 4 scores 400.</p>
      </div>
      <div className="text-xs text-muted-foreground space-y-1">
        <p>🏆 1000 pts on clue 1, down to 100 pts on clue 6</p>
        <p>59 Cup Series drivers, with wins on record from 1970 to 2025</p>
        <p>Every clue comes from a real race result or a real championship season. Where our records are thin we say "on record" rather than guessing at a career total.</p>
      </div>
    </RulesGate>
  );
}
