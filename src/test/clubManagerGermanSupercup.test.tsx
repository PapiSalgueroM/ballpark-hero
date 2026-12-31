import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { useClubManager } from '@/hooks/useClubManager';
import { germanOpeningEdition, historicalGermanDate } from '@/data/soccerGermanSupercup';
import {
  SAVE_KEY, loadCareer, oneOffRowOf, oneOffSliceRow, registerLeagueOverrides,
  startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { CalendarScreen } from '@/components/club-manager/CalendarScreen';
import { entryDatesOf, fixtureAdjustments, seasonDays, shortDate } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { superCupView } from '@/lib/clubManagerWorldView';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
}));
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('german supercup')); });
afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

function open(year: number, club: string, marked = true) {
  return startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, {
    historicalGermanTier: 1, historicalGermanPyramid: 1, historicalMatchdayCover: 1,
    ...(marked ? { historicalGermanSeasons: 1 as const } : {}),
  });
}
const reload = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)));

it('uses the real year for all 17 venues, with no earlier official final or assumed future ground', () => {
  const clock = { startYear: 2005, historicalGermanSeasons: 1 as const };
  let doubles = 0;
  const dates = ['08-07', '07-23', '08-12', '07-27', '08-13', '08-01', '08-14', '08-05',
    '08-12', '08-03', '09-30', '08-17', '07-30', '08-12', '08-17', '08-16', '08-22'];
  for (let year = 2010; year <= 2026; year++) {
    const record = germanOpeningEdition(year)!;
    expect(record.date).toBe(year + '-' + dates[year - 2010]);
    expect(record.venue).toBe(year === 2010 ? 'n' : [2020, 2023, 2024].includes(year) ? 'c' : 'w');
    if (record.champion === record.cup) doubles++;
    const row = oneOffSliceRow(clock, { v: 1, row: 'ger-2026', s: year - 2004 });
    expect(row).toMatchObject({ year, venue: record.venue, place: [2020, 2021].includes(year) ? 'dated' : 'open',
      entry: 'champCup', double: 'leagueRunnerUp', decider: 'pens' });
    expect(isoDate(row!.on!)).toBe(record.date);
  }
  expect(doubles).toBe(9);
  expect(historicalGermanDate(2020)).toBe('30 September 2020');
  expect(germanOpeningEdition(2027)).toBeNull();
  expect(germanOpeningEdition(2009)).toBeNull();
  expect(oneOffSliceRow(clock, { v: 1, row: 'ger-2026', s: 5 })).toBeNull();
  expect(oneOffSliceRow(clock, { v: 1, row: 'ger-2026', s: 23 })?.on).toBeUndefined();
});

it.each([
  [2010, 'Schalke 04', 'Impuls Arena', true], [2015, 'Wolfsburg', 'Volkswagen Arena', false],
] as const)('keeps the %i opening field separate from the next earned place', (year, rival, ground, double) => {
  const watching = reload(open(year, 'Werder Bremen'))!;
  const show = superCupView(watching);
  expect(show.clubs.map(c => c.club)).toEqual(['Bayern Munich', rival]);
  expect(show.clubs[1].why).toContain(double ? 'runners up' : 'winners');
  expect(show.ground).toContain(ground);
  expect(show.ground).toContain(historicalGermanDate(year)!);
  expect(show.stub).toContain(double ? 'beat Schalke 04 2-0' : 'won 5-4 on penalties');
  expect(show.mark).toContain('before you joined');
  expect(show.mine).toBe(false);
  expect(show.matches).toHaveLength(0);
  expect(show.winner).toBeUndefined();
  expect(watching.calendar.some(e => e.type === 'oneOff')).toBe(false);
  for (const club of ['Bayern Munich', rival]) {
    const manager = reload(open(year, club))!;
    expect(manager.worldComps?.dsc?.skip).toBe('seasonOne');
    expect(manager.calendar.some(e => e.type === 'oneOff')).toBe(false);
    expect(superCupView(manager)).toEqual({ ...show, mine: true });
    expect(manager.trophies).toHaveLength(0);
  }
});

it('keeps the unofficial years out of a 2005 career', () => {
  const early = reload(open(2005, 'Bayern Munich'))!;
  expect(early.historicalGermanSeasons).toBe(1);
  expect(early.worldComps?.dsc).toBeUndefined();
  expect(superCupView(early).stub).toContain('returns in 2010');
  expect(oneOffRowOf({ ...early, season: 5 })).toBeNull();
  expect(oneOffRowOf({ ...early, season: 6 })?.venue).toBe('n');
});

it('reserves 30 September in new saves without moving any league game or changing older starts', () => {
  const fixed = (marked: boolean) => {
    vi.mocked(Math.random).mockImplementation(keyedRng('September final'));
    return reload(open(2020, 'Bayern Munich', marked))!;
  };
  const legacy = fixed(false), state = fixed(true);
  const entries = (s: CareerState) => {
    const dates = entryDatesOf(s);
    return s.calendar.map((e, i) => [e.type, isoDate(dates[i])]);
  };
  const before = entries(legacy), after = entries(state);
  expect(legacy.historicalGermanSeasons).toBeUndefined();
  expect(legacy.worldComps?.dsc).toBeUndefined();
  expect(oneOffRowOf(legacy)).toBeNull();
  expect(before[3]).toEqual(['uclGroup', '2020-09-30']);
  expect(after[3]).toEqual(['oneOff', '2020-09-30']);
  expect(after[5]).toEqual(['uclGroup', '2020-10-07']);
  expect(after.filter((_, i) => i !== 3 && i !== 5)).toEqual(before.filter((_, i) => i !== 3));
  expect(state.worldSeed).toBe(legacy.worldSeed);
  expect(state.cupBracket).toEqual(legacy.cupBracket);
  expect(state.squad).toEqual(legacy.squad);
  expect(reload({ ...state, historicalGermanPyramid: undefined })).toBeNull();
  expect(reload(legacy)?.calendar).toEqual(legacy.calendar);
});

it('lets both managers play the late 2020 final and gives a second-tier viewer the same draw', async () => {
  const { result } = renderHook(() => useClubManager());
  await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
  act(() => result.current.chooseClub('Borussia Dortmund', 'era2020'));
  act(() => result.current.confirmClub('era2020'));
  await waitFor(() => expect(result.current.phase).toBe('hub'));
  const career = loadCareer()!;
  expect(career.historicalGermanSeasons).toBe(1);
  for (const manager of [career, reload(open(2020, 'Bayern Munich'))!, reload(open(2020, 'St. Pauli'))!]) {
    const view = superCupView(manager);
    expect(view.matches).toHaveLength(1);
    expect(view.matches[0]).toMatchObject({ home: 'Bayern Munich', away: 'Borussia Dortmund', homeGoals: null, awayGoals: null });
    expect(view.clubs[1].why).toContain('runners up');
    expect(view.ground).toContain('Allianz Arena');
    expect(isoDate(entryDatesOf(manager)[0])).toBe('2020-09-19');
    expect(isoDate(view.matches[0].date!)).toBe('2020-09-30');
    expect(view.mark).toContain('30 September 2020');
    expect(view.winner).toBeUndefined();
    expect(view.mine).toBe(manager.clubName !== 'St. Pauli');
    expect(manager.calendar.filter(e => e.type === 'oneOff')).toHaveLength(view.mine ? 1 : 0);
  }
});

it('shows the actual first European opponent on the rescheduled day without advancing', () => {
  const state = reload(open(2020, 'Bayern Munich'))!;
  const days = seasonDays(state);
  const moved = fixtureAdjustments(state, days);
  expect(moved).toHaveLength(1);
  const [{ first, fixture }] = moved;
  expect(isoDate(first.day)).toBe('2020-09-30');
  expect(isoDate(fixture.date)).toBe('2020-10-07');
  expect(fixture.opponent).toBeTruthy();
  const onSimTo = vi.fn(), write = vi.spyOn(Storage.prototype, 'setItem');
  render(<CalendarScreen career={state} onSimTo={onSimTo} onSetTraining={vi.fn()} />);
  fireEvent.click(screen.getByText(/European date changes/));
  const jump = within(screen.getByRole('list')).getByRole('button');
  expect(jump).toHaveTextContent(fixture.opponent!);
  expect(jump).toHaveTextContent(shortDate(first.day) + ' to ' + shortDate(fixture.date));
  expect(jump).toHaveTextContent('The German Supercup takes that date.');
  fireEvent.click(jump);
  expect(screen.getByTestId('cm-calendar-day')).toHaveTextContent(fixture.opponent!);
  expect(screen.getByTestId('cm-calendar-day')).toHaveTextContent('The German Supercup takes that date.');
  expect(onSimTo).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  days.entryDays.delete(fixture.key);
  expect(fixtureAdjustments(state, days)).toEqual([]);
  for (const other of [open(2020, 'St. Pauli'), open(2020, 'Bayern Munich', false)]) {
    expect(fixtureAdjustments(other, seasonDays(other))).toEqual([]);
  }
});
