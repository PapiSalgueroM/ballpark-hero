import type { SoccerCareerDeal } from '@/lib/soccerCareerDealHistory';
import { formatWage } from '@/lib/soccerCareerEngine';
import { localizeMoney } from '@/lib/soccerCurrency';

export function SoccerCareerDeals({ deals }: { deals: readonly SoccerCareerDeal[] }) {
  if (!deals.length) return null;
  return (
    <details className="rounded-lg border border-border px-2 text-xs">
      <summary className="cursor-pointer py-3 font-semibold">Career deals</summary>
      <ul className="space-y-2 pb-2">
        {[...deals].reverse().map(deal => (
          <li key={deal.id} className="rounded-md bg-muted/40 p-2" data-career-deal={deal.kind}>
            <p className="font-semibold">{deal.season} · {deal.kind === 'extension' ? `Extension at ${deal.club}`
              : deal.kind === 'loan' ? `Loan to ${deal.club}` : `Signed with ${deal.club}`}</p>
            {deal.from !== deal.club && <p className="text-muted-foreground">From {deal.from}</p>}
            <p>{deal.years} {deal.years === 1 ? 'year' : 'years'} · {formatWage(deal.weeklyWage)}</p>
            {deal.kind === 'transfer' && <p className="text-muted-foreground">
              {deal.fee ? `${localizeMoney(`€${deal.fee.toFixed(1)}M`)} fee` : 'Free transfer'}
            </p>}
          </li>
        ))}
      </ul>
    </details>
  );
}
