import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CM_ERA_CARDS, DEFAULT_ERA_ID, REAL_WITH_PADDING } from '@/lib/clubManagerEraCards';
import { cn } from '@/lib/utils';

export function ClubManagerPickerHeading({ step, children }: { step: string; children?: ReactNode }) {
  const active = step === 'world' ? 'nation' : step === 'custom' ? 'team' : step;
  return (
    <>
      <header className={cn('text-center', active === 'era' ? 'mb-2 sm:mb-4' : 'mb-3')}>
        <h1 className="mx-10 text-[clamp(1.375rem,7vw,2.25rem)] leading-8 sm:text-4xl md:text-6xl font-bold tracking-[0.08em] text-primary font-display">CLUB MANAGER</h1>
        {active !== 'era' && <div className="mt-1 text-muted-foreground text-sm md:text-base max-w-xl mx-auto">
          {children}
        </div>}
      </header>

      {active !== 'era' && <div className="flex items-center justify-center gap-1.5 mb-4 text-[10px] font-bold flex-wrap">
        {(['era', 'nation', 'league', 'team', 'manager'] as const).map((s, i) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="w-3 h-3 text-muted-foreground/50" />}
            <span aria-current={active === s ? 'step' : undefined} className={cn(
              'px-2.5 py-1 rounded-full border',
              active === s ? 'bg-primary/10 border-primary text-primary' : 'bg-card border-border text-muted-foreground',
            )}>
              {i + 1}. {s === 'era' ? 'When' : s === 'nation' ? 'Nation' : s === 'league' ? 'League' : s === 'team' ? 'Team' : 'Dugout'}
            </span>
          </span>
        ))}
      </div>}
    </>
  );
}

export function ClubManagerEraPicker({ onPick, pendingEra = null, preserveFocus = false, onBackToManagers }: {
  onPick: (id: string, wasFocused: boolean) => void;
  pendingEra?: string | null;
  preserveFocus?: boolean;
  onBackToManagers?: () => void;
}) {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {CM_ERA_CARDS.map(e => {
          const current = e.id === DEFAULT_ERA_ID;
          const pending = pendingEra === e.id;
          return (
            <div key={e.id} className={current ? 'sm:col-span-2 text-center' : undefined}>
              <button
                type="button"
                data-game-entry={current ? '' : undefined}
                aria-disabled={pendingEra !== null || undefined}
                ref={preserveFocus && pending ? button => {
                  if (button && document.activeElement === document.body) button.focus({ preventScroll: true });
                } : undefined}
                onClick={event => {
                  if (pendingEra === null) onPick(e.id, document.activeElement === event.currentTarget);
                }}
                className={cn('w-full rounded-xl px-4 py-3 text-left transition-colors', current
                  ? 'flex min-h-[52px] items-center justify-center gap-2 bg-primary text-primary-foreground font-bold hover:bg-primary/90'
                  : 'h-full border bg-card border-border hover:border-primary')}
              >
                {current ? (
                  <>
                    {pending ? <span role="status">Loading clubs...</span> : <span>Start career</span>}
                    <span className="rounded-md bg-black/10 px-2 py-0.5 text-sm">{e.label}</span>
                    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                  </>
                ) : (
                  <>
                    <span className="flex items-center gap-2.5">
                      <span aria-hidden="true" className="text-xl leading-none">{e.emoji}</span>
                      <span className="min-w-0">
                        <span className="block text-base font-bold font-display text-foreground">{e.label}</span>
                        <span className="block text-xs text-muted-foreground">{e.blurb}</span>
                      </span>
                      <ChevronRight aria-hidden="true" className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
                    </span>
                    <span className="mt-1.5 inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border text-[hsl(var(--wc-green-ink))] border-emerald-500/50 bg-emerald-500/10">
                      REAL DATA · {REAL_WITH_PADDING}
                    </span>
                  </>
                )}
              </button>
              {!current && pending && <p role="status" className="mt-1 text-xs text-muted-foreground">Loading clubs...</p>}
              {current && (
                <>
                  <p className="mt-2 text-sm">Pick a nation next, then your league and club.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Real clubs. K League 1, J1 League and the Chinese Super League start with generated squads.</p>
                  <h2 className="mt-5 text-base font-bold">Or start in a past season</h2>
                </>
              )}
            </div>
          );
        })}
      </div>
      {/* The honest note about what is NOT here, which matters more than
          what is. Round 139 removed the future starts on the owner's call
          (nobody knows the future). Round 146 delivered the first real
          past season from real historical records. */}
      <p className="text-xs text-muted-foreground text-center mt-3 leading-snug max-w-lg mx-auto">
        No future eras. Start in 2020-21, 2015-16, 2010-11 or 2005-06 with player ages and values from that season.
        Some defenders have estimated values. Look for the note when you pick a club in 2005 or 2010.
        Generated players have a tag on the team sheet. <strong>PROJECTION</strong> means the game estimates
        how squads develop after your start date.
      </p>
      {/* Round 520: the competition's real format, season by season, one tap
          from the era you are about to pick. */}
      <p className="text-[10px] text-center mt-1">
        <Link to="/champions-league-format-history" className="inline-flex items-center min-h-[32px] px-2 text-primary hover:underline">How the real Champions League format changed, and what each era here plays</Link>
      </p>
      {/* Round 928: a way back to the other managers from a new one's picker. */}
      {onBackToManagers && (
        <p className="text-[11px] text-center mt-1">
          <button onClick={onBackToManagers} className="inline-flex items-center min-h-[32px] px-2 text-muted-foreground hover:text-primary hover:underline">
            <ChevronLeft className="w-3.5 h-3.5" /> Back to your managers
          </button>
        </p>
      )}
    </div>
  );
}
