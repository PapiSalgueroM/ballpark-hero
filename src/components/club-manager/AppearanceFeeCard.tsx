import { useState } from 'react';
import { appearanceFeeClubs, appearanceFeeDesk, appearanceFeeTerms, canBookAppearanceFee, moneyIn, type CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { canBookTransferInstalment, transferInstalmentPlan } from '@/lib/clubManagerTransferInstalments';
import { formatNumber } from '@/lib/formatNumber';
import { MadeUpTag } from './SquadScreen';

export type AddOnTiming = 'summer' | 'instalment' | { secondSummer: number } | 5 | 15;

export function AppearanceFeeOffer({ career, amount, timing, cash, offerLabel, onChange }: {
  career: CareerState;
  amount: number;
  timing: AddOnTiming;
  cash: number;
  offerLabel: string;
  onChange: (timing: AddOnTiming) => void;
}) {
  const fmt = moneyIn(career), terms = appearanceFeeTerms(amount, timing);
  const split = typeof timing === 'object';
  const instalment = timing === 'instalment' || split
    ? transferInstalmentPlan(amount, split ? timing.secondSummer : undefined) : null;
  const available = canBookAppearanceFee(career);
  const canDefer = canBookTransferInstalment(career);
  return <div className="space-y-2 border-t border-border pt-2 text-xs">
    <label className="block font-semibold">When the add-on is paid
      <select className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-2"
        value={split ? 'split' : timing} onChange={e => {
          const choice = e.currentTarget.value;
          if (choice === 'summer' || choice === 'instalment') onChange(choice);
          else if (choice === 'split') onChange({ secondSummer: amount / 2 });
          else if (choice === '5' || choice === '15') onChange(choice === '5' ? 5 : 15);
        }}>
        <option value="summer">Summer performance review</option>
        <option value="instalment" disabled={!canDefer}>Guaranteed next summer</option>
        <option value="split" disabled={!canDefer}>Split over two summers</option>
        <option value="5" disabled={!available}>After 5 league appearances</option>
        <option value="15" disabled={!available}>After 15 league appearances</option>
      </select>
    </label>
    {split && instalment ? <>
      <label className="block font-semibold">Payment split
        <select className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2"
          value={timing.secondSummer} onChange={e => onChange({ secondSummer: Number(e.currentTarget.value) })}>
          {Array.from({length: amount * 2 - 1}, (_, i) => (i + 1) / 2).map(first =>
            <option key={first} value={amount - first}>{fmt(first)} then {fmt(amount - first)}</option>)}
        </select>
      </label>
      <dl className="rounded-lg border border-border bg-card p-2 tabular-nums">
        <div className="flex justify-between gap-2"><dt>{offerLabel} at signing</dt><dd>{fmt(cash)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Start of season {career.season + 1}</dt><dd>{fmt(instalment.first)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Start of season {career.season + 2}</dt><dd>{fmt(instalment.second)}</dd></div>
        <div className="mt-1 flex justify-between gap-2 border-t border-border pt-1 font-bold"><dt>Guaranteed fee</dt><dd>{fmt(cash + amount)}</dd></div>
      </dl>
      <p>The seller counts both payments. Your club still owes them if you sell the player or take another job. Wages and the signing bonus are separate.</p>
    </> : instalment ? <>
      <p>{offerLabel} offers <strong>{fmt(cash)}</strong> at signing and <strong>{fmt(instalment.amount)}</strong> at the start of season {career.season + 1}. Guaranteed transfer fee totals <strong>{fmt(cash + instalment.amount)}</strong>. Wages and the signing bonus are separate.</p>
      <p>The seller counts the full {fmt(instalment.sellerValue)} toward your bid. You keep that much in your budget today and owe it next summer.</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Instalment rules and example</summary>
        <p>If the player leaves before next summer, your club still owes {fmt(instalment.amount)}. It pays from funds above its {fmt(5)} reserve. You can track any remaining balance in Finances.</p>
      </details>
    </> : terms ? <>
      <p>The seller counts <strong>{fmt(terms.sellerValue)}</strong> toward your offer. The full {fmt(terms.amount)} becomes due after {terms.threshold} league appearances for {career.clubName}.</p>
      <p>{offerLabel} offers <strong>{fmt(cash)}</strong> at signing. With the appearance fee, the clubs could exchange <strong>{fmt(cash + terms.amount)}</strong> in cash.</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Appearance fee rules and example</summary>
        <p>{terms.threshold - 1} league starts and one substitute appearance would trigger this fee. Loans pause the count. A permanent departure before the target closes the clause. Track payments and any balance in Finances.</p>
      </details>
    </> : <p>The performance bonus is reviewed in summer.</p>}
    {!available && <p>This save has an agreement this version cannot read. Choose the summer review to keep negotiating.</p>}
    {!canDefer && <p>This version cannot read every saved instalment. New guaranteed instalments are unavailable.</p>}
  </div>;
}

const statusText = { tracking: 'Still conditional', due: 'Payment due', paid: 'Paid in full', void: 'Closed before the target' };

export function AppearanceFeeLedger({ career }: { career: CareerState }) {
  const [selected, setSelected] = useState('');
  const current = appearanceFeeDesk(career);
  const previous = appearanceFeeClubs(career).filter(club => club !== career.clubName).flatMap(club => appearanceFeeDesk(career, club));
  const rows = [...current, ...previous];
  const fee = rows.find(row => row.id === selected) ?? rows[0];
  const complete = canBookAppearanceFee(career);
  if (!fee) return complete ? null : <p className="rounded-md border border-border p-3 text-xs">
    Transfer fee commitments are saved here. This version cannot read the agreements.
  </p>;
  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const due = current.filter(row => row.status === 'due').reduce((sum, row) => sum + row.amount - row.paid, 0);
  const possible = current.filter(row => row.status === 'tracking').reduce((sum, row) => sum + row.amount, 0);
  const paidThisSeason = current.flatMap(row => row.payments).filter(p => p.season === career.season).reduce((sum, p) => sum + p.amount, 0);
  return <details className="rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Transfer fee commitments</summary>
    <section aria-label="Transfer fee commitments" className="space-y-2 pb-3 text-xs">
      {!complete && <p>These totals cover the agreements this version can read.</p>}
      <p><strong>{career.clubName}</strong> paid {fmt(paidThisSeason)} in appearance fees this season. {fmt(due)} is due now. A further {fmt(possible)} depends on future appearances.</p>
      <label className="block font-semibold">Transfer agreement
        <select className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2"
          value={fee.id} onChange={e => setSelected(e.target.value)}>
          {rows.map(row => <option key={row.id} value={row.id}>{row.player}{row.generated ? ' (generated)' : ''} · {row.buyer} · {row.threshold} games</option>)}
        </select>
      </label>
      <div aria-live="polite" className="space-y-1 rounded-md bg-secondary/40 p-2">
        <p className="font-bold">{fee.player}{fee.generated && <MadeUpTag className="ml-1" />} · {statusText[fee.status]}</p>
        <p>{fee.buyer} agreed to pay {fee.seller} {fmt(fee.amount)} at {fee.threshold} league appearances. Signed in season {fee.signed.season}, week {fee.signed.week + 1}.</p>
        <p>{fee.appearances} of {fee.threshold} league appearances · {fmt(fee.paid)} paid</p>
        {fee.status === 'due' && <p className="font-semibold">{fmt(fee.amount - fee.paid)} remains due from {fee.buyer}. The club pays from funds above its {fmt(5)} reserve after matches and when the next season opens.</p>}
        {fee.triggered && <p>Earned in season {fee.triggered.season}, week {fee.triggered.week + 1}.</p>}
        {fee.status === 'void' && fee.closed && <p>Closed in season {fee.closed.season}, week {fee.closed.week + 1}.</p>}
        {fee.payments.length > 0 && <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Payment history</summary>
          <ul className="space-y-1">{fee.payments.map((p, i) => <li key={i}>Season {p.season}, week {p.week + 1} · {fmt(p.amount)} paid to {fee.seller}</li>)}</ul>
        </details>}
      </div>
    </section>
  </details>;
}
