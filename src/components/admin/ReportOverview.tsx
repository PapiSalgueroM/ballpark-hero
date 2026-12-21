import { reportOverview, type OverviewRow } from '@/lib/reportOverview';

interface Props {
  rows: OverviewRow[];
  now: number;
  reason: string;
  setReason: (value: string) => void;
}

export function ReportOverview({ rows, now, reason, setReason }: Props) {
  const { recent, overdue, missingFix, reasons } = reportOverview(rows, now);
  return (
    <section aria-label="Report breakdown" className="mb-4 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Reports by reason</h2>
        <span className="text-xs text-muted-foreground">Across {rows.length} {rows.length === 1 ? 'report' : 'reports'} before choosing a reason</span>
      </div>
      <dl className="my-3 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
        {([
          ['New in 7 days', recent],
          ['Open 7+ days', overdue],
          ['Fixed without a reference', missingFix],
        ] as const).map(([label, value]) => (
          <div key={label} className="rounded-lg bg-secondary p-2">
            <dt>{label}</dt>
            <dd className="font-display text-xl font-bold tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by reason">
        {([['', rows.length] as const, ...reasons]).map(([name, total]) => (
          <button type="button" key={name} onClick={() => setReason(name === reason ? '' : name)}
            aria-pressed={reason === name}
            className="min-h-10 rounded-lg bg-secondary px-3 text-xs font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {name || 'Any reason'} ({total})
          </button>
        ))}
        {reason && !reasons.some(([name]) => name === reason) && (
          <button type="button" onClick={() => setReason('')} aria-pressed className="min-h-10 rounded-lg bg-primary px-3 text-xs text-primary-foreground">
            Clear {reason} (0)
          </button>
        )}
      </div>
    </section>
  );
}
