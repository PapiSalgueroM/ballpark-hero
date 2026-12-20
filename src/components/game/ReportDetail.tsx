import { reportGroup, reportPrompt, reportSubtypes } from '@/lib/reportReasons';

export function ReportDetail({ value, onChange }: { value: string; onChange: (reason: string) => void }) {
  const group = reportGroup(value);
  const choices = reportSubtypes(group);
  return (
    <div className="space-y-2 text-sm">
      {choices.length > 0 && (
        <label className="block text-xs font-medium text-muted-foreground">
          Specific issue (optional)
          <select value={value} onChange={event => onChange(event.target.value)}
            className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground">
            <option value={group}>{group} · General</option>
            {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
          </select>
        </label>
      )}
      <p id="report-prompt" aria-live="polite">{reportPrompt(value)}</p>
    </div>
  );
}
