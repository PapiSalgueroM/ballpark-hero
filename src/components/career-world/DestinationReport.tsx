import { act, previewPlan, RETRAIN_COST } from '@/lib/careerWorld/engine';
import { bargaining } from '@/lib/careerWorld/agreements';
import { hasSquad, matchGrade } from '@/lib/careerWorld/depth';
import { isRace } from '@/lib/careerWorld/garage';
import { connections } from '@/lib/careerWorld/life';
import { cn } from '@/lib/utils';
import { label, subtle, type Info } from './shared';

interface Props extends Info {
  destination: number;
  position: string;
  onPosition: (position: string) => void;
}

// Preview the real renewal, including rotation, incoming players and the
// user's new teammate. Funding affects cash only, so use the open grant.
export function DestinationReport({ f, w, destination, position, onPosition }: Props) {
  const athlete = w.job === 'athlete';
  const canSwitch = athlete && hasSquad(w);
  const next = act(f, w, { type: 'renew', index: 0, destination: destination || undefined });
  if (next === w) return null;
  const contact = connections(next)[1];
  const power = bargaining(next);
  const car = isRace(w.sport);
  return <section className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4">
    <div aria-live="polite">
      <p className={label}>Season {next.season} preview</p>
      <h4 className="font-display text-xl font-bold">{next.field[0].team}</h4>
      <p className={subtle}>{contact.role} · {contact.name} · {contact.metric} {contact.score}/100</p>
      <p className={subtle}>Bargaining power {power.leverage}/100 · Optional standings target #{power.finish} or higher</p>
    </div>
    {canSwitch && <>
      <div>
        <h4 className="font-semibold">Choose next season’s position</h4>
        <p className={subtle}>Keep your position for free or retrain for {RETRAIN_COST} XP. Projections use your opening technical session and the first life choice. Actual selection depends on your event plan and form.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {f.roles.map(role => {
          const change = role !== w.role;
          const battle = previewPlan({ ...next, role }, { tactic: 0, choice: 0, prep: 0 })!.battle!;
          return <button key={role} type="button" aria-pressed={role === position} disabled={change && w.xp < RETRAIN_COST}
            onClick={() => onPosition(role)} className={cn('rounded-lg border p-3 text-left text-sm enabled:hover:border-primary disabled:opacity-70',
              role === position ? 'border-primary bg-primary/10' : 'bg-card')}>
            <span className="block font-semibold">{role}{!change && ' · Current'}</span>
            <span className="block">{battle.status} · {battle.score} vs {battle.target}</span>
            <span className={subtle}>{battle.rival} · {change ? RETRAIN_COST + ' XP' : 'Free'}</span>
          </button>;
        })}
      </div>
      <p aria-live="polite" className="text-sm font-semibold">Sign as {position} · {w.xp - (position === w.role ? 0 : RETRAIN_COST)} XP left</p>
    </>}
    {next.depth && <>
      <p className="text-sm font-semibold">Opening depth chart</p>
      <ol className="divide-y text-sm">{next.depth.units.map(unit => {
        const lead = unit.players[unit.starter];
        const other = unit.players[1 - unit.starter];
        return <li key={unit.role} className="grid gap-1 py-2 sm:grid-cols-3">
          <strong>{unit.role}</strong><span>{lead.name} · {matchGrade(lead)}</span>
          <span className="text-muted-foreground">Reserve · {other.name} · {matchGrade(other)}</span>
        </li>;
      })}</ol>
      <p className={subtle}>Grades include returning players and replacements. Set starters after signing.</p>
    </>}
    {car && <p className="text-sm">Second driver · {next.field[1].name} · {next.field[1].rating} OVR. Car upgrades carried forward · {next.garage?.levels.reduce((a, b) => a + b, 0) ?? 0} ranks.</p>}
    {!car && !hasSquad(w) && <p className="text-sm">{athlete ? 'Compete as ' : 'Lead '}{next.field[0].name} · {next.field[0].rating} base OVR. Highest rated rival · {next.field.slice(1).sort((a, b) => b.rating - a.rating)[0].name}.</p>}
  </section>;
}
