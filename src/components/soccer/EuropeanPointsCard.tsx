import { useState } from 'react';
import type { ClubPoints, StagePoints } from '@/lib/soccerEuropeanPoints';

const names: Record<StagePoints['stage'], string> = {
  md: 'Group stage', R16: 'Round of 16', QF: 'Quarterfinals', SF: 'Semifinals', F: 'Final',
};

function PointsReport({ row }: { row: ClubPoints }) {
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="font-bold">{row.club}</span>
      <strong className="shrink-0 tabular-nums text-primary">{row.total} pts</strong>
    </div>
    {row.pending && <p>First leg score pending. These points cover confirmed results so far.</p>}
    <div className="space-y-1.5">
      {row.stages.map(stage => <div className="rounded-lg bg-muted/40 p-2" key={stage.stage}>
        <div className="flex justify-between gap-2 font-semibold">
          <span>{names[stage.stage]}</span><span>+{stage.earned + stage.bonus}</span>
        </div>
        <div className="text-muted-foreground">
          {stage.games ? `${stage.wins}W · ${stage.draws}D · ${stage.games - stage.wins - stage.draws}L` : 'Through to this round'}
          {' · '}{stage.earned} from matches · {stage.bonus} bonus
        </div>
      </div>)}
    </div>
    <p className="tabular-nums">{row.earned} from matches + {row.bonus} in bonuses = {row.total} points</p>
  </div>;
}

/** Live or archived scores only. A country floor and other tournaments would
 * be needed for an actual five-year ranking. */
export function EuropeanPointsCard({ rows, club }: { rows: ClubPoints[]; club: string }) {
  const [selected, select] = useState<string>();
  const initial = rows.find(r => r.club === club) ?? rows[0];
  if (!initial) return null;
  const current = rows.find(r => r.club === selected) ?? initial;
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3 text-left text-xs leading-relaxed text-foreground [overflow-wrap:anywhere]">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">
      Club coefficient points{rows.length === 1 || initial.club === club ? ' · ' + initial.total : ''}
    </summary>
    <div className="space-y-3 pb-3">
      <p>This season in the Champions League. Each win adds two points and each draw adds one. Every leg counts separately. Shootout kicks don’t change the score.</p>
      {rows.length > 1 && <label className="block">
        <span className="font-semibold">Check a club</span>
        <select className="mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-border bg-background px-2 text-sm"
          value={current.club} onChange={e => select(e.currentTarget.value)}>
          {rows.map(row => <option value={row.club} key={row.club}>{row.club} · {row.total} pts</option>)}
        </select>
      </label>}
      <div aria-live="polite"><PointsReport row={current} /></div>
      <p className="text-muted-foreground">Reaching the groups adds four points. You get five for reaching the last 16 and one for each round after that. Qualifiers and other cups aren’t included. The full UEFA ranking covers five seasons.</p>
    </div>
  </details>;
}
