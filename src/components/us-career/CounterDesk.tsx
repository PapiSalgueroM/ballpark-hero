import { useState } from 'react';
import { quoteCounter, type CounterBid, type CounterContext } from '@/lib/usCareerCounter';

export default function CounterDesk({ label, offer, context, send }: {
  label: string; offer: { salary: number; years: number }; context: CounterContext;
  send: (bid: CounterBid, button: HTMLButtonElement) => void;
}) {
  const [raise, setRaise] = useState(10);
  const [extra, setExtra] = useState(0);
  const bid = { raise, extra };
  const quote = quoteCounter(offer, bid, context);
  if (offer.years > context.maxYears) {
    return <p className="mt-2 text-xs text-muted-foreground">This older offer keeps its original terms. With one season left you can sign it, but you can’t counter for multiple years.</p>;
  }
  const max = Math.min(2, context.maxYears - offer.years);
  const odds = quote?.probabilities;
  const pct = (p: number) => (p * 100).toFixed(1) + '%';
  return <details className="mt-2 rounded-xl border bg-background px-3 text-left text-xs">
    <summary className="cursor-pointer py-3 font-bold text-primary">Set your own counteroffer</summary>
    <div className="space-y-3 pb-3">
      <p className="text-muted-foreground">Sending a counter uses your one negotiation with {label}. These odds apply to your custom request. The standard push keeps the odds shown above.</p>
      <div className="grid grid-cols-2 gap-2">
        <label>Annual raise<select value={raise} onChange={e => setRaise(Number(e.target.value))} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-2">
          {[0,5,10,15,20].map(n => <option key={n} value={n}>{n ? '+' + n + '%' : 'Same pay'}</option>)}
        </select></label>
        <label>Contract length<select disabled={!max} value={extra} onChange={e => setExtra(Number(e.target.value))} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-2">
          {[0,1,2].filter(n => n <= max).map(n => <option key={n} value={n}>{offer.years + n} {(offer.years + n) === 1 ? 'year' : 'years'}</option>)}
        </select></label>
      </div>
      <div aria-live="polite">
        {quote && odds ? <>
          <p className="font-bold tabular-nums">${quote.salary}M per year · ${quote.total}M total</p>
          <div className="my-2 flex h-2 overflow-hidden rounded-full bg-red-500" aria-hidden>
            <span className="bg-emerald-500" style={{ width: pct(odds.raised) }} /><span className="bg-amber-400" style={{ width: pct(odds.held) }} />
          </div>
          <p>Accepted {pct(odds.raised)} · Held {pct(odds.held)} · Withdrawn {pct(odds.withdrawn)}</p>
        </> : <p>Choose a larger raise or longer contract. Annual pay rounds to $0.1M.</p>}
      </div>
      <button type="button" disabled={!quote} className="min-h-11 w-full rounded-lg border border-primary font-bold text-primary disabled:opacity-40"
        onClick={e => send(bid, e.currentTarget)}>Send counter to {label}</button>
    </div>
  </details>;
}
