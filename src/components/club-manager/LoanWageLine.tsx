import { moneyIn, type CareerState, type CMPlayer } from '@/lib/clubManager';
import { activeExtension } from '@/lib/clubManagerLoanExtension';

export function LoanWageLine({ career, player }: { career: CareerState; player: CMPlayer }) {
  const row = activeExtension(career, player.worldRosterKey);
  if (!row || (!row.parentWage && !row.januaryPurchase)) return null;
  const money = moneyIn(career);
  const parent = row.parent === career.clubName;
  const share = row.parentWage ?? 0;
  const own = parent ? share : row.wage - share;
  const purchase = row.januaryPurchase;
  return (
    <span className="block break-words text-xs leading-relaxed text-muted-foreground" data-loan-wages>
      {share > 0 && <>You pay {money(own / 1000)} a week. {parent ? row.club : row.parent} pays {money((row.wage - own) / 1000)}.</>}
      {purchase && <span className="block font-semibold text-foreground" data-january-deal>
        {parent ? `${row.club} will pay you ${money(purchase.fee)} in January.` : `${money(purchase.fee)} set aside to buy him in January.`}{' '}
        {purchase.locked ? 'The deal is locked in.' : 'Either club can end the loan before the summer deadline.'}
      </span>}
    </span>
  );
}
