import { useState } from 'react';
import { recordedSeasons, teamStats } from '@/lib/careerWorld/teamStats';
import { type Info, label, Metric, panel, signed, subtle, title } from './shared';

export function TeamStats({ w, f }: Info) {
  const [year, setYear] = useState(w.season);
  const [split, setSplit] = useState('');
  const seasons = recordedSeasons(w);
  const games = seasons.filter(s => !year || s.season === year).flatMap(s => s.events);
  const athlete = w.job === 'athlete';
  const splits = athlete ? ['Starter', 'Rotation', 'Reserve'] : f.roles;
  const stats = teamStats(games.filter(e => !split || split === (athlete ? e.assignment : e.role)));
  const control = 'mt-1 block min-h-11 w-full rounded-md border bg-background px-2 text-base font-normal';
  return <section className={panel + ' space-y-4'}>
    <header className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <h2 className={title + ' sm:col-span-2 lg:col-span-1'}>{athlete ? 'Player statistics' : 'Team statistics'}</h2>
      <label className="min-w-0 text-sm font-semibold">Period
        <select className={control} value={year} onChange={e => setYear(Number(e.target.value))}>
          <option value={0}>Entire career</option>
          {seasons.slice().reverse().map(s => <option key={s.season} value={s.season}>Season {s.season} · {s.team}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold">{athlete ? 'Assignment' : 'Starting unit'}
        <select className={control} value={split} onChange={e => setSplit(e.target.value)}>
          <option value="">All games</option>
          {splits.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    </header>
    <div aria-live="polite" className="space-y-4">
      {!stats.games ? <p className={subtle}>No recorded games for this selection.</p> : <>
        <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Metric name="Games" value={stats.games} />
          <Metric name="Wins / losses / draws" value={[stats.wins, stats.losses, stats.draws].join(' / ')} />
          <Metric name="Point difference" value={signed(stats.scored - stats.allowed)} />
          <Metric name="Avg. performance" value={stats.grade} />
        </dl>
        <p className={subtle}>Each row counts only games that tracked that stat. Rates use all recorded attempts. High shows the best single-game total.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {stats.rows.map(row => <section key={row.label} className="rounded-xl border p-3">
            <h3 className="text-sm font-semibold">{row.label}</h3>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <strong className="font-display text-2xl tabular-nums text-primary">{row.total}</strong>
              <span className="text-sm font-semibold">{row.average}{row.high !== null && ' per game'}</span>
            </div>
            <p className={subtle}>{row.games} {row.games === 1 ? 'game' : 'games'}{row.high !== null && ' · High ' + row.high}</p>
          </section>)}
        </div>
        {stats.best && <div className="space-y-1 border-t pt-3">
          <p className={label}>Highest performance · {stats.best.performance}/100</p>
          <p className="font-semibold">{stats.best.headline}</p>
          <p className={subtle}>{stats.best.prep} · {stats.best.plan} · {stats.best.role}</p>
        </div>}
      </>}
    </div>
  </section>;
}
