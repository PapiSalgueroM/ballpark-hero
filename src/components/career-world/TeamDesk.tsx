import { useState } from 'react';
import { Check, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { endOfSeason, previewPlan, type Plan } from '@/lib/careerWorld/engine';
import { isCollege, leaving, matchGrade, prospects, SCOUT_FEE } from '@/lib/careerWorld/depth';
import { label, Metric, money, panel, signed, subtle, title, type Info, type Screen } from './shared';

export function PositionBattle({ f, w, plan }: Info & { plan: Plan }) {
  const quote = previewPlan(w, plan)!;
  const battle = quote.battle;
  if (!battle) return null;
  const closed = endOfSeason(f, w);
  const history = w.events.map((e, i) => ({ ...e, round: f.calendar[i] })).filter(e => e.selection).reverse();
  return <div className="grid items-start gap-4 md:grid-cols-2">
    <section className={panel + ' space-y-4'}>
      <p className={label}>{w.role} · {w.field[0].team}</p>
      <h2 className={title}>{closed ? 'Season complete' : 'Projected role · ' + battle.status}</h2>
      {!closed && <>
        <div className="grid grid-cols-2 gap-2">
          {[[w.name, battle.score], [battle.rival, battle.target]].map(([name, value], i) =>
            <div key={i} className={cn('min-w-0 rounded-xl border p-3', (battle.score >= battle.target) === (i === 0) && 'border-primary bg-primary/10')}>
              <p className="break-words text-sm font-semibold">{name}</p>
              <strong className="font-display text-3xl tabular-nums">{value}</strong>
              <p className={subtle}>{i === 0 ? 'Your score' : 'Start target'}</p>
            </div>)}
        </div>
        <dl className="grid grid-cols-3 gap-2">
          <Metric name="Event OVR" value={quote.effective.rating} />
          <Metric name="Form" value={signed(battle.form)} />
          <Metric name="Trust bonus" value={signed(battle.confidence)} />
        </dl>
        <p className="text-sm font-semibold">{battle.note} Expect {battle.usage * 100}% of a starter’s usual opportunities.</p>
        <p className={subtle}>Change preparation and decisions in Next event to test a different plan. Energy and morale affect event OVR. Form reflects your last three performances. Trust above 50 helps your case and low trust hurts it.</p>
      </>}
      <p className={subtle}>Match the target to start. Within 5 points you join the rotation at 75% usage. Further behind, you play as a reserve at 45%. The actual number of plays depends on the match.</p>
    </section>
    <section className={panel}>
      <h2 className={title}>Selection history</h2>
      <p className={subtle}>{history.filter(e => e.assignment === 'Starter').length} starts in {history.length} recorded selections this season</p>
      {!history.length && <p className="mt-4 text-sm">Play an event to see your assignment and performance here.</p>}
      <ol className="mt-3 divide-y text-sm">{history.map(e => <li key={e.round} className="space-y-1 py-3">
        <p className="font-semibold">{e.round} · {e.performance}/100</p>
        <p>{e.selection}</p>
        <p className={subtle}>{e.stats.slice(0, 3).map(s => s.label + ' ' + s.value).join(' · ')}</p>
      </li>)}</ol>
    </section>
  </div>;
}

export function Squad({ f, w, send, plan }: Screen & { plan: Plan }) {
  const focus = plan.unit ?? w.role;
  const [role, setRole] = useState(focus);
  const [confirm, setConfirm] = useState<number | null>(null);
  const depth = w.depth!;
  const squad = previewPlan(w, plan)!.squad!;
  const closed = endOfSeason(f, w);
  const unit = depth.units.find(row => row.role === role)!;
  const reserve = unit.players[1 - unit.starter];
  const college = isCollege(w);
  const signedPlayer = depth.units.flatMap(row => row.players).find(p => p.id === depth.signing);
  return <div className="space-y-4">
    <section className={panel + ' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={title}>Depth chart</h2>
        {!closed && <p aria-live="polite" className="text-sm font-semibold text-primary">Lineup effect {signed(squad.boost)} OVR · Average grade {squad.average}</p>}
      </div>
      <p className={subtle}>Choose a key position to compare players. The match grade includes fatigue. The average grade counts for 60% of the lineup effect and the starting unit in Next event counts for 40%.</p>
      <div className={cn('grid grid-cols-2 gap-2', depth.units.length === 5 ? 'md:grid-cols-5' : 'md:grid-cols-4')}>
        {depth.units.map(row => {
          const p = row.players[row.starter];
          return <Button key={row.role} variant={role === row.role ? 'default' : 'outline'} aria-pressed={role === row.role}
            className="h-auto min-w-0 flex-col items-start gap-1 whitespace-normal px-2.5 py-3 text-left"
            onClick={() => { setRole(row.role); setConfirm(null); }}>
            <span className="text-xs font-bold">{row.role}</span>
            <span className="font-display text-lg font-bold leading-tight">{matchGrade(p)} · {p.name[0]}. {p.name.split(' ')[1]}</span>
            <span className="text-xs">{p.fitness}% fit{row.role === focus && ' · Focus'}</span>
          </Button>;
        })}
      </div>
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={panel + ' space-y-3'}>
        <p className={label}>{role}</p>
        <h3 className={title}>Starter and reserve</h3>
        {unit.players.map((p, i) => {
          const starter = unit.starter === i;
          return <div key={p.id} className={cn('space-y-2 rounded-xl border p-3', starter && 'border-primary/50 bg-primary/5')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{p.name}</strong>
              <span className="text-sm font-bold text-primary">{matchGrade(p)} match grade</span>
            </div>
            <p className={subtle}>{college ? 'Year ' : 'Age '}{p.year} · {p.starts} starts · {p.fitness}% fit{leaving(w, p) && (college ? ' · Graduating' : ' · Retiring')}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{p.rating} OVR · {p.potential} ceiling</span>
              {starter ? <span className="flex min-h-10 items-center gap-1 font-semibold"><Check size={16} /> Starter</span>
                : !closed && <Button variant="secondary" onClick={() => { setConfirm(null); send({ type: 'squad', task: 'start', role, id: p.id }); }}>
                  Start {p.name}</Button>}
            </div>
          </div>;
        })}
        <p className={subtle}>Starters lose 14 fitness per match. Below 85, each 4 missing points or part thereof costs one grade. Reserves recover 32. Every third start this season adds 1 OVR up to the ceiling.</p>
        <p className={subtle}>{college ? 'Players graduate after year 4.' : 'Players retire after age 34.'} Newcomers fill vacancies for free. Fitness resets next season.</p>
      </section>
      <section className={panel + ' space-y-3'} aria-live="polite">
        <p className={label}>{money(w.resources)} available</p>
        <h3 className={title}>{college ? 'Recruiting board' : 'Scouting board'}</h3>
        {signedPlayer ? <p className="flex items-start gap-2 text-sm"><Users size={18} />{signedPlayer.name} joined this season. You can recruit again next season.</p>
          : closed ? <p className={subtle}>Recruiting has closed for this season.</p> : <>
          <p className={subtle}>Scout to reveal exact ratings and potential. One addition per season across all positions. The listed cost comes from your operating budget. The newcomer takes the reserve spot immediately.</p>
          {prospects(w, role).map(({ player: p, known, range, fee }) => <div key={p.id} className="space-y-2 rounded-xl border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{p.name}</strong>
              <span className="text-sm">{college ? 'Year ' : 'Age '}{p.year}</span>
            </div>
            <p className={subtle}>{known ? p.rating + ' OVR · ' + p.potential + ' ceiling' : 'Estimated OVR ' + range} · {money(fee)}</p>
            {!known ? <Button variant="outline" disabled={w.resources < SCOUT_FEE} onClick={() => send({ type: 'squad', task: 'scout', role, id: p.id })}>
              <Search /> Scout · {money(SCOUT_FEE)}</Button>
              : confirm === p.id ? <>
                <p className="text-sm">Replace {reserve.name} permanently? You’ll have {money(w.resources - fee)} left.</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
                  <Button onClick={() => send({ type: 'squad', task: 'sign', role, id: p.id })}>Confirm signing</Button>
                </div>
              </> : <Button disabled={w.resources < fee} onClick={() => setConfirm(p.id)}>Sign · {money(fee)}</Button>}
          </div>)}
        </>}
      </section>
    </div>
  </div>;
}
