import { useId, useState } from 'react';
import { dismissalPlanPlayers, type CareerState } from '@/lib/clubManager';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-xs';
const action = 'min-h-11 min-w-11 rounded-md border border-border px-3 font-semibold disabled:opacity-50';

export function DismissalPlanPicker({ career, plan, onChange }: {
  career: CareerState;
  plan: DismissalPlan | null;
  onChange: (plan: DismissalPlan | null) => void;
}) {
  const radios = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DismissalPlan['mode']>('rebuild');
  const [decision, setDecision] = useState<DismissalPlan['decision']>('ask');
  const [outletId, setOutlet] = useState('');
  const [defenderId, setDefender] = useState('');
  const { outlets, defenders } = open ? dismissalPlanPlayers(career) : { outlets: [], defenders: [] };
  const outlet = outlets.find(p => p.id === outletId);
  const defender = defenders.find(p => p.id === defenderId);
  const ready = !!outlet && (mode === 'outlet' || !!defender);
  const same = plan?.mode === mode && plan.outletId === outletId && plan.decision === decision
    && (plan.mode === 'outlet' || plan.defenderId === defenderId);
  const named = (id: string) => {
    const player = career.squad.find(p => p.id === id);
    return player ? player.name + (player.generated ? ' (generated)' : '') : 'Unavailable player';
  };
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Red-card response</summary>
    {open && <section aria-label="Red-card instructions" className="space-y-3 pb-3 text-left text-xs">
      <p>Plan for your team’s first red. You can rebuild with a defender or keep an attacker high with ten players.</p>
      <fieldset className="min-w-0">
        <legend className="font-semibold">Response</legend>
        {(['rebuild', 'outlet'] as const).map(choice => <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 border-b border-border/50">
          <input type="radio" name={radios} checked={mode === choice} onChange={() => setMode(choice)} />
          {choice === 'rebuild' ? 'Bring on a defender' : 'Keep an outlet high'}
        </label>)}
      </fieldset>
      <p className="text-muted-foreground">{mode === 'rebuild'
        ? 'Switch to 4-4-1. The defender replaces your named attacker and uses a substitution.'
        : 'Switch to 3-4-2. Your named attacker stays high and you keep the substitution.'}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="min-w-0 font-semibold">{mode === 'rebuild' ? 'Attacker to take off' : 'Attacker to keep high'}
          <select className={field} value={outlet?.id ?? ''} onChange={e => setOutlet(e.target.value)}>
            <option value="">{outlets.length ? 'Choose a starter' : 'No eligible starter'}</option>
            {outlets.map(p => <option key={p.id} value={p.id}>{named(p.id)} · {p.position}</option>)}
          </select>
        </label>
        {mode === 'rebuild' && <label className="min-w-0 font-semibold">Defender to bring on
          <select className={field} value={defender?.id ?? ''} onChange={e => setDefender(e.target.value)}>
            <option value="">{defenders.length ? 'Choose a substitute' : 'No eligible defender'}</option>
            {defenders.map(p => <option key={p.id} value={p.id}>{named(p.id)} · {p.position}</option>)}
          </select>
        </label>}
      </div>
      <label className="block font-semibold">In Play Live
        <select className={field} value={decision} onChange={e => setDecision(e.target.value === 'auto' ? 'auto' : 'ask')}>
          <option value="ask">Pause and ask me</option><option value="auto">Use my response automatically</option>
        </select>
      </label>
      <p className="text-muted-foreground">Quick Sim always uses your selected response automatically if the change is legal.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action + ' bg-primary text-primary-foreground'} disabled={!ready || same}
          onClick={() => onChange(mode === 'rebuild' ? { mode, decision, outletId, defenderId } : { mode, decision, outletId })}>Set red-card response</button>
        {plan && <button type="button" className={action} onClick={() => onChange(null)}>Clear response</button>}
      </div>
      <p aria-live="polite" className="font-semibold">{plan ? plan.mode === 'rebuild'
        ? `Set to bring on ${named(plan.defenderId)} for ${named(plan.outletId)}.`
        : `Set to keep ${named(plan.outletId)} high.` : 'No response set for kickoff.'}</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Red-card rules and example</summary>
        <p>For example, if your centre-back sees red, take off a forward to bring on a defender who is at least 80% fit and eligible for this match. You still play with ten. A red for your goalkeeper needs a separate change. The report tells you if a player or substitution was unavailable.</p>
      </details>
    </section>}
  </details>;
}
