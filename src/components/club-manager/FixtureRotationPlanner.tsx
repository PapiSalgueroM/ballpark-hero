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
const MAX_RATING_DROP = 5;

interface PlannerFixture extends MyFixture { date: CalDate; gap: number | null; week: number }
interface RotationChange { slot: string; outgoing: CMPlayer; incoming: CMPlayer; ratingDrop: number; recovery?: { ifPlayed: number; ifRested: number } }

function buildRotationPreview(career: CareerState) {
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
  const byFitness = [...today].sort((a, b) => a.p.fitness - b.p.fitness);
  for (const { p, slot } of byFitness) {
    if (!slot || swaps.length >= 3) continue;
    const index = formation.slots.indexOf(slot);
    // Only propose changes to players the user actually put into the XI.
    if (index < 0 || xiIds[index] !== p.id) continue;
    const recovery = preview?.values.find(row => row.id === p.id);
    if (p.fitness >= READY_FITNESS && !(shortGap && recovery && recovery.low < READY_FITNESS)) continue;
    const replacement = available.squad.filter(candidate => !used.has(candidate.id) && isAvailable(candidate)
      && candidate.fitness >= READY_FITNESS && candidate.fitness >= p.fitness + 5
      && fitPenalty(candidate, slot) <= fitPenalty(p, slot)
      && fitPenalty(candidate, slot) <= FIT_PENALTY.family
      && rating(candidate, slot) >= rating(p, slot) - MAX_RATING_DROP)
      .sort((a, b) => rating(b, slot) - rating(a, slot) || b.fitness - a.fitness || a.id.localeCompare(b.id))[0];
    if (!replacement) continue;
    const testXi = [...xiIds];
    testXi[index] = replacement.id;
    const resting = new Set([p.id, ...swaps.map(change => change.outgoing.id)]);
    if (effectiveXIWithSlots({ ...available, xiIds: testXi }).some(row => resting.has(row.p.id))) continue;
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
  const preview = useMemo(() => open ? buildRotationPreview(career) : null, [career, open]);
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
              {preview.swaps.length === 0 ? <p className="text-muted-foreground">There is no fitter cover within five points of a starter who needs rest.</p> : <>
                <p className="font-semibold">Fit-adjusted XI rating {preview.ratingBefore} → {preview.ratingAfter}</p>
                <ul className="space-y-1.5">
                  {preview.swaps.map(change => (
                    <li key={change.outgoing.id} className="rounded-lg border border-border/70 bg-background p-2">
                      <p><b>{change.slot} · Start {change.incoming.name}</b> <span className="text-muted-foreground">{change.incoming.rating} rating · {Math.round(change.incoming.fitness)}% fitness</span></p>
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
