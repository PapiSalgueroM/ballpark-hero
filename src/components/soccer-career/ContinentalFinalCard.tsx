import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CONTINENTAL_FINAL_DIRECTIONS, type ContinentalFinalDirection, type ContinentalFinalPreview, type ContinentalFinalReceipt } from '@/lib/soccerCareerContinentalShootout';

const aims = { left: 'Left', centre: 'Centre', right: 'Right' } as const;

export function ContinentalFinalOffer({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-xl border border-border bg-card p-3 text-sm" data-no-prerender="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-md space-y-1">
          <h3 className="font-bold">Continental final</h3>
          <p className="text-xs text-muted-foreground">Play the season and call one kick for your club if it reaches a deciding shootout.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11" data-continental-final-start="" onClick={onStart}>
          Play for the final
        </Button>
      </div>
    </section>
  );
}

export function ContinentalFinalCard({ preview, canRecover, disabled, onResolve }: {
  preview: ContinentalFinalPreview | null;
  canRecover: boolean;
  disabled: boolean;
  onResolve: (id: string | null, choice: ContinentalFinalDirection | 'fast') => void;
}) {
  const [aim, setAim] = useState<ContinentalFinalDirection | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return (
    <section data-soccer-continental-final={preview ? 'ready' : 'unavailable'} data-no-prerender=""
      className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
      <header className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{preview?.competition ?? 'Continental final'}</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-black outline-none">Choose the kick for your club</h2>
      </header>
      {preview ? (
        <>
          <div className="space-y-1 rounded-xl border border-border bg-background px-3 py-3 text-sm tabular-nums">
            <p className="break-words font-bold">{preview.club} {preview.scoreAfterExtraTime.join('-')} {preview.opponent}</p>
            <p>{preview.scoreAt90.join('-')} at 90 minutes. Extra time finished.</p>
            <p>Penalties {preview.penaltiesBefore.join('-')} before your club’s fifth kick</p>
          </div>
          <p className="text-sm">The keeper favours the {preview.keeperLean}. They can still dive the other way.</p>
          <details className="text-sm text-muted-foreground">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground">? How to play</summary>
            <p>Pick a direction and confirm it. The game plays any remaining kicks and records the winner. If the keeper favours left, try aiming right or going down the middle. A career with a kick you called stays in your personal history.</p>
          </details>
          <div role="group" aria-label="Choose where to aim" className="grid grid-cols-3 gap-2">
            {CONTINENTAL_FINAL_DIRECTIONS.map(direction => (
              <Button key={direction} type="button" variant={aim === direction ? 'default' : 'outline'}
                aria-label={`Aim ${direction}`} aria-pressed={aim === direction} disabled={disabled}
                data-continental-final-aim={direction} className="min-h-11 px-1" onClick={() => setAim(direction)}>{aims[direction]}</Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11 flex-1" data-continental-final-take="" disabled={disabled || aim === null}
              onClick={() => { if (aim) onResolve(preview.id, aim); }}>Confirm the kick</Button>
            <Button type="button" variant="outline" className="min-h-11 flex-1" data-continental-final-fast="" disabled={disabled}
              onClick={() => onResolve(preview.id, 'fast')}>Simulate kick</Button>
          </div>
        </>
      ) : (
        <div className="space-y-3 text-sm">
          <p>{canRecover ? 'The saved decision could not be opened. You can still use the simulated result.' : 'This saved final could not be opened. Use Career saves to switch slots or open a backup.'}</p>
          {canRecover && <Button type="button" className="min-h-11" data-continental-final-fast="" disabled={disabled}
            onClick={() => onResolve(null, 'fast')}>Simulate kick</Button>}
        </div>
      )}
    </section>
  );
}

export function ContinentalFinalReview({ kick }: { kick: ContinentalFinalReceipt }) {
  return (
    <section data-continental-final-review="" className="space-y-1 rounded-lg border border-border bg-card p-3 text-xs">
      <h3 className="text-sm font-bold">{kick.competition} final shootout</h3>
      <p>{kick.club} {kick.scoreAfterExtraTime.join('-')} {kick.opponent} after extra time.</p>
      <p>You called {kick.choice}. The taker {kick.scored ? 'scored' : 'missed'} and the keeper went {kick.keeperRead}.</p>
      <p className="font-medium">{kick.won ? kick.club : kick.opponent} won on penalties. {kick.club} {kick.penalties.join('-')} {kick.opponent}.</p>
    </section>
  );
}
