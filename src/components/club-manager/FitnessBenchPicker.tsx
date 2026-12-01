import { useState } from 'react';
import { fitnessBenchPlayers, MATCH_FITNESS_COST, type CareerState } from '@/lib/clubManager';
import { FITNESS_BENCH_THRESHOLDS, fitnessBenchCrossing, type FitnessBenchPlan } from '@/lib/clubManagerFitnessBench';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-xs';
const action = 'min-h-11 min-w-11 rounded-md border border-border px-3 font-semibold disabled:opacity-50';

export function FitnessBenchPicker({ career, plan, onChange }: {
  career: CareerState;
  plan: FitnessBenchPlan | null;
  onChange: (plan: FitnessBenchPlan | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [outId, setOutId] = useState('');
  const [inId, setInId] = useState('');
  const [threshold, setThreshold] = useState<FitnessBenchPlan['threshold']>(70);
  const [decision, setDecision] = useState<FitnessBenchPlan['decision']>('ask');
  const { starters, bench } = open ? fitnessBenchPlayers(career, outId) : { starters: [], bench: [] };
  const starter = starters.find(p => p.id === outId);
  const expected = starter ? fitnessBenchCrossing(starter.fitness, threshold, MATCH_FITNESS_COST) : null;
  const ready = !!starter && bench.some(p => p.id === inId);
  const same = plan?.outId === outId && plan.inId === inId && plan.threshold === threshold && plan.decision === decision;
  const name = (id: string) => career.squad.find(p => p.id === id)?.name ?? 'Unavailable player';
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Fitness substitution</summary>
    {open && <section aria-label="Fitness substitution instructions" className="space-y-3 pb-3 text-left text-xs">
      <p>Pick a starter to rest and a substitute who can play in his position. From 46 to 85 minutes, the coach checks when the starter's estimated fitness reaches your limit.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="min-w-0 font-semibold">Starter to rest
          <select className={field} value={outId} onChange={event => { setOutId(event.target.value); setInId(''); }}>
            <option value="">Choose a starter</option>
            {starters.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · {Math.round(p.fitness)}% fit</option>)}
          </select>
        </label>
        <label className="min-w-0 font-semibold">Substitute to bring on
          <select className={field} value={inId} disabled={outId === ''} onChange={event => setInId(event.target.value)}>
            <option value="">{outId && bench.length === 0 ? 'No eligible substitute' : 'Choose a substitute'}</option>
            {bench.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · {Math.round(p.fitness)}% fit</option>)}
          </select>
        </label>
        <label className="min-w-0 font-semibold">Fitness limit
          <select className={field} value={threshold} onChange={event => setThreshold(Number(event.target.value) as FitnessBenchPlan['threshold'])}>
            {FITNESS_BENCH_THRESHOLDS.map(value => <option key={value} value={value}>{value}%</option>)}
          </select>
        </label>
        <label className="min-w-0 font-semibold">In Play Live
          <select className={field} value={decision} onChange={event => setDecision(event.target.value === 'auto' ? 'auto' : 'ask')}>
            <option value="ask">Pause and ask me</option>
            <option value="auto">Make the change automatically</option>
          </select>
        </label>
      </div>
      {starter && <p>{expected === null ? 'The estimate stays above this limit through 85 minutes.' : `With the current lineup, expect the fitness check at ${expected}'.`}</p>}
      <p className="text-muted-foreground">Quick Sim makes your chosen change if the limit is reached and the substitution is legal.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action + ' bg-primary text-primary-foreground'} disabled={!ready || same}
          onClick={() => onChange({ outId, inId, threshold, decision })}>Set fitness substitution</button>
        {plan && <button type="button" className={action} onClick={() => onChange(null)}>Clear fitness substitution</button>}
      </div>
      <p aria-live="polite" className="font-semibold">{plan ? `Set to bring on ${name(plan.inId)} for ${name(plan.outId)} at ${plan.threshold}%.` : 'No fitness substitution set.'}</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Fitness rule and example</summary>
        <p>The estimate starts with kickoff fitness and falls with time played. If the starter reaches 70% in the second half, the coach checks the bench and the remaining substitutions at that minute. The match report records the decision.</p>
      </details>
    </section>}
  </details>;
}
