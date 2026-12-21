import { useState } from 'react';
import { Timer, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { endOfSeason, eventContext, previewPlan, type Plan, type World } from '@/lib/careerWorld/engine';
import { calls, emptyGarage, projectQuote, projects, secondCall, setups, teammateRecord } from '@/lib/careerWorld/garage';
import { garagePreview } from '@/lib/careerWorld/racing';
import { recordedSeasons } from '@/lib/careerWorld/teamStats';
import { cn } from '@/lib/utils';
import { type Info, type Screen, label, Metric, money, panel, signed, subtle, title } from './shared';

const select = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border bg-background px-2 text-base font-normal';
type Weekend = Info & { plan: Plan };

export function StrategySummary({ f, w, plan }: Weekend) {
  const garage = w.garage ?? emptyGarage();
  const other = secondCall(f.id, plan.tactic, garage);
  const manager = w.job === 'manager';
  const strategies = calls(f.id);
  const project = garage.project;
  return <div className="space-y-1.5 rounded-lg bg-secondary/60 p-3 text-sm" aria-live="polite">
    <p className={label}>Garage · {w.field[0].team}</p>
    <p><strong>{w.field[0].name}</strong> · {setups[garage.setup[0]].name} · {strategies[plan.tactic]}</p>
    {manager && <p><strong>{w.field[1].name}</strong> · {setups[garage.setup[1]].name} · {strategies[other]}{garage.secondCall !== null && ' · Manual call'}</p>}
    {manager && f.id === 'f1' && plan.tactic === other && <p>Both cars target the same window. The second arrival may queue.</p>}
    {manager && f.id === 'nascar' && plan.tactic === 2 && other === 2 && <p>Running together can earn a tow and exposes both cars to the same incident.</p>}
    {project && <p>{projects(f.id)[project.index]} arrives for {f.calendar[project.ready]}.</p>}
    <p className={subtle}>Change setup and development in Garage. Your choices apply to quick sim too.</p>
  </div>;
}

export function GarageDesk({ w, f, plan, send }: Weekend & Screen) {
  const garage = w.garage ?? emptyGarage();
  const manager = w.job === 'manager';
  const names = projects(f.id);
  const pending = garage.project;
  if (endOfSeason(f, w)) return <div className={panel}>
    <h2 className={title}>Final development</h2>
    {names.map((name, i) => <p key={name} className="mt-2 text-sm">{name} · Rank {garage.levels[i]} of 2</p>)}
    <p className={subtle + ' mt-3'}>Open Teammates to compare your two cars across the season.</p>
  </div>;
  const quote = previewPlan(w, plan)!;
  const weekend = garagePreview(f, { ...eventContext(w), field: [quote.effective, w.field[1]] });
  const strategy = calls(f.id);
  const metrics = f.id === 'f1' ? ['Pace', 'Tyre care', 'Racecraft'] : ['Line', 'Tyres / fuel', 'Restarts'];
  return <div className="space-y-4">
    <section className={panel + ' space-y-4'}>
      <header className="space-y-1">
        <p className={label}>{f.calendar[w.events.length]} · {w.field[0].team}</p>
        <h2 className={title}>Race setup</h2>
        <p className="text-sm">{weekend.brief}</p>
        <p className={subtle}>These projections combine event rating, skills, specialty and car development. Setup changes save immediately and stay active until changed or the season ends.</p>
      </header>
      <div className="grid items-start gap-3 md:grid-cols-2">
        {weekend.cars.map((car, i) => {
          const driver = w.field[i];
          const canEdit = manager || i === 0;
          const trim = setups[garage.setup[i]];
          return <section key={driver.id} className={cn('min-w-0 space-y-3 rounded-xl border p-3 sm:p-4', !i && 'border-primary/50 bg-primary/5')}>
            <div>
              <p className={label}>Car {i + 1} · {driver.points} pts</p>
              <h3 className="mt-1 font-display text-lg font-bold">{driver.name}</h3>
            </div>
            <dl aria-live="polite" className="grid grid-cols-3 gap-1.5">
              {[car.pace, car.care, car.craft].map((v, j) => <Metric key={j} name={metrics[j]} value={Math.round(v)} />)}
            </dl>
            {!!car.qualifyingBonus && <p className={subtle}>One-lap specialist · +{car.qualifyingBonus} to qualifying only</p>}
            {canEdit ? <>
              <label className="block text-sm font-semibold">Car {i + 1} setup
                <select className={select} value={garage.setup[i]} onChange={e => send({ type: 'setup', car: i, index: Number(e.target.value) })}>
                  {setups.map((s, j) => <option key={s.name} value={j}>{s.name}</option>)}
                </select>
              </label>
              <p className={subtle}>{trim.effects.map((v, j) => f.skills[j] + ' ' + signed(v)).join(' · ')}</p>
              {!i ? <p className="text-sm">Lead strategy · {strategy[plan.tactic]}. Edit in Next event.</p> :
                <label className="block text-sm font-semibold">Second car strategy
                  <select className={select} value={garage.secondCall ?? ''} onChange={e =>
                    send({ type: 'pit', index: e.target.value === '' ? null : Number(e.target.value) })}>
                    <option value="">Follow team preset</option>
                    {strategy.map((s, j) => <option key={s} value={j}>{s}</option>)}
                  </select>
                  <span className="mt-1 block text-xs font-normal">{garage.secondCall === null
                    ? 'Current call · ' + strategy[secondCall(f.id, plan.tactic, garage)]
                    : 'This call stays fixed when the lead car changes strategy.'}</span>
                </label>}
            </> : <p className={subtle}>Your teammate runs a balanced setup. Their crew picks a strategy based on conditions and championship position.</p>}
          </section>;
        })}
      </div>
    </section>
    <section className={panel + ' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={title}>Team development</h2>
        <p className="text-sm font-semibold text-primary">{manager ? money(w.resources) : w.xp + ' XP'} available</p>
      </div>
      <p className={subtle}>{manager ? 'Fund a project from the team budget.' : 'Spend XP on simulator feedback for your engineers.'} Each rank adds 3 to both cars after two races. Only one project can run at a time. Complete both ranks to retain one next season with this team.</p>
      {pending && <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm font-semibold">
        {names[pending.index]} in progress · First race with upgrade · {f.calendar[pending.ready]}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {names.map((name, i) => {
          const project = projectQuote(w, f, i);
          return <section key={name} className="flex min-w-0 flex-col gap-2 rounded-xl border p-3">
            <p className={label}>Rank {project.rank} / 2</p>
            <h3 className="font-display text-lg font-bold">{name}</h3>
            <p className={subtle}>{f.skills[i]} · {signed(project.rank * 3)} installed</p>
            {!project.reason && <p className="text-sm">Ready for {f.calendar[project.ready]}</p>}
            <Button className="mt-auto" variant="secondary" disabled={!!project.reason} onClick={() => send({ type: 'project', index: i })}>
              {!project.reason && <Wrench />}{project.reason ?? (manager ? 'Fund · ' + money(project.cash) : 'Test · ' + project.xp + ' XP')}
            </Button>
          </section>;
        })}
      </div>
    </section>
  </div>;
}

export function Teammates({ f, w }: Info) {
  const [year, setYear] = useState(w.season);
  const seasons = recordedSeasons(w);
  const season = seasons[year - 1];
  const drivers = year === w.season ? w.field : w.history[year - 1].entries;
  const record = teammateRecord(season.events);
  const rows = [
    ['qualifiedAhead', 'Qualified ahead'], ['classifiedAhead', 'Classified ahead'], ['poles', 'Poles'], ['wins', 'Race wins'],
    ['topFive', 'Top five finishes'], ['retirements', 'Retirements'], ['gain', 'Places gained'], ['points', 'Points earned'],
  ] as const;
  return <section className={panel + ' space-y-4'}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 className={title}>Teammate comparison</h2>
      <label className="min-w-0 text-sm font-semibold">Season
        <select className={select} value={year} onChange={e => setYear(Number(e.target.value))}>
          {seasons.map(s => <option key={s.season} value={s.season}>{s.season} · {s.team}</option>)}
        </select>
      </label>
    </div>
    <p className={subtle}>{record.count} of {season.events.length} completed weekends have two-car reports. Race comparisons use classification including retirements. Places gained counts finishes only. {f.id === 'nascar' ? 'Points include stages and exclude Chase resets.' : 'Points include sprints.'}</p>
    {record.count > 0 && <>
      <table className="w-full table-fixed text-center text-sm tabular-nums">
        <thead><tr className="border-b"><th scope="col" className="w-2/5 py-3 text-left">Record</th>
          {drivers.slice(0, 2).map((d, i) => <th key={i} scope="col" className="px-1">{d.name}</th>)}</tr></thead>
        <tbody>{rows.map(([key, name]) => <tr key={key} className="border-b odd:bg-secondary/40">
          <th scope="row" className="py-3 pl-1 text-left font-medium">{name}</th>
          {record.drivers.map((d, i) => <td key={i} className="font-bold">{key === 'gain' ? signed(d[key]) : d[key]}</td>)}
        </tr>)}</tbody>
      </table>
      <p className={subtle}>Open any weekend in Season log for the two pit calls and individual results.</p>
    </>}
  </section>;
}

export function RaceReport({ event, f, entries }: Pick<Info, 'f'> & { event: World['events'][number]; entries: { name: string }[] }) {
  if (!event.cars) return null;
  return <details className="border-t text-sm">
    <summary className="cursor-pointer pt-3 font-semibold text-primary">Two-car report</summary>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">{event.cars.map((car, i) => <section key={i} className="min-w-0 space-y-2 rounded-lg bg-secondary/50 p-3">
      <p className="flex items-center gap-1.5 font-bold"><Timer size={16} />{entries[i].name}</p>
      <p>Grid P{car.grid} → {event.marks[i]}{car.out ? ' · Out on lap ' + car.out : ''}</p>
      <p>{car.base} race points + {car.bonus} {f.id === 'f1' ? 'sprint' : 'stage'} points</p>
      <p>{setups[car.setup].name} · {calls(f.id)[car.call]}</p>
      <p className={subtle}>{car.attributes.map((v, j) => f.skills[j] + ' ' + v).join(' · ')}</p>
      <p>{car.service}</p>
    </section>)}</div>
  </details>;
}
