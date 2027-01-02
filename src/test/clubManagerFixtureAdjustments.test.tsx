import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  loadCareer, playNextEntry, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, startCareer, type CareerState,
  setTrainingPlan, setShortTurnaroundRecovery, lastShortTurnaroundRecovery,
} from '@/lib/clubManager';
import {
  dateKey, daysBetween, entryDatesOf, fixtureAdjustments,
  premierLeagueRoundDates, seasonDays, shortDate,
} from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { keyedRng } from '@/lib/keyedRng';

const originalRandom = Math.random;
afterEach(() => { cleanup(); vi.restoreAllMocks(); Math.random = originalRandom; });

function opening(club = 'Arsenal') {
  // The kickoff path plays through December. Recording every simulation
  // draw in a mock retains thousands of calls the tests never inspect.
  // The no-draw check below still spies on the exact calendar read.
  Math.random = keyedRng('fixture-review|' + club);
  return startCareer(club, 'now', undefined, undefined, undefined, undefined, {
    premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
  });
}
const changes = (state: CareerState) => fixtureAdjustments(state, seasonDays(state));
const retained = (type: string) => ['league', 'cup', 'oneOff', 'window'].includes(type);

it.each(['Arsenal', 'Aston Villa', 'Manchester City', 'Manchester United'])('protects every domestic date when moving a %s match', club => {
  const c = opening(club);
  const dates = entryDatesOf(c);
  const base = { ...c, calendar: c.calendar.filter(e => e.type !== 'uclNight') };
  const initial = entryDatesOf(base);
  expect(dates.filter((_, i) => retained(c.calendar[i].type))).toEqual(initial.filter((_, i) => retained(base.calendar[i].type)));
  expect(dates.filter((_, i) => c.calendar[i].type === 'league')).toEqual(premierLeagueRoundDates(2026));
  const random = vi.spyOn(Math, 'random');
  random.mockClear();
  const before = JSON.stringify(c);
  const moves = changes(c);
  expect(moves).toHaveLength(1);
  expect(moves[0].first.reason).toBe('after');
  expect(isoDate(moves[0].first.neighbour)).toBe('2026-12-02');
  expect(isoDate(moves[0].first.day)).toBe('2026-12-03');
  expect(isoDate(moves[0].fixture.date)).toBe('2026-12-09');
  expect(new Set(moves.map(m => m.fixture.key)).size).toBe(moves.length);
  for (const { fixture, first, minimumGap } of moves) {
    const week = fixture.weekIdx!;
    expect(c.calendar[week].type).toBe('uclNight');
    expect(dateKey(first.day)).toBeLessThan(fixture.key);
    expect(fixture.opponent).toBeTruthy();
    expect(fixture.date).toEqual(dates[week]);
    if (first.reason !== 'fixed') expect(Math.abs(daysBetween(first.neighbour, first.day))).toBeLessThan(minimumGap);
    for (const [i, e] of c.calendar.entries()) {
      if (i !== week && ['uclNight', 'league', 'cup', 'oneOff'].includes(e.type)) {
        expect(Math.abs(daysBetween(fixture.date, dates[i]))).toBeGreaterThanOrEqual(minimumGap);
      }
    }
  }
  expect(JSON.stringify(c)).toBe(before);
  expect(random).not.toHaveBeenCalled();
  expect(changes(loadCareer(before)!)).toEqual(moves);
});

it('jumps to a dated game without advancing or writing and keeps the confirmed reason after kickoff', () => {
  let c = opening();
  const { first, fixture } = changes(c)[0];
  const onSimTo = vi.fn(), write = vi.spyOn(Storage.prototype, 'setItem');
  const { unmount } = render(<CalendarScreen career={c} onSimTo={onSimTo} onSetTraining={vi.fn()} />);
  fireEvent.click(screen.getByText(/European date changes/));
  const row = within(screen.getByRole('list')).getAllByRole('button')[0];
  expect(row).toHaveTextContent(fixture.opponent!);
  expect(row).toHaveTextContent(shortDate(first.day) + ' to ' + shortDate(fixture.date));
  fireEvent.click(row);
  const day = screen.getByTestId('cm-calendar-day');
  expect(day).toHaveTextContent(fixture.opponent!);
  expect(day).toHaveTextContent('First choice was ' + shortDate(first.day));
  expect(day).toHaveTextContent(shortDate(fixture.date));
  expect(onSimTo).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  unmount();
  for (let i = 0; i < 100 && c.week <= fixture.weekIdx!; i++) c = playNextEntry(c, { skipHalftime: true }).state;
  expect(c.week).toBeGreaterThan(fixture.weekIdx!);
  const played = changes(loadCareer(JSON.stringify(c))!).find(a => a.fixture.key === fixture.key)!;
  expect(played.first).toEqual(first);
  expect(played.fixture.opponent).toBe(fixture.opponent);
  expect(played.fixture.res).toMatch(/^[WDL]$/);
  expect(isoDate(played.fixture.date)).toBe(isoDate(fixture.date));
});

it('keeps a named order through intensity changes and applies short recovery once after a reload', () => {
  let c = opening();
  const playerId = c.squad[0].id;
  const recoveryWeek = { v: 2, intensity: 'double', playerId, season: c.season, club: c.clubName };
  c = setTrainingPlan(c, { focus: 'youth', intensity: 'double', recoveryWeek });
  const save = vi.fn((enabled: boolean) => {
    c = setShortTurnaroundRecovery(c, enabled);
    return true;
  });
  const screenFor = () => <CalendarScreen career={c} onSimTo={vi.fn()} onSetMidweekRecovery={save}
    onSetTraining={plan => { c = setTrainingPlan(c, plan); }} />;
  const view = render(screenFor());
  expect(screen.getByRole('region', { name: 'Upcoming short turnarounds' })).toHaveTextContent(/days/);
  fireEvent.click(screen.getByRole('button', { name: 'Light training for short turnarounds' }));
  expect(save).toHaveBeenCalledOnce();
  view.rerender(screenFor());
  fireEvent.click(screen.getByRole('button', { name: /^Normal/ }));
  c = loadCareer(JSON.stringify(c))!;
  expect(c.training).toEqual({ focus: 'youth', intensity: 'normal', recoveryWeek, shortTurnaround: 'light' });
  let applied;
  for (let i = 0; i < 24 && !applied; i++) {
    const step = playNextEntry(c, { skipHalftime: true });
    c = step.state;
    if (step.kind === 'match') applied = step.report.shortTurnaroundRecovery;
  }
  expect(applied).toBeTruthy();
  expect(applied.days).toBeGreaterThan(0);
  expect(applied.days).toBeLessThanOrEqual(4);
  c = loadCareer(JSON.stringify(c))!;
  expect(lastShortTurnaroundRecovery(c)).toMatchObject({ fromWeek: applied.fromWeek, nextWeek: applied.nextWeek, opponent: applied.opponent });
  view.rerender(screenFor());
  expect(screen.getByText(/Light recovery/)).toHaveTextContent(applied.opponent);
  fireEvent.click(screen.getByRole('button', { name: 'Light training for short turnarounds' }));
  expect(c.training?.shortTurnaround).toBeUndefined();
});

it('reports a failed save and refuses to overwrite a newer recovery setting', () => {
  const c = opening();
  const save = vi.fn(() => false);
  const screenFor = () => <CalendarScreen career={c} onSimTo={vi.fn()} onSetMidweekRecovery={save} onSetTraining={vi.fn()} />;
  const view = render(screenFor());
  const toggle = screen.getByRole('button', { name: 'Light training for short turnarounds' });
  fireEvent.click(toggle);
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save');
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  c.training = { focus: 'youth', intensity: 'light', shortTurnaround: 'future' as 'light' };
  view.rerender(screenFor());
  expect(toggle).toBeDisabled();
  fireEvent.click(toggle);
  expect(save).toHaveBeenCalledOnce();
  expect(c.training.shortTurnaround).toBe('future');
});

it('hides suggestions for unsupported careers, changed nights and unsettled opponents', () => {
  expect(changes(startCareer('Arsenal'))).toEqual([]);
  expect(changes(opening('Everton'))).toEqual([]);
  expect(changes(opening('Real Madrid'))).toEqual([]);
  const c = opening();
  const days = seasonDays(c);
  const [{ fixture }] = fixtureAdjustments(c, days);
  days.entryDays.get(fixture.key)!.potential = true;
  expect(fixtureAdjustments(c, days).some(a => a.fixture.key === fixture.key)).toBe(false);
  c.calendar.filter(e => e.type === 'uclNight').at(-1)!.night!.n = 0;
  expect(fixtureAdjustments(c, days)).toEqual([]);
});
