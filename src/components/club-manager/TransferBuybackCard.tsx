import { useState } from 'react';
import { buybackRange, type BuybackChoice, type BuybackCounter } from '@/lib/clubManagerBuybacks';
import { ChevronDown } from 'lucide-react';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import type { buybackOptionsOf, buybackSaleTerms } from '@/lib/clubManager';

type SaleTerms = NonNullable<ReturnType<typeof buybackSaleTerms>>;
type BuybackOption = ReturnType<typeof buybackOptionsOf>[number];
type Money = (amount: number) => string;

const action = 'min-h-11 rounded-lg border border-border px-3 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const toggle = 'flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden';

export function BuybackSalePreview({ playerId, buyer, offer, terms, money, onQuote, onAccept }: {
  playerId: string; buyer: string; offer: number; terms: SaleTerms; money: Money;
  onQuote: (counter: BuybackCounter) => SaleTerms | null;
  onAccept: (choice: BuybackChoice) => void;
}) {
  const [price, setPrice] = useState(terms.price);
  const [summers, setSummers] = useState<1 | 2>(1);
  const {min, max} = buybackRange(offer);
  const changed = price !== terms.price || summers !== 1;
  const choice: BuybackChoice = changed
    ? {kind: 'buyback', buyer, originalBid: offer, saleSeason: terms.availableSeason - 1, summers, price}
    : 'buyback';
  const quote = choice === 'buyback' ? terms : onQuote(choice);
  const difference = quote ? Math.round((quote.netSaleFee - terms.netSaleFee) * 10) / 10 : 0;
  return (
    <details className="group rounded-lg border border-border bg-background/50" data-cm-buyback-sale={playerId}>
      <summary className={toggle}>
        Compare summer buyback
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border p-2 text-xs [overflow-wrap:anywhere]">
        <p>{buyer} offered {money(offer)} in cash. Take less today to set a price for bringing him back.</p>
        <fieldset className="min-w-0">
          <legend className="mb-1 font-bold">When can you buy him back?</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {([1, 2] as const).map(delay => <button type="button" key={delay} aria-pressed={delay === summers}
              className={action + (delay === summers ? ' border-primary bg-primary/10 text-primary' : ' bg-card')}
              onClick={() => setSummers(delay)}>
              {delay === 1 ? 'Next summer' : 'In two summers'}
              <span className="block text-xs font-normal">Season {terms.availableSeason + delay - 1}</span>
            </button>)}
          </div>
        </fieldset>
        <div>
          <div className="flex items-center justify-between gap-1 font-bold">
            <span>Buyback fee</span>
            <span className="text-primary tabular-nums" data-cm-buyback-price>{money(price)}</span>
          </div>
          <input className="block h-11 w-full min-w-0 cursor-pointer accent-primary" type="range"
            aria-label="Buyback fee" aria-valuetext={money(price)} min={min} max={max} step={0.1}
            value={price} onChange={e => setPrice(e.currentTarget.valueAsNumber)} />
          <div className="flex justify-between text-muted-foreground"><span>{money(min)}</span><span>{money(max)}</span></div>
          <p className="mt-1 text-muted-foreground">A cheaper return or a longer wait cuts what {buyer} will pay today.</p>
        </div>
        {quote ? <div className="rounded-lg bg-card p-2" aria-live="polite" aria-atomic="true">
          <dl className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <dt>{buyer} pay now</dt>
              <dd data-cm-buyback-gross className="font-bold tabular-nums">{money(quote.grossSaleFee)}</dd>
            </div>
            {quote.grossSaleFee > quote.netSaleFee && <div className="flex items-baseline justify-between gap-2 text-muted-foreground">
              <dt>Sell-on payment</dt><dd>{money(quote.grossSaleFee - quote.netSaleFee)}</dd>
            </div>}
            <div className="flex items-baseline justify-between gap-2 font-bold text-primary">
              <dt>Net to your budget today</dt>
              <dd data-cm-buyback-net className="tabular-nums">{money(quote.netSaleFee)}</dd>
            </div>
          </dl>
          <p className="mt-2">{changed && (difference === 0 ? 'Same net fee today. ' :
            money(Math.abs(difference)) + (difference < 0 ? ' less' : ' more') + ' today than the first buyback offer. ')}
            You can bring him back for {money(quote.price)} in the summer of season {quote.availableSeason} if he’s still there and agrees terms.</p>
        </div> : <p role="status">{buyer} won’t take those terms. Try a different fee or summer.</p>}
        {changed && <button type="button" className={action + ' w-full'}
          onClick={() => { setPrice(terms.price); setSummers(1); }}>Reset to first offer</button>}
        <button type="button" disabled={!quote} onClick={() => quote && onAccept(choice)}
          className={action + ' w-full bg-card disabled:opacity-50'}>Accept with buyback</button>
      </div>
    </details>
  );
}

const statusLabel: Record<BuybackOption['status'], string> = {
  waiting: 'Waiting for next summer',
  available: 'Available this summer',
  unavailable: 'Unavailable',
  expired: 'Expired',
  exercised: 'Exercised',
  ended: 'Ended',
};

export function BuybackOptionsCard({ options, money, onTalk }: {
  options: readonly BuybackOption[]; money: Money; onTalk?: (id: string) => void;
}) {
  if (!options.length) return null;
  return (
    <details className="group rounded-xl border border-border bg-card" data-cm-buyback-desk>
      <summary className={toggle + ' px-3'}>
        Buyback options
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-border p-3">
        <p className="text-xs text-muted-foreground">An available option lets your club open talks at the saved fee. The fee and signing bonus are paid if he signs, with wages agreed separately.</p>
        <ul className="space-y-2">
          {options.map(option => (
            <li key={option.id} className="min-w-0 space-y-1 rounded-lg border border-border bg-background/50 p-2 text-xs"
              data-cm-buyback-right={option.id}>
              <p className="break-words font-bold">{option.playerName}{option.generated && <MadeUpTag className="ml-1" />}</p>
              <p className="break-words text-muted-foreground">Sold to {option.buyer} · Summer of season {option.availableSeason}</p>
              <p className="break-words">
                <span data-cm-buyback-status={option.status} className="font-bold">{option.status === 'waiting' && option.version === 2 ? 'Waiting for season ' + option.availableSeason : statusLabel[option.status]}</span>
                {' · '}{money(option.price)} fee
              </p>
              {option.refusal && <p className="break-words text-muted-foreground">{option.refusal}</p>}
              {option.status === 'available' && onTalk && (
                <button type="button" onClick={() => onTalk(option.id)} className={action + ' w-full bg-card'}>Open buyback talks</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
