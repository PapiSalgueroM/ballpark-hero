import { useState } from 'react';
import { Search } from 'lucide-react';
import { appealOf, expectedAttendance, legalMatch, purseFor, VENUES, weightOf, type Booking, type PromoterState } from '@/lib/fightPromoter';
import { ratingOf, weightById } from '@/lib/fightCareer';
import { titleRestriction } from '@/components/fight-promoter/boxingTerms';

type Mode = 'close' | 'appeal' | 'cost' | 'fresh';
const rounded = (n: number) => Math.round(n * 1000) / 1000;
const cash = (n: number) => n.toFixed(3) + 'm';

function findBouts(st: PromoterState, card: Booking[], mode: Mode, title: boolean) {
  const booked = new Set(card.flatMap(b => [b.aId, b.bId]));
  const fighters = st.pool.filter(p => !booked.has(p.id));
  const bouts = fighters.flatMap((a, i) => fighters.slice(i + 1).filter(b => title ? !titleRestriction(a, b) : legalMatch(a, b)).map(b => ({
    a, b, gap: Math.abs(ratingOf(a) - ratingOf(b)), appeal: appealOf(a, b, title),
    cost: purseFor(a, b, title), wear: Math.max(a.damage, b.damage),
  })));
  return bouts.sort((a, b) => (mode === 'cost' ? a.cost - b.cost : mode === 'close' ? a.gap - b.gap :
    mode === 'fresh' ? a.wear - b.wear : 0) || b.appeal - a.appeal || a.gap - b.gap);
}

function pricePlans(st: PromoterState, card: Booking[], turnout: number) {
  if (!card.length) return [];
  const guarantees = rounded(card.reduce((sum, b) => {
    const a = st.pool.find(f => f.id === b.aId), c = st.pool.find(f => f.id === b.bId);
    return sum + (a && c ? purseFor(a, c, b.title) : 0);
  }, 0));
  return VENUES.filter(v => v.needs <= st.reputation && v.rent <= st.money).map(venue => {
    const prices = Array.from({ length: 55 }, (_, i) => {
      const price = 60 + 10 * i;
      const normal = expectedAttendance(st, { venueId: venue.id, ticketPrice: price / 1e6, bookings: card });
      const seats = Math.min(venue.capacity, Math.round(normal * turnout / 100));
      const budget = (sold: number) => {
        const gate = rounded(sold * (price / 1e6));
        const purses = Math.max(guarantees, rounded(gate * 0.58));
        return { gate, purses, net: rounded(gate - purses - venue.rent) };
      };
      return { venue, seats, price, normal, budget, ...budget(seats) };
    });
    const best = prices.sort((a, b) => b.net - a.net || b.seats - a.seats)[0];
    // The purse share never rises faster than ticket revenue. Use the
    // game's rounded gate and purse rules to find the first solvent crowd.
    let low = 0, high = venue.capacity + 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (best.budget(mid).net >= 0) high = mid;
      else low = mid + 1;
    }
    return { ...best, breakEven: low, normalProfit: best.budget(best.normal).net };
  }).sort((a, b) => b.net - a.net || b.seats - a.seats);
}

export default function Matchmaker({ st, card, book, price }: {
  st: PromoterState; card: Booking[]; book: (b: Booking) => void; price: (venue: string, amount: number) => void;
}) {
  const [mode, setMode] = useState<Mode>('close');
  const [open, setOpen] = useState(false);
  const [division, setDivision] = useState('');
  const [titleOnly, setTitleOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [turnout, setTurnout] = useState(100);
  const [notice, setNotice] = useState('');
  const titleTaken = card.some(b => b.title);
  const title = titleOnly && !titleTaken;
  const bouts = open ? findBouts(st, card, mode, title) : [];
  const matching = bouts.filter(b => !division || weightOf(b.a) === division);
  const start = Math.min(page * 3, Math.max(0, Math.floor((matching.length - 1) / 3) * 3));
  const rooms = open ? pricePlans(st, card, turnout) : [];
  return <section className="rounded-xl border bg-card px-4 text-xs">
    <button type="button" className="flex min-h-12 w-full items-center gap-2 text-sm font-bold" onClick={() => setOpen(!open)} aria-expanded={open}>
      <Search size={16} className="text-primary" />Matchmaker & ticket desk<span className="ml-auto">{open ? '−' : '+'}</span>
    </button>
    {open && <div className="space-y-3 pb-4">
      <div className="grid grid-cols-2 gap-2">
        <label>Find bouts by
          <select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-1" value={mode} onChange={e => { setMode(e.target.value as Mode); setPage(0); }}>
            <option value="close">Closest ratings</option><option value="appeal">Biggest draw</option>
            <option value="cost">Lowest purse</option><option value="fresh">Least damage</option>
          </select>
        </label>
        <label>Weight class
          <select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-1" value={division} onChange={e => { setDivision(e.target.value); setPage(0); }}>
            <option value="">All divisions</option>
            {[...new Set(st.pool.map(weightOf))].map(id => <option value={id} key={id}>{weightById(id).label}</option>)}
          </select>
        </label>
      </div>
      {titleTaken ? <p>One title fight booked. Change its format on tonight's card to free the slot.</p>
        : <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={title} onChange={e => { setTitleOnly(e.target.checked); setPage(0); }} />
          Find a 12-round title fight
        </label>}
      {title && <p className="text-muted-foreground">One title for this show. Each fighter needs three wins and a winning record. The ratings gap must be 12 or less.</p>}
      <p>{matching.length} available pairings · {title ? '12 rounds' : '8 rounds'} · Edit rounds on the card</p>
      {matching.slice(start, start + 3).map(({ a, b, gap, cost, appeal, wear }) =>
        <button type="button" key={a.id + ':' + b.id} className="block w-full space-y-1 rounded-xl border bg-background p-3 text-left hover:border-primary"
          onClick={() => {
            book({ aId: a.id, bId: b.id, rounds: title ? 12 : 8, title });
            setTitleOnly(false);
            setNotice('Booked ' + a.name + ' vs ' + b.name + '.'); setPage(0);
          }}>
          <span className="block font-bold">{a.name} ({ratingOf(a)}) vs {b.name} ({ratingOf(b)})</span>
          <span className="block text-muted-foreground">{weightById(weightOf(a)).label} · Gap {gap} · Highest damage {wear.toFixed(1)}</span>
          <span className="flex flex-wrap justify-between gap-1"><span>Appeal {appeal.toFixed(0)} · {cash(cost)}</span><b className="text-primary">Book bout +</b></span>
        </button>)}
      {matching.length > 3 && <div className="flex items-center justify-between">
        <button className="min-h-11 px-2 text-primary disabled:opacity-40" disabled={!start} onClick={() => setPage(start / 3 - 1)}>Previous</button>
        {start + 1}–{Math.min(start + 3, matching.length)} of {matching.length}
        <button className="min-h-11 px-2 text-primary disabled:opacity-40" disabled={start + 3 >= matching.length} onClick={() => setPage(start / 3 + 1)}>Next</button>
      </div>}
      {notice && <p role="status" className="font-semibold text-primary">{notice}</p>}
      <h3 className="border-t pt-3 font-bold">Best ticket price by venue</h3>
      {!card.length ? <p>Book a bout to see projections.</p> : !rooms.length ? <p>No available venue fits your budget.</p> : <>
        <label className="block rounded-lg border bg-background p-3 font-semibold">Attendance scenario · {turnout}% of forecast
          <input className="block min-h-11 w-full accent-primary" type="range" min={50} max={120} step={5} value={turnout}
            onChange={e => setTurnout(Number(e.target.value))} />
          <span className="block font-normal text-muted-foreground">This recalculates the best ticket price for every venue. Booking sets the room and price only. The actual show uses normal demand.</span>
        </label>
        {turnout !== 100 && <button type="button" className="min-h-11 font-bold text-primary" onClick={() => setTurnout(100)}>Restore normal demand</button>}
        <p className="leading-relaxed text-muted-foreground">Projected profit after rent and purses at each room’s best price. Select a row to set the venue and ticket price. Your card stays editable.</p>
        {rooms.map(r => <button type="button" key={r.venue.id} className="block w-full rounded-lg border p-3 text-left hover:border-primary"
          onClick={() => { price(r.venue.id, r.price); setNotice(r.venue.name + ' selected at ' + r.price + ' per ticket.'); }}>
          <span className="flex flex-wrap justify-between gap-1 font-bold">{r.venue.name}
            <span className={r.net < 0 ? 'text-destructive' : 'text-primary'}>{r.net < 0 ? 'Loss ' : 'Profit '}{cash(Math.abs(r.net))}</span>
          </span>
          <span className="mt-1 block">{r.seats.toLocaleString('en-US')} seats at {r.price} each · Gate {cash(r.gate)}</span>
          <span className="block text-muted-foreground">Rent {cash(r.venue.rent)} · Purses {cash(r.purses)}</span>
          <span className="mt-1 block font-semibold">{r.breakEven > r.venue.capacity ? 'Even a sellout loses money' :
            'Break even at ' + r.breakEven.toLocaleString('en-US') + ' seats · ' + Math.abs(r.seats - r.breakEven).toLocaleString('en-US') + (r.seats >= r.breakEven ? ' above' : ' short')}</span>
          {turnout !== 100 && <span className="block">Normal demand at this price · {r.normal.toLocaleString('en-US')} seats · Net {cash(r.normalProfit)}</span>}
        </button>)}
      </>}
    </div>}
  </section>;
}
