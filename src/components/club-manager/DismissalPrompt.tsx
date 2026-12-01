import { useEffect, useRef } from 'react';
import { minuteLabel, type CareerState } from '@/lib/clubManager';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';
import { MadeUpTag } from './SquadScreen';

export function DismissalPrompt({ career, plan, red, onApply, onStandDown }: {
  career: CareerState;
  plan: DismissalPlan;
  red: { name: string; id?: string; minute: number; plus?: number };
  onApply: () => void;
  onStandDown: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  const player = (id: string) => {
    const p = career.squad.find(p => p.id === id);
    return p ? <>{p.name}{p.generated && <MadeUpTag className="ml-1" />}</> : 'the unavailable player';
  };
  const redPlayer = career.squad.find(p => p.id === red.id);
  return <section ref={panel} tabIndex={-1} aria-label="Red-card decision" className="min-w-0 space-y-2 rounded-xl border border-red-500/50 bg-card p-3 text-left text-sm">
    <h3 className="font-bold">Red-card decision</h3>
    <p><strong>{minuteLabel(red)} · {red.name}{redPlayer?.generated && <MadeUpTag className="ml-1" />}</strong> has been sent off.</p>
    <p>{plan.mode === 'rebuild' ? <>Bring on {player(plan.defenderId)} for {player(plan.outletId)} and switch to 4-4-1?</> :
      <>Keep {player(plan.outletId)} high in a 3-4-2 and save the substitution?</>}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onApply} className="min-h-11 min-w-11 rounded-md bg-primary px-3 font-semibold text-primary-foreground">Use the response</button>
      <button type="button" onClick={onStandDown} className="min-h-11 min-w-11 rounded-md border border-border px-3 font-semibold">Stand down</button>
    </div>
  </section>;
}
