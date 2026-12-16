import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { agentWindow, actAsAgent } from '@/lib/soccerCareerAgency';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { localizeMoneyGrouped, rateNote } from '@/lib/soccerCurrency';

const actionClass = 'h-auto min-h-11 w-full whitespace-normal py-2 text-center';
const money = (euros: number) => localizeMoneyGrouped(`€${euros}`);
const wage = (euros: number) => localizeMoneyGrouped(`€${euros}/wk`);
const priorities = {
  Starts: 'More projected league starts',
  Salary: 'A higher weekly wage',
  Security: 'A longer contract',
};

export function PlayerAgentPanel({ career, onCareer }: {
  career: CareerState;
  onCareer: (update: (prev: CareerState) => CareerState) => void;
}) {
  const agency = agentWindow(career);
  const step = agency ? `${agency.season}/${agency.selected ?? 'choose'}` : null;
  const reveal = useRevealScroll<HTMLElement>(step);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  const act = (action: Parameters<typeof actAsAgent>[1]) => {
    onCareer(prev => prev === career ? actAsAgent(prev, action) : prev);
  };
  const client = agency?.selected === undefined ? undefined : agency.clients[agency.selected];
  const counterUsed = client?.offers.some(offer => offer.counter !== undefined);
  const last = agency?.last;
  const exchangeNote = rateNote();

  return (
    <section ref={reveal} aria-labelledby="player-agent-heading" className="space-y-4 rounded-xl border border-border bg-card p-4">
      <header className="space-y-1">
        <h3 id="player-agent-heading" className="text-lg font-black">Player agent</h3>
        {agency && <p className="text-sm text-muted-foreground">Season {agency.season}</p>}
      </header>

      {agency ? (
        <>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="min-w-0 rounded-lg bg-muted/30 p-2">
              <dt className="text-xs text-muted-foreground">Reputation</dt>
              <dd className="break-words font-bold tabular-nums">{agency.reputation}/100</dd>
            </div>
            <div className="min-w-0 rounded-lg bg-muted/30 p-2">
              <dt className="text-xs text-muted-foreground">Deals signed</dt>
              <dd className="break-words font-bold tabular-nums">{agency.completed}</dd>
            </div>
            <div className="min-w-0 rounded-lg bg-muted/30 p-2">
              <dt className="text-xs text-muted-foreground">Agency fees</dt>
              <dd className="break-words text-sm font-bold tabular-nums">{money(agency.fees)}</dd>
            </div>
          </dl>

          {last && (
            <div role="status" className="space-y-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
              <h4 className="font-bold">Last signing</h4>
              <p className="break-words">{last.name} joined {last.club} on a {last.years}-year deal at {wage(last.wage)}.</p>
              <p className="text-muted-foreground">{last.starts} projected league starts · {money(last.fee)} agency fee</p>
              <p className="text-muted-foreground">Priority {last.metPriority ? 'met' : 'missed'} · {last.priority}</p>
            </div>
          )}

          {client ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <h4 ref={heading} tabIndex={-1} className="break-words font-bold outline-none">Offers for {client.name}</h4>
                <p className="text-sm text-muted-foreground">Client priority · {priorities[client.priority]}</p>
                <p className="text-sm text-muted-foreground">You can ask one club per season for 10% more pay. If it declines, its original offer stays open.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {client.offers.map((offer, index) => (
                  <article key={offer.club} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3">
                    <h5 className="break-words text-sm font-bold">{offer.club}</h5>
                    <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-sm">
                      <dt className="text-muted-foreground">Wage</dt>
                      <dd className="break-words text-right font-semibold tabular-nums">{wage(offer.wage)}</dd>
                      <dt className="text-muted-foreground">Contract</dt>
                      <dd className="text-right font-semibold tabular-nums">{offer.years} {offer.years === 1 ? 'year' : 'years'}</dd>
                      <dt className="text-muted-foreground">Projected league starts</dt>
                      <dd className="text-right font-semibold tabular-nums">{offer.starts}</dd>
                    </dl>
                    <p role="status" className="text-xs text-muted-foreground empty:hidden">
                      {offer.counter === 'accepted' && 'Request accepted. The wage shown includes the increase.'}
                      {offer.counter === 'declined' && 'Request declined. You can still sign at the original wage.'}
                    </p>
                    <div className="mt-auto grid gap-2">
                      <Button type="button" variant="outline" className={actionClass} disabled={counterUsed}
                        onClick={() => act({ type: 'counter', offer: index })}>
                        Request 10% more from {offer.club}
                      </Button>
                      <Button type="button" className={actionClass} onClick={() => act({ type: 'sign', offer: index })}>
                        Sign with {offer.club}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <h4 ref={heading} tabIndex={-1} className="font-bold outline-none">Choose a client</h4>
                <p className="text-sm text-muted-foreground">Choose one fictional client this season. Compare two offers and sign a deal.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {agency.clients.map((candidate, index) => (
                  <article key={candidate.name} className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3">
                    <h5 className="break-words text-sm font-bold">{candidate.name}</h5>
                    <p className="text-xs text-muted-foreground">Age {candidate.age} · {candidate.position} · {candidate.overall} OVR</p>
                    <p className="text-xs text-muted-foreground">Priority · {priorities[candidate.priority]}</p>
                    <Button type="button" variant="outline" className={`${actionClass} mt-auto`}
                      onClick={() => act({ type: 'represent', client: index })}>
                      Represent {candidate.name}
                    </Button>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
            <p>Choose the best offer for your client’s priority to gain 6 reputation. Missing it costs 8. A stronger reputation attracts better players and makes clubs more likely to accept a raise. Signing advances the season.</p>
            <p>Your agency earns 3% of one year's wages per signing. These simulated fees are kept in a separate agency account.</p>
            {exchangeNote && <p>{exchangeNote}</p>}
          </div>
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">This save's agency season could not be opened. You can finish your agent career here.</p>
      )}

      <Button type="button" variant="outline" className={actionClass} onClick={() => act({ type: 'end' })}>
        Finish agent career
      </Button>
    </section>
  );
}
