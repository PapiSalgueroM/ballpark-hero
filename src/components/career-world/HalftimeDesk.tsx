import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { restartPlan, type World } from '@/lib/careerWorld/engine';
import type { Halves, Interval } from '@/lib/careerWorld/halftime';
import { teamManagerRole } from '@/lib/careerWorld/teamSports';
import { label, panel, Pick, subtle, title, type Info, type Screen } from './shared';

function Scoreboard({ half, team }: { half: Interval; team: string }) {
  const margin = half.scores.map(([a, b]) => a - b);
  const lead = Math.max(0, ...margin), deficit = -Math.min(0, ...margin);
  const scale = Math.max(1, lead, deficit);
  const gap = half.us - half.them;
  return <section aria-label="Halftime score" className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 px-4 py-5 text-white sm:px-6">
    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
      <h2 className="flex items-center gap-2 uppercase tracking-widest"><span className="size-2 rounded-full bg-emerald-400" />Halftime</h2>
      <span className="tabular-nums text-slate-200">{!gap ? 'Scores level' : gap > 0 ? 'Leading by ' + gap : 'Trailing by ' + -gap}</span>
    </div>
    <div className="my-4 grid grid-cols-2 divide-x divide-slate-700 text-center">
      {[[team, half.us, half.home], [half.rival, half.them, !half.home]].map(([name, score, home], i) =>
        <div key={i} className="flex min-w-0 flex-col items-center gap-1 px-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-300">{home ? 'Home' : 'Away'}</p>
          <strong className="flex flex-1 items-center font-display text-base leading-tight sm:text-xl">{name}</strong>
          <p className={'font-display text-5xl font-bold tabular-nums sm:text-6xl ' + (i ? 'text-white' : 'text-emerald-300')}>{score}</p>
        </div>)}
    </div>
    <figure className="border-t border-slate-700 pt-3">
      <figcaption className="flex flex-wrap justify-between gap-1 text-xs">
        <span>First-half margin</span>
        <span className="tabular-nums text-slate-300">Biggest lead {lead} · Biggest deficit {deficit}</span>
      </figcaption>
      <svg viewBox="0 0 320 62" className="mt-1 h-14 w-full" preserveAspectRatio="none" role="img"
        aria-label={'Your scoring margin over the half, from the first exchange to the break. ' + margin.join(', ')}>
        <path d="M0 31H320" stroke="#64748b" strokeDasharray="3 2" />
        {margin.map((diff, i) => {
          const height = Math.abs(diff) * 28 / scale;
          const step = 320 / margin.length;
          return <rect key={i} x={step * i + 1} y={diff > 0 ? 31 - height : diff < 0 ? 31 : 30}
            width={step - 2} height={height || 2} rx={1} fill={diff > 0 ? '#6ee7b7' : diff < 0 ? '#fbbf24' : '#94a3b8'} />;
        })}
      </svg>
      <div className="flex justify-between text-xs"><span className="text-emerald-300">Above · Ahead</span><span className="text-amber-300">Below · Behind</span></div>
    </figure>
  </section>;
}

function Box({ half, athlete }: { half: Interval; athlete: boolean }) {
  return <section className={panel}>
    <h3 className={title}>First-half stats</h3>
    <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {[half.stats, half.opposition].map((stats, index) => <div key={index} className="min-w-0">
        <p className={label}>{index ? 'Opponent' : athlete ? 'Your performance' : 'Your team'}</p>
        <dl className="mt-1 divide-y text-sm">
          {stats.map(s => <div key={s.label} className="flex justify-between gap-2 py-1.5">
            <dt className="text-muted-foreground">{s.label}</dt>
            <dd className="font-semibold tabular-nums">{s.value}</dd>
          </div>)}
        </dl>
      </div>)}
    </div>
  </section>;
}

export function HalftimeDesk({ w, f, send }: Screen) {
  const half = w.live!.halftime!;
  const opening = w.live!.plan;
  const coach = w.job === 'manager';
  const [unit, setUnit] = useState(opening.unit ?? w.role);
  const [tactic, setTactic] = useState(opening.tactic);
  const role = coach ? teamManagerRole(f.id, unit) : undefined;
  const call = restartPlan(f, w, tactic, coach ? unit : undefined)!;
  const plans = f.plans[w.job];
  return <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.2fr]">
    <div className="grid min-w-0 gap-4">
      <Scoreboard half={half} team={w.field[0].team} />
      <Box half={half} athlete={!coach} />
    </div>
    <section className={panel + ' space-y-4'}>
      <header className="space-y-1 border-b pb-3">
        <p className={label}>Season {w.season} · {f.calendar[w.events.length]}</p>
        <h2 className={title}>Second-half plan</h2>
        <p className={subtle}>You opened with <strong>{plans[opening.tactic].name}</strong>. Keep the call or adjust for the rest of the game.</p>
      </header>
      <Pick legend={coach ? 'Team tactics' : 'Your approach'} group="restart" options={plans} selected={tactic} onPick={setTactic} />
      {role && <div>
        <label className="text-sm font-semibold">Second-half emphasis
          <select className="my-2 min-h-11 w-full rounded-md border bg-background px-2 text-base font-normal"
            value={unit} onChange={event => setUnit(event.target.value)}>
            {f.roles.map(r => <option value={r} key={r}>{teamManagerRole(f.id, r)?.name}</option>)}
          </select>
        </label>
        <p className={subtle}>{role.description}</p>
      </div>}
      <div aria-live="polite" className="rounded-xl bg-secondary/60 p-3 text-sm">
        <p className="font-bold">{plans[tactic].name} · {call.rating} OVR</p>
        <p className="mt-1">{w.name} · {role?.name ?? w.role}</p>
      </div>
      <Button className="min-h-12 w-full" onClick={() =>
        send({ type: 'finishMatch', season: w.season, round: w.events.length, tactic, unit: coach ? unit : undefined })}>
        Play second half <ArrowRight />
      </Button>
      <p className={subtle}>Your halftime score is saved. Preparation and starters are locked. Pay, XP and standings update at full time.</p>
    </section>
  </div>;
}

export function HalftimeReport({ f, w, report, event }: Info & { report: Halves; event: World['events'][number] }) {
  const { interval, opening, restart } = report;
  const plans = f.plans[w.job];
  const [us, them] = event.marks[0].split(' ')[1].split('-').map(Number);
  const emphasis = (role: string) => w.job === 'manager' ? ' · ' + teamManagerRole(f.id, role)?.name : '';
  return <details className="border-t pt-3 text-sm">
    <summary className="cursor-pointer font-semibold text-primary">Halftime breakdown · {interval.us}–{interval.them}</summary>
    <div className="mt-3 space-y-2">
      <p><strong>First half</strong> · {plans[opening].name}{emphasis(event.role)}</p>
      <p><strong>After halftime</strong> · {us - interval.us}–{them - interval.them} · {plans[restart.tactic].name}{emphasis(restart.role)} · {restart.rating} OVR</p>
      <Box half={interval} athlete={w.job === 'athlete'} />
    </div>
  </details>;
}
