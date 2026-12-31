import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import {
  canBookTransferInstalment, seasonTransferInstalmentSpend, transferInstalmentClubs, transferInstalmentDesk, transferInstalmentReceipts,
} from '@/lib/clubManagerTransferInstalments';
import { formatNumber } from '@/lib/formatNumber';
import { TransferPaymentOrder } from './TransferPaymentOrder';
import { MadeUpTag } from './SquadScreen';

const statusText = { scheduled: 'Scheduled', due: 'Due now', paid: 'Paid in full' };

export function TransferInstalmentLedger({ career }: { career: CareerState }) {
  const [selected, setSelected] = useState('');
  const current = transferInstalmentDesk(career);
  const previous = transferInstalmentClubs(career).filter(club => club !== career.clubName)
    .flatMap(club => transferInstalmentDesk(career, club));
  const incoming = previous.filter(row => row.seller === career.clubName);
  const rows = [...incoming, ...current, ...previous.filter(row => row.seller !== career.clubName)];
  const agreement = rows.find(row => row.id === selected) ?? rows[0];
  if (!agreement) return canBookTransferInstalment(career) ? null : <p className="rounded-md border border-border p-3 text-xs">This version cannot read the saved transfer instalments.</p>;

  const selling = agreement.seller === career.clubName;
  const seller = transferInstalmentReceipts(career, agreement.seller);
  const schedule = agreement.plan ? rows.filter(row => row.plan === agreement.plan).sort((a, b) => a.due.season - b.due.season) : [];
  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const due = current.filter(row => row.status === 'due').reduce((sum, row) => sum + row.amount - row.paid, 0);
  const scheduled = current.filter(row => row.status === 'scheduled').reduce((sum, row) => sum + row.amount - row.paid, 0);
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Transfer instalments</summary>
    <section aria-label="Transfer instalments" className="space-y-2 pb-3 text-xs">
      <p><strong>{career.clubName}</strong> paid {fmt(seasonTransferInstalmentSpend(career))} in instalments this season. {fmt(due)} is due now and {fmt(scheduled)} is scheduled for a future summer.</p>
      {due > 0 && <TransferPaymentOrder career={career} buyer={career.clubName} when="current" onPick={setSelected} />}
      <label className="block font-semibold">Instalment agreement
        <select className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2"
          value={agreement.id} onChange={e => setSelected(e.target.value)}>
          {rows.map(row => <option key={row.id} value={row.id}>{row.player}{row.generated ? ' (generated)' : ''} · {row.seller === career.clubName ? 'From ' : ''}{row.buyer} · Season {row.due.season}</option>)}
        </select>
      </label>
      <div aria-live="polite" className="space-y-1 rounded-md bg-secondary/40 p-2">
        <p className="font-bold">{agreement.player}{agreement.generated && <MadeUpTag className="ml-1" />} · {statusText[agreement.status]}</p>
        {!!schedule.length && <div className="space-y-1 rounded-md border border-border p-2">
          <p className="font-semibold">Both payments to {agreement.seller}</p>
          {schedule.map(row => <button key={row.id} type="button" aria-pressed={row.id === agreement.id}
            className="block min-h-11 w-full rounded-md px-2 text-left aria-pressed:bg-primary/15 aria-pressed:font-bold"
            onClick={() => setSelected(row.id)}>
            Season {row.due.season} · {fmt(row.amount)} · {statusText[row.status]}
          </button>)}
        </div>}
        <p>{agreement.buyer} agreed to pay {agreement.seller} {fmt(agreement.amount)} at the start of season {agreement.due.season}. Signed in season {agreement.signed.season}, week {agreement.signed.week + 1}.</p>
        <p>{fmt(agreement.paid)} paid · {fmt(agreement.amount - agreement.paid)} outstanding</p>
        {agreement.buyer !== career.clubName && <p>{agreement.buyer} pays when you manage them and they have cash above their reserve.</p>}
        {agreement.status === 'due' && agreement.buyer === career.clubName && <p>Your club pays from funds above its {fmt(5)} reserve. Any outstanding amount stays due.</p>}
        <section aria-label="Seller receipts" className="space-y-2 border-t border-border pt-2">
          <h4 className="font-semibold">{agreement.seller} · All instalments received</h4>
          <dl className="grid grid-cols-2 gap-2 tabular-nums">
            {([['Received so far', seller.received], ['This season', seller.thisSeason],
              ['Still due now', seller.due], ['Future summers', seller.scheduled]] as const).map(([label, amount]) =>
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-words font-semibold">{fmt(amount)}</dd>
              </div>)}
          </dl>
          {selling && seller.received > 0 && <p>These payments came in before you took over. Your starting budget stays the same.</p>}
          {seller.receipts.length > 0 && <details key={agreement.seller}>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Payment receipts ({seller.receipts.length})</summary>
            <ul className="space-y-2">{seller.receipts.map(payment => <li key={JSON.stringify([payment.id, payment.season, payment.week])}>
              <strong>{fmt(payment.amount)}</strong> from {payment.buyer} for {payment.player}
              {payment.generated && <MadeUpTag className="ml-1" />}
              <p>Season {payment.season}, week {payment.week + 1}</p>
            </li>)}</ul>
          </details>}
        </section>
      </div>
    </section>
  </details>;
}
