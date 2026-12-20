import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { readCommunityShield, readGermanSupercup, SHIELD_KICK_DIRECTIONS, type CommunityShieldKickPreview, type ShieldKickDirection } from '@/lib/soccerCareerExtraCups';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';

const aims = { left: 'Left', centre: 'Centre', right: 'Right' } as const;

export function ShieldKickOffer({ onStart, german = false }: { onStart: () => void; german?: boolean }) {
  return (
    <section className="rounded-xl border border-border bg-card p-3 text-sm" data-no-prerender="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-md space-y-1">
          <h3 className="font-bold">{german ? 'German Supercup' : 'Community Shield'}</h3>
          <p className="text-xs text-muted-foreground">Start the season and take one kick if you’re selected and the shootout reaches your turn.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11" data-shield-kick-start="" onClick={onStart}>{german ? 'Play the Supercup' : 'Play the Shield'}</Button>
      </div>
    </section>
  );
}

export function ShieldKickCard({ preview, canRecover, disabled, onResolve }: {
  preview: CommunityShieldKickPreview | null;
  canRecover: boolean;
  disabled: boolean;
  onResolve: (id: string | null, choice: ShieldKickDirection | 'fast') => void;
}) {
  const [aim, setAim] = useState<ShieldKickDirection | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return (
    <section data-soccer-shield-kick={preview ? 'ready' : 'unavailable'} data-no-prerender=""
      className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
      <header className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{!preview ? 'Opening cup' : preview.competition === 'german-supercup' ? 'German Supercup' : 'Community Shield'}</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-black outline-none">Your penalty</h2>
      </header>
      {preview ? (
        <>
          <div className="space-y-1 rounded-xl border border-border bg-background px-3 py-3 text-sm tabular-nums">
            <p className="font-bold">{preview.club} {preview.score[preview.side]}-{preview.score[1 - preview.side]} {preview.opponent}</p>
            <p>After 90 minutes</p>
            <p>Penalties {preview.penaltiesBefore[preview.side]}-{preview.penaltiesBefore[1 - preview.side]} before your fifth kick</p>
          </div>
          <p className="text-sm">Your scout says the keeper favours the {preview.keeperLean}. They can still go elsewhere.</p>
          <details className="text-sm text-muted-foreground">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground">? How to play</summary>
            <p>Pick where to aim, then take your kick. If the keeper favours the left, you can try the right or go down the middle. The game plays any remaining kicks. Your kick can win the trophy. It counts only in the shootout.</p>
          </details>
          <div role="group" aria-label="Choose where to aim" className="grid grid-cols-3 gap-2 rounded-t-lg border-2 border-b-0 border-border p-2">
            {SHIELD_KICK_DIRECTIONS.map(direction => (
              <Button key={direction} type="button" variant={aim === direction ? 'default' : 'outline'}
                aria-label={`Aim ${direction}`} aria-pressed={aim === direction} disabled={disabled}
                data-shield-kick-aim={direction} className="min-h-11 px-1" onClick={() => setAim(direction)}>{aims[direction]}</Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11 flex-1" data-shield-kick-take="" disabled={disabled || aim === null}
              onClick={() => { if (aim) onResolve(preview.id, aim); }}>Take the kick</Button>
            <Button type="button" variant="outline" className="min-h-11 flex-1" data-shield-kick-fast="" disabled={disabled}
              onClick={() => onResolve(preview.id, 'fast')}>Simulate kick</Button>
          </div>
        </>
      ) : (
        <div className="space-y-3 text-sm">
          <p>{canRecover ? 'The saved kick could not be opened. You can carry on with the simulated shootout.' : 'This shootout needs a different version of Soccer Career. Use Career saves to switch slots or open a backup.'}</p>
          {canRecover && <Button type="button" className="min-h-11" data-shield-kick-fast="" disabled={disabled}
            onClick={() => onResolve(null, 'fast')}>Simulate kick</Button>}
        </div>
      )}
    </section>
  );
}

export function ShieldKickReview({ season }: { season: SeasonRecord }) {
  const match = readGermanSupercup(season) ?? readCommunityShield(season);
  const kick = match?.playerKick;
  if (!match?.penalties || !kick) return null;
  const opponent = match.entrants[1 - kick.side].club;
  return (
    <section data-shield-kick-review="" className="space-y-1 rounded-lg border border-border bg-card p-3 text-xs">
      <h3 className="text-sm font-bold">{match.competition === 'german-supercup' ? 'German Supercup' : 'Community Shield'} shootout</h3>
      <p>{match.player.club} {match.score[kick.side]}-{match.score[1 - kick.side]} {opponent} after 90 minutes.</p>
      <p>You aimed {kick.direction} and {kick.scored ? 'scored' : 'missed'}. The keeper went {kick.keeperRead}.</p>
      <p className="font-medium">{match.winner} won. Penalties finished {match.penalties[kick.side]}-{match.penalties[1 - kick.side]}.</p>
    </section>
  );
}
