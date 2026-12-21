import { useState } from 'react';
import { Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CareerState } from '@/lib/clubManager';
import { fundingBrief, requestFunding } from '@/lib/clubManagerFunding';
import { fundingReceipt, type FundingUse } from '@/lib/clubManagerFundingReceipt';
import { currencySymbol } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';

type Props = { career: CareerState; commit: (make: (current: CareerState) => CareerState | null) => boolean };
const signed = (n: number) => n > 0 ? '+' + n : String(n);
const label = (use: FundingUse) => use === 'transfers' ? 'Transfer budget' : 'Weekly wage ceiling';

export function BoardFunding({ career, commit }: Props) {
  const [pick, select] = useState<{ career: CareerState; index: number } | null>(null);
  const [error, fail] = useState(false);
  const receipt = fundingReceipt(career);
  const brief = fundingBrief(career);
  const selected = pick?.career === career ? brief?.options[pick.index] : null;
  const fmt = (use: FundingUse, amount: number) => currencySymbol(career) +
    formatNumber(Math.round(amount * (use === 'transfers' ? 1_000_000 : 1000)));
  if (!brief && !receipt && career.table.find(r => r.club === career.clubName)?.funding === undefined) return null;

  return <section aria-label="Board funding" className="space-y-2 rounded-xl border bg-card p-3 text-sm">
    <h3 className="flex items-center gap-2 font-bold"><Landmark size={17} className="text-primary" />Board funding</h3>
    {receipt ? <div role="status" tabIndex={-1} ref={node => { if (node && pick && document.activeElement === document.body) node.focus(); }}>
      <p className="font-bold">{receipt.approved ? 'Request approved' : 'Request declined'} · Week {receipt.week + 1}</p>
      <p>{label(receipt.use)} · {receipt.approved ? '+' : 'Requested '}{fmt(receipt.use, receipt.amount)}</p>
      <p className="text-xs text-muted-foreground">{receipt.chance}% chance · −{receipt.cost} board confidence. {receipt.approved
        ? receipt.use === 'wages' ? 'This extra room expires in summer. Signed wages continue.' : 'The board deposited this amount directly into your transfer budget.'
        : 'Your budget and wage ceiling stay the same.'} Your next request opens next season.</p>
    </div> : !brief ? <p>We can’t verify this season’s request. Your budget is unchanged.</p> :
      <details onToggle={e => { if (!e.currentTarget.open) { select(null); fail(false); } }}>
        <summary className="cursor-pointer py-3 font-semibold text-primary">Ask the board for support</summary>
        <p>One request per club each season. Every request costs you board confidence, even if the board turns it down.</p>
        <p className="my-2 text-xs text-muted-foreground">Confidence {brief.confidence}/100 · {brief.form === null ? 'League position counts after five games.' :
          'Place #' + brief.rank + ' against target #' + brief.target + ' (' + signed(brief.form) + ' points to approval)'}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {brief.options.map((o, i) => <button key={i} type="button" disabled={!o.available} aria-pressed={o === selected}
            onClick={() => { select({ index: i, career }); fail(false); }}
            className="min-w-0 rounded-lg border p-3 text-left hover:border-primary disabled:opacity-60 aria-pressed:border-primary aria-pressed:bg-primary/10">
            <span className="block text-xs">{label(o.use)}</span>
            <strong className="block break-words text-base tabular-nums">+{fmt(o.use, o.amount)}</strong>
            <span className="text-xs">{o.available ? o.chance + '% chance · −' + o.cost + ' confidence' : 'Build board confidence first'}</span>
          </button>)}
        </div>
        {selected && <div className="mt-3 space-y-2">
          <p>{label(selected.use)} if approved <strong>{fmt(selected.use, selected.balance)}</strong></p>
          <p className="text-xs text-muted-foreground">{selected.use === 'wages' ?
            'Payroll uses ' + Math.round(brief.bill / brief.cap * 100) + '% of the ceiling. Extra room expires this summer. Wages continue.' :
            'The board favours clubs with little left to spend. An approval pays immediately.'} Need adjustment {signed(selected.need)} percentage points. {selected.stretch && 'The larger request reduces approval odds by 24 percentage points before limits.'}</p>
          <p>This saves immediately. You lose {selected.cost} confidence either way.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" onClick={() => fail(!commit(current =>
              current === career ? requestFunding(current, selected.use, selected.stretch) : null))}>Submit request</Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => { select(null); fail(false); }}>Cancel</Button>
          </div>
          {error && <p role="alert">Request unsaved. Check the active save slot and try again.</p>}
        </div>}
      </details>}
  </section>;
}
