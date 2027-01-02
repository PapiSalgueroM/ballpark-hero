import { LoanWageLine } from './LoanWageLine';
import { useMemo, useState } from 'react';
import { loanExtensionOffer, moneyIn, type CareerState } from '@/lib/clubManager';

export function LoanExtensionCard({ career, onRequest }: {
  career: CareerState;
  onRequest: (playerId: string, quote: string) => void;
}) {
  const [review, setReview] = useState<string>();
  const loans = useMemo(() => career.squad.flatMap(player => {
    if (!player.onLoan) return [];
    const offer = loanExtensionOffer(career, player);
    return offer ? [{ player, offer }] : [];
  }), [career]);
  if (!loans.length) return null;
  const money = moneyIn(career);
  return (
    <section aria-label="Loan extensions" className="rounded-xl border border-border bg-card px-3 py-2 text-xs">
      <h3 className="font-bold">Loan extensions</h3>
      {loans.map(({ player, offer }) => {
        const { agreed, reason, quote, fee } = offer;
        const pending = quote && quote === review;
        return (
          <div key={player.id} role="group" aria-label={`Extend ${player.name}’s loan`}
            className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2">
            <div className="min-w-0 flex-1 basis-44 break-words">
              <p className="font-semibold">{player.name} · {player.loanFrom}</p>
              <LoanWageLine career={career} player={player} />
              {agreed ? (
                <p role="status" className="mt-1 text-emerald-400">
                  Extended through season {agreed.season + 1}. You paid {money(fee)}.
                </p>
              ) : <p className="mt-1 text-muted-foreground">{reason ||
                `One more season · ${money(fee)} now · ${player.wage}k a week in total. ${career.windowWeeksLeft === 1
                  ? 'Last week to ask.' : `${career.windowWeeksLeft} weeks left to ask.`}`}</p>}
            </div>
            {pending ? (
              <div className="w-full">
                <p>He’ll use a loan spot next season. You won’t get the fee back if you buy him or send him back early.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground"
                    onClick={() => { setReview(undefined); onRequest(player.id, quote); }}>
                    Confirm · {money(fee)}
                  </button>
                  <button type="button" className="min-h-11 rounded-lg border border-border px-3"
                    onClick={() => setReview(undefined)}>Cancel</button>
                </div>
              </div>
            ) : quote && <button type="button" className="min-h-11 rounded-lg border border-primary/40 px-3 font-bold text-primary"
              onClick={() => setReview(quote)}>Request extension</button>}
          </div>
        );
      })}
    </section>
  );
}
