import { useEffect, useMemo, useState } from 'react';
import { eventDeal } from '@/lib/careerWorld/agreements';
import { isRace } from '@/lib/careerWorld/garage';
import { PRACTICE_RUNS, practiceTrials, type PracticeReport } from '@/lib/careerWorld/practice';
import type { Plan } from '@/lib/careerWorld/engine';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { label, type Info } from './shared';

type Props = Info & { plan: Plan; pick: (tactic: number) => void };

function Trials({ f, w, plan, pick }: Props) {
  const { prep, unit, choice, promise, reply, peak } = plan;
  // Picking a row only changes which tactic is selected. New preparation,
  // personnel or spending invalidates the comparison before the next paint.
  const input = useMemo(() => ({ f, w, setup: { prep, unit, choice, promise, reply, peak } }),
    [f, w, prep, unit, choice, promise, reply, peak]);
  const [run, setRun] = useState<{ input: typeof input; count: number; rows?: PracticeReport[] | null }>();
  useEffect(() => {
    const trials = practiceTrials(input.f, input.w, input.setup);
    let timer: number;
    function batch() {
      const start = performance.now();
      let step = trials.next();
      while (!step.done && performance.now() - start < 8) step = trials.next();
      if (step.done === true) {
        setRun({ input, count: PRACTICE_RUNS, rows: step.value });
        return;
      }
      setRun({ input, count: step.value });
      timer = window.setTimeout(batch, 0);
    }
    timer = window.setTimeout(batch, 0);
    return () => window.clearTimeout(timer);
  }, [input]);

  const current = run?.input === input ? run : undefined;
  if (current?.rows === null) return <p role="status">No simulation available for this event and budget.</p>;
  if (!current?.rows) return <p role="status">Testing all three plans · {current?.count ?? 0} / {PRACTICE_RUNS}</p>;
  const racing = isRace(w.sport);
  const deal = eventDeal(w.job, w.contract, w.agreement);
  return <>
    <p className="text-xs leading-relaxed text-muted-foreground">
      Each strategy faced the same {PRACTICE_RUNS} scenarios using your current preparation and lineup.
      The band shows the middle half of performance scores. A score of {deal.target} earns the event bonus.
      {racing && ' Wins and points refer to your lead car.'}
    </p>
    <div className="grid gap-2 sm:grid-cols-3" aria-label="Practice results" role="group">
      {current.rows.map(row => {
        const selected = plan.tactic === row.tactic;
        return <div key={row.tactic} className={cn('flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3', selected && 'border-primary bg-primary/5')}>
          <h4 className="break-words text-sm font-semibold">{row.name}</h4>
          <div className="mt-auto">
            <p className="text-xs">Performance <strong className="tabular-nums">{row.performance.toFixed(1)}</strong></p>
            <div aria-hidden="true" className="relative my-2 h-2 rounded-full bg-muted">
              <div className="absolute h-full min-w-px rounded-full bg-primary/60" style={{ left: row.lower + '%', width: (row.upper - row.lower) + '%' }} />
              <div className="absolute -top-1 h-4 w-0.5 bg-foreground" style={{ left: row.performance + '%' }} />
            </div>
            <p className="text-xs text-muted-foreground">Middle 50% · {row.lower}–{row.upper}</p>
          </div>
          <dl className="space-y-1 text-xs tabular-nums">
            <Stat name="Effective OVR" value={row.rating} />
            <Stat name="Wins" value={row.wins + ' / ' + PRACTICE_RUNS} />
            <Stat name="Bonus earned" value={row.bonuses + ' / ' + PRACTICE_RUNS} />
            {f.pointsLabel !== 'Wins' && <Stat name="Avg. points" value={row.points.toFixed(1)} />}
            {racing && w.job === 'manager' && <Stat name="Car 2 avg. points" value={row.partnerPoints.toFixed(1)} />}
          </dl>
          <Button type="button" variant={selected ? 'default' : 'outline'} aria-pressed={selected}
            aria-label={'Use ' + row.name} onClick={() => pick(row.tactic)}>{selected ? 'Selected' : 'Use plan'}</Button>
        </div>;
      })}
    </div>
  </>;
}

function Stat({ name, value }: { name: string; value: string | number }) {
  return <div className="flex flex-wrap justify-between gap-x-1"><dt>{name}</dt><dd className="font-semibold">{value}</dd></div>;
}

export function PracticeRoom(props: Props) {
  const [open, setOpen] = useState(false);
  return <section className="space-y-3 rounded-xl border bg-secondary/25 p-3 text-sm" aria-label="Practice room">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className={label}>Practice room</h3>
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Close comparison' : 'Compare strategies'}
      </Button>
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">Try the full event with each strategy for free. Practice uses separate draws and leaves your save unchanged. Results can vary on the day.</p>
    {open && <Trials {...props} />}
  </section>;
}
