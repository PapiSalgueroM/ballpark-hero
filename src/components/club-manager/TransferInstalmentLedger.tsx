import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import {
  canBookTransferInstalment, seasonTransferInstalmentSpend, transferInstalmentClubs, transferInstalmentDesk,
} from '@/lib/clubManagerTransferInstalments';
import { formatNumber } from '@/lib/formatNumber';
import { MadeUpTag } from './SquadScreen';

const statusText = { scheduled: 'Scheduled', due: 'Due now', paid: 'Paid in full' };

export function TransferInstalmentLedger({ career }: { career: CareerState }) {
  const [selected, setSelected] = useState('');
  const current = transferInstalmentDesk(career);
  const previous = transferInstalmentClubs(career).filter(club => club !== career.clubName)
    .flatMap(club => transferInstalmentDesk(career, club));
  const rows = [...current, ...previous];
  const agreement = rows.find(row => row.id === selected) ?? rows[0];
  if (!agreement) return canBookTransferInstalment(career) ? null : <p className="rounded-md border border-border p-3 text-xs">This version cannot read the saved transfer instalments.</p>;

  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const due = current.filter(row => row.status === 'due').reduce((sum, row) => sum + row.amount - row.paid, 0);
  const scheduled = current.filter(row => row.status === 'scheduled').reduce((sum, row) => sum + row.amount - row.paid, 0);
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Transfer instalments</summary>
    <section aria-label="Transfer instalments" className="space-y-2 pb-3 text-xs">
      <p><strong>{career.clubName}</strong> paid {fmt(seasonTransferInstalmentSpend(career))} in instalments this season. {fmt(due)} is due now and {fmt(scheduled)} is scheduled for a future summer.</p>
      <label className="block font-semibold">Instalment agreement
        <select className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2"
          value={agreement.id} onChange={e => setSelected(e.target.value)}>
          {rows.map(row => <option key={row.id} value={row.id}>{row.player}{row.generated ? ' (generated)' : ''} · {row.buyer} · Season {row.due.season}</option>)}
        </select>
      </label>
      <div aria-live="polite" className="space-y-1 rounded-md bg-secondary/40 p-2">
        <p className="font-bold">{agreement.player}{agreement.generated && <MadeUpTag className="ml-1" />} · {statusText[agreement.status]}</p>
        <p>{agreement.buyer} agreed to pay {agreement.seller} {fmt(agreement.amount)} at the start of season {agreement.due.season}. Signed in season {agreement.signed.season}, week {agreement.signed.week + 1}.</p>
        <p>{fmt(agreement.paid)} paid · {fmt(agreement.amount - agreement.paid)} outstanding</p>
        {agreement.buyer !== career.clubName && <p>This agreement belongs to your previous club, {agreement.buyer}.</p>}
        {agreement.status === 'due' && agreement.buyer === career.clubName && <p>Your club pays from funds above its {fmt(5)} reserve. Any outstanding amount stays due.</p>}
        {agreement.payments.length > 0 && <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Payment receipts</summary>
          <ul className="space-y-1">{agreement.payments.map((payment, i) => <li key={i}>
            Season {payment.season}, week {payment.week + 1} · {fmt(payment.amount)} paid to {agreement.seller}
          </li>)}</ul>
        </details>}
      </div>
    </section>
  </details>;
}
