import { useState } from 'react';
import { cn } from '@/lib/utils';
import { lastShortTurnaroundRecovery, SHORT_TURNAROUND_MAX_DAYS, type CareerState } from '@/lib/clubManager';
import { shortDate } from '@/lib/calDate';

export function ShortTurnaround({ career, onSet }: {
  career: CareerState;
  onSet: (enabled: boolean) => boolean | void;
}) {
  const [failed, setFailed] = useState(false);
  const enabled = career.training?.shortTurnaround === 'light';
  const unsupported = career.training?.shortTurnaround !== undefined && !enabled;
  const last = lastShortTurnaroundRecovery(career);
  const closed = !!(career.live || career.retired || career.sacked || career.wilderness
    || career.pendingSummary || career.week >= career.calendar.length);
  return <div className="mt-3 border-t border-border pt-3 text-xs">
    <button type="button" aria-pressed={enabled} disabled={unsupported || closed}
      onClick={() => setFailed(onSet(!enabled) === false)}
      data-cm-short-turnaround={enabled ? 'light' : 'off'}
      className={cn('flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left font-semibold disabled:opacity-50',
        enabled ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/40')}>
      <span>Light training for short turnarounds</span><span aria-hidden="true">{enabled ? 'On' : 'Off'}</span>
    </button>
    <p className="mt-1.5 text-muted-foreground">
      Use Light when confirmed matches are {SHORT_TURNAROUND_MAX_DAYS} days apart or less. A paid session counts as Light for development. One-player orders still apply.
    </p>
    {failed && <p role="alert" className="mt-1 text-amber-400">Couldn’t save that change. Check your active career and try again.</p>}
    {unsupported && <p className="mt-1 text-amber-400">This saved setting uses a different format. It has been kept as it was.</p>}
    {last && <p className="mt-1" data-cm-short-turnaround-last={last.active ? 'active' : 'history'}>
      {last.active ? 'Light recovery in use' : 'Last used Light recovery'} · {last.fromOpponent} to {last.opponent} · {shortDate(last.start)} to {shortDate(last.finish)}
    </p>}
  </div>;
}
