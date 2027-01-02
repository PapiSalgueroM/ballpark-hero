import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { sellOnHistory } from '@/lib/clubManagerSellOns';
import { formatNumber } from '@/lib/formatNumber';
import { ClubSelect } from './ClubSelect';

export function SellOnLedger({ career }: { career: CareerState }) {
  const [selected, setSelected] = useState('');
  const history = sellOnHistory(career);
  if (!history) return <p className="rounded-xl border border-border p-3 text-xs">
    We couldn't read the sell-on payments in this save. The original records are still there.
  </p>;
  if (!history.length) return null;
  const club = career.clubName;
  const rows = history.slice().reverse();
  const latest = rows.find(r => r.recipient === club || r.seller === club) ?? rows[0];
  const row = rows.find(r => r.id === selected) ?? latest;
  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Sell-on payments</summary>
    <section aria-label="Sell-on payments" className="min-w-0 space-y-2 pb-3 text-xs [overflow-wrap:anywhere]">
      {rows.length > 1 && <label className="block space-y-1">
        <span className="font-bold">Payment</span>
        <ClubSelect value={row.id} onChange={e => setSelected(e.target.value)}>
          {rows.map(r => <option key={r.id} value={r.id}>
            S{r.season} W{r.week + 1} · {r.player}
          </option>)}
        </ClubSelect>
      </label>}
      <article aria-live="polite" className="space-y-2 rounded-lg bg-secondary/40 p-3">
        <p className="font-bold">{row.player}{row.generated ? ' (generated)' : ''} · Season {row.season}, week {row.week + 1}</p>
        <p>{row.seller} paid <strong>{fmt(row.amount)}</strong> to {row.recipient}.</p>
        <p>{row.via === 'swap'
          ? `${row.buyer} valued him at ${fmt(row.gross)} in the swap. ${row.recipient} had a ${row.percent}% sell-on.`
          : row.via === 'option'
            ? `${row.buyer} paid ${fmt(row.gross)} to make the loan permanent. ${row.recipient} had a ${row.percent}% sell-on.`
            : row.exchangeCredit
              ? `${row.buyer} agreed ${fmt(row.gross)}, including ${fmt(row.exchangeCredit)} in player value. ${row.recipient} had a ${row.percent}% sell-on.`
              : `${row.buyer} paid ${fmt(row.gross)}. ${row.recipient} had a ${row.percent}% sell-on.`}</p>
        {row.via === 'sale' && !row.exchangeCredit && <p>
          {row.seller} kept {fmt(row.gross - row.amount)} from the fee.
        </p>}
        {row.recipient === club && <p className="text-muted-foreground">
          {row.season === career.season ? 'This counts as income this season.' : 'This was paid in a past season.'}
          {' '}This goes into the club accounts, so your board budget stays the same.
        </p>}
      </article>
    </section>
  </details>;
}
