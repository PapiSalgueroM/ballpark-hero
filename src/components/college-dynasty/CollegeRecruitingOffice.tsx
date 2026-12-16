import { useState } from 'react';
import { CollegeRecruitingTrail, type CollegeRecruitingTrailProps } from './CollegeRecruitingTrail';
import { portalRisk, type RecruitingSport, type RosterMan, type TrailAction } from '@/lib/collegeRecruiting';
import type { CollegeRecruitingCycle } from '@/lib/collegeRecruitingCycle';

const actionStyle = 'min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50';

interface Props {
  cycle: CollegeRecruitingCycle;
  sport: RecruitingSport;
  roster: RosterMan[];
  schoolName: (id: string) => string;
  trait?: CollegeRecruitingTrailProps['trait'];
  onAdvance: (actions: TrailAction[]) => Promise<boolean>;
  onOpenPortal: (keep: string[]) => Promise<boolean>;
  onFinish: () => Promise<boolean>;
  error: string;
  retryPending: boolean;
}

export default function CollegeRecruitingOffice({ cycle, sport, roster, schoolName, trait, onAdvance, onOpenPortal, onFinish, error, retryPending }: Props) {
  const [retention, setRetention] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const trail = cycle.portal ?? cycle.highSchool;
  const disabled = busy || retryPending;
  const names = (ids: string[]) => ids.map(id => roster.find(player => player.id === id)?.name).filter(Boolean).join(', ');

  const submit = async (action: () => Promise<boolean>) => {
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <CollegeRecruitingTrail key={trail.phase} trail={trail} schoolName={schoolName} result={cycle.lastWeek} trait={trait} onAdvance={onAdvance} disabled={disabled} />
      {error && <p role="alert" className="rounded-lg border border-destructive/50 p-3 text-sm">{error}</p>}
      {cycle.portal && (cycle.lost.length > 0 || cycle.retained.length > 0) && (
        <div className="space-y-1 rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
          {cycle.retained.length > 0 && <p>{names(cycle.retained)} agreed to stay.</p>}
          {cycle.lost.length > 0 && <p>{names(cycle.lost)} entered the portal.</p>}
        </div>
      )}
      {cycle.highSchool.done && !cycle.portal && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-3">
          <fieldset>
            <legend className="text-sm font-semibold">Retention meetings</legend>
            <p className="mb-2 text-xs text-muted-foreground">Meet up to {sport.retainSlots} players before the portal opens. Players you meet agree to stay.</p>
            <div className="max-h-52 overflow-y-auto">
              {roster.filter(player => portalRisk(player, sport) > 0).map(player => (
                <label key={player.id} className="flex min-h-11 items-center gap-2 border-b border-border/70 text-sm">
                  <input type="checkbox" checked={retention.includes(player.id)} disabled={disabled || (!retention.includes(player.id) && retention.length >= sport.retainSlots)}
                    onChange={event => setRetention(event.target.checked ? [...retention, player.id] : retention.filter(id => id !== player.id))} />
                  <span>{player.name} · {player.pos} · {Math.round(100 * portalRisk(player, sport))}% chance to leave</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="button" className={actionStyle} disabled={disabled} onClick={() => void submit(() => onOpenPortal(retention))}>Open transfer portal</button>
        </div>
      )}
      {cycle.portal?.done && <button type="button" className={actionStyle} disabled={disabled} onClick={() => void submit(onFinish)}>Start next season</button>}
    </div>
  );
}
