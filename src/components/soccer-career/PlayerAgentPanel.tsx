import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { canSupport, proposal, supportPrice } from '@/lib/soccerAgencyPortfolio';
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

          {!!agency.portfolio?.length && <details className="rounded-xl border bg-background px-3 text-sm">
            <summary className="cursor-pointer py-3 font-bold">Client portfolio · {agency.portfolio.filter(r => r.years > r.reviews.length).length} under contract</summary>
            <p className="font-bold text-primary">Available · {money(agency.fees - (agency.invested ?? 0))}</p>
            <p className="my-2 text-xs text-muted-foreground">Fund a specialist once per contract. Next season adds three starts and one rating point before limits. Each new signing advances all active clients by a season. Up to 40 recent deals appear here.</p>
            {agency.portfolio.slice().reverse().map(r => {
              const remaining = r.years - r.reviews.length;
              return <div key={r.signed} className="space-y-1 border-t py-3">
                <p className="font-bold">{r.name} · {r.position} · {r.club}</p>
                <p className="text-xs">Signed S{r.signed} at {wage(r.wage)} · {remaining ? remaining + ' years left' : 'Expired'}</p>
                <p className="text-xs text-muted-foreground">{r.retained ? 'Open to returning at expiry' : 'Looking for another agent'} · Projected {r.projection} starts</p>
                {r.reviews.map((review,i) => <p key={i} className="flex flex-wrap justify-between gap-1 text-xs">
                  <span>S{r.signed + i} · Age {r.age + i} · {review.starts} starts{r.support === r.signed + i && ' · Specialist'}</span>
                  <b>{i ? r.reviews[i-1].rating : r.rating} → {review.rating} OVR</b>
                </p>)}
                {r.support === agency.season ? <p role="status" className="text-xs text-primary">Specialist booked for this season.</p> :
                  !!remaining && !r.support && <Button className={actionClass} type="button" variant="outline" disabled={!canSupport(agency,r)}
                    onClick={() => act({ type: 'support', signed: r.signed, season: agency.season })}>
                    Fund a specialist for {r.name} · {money(supportPrice)}
                  </Button>}
              </div>;
            })}
          </details>}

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
                <p className="text-sm text-muted-foreground">Make one counteroffer this season. A larger role costs 5% of wages. An extra year costs 4%. If declined, the original terms stand.</p>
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
                      <dt className="text-muted-foreground">Total contract pay</dt>
                      <dd className="break-words text-right font-semibold">{money(offer.years * offer.wage * 52)}</dd>
                      <dt className="text-muted-foreground">Agency fee</dt>
                      <dd className="break-words text-right font-semibold">{money(Math.round(offer.wage * 52 * 0.03))}</dd>
                      <dt className="text-muted-foreground">Projected league starts</dt>
                      <dd className="text-right font-semibold tabular-nums">{offer.starts}</dd>
                    </dl>
                    <p role="status" className="text-xs text-muted-foreground empty:hidden">
                      {offer.counter === 'accepted' && (offer.request ? 'Request accepted. Updated terms shown.' : 'Request accepted. The wage shown includes the increase.')}
                      {offer.counter === 'declined' && 'Request declined. You can still sign at the original wage.'}
                    </p>
                    <div className="mt-auto grid gap-2">
                      <Button type="button" variant="outline" className={actionClass} disabled={counterUsed}
                        onClick={() => act({ type: 'counter', offer: index })}>
                        Request 10% more from {offer.club}
                      </Button>
                      {!counterUsed && <p className="text-center text-xs">{Math.round(proposal(offer,'wage',agency.reputation).chance * 100)}% chance of a raise</p>}
                      {!counterUsed && (['role','term'] as const).map(request => {
                        const p = proposal(offer,request,agency.reputation);
                        return p.available && <Button key={request} type="button" variant="outline" className={actionClass}
                          onClick={() => act({ type: 'counter', offer: index, request })}>
                          {request === 'role' ? p.terms.starts + ' starts' : p.terms.years + ' years'} · {wage(p.terms.wage)} · {Math.round(p.chance * 100)}%
                        </Button>;
                      })}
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
                    {candidate.returningFrom && <p className="text-xs font-semibold text-primary">Returning client · {candidate.returningFrom}</p>}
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
            <p>Choose the best offer for your client’s priority to gain 6 reputation. Missing it costs 8. A stronger reputation attracts better players and makes clubs more likely to accept a raise. Signing advances the season. Satisfied clients can return for a new deal through age 36. The two highest-rated returning clients get priority.</p>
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
