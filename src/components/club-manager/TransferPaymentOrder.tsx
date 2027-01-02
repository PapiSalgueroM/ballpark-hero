import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { outstandingAppearanceFees } from '@/lib/clubManagerAppearanceFees';
import { transferPaymentOrder } from '@/lib/clubManagerTransferInstalments';
import { formatNumber } from '@/lib/formatNumber';

type Props = {
  career: CareerState;
  buyer: string;
  when: 'current' | 'choice' | 'summer';
  onPick?: (id: string) => void;
};

export function TransferPaymentOrder({ career, buyer, when, onPick }: Props) {
  if (career.transferInstalments === undefined && career.appearanceFees === undefined) return null;
  const claims = outstandingAppearanceFees(career, buyer);
  const order = transferPaymentOrder(career, buyer, when === 'summer');
  if (!order || !claims) return <p className="mb-2 text-xs">We couldn't check this club's outstanding transfer fees.</p>;
  const rows = [...claims, ...order.rows.map(row => ({ ...row, appearance: false as const }))];
  if (!rows.length) return null;
  const fees = claims.reduce((sum, row) => sum + Math.round(row.balance * 100), 0);
  const total = (due: number) => (fees + Math.round(due * 100)) / 100;
  const money = (n: number) => currencySymbol(career) + formatNumber(Math.round(n * 1_000_000));
  const summer = when === 'choice' && transferPaymentOrder(career, buyer, true);
  const later = summer ? summer.later : order.later;
  // Older saves first collect appearance fees on a matchday or at the summer rollover.
  const delayed = !!summer && fees > 0 && career.exactTransferCosts !== 1;
  const priority = delayed
    ? (order.due > 0 ? 'Join now and the club pays instalments first. ' : '') +
      `The ${money(fees / 100)} in appearance fees comes first on matchdays and in summer.`
    : fees ? `The first ${money(fees / 100)} goes to appearance fees.` : 'Appearance fees come first.';
  return <section aria-label="Transfer payment order" className="my-2 min-w-0 space-y-1.5 rounded-lg border border-border bg-secondary/30 p-2 text-xs text-foreground [overflow-wrap:anywhere]">
    {when !== 'current' && <>
      <h4 className="font-semibold">{buyer} still owe transfer fees</h4>
      {summer ? <dl className="grid grid-cols-2 gap-2 tabular-nums">
        <div className="flex flex-col justify-between"><dt>Due if you join now</dt><dd className="font-semibold">{money(total(order.due))}</dd></div>
        <div className="flex flex-col justify-between"><dt>Due if you wait for summer</dt><dd className="font-semibold">{money(total(summer.due))}</dd></div>
      </dl> : <p>{money(total(order.due))} due when you start next season.</p>}
      {later > 0 && <p>{money(later)} due after next summer.</p>}
    </>}
    <p>{priority} The club keeps {money(5)} in reserve and pays these bills in order. Unpaid fees carry over.</p>
    <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">{delayed ? 'Summer payment order' : 'Payment order'} ({rows.length})</summary>
      <ol className="divide-y divide-border">
        {rows.map((row, i) => {
          const body = <>
            <span className="flex flex-wrap justify-between gap-x-2 font-semibold">
              <span>{i + 1}. {row.seller}</span><span className="tabular-nums">{money(row.balance)}</span>
            </span>
            <span className="block text-muted-foreground">{row.player}{row.generated ? ' (generated)' : ''} · {row.appearance ? 'Appearance fee from' : row.late ? 'Overdue since' : 'Due in'} season {row.season}</span>
          </>;
          return <li key={(row.appearance ? 'fee:' : 'part:') + row.id}>{onPick && !row.appearance
            ? <button type="button" className="min-h-11 w-full rounded py-2 text-left hover:bg-primary/10"
                onClick={() => onPick(row.id)}>{body}</button>
            : <div className="py-2">{body}</div>}</li>;
        })}
      </ol>
    </details>
  </section>;
}
