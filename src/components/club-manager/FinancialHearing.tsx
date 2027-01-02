import { useState } from 'react';
import { Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { moneyIn, type CareerState } from '@/lib/clubManager';
import { hearingOptions, resolveHearing, responses } from '@/lib/clubManagerHearing';

type Props = { career: CareerState; commit: (make: (current: CareerState) => CareerState | null) => boolean };
export function FinancialHearing({ career, commit }: Props) {
  const [selection, select] = useState<{ career: CareerState; choice: keyof typeof responses } | null>(null);
  const [failed, setFailed] = useState(false);
  const money = moneyIn(career);
  const ruling = career.table.find(r => r.club === career.clubName)?.financialRuling;
  const offer = hearingOptions(career);
  const choice = selection?.career === career ? selection.choice : null;
  const selected = offer?.options.find(o => o.response === choice);
  if (!offer && !ruling) return null;
  return <section className="space-y-2 rounded-xl border bg-card p-3 text-sm" aria-label="Financial hearing">
    <h3 className="flex flex-wrap items-center gap-2 font-bold"><Scale size={17} className="text-primary" />
      Financial hearing <span className="text-xs font-normal text-muted-foreground">Optional scenario</span></h3>
    {ruling ? <div role="status">
      <p className="font-semibold">{ruling.response === 'defend' ? ruling.deduction ? 'Appeal dismissed' : 'Charge dismissed' :
        ruling.response === 'settle' ? 'Settlement accepted' : 'Administration confirmed'}</p>
      <p>Season {ruling.season} · Paid {money(ruling.fee)} · {ruling.deduction} points deducted</p>
      <p className="text-xs text-muted-foreground">Position at the hearing went from #{ruling.previousRank} to #{ruling.newRank}. The ruling expires next season.</p>
    </div> : offer && <details>
      <summary className="cursor-pointer py-2 font-semibold text-primary">Preview a financial crisis</summary>
      <p>A sponsor defaults. The league charges your club over unpaid bills. Choose how to respond in this fictional scenario, or close this panel to keep playing as normal.</p>
      <p className="my-2 text-xs text-muted-foreground">You have {money(career.budget)}. The table preview uses today’s results. A deduction could cost a title or cause relegation in leagues with a drop zone.</p>
      <div className="grid gap-2">
        {offer.options.map(option => <button type="button" key={option.response}
          disabled={option.fee > career.budget} aria-pressed={option.response === choice}
          onClick={() => { select({ career, choice: option.response }); setFailed(false); }}
          className="space-y-1 rounded-lg border p-3 text-left hover:border-primary disabled:opacity-60 aria-pressed:border-primary aria-pressed:bg-primary/10">
          <span className="block font-semibold">{responses[option.response]} · {money(option.fee)}</span>
          <span className="block text-xs">{option.fee > career.budget ? 'Insufficient funds' : money(option.remaining) + ' left in the transfer budget'}</span>
          {option.outcomes.map((o, i) => <span className="block text-xs" key={o.points}>
            {option.response === 'defend' && (i ? 100 - offer.odds : offer.odds) + '% chance · '}
            {o.points ? 'Lose ' + o.points + ' pts' : 'No deduction'} · {o.total} pts · #{offer.rank} to #{o.rank}
          </span>)}
        </button>)}
      </div>
      {selected && <div className="mt-3 space-y-2">
        <p>This decision saves immediately. You can take one hearing per club each season.</p>
        <Button type="button" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => {
          setFailed(!commit(current => current === career ? resolveHearing(current, selected.response) : null));
        }}>Confirm · {responses[selected.response]}</Button>
        <Button type="button" variant="outline" className="w-full" onClick={() => { select(null); setFailed(false); }}>Cancel</Button>
        {failed && <p role="alert">The ruling could not be saved. Check your save before trying again.</p>}
      </div>}
    </details>}
  </section>;
}
