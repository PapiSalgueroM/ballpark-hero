import { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { daysBetween, shortDate, type CalDate } from '@/lib/calDate';
import {
  effectiveXIWithSlots, entryInvolvesMe, fitPenalty, fixtureFor, FIT_PENALTY, FORMATIONS, isAvailable,
  SHORT_TURNAROUND_MAX_DAYS, starterFitnessPreview, withUpcomingMatchAvailability,
  type CareerState, type CMPlayer, type MyFixture,
} from '@/lib/clubManager';
import { entryDatesOf, potentialEntry } from '@/lib/clubManagerCalendar';
import { restingIds } from '@/lib/clubManagerInternationals';
import { uclMatchIds, uclMatchSelection } from '@/lib/clubManagerUclRegistration';

const READY_FITNESS = 80;
const rotationStyles = {
  cover: { label: 'Protect fitness', note: 'Give tired starters a break. Cover must be at least 5 fitness points fresher.' },
  youth: { label: 'Youth minutes', note: 'Give a start to a player aged 21 or under. Prioritise younger players and rest senior starters first.' },
  fresh: { label: 'Cup rotation', note: 'Rest regulars even at full fitness. Prioritise fresh legs, then positional rating.' },
};
type Style = keyof typeof rotationStyles;

interface PlannerFixture extends MyFixture { date: CalDate; gap: number | null; week: number }
interface RotationChange { slot: string; outgoing: CMPlayer; incoming: CMPlayer; ratingDrop: number; recovery?: { ifPlayed: number; ifRested: number } }

function buildRotationPreview(career: CareerState, style: Style, maxSwaps: number, maxDrop: number, keep: string[]) {
  const dates = entryDatesOf(career);
  const fixtures: PlannerFixture[] = [];
  let pending = false;
  let upcomingUnsettled = false;
  for (let week = career.week; week < career.calendar.length && fixtures.length < 3; week++) {
    const entry = career.calendar[week];
    if (entry.type === 'window') break;
    const fixture = fixtureFor(career, entry);
    if (!fixture) {
      if (entryInvolvesMe(career, entry) || potentialEntry(career, entry)) {
        upcomingUnsettled ||= fixtures.length === 0;
        pending = true;
      }
      continue;
    }
    const previous = fixtures[fixtures.length - 1];
    const date = dates[week];
    fixtures.push({ ...fixture, week, date, gap: previous && !pending ? daysBetween(previous.date, date) : null });
    pending = false;
  }

  const ix = career.formationIndex;
  const formation = FORMATIONS[ix];
  const first = fixtures[0];
  const ready = first && !upcomingUnsettled && formation && !career.live && !career.retired && !career.sacked
    && !career.wilderness && !career.pendingSummary && career.xiIds.length === formation.slots.length;
  const swaps: RotationChange[] = [];
  const xiIds = [...career.xiIds];
  if (!ready) return { fixtures, upcomingUnsettled, swaps, xiIds, ratingBefore: null, ratingAfter: null };

  const available = uclMatchSelection(withUpcomingMatchAvailability(career), uclMatchIds(career, career.calendar[first.week]));
  const today = effectiveXIWithSlots(available);
  const preview = starterFitnessPreview(available).forecast;
  const shortGap = preview && preview.days <= SHORT_TURNAROUND_MAX_DAYS;
  const used = new Set([...xiIds, ...today.map(row => row.p.id), ...restingIds(available)]);
  const rating = (p: CMPlayer, slot: NonNullable<typeof today[number]['slot']>) => p.rating - fitPenalty(p, slot);
  const byFitness = [...today].sort((a, b) => (style === 'youth' ? Number(a.p.age <= 21) - Number(b.p.age <= 21) : 0)
    || a.p.fitness - b.p.fitness);
  for (const { p, slot } of byFitness) {
    if (!slot || swaps.length >= maxSwaps || keep.includes(p.id)) continue;
    const index = formation.slots.indexOf(slot);
    // Only propose changes to players the user actually put into the XI.
    if (index < 0 || xiIds[index] !== p.id) continue;
    const recovery = preview?.values.find(row => row.id === p.id);
    if (style === 'cover' && p.fitness >= READY_FITNESS && !(shortGap && recovery && recovery.low < READY_FITNESS)) continue;
    const replacement = available.squad.filter(candidate => !used.has(candidate.id) && isAvailable(candidate)
      && candidate.fitness >= READY_FITNESS
      && (style !== 'cover' || candidate.fitness >= p.fitness + 5)
      && (style !== 'youth' || (candidate.age <= 21 && candidate.age < p.age))
      && fitPenalty(candidate, slot) <= fitPenalty(p, slot)
      && fitPenalty(candidate, slot) <= FIT_PENALTY.family
      && rating(candidate, slot) >= rating(p, slot) - maxDrop)
      .sort((a, b) => (style === 'youth' ? a.age - b.age : style === 'fresh' ? b.fitness - a.fitness : 0)
        || rating(b, slot) - rating(a, slot) || b.fitness - a.fitness || a.id.localeCompare(b.id))[0];
    if (!replacement) continue;
    const testXi = [...xiIds];
    testXi[index] = replacement.id;
    const resting = new Set([p.id, ...swaps.map(change => change.outgoing.id)]);
    const trial = effectiveXIWithSlots({ ...available, xiIds: testXi });
    if (trial.some(row => resting.has(row.p.id)) || !trial.some(row => row.p.id === replacement.id)
      || today.some(row => keep.includes(row.p.id) && !trial.some(t => t.p.id === row.p.id))) continue;
    xiIds[index] = replacement.id;
    used.add(replacement.id);
    swaps.push({
      slot: slot.label, outgoing: p, incoming: replacement, ratingDrop: rating(p, slot) - rating(replacement, slot),
      recovery: recovery ? { ifPlayed: recovery.low, ifRested: recovery.rest } : undefined,
    });
  }
  const adjustedAverage = (team: ReturnType<typeof effectiveXIWithSlots>) => team.length
    ? Math.round(team.reduce((sum, row) => sum + row.p.rating - fitPenalty(row.p, row.slot), 0) / team.length * 10) / 10 : null;
  return {
    fixtures, upcomingUnsettled, swaps, xiIds,
    ratingBefore: adjustedAverage(today),
    ratingAfter: adjustedAverage(effectiveXIWithSlots({ ...available, xiIds })),
  };
}

interface Props {
  career: CareerState;
  onCommit: (make: (current: CareerState) => CareerState | null) => boolean;
}

export function FixtureRotationPlanner({ career, onCommit }: Props) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [style, setStyle] = useState<Style>('cover');
  const [maxSwaps, setMaxSwaps] = useState(3);
  const [maxDrop, setMaxDrop] = useState(5);
  const [keep, setKeep] = useState<string[]>([]);
  const preview = useMemo(() => open ? buildRotationPreview(career, style, maxSwaps, maxDrop, keep) : null,
    [career, open, style, maxSwaps, maxDrop, keep]);
  const starters = career.xiIds.map(id => career.squad.find(p => p.id === id)).filter((p): p is CMPlayer => !!p);
  return (
    <section data-cm-rotation-planner className="mb-3 rounded-xl border border-border bg-card px-3 text-xs">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setNotice(''); }}
        className="flex min-h-11 w-full items-center gap-2 text-left font-bold">
        <CalendarDays aria-hidden="true" className="size-4 text-primary" /> Fixture rotation
        <ChevronDown aria-hidden="true" className={`ml-auto size-4 ${open ? 'rotate-180' : ''}`} />
      </button>
      {preview && (
        <div className="space-y-3 pb-3">
          <ol aria-label="Upcoming confirmed fixtures" className="grid gap-1.5 sm:grid-cols-3">
            {preview.fixtures.map(fixture => (
              <li key={fixture.week} className="rounded-lg border border-border/70 bg-background p-2">
                <p className="font-bold">{fixture.opponent}</p>
                <p className="text-muted-foreground">{shortDate(fixture.date)} · {fixture.home === null ? 'Neutral' : fixture.home ? 'Home' : 'Away'}</p>
                <p className="text-muted-foreground">{fixture.compLabel}</p>
                {fixture.gap !== null && <p className={fixture.gap <= SHORT_TURNAROUND_MAX_DAYS ? 'mt-1 font-semibold text-amber-500' : 'mt-1'}>
                  {fixture.gap} {fixture.gap === 1 ? 'day' : 'days'} after previous fixture
                </p>}
              </li>
            ))}
          </ol>
          {preview.upcomingUnsettled && <p className="text-muted-foreground">The next draw is pending. Rotation opens when your opponent is confirmed.</p>}
          {!preview.upcomingUnsettled && !preview.fixtures.length && <p className="text-muted-foreground">No confirmed matches before the next calendar break.</p>}
          {preview.ratingBefore !== null && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(rotationStyles) as Style[]).map(id => <button type="button" key={id}
                  className={'min-h-12 rounded-lg border px-1 font-semibold ' + (style === id ? 'border-primary bg-primary/10 text-primary' : 'bg-background')}
                  aria-pressed={style === id} onClick={() => { setStyle(id); setNotice(''); }}>{rotationStyles[id].label}</button>)}
              </div>
              <p className="leading-relaxed text-muted-foreground">{rotationStyles[style].note} Replacements need 80% fitness and a suitable position.</p>
              <div className="grid grid-cols-2 gap-3">
                <label>Maximum changes
                  <select value={maxSwaps} onChange={e => { setMaxSwaps(+e.target.value); setNotice(''); }}
                    className="mt-1 min-h-11 w-full rounded-lg border bg-background px-2">
                    {[1,2,3,4,5,6,7,8,9,10,11].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label>Rating drop per slot
                  <select value={maxDrop} onChange={e => { setMaxDrop(+e.target.value); setNotice(''); }}
                    className="mt-1 min-h-11 w-full rounded-lg border bg-background px-2">
                    {[0,2,5,8,12,15].map(n => <option key={n} value={n}>{n ? 'Up to ' + n : 'No drop'}</option>)}
                  </select>
                </label>
              </div>
              <details className="rounded-lg border px-2.5">
                <summary className="cursor-pointer py-3 font-semibold">Keep in XI · {starters.filter(p => keep.includes(p.id)).length}</summary>
                <p className="text-muted-foreground">Protect starters from this rotation. Eligibility and suspensions still apply.</p>
                <div className="grid sm:grid-cols-2">
                  {starters.map(p => <label key={p.id} className="flex min-h-11 items-center gap-2">
                    <input type="checkbox" checked={keep.includes(p.id)} onChange={() => {
                      setKeep(keep.includes(p.id) ? keep.filter(id => id !== p.id) : [...keep, p.id]); setNotice('');
                    }} />
                    <span>{p.name} · {p.position} · {Math.round(p.fitness)}%</span>
                  </label>)}
                </div>
              </details>
              {preview.swaps.length === 0 ? <p className="text-muted-foreground">{style === 'cover' && maxDrop === 5 && !keep.length
                ? 'There is no fitter cover within five points of a starter who needs rest.' : 'No eligible changes. Try a wider rating range or unlock a starter.'}</p> : <>
                <p className="font-semibold">Fit-adjusted XI rating {preview.ratingBefore} → {preview.ratingAfter}</p>
                <p>{preview.swaps.length} changes · Average age of replacements {Math.round(preview.swaps.reduce((total, change) => total + change.incoming.age, 0) / preview.swaps.length * 10) / 10}</p>
                <ul className="space-y-1.5">
                  {preview.swaps.map(change => (
                    <li key={change.outgoing.id} className="rounded-lg border border-border/70 bg-background p-2">
                      <p><b>{change.slot} · Start {change.incoming.name}</b> <span className="text-muted-foreground">Age {change.incoming.age} · {change.incoming.rating} rating · {Math.round(change.incoming.fitness)}% fitness</span></p>
                      <p>Rest {change.outgoing.name} <span className="text-muted-foreground">{change.outgoing.rating} rating · {Math.round(change.outgoing.fitness)}% fitness</span></p>
                      <p className="text-muted-foreground">
                        {change.ratingDrop > 0 ? `${change.ratingDrop} fewer fit-adjusted rating points in this slot`
                          : change.ratingDrop < 0 ? `${-change.ratingDrop} more fit-adjusted rating points in this slot` : 'Same fit-adjusted rating'}
                        {change.recovery && ` · Next match fitness for ${change.outgoing.name} estimated at ${change.recovery.ifRested}% if rested or as low as ${change.recovery.ifPlayed}% if played.`}
                      </p>
                    </li>
                  ))}
                </ul>
                <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-semibold text-primary-foreground"
                  onClick={() => {
                    const saved = onCommit(current => current === career ? { ...current, xiIds: preview.xiIds } : null);
                    setNotice(saved ? 'Rotated XI saved.' : 'The lineup could not be saved. Reopen your active career and try again.');
                  }}>
                  Apply to starting XI
                </button>
              </>}
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
        </div>
      )}
    </section>
  );
}
