import { useState } from 'react';
import { inTraining, nextOut, planProspect, type ProspectPlan } from '@/lib/clubManagerAcademyPath';
import { MONTH_NAMES } from '@/lib/calDate';
import { MAX_PROSPECTS, type Academy, type CareerState, type Prospect } from '@/lib/clubManager';

export function ScoutReports({ academy }: { academy: Academy }) {
  const [selected, setSelected] = useState('');
  if (!academy.months?.length) return null;
  const key = (row: NonNullable<Academy['months']>[number]) => MONTH_NAMES[row.month - 1] + ' ' + row.year;
  const months = Array.from(new Set(academy.months.map(key)));
  const month = months.includes(selected) ? selected : months[0];
  return <section aria-label="Scouting reports" className="my-3 space-y-2 rounded-xl border border-border bg-background/50 p-3 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Monthly reports</h3>
      <select aria-label="Report month" value={month} onChange={e => setSelected(e.target.value)}
        className="min-h-11 rounded-lg border border-border bg-card px-2 py-2">
        {months.map(m => <option key={m}>{m}</option>)}
      </select>
    </div>
    {academy.months.filter(m => key(m) === month).map(m => <div key={m.scoutId} className="space-y-1 border-t border-border/60 pt-2">
      <div className="font-semibold break-words">{m.scout} · {m.country} · {m.role ?? 'Any position'}</div>
      <p className="text-muted-foreground">{m.rounds} {m.rounds === 1 ? 'report' : 'reports'} this month
        {m.status === 'recalled' ? ' · Called home' : m.status === 'home' ? ' · Trip complete' : ''}</p>
      {m.finds.length === 0 && <p>No new names this month.</p>}
      {m.missed > 0 && <p className="text-muted-foreground">{m.missed} {m.missed === 1 ? 'lead didn’t' : 'leads didn’t'} fit the brief.</p>}
      {m.finds.map(p => <div key={p.id} className="rounded-lg bg-secondary/60 p-2">
        <div className="font-medium">{p.name} · {p.position}</div>
        {p.displaced === p.name ? <span>The academy was full. He missed the cut.</span> : <>
          {p.displaced && <div>{p.displaced} lost his place.</div>}
          <span className="text-muted-foreground">
            {academy.prospects.some(k => k.id === p.id && k.name === p.name) ? 'On the books' : 'Off the academy list'}
          </span>
        </>}
      </div>)}
    </div>)}
  </section>;
}

export function AcademyRisk({ academy }: { academy: Academy }) {
  const next = nextOut(academy);
  const spaces = MAX_PROSPECTS - academy.prospects.length;
  const held = academy.prospects.find(p => p.heldThrough);
  // Up to four prospects can arrive before the manager gets another turn.
  return <>
    {academy.intakeCuts && <section aria-label="Intake cuts" className="mb-2 rounded-lg border border-border bg-secondary/60 p-3 text-xs">
      <h3 className="font-semibold">Missed the cut this intake</h3>
      <p className="my-1 break-words">{academy.intakeCuts.names.join(', ')}</p>
      <p className="text-muted-foreground">All {MAX_PROSPECTS} spots were taken. Players with the lowest estimated ceiling lost out first. Trials and held spots were safe.</p>
    </section>}
    {next && spaces < 4 && <p className="mb-2 rounded-lg border border-amber-400/30 bg-amber-400/5 p-2 text-xs text-amber-300">
      {spaces > 0 ? spaces + (spaces === 1 ? ' place left. ' : ' places left. ') : 'Academy full. '}
      {next.name} is first at risk if someone needs a place. Up to four players can join at intake.{' '}
      {held ? held.name + ' has the protected spot.' : next.age < 20 ? 'Hold his spot in Development plan.' : 'He’s too old for a hold. Sign him or make room.'}
    </p>}
  </>;
}

export function ProspectDevelopment({ career, kid, commit }: {
  career: CareerState; kid: Prospect; commit: (make: (current: CareerState) => CareerState | null) => boolean;
}) {
  const [problem, setProblem] = useState(false);
  const trial = kid.academyPath?.trial;
  const taking = career.academy!.prospects.find(inTraining);
  const held = career.academy!.prospects.find(p => p.heldThrough);
  const change = (action: ProspectPlan) => setProblem(!commit(now => now === career ? planProspect(now, kid, action) : null));
  const btn = 'min-h-11 rounded-lg border border-border bg-secondary/70 px-3 py-2 font-semibold hover:border-primary/60';
  return <section aria-label={kid.name + ' development'} className="space-y-2 pb-2 text-xs">
    <p className="text-muted-foreground">{kid.source} · {kid.academyPath?.minutes ?? 0} tracked U21 minutes · +{kid.academyPath?.matchGrowth ?? 0} from games</p>
    {trial?.sessions === 2 ? <p className="text-primary">Trial complete · New estimate {kid.lowGuess} to {kid.highGuess}</p>
      : trial ? <p className="text-primary">First team trial · {trial.sessions} of 2 sessions done. His place is safe during training.</p> : null}
    {kid.heldThrough && <p className="text-primary">Place held through the season {kid.heldThrough} intake.</p>}
    <details className="rounded-lg border border-border px-3">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">Development plan</summary>
      <div className="space-y-2 pb-3">
        {kid.age >= 21 ? <p>He’s too old for U21 games. Sign him or let him go.</p>
          : !trial && (taking ? <p>{taking.name} has the training spot.</p> : <>
            <p>Give him two sessions with the first team to check his potential. No fee or senior squad spot needed.</p>
            <button type="button" className={btn} onClick={() => change('trial')}>Invite to trial</button>
          </>)}
        {kid.heldThrough ? <button type="button" className={btn} onClick={() => change('unlock')}>Remove hold</button>
          : kid.age >= 20 ? <p>Only players under 20 can hold a place for next season.</p>
          : held ? <p>{held.name} has the protected spot.</p> : <>
            <p>Delay his promotion and keep him safe from cuts through the next intake. Only one place is protected.</p>
            <button type="button" className={btn} onClick={() => change('hold')}>Keep in academy</button>
          </>}
        {problem && <p role="alert">Couldn’t save that plan. Try again.</p>}
      </div>
    </details>
  </section>;
}

export function GraduateHistory({ career }: { career: CareerState }) {
  const graduates = career.squad.filter(player => player.academyPath?.promoted && player.academyPath.club === career.clubName);
  if (!graduates.length) return null;
  return <section aria-label="Graduates" className="rounded-xl border border-border bg-card p-3 text-xs">
    <h3 className="font-semibold">From the academy</h3>
    {graduates.map(p => {
      const path = p.academyPath!;
      return <div key={p.id} className="mt-2 border-t border-border pt-2">
        <p>{p.name} · Promoted in season {path.promoted!.season}</p>
        <p className="text-muted-foreground">{path.minutes} tracked U21 minutes · +{path.matchGrowth} from games</p>
        <p>First tracked at {path.firstRating} · Signed at {path.promoted!.rating} · Now {p.rating}</p>
      </div>;
    })}
  </section>;
}
