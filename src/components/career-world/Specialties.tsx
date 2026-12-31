import { Check, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { endOfSeason } from '@/lib/careerWorld/engine';
import { specialties } from '@/lib/careerWorld/specialties';
import { cn } from '@/lib/utils';
import { type Screen, panel, title, subtle, label } from './shared';

export function Specialties({ f, w, send }: Screen) {
  const locked = endOfSeason(f, w) || !!w.live || w.retired;
  return <section className={panel + ' space-y-3'} aria-label="Specialties">
    <h3 className={title}>{w.job === 'athlete' ? 'Player specialties' : 'Coaching specialties'}</h3>
    <p className={subtle}>Meet a target in 1, 3 and 6 events to earn ranks. Each event counts once per target. Equip one specialty alongside your earned trait. Change it between events for free.</p>
    <div className="grid gap-3 sm:grid-cols-2">{specialties(w).map(s => {
      const active = w.specialty === s.id;
      return <article key={s.id} className={cn('flex min-w-0 flex-col gap-3 rounded-xl border p-3', active && 'border-primary bg-primary/5')}>
        <header>
          <span className={label}>{f.skills[s.skill]} · {s.energyCost ? '−5 energy per event' : 'No energy cost'}</span>
          <h4 className="my-1 flex items-center gap-2 text-lg font-bold">
            {!s.rank && <LockKeyhole size={16} />}{active && <Check size={16} className="text-primary" />}{s.name}
          </h4>
          <p className="text-sm">{s.goal}</p>
        </header>
        <div className="grid grid-cols-3 gap-1.5">
          {[1,3,6].map((n, i) => <div key={n} className={cn('rounded-lg border px-1 py-2 text-center text-xs',
            s.progress >= n ? 'border-primary/40 bg-primary/10 text-primary' : 'bg-background text-muted-foreground')}>
            <b className="block text-base">+{s.bonuses[i]}</b>
            {n === 1 ? '1 event' : n + ' events'}
          </div>)}
        </div>
        <div className="flex-1 space-y-1 text-xs">
          <p className="font-semibold">{s.progress} qualifying {s.progress === 1 ? 'event' : 'events'} · {s.rank === 3 ? 'Max rank' : 'Next rank at ' + [1,3,6][s.rank]}</p>
          {s.last && <p className="text-muted-foreground">Last earned · {s.last.headline}</p>}
        </div>
        {s.rank > 0 && !locked && <Button variant={active ? 'outline' : 'secondary'} className="min-h-11 whitespace-normal"
          aria-pressed={active} onClick={() => send({ type: 'specialty', id: active ? null : s.id, season: w.season, round: w.events.length })}>
          {active ? 'Unequip' : 'Equip'} {s.name} · +{s.bonus}
        </Button>}
      </article>;
    })}</div>
    <p className={subtle}>Active bonuses apply in practice and competition. The skill cap is 99. Energy costs still apply at the cap. Rank progress carries over across seasons and positions.</p>
  </section>;
}
