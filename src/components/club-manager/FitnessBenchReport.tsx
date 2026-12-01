import { isFitnessBenchReceipt } from '@/lib/clubManagerFitnessBench';

export function FitnessBenchReport({ receipt }: { receipt: unknown }) {
  if (receipt === undefined) return null;
  return <section aria-label="Fitness substitution report" className="mt-3 space-y-1 rounded-xl border border-border bg-card p-3 text-left text-xs text-muted-foreground">
    <h3 className="font-bold text-foreground">Fitness substitution</h3>
    {isFitnessBenchReceipt(receipt) ? <>
      {receipt.status === 'not-triggered' && <p>{receipt.outName}'s estimated fitness stayed above {receipt.threshold}% through the check.</p>}
      {(receipt.status === 'used' || receipt.status === 'stood-down') && <p>{receipt.minute}' · {receipt.outName} reached {Math.round(receipt.estimate)}% estimated fitness. Your limit was {receipt.threshold}%.</p>}
      {receipt.status === 'used' && <p>{receipt.inName} came on for {receipt.outName}.</p>}
      {receipt.status === 'stood-down' && <p>You kept {receipt.outName} on.</p>}
      {receipt.status === 'unavailable' && <p>{receipt.minute}' · Checked the {receipt.threshold}% limit for {receipt.outName}. {receipt.reason ?? 'The substitution was unavailable.'}</p>}
      {receipt.status === 'used' && typeof receipt.chargeSaving === 'number' && receipt.chargeSaving > 0
        && <p>{receipt.outName} saved {receipt.chargeSaving} match-load points before recovery.</p>}
    </> : <p>This saved fitness decision cannot be read.</p>}
  </section>;
}
