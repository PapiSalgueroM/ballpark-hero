import { useEffect, useRef } from 'react';
import type { FitnessBenchTrigger } from '@/lib/clubManagerFitnessBench';

export function FitnessBenchPrompt({ trigger, onApply, onKeep }: {
  trigger: FitnessBenchTrigger;
  onApply: () => void;
  onKeep: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  return <section ref={panel} tabIndex={-1} aria-label="Fitness decision" className="min-w-0 space-y-2 rounded-xl border border-border bg-card p-3 text-left text-sm">
    <h3 className="font-bold">Fitness decision</h3>
    <p><strong>{trigger.minute}' · {trigger.outName}</strong> reached {trigger.estimate}% estimated fitness. Your limit was {trigger.threshold}%.</p>
    <p>Bring on {trigger.inName} now?</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onApply} className="min-h-11 min-w-11 rounded-md bg-primary px-3 font-semibold text-primary-foreground">Make the substitution</button>
      <button type="button" onClick={onKeep} className="min-h-11 min-w-11 rounded-md border border-border px-3 font-semibold">Keep him on</button>
    </div>
  </section>;
}
