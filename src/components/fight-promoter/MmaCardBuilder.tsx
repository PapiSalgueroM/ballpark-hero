import { useState } from 'react';
import { MMA_PRICES, MMA_VENUES, legalMmaBout, projectMmaEvent, ratingOfMma, validateMmaPlan,
  type MmaPlan, type MmaPromotion } from '@/lib/mmaPromotion';

type Priority = 'balance' | 'profit' | 'title';
const cash = (n: number) => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US');

function proposals(state: MmaPromotion, current: MmaPlan, priority: Priority) {
  const used = new Set(current.bookings.flatMap(b => [b.aId, b.bId]));
  const pool = state.fighters.filter(f => !used.has(f.id) && f.contract > 0 && f.recoveryUntil <= state.month);
  const options = pool.flatMap((a, index) => pool.slice(index + 1).flatMap(b => [false, true].flatMap(title => {
    const bout = { aId: a.id, bId: b.id, title };
    if (legalMmaBout(state, bout) || (priority === 'title' && !title)) return [];
    const bookings = [...current.bookings, bout];
    const prices = MMA_VENUES.flatMap(v => MMA_PRICES.flatMap(ticketPrice => {
      const plan = { venueId: v.id, ticketPrice, bookings };
      if (validateMmaPlan(state, plan)) return [];
      const projection = projectMmaEvent(state, plan)!;
      return [{ plan, projection }];
    }));
    const best = prices.sort((x, y) => y.projection.profit - x.projection.profit || y.projection.attendance - x.projection.attendance)[0];
    return best ? [{ a, b, title, gap: Math.abs(ratingOfMma(a) - ratingOfMma(b)), ...best }] : [];
  })));
  return options.sort((x, y) => (priority === 'balance' ? x.gap - y.gap : 0)
    || y.projection.profit - x.projection.profit || x.gap - y.gap).slice(0, 3);
}

export default function MmaCardBuilder({ state, plan, apply }: { state: MmaPromotion; plan: MmaPlan; apply: (p: MmaPlan) => void }) {
  const [priority, setPriority] = useState<Priority>('balance');
  const [open, setOpen] = useState(false);
  const results = open ? proposals(state, plan, priority) : [];
  return <section className="rounded-xl border bg-card px-3 text-xs">
    <button type="button" className="flex min-h-12 w-full items-center justify-between text-left text-sm font-bold"
      aria-expanded={open} onClick={() => setOpen(!open)}>Matchmaker<span>{open ? '−' : '+'}</span></button>
    {open && <div className="space-y-2 pb-3">
      <div className="grid grid-cols-3 gap-1.5">
        {(['balance', 'profit', 'title'] as const).map(id => <button key={id} type="button"
          className={'min-h-11 rounded-lg border font-semibold ' + (priority === id ? 'border-primary bg-primary/10 text-primary' : '')}
          aria-pressed={priority === id} onClick={() => setPriority(id)}>
          {{ balance: 'Closest ratings', profit: 'Best profit', title: 'Title fights' }[id]}
        </button>)}
      </div>
      <p className="leading-relaxed text-muted-foreground">Keep your current bouts and add one matchup. Each suggestion includes the most profitable eligible room and ticket price for the whole card. You can edit both before running the show.</p>
      {!results.length && <p>No affordable matchup here. Check titles, contracts and recovery.</p>}
      {results.map(({ a, b, gap, title, plan: choice, projection: p }) => <button type="button" key={a.id + ':' + b.id + ':' + title}
        className="block w-full space-y-1.5 rounded-xl border bg-background p-3 text-left hover:border-primary" onClick={() => apply(choice)}>
        <b className="block">{a.name} vs {b.name}</b>
        <span className="block capitalize">{a.division} · {title ? 'Title fight' : '3 rounds'} · Gap {gap} OVR</span>
        <span className="block text-muted-foreground">{a.style} vs {b.style} · {p.venue.name} · {p.attendance} seats at {cash(choice.ticketPrice)}</span>
        <span className="block">Guarantees {cash(p.guarantees)} · Net {cash(p.profit)}</span>
        <strong className="block text-primary">Add bout and set tickets</strong>
      </button>)}
    </div>}
  </section>;
}
