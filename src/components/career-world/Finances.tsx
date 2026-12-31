import { activeBooking, bookingLength, offerBooking, services, type Service } from '@/lib/careerWorld/bookings';
import { useState } from 'react';
import { ArrowLeft, Handshake, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { bargaining, eventDeal, packageNames, packages, progress, propose, statement, terms, type Agreement, type Package } from '@/lib/careerWorld/agreements';
import { cn } from '@/lib/utils';
import { label, Metric, money, panel, signed, subtle, title, type Info, type Screen } from './shared';

const levels = ['Standard', 'Enhanced', 'Maximum'];
function objective(a: Agreement, threshold: number) {
  if (a.option === 'finish') return 'Finish #' + a.target + ' or higher in the final standings';
  if (a.option === 'form') return 'Score at least ' + threshold + '/100 in ' + a.target + ' events';
  return 'Higher guaranteed pay with a smaller bonus';
}

export function CurrentDeal({ w, f }: Info) {
  const a = w.agreement;
  const deal = eventDeal(w.job, w.contract, a);
  const current = a && progress(a, w.events, deal.target);
  const remaining = f.calendar.length - w.events.length;
  const result = w.events.at(-1)?.settlement;
  return <div className="space-y-1 text-sm">
    <strong className="font-display text-base">{deal.name}{a && ' · ' + packageNames[a.option]}</strong>
    <p>{money(deal.base)} per event + {money(deal.bonus)} at {deal.target}/100.</p>
    {a && a.option !== 'guarantee' && <>
      <p>{objective(a, deal.target)} for {money(terms(a).award * f.calendar.length)}.</p>
      <p className="font-semibold text-primary">{result ? (result.met ? 'Target met' : 'Target missed') :
        a.option === 'finish' ? current ? 'Currently #' + current : 'Awaiting first result' :
          current + ' / ' + a.target + (current >= a.target ? ' secured' : current + remaining < a.target ? ' · Out of reach' : ' qualifying events')}</p>
    </>}
  </div>;
}

function Negotiate({ f, w, send }: Screen) {
  const [option, setOption] = useState<Package>('form');
  const [ask, setAsk] = useState(1);
  const [review, setReview] = useState(false);
  const a = propose(f, w, option, ask);
  if (!a) return null;
  const { leverage, rank, sponsor, reputation } = bargaining(w);
  const t = terms(a);
  const n = f.calendar.length;
  const deal = eventDeal(w.job, w.contract, a);
  const original = eventDeal(w.job, w.contract);
  const last = w.history.at(-1);
  const board = w.job === 'manager';
  const projected = (d: typeof deal) => d.base * n + (last?.events.filter(e => e.performance >= d.target).length ?? 0) * d.bonus;
  return <section className={panel + ' space-y-4'}>
    <div>
      <p className={label}>Before the first event</p>
      <h3 className={title}>{board ? 'Negotiate with the board' : 'Negotiate with your sponsor'}</h3>
      <p className={subtle}>Choose one amendment or keep your current terms by playing the first event. The agreement expires after this season.</p>
    </div>
    <details className="rounded-xl bg-secondary/60 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Bargaining power · {leverage}/100</summary>
      <p className="mt-2">{w.trust} trust counts for 50%, {sponsor.name}’s reliability score of {sponsor.score} counts for 30% and your last finish adds {reputation} points out of 20.</p>
      <p className="mt-2">Enhanced terms require 45. Maximum terms require 75. A higher ask draws a counteroffer at the best available level.</p>
      <p className="mt-2">{rank ? w.field[0].team + ' finished #' + rank + ' last season. The target is one place above the midpoint between that finish and the top-half cutoff.' : 'Your first standings target is a top-half finish.'}
        {(f.id === 'f1' || f.id === 'nascar') && ' Only the lead car counts.'}</p>
    </details>
    <div className="grid gap-2 sm:grid-cols-3">
      {packages.map(key => <Button className="disabled:opacity-90" disabled={review} variant={option === key ? 'default' : 'outline'} aria-pressed={option === key} key={key}
        onClick={() => setOption(key)}>{packageNames[key]}</Button>)}
    </div>
    <label className="block text-sm font-semibold">Requested terms
      <select disabled={review} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 text-base" value={ask} onChange={e => setAsk(Number(e.target.value))}>
        {levels.map((name, i) => <option key={name} value={i}>{name}</option>)}
      </select>
    </label>
    <div aria-live="polite" className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
      <p className={label}>{t.counter ? 'Counteroffer' : 'Offer accepted in principle'} · {levels[t.level]}</p>
      <p className="font-semibold">{objective(a, deal.target)}</p>
      <dl className="grid gap-2 text-sm">
        {[['Per event', money(original.base), money(deal.base)], ['Bonus', money(original.bonus), money(deal.bonus)],
          ['Bonus threshold', original.target + '/100', deal.target + '/100'], ['Season floor', money(original.base * n), money(deal.base * n)],
          ...(last ? [['With last season’s scores', money(projected(original)), money(projected(deal))]] : [])].map(([key, from, to]) =>
            <div key={key} className="flex flex-wrap justify-between gap-x-2 border-b pb-1 max-[375px]:text-xs"><dt>{key}</dt>
              <dd className="tabular-nums">{from} → <strong>{to}</strong></dd></div>)}
      </dl>
      <p className={subtle}>These totals exclude other incentives and expenses. {t.award ? 'Asking for more raises the bonus threshold.' : 'Higher guarantees reduce the performance bonus.'}</p>
      {t.award > 0 && <p className="text-sm">At the end of the season, meeting the target pays <strong>{money(t.award * n)} extra</strong> and adds {t.trust} trust. Missing it costs {t.trust} trust. Trust stays between 0 and 100.</p>}
    </div>
    {review ? <div className="space-y-3">
      <p className="text-sm font-semibold">Lock these terms for all {n} events in season {w.season}?</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => send({ type: 'negotiate', option, ask, season: w.season })}>Confirm terms</Button>
        <Button variant="outline" onClick={() => setReview(false)}>Revise</Button>
      </div>
    </div> : <Button onClick={() => setReview(true)}><Handshake />Review terms</Button>}
  </section>;
}

function Bookings({ f, w, send }: Screen) {
  const [selected, choose] = useState<Service | null>(null);
  const active = activeBooking(w);
  const round = w.events.length;
  if (w.retired || round === f.calendar.length || w.live) return null;
  const count = active?.left ?? bookingLength(f.calendar.length, round);
  const calendar = f.calendar.slice(round, round + count);
  const review = selected && offerBooking(f, w, selected);
  return <section className={panel + ' space-y-3'} aria-label="Bookings">
    <div>
      <p className={label}>{w.job === 'manager' ? 'Team operations' : 'Life outside competition'}</p>
      <h3 className={title}>{active ? active.name : 'Plan your routine'}</h3>
    </div>
    {active ? <div role="status" className="space-y-1 text-sm">
      <p className="font-semibold text-primary">Prepaid · {count} {count === 1 ? 'event' : 'events'} left</p>
      <p>{active.benefit}</p>
    </div> : <>
      <p className={subtle}>Pay once for the next {count} {count === 1 ? 'event' : 'events'}. Choose one routine or keep your money. Every scheduled event counts, including byes and simulated events. Bookings expire automatically.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {services.map(service => {
          const item = offerBooking(f, w, service)!;
          return <button key={service} type="button" aria-pressed={selected === service} disabled={item.cost > w.resources}
            onClick={() => choose(service)}
            className={cn('flex flex-col gap-2 rounded-xl border p-3 text-left text-sm hover:border-primary disabled:opacity-70', selected === service && 'border-primary bg-primary/5 ring-1 ring-primary')}>
            <strong>{item.name}</strong>
            <span className={subtle}>{item.description}</span>
            <span>{item.benefit}</span>
            <span className="mt-auto font-semibold">{money(item.cost)} total · {money(item.rate)} each</span>
            {item.cost > w.resources && <span>Need {money(item.cost - w.resources)} more</span>}
          </button>;
        })}
      </div>
    </>}
    <ol className="flex flex-wrap gap-2 text-xs font-semibold">
      {calendar.map((name, i) => <li key={i} className="rounded-lg bg-secondary px-3 py-2">{round + i + 1} · {name}</li>)}
    </ol>
    {review && selected && <div className="space-y-3 border-t pt-3 text-sm" aria-live="polite">
      <p>Pay <strong>{money(review.cost)}</strong> for {review.name} now? This leaves <strong>{money(w.resources - review.cost)}</strong> before event expenses. You can change routines after {calendar.at(-1)}.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => send({ type: 'book', service: selected, season: w.season, round })}>Confirm booking</Button>
        <Button variant="outline" onClick={() => choose(null)}>Cancel</Button>
      </div>
    </div>}
  </section>;
}

function Accounts({ f, w }: Info) {
  const [season, setSeason] = useState(w.season);
  const { items, events, net, pay, extras, other, closing, opening } = statement(w, season);
  const full = w.accountsFrom && season >= w.accountsFrom;
  const rows = [
    ...items.map(t => ({ round: t.round, name: t.kind, detail: t.detail, amount: t.amount })),
    ...events.flatMap((e, round) => [
      { round, name: f.calendar[round], detail: 'Event pay', amount: e.income - (e.settlement?.paid ?? 0) },
      { round, name: 'Season incentive', detail: f.calendar[round], amount: e.settlement?.paid ?? 0 },
      { round, name: 'Preparation and life', detail: e.prep + ' · ' + e.choice, amount: e.cash - e.income },
    ]),
  ].filter(r => r.amount).sort((x, y) => x.round - y.round);
  let balance = opening;
  const transactions = rows.map(row => {
    balance += row.amount;
    return { ...row, balance };
  }).reverse();
  return <section className={panel + ' space-y-4'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className={title}>Statement</h3>
      <select aria-label="Statement season" className="min-h-11 rounded-lg border bg-background px-3" value={season} onChange={e => setSeason(Number(e.target.value))}>
        {Array.from({ length: w.season }, (_, i) => <option key={i} value={w.season - i}>Season {w.season - i}</option>)}
      </select>
    </div>
    {!full && <p className={subtle}>This older save has a partial statement. Only recorded payments and expenses are shown.</p>}
    <dl className="space-y-2 text-sm">
      {[...(full ? [['Opening balance', opening] as const] : []), ['Event pay and awards', pay] as const, ['Preparation and life', extras] as const,
        ['Other transactions', other] as const, ['Net change', net] as const, ...(full ? [['Balance', closing] as const] : [])].map(([key, amount]) =>
        <div key={key} className="flex justify-between gap-2"><dt>{key}</dt><dd className="font-semibold tabular-nums">{money(amount)}</dd></div>)}
    </dl>
    <ol className="divide-y border-t text-sm">{transactions.map((row, i) =>
      <li key={i} className="flex flex-wrap justify-between gap-2 py-3">
        <div className="min-w-0 flex-1"><strong>{row.name}</strong><p className={subtle}>{row.detail}</p></div>
        <div className="text-right tabular-nums"><strong className={cn(row.amount > 0 && 'text-primary')}>{row.amount > 0 && '+'}{money(row.amount)}</strong>
          {!!full && <p className="text-xs text-muted-foreground">{money(row.balance)} left</p>}</div>
      </li>)}</ol>
    {!transactions.length && <p className={subtle}>Your first payment or purchase will appear here.</p>}
  </section>;
}

export function Finances({ back, ...props }: Screen & { back: () => void }) {
  const { w, f } = props;
  const left = f.calendar.length - w.events.length;
  const deal = eventDeal(w.job, w.contract, w.agreement);
  return <div className="space-y-4">
    <Button variant="ghost" onClick={back}><ArrowLeft />Back to {left ? 'event' : 'review'}</Button>
    <section className={panel + ' space-y-4'}>
      <h2 className={title + ' flex items-center gap-2'}><Wallet />{w.job === 'manager' ? 'Operating budget' : 'Career finances'}</h2>
      <dl className="grid gap-2 sm:grid-cols-3">
        <Metric name="Available now" value={money(w.resources)} />
        <Metric name="Remaining base pay" value={money(deal.base * left)} />
        <Metric name="Before bonuses and expenses" value={money(w.resources + deal.base * left)} />
      </dl>
      <CurrentDeal w={w} f={f} />
    </section>
    <Bookings {...props} />
    <div className={cn("grid items-start gap-4", !w.agreement && !w.events.length && "lg:grid-cols-2")}>
      <Negotiate {...props} />
      <Accounts w={w} f={f} />
    </div>
  </div>;
}
