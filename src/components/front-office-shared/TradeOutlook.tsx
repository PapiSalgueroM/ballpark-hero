import type { TradeProjection } from '@/lib/tradeProjection';

const change = (n: number) => (n > 0 ? '+' : '') + n;
const pay = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + '$' + Math.abs(n) + 'M';

export function TradeOutlook({ projection, detail }: { projection: TradeProjection; detail?: boolean }) {
  if (!projection) return <span className="block text-muted-foreground">Future lineup unavailable · Missing contract data</span>;
  return <span className="block space-y-2 rounded-lg border bg-background p-2 text-xs leading-relaxed">
    {detail && <span className="block text-muted-foreground">Assumes full health at current ratings. Expiring contracts leave. Includes exercised options. Excludes future signings, picks, taxes and dead money.</span>}
    {projection.map(p => <span key={p.season} className="block">
      <span className="flex flex-wrap justify-between gap-1 font-semibold tabular-nums">
        <span>{p.season} · Core {change(p.core)}</span><span>Pay {pay(p.payroll)}</span>
      </span>
      {p.gaps.length > 0 && <span className="block font-bold text-amber-700 dark:text-amber-400">New gap · {p.gaps.join(', ')}</span>}
      {detail && p.lines.map(line => <span key={line.position} className="mt-1 block break-words border-t pt-1">
        <b>{line.position} · {line.after.length}/{line.count} covered · {change(line.change)} OVR</b>
        <span className="block text-muted-foreground">Keep · {line.before.map(p => p.name + ' (' + p.ovr + ')').join(', ') || 'Vacant'}</span>
        <span className="block">Trade · {line.after.map(p => p.name + ' (' + p.ovr + ')').join(', ') || 'Vacant'}</span>
      </span>)}
    </span>)}
  </span>;
}
