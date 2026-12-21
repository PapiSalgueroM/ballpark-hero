import { useGameCompletion } from '@/hooks/useGameCompletion';
import { seasonScore } from '@/lib/careerWorld/score';
import { AppointmentDesk } from './AppointmentDesk';
import { isTour } from '@/lib/careerWorld/tourRounds';
import { useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SportGlyph, sportStyle } from '@/components/home/SportGlyph';
import { act, createWorld, startingField, type Action, type World } from '@/lib/careerWorld/engine';
import { teamManagerRole } from '@/lib/careerWorld/teamSports';
import { careers } from '@/lib/careerWorld/catalog';
import type { Job, SportFormat } from '@/lib/careerWorld/format';
import { openSlot } from '@/lib/careerWorld/storage';
import { CareerBackup } from './CareerBackup';
import { CareerDesk } from './CareerDesk';
import { clubSport, label, panel, Pick, showsRole, subtle, title } from './shared';

type SlotProps = { f: SportFormat; job: Job };
const selectClass = 'mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-2 text-base font-normal';
function Create({ f, job, start }: SlotProps & { start: (w: World) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState(f.roles[0]);
  const [focus, setFocus] = useState(0);
  const [index, setIndex] = useState(0);
  const manager = job === 'manager';
  const paired = f.id === 'f1' || f.id === 'nascar';
  const student = !manager && ['cfb', 'cbb'].includes(f.id);
  const field = startingField(f, role, index);
  const lead = field[0];
  const unit = manager ? teamManagerRole(f.id, role) : undefined;
  return <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
    <form className={panel + ' space-y-5'} onSubmit={e => {
      e.preventDefault();
      if (name.trim()) start(createWorld(f, job, name, role, focus, crypto.getRandomValues(new Uint32Array(3)).join('-'), index));
    }}>
      <div><h2 className={title}>{manager ? 'Create a manager' : 'Create an athlete'}</h2>
        <p className={subtle}>Your role is {f[job].toLowerCase()}. You start with $8,000 in funding.</p></div>
      <label className="block text-sm font-semibold">Your name
        <Input required autoComplete="off" maxLength={28} className="mt-1.5 min-h-11 text-base font-normal" placeholder="First and last name"
          value={name} onChange={e => setName(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="min-w-0 flex-1 basis-48 text-sm font-semibold">{clubSport(f) || paired ? 'Team' : 'Affiliation'}
          <select className={selectClass} value={index} onChange={e => setIndex(Number(e.target.value))}>
            {f.field.map((p, i) => paired && i % 2 ? null : <option key={i} value={i}>{p.team}</option>)}
          </select>
        </label>
        {showsRole(f, manager) && <label className="min-w-0 flex-1 basis-44 text-sm font-semibold">{f.id === 'mma' ? 'Division' : f.id === 'athletics' ? 'Event' : unit ? 'Build around' : clubSport(f) ? 'Position' : 'Specialty'}
          <select className={selectClass} value={role} onChange={e => setRole(e.target.value)}>
            {f.roles.map(r => <option key={r}>{r}</option>)}
          </select>
        </label>}
      </div>
      {unit && <div className="rounded-xl bg-secondary/60 p-3 text-sm"><strong>{unit.name}</strong><p className={subtle}>{unit.description}</p></div>}
      {!clubSport(f) && (manager || paired) && <p className={subtle}>
        {manager && <>Lead competitor · {lead.name} </>}{paired && <>Second car · {f.field[index + 1].name} ({f.field[index + 1].rating} OVR)</>}
      </p>}
      <div>
        <Pick legend="Starting strength" group="focus" selected={focus} onPick={setFocus}
          options={f.skills.map((skill, i) => ({ name: skill, description: 'Unlock ' + f.traits[i] + ' at rank 3', effects: (focus === i ? '80' : '70') + ' / 99' }))} />
        <p className={subtle + ' mt-2'}>Your entry starts at 73 overall. Your chosen skill starts ten points higher than the other two.</p>
      </div>
      <Button size="lg" type="submit" className="w-full" disabled={!name.trim()}>Start career <ArrowRight /></Button>
      <p className={subtle}>Open Finances before your first event to negotiate guaranteed pay or a season target. In Relationships, plan a commitment and reply at your next event. Keeping promises unlocks support across seasons.</p>
      <p className={subtle}>One local save for this sport and role. Each confirmed decision saves automatically on this browser.</p>
    </form>
    <aside className={panel + ' space-y-4 self-start'}>
      <p className={label}>Fictional competition</p>
      <h2 className={title}>{f.competition}</h2>
      <div className="flex items-center gap-2 text-sm font-medium text-primary"><CalendarDays size={17} />{f.calendar.length} events per season · Up to {student ? 4 : 12} seasons</div>
      <p className="text-sm leading-relaxed">{f.rules}</p>
      {isTour(f.id) && <p className={subtle}>Play round by round to change tactics after each result, or finish the event in one click. Completed rounds save automatically.</p>}
      {paired && <p className={subtle}>{manager
        ? 'Use Garage to set up both cars, choose a second pit call and fund team upgrades. Compare results in Teammates.'
        : 'Use Garage to tune your car and spend XP on simulator feedback for your team. Compare qualifying and finishes in Teammates.'}</p>}
      {clubSport(f) && <p className={subtle}>{manager
        ? 'In Squad, pick starters at key positions, rotate tired players and scout prospects for one addition per season.'
        : 'Compete for your spot in My role. Your event rating, trust and recent form decide how often you play.'}</p>}
      <details className="border-t pt-3 text-sm"><summary className="cursor-pointer py-2 font-semibold">Season schedule</summary>
        {f.fixtures ? <>
          <p className={subtle}>Scout your next opponent before each game and adjust your tactics at halftime.</p>
          <ol className="mt-2 divide-y" aria-label="Opening season fixtures">{f.calendar.map((event, i) => {
            const pair = f.fixtures?.(i, 1).find(([home, away]) => home === 0 || away === 0);
            if (!pair) return <li key={i} className="py-2">{event} · Bye</li>;
            const opponent = field[pair[0] === 0 ? pair[1] : pair[0]];
            return <li key={i} className="py-2">
              <p className={subtle}>{event} · {pair[0] === 0 ? 'Home' : 'Away'} · {opponent.rating} OVR</p>
              <p className="font-semibold">{opponent.team}</p>
            </li>;
          })}</ol>
        </> : <ol className="ml-5 list-decimal space-y-2 text-muted-foreground">{f.calendar.map((event, i) => <li key={i}>{event}</li>)}</ol>}
      </details>
    </aside>
  </div>;
}

export function CareerSlot({ f, job }: SlotProps) {
  const [slot, setSlot] = useState(() => openSlot(f, job));
  const [w, setWorld] = useState(slot.initial);
  const latest = useRef(w);
  // setWorld only runs after a verified write. A reloaded finish is already
  // complete on mount and the shared hook will not credit it again.
  const score = w && !w.importedFromFile ? seasonScore(w) : undefined;
  useGameCompletion('career-hub', score !== undefined, score);
  const [issue, setIssue] = useState('');
  const [confirm, setConfirm] = useState(false);
  const icon = careers.find(c => c.id === f.id)!.icon;
  function persist(next: World | null) {
    if (latest.current !== w) return;
    const result = slot.write(next);
    if (result !== 'written') {
      setIssue(result === 'moved' ? 'Another tab changed this career. Reload the latest save to continue.' :
        'Your decision could not be saved. Check available browser storage and try again. The career has not advanced.');
      window.scrollTo(0, 0);
      return;
    }
    latest.current = next;
    setIssue('');
    setConfirm(false);
    setWorld(next);
    if (!next) setSlot(openSlot(f, job));
    if (!w || !next || w.events.length !== next.events.length || next.live || next.retired) window.scrollTo(0, 0);
  }
  function send(action: Action) {
    if (!w) return;
    const next = act(f, w, action);
    if (next !== w) persist(next);
  }
  const error = issue || (slot.blocked ? 'Browser storage is unavailable. Enable it to save your career.' :
    slot.damaged ? 'This save could not be read. It has been kept intact. You can reload or clear this slot.' : '');
  return <section data-career={f.id} className="space-y-4 [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-center gap-3" style={sportStyle(icon)}>
      <span className="rounded-xl bg-tile/10 p-2.5 text-tile"><SportGlyph sport={icon} className="size-8" /></span>
      <div className="min-w-0 flex-1">
        <p className={label}>{job === 'athlete' ? 'My Career' : 'Manager'} · {f[job]}</p>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{f.name}</h1>
      </div>
      {w && !error && <p className="inline-flex items-center gap-1 text-xs text-muted-foreground max-sm:basis-full"><Check size={15} className="text-primary" /> Saved locally</p>}
    </header>
    {w?.importedFromFile && <p className={subtle}>Restored backup · Unranked career</p>}
    {error && <div role="alert" className="space-y-2 rounded-xl border border-destructive p-4">
      <p>{error}</p><Button variant="outline" onClick={() => window.location.reload()}><RotateCcw /> Reload save</Button>
    </div>}
    {w ? <CareerDesk f={f} w={w} send={send} /> : !slot.damaged && !slot.blocked && <>
      {job === 'manager' && <AppointmentDesk f={f} start={persist} />}
      <Create f={f} job={job} start={persist} />
    </>}
    {!slot.damaged && !slot.blocked && <CareerBackup key={w ? 'active' : 'empty'} world={w} f={f} job={job}
      restore={next => { if (!w && !latest.current) persist({ ...next, importedFromFile: true }); }} />}
    {(slot.damaged || w) && <div className="border-t pt-3">
      {confirm ? <div className="space-y-2">
        <p className="text-sm">Permanently delete this {f.name} {job} save and all its seasons from this browser?</p>
        <div className="flex gap-2"><Button onClick={() => setConfirm(false)} variant="outline">Cancel</Button>
          <Button variant="destructive" onClick={() => persist(null)}>Delete this save</Button></div>
      </div> : <Button variant="ghost" className="text-muted-foreground" onClick={() => setConfirm(true)}><Trash2 /> Clear this career</Button>}
    </div>}
  </section>;
}
