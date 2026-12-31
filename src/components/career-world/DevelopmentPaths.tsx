import { candidate, focusName, mentoring } from '@/lib/careerWorld/development';
import { previewPlan, STAFF_FEE, training } from '@/lib/careerWorld/engine';
import { Button } from '@/components/ui/button';
import { label, money, subtle, type Info, type Screen } from './shared';

export function Paths({ f, w, send, index }: Screen & { index: number }) {
  const rank = w.levels[index];
  if (w.focus && w.focus.index !== index) return null;
  if (rank < 2) return <p className={subtle}>Rank 2 opens two paths for {f.skills[index]}.</p>;
  const extra = rank === 3 ? 2 : 0;
  return <div className="space-y-2 border-t pt-3">
    <p className={label}>{w.focus ? 'Season focus' : 'Choose a path'}</p>
    {(['strategy', 'resilience'] as const).map(path => {
      if (w.focus && w.focus.path !== path) return null;
      const name = focusName(f, w, { path, index });
      const detail = path === 'strategy'
        ? '+' + (4 + extra) + ' ' + f.skills[index] + ' when you open with ' + f.plans[w.job][index].name + '.'
        : '+' + (5 + extra) + ' ' + f.skills[index] + ' below 80 energy or during recovery. Halves setback risk, rounded up.';
      return w.focus ? <div key={path} className="rounded-xl bg-primary/10 p-3 text-sm">
        <strong className="text-primary">{name}</strong><p>{detail}</p>
      </div> : <button key={path} type="button" className="block w-full rounded-xl border p-3 text-left text-sm hover:border-primary"
        aria-label={'Choose ' + name + ' for ' + f.skills[index]} onClick={() => send({ type: 'specialize', index, path, season: w.season })}>
        <strong className="text-primary">{name}</strong><span className="mt-1 block">{detail}</span>
      </button>;
    })}
  </div>;
}

export function Specialist({ w, send, index }: Screen & { index: number }) {
  if (w.staff !== null && w.staff !== index) return null;
  const person = candidate(w, index);
  const mentor = mentoring(w, person.prep);
  if (w.staff !== null && !mentor) return <strong className="text-sm text-primary">Specialist active · +4</strong>;
  return <div className="space-y-2 border-t pt-3 text-sm">
    <p className={label}>{person.job}</p>
    <strong className="block">{person.name} · +4</strong>
    <p>{training(w)[person.prep].title} earns 8 extra XP. From the third matching session, gain 2 more skill points for that event.</p>
    {mentor ? <p className="font-bold text-primary">Specialist active · {mentor.sessions} {mentor.sessions === 1 ? 'session' : 'sessions'}</p>
      : <Button variant="outline" disabled={w.resources < STAFF_FEE} className="w-full px-1" onClick={() => send({ type: 'staff', index })}>
        Hire specialist · {money(STAFF_FEE)}</Button>}
  </div>;
}

export function PlanBenefits({ f, w, quote }: Info & { quote: NonNullable<ReturnType<typeof previewPlan>> }) {
  const { mentor, focus, focusGain, staffGain } = quote;
  if (!mentor && !focus) return null;
  return <div className="space-y-2 border-t pt-3 text-sm" aria-live="polite">
    <p className={label}>Development effects</p>
    {mentor && <p><strong>{mentor.name}</strong> · {mentor.active
      ? '+' + mentor.xp + ' XP' + (staffGain ? ' · +' + staffGain + ' ' + f.skills[w.staff!] : '')
      : 'Choose ' + training(w)[mentor.prep].title + ' for a session.'}</p>}
    {focus && <p><strong>{focusName(f, w, focus)}</strong> · {focus.active
      ? (focusGain ? '+' + focusGain + ' ' + f.skills[focus.index] : 'Skill at cap') + (focus.path === 'resilience' && quote.risk ? ' · Reduced risk included' : '')
      : focus.path === 'strategy' ? 'Open with ' + f.plans[w.job][focus.index].name + '.' : 'Activates below 80 energy or during recovery.'}</p>}
  </div>;
}
