import { specialties } from '@/lib/careerWorld/specialties';
import { FixtureDesk } from './FixtureDesk';
import { HalftimeReport } from './HalftimeDesk';
import { packageNames } from '@/lib/careerWorld/agreements';
import { MemoryNote } from './Relationships';
import { StageLog } from './TourDesk';
import { RaceReport } from './RaceDesk';
import { cn } from '@/lib/utils';
import { endOfSeason, standings, type World } from '@/lib/careerWorld/engine';
import { clubSport, type Info, label, Metric, money, panel, signed, subtle, title } from './shared';

export function EventReport({ f, w, event, round, entries = w.field }: Info & { entries?: { name: string }[]; event: World['events'][number]; round: number }) {
  return <section className={panel + ' space-y-3 border-primary/40'}>
    <div role="status">
      <p className={label}>{event.automatic ? 'Quick sim' : 'Result'} · {f.calendar[round]}</p>
      <h3 className="mt-1 font-display text-2xl font-bold">{event.headline}</h3>
      <p className={subtle}>{event.detail}</p>
      {event.selection && <p className="mt-2 text-sm font-semibold text-primary">{event.selection}</p>}
      <p className="mt-2 text-sm">{event.report}</p>
    </div>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {event.stats.map((stat, index) => <Metric key={index} name={stat.label} value={stat.value} />)}
    </dl>
    <p className="text-sm font-semibold tabular-nums">Performance {event.performance}/100 · {signed(event.earned)} XP · {event.cash >= 0 && '+'}{money(event.cash)} net · Rank #{event.rank}</p>
    {event === w.events[w.events.length - 1] && specialties(w).filter(s => s.hits(event) && [1,3,6].includes(s.progress)).map(s =>
      <p key={s.id} className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
        <b>{s.name} · Rank {s.rank} earned</b> · +{s.bonus} {f.skills[s.skill]}{w.specialty === s.id ? ' when active.' : '. Equip in Development.'}
      </p>)}
    {event.settlement && <p className="rounded-lg bg-primary/10 p-3 text-sm font-semibold">
      Season target {event.settlement.met ? 'met' : 'missed'} · {money(event.settlement.paid)} included in pay · {signed(event.settlement.trust)} trust from the agreement
    </p>}
    {event.memory && <MemoryNote m={event.memory} />}
    {event.partnerBonus && <p className="text-sm font-semibold">Event pay includes a {money(event.partnerBonus)} sponsor bonus.</p>}
    {event.setback && <p className="text-sm font-semibold">Setback · Skills drop by 6 for the next two events this season.</p>}
    {event.halves && <HalftimeReport f={f} w={w} event={event} report={event.halves} />}
    {event.stages && <StageLog f={f} w={w} stages={event.stages} />}
    {event.cars && <RaceReport event={event} f={f} entries={entries} />}
    <details className="border-t text-sm">
      <summary className="cursor-pointer pt-3 font-semibold text-primary">Decisions, highlights and all results</summary>
      <p className="my-3">{event.choice} · {event.prep} · {event.plan}
        {w.job === 'manager' && clubSport(f) && ' · Built around ' + event.role}</p>
      <p className="mb-3 text-muted-foreground">{event.rating} OVR · {event.readiness} energy before play · {signed(event.moraleChange)} morale · {signed(event.trustChange)} trust</p>
      {event.peak && <p className="mb-3">Peak · {event.peak} · Cost included in net XP</p>}
      <p className="mb-3">Event pay {money(event.income)} · Other cash flows {money(event.cash - event.income)}</p>
      <ul className="ml-4 list-disc space-y-1.5 text-muted-foreground">
        {event.highlights.map((text, i) => <li key={i}>{text}</li>)}
      </ul>
      <dl className="mt-3 divide-y">{event.marks.map((mark, i) => <div key={i} className={cn('flex justify-between gap-3 py-2', i === 0 && 'font-bold text-primary')}>
        <dt>{entries[i].name}</dt><dd className="text-right tabular-nums">{mark}</dd></div>)}</dl>
    </details>
  </section>;
}

export function Standings({ f, w }: Info) {
  const rows = standings(f, w);
  const last = w.events[w.events.length - 1];
  const teams = clubSport(f);
  const wins = f.pointsLabel === 'Wins';
  const constructors = new Map<string, number>();
  if (f.id === 'f1') w.field.forEach(p => constructors.set(p.team, (constructors.get(p.team) ?? 0) + p.points));
  return <div className="space-y-4">
    <section className={panel}>
      <h2 className={title}>{last ? endOfSeason(f, w) ? 'Final standings' : 'Standings' : 'Starting field'}</h2>
      <p className={subtle}>{last ? 'After ' + f.calendar[w.events.length - 1] + ' · ' : ''}Open a row to scout base skills and results.</p>
      <div className="mt-3 flex items-center gap-2 border-b px-2 py-2 text-xs font-semibold text-muted-foreground">
        <span className="w-7">#</span><span className="flex-1">{teams ? 'Team' : 'Competitor'}</span>
        <span className="w-9 text-right">OVR</span>{!wins && <span className="w-9 text-right">Wins</span>}
        <span className="w-14 text-right">{f.pointsLabel}</span>
      </div>
      {rows.map((p, i) => <details key={p.id} className={cn('border-b text-sm last:border-0', p.id === 0 && 'bg-primary/10')}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-2 hover:bg-secondary">
          <span className="w-7 tabular-nums">{last ? i + 1 : '·'}</span>
          <span className="min-w-0 flex-1">
            <strong>{p.name}</strong>{p.id === 0 && <span className="text-xs font-semibold text-primary"> · Yours</span>}
            {!teams && <span className="block text-xs text-muted-foreground">{p.team}</span>}
          </span>
          <span className="w-9 text-right tabular-nums">{p.rating}</span>
          {!wins && <span className="w-9 text-right tabular-nums">{p.wins}</span>}
          <strong className="w-14 text-right tabular-nums">{p.points}</strong>
        </summary>
        <div className="space-y-1.5 p-3">
          <p>{f.skills.map((s, j) => s + ' ' + p.skills[j]).join(' · ')}</p>
          {last && <p className={subtle}>{p.starts} starts · Latest result {last.marks[p.id]}</p>}
          {teams && last && <p className={subtle}>For {p.log[0]} · Against {p.log[1]} · Draws {p.log[2]} · Losses {p.starts - p.wins - p.log[2]}</p>}
          {f.id === 'nascar' && w.events.length >= 26 && <p className={subtle}>{p.log[0] ? 'Chase seed ' + p.log[0] : 'Outside the Chase'}</p>}
        </div>
      </details>)}
    </section>
    {f.fixtures && <FixtureDesk f={f} w={w} />}
    {constructors.size > 0 && <section className={panel}>
      <h3 className={title}>Team totals</h3>
      <p className={subtle}>Both cars contribute. Your career rank follows the lead car.</p>
      <ol className="mt-3 divide-y">{[...constructors].sort((a, b) => b[1] - a[1]).map(([team, points]) =>
        <li key={team} className={cn('flex justify-between py-2 text-sm', team === w.field[0].team && 'font-bold text-primary')}>{team}<strong>{points} pts</strong></li>)}</ol>
    </section>}
  </div>;
}

export function SeasonLog({ f, w }: Info) {
  const complete = endOfSeason(f, w);
  const seasons = complete ? w.history : [...w.history, { season: w.season, events: w.events }];
  return <section className="space-y-3">
    <div><h2 className={title}>Season log</h2><p className={subtle}>Open a completed event for the full report.</p></div>
    {seasons.slice().reverse().map(season => <details key={season.season} className={panel} open={season.season === w.season}>
      <summary className="cursor-pointer font-display text-lg font-bold">Season {season.season}
        {'finish' in season ? ' · #' + season.finish + ' · ' + season.review : ' · In progress'}</summary>
      {'finish' in season && <>
        <p className={subtle}>{season.entries[0].team} · {season.contract}{season.agreement && ' · ' + packageNames[season.agreement.option]} · {season.wins} wins · Champion {season.winner}</p>
        <details className="py-3 text-sm"><summary className="cursor-pointer font-medium text-primary">Final table</summary>
          <ol className="divide-y">{season.standings.map((p, i) => <li key={i} className="flex justify-between gap-2 py-1.5">
            <span>{i + 1}. {p.name}</span><strong>{p.points} {f.pointsLabel.toLowerCase()}</strong></li>)}</ol>
        </details>
      </>}
      <ol className="mt-2 divide-y text-sm">
        {f.calendar.map((event, i) => {
          const report = season.events[i];
          return <li key={i} className="py-1">
            {report ? <details><summary className="cursor-pointer py-3">
              <strong>{event}</strong> · {report.headline}</summary>
              <EventReport f={f} w={w} event={report} round={i} entries={'finish' in season ? season.entries : w.field} /></details> :
              <p className={cn('py-2.5 text-muted-foreground', i === w.events.length && 'font-bold text-primary')}>{i === w.events.length && 'Next · '}{event}</p>}
          </li>;
        })}
      </ol>
    </details>)}
  </section>;
}
