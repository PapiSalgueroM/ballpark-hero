import { rival } from '@/lib/careerWorld/mma';
import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { previewPlan } from '@/lib/careerWorld/engine';
import { singlesDraw } from '@/lib/careerWorld/tourTennis';
import { qualifyingField } from '@/lib/careerWorld/tourAthletics';
import { golfPar, holeConditions } from '@/lib/careerWorld/tourGolf';
import { stageName, stagePlans, type TourStage } from '@/lib/careerWorld/tourRounds';
import { type Info, type Screen, label, money, panel, Pick, subtle, title } from './shared';

function Scorecard({ holes }: { holes: number[] }) {
  return <div className="grid gap-3 lg:grid-cols-2">
    {[0, 9].map(start => <div key={start} className="min-w-0">
      <table className="w-full table-fixed text-center text-xs tabular-nums">
        <caption className="mb-1 text-left font-bold">{start ? 'Back nine' : 'Front nine'}</caption>
        <thead><tr><th className="w-10 py-1.5 text-left font-medium text-muted-foreground">Hole</th>
          {holes.slice(start, start + 9).map((_, i) => <th key={i} scope="col">{start + i + 1}</th>)}</tr></thead>
        <tbody>
          <tr className="bg-secondary/60"><th scope="row" className="py-1.5 text-left font-medium">Par</th>
            {golfPar.slice(start, start + 9).map((p, i) => <td key={i}>{p}</td>)}</tr>
          <tr><th scope="row" className="py-1.5 text-left font-medium">Score</th>
            {holes.slice(start, start + 9).map((strokes, i) => {
              const diff = strokes - golfPar[start + i];
              return <td key={i} className={cn('font-bold', diff < 0 && 'bg-primary/15 text-primary', diff > 0 && 'bg-destructive/15 underline')}>{strokes}</td>;
            })}</tr>
        </tbody>
      </table>
    </div>)}
  </div>;
}

function StageCard({ f, w, stage, index }: Info & { stage: TourStage; index: number }) {
  return <section className="min-w-0 space-y-3">
    <div>
      <p className={label}>{stage.title} · {stagePlans(f, w.job, index)[stage.tactic].name}</p>
      <h3 className="mt-1 font-display text-lg font-bold">{stage.summary}</h3>
    </div>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {stage.stats.map(s => <div key={s.label} className="rounded-lg bg-secondary/70 px-2.5 py-2">
        <dt className="text-xs text-muted-foreground">{s.label}</dt>
        <dd className="mt-0.5 text-sm font-bold tabular-nums">{s.value}</dd>
      </div>)}
    </dl>
    {stage.holes && <Scorecard holes={stage.holes} />}
    <details className="text-sm">
      <summary className="cursor-pointer py-1 font-semibold text-primary">
        {f.id === 'tennis' ? 'Draw results' : f.id === 'golf' ? 'Round leaderboard' : f.id === 'mma' ? 'Corner notes' : 'Field results'}
      </summary>
      <ul className="mt-1 divide-y">{stage.field.map((row, i) => <li key={i} className="py-2 tabular-nums">{row}</li>)}</ul>
    </details>
  </section>;
}

export function StageLog({ f, w, stages }: Info & { stages: TourStage[] }) {
  return <details className="border-t text-sm">
    <summary className="cursor-pointer pt-3 font-semibold text-primary">
      {f.id === 'tennis' ? 'Match breakdown' : f.id === 'golf' ? 'Round scorecards' : f.id === 'mma' ? 'Bout breakdown' : 'Meet breakdown'}
    </summary>
    <div className="mt-3 space-y-3 divide-y">{stages.map((stage, i) =>
      <div key={i} className="pt-3"><StageCard w={w} f={f} stage={stage} index={i} /></div>)}</div>
  </details>;
}

export function TourDesk({ w, f, send }: Screen) {
  const { stages, plan } = w.live!;
  const played = stages.length;
  const last = stages[played - 1];
  const [tactic, setTactic] = useState(f.id === 'mma' ? 2 : last.tactic);
  const quote = previewPlan(w, plan)!;
  const next = stageName(f.id, played, w.role);
  const final = f.id === 'athletics' || (f.id === 'golf' ? played === 3 : played === 2);
  const advance = (finish: boolean) => send({ type: 'continueTour', played, season: w.season, round: w.events.length, tactic, finish });
  return <div className="space-y-4">
    <header className={panel + ' space-y-1'}>
      <p className={label}>Season {w.season} · Event {w.events.length + 1} of {f.calendar.length} · In progress</p>
      <h2 className="font-display text-2xl font-bold">{f.calendar[w.events.length]}</h2>
      <p className={subtle}>{w.field[0].name} · {w.role} · {quote.effective.rating} OVR · {quote.energy} energy</p>
    </header>
    <div className={panel + ' space-y-3'}>
      <StageCard f={f} w={w} stage={last} index={played - 1} />
      {played > 1 && <details className="border-t text-sm">
        <summary className="cursor-pointer pt-3 font-semibold">Earlier rounds</summary>
        {stages.slice(0, -1).map((stage, i) => <div key={i} className="mt-4"><StageCard w={w} f={f} stage={stage} index={i} /></div>)}
      </details>}
    </div>
    <section className={panel + ' space-y-4 border-primary/40'}>
      <div>
        <p className={label}>Up next</p>
        <h2 className={title + ' mt-1'}>{next}</h2>
        <p className="mt-2 text-sm font-medium">{last.next}</p>
        {f.id === 'mma' && <p className={subtle}>The first number is yours. Spending more than your remaining reserve reduces your round performance.</p>}
        {f.id === 'athletics' && <p className={subtle}>Your recovery in the final depends on both your qualifying and final plans.</p>}
      </div>
      <Pick group="nextTactic" legend={w.job === 'manager' ? 'Management plan' : 'Competition strategy'}
        options={stagePlans(f, w.job, played)} selected={tactic} onPick={setTactic} />
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-12 flex-1" onClick={() => advance(false)}>Play {next.toLowerCase()} <ArrowRight /></Button>
        {!final && <Button className="min-h-12 flex-1" variant="outline" onClick={() => advance(true)}>Finish with this plan</Button>}
      </div>
      <p className={subtle + ' flex items-start gap-2'}><CheckCircle2 size={16} className="mt-1 shrink-0 text-primary" />
        <span>Completed rounds are saved. Preparation and decisions are locked. Funds, XP and standings update once at the end.</span>
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer py-1 font-semibold">Event decisions and rules</summary>
        <p className="mt-2">{quote.a.title} · {quote.b.title} · {money(quote.cost)} net before event pay{quote.peak !== null && ' · ' + f.traits[quote.peak]}</p>
        {quote.life.memory && <p className="mt-2">{quote.life.memory.name} · {quote.life.memory.activity}</p>}
        <p className={subtle + ' mt-2'}>{f.rules}</p>
      </details>
    </section>
  </div>;
}

export function TourPreview({ f, w }: Info) {
  if (f.id === 'mma') {
    const foe = w.field[rival(w.events.length)];
    return <details className="rounded-xl border bg-secondary/30 px-3 text-sm">
      <summary className="cursor-pointer py-3 font-semibold text-primary">Opponent report</summary>
      <h3 className={title}>{foe.name}</h3>
      <p className={subtle}>{foe.team} · {foe.wins} wins from {foe.starts} bouts · {foe.log[0] ?? 0} stoppage wins</p>
      <dl className="mt-3 divide-y">
        {f.skills.map((name, i) => <div className="flex justify-between gap-3 py-2" key={name}>
          <dt>Round {i + 1} · {name}</dt>
          <dd className="font-semibold">{w.field[0].skills[i]} vs {foe.skills[i]}</dd>
        </div>)}
      </dl>
      <p className={subtle + ' pb-3'}>Your base skills appear first. Each bout starts with 100 reserve. The opening plans cost 36, 18 or 28 respectively. Adjust between rounds to manage your reserve.</p>
    </details>;
  }
  const golf = f.id === 'golf', tennis = f.id === 'tennis', jump = w.role === 'Long jump';
  const draw = tennis ? singlesDraw(w.field) : [];
  const entries = !tennis && !golf ? qualifyingField(w.field) : [];
  const myHeat = entries.find(e => e.player.id === 0)?.heat;
  return <details className="mt-3 rounded-xl border bg-secondary/30 px-3 text-sm">
    <summary className="cursor-pointer py-3 font-semibold text-primary">
      {golf ? 'Course guide' : tennis ? 'Singles draw' : jump ? 'Jump field' : 'Heat assignments'}
    </summary>
    {golf ? <div className="space-y-2 pb-3">
      <p className={subtle}>Exposed holes face the full wind. Guarded targets increase the penalty risk.</p>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
        {golfPar.map((par, i) => {
          const { exposed, guarded } = holeConditions(i, w.events.length);
          return <div key={i} className="rounded-lg bg-background p-2 text-xs">
            <strong>#{i + 1} · Par {par}</strong>
            <p className="mt-1 text-muted-foreground">{exposed ? 'Exposed' : 'Sheltered'} · {guarded ? 'Guarded' : 'Open'}</p>
          </div>;
        })}
      </div>
    </div> : tennis ? <div className="grid gap-2 pb-3 sm:grid-cols-2">
      {[0, 2, 4, 6].map(i => <section key={i} className="rounded-lg bg-background p-2">
        <p className={label}>Quarterfinal {1 + i / 2}</p>
        {draw.slice(i, i + 2).map(({ player, seed }) => <div key={seed} className="mt-2">
          <strong className={cn(!player.id && 'text-primary')}>#{seed} · {player.name}</strong>
          <p className="text-xs text-muted-foreground">{f.skills.map((name, j) => name + ' ' + player.skills[j]).join(' · ')}</p>
        </div>)}
      </section>)}
    </div> : <div className="space-y-2 pb-3">
      <p className={subtle}>{jump ? 'The top eight after three jumps get three more attempts.' : 'You are in heat ' + myHeat + '. Top three per heat plus the fastest remaining times advance.'}</p>
      <ul className="divide-y">{entries.map(({ player, heat }) => <li key={player.id} className={cn('flex justify-between gap-2 py-2', player.id === 0 && 'font-bold text-primary')}>
        <span>{!jump && 'H' + heat + ' · '}{player.name}</span><span className="shrink-0">{player.rating} OVR</span>
      </li>)}</ul>
    </div>}
  </details>;
}
