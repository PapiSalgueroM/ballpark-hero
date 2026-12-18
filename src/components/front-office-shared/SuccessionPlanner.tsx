import { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { salarySchedule, type FinderDepthSlots, type FinderPlayer } from '@/lib/tradeFinder';
import type { TargetRow } from '@/lib/tradeTargets';

type Projection = { position: string; years: number };
export const commitment = (p: FinderPlayer) => salarySchedule(p.salary, p.years, p.fifthYearOption?.salary);
export function onBooks(player: FinderPlayer, years: number) {
  return (commitment(player)?.amounts.length ?? 0) > years;
}
const money = (value: number) => '$' + Math.round(value * 100) / 100 + 'M';
const rating = (roster: FinderPlayer[]) => roster.reduce((total, p) => total + p.ovr, 0);

export default function SuccessionPlanner({ mine, rows, slots, season, scout }: {
  mine: readonly FinderPlayer[]; rows: TargetRow[]; slots: FinderDepthSlots; season: number;
  scout: (projection: Projection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [years, setYears] = useState(1);
  const [renew, setRenew] = useState<string[]>([]);
  const [riskOnly, setRiskOnly] = useState(true);
  const retained = (p: FinderPlayer) => onBooks(p, years) || renew.includes(p.id);
  const positions = [...new Set([...mine.map(p => p.pos), ...rows.map(r => r.player.pos)])];
  const groups = open ? positions.map(position => {
    const count = slots[position] ?? 1;
    const players = mine.filter(p => p.pos === position).sort((a, b) => b.ovr - a.ovr);
    const current = players.slice(0, count);
    const future = players.filter(retained).slice(0, count);
    const expiring = players.filter(p => !onBooks(p, years));
    const promoted = future.filter(p => !current.includes(p));
    const targets = rows.filter(r => r.player.pos === position && onBooks(r.player, years));
    return { position, count, current, future, expiring, promoted, options: targets.length,
      openSlots: count - future.length, drop: rating(current) - rating(future) };
  }).sort((a, b) => b.openSlots - a.openSlots || b.drop - a.drop || a.position.localeCompare(b.position)) : [];
  const visible = groups.filter(g => !riskOnly || g.openSlots || g.expiring.length);
  const guaranteed = mine.reduce((sum, p) => sum + (commitment(p)?.amounts[years] ?? 0), 0);
  const extra = mine.filter(p => !onBooks(p, years) && renew.includes(p.id)).reduce((sum, p) => sum + p.salary, 0);
  return <section className="rounded-xl border bg-background px-3">
    <button className="flex min-h-12 w-full items-center gap-2 text-left font-bold" type="button" aria-expanded={open} onClick={() => { setOpen(!open); setRenew([]); }}>
      <CalendarRange size={16} className="text-primary" />Succession planner<span className="ml-auto">{open ? '−' : '+'}</span>
    </button>
    {open && <div className="space-y-3 pb-3">
      <p className="leading-relaxed text-muted-foreground">Project the active roster at today’s ratings. Assume everyone returns healthy. Expiring contracts leave unless you model a renewal. The projection excludes draft picks and future signings.</p>
      <div className="grid grid-cols-2 gap-2">
        {[1, 2].map(n => <button key={n} type="button" aria-pressed={years === n} onClick={() => { setYears(n); setRenew([]); }}
          className={'min-h-11 rounded-lg border font-bold ' + (years === n ? 'border-primary bg-primary/10 text-primary' : 'bg-card')}>{season + n}</button>)}
      </div>
      <div className="space-y-1 rounded-lg bg-secondary/60 p-3 tabular-nums" aria-live="polite">
        <p className="text-sm font-bold">{groups.reduce((sum, g) => sum + g.openSlots, 0)} open core slots</p>
        <p>Active contracts · {money(guaranteed)}</p>
        <p>Modelled renewals · +{money(extra)}</p>
        <p className="font-semibold">Projected pay · {money(guaranteed + extra)}</p>
      </div>
      <p className="text-muted-foreground">Check a player to try a renewal at today’s salary. These estimates leave actual contracts untouched. They reset when you leave the planner or change years.</p>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={riskOnly} onChange={e => setRiskOnly(e.target.checked)} />Only gaps or expiring contracts</label>
      {!visible.length && <p>All core positions have cover.</p>}
      {visible.map(g => <details key={g.position} className="rounded-xl border bg-card px-3">
        <summary className="cursor-pointer py-3 font-semibold">
          {g.position} · {g.future.length}/{g.count} covered{g.drop > 0 ? ' · −' + g.drop + ' core OVR' : ''}
        </summary>
        <div className="space-y-2 pb-3">
          <p>Current core · {g.current.map(p => p.name).join(', ') || 'Vacant'}</p>
          <p>{season + years} · {g.future.map(p => p.name + ' (' + p.ovr + ')').join(', ') || 'Vacant'}</p>
          {g.promoted.length > 0 && <p className="font-semibold text-primary">Next up · {g.promoted.map(p => p.name).join(', ')}</p>}
          {g.expiring.map(p => <label className="flex min-h-11 items-center gap-2 border-t py-2" key={p.id}>
            <input type="checkbox" checked={renew.includes(p.id)} onChange={() => setRenew(renew.includes(p.id) ? renew.filter(id => id !== p.id) : [...renew, p.id])} />
            <span className="min-w-0 break-words">Keep {p.name}<span className="block text-muted-foreground">Age {p.age + years} in {season + years} · {p.ovr} OVR · {money(p.salary)}/yr</span></span>
          </label>)}
          <button type="button" className="min-h-11 w-full rounded-lg bg-primary px-2 font-bold text-primary-foreground disabled:opacity-50"
            disabled={!g.options} onClick={() => scout({ position: g.position, years })}>Scout {g.position} under contract ({g.options})</button>
        </div>
      </details>)}
      {!!renew.length && <button type="button" className="min-h-11 font-semibold text-primary" onClick={() => setRenew([])}>Reset renewals</button>}
    </div>}
  </section>;
}
