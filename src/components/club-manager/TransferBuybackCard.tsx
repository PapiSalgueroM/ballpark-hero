import { ChevronDown } from 'lucide-react';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import type { buybackOptionsOf, buybackSaleTerms } from '@/lib/clubManager';

type SaleTerms = NonNullable<ReturnType<typeof buybackSaleTerms>>;
type BuybackOption = ReturnType<typeof buybackOptionsOf>[number];
type Money = (amount: number) => string;

const action = 'min-h-11 rounded-lg border border-border px-3 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const toggle = 'flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden';

export function BuybackSalePreview({ playerId, offer, terms, money, onAccept }: {
  playerId: string; offer: number; terms: SaleTerms; money: Money; onAccept: () => void;
}) {
  return (
    <details className="group rounded-lg border border-border bg-background/50" data-cm-buyback-sale={playerId}>
      <summary className={toggle}>
        Compare summer buyback
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-border p-2">
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="min-w-0">
            <dt className="text-muted-foreground">Cash-only offer</dt>
            <dd className="break-words font-bold">{money(offer)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Sale fee with buyback</dt>
            <dd data-cm-buyback-gross className="break-words font-bold">{money(terms.grossSaleFee)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Net to your budget today</dt>
            <dd data-cm-buyback-net className="break-words font-bold">{money(terms.netSaleFee)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Optional fee in summer of season {terms.availableSeason}</dt>
            <dd data-cm-buyback-price className="break-words font-bold">{money(terms.price)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">Take less today for the option to bring him back next summer if he is still with the buyer. You can let it expire. Personal terms are separate.</p>
        <button type="button" onClick={onAccept} className={action + ' w-full bg-card'}>Accept with buyback</button>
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
                <span data-cm-buyback-status={option.status} className="font-bold">{statusLabel[option.status]}</span>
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
