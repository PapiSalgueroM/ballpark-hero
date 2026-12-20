import { CATEGORIES } from '@/data/gameRegistry';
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
