import { minuteLabel } from '@/lib/clubManager';
import { isDismissalReceipt, type DismissalReceipt } from '@/lib/clubManagerDismissalPlan';
import { MadeUpTag } from './SquadScreen';

function name(player: DismissalReceipt['sentOff']) {
  return <>{player.name}{player.generated && <MadeUpTag className="ml-1" />}</>;
}

export function DismissalPlanReport({ receipt, sentOff }: { receipt?: DismissalReceipt; sentOff: boolean }) {
  return <section aria-label="Red-card response report" className="mt-3 min-w-0 space-y-1 rounded-lg border border-border bg-card p-3 text-left text-xs">
    <h3 className="text-sm font-bold">Red-card response</h3>
    {receipt === undefined ? <p>{sentOff ? 'The match has no recorded response to the sending-off.' : 'Your team went the whole match without a red card.'}</p> :
      !isDismissalReceipt(receipt) ? <p>This saved red-card response cannot be read.</p> : <>
      <p className="font-semibold">{minuteLabel(receipt)} · {name(receipt.sentOff)} was sent off.</p>
      {receipt.status === 'applied' && <p>{receipt.mode === 'rebuild' && receipt.defender
        ? <>{name(receipt.defender)} came on for {name(receipt.outlet)}.</>
        : <>{name(receipt.outlet)} stayed high. You kept the substitution.</>}
        {receipt.shape && <> Your team switched to <span className="whitespace-nowrap">{receipt.shape}</span>.</>}</p>}
      {receipt.status !== 'applied' && <p>{receipt.mode === 'rebuild' && receipt.defender
        ? <>The plan called for {name(receipt.defender)} to replace {name(receipt.outlet)}.</>
        : <>The plan called for {name(receipt.outlet)} to stay high.</>}</p>}
      {receipt.status === 'stood-down' && <p>You stood down the response.</p>}
      {receipt.status === 'unavailable' && <p>{receipt.reason ?? 'The planned response was unavailable.'}</p>}
    </>}
  </section>;
}
