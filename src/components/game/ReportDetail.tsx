import { CATEGORIES } from '@/data/gameRegistry';
import { reportFrequencies, reportGroup, reportPrompt, reportSubtypes, supportsReportSteps, type ReportStepsDraft } from '@/lib/reportReasons';
import { ListOrdered, Minus, Plus } from 'lucide-react';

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

export function ReportSteps({ reason, value, onChange }: {
  reason: string; value: ReportStepsDraft; onChange: (next: ReportStepsDraft) => void;
}) {
  if (!supportsReportSteps(reason)) return null;
  const field = 'mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary';
  return <div className="grid grid-cols-1 rounded-xl border border-border bg-card">
    <button type="button" aria-expanded={value.include}
      className="flex min-h-11 items-center gap-2 px-3 py-2 text-left text-sm font-medium text-foreground"
      onClick={() => onChange({ ...value, include: !value.include })}>
      <ListOrdered className="h-4 w-4 shrink-0 text-primary" aria-hidden />
      {value.include ? 'Exclude steps from report' : 'Add steps to reproduce'}
      {value.include ? <Minus className="ml-auto h-4 w-4" aria-hidden /> : <Plus className="ml-auto h-4 w-4" aria-hidden />}
    </button>
    {value.include && <div className="space-y-3 px-3 pb-3 text-xs">
      <p className="text-muted-foreground">Optional. These answers are part of your message, even with game and browser details off.</p>
      <label className="block font-medium">Steps to reproduce
        <textarea rows={3} maxLength={800} value={value.steps} className={field}
          placeholder="Start with the screen you opened. List what you did in order."
          onChange={e => onChange({ ...value, steps: e.target.value })} />
      </label>
      <label className="block font-medium">Expected result
        <textarea rows={2} maxLength={400} value={value.expected} className={field}
          placeholder="What should have happened?"
          onChange={e => onChange({ ...value, expected: e.target.value })} />
      </label>
      <label className="block font-medium">How often does it happen?
        <select value={value.frequency} className={field + ' min-h-11'}
          onChange={e => onChange({ ...value, frequency: e.target.value })}>
          <option value="">Not sure</option>
          {reportFrequencies.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
    </div>}
  </div>;
}

export function ReportAttachments({ checked, onChange, pending }: {
  checked: boolean; onChange: (next: boolean) => void; pending: boolean;
}) {
  return <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border p-3 text-sm">
    <input type="checkbox" checked={checked} disabled={pending} className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
      onChange={event => onChange(event.currentTarget.checked)} />
    <span>Include game and browser details
      <span className="mt-1 block text-xs text-muted-foreground">{checked
        ? 'Helps reproduce the problem. May include game progress, browser, screen size, language, time zone and error location.'
        : 'Only your report, category, page, time and report button will be sent.'}</span>
    </span>
  </label>;
}

const direct = [
  ['/football-timeline', 'Football Timeline'], ['/guess-nfl-team', 'Guess the NFL Team'],
  ['/higher-lower-transfers', 'Higher or Lower Transfers'], ['/pack-battle', 'Pack Battle'],
  ['/shirt-number', 'Shirt Number'],
] as const;

export function ReportGamePicker({ value, onChange, pending }: {
  value: string; onChange: (game: string) => void; pending: boolean;
}) {
  return <label className="block text-xs font-medium text-muted-foreground">
    Affected game
    <select aria-label="Affected game" value={value} disabled={pending} onChange={event => onChange(event.currentTarget.value)}
      className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground">
      <option value="">This page or the website</option>
      {CATEGORIES.map(category => <optgroup key={category.title} label={category.title}>
        {category.games.map(game => <option key={game.path} value={game.path.slice(1)}>{game.label}</option>)}
      </optgroup>)}
      <optgroup label="Other games">
        {direct.map(([path, name]) => <option key={path} value={path.slice(1)}>{name}</option>)}
      </optgroup>
    </select>
    {value && window.location.pathname.replace(/\/$/, '') !== '/' + value && (
      <span className="mt-1 block">Only browser details are available for a game on another page.</span>
    )}
  </label>;
}
