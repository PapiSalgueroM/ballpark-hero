import { ShieldAlert } from 'lucide-react';
import { isAvailable, withUpcomingMatchAvailability, type CareerState } from '@/lib/clubManager';
import { majorInjuryLabel, readMatchInjury } from '@/lib/clubManagerInjuries';
import { MONTH_NAMES } from '@/lib/calDate';
import { ReturnToPlayDeskCard } from './ReturnToPlayCard';

function injuryDetail(p: CareerState['squad'][number]) {
  const date = readMatchInjury(p.matchInjury);
  const diagnosis = majorInjuryLabel(p.majorInjury);
  if (!date || !p.matchInjury) {
    return diagnosis ?? `About ${p.injuryWeeks} more week${p.injuryWeeks === 1 ? '' : 's'} out`;
  }
  const { days } = p.matchInjury;
  const back = diagnosis ?? `Due back ${date.d} ${MONTH_NAMES[date.m - 1].slice(0, 3)} ${date.y}`;
  return `${back} · ${days} day${days === 1 ? '' : 's'} out in total`;
}

export default function ClubManagerTreatmentPanel({ career, unavailable, onCommit }: {
  career: CareerState;
  unavailable: CareerState['squad'];
  onCommit: (work: (career: CareerState) => CareerState | null) => boolean;
}) {
  // Use the same preview as Tactics. It stops at a transfer window and
  // leaves the saved squad and the return-to-play plan untouched.
  const preview = withUpcomingMatchAvailability(career);
  const ready = new Set(preview.squad.filter(isAvailable).map(p => p.id));
  return (
    <div className="space-y-3">
      <div className="bg-card border border-border rounded-xl p-3">
        <h3 className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
          <ShieldAlert className="w-3 h-3" /> Treatment room
        </h3>
        {unavailable.length === 0 && <p className="text-xs text-muted-foreground">Everyone is fit and available. Enjoy it while it lasts.</p>}
        <ul className="divide-y divide-border">
          {unavailable.map(p => (
            <li key={p.id} className="py-2 first:pt-1 last:pb-0 text-xs break-words" data-cm-absence={p.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold">{p.name}</span>
                {ready.has(p.id) && <span className="font-semibold text-emerald-600 dark:text-emerald-400">Due back by kickoff</span>}
              </div>
              {p.injuryWeeks > 0 && <p className="mt-0.5 text-muted-foreground">{injuryDetail(p)}</p>}
              {p.suspendedMatches > 0 && <p className="mt-0.5">Banned for {p.suspendedMatches} more {p.suspendedMatches === 1 ? 'match' : 'matches'}</p>}
            </li>
          ))}
        </ul>
      </div>
      <ReturnToPlayDeskCard career={career} onCommit={onCommit} />
    </div>
  );
}
