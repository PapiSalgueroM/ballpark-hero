import { act, cleanup, fireEvent, render, renderHook, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { addDays, isoDate, shortDate, type CalDate } from '@/lib/calDate';
import { entryDatesOf, joinClubNow, seasonDays, simToDate, targetWeekForCalendarDate } from '@/lib/clubManagerCalendar';
import {
  applyForJob, loadCareer, playNextEntry, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, SAVE_KEY, startCareer, trimCareer,
} from '@/lib/clubManager';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));
afterEach(() => { cleanup(); saveFence.release(SAVE_KEY); localStorage.clear(); vi.restoreAllMocks(); });

const raw = () => localStorage.getItem(SAVE_KEY)!;
const reload = (state: NonNullable<ReturnType<typeof loadCareer>>) => loadCareer(JSON.stringify(trimCareer(state)))!;
const leagueCalendar = { premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1 } as const;

function seed(name = 'calendar-accepted-date-read') {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 12));
  return vi.spyOn(Math, 'random').mockImplementation(keyedRng(name));
}

async function appoint() {
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('clubSelect'));
  act(() => app.result.current.chooseClub('Everton'));
  await act(async () => { await app.result.current.confirmClub('now'); });
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  return app;
}

async function reopen() {
  const app = renderHook(() => useClubManager());
  await waitFor(() => expect(app.result.current.phase).toBe('resume'));
  act(() => app.result.current.openSlot(1));
  await waitFor(() => expect(app.result.current.phase).toBe('hub'));
  return app;
}

function calendar(api: ReturnType<typeof useClubManager>) {
  const view = render(<CalendarScreen career={api.career!} onSimTo={api.simToWeek} onSetTraining={api.setTraining} />);
  const cell = (date: CalDate) => within(view.getByTestId('cm-calendar-grid'))
    .getByRole('button', { name: new RegExp('^' + shortDate(date) + ':') });
  return {
    ...view, cell,
    advance: async (date: CalDate) => {
      fireEvent.click(cell(date));
      await act(async () => {
        fireEvent.click(view.getByRole('button', { name: 'Sim to ' + shortDate(date) }));
      });
    },
  };
}

it('keeps the requested quiet date separate from the unplayed fixture, through refusal, retry, and reopening', async () => {
  const random = seed();
  const app = await appoint();
  const before = raw(), career = app.result.current.career!;
  const [first, next] = entryDatesOf(career);
  const target = addDays(first, 2), anotherDay = addDays(target, 1);
  expect([isoDate(first), isoDate(target), isoDate(next)]).toEqual(['2026-08-22', '2026-08-24', '2026-08-29']);
  const calendarBefore = calendar(app.result.current);
  const put = Storage.prototype.setItem;
  const attempted: string[] = [];
  let refused = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === SAVE_KEY) {
      attempted.push(value);
      if (refused) throw new DOMException('Full', 'QuotaExceededError');
    }
    return put.call(this, name, value);
  });
  await calendarBefore.advance(target);
  await waitFor(() => expect(app.result.current.saveFailed).toBe(true));
  expect(raw()).toBe(before);
  const prepared = attempted[0];
  expect(JSON.parse(prepared).calendarAdvance).toEqual({ club: 'Everton', season: 1, week: 1, date: '2026-08-24' });
  const draws = random.mock.calls.length;
  refused = false;
  await act(async () => { await app.result.current.retrySave(); });
  expect(raw()).toBe(prepared);
  expect(random.mock.calls).toHaveLength(draws);
  expect(app.result.current.saveFailed).toBe(false);
  const accepted = loadCareer(prepared)!;
  expect(accepted.resultLog).toEqual([expect.objectContaining({ week: 0, opp: 'Crystal Palace', score: '3-1' })]);
  expect(entryDatesOf(accepted)).toEqual(entryDatesOf(career));
  calendarBefore.unmount();
  app.unmount();

  const resumed = await reopen();
  expect(raw()).toBe(prepared);
  const calendarAfter = calendar(resumed.result.current);
  expect(calendarAfter.cell(target)).toHaveAttribute('aria-current', 'date');
  expect(calendarAfter.cell(next)).not.toHaveAttribute('aria-current');
  fireEvent.click(calendarAfter.cell(next));
  expect(calendarAfter.getByRole('button', { name: 'Sim to ' + shortDate(next) })).toBeVisible();
  expect(raw()).toBe(prepared);
  await calendarAfter.advance(anotherDay);
  expect(seasonDays(resumed.result.current.career!).today).toEqual(anotherDay);
  expect(loadCareer(raw())!.resultLog).toEqual(accepted.resultLog);
  expect(loadCareer(raw())!.week).toBe(accepted.week);
  await act(async () => { await resumed.result.current.quickPlay(); });
  const afterMatch = loadCareer(raw())!;
  expect(afterMatch.resultLog).toHaveLength(2);
  expect(afterMatch).not.toHaveProperty('calendarAdvance');
  expect(entryDatesOf(afterMatch)[1]).toEqual(next);
});

it('stops at the real January interruption and records the date only when play resumes to it', () => {
  seed('calendar-january-cut');
  let state = turnOnNoSack(startCareer('Everton', 'now', undefined, undefined, undefined, undefined, leagueCalendar));
  const window = state.calendar.findIndex(entry => entry.type === 'window');
  while (state.week < window) {
    const turn = playNextEntry(state, { skipHalftime: true, untilWeek: window });
    expect(turn.state.week).toBeGreaterThan(state.week);
    state = turn.state;
  }
  const dates = entryDatesOf(state);
  const target = dates[window + 1];
  const interrupted = simToDate(state, target)!;
  expect(interrupted.halt).toBe('window');
  expect(interrupted.state.week).toBe(window + 1);
  expect(interrupted.state).not.toHaveProperty('calendarAdvance');
  const next = simToDate(reload(interrupted.state), target)!;
  expect(next.halt).toBeNull();
  expect(next.state.week).toBe(window + 2);
  expect(seasonDays(reload(next.state)).today).toEqual(target);
});

it('ignores malformed and displaced boundaries and preserves the original end of the season', () => {
  seed('calendar-interval');
  const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, leagueCalendar);
  const dates = entryDatesOf(initial), target = addDays(dates[0], 2);
  const reached = simToDate(initial, target)!.state;
  const boundary = reached.calendarAdvance!;
  const { calendarAdvance: removed, ...earlier } = reached;
  expect(removed).toEqual(boundary);
  expect(reload(earlier)).not.toHaveProperty('calendarAdvance');
  expect(seasonDays(reload(earlier)).today).toEqual(dates[1]);
  for (const date of ['2026-08-32', '2026-08-20', isoDate(dates[1])]) {
    const copy = { ...reached, calendarAdvance: { ...boundary, date } };
    expect(seasonDays(reload(copy)).today).toEqual(dates[1]);
    expect(reload(copy).calendarAdvance).toEqual(copy.calendarAdvance);
  }
  const reopenedSchedule = { ...reached };
  delete reopenedSchedule.premierLeagueRivalAvailability;
  const rebookedNext = entryDatesOf(reopenedSchedule)[1];
  expect(isoDate(rebookedNext) < isoDate(target)).toBe(true);
  expect(seasonDays(reload(reopenedSchedule)).today).toEqual(rebookedNext);
  const last = dates.at(-1)!;
  expect(targetWeekForCalendarDate(initial, dates, last)).toBe(initial.calendar.length);
  expect(simToDate(initial, addDays(last, 1))).toBeNull();
  expect(initial.resultLog).toEqual([]);
});

it('does not take the previous job\'s accepted date into a normal midseason appointment', () => {
  const random = seed('cm-annual-icc-qualifier');
  let state = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, leagueCalendar));
  const targetApplication = '2026-11-28';
  for (let turns = 0; turns < state.calendar.length && state.jobHunt?.open?.status !== 'accepted'; turns++) {
    const dates = entryDatesOf(state);
    if (!state.jobHunt?.open && state.week > 0 && isoDate(dates[state.week - 1]) === targetApplication) {
      random.mockReturnValue(0);
      const applied = applyForJob(state, 'Nantes');
      expect(applied).toBeTruthy();
      state = applied!;
      random.mockImplementation(keyedRng('cm-annual-icc-qualifier'));
    }
    const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
    expect(next.state.week).toBeGreaterThan(state.week);
    state = next.state;
  }
  expect(state.jobHunt?.open?.status).toBe('accepted');
  expect(state.jobHunt?.open?.club).toBe('Nantes');
  const target = entryDatesOf(state)[state.week];
  const reached = simToDate(state, target)!;
  expect(reached.state.calendarAdvance?.club).toBe('Arsenal');
  const joined = joinClubNow(reload(reached.state));
  expect(joined?.clubName).toBe('Nantes');
  expect(joined).not.toHaveProperty('calendarAdvance');
  expect(seasonDays(reload(joined!)).today).toEqual(seasonDays({ ...joined!, calendarAdvance: reached.state.calendarAdvance }).today);
});
