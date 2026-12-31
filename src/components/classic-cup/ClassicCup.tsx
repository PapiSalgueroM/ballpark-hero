import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { campaignScore } from '@/lib/careerWorld/score';
import { jobs, modes } from '@/lib/careerWorld/directory';
import type { Job } from '@/lib/careerWorld/format';
import { createSaveFence } from '@/lib/saveFence';
import { campaignTable, validCampaign, type Campaign } from '@/lib/classicCup/game';
import { archiveScore, fixtures, hosts, loadYear, scout, strength, years, type Edition, type Match } from '@/lib/classicCup/years';
import { Teamsheet, control, small, subtitle, surface } from './MatchDay';
import { LiveMatch, Scorecard } from './LiveMatch';

type SeasonProps = { job: Job; year: number; data: Edition };
type Table = ReturnType<typeof campaignTable>;
const yearKey = (job: Job) => 'dukb:cup-years:last:' + job;

function Schedule({ schedule, played = [] }: { schedule: Match[]; played?: Table['played'] }) {
  return <ol className="divide-y">
    {schedule.map((m, i) => {
      const r = played[i];
      return <li key={i} className="flex items-center justify-between gap-2 py-3 text-sm">
        <div className="min-w-0"><p className="text-xs text-muted-foreground">{m.date} · {m.stage}</p>
          <b>{m.opponent}</b><p className="text-xs text-muted-foreground">{m.ground}</p></div>
        <div className="shrink-0 text-right text-xs">
          {r && <b className="block text-sm text-primary">{['L','D','W'][r.result]} {r.ours}–{r.theirs}{r.decider && ' pens'}</b>}
          <span>Archive {archiveScore(m)}</span>
        </div>
      </li>;
    })}
  </ol>;
}

function Setup({ data, year, job, start }: SeasonProps & { start: (c: Campaign) => void }) {
  const teams = [...new Set(data.matches.flatMap(m => m.teams))].sort();
  const [name, setName] = useState('');
  const [side, setSide] = useState(teams.includes(hosts[year]) ? hosts[year] : teams[0]);
  const schedule = fixtures(data, side);
  const roster = scout(schedule);
  return <div className="grid items-start gap-4 md:grid-cols-2">
    <form className={surface + ' space-y-4'} onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) return;
      const seed = crypto.getRandomValues(new Uint32Array(4)).join('-');
      start({ version: 1, job, year, side, name: name.trim(), seed, games: [] });
    }}>
      <h2 className="font-display text-2xl font-bold">{job === 'manager' ? 'Take the touchline' : 'Earn the shirt'}</h2>
      <p className={small}>{job === 'manager' ? 'Pick from recorded starters, appoint a captain and direct the team through six turning points per match.' :
        'Play as a custom outfielder alongside historical names. Train your skills, create chances and decide when to track back.'}</p>
      <label className="block text-sm font-semibold">{job === 'manager' ? 'Manager' : 'Player'} name
        <input className={control} required maxLength={28} autoComplete="off" value={name} onChange={e => setName(e.target.value)} placeholder="Enter a name" />
      </label>
      <label className="block text-sm font-semibold">National team · {teams.length} countries
        <select value={side} className={control} onChange={e => setSide(e.target.value)}>
          {teams.map(team => <option key={team}>{team}</option>)}
        </select>
      </label>
      <div className="rounded-xl bg-secondary/60 p-3">
        <p className={subtitle}>Scouting report · {strength(schedule)} OVR</p>
        {roster.slice(0, 3).map(p => <div key={p.name} className="mt-2 flex justify-between gap-2 text-sm"><span>{p.name}{p.captain && ' · C'}</span><b>{p.rating}</b></div>)}
        <p className="mt-2 text-xs text-muted-foreground">Simulated ratings · C marks a tournament captain</p>
      </div>
      <Button className="min-h-12 w-full whitespace-normal" disabled={!name.trim()}>Represent {side} <ArrowRight /></Button>
    </form>
    <section className={surface}>
      <p className={subtitle}>{side} · {schedule.length} {schedule.length === 1 ? 'match' : 'matches'}</p>
      <h2 className="mt-2 font-display text-xl font-bold">Beat the historical record</h2>
      <p className={small}>Replay the same fixtures whatever the result. Earn 2 points for a win, 1 for a draw. Goal difference breaks a tie with history. Level knockout games use a simulated shootout in every era.</p>
      <Schedule schedule={schedule} />
    </section>
  </div>;
}

function Results({ c, table }: { c: Campaign; table: Table }) {
  const diff = table.score - table.target || table.difference - table.historicDifference;
  const result = diff === 0 ? 'Matched history' : diff > 0 ? 'Beat history' : 'Behind history';
  return <section className={surface + ' space-y-3'}>
    <p className={subtitle}>{c.side} · {c.year} · {table.played.length}/{table.schedule.length} played</p>
    <h2 className="break-words font-display text-xl font-bold">{table.finished ? result + ' · ' : ''}{c.name}</h2>
    <div className="grid grid-cols-2 gap-2 text-sm">
      <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">Your record<b className="block text-lg">{table.score} pts</b>GD {table.difference}</div>
      <div className="rounded-lg border p-3">History<b className="block text-lg">{table.target} pts</b>GD {table.historicDifference}</div>
    </div>
    <p className={small}>{table.wins} wins · {table.reads} correct reads · {table.stops} stops
      {c.job === 'athlete' && ' · ' + table.goals + ' goals · ' + table.assists + ' assists'}</p>
    {table.finished && <p className={small}>Campaign complete. Score {campaignScore(table)}/100 from match points earned. Choose another year or role above to keep this result.</p>}
    <details open={table.finished}>
      <summary className="cursor-pointer py-2 text-sm font-bold">Fixture list and results</summary>
      <Schedule schedule={table.schedule} played={table.played} />
    </details>
  </section>;
}

function Season(props: SeasonProps) {
  const { data, year, job } = props;
  const key = 'dukb:cup-years:v1:' + job + ':' + year;
  const [fence] = useState(() => createSaveFence(() => window.localStorage));
  const [slot, setSlot] = useState(() => {
    fence.adopt(key);
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
      if (raw === null) return { raw, c: null, invalid: false };
      const c: Campaign = JSON.parse(raw);
      if (validCampaign(c, year, job, data)) return { raw, c, invalid: false };
    } catch { /* Preserve unreadable bytes until explicit reset. */ }
    return { raw, c: null, invalid: true };
  });
  const [error, setError] = useState('');
  const [readyFor, setReadyFor] = useState(0);
  const current = useRef(slot);
  const panel = useRef<HTMLDivElement>(null);
  const focus = () => requestAnimationFrame(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start' });
  });
  function save(c: Campaign | null) {
    if (current.current !== slot) return;
    if (c && !validCampaign(c, year, job, data)) return setError('Could not verify this lineup. Your previous save is intact.');
    const raw = c && JSON.stringify(c);
    const result = fence.write(key, () => {
      if (localStorage.getItem(key) !== slot.raw) return false;
      if (raw === null) localStorage.removeItem(key);
      else localStorage.setItem(key, raw);
      return localStorage.getItem(key) === raw;
    }, true);
    if (result !== 'written') {
      setError(result === 'moved' ? 'This campaign changed in another tab. Reload to resume it.' :
        'Save failed. Check browser storage or reload to see the latest saved decision.');
      return;
    }
    current.current = { raw, c, invalid: false };
    setSlot(current.current);
    setError('');
    if (!c) setReadyFor(0);
    focus();
  }
  const { c } = slot;
  const table = c && campaignTable(c, data);
  const score = table ? campaignScore(table) : undefined;
  useGameCompletion('career-hub', score !== undefined, score);
  const played = table?.played.length ?? 0;
  const review = table && played > 0 && (table.finished || readyFor !== played);
  return <div ref={panel} tabIndex={-1} className="scroll-mt-20 space-y-3 outline-none">
    {error && <p role="alert" className="rounded-xl border border-destructive p-3 text-sm">{error}</p>}
    {slot.invalid ? <p role="alert">Unable to read this campaign. The existing save has been preserved.</p> :
      !c || !table ? <Setup {...props} start={save} /> :
      table.live ? <LiveMatch c={c} r={table.live} play={sheet => save({ ...c, games: [...c.games.slice(0,-1), sheet] })} /> :
      review ? <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <Results c={c} table={table} />
          {!table.finished && <Button className="min-h-12 w-full" onClick={() => { setReadyFor(played); focus(); }}>
            Prepare for {table.schedule[played].opponent} <ArrowRight /></Button>}
        </div>
        <Scorecard r={table.played[played - 1]} c={c} />
      </div> :
      <><p className={subtitle}>{c.name} · Match {played + 1}/{table.schedule.length} · {table.score} pts</p>
        <Teamsheet key={played} data={data} c={c} m={table.schedule[played]} start={sheet => save({ ...c, games: [...c.games, sheet] })} /></>}
    {(c || slot.invalid && slot.raw !== null) && <div className="flex flex-wrap items-center justify-between gap-2">
      <span className={small}>{c && c.side + ' · ' + year + ' · Saved on this device'}</span>
      <Button variant="outline" onClick={() => {
        if (window.confirm('Erase only the ' + year + ' World Cup Years ' + jobs[job] + ' save on this device?')) save(null);
      }}>Reset this campaign</Button>
    </div>}
  </div>;
}

function Archive({ year, job }: Omit<SeasonProps, 'data'>) {
  const [data, setData] = useState<Edition>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadYear(year).then(edition => { if (active) setData(edition); }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [year]);
  if (failed) return <p role="alert">Couldn’t load this edition. <Button onClick={() => window.location.reload()}>Reload</Button></p>;
  if (!data) return <p role="status">Loading {year} match records…</p>;
  return <Season data={data} year={year} job={job} />;
}

export default function ClassicCup({ job }: { job: Job }) {
  const [year, choose] = useState(() => {
    try {
      const recent = Number(localStorage.getItem(yearKey(job)));
      if (years.includes(recent)) return recent;
    } catch { /* Optional preference. */ }
    return 1970;
  });
  return <div className="space-y-4">
    <Link to="/career-hub" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} />Career Hub</Link>
    <header className="relative isolate overflow-hidden rounded-2xl bg-slate-950 p-5 text-white sm:p-7">
      <img src="/arenas/soccer-1280.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/35" />
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300"><Trophy size={16} />1950 – 1990 · International soccer</p>
      <h1 className="my-2 font-display text-4xl font-bold sm:text-5xl">World Cup Years</h1>
      <p className="text-sm">{hosts[year]} {year} · {jobs[job]}</p>
    </header>
    <div className="grid items-end gap-2 sm:grid-cols-2">
      <label className="text-xs font-bold">Tournament
        <select className={control} value={year} onChange={e => {
          const next = Number(e.target.value);
          choose(next);
          try { localStorage.setItem(yearKey(job), String(next)); } catch { /* Optional preference. */ }
        }}>{years.map(y => <option key={y} value={y}>{y} · {hosts[y]}</option>)}</select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        {modes.map(mode => <Button asChild className="min-h-11" key={mode} variant={mode === job ? 'default' : 'outline'}>
          <Link aria-current={job === mode ? 'page' : undefined} to={'/career-hub?sport=classic&job=' + mode}>{jobs[mode]}</Link>
        </Button>)}
      </div>
    </div>
    <p className={small}>Each year and role has its own local save. Kickoff and every match decision save automatically.</p>
    <Archive key={year} job={job} year={year} />
    <p className="text-xs leading-relaxed text-muted-foreground">Historical fixtures, starting lineups and scores from the public-domain <a className="underline" href="https://github.com/openfootball/worldcup.json" target="_blank" rel="noreferrer">OpenFootball archive</a>.
      {' '}Squads include recorded starters only. Match events and ratings are simulated. Results never change your regular career.</p>
  </div>;
}
