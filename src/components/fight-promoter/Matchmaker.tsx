import { useState } from 'react';
import { Search } from 'lucide-react';
import { appealOf, expectedAttendance, legalMatch, purseFor, VENUES, weightOf, type Booking, type PromoterState } from '@/lib/fightPromoter';
import { ratingOf, weightById } from '@/lib/fightCareer';

type Mode = 'close' | 'appeal' | 'cost' | 'fresh';
const rounded = (n: number) => Math.round(n * 1000) / 1000;
const cash = (n: number) => n.toFixed(3) + 'm';

function findBouts(st: PromoterState, card: Booking[], mode: Mode) {
  const booked = new Set(card.flatMap(b => [b.aId, b.bId]));
  const fighters = st.pool.filter(p => !booked.has(p.id));
  const bouts = fighters.flatMap((a, i) => fighters.slice(i + 1).filter(b => legalMatch(a, b)).map(b => ({
    a, b, gap: Math.abs(ratingOf(a) - ratingOf(b)), appeal: appealOf(a, b, false),
    cost: purseFor(a, b, false), wear: Math.max(a.damage, b.damage),
  })));
  return bouts.sort((a, b) => (mode === 'cost' ? a.cost - b.cost : mode === 'close' ? a.gap - b.gap :
    mode === 'fresh' ? a.wear - b.wear : 0) || b.appeal - a.appeal || a.gap - b.gap);
}

function pricePlans(st: PromoterState, card: Booking[]) {
  if (!card.length) return [];
  const guarantees = rounded(card.reduce((sum, b) => {
    const a = st.pool.find(f => f.id === b.aId), c = st.pool.find(f => f.id === b.bId);
    return sum + (a && c ? purseFor(a, c, b.title) : 0);
  }, 0));
  return VENUES.filter(v => v.needs <= st.reputation && v.rent <= st.money).map(venue => {
    const prices = Array.from({ length: 55 }, (_, i) => {
      const price = 60 + 10 * i;
      const seats = expectedAttendance(st, { venueId: venue.id, ticketPrice: price / 1e6, bookings: card });
      const gate = rounded(seats * (price / 1e6));
      const net = rounded(gate - Math.max(guarantees, rounded(gate * 0.58)) - venue.rent);
      return { venue, seats, price, net };
    });
    return prices.sort((a, b) => b.net - a.net || b.seats - a.seats)[0];
  }).sort((a, b) => b.net - a.net || b.seats - a.seats);
}

export default function Matchmaker({ st, card, book, price }: {
  st: PromoterState; card: Booking[]; book: (b: Booking) => void; price: (venue: string, amount: number) => void;
}) {
  const [mode, setMode] = useState<Mode>('close');
  const [open, setOpen] = useState(false);
  const [division, setDivision] = useState('');
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const bouts = open ? findBouts(st, card, mode) : [];
  const matching = bouts.filter(b => !division || weightOf(b.a) === division);
  const start = Math.min(page * 3, Math.max(0, Math.floor((matching.length - 1) / 3) * 3));
  const rooms = open ? pricePlans(st, card) : [];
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
      <p>{matching.length} available pairings · Eight rounds</p>
      {matching.slice(start, start + 3).map(({ a, b, gap, cost, appeal, wear }) =>
        <button type="button" key={a.id + ':' + b.id} className="block w-full space-y-1 rounded-xl border bg-background p-3 text-left hover:border-primary"
          onClick={() => {
            book({ aId: a.id, bId: b.id, rounds: 8, title: false });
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
        <p className="leading-relaxed text-muted-foreground">Projected profit after rent and purses at each room’s best price. Select a row to set the venue and ticket price. Your card stays editable.</p>
        {rooms.map(r => <button type="button" key={r.venue.id} className="block w-full rounded-lg border p-3 text-left hover:border-primary"
          onClick={() => { price(r.venue.id, r.price); setNotice(r.venue.name + ' selected at ' + r.price + ' per ticket.'); }}>
          <span className="flex flex-wrap justify-between gap-1 font-bold">{r.venue.name}
            <span className={r.net < 0 ? 'text-destructive' : 'text-primary'}>{r.net < 0 ? 'Loss ' : 'Profit '}{cash(Math.abs(r.net))}</span>
          </span>
          <span>{r.seats.toLocaleString('en-US')} seats at {r.price} each</span>
        </button>)}
      </>}
    </div>}
  </section>;
}
