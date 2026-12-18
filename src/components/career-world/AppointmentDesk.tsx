import { Link } from 'react-router-dom';
import { useState } from 'react';
import { BriefcaseBusiness } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { appointments, takeAppointment, type Appointment } from '@/lib/careerWorld/appointments';
import { worldPath } from '@/lib/careerWorld/directory';
import { openSlot } from '@/lib/careerWorld/storage';
import type { World } from '@/lib/careerWorld/engine';
import type { SportFormat } from '@/lib/careerWorld/format';
import { label, panel, subtle, title } from './shared';

const titles = { home: 'Return to your team', rebuild: 'Lead a rebuild', contender: 'Join a contender' };

export function ManagerLink({ f }: { f: SportFormat }) {
  const [slot] = useState(() => openSlot(f, 'manager'));
  return <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3">
    <h3 className="text-sm font-bold">Life after competition</h3>
    <p className={subtle}>{slot.initial || slot.damaged ?
      'This sport already has a manager save. It stays intact. Open it to continue or export a backup.' :
      'Take your record into a new manager career. Your best skill sets your coaching focus. The athlete save stays playable.'}</p>
    <Button asChild className="min-h-11" variant="outline">
      <Link to={worldPath(f.id,'manager')}><BriefcaseBusiness />{slot.initial || slot.damaged ? 'Open manager save' : 'View management jobs'}</Link>
    </Button>
  </div>;
}

export function AppointmentDesk({ f, start }: { f: SportFormat; start: (w: World) => void }) {
  const [source] = useState(() => openSlot(f, 'athlete').initial);
  const [message, setMessage] = useState('');
  const [selected, select] = useState<Appointment['route']>();
  if (!source) return null;
  const jobs = appointments(f, source);
  if (!jobs.length) return null;
  const profile = jobs[0].appointment;
  function accept() {
    const now = openSlot(f, 'athlete').initial;
    if (!now || JSON.stringify(now) !== JSON.stringify(source)) {
      setMessage('Your athlete career changed. Reload to get the latest offers.');
      return;
    }
    const next = selected && takeAppointment(f, now, selected, crypto.getRandomValues(new Uint32Array(3)).join('-'));
    if (next) start(next);
  }
  return <section className={panel + ' space-y-3 border-primary/40'}>
    <p className={label}>Management offers · {f.manager}</p>
    <h2 className={title}>{source.name} · {profile.source}</h2>
    <p className={subtle}>{profile.seasons} seasons · {profile.titles} titles · {profile.wins} wins · Best finish #{profile.best}</p>
    <p className="text-sm">Start a fresh competition with your athlete’s name, career record and {f.skills[profile.focus]} at 80. Experience earns starting XP. Every job starts with $8,000. Your athlete save stays separate.</p>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {jobs.map(({ appointment: a, lead, mate }) => <button type="button" key={a.route} aria-pressed={selected === a.route}
        className={'space-y-2 rounded-xl border p-3 text-left text-sm ' + (selected === a.route ? 'border-primary bg-primary/10' : 'bg-background')}
        onClick={() => select(a.route)}>
        <span className={label}>{titles[a.route]}</span>
        <b className="block text-base">{a.team}</b>
        {lead !== a.team && <span className="block">{lead}{mate && ' · ' + mate}</span>}
        <b className="block text-primary">{a.trust} trust · {a.xp} XP</b>
      </button>)}
    </div>
    {jobs.length < 3 && <p className={subtle}>A top-third season unlocks a contender interview.</p>}
    {message && <p role="alert">{message}</p>}
    <Button className="min-h-11 whitespace-normal" disabled={!selected || !!message} onClick={accept}>Accept management job</Button>
  </section>;
}

export function PlayingRecord({ f, w }: { f: SportFormat; w: World }) {
  const a = w.appointment;
  if (!a) return null;
  return <details className={panel}>
    <summary className="cursor-pointer text-sm font-bold">Playing career · {a.source} · Best finish #{a.best}</summary>
    <p className="mt-3 text-sm">{a.role} · {a.seasons} seasons · {a.wins} wins · {a.titles} titles</p>
    <p className={subtle}>First job at {a.team} · {f.skills[a.focus]} · {a.xp} XP and {a.trust} trust on arrival</p>
  </details>;
}
