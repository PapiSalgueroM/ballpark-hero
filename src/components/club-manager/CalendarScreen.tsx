import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { CalendarDays, ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import { INTENSITY_INFO, careerFixtureCoverage, SHORT_TURNAROUND_MAX_DAYS } from '@/lib/clubManager';
import { HistoricalMatchdays } from './SpanishMatchdays';
import { ShortTurnaround } from './ShortTurnaround';
import type { CareerState, TrainingPlan, TrainingIntensity } from '@/lib/clubManager';
import {
  seasonDays, monthGrid, fastForwardTargets, targetWeekForDate, dayEmoji, clubTag, shortDate, windowOpenLine,
  MONTH_NAMES, fixtureAdjustments, daysBetween,
} from '@/lib/clubManagerCalendar';
import type { CalendarDay, FastForward as FastForwardTarget, FixtureAdjustment } from '@/lib/clubManagerCalendar';
import { bannerClearance } from './deskCue';
/* Round 978: the international breaks on the grid. */
import { intlMarks, intlMarkLine } from '@/lib/clubManagerInternationals';
/* Round 1593: the weeks the season still charges (a night is never one). */
import { tickingWeeksLeft } from '@/lib/worldNights';

/**
 * Round 158: the season as a real month calendar, off the phone calendar
 * screenshot he sent. Fixtures sit on their dates, played ones wear their
 * result, training days carry a cone, the window and its deadline are
 * marked, and the fast forward can jump a match, a run of matches, or the
 * whole rest of the season.
 *
 * Round 466, his words: "click any day and sim to it (keep the four fast
 * forwards), bigger emojis, match days name the opponent, transfer window
 * open and close clearly marked." Every day is a button now. Tapping one
 * opens a strip that says what the day holds and offers to sim to it; the
 * four fast forwards are the same tap on a chosen day, so the two go through
 * one loop (src/lib/clubManagerCalendar.ts, simToWeek). Match days carry the
 * opponent's tag on the cell and the full name on the strip and in the
 * month list under the grid, and both windows are drawn open from the day
 * they open to the padlock on deadline day.
 *
 * Everything the grid shows is derived from the save by that module; this
 * file holds no state beyond which month the eye is on and which day is
 * selected.
 */

/** A tiny training cone, drawn, because there is no cone emoji. */
function Cone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={cn('w-2.5 h-2.5', className)} aria-hidden="true">
      <polygon points="5,1 7.4,7.4 2.6,7.4" fill="#f97316" />
      <rect x="1.4" y="7.4" width="7.2" height="1.4" rx="0.7" fill="#fb923c" />
      <rect x="3.6" y="4.4" width="2.8" height="1" fill="#fff7ed" />
    </svg>
  );
}

/* Round 1328: the calendar used to give these three names of its own while
   the Training screen, the hub's Training tile and the footnote below called
   the same setting Light, Normal and Double. The buttons now print
   INTENSITY_INFO's names and only the blurbs live here, so "Balanced" is only
   ever the training focus. */
const POLICY_BLURB: Record<TrainingIntensity, string> = {
  light: 'Two light sessions. Freshest legs on Saturday, slowest growth.',
  normal: 'Train one day, rest the next. The default rhythm.',
  double: 'On the grass every weekday. Fastest growth, tired legs and knocks.',
};

/** "vs Everton", "at Everton", or the neutral "v Everton". */
function venueLine(day: CalendarDay): string {
  if (day.potential) return 'if you get there';
  const opp = day.opponent ?? 'draw to come';
  if (day.opponent === null) return opp;
  return `${day.home === true ? 'vs' : day.home === false ? 'at' : 'v'} ${opp}`;
}

/** What a day holds, in one line, for the strip and the cell's title. */
function dayLine(day: CalendarDay): string {
  if (day.kind === 'cupResults') return day.compLabel ?? 'Coppa Italia';
  if (day.kind === 'window') return day.deadline ? `${WINDOW_NAME[day.deadline]} deadline day` : 'January window opens';
  if (day.kind === 'match') {
    if (day.potential) return `${day.compLabel ?? ''}, if you get there`;
    const played = day.res ? ` · ${day.res} ${day.score}` : '';
    return `${venueLine(day)} · ${day.compLabel ?? ''}${played}`;
  }
  return day.kind === 'training' ? 'Training day' : 'Rest day';
}

const WINDOW_NAME: Record<'summer' | 'january', string> = { summer: 'summer', january: 'January' };

function whyMoved({ first, minimumGap, reservedFor }: FixtureAdjustment) {
  if (reservedFor) return 'The ' + reservedFor + ' takes that date. Your league games stay put.';
  const neighbour = first.entry === 'window' ? 'the transfer window'
    : first.entry === 'league' ? 'a league game'
    : first.entry === 'cup' ? 'a cup slot'
    : first.entry === 'oneOff' ? 'a Super Cup slot' : 'another European slot';
  if (first.reason === 'fixed') return 'That would move ' + neighbour + ' on ' + shortDate(first.neighbour) + '.';
  const distance = Math.abs(daysBetween(first.neighbour, first.day));
  const gap = distance === 0 ? 'The same day as' : distance + (distance === 1 ? ' day ' : ' days ') + first.reason;
  return gap + ' ' + neighbour + ' on ' + shortDate(first.neighbour) + '. You need ' + minimumGap + ' days between games.';
}

interface CalendarScreenProps {
  career: CareerState;
  /** Sim the save forward to a calendar index, through the hook's one loop. */
  onSimTo: (targetWeek: number) => void;
  onSetTraining: (plan: TrainingPlan) => void;
  onSetMidweekRecovery?: (enabled: boolean) => boolean;
}

export function CalendarScreen({ career, onSimTo, onSetTraining, onSetMidweekRecovery }: CalendarScreenProps) {
  const c = career;
  const deadlineToday = !!c.calendar[c.week]?.marketClose;
  const fixtureCoverage = careerFixtureCoverage(c);
  const days = useMemo(() => seasonDays(c), [c]);
  const adjustments = useMemo(() => fixtureAdjustments(c, days), [c, days]);
  const upcoming = useMemo(() => {
    const gaps: { from: CalendarDay; to: CalendarDay; gap: number }[] = [];
    let from: CalendarDay | undefined;
    for (const day of [...days.entryDays.values()].sort((a, b) => a.key - b.key)) {
      // Results from another club don't interrupt our recovery between fixtures.
      if (day.kind === 'cupResults') continue;
      if (day.past || day.kind !== 'match' || day.potential || !day.opponent) {
        from = undefined;
        continue;
      }
      if (from) {
        const gap = daysBetween(from.date, day.date);
        if (gap > 0 && gap <= SHORT_TURNAROUND_MAX_DAYS) gaps.push({ from, to: day, gap });
      }
      from = day;
      if (gaps.length === 3) break;
    }
    return gaps;
  }, [days]);
  const intensity: TrainingIntensity = c.training?.intensity ?? 'normal';
  const [view, setView] = useState<{ y: number; m: number }>({ y: days.today.y, m: days.today.m });
  const [selectedKey, setSelectedKey] = useState<number | null>(null);

  const grid = useMemo(() => monthGrid(days, view.y, view.m, intensity), [days, view, intensity]);
  const ff = useMemo(() => fastForwardTargets(c, days), [c, days]);
  /* Round 978: each international break, drawn on the day it starts. */
  const intlByKey = useMemo(() => new Map(intlMarks(c).map(m => [m.key, m])), [c]);

  const selected = useMemo(
    () => (selectedKey === null ? null : grid.find(cell => cell !== null && cell.key === selectedKey) ?? null),
    [grid, selectedKey],
  );
  const selectedTarget = selected ? targetWeekForDate(days.entryDates, c.week, selected.date) : null;
  /* What a sim to the selected day would play. A run stops at a transfer
     window on the way (simToWeek halts on one, because a window needs the
     manager), so the count stops there too: the strip used to promise every
     match up to the target and the run could hand back three of them. */
  const stopWeek = useMemo(() => {
    if (selectedTarget === null) return null;
    let stop = selectedTarget;
    for (const [, day] of days.entryDays) {
      if (day.kind === 'window' && day.weekIdx !== null && day.weekIdx >= c.week && day.weekIdx < stop) stop = day.weekIdx;
    }
    return stop;
  }, [days, c.week, selectedTarget]);
  const matchesToSelected = useMemo(() => {
    if (stopWeek === null) return 0;
    const selectedTargetWeek = stopWeek;
    let n = 0;
    for (const day of days.entryDays.values()) {
      if (day.kind === 'match' && !day.potential && day.weekIdx !== null && day.weekIdx >= c.week && day.weekIdx < selectedTargetWeek) n += 1;
    }
    return n;
  }, [days, c.week, stopWeek]);
  /** True when a window will stop the run before the day you tapped. */
  const stopsAtWindow = selectedTarget !== null && stopWeek !== null && stopWeek < selectedTarget;
  /* The strip appears under the grid; on a phone that can sit below the fold.
     Round 1328: it used to pull itself into view, which threw the month about
     980 px off the screen on every tap, so the next day could not be tapped
     without scrolling back. Now nothing moves: the strip keeps its place under
     the grid and is sticky to the foot of the screen, so while that place is
     below the fold it rides the bottom edge over the grid. Its offset clears
     the cookie banner while that is still up (the desks' DeskCueLine rule).
     The strip stays on screen, unlike a desk's passing cue, so the offset is
     worked out again whenever the banner comes or goes: answered while a day is
     picked, the strip drops back to the foot instead of floating the banner's
     height above it over the grid. */
  const stripRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (stripRef.current) stripRef.current.style.bottom = bannerClearance();
  }, [selectedKey]);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined;
    const pending = new MutationObserver(() => {
      if (stripRef.current) stripRef.current.style.bottom = bannerClearance();
    });
    pending.observe(document.body, { attributes: true, attributeFilter: ['data-consent-pending'] });
    return () => pending.disconnect();
  }, []);

  /* The window a selected day sits inside, for the strip's second line. */
  const windowLine = useMemo(() => {
    if (!selected || !selected.windowOpen) return null;
    const span = days.windows.find(w => {
      const open = w.kind === 'summer' ? days.seasonStart : days.entryDates[w.openWeek];
      const close = w.deadlineWeek !== null ? days.entryDates[w.deadlineWeek] : open;
      const k = selected.key;
      const openKey = open.y * 10000 + open.m * 100 + open.d;
      const closeKey = close.y * 10000 + close.m * 100 + close.d;
      return k >= openKey && k <= closeKey;
    });
    if (!span) return null;
    if (selected.deadline) {
      if (selected.kind === 'window') return selected.past
        ? 'This window closed that day.' : 'Last chance for deals. Check the Market before you close the window.';
      return `Deadline day for the ${WINDOW_NAME[selected.deadline]} window: the market shuts at the final whistle.`;
    }
    /* Round 1021 review: the match number is counted off the deadline's own match weeks (a 2020-21 summer runs 5 to 9). */
    return windowOpenLine(c, span, days.entryDates);
  }, [selected, days, c]);

  /* Month stepping, bounded to the season's span. */
  const monthKey = (y: number, m: number) => y * 100 + m;
  const canPrev = monthKey(view.y, view.m) > monthKey(days.seasonStart.y, days.seasonStart.m);
  const canNext = monthKey(view.y, view.m) < monthKey(days.seasonEnd.y, days.seasonEnd.m);
  const step = (dir: 1 | -1) => {
    setView(v => {
      let m = v.m + dir;
      let y = v.y;
      if (m > 12) { m = 1; y += 1; }
      if (m < 1) { m = 12; y -= 1; }
      return { y, m };
    });
    setSelectedKey(null);
  };
  const returnToCurrentDate = () => {
    setView({ y: days.today.y, m: days.today.m });
    setSelectedKey(null);
  };

  /* The month's match and window days, for the list under the grid. */
  const monthEntries = useMemo(
    () => grid.filter((cell): cell is CalendarDay => cell !== null && (cell.kind === 'match' || cell.kind === 'window' || cell.kind === 'cupResults' || intlByKey.has(cell.key))),
    [grid, intlByKey],
  );
  const selectedIntl = selected ? intlByKey.get(selected.key) ?? null : null;
  const change = selected && adjustments.find(a => a.fixture.key === selected.key);

  const weeksLeft = tickingWeeksLeft(c.calendar, c.week);

  const ffButton = (label: string, target: FastForwardTarget | null, gold = false) => {
    if (!target) return null;
    return (
      <button
        key={label}
        onClick={() => onSimTo(target.week)}
        className={cn(
          'rounded-lg border px-2 py-1.5 text-left transition-colors',
          gold ? 'border-gold/50 bg-gold/10 hover:bg-gold/20' : 'border-border bg-background hover:border-primary/60',
        )}
      >
        <span className={cn('block text-[11px] font-bold', gold ? 'text-gold' : 'text-foreground')}>{label}</span>
        <span className="block text-[9px] text-muted-foreground">{shortDate(target.date)}</span>
      </button>
    );
  };

  /* Round 1568: scroll-mt-14 (56 px) on the sources note and its links keeps them below the site's 44 px bar when the
     browser brings them into view. Tabbing back up to a source link, or bringing the note into view, parked it at the
     very top edge of a 390 phone, under the bar (scripts/playCmRealFixtures.mjs, calendar-sources, at -0.5 to 81.5). */
  return (
    <div className="space-y-3">
      {fixtureCoverage && <p data-cm-fixture-coverage={fixtureCoverage.key} className="scroll-mt-14 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
        {fixtureCoverage.label}{' '}
        {fixtureCoverage.sources.map((source, i) => <span key={source.url}>{i > 0 ? ' / ' : 'Sources: '}<a href={source.url} target="_blank" rel="noopener noreferrer" className="underline scroll-mt-14">{source.label}</a></span>)}
      </p>}
      {(c.historicalSpanishCalendar === 1 || c.historicalItalianCalendar === 1) && (
        <HistoricalMatchdays career={c} days={days} onPick={day => {
          setView({ y: day.date.y, m: day.date.m });
          setSelectedKey(day.key);
          requestAnimationFrame(() => {
            stripRef.current?.focus({ preventScroll: true });
            stripRef.current?.scrollIntoView?.({ block: 'center' });
          });
        }} />
      )}
      {adjustments.length > 0 && (
        <details className="rounded-xl border border-border bg-card px-3" data-cm-date-changes>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">European date changes · {adjustments.length}</summary>
          <p className="pb-2 text-xs text-muted-foreground">The first date was a draft. Your league games stay put. Pick a match to see the new date on your calendar.</p>
          <ul className="max-h-64 overflow-y-auto divide-y divide-border">
            {adjustments.map(a => (
              <li key={a.fixture.key}>
                <button type="button" onClick={e => {
                  const { date, key } = a.fixture;
                  setView({ y: date.y, m: date.m });
                  setSelectedKey(key);
                  e.currentTarget.closest('details')?.removeAttribute('open');
                  requestAnimationFrame(() => stripRef.current?.focus({ preventScroll: true }));
                }} className="w-full min-h-11 py-3 text-left text-xs scroll-mt-14">
                  <span className="block font-semibold">{dayLine(a.fixture)}</span>
                  <span className="block text-primary my-1">{shortDate(a.first.day)} to {shortDate(a.fixture.date)}</span>
                  <span className="text-muted-foreground">{whyMoved(a)}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {/* Month header and grid */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="flex items-center justify-between mb-2">
          <button
            onClick={() => step(-1)}
            disabled={!canPrev}
            aria-label="Previous month"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <div className="text-center">
            <div className="text-sm font-bold font-display text-foreground flex items-center justify-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-primary" /> {MONTH_NAMES[view.m - 1]} {view.y}
            </div>
            <button
              type="button"
              onClick={returnToCurrentDate}
              title={`Back to ${shortDate(days.today)}`}
              className="min-h-[44px] rounded-lg px-3 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
            >Current date</button>
          </div>
          <button
            onClick={() => step(1)}
            disabled={!canNext}
            aria-label="Next month"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[8px] text-muted-foreground uppercase tracking-wider mb-1">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5" data-testid="cm-calendar-grid">
          {grid.map((cell, i) => {
            if (!cell) return <div key={i} />;
            const isSelected = selectedKey === cell.key;
            const emoji = dayEmoji(cell);
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelectedKey(cell.key)}
                aria-label={`${shortDate(cell.date)}: ${dayLine(cell)}`}
                aria-pressed={isSelected}
                title={dayLine(cell)}
                className={cn(
                  'relative rounded-md min-h-[46px] flex flex-col items-center justify-start pt-0.5 pb-0.5 border overflow-hidden transition-colors',
                  cell.isToday ? 'border-primary bg-primary/10' : 'border-transparent',
                  cell.kind === 'match' && !cell.isToday && !cell.windowOpen && 'bg-secondary/60',
                  cell.windowOpen && !cell.isToday && 'bg-gold/10',
                  cell.kind === 'window' && 'border-gold/60',
                  cell.deadline && 'border-red-500/60',
                  isSelected && 'ring-2 ring-primary',
                  cell.past && !isSelected && 'opacity-55',
                )}
              >
                <span className={cn('text-[9px] leading-none', cell.isToday ? 'text-primary font-bold' : 'text-foreground')}>{cell.date.d}</span>
                {emoji && <span className={cn('text-[15px] leading-none mt-0.5', cell.potential && 'opacity-40')} aria-hidden="true">{emoji}</span>}
                {cell.kind === 'match' && cell.potential && (
                  <span className="mt-0.5 text-[8px] leading-none text-muted-foreground">if…</span>
                )}
                {cell.kind === 'match' && !cell.potential && (
                  cell.res ? (
                    <span className={cn(
                      'mt-0.5 px-1 rounded-full text-[8px] font-bold leading-[12px]',
                      cell.res === 'W' ? 'bg-emerald-500/25 text-emerald-400' : cell.res === 'D' ? 'bg-yellow-500/25 text-yellow-400' : 'bg-red-500/25 text-red-400',
                    )}>
                      {cell.res} {cell.score}
                    </span>
                  ) : (
                    <span className="mt-0.5 text-[8px] font-semibold leading-none text-foreground/90 tracking-tight">
                      {cell.opponent ? `${cell.home === false ? '@' : 'v'} ${clubTag(cell.opponent)}` : 'TBC'}
                    </span>
                  )
                )}
                {cell.kind === 'training' && <Cone className="mt-1.5" />}
                {cell.deadline && cell.kind !== 'window' && <span className="absolute top-0 right-0 text-[10px] leading-none" aria-hidden="true">🔒</span>}
                {intlByKey.has(cell.key) && (
                  <span data-cm-intl-day className={cn('absolute top-0 left-0 text-[10px] leading-none', intlByKey.get(cell.key)!.done && 'opacity-50')} aria-hidden="true">🌍</span>
                )}
              </button>
            );
          })}
        </div>

        {/* The tapped day: what it holds, and the button that sims to it. */}
        {selected && (
          <div ref={stripRef} tabIndex={-1} className="sticky bottom-3 z-10 mt-2 rounded-lg bg-card" data-testid="cm-calendar-day">
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-2">
              <div className="text-xs font-bold text-foreground">{shortDate(selected.date)}{selected.isToday ? ' · today' : ''}</div>
              <div className="text-xs text-foreground/90">{dayEmoji(selected) ? `${dayEmoji(selected)} ` : ''}{dayLine(selected)}</div>
              {selected.cupGames && (
                <div data-testid="cm-coppa-evening" className="mt-2 space-y-1 border-t border-border/50 pt-2 text-xs">
                  {selected.kind === 'match' && <div className="text-muted-foreground">Elsewhere in the cup</div>}
                  {selected.cupGames.map(line => <p key={line} className="break-words">{line}</p>)}
                </div>
              )}
              {change && <p className="mt-1 text-xs text-muted-foreground">First choice was {shortDate(change.first.day)}. {whyMoved(change)}</p>}
              {selected.kind === 'match' && selected.competition === 'league' && selected.res && (
                <div className="mt-1 text-xs text-muted-foreground" data-testid="cm-calendar-rating-review">
                  {selected.ratingChanges === undefined ? 'Squad OVR review was not recorded.'
                    : selected.ratingChanges.length === 0 ? 'No squad OVR changes this match.'
                      : <>
                        <span className="font-semibold text-foreground">Squad OVR changes</span>
                        <ul className="max-h-36 overflow-y-auto">
                          {selected.ratingChanges.map(change => <li key={change.id}>{change.name} {change.before} to {change.after}{change.onLoan ? ' (on loan)' : ''}</li>)}
                        </ul>
                      </>}
                </div>
              )}
              {windowLine && <div className="text-xs text-gold mt-0.5">{selected.kind !== 'window' && (selected.deadline ? '🔒 ' : '🔓 ')}{windowLine}</div>}
              {selectedIntl && <div data-cm-intl-line className="text-xs text-emerald-300 mt-0.5">🌍 {intlMarkLine(selectedIntl)}</div>}
              <div className="mt-1.5 flex items-center gap-2">
                {selectedTarget !== null ? (
                  <button
                    onClick={() => onSimTo(selectedTarget)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-primary bg-primary/15 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/25 transition-colors"
                  >
                    {deadlineToday ? 'Close the window' : `Sim to ${shortDate(selected.date)}`}
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {selected.past || (selected.kind === 'match' && selected.res) ? 'Already played.' : 'Nothing to play before then.'}
                  </span>
                )}
                {selectedTarget !== null && !deadlineToday && (
                  <span className="text-xs text-muted-foreground">
                    {matchesToSelected === 0 ? 'no match on the way' : matchesToSelected === 1 ? 'plays 1 match' : `plays ${matchesToSelected} matches`}
                    {stopsAtWindow ? ', then stops at the window' : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Every match and window day of the month, with the full names. */}
        {monthEntries.length > 0 && (
          <div className="mt-2 space-y-0.5 border-t border-border/40 pt-1.5" data-testid="cm-calendar-month-list">
            {monthEntries.map(day => (
              <button
                key={day.key}
                type="button"
                onClick={() => setSelectedKey(day.key)}
                className={cn(
                  'w-full flex items-center gap-1.5 text-[11px] rounded px-1 py-0.5 text-left hover:bg-secondary/60 transition-colors',
                  selectedKey === day.key && 'bg-primary/10',
                  day.past && 'opacity-70',
                )}
              >
                <span className="w-12 shrink-0 text-muted-foreground">{shortDate(day.date)}</span>
                <span className="shrink-0" aria-hidden="true">{day.kind === 'match' || day.kind === 'window' || day.kind === 'cupResults' ? dayEmoji(day) : '🌍'}</span>
                <span className={cn('truncate', day.potential ? 'text-muted-foreground italic' : 'text-foreground')}>
                  {day.kind === 'window' || day.kind === 'cupResults' ? dayLine(day) : day.kind === 'match' ? venueLine(day) : `International window, ${intlByKey.get(day.key)?.label ?? ''}`}
                </span>
                {day.deadline && day.kind !== 'window' && <span className="shrink-0 text-[9px] text-red-400 font-bold">🔒 deadline</span>}
                {day.res ? (
                  <span className={cn(
                    'ml-auto shrink-0 px-1.5 rounded-full text-[9px] font-bold',
                    day.res === 'W' ? 'bg-emerald-500/20 text-emerald-400' : day.res === 'D' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400',
                  )}>
                    {day.res} {day.score}
                  </span>
                ) : (
                  <span className="ml-auto shrink-0 text-[9px] text-muted-foreground truncate max-w-[88px]">
                    {day.kind === 'match' ? (day.compLabel ?? '').split(' · ')[0] : ''}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-2 text-[8px] text-muted-foreground">
          <span>⚽ league match day</span>
          <span>🏅 cup</span>
          <span>⭐ Europe</span>
          <span className="inline-flex items-center gap-0.5"><Cone /> training</span>
          <span>🔓 window opens</span>
          <span>🔒 deadline day</span>
          {intlByKey.size > 0 && <span>🌍 international window opens</span>}
          <span><span className="inline-block w-2 h-2 rounded-sm bg-gold/30 align-middle" /> window open</span>
          <span>faded: a round you reach by winning the one before</span>
          <span>Season: {MONTH_NAMES[days.seasonStart.m - 1]} {days.seasonStart.y} to {MONTH_NAMES[days.seasonEnd.m - 1]} {days.seasonEnd.y}</span>
        </div>
      </div>

      {/* Training policy: how the days between matches are spent. */}
      <div className="bg-card border border-border rounded-xl p-3">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">🏋️ Between matches</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['light', 'normal', 'double'] as TrainingIntensity[]).map(k => (
            <button
              key={k}
              aria-pressed={intensity === k}
              onClick={() => onSetTraining({ ...c.training, intensity: k, focus: c.training?.focus ?? 'balanced' })}
              className={cn(
                'min-h-[44px] min-w-[44px] rounded-lg border px-2 py-2 text-center transition-colors',
                intensity === k ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50',
              )}
            >
              <span className={cn('block text-xs font-bold', intensity === k ? 'text-primary' : 'text-foreground')}>
                {INTENSITY_INFO[k].label}
              </span>
              <span className="block text-xs text-muted-foreground mt-0.5 leading-tight">{POLICY_BLURB[k]}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-1.5">The cones show your training days. Your usual workload is {INTENSITY_INFO[intensity].label}.</p>
        {onSetMidweekRecovery && <>
          <ShortTurnaround career={c} onSet={onSetMidweekRecovery} />
          {upcoming.length > 0 && <section aria-label="Upcoming short turnarounds" className="mt-3 text-xs">
            <h3 className="font-semibold">Next short gaps</h3>
            <ul className="divide-y divide-border">
              {upcoming.map(({ from, to, gap }) => <li key={to.key} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p>{from.opponent} to {to.opponent}</p>
                  <p className="text-muted-foreground">{shortDate(from.date)} to {shortDate(to.date)}</p>
                </div>
                <span className="shrink-0 font-bold tabular-nums">{gap} {gap === 1 ? 'day' : 'days'}</span>
              </li>)}
            </ul>
          </section>}
        </>}
      </div>

      {/* On the deadline itself all four targets would just close the market. */}
      {weeksLeft > 0 && !deadlineToday && (
        <div className="bg-card border border-border rounded-xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <FastForward className="w-3 h-3" /> Fast forward
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {ffButton('Next match', ff.nextMatch)}
            {ffButton('About a month', ff.aboutAMonth)}
            {ffButton('To the window', ff.toWindow)}
            {ffButton('Rest of season', ff.restOfSeason, true)}
          </div>
          <p className="text-[9px] text-muted-foreground mt-1.5">
            Each one is a tap on the day shown, so it runs exactly what tapping that day runs. Every run stops early for transfer windows, the season review, the sack and a club's approach, because those need you. The last match simmed shows its full report.
          </p>
        </div>
      )}
    </div>
  );
}

export default CalendarScreen;
