import { allReportDates, hasReportDates, reportDateError, reportDatePreset, type ReportWindow } from '@/lib/reportWindow';

const names = { created: 'Submitted', reopened: 'Last reopened', older: 'Earlier reports reopened' } as const;
const field = 'block mt-1 min-h-11 min-w-0 w-full max-w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground [color-scheme:dark] [.light_&]:[color-scheme:light]';
const action = 'rounded-lg bg-secondary px-3 min-h-11 text-sm font-medium hover:bg-secondary/70';

export function ReportDateFilter({ value, change, canReopen, now }: {
  value: ReportWindow; change: (next: ReportWindow) => void; canReopen: boolean; now: number;
}) {
  const error = reportDateError(value);
  const active = hasReportDates(value);
  return <details className="mb-3 rounded-xl border border-border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
      Report dates <span className="text-xs text-muted-foreground">· {active ? names[value.by] : 'All dates'}</span>
      {active && <span className="mt-1 block text-xs text-muted-foreground">
        <span className="whitespace-nowrap">{value.from.replace('T', ' ') || 'Any start'}</span>
        {' – '}<span className="whitespace-nowrap">{value.until.replace('T', ' ') || 'No end'} ET</span>
      </span>}
    </summary>
    <div className="space-y-3 pb-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action} onClick={() => change(reportDatePreset(now, 'today'))}>Today in New York</button>
        <button type="button" className={action} onClick={() => change(reportDatePreset(now, 'fortnight'))}>Previous 14 days</button>
        <button type="button" className={action} onClick={() => change(allReportDates)}>All dates</button>
      </div>
      <div className="grid min-w-0 gap-3 text-xs font-medium text-muted-foreground md:grid-cols-3">
        <label className="min-w-0">Date field
          <select className={field} value={value.by} onChange={e => change({ ...value, by: e.target.value as ReportWindow['by'] })}>
            <option value="created">{names.created}</option>
            {canReopen && <>
              <option value="reopened">{names.reopened}</option>
              <option value="older">{names.older}</option>
            </>}
          </select>
        </label>
        <label className="min-w-0">From (inclusive)
          <input type="datetime-local" className={field} value={value.from} aria-describedby="queue-date-help"
            onChange={e => change({ ...value, from: e.target.value })} />
        </label>
        <label className="min-w-0">Until (exclusive)
          <input type="datetime-local" className={field} value={value.until} aria-describedby="queue-date-help"
            onChange={e => change({ ...value, until: e.target.value })} />
        </label>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground" id="queue-date-help">
        New York time. The 14-day preset ends at the last full minute before loading. Both occurrences of a repeated hour count.
        {value.by !== 'created' && ' Only the latest reopening is recorded. Select All to include reclosed cases.'}
        {value.by === 'older' && ' Earlier means submitted before the start.'}
      </p>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  </details>;
}
