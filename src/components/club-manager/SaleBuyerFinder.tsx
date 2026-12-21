import { useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { approachSaleBuyer, findSaleBuyers, moneyIn, sellValue, type CareerState } from '@/lib/clubManager';
import { askingPrices, readSaleApproach, type AskingPrice, type SaleApproach } from '@/lib/clubManagerBuyerFinder';

export type SaleCommit = (make: (current: CareerState) => CareerState | null) => boolean;
const priceLabels = { quick: 'Quick sale', value: 'Market value', premium: 'Premium' };
const answers: Record<SaleApproach['result'], string> = {
  pending: 'Reply due after the next transfer week. Taking the player off the list cancels this approach.',
  bid: 'The buyer made an offer. An open bid still needs your decision.',
  declined: 'The buyer declined. Try a lower price or another club.',
  unavailable: 'The deal no longer meets the squad, registration, clause or budget rules.',
  other: 'An incoming bid arrived first. Check your offers before approaching another club.',
  cancelled: 'Approach cancelled. You can contact another buyer next transfer week.',
};

export type OpenBuyerFinder = (playerId: string) => void;

export function SaleBuyerFinder({ career, commit, openRef }: {
  career: CareerState; commit: SaleCommit; openRef?: Ref<OpenBuyerFinder>;
}) {
  const listed = career.squad.filter(p => p.transferStatus === 'listed' && !p.onLoan);
  const contact = readSaleApproach(career);
  const [selected, setSelected] = useState('');
  const [price, setPrice] = useState<AskingPrice>('value');
  const [page, setPage] = useState(0);
  const [error, setError] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const player = listed.find(p => p.id === selected);
  const locked = !!contact && contact.left === career.windowWeeksLeft;
  const report = useMemo(() => player && !locked ? findSaleBuyers(career, player.id, price) : null, [career, player, locked, price]);
  function select(id: string) {
    setSelected(id);
    setPage(0);
    setError(false);
  }
  useImperativeHandle(openRef, () => id => {
    select(id);
    setPrice('value');
    requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView?.({ block: 'start' });
    });
  }, []);
  if (!listed.length && !contact) return null;
  const money = moneyIn(career);
  const last = Math.max(0, Math.ceil((report?.buyers.length ?? 0) / 3) - 1);
  const index = Math.min(last, page);
  const offerSettled = contact && (contact.result === 'bid' || contact.result === 'other')
    && !career.incomingBids?.some(b => b.playerId === contact.playerId);
  const ask = (club: string) => {
    if (!player || !report || locked) return;
    const saved = commit(now => now === career ? approachSaleBuyer(now, player.id, club, price, report.fee) : null);
    setError(!saved);
    if (saved) {
      select('');
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView?.({ block: 'nearest' });
    }
  };
  return <section ref={panel} tabIndex={-1} aria-label="Buyer finder"
    className="scroll-mt-20 space-y-3 rounded-xl border border-border bg-card p-3 text-xs [overflow-wrap:anywhere] focus-visible:outline-ring">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-bold"><Search className="h-4 w-4 text-primary" aria-hidden />Buyer finder</h3>
      <span className="text-muted-foreground">{listed.length} listed</span>
    </div>
    {contact && <div role="status" className="space-y-1 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <p className="font-bold">{contact.playerName} → {contact.buyer} · {money(contact.fee)}</p>
      <p className="leading-relaxed">{offerSettled ? 'The offer is no longer open.' : answers[contact.result]}</p>
    </div>}
    {!locked && listed.length > 0 && (career.transferWindow === null || (career.windowWeeksLeft ?? 0) < 2 ?
      <p className="leading-relaxed text-muted-foreground">No weekly bid rounds left. Keep players listed for the next transfer window.</p>
      : !player ? <button type="button" ref={trigger} className="flex min-h-11 w-full items-center justify-between rounded-lg bg-primary/10 px-3 text-left font-bold text-primary"
        onClick={() => select((listed.find(p => !career.incomingBids?.some(b => b.playerId === p.id)) ?? listed[0]).id)}>
        Find buyers <ArrowRight aria-hidden className="h-4 w-4" />
      </button> : <>
        <label className="block space-y-1 font-semibold">Listed player
          <select value={player.id} onChange={event => select(event.currentTarget.value)}
            className="block min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2">
            {listed.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · {p.rating} · {money(sellValue(p))}</option>)}
          </select>
        </label>
        <div role="group" aria-label="Asking price" className="grid grid-cols-3 gap-1">
          {(Object.keys(askingPrices) as AskingPrice[]).map(value => <button key={value} type="button" aria-pressed={price === value}
            onClick={() => { setPrice(value); setPage(0); setError(false); }}
            className="min-h-12 rounded-lg border border-border px-1 py-1.5 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10">
            {priceLabels[value]}<span className="block text-[11px] text-muted-foreground">{askingPrices[value]}%</span>
          </button>)}
        </div>
        {report && <div className="space-y-3">
          <div aria-live="polite" className="rounded-lg bg-muted/40 p-2 leading-relaxed">
            <div className="flex flex-wrap justify-between gap-1 font-bold tabular-nums">
              <span>Ask {money(report.fee)}</span><span>Keep {money(report.netFee)}</span>
            </div>
            {report.cut > 0 && <p>{money(report.cut)} to {player.sellOnOwed?.club} under the sell-on clause</p>}
            <p className="text-muted-foreground">{report.refusal ?? `${report.buyers.length} possible buyers · ${report.overBudget} over budget · ${report.noSlot} without a foreign slot`}</p>
          </div>
          {!report.refusal && (report.buyers.length === 0
            ? <p>{price === 'quick' ? 'Leave him listed for fresh interest or consider a loan.' : 'Lower the asking price to check for more buyers.'}</p>
            : <>
              <p className="leading-relaxed text-muted-foreground">One approach per transfer week. Estimated chances depend on age, price and the club’s depth at {player.position}. Budgets and availability can change. An earlier bid takes priority.</p>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {report.buyers.slice(index * 3, index * 3 + 3).map(buyer => <li key={buyer.club} className="space-y-1.5 p-2.5">
                  <div className="flex flex-wrap justify-between gap-1 font-bold">
                    <span>{buyer.club}</span><span className="tabular-nums">{buyer.chance}%</span>
                  </div>
                  <div aria-hidden className="h-1 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary" style={{ width: buyer.chance + '%' }} />
                  </div>
                  <p className="text-muted-foreground">{buyer.role}{buyer.benchmark !== null && ` · ${buyer.depth} at ${player.position} · Benchmark ${buyer.benchmark} OVR`}</p>
                  <button type="button" aria-label={`Approach ${buyer.club} for ${player.name} at ${money(report.fee)}`}
                    className="min-h-11 w-full rounded-lg border border-primary/40 bg-primary/10 font-bold text-primary" onClick={() => ask(buyer.club)}>
                    Approach for {money(report.fee)}
                  </button>
                </li>)}
              </ul>
              {last > 0 && <div className="flex items-center justify-between gap-1">
                <button type="button" className="min-h-11 px-2 font-bold disabled:opacity-50" disabled={!index} onClick={() => setPage(index - 1)}>Previous</button>
                <span aria-live="polite">{index + 1} / {last + 1}</span>
                <button type="button" className="min-h-11 px-2 font-bold disabled:opacity-50" disabled={index === last} onClick={() => setPage(index + 1)}>Next</button>
              </div>}
            </>)}
          {error && <p role="alert">The approach could not be saved. Check the current player and offer before trying again.</p>}
        </div>}
        <button type="button" className="min-h-11 w-full rounded-lg border border-border" onClick={() => {
          select('');
          requestAnimationFrame(() => trigger.current?.focus());
        }}>Close buyer finder</button>
      </>)}
  </section>;
}
