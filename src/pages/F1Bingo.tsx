import { useState } from 'react';
import { GameShell } from '@/components/game/GameShell';
import { GameNav } from '@/components/game/GameNav';
import { RulesGate } from '@/components/game/RulesGate';
import PageSeo from '@/components/seo/PageSeo';
import GameSeoContent from '@/components/seo/GameSeoContent';
import { Button } from '@/components/ui/button';
import { F1_HL_THROUGH } from '@/data/f1HLDrivers';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import {
  dealF1Bingo, f1BingoFinished, f1BingoLine, f1BingoScore, F1_BINGO_STRIKES, playF1Bingo, type F1BingoGame,
} from '@/lib/f1Bingo';
import { cn } from '@/lib/utils';

const description = 'Match real Formula 1 drivers to wins and championship clues. Complete a row, column or diagonal before three strikes.';

export default function F1Bingo() {
  const [game, setGame] = useState<F1BingoGame | null>(null);
  const line = game && f1BingoLine(game);
  const finished = game ? f1BingoFinished(game) : false;
  const score = game && finished ? f1BingoScore(game) : undefined;
  useGameCompletion('f1-bingo', finished, score, game?.marked.filter(Boolean).length);
  const boardRef = useRevealScroll<HTMLElement>(finished ? 'result' : game ? 'board' : 'intro');
  const start = () => setGame(dealF1Bingo(String(Math.random())));
  const play = (index: number | null) => setGame(current => current && current === game ? playF1Bingo(current, index) : current);

  return <>
    <PageSeo title="Formula 1 Bingo | DoUKnowBall" description={description} path="/f1-bingo" />
    <GameShell width="narrow" title="Formula 1 Bingo" subtitle="Complete a line before three strikes."
      help="none" showReportQuestion reportPlacement="after-content"
      reportGameContext={{ clueLabels: game?.clues.map(clue => clue?.label ?? 'Free'), strikes: game?.strikes }}
      headerExtra={
        <RulesGate title="How to Play Formula 1 Bingo" floatingTrigger>
          <p>Read the driver&apos;s name, then tap a square that fits. Each driver can fill one square. Skip for free when you need someone else.</p>
          <p>Fill a row, column or diagonal for 100 points. The centre is free. Every other filled square is worth 10 points if you run out of drivers or reach three strikes.</p>
          <p>For example, Lewis Hamilton fits World champion or 25+ GP wins. Decide which line needs him more.</p>
          <p>Career wins and titles are recorded through {F1_HL_THROUGH}. Sprint wins do not count.</p>
        </RulesGate>
      }>
      <section ref={boardRef} className="mx-auto max-w-md space-y-3 text-center" aria-label="Bingo board">
        {!game ? <Button type="button" className="min-h-11" onClick={start}>Deal a board</Button> : <>
          {finished ? <div role="status" className="rounded-xl border border-border bg-card p-3">
            <h2 className="text-xl font-bold">{line ? 'Bingo!' : 'Board closed'}</h2>
            <p>{score}/100 points</p>
          </div> : <div className="rounded-xl border border-border bg-card p-3">
            <h2 className="text-xl font-bold" aria-live="polite">{game.deck[game.next].name}</h2>
            <p className="text-xs text-muted-foreground">Driver {game.next + 1} of {game.deck.length} · {game.strikes}/{F1_BINGO_STRIKES} strikes</p>
          </div>}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {game.clues.map((clue, index) => (
              <button type="button" key={index} disabled={finished || !clue || Boolean(game.marked[index])}
                onClick={() => play(index)}
                className={cn('min-h-24 min-w-0 rounded-lg border border-border bg-card p-2 text-xs font-semibold leading-tight break-words sm:text-sm',
                  clue && !game.marked[index] && !finished && 'hover:border-primary',
                  (!clue || game.marked[index]) && 'bg-primary/15',
                  line?.includes(index) && 'border-primary')}>
                {clue?.label ?? 'Free space'}
                {game.marked[index] && <span className="mt-1 block text-muted-foreground">{game.marked[index]}</span>}
              </button>
            ))}
          </div>
          <p role="status" className="min-h-8 text-sm text-muted-foreground">{game.feedback}</p>
          {finished
            ? <Button type="button" className="min-h-11" onClick={start}>Deal another board</Button>
            : <Button type="button" className="min-h-11" variant="outline" onClick={() => play(null)}>Skip driver</Button>}
        </>}
      </section>
      <GameSeoContent title="Formula 1 Bingo" description={description} pageHasOwnH1 reportControl={false} />
      <GameNav />
    </GameShell>
  </>;
}
