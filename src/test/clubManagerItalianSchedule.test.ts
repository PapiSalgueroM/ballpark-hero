import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  engineRegistrations, ensureAllEraRosters, loadCareer, restoreEngineRegistrations,
  startCareer, trimCareer, type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { tickingWeeksIn } from '@/lib/worldNights';
import { isoDate } from '@/lib/calDate';
import { italianEntryDates } from '@/lib/clubManagerItalianSchedule';
import { entryDatesOf, kickoffOf, seasonDays } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

const engine = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('2010 Italy'));
});
afterEach(() => {
  restoreEngineRegistrations(engine);
  vi.restoreAllMocks();
});
const open = (club: string, rules = CAREER_RULES, era = 'era2010', spec?: CustomClubSpec) =>
  // This replay holds the original 57-entry version, including its 1 January opener.
  startCareer(club, era, spec, undefined, undefined, undefined, { ...rules, italianWindows: undefined });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

const routes = [
  ['Juventus', 'Catania', '0113', '0127', '0419', '0511'],
  ['Roma', 'Lazio', '0119', '0127', '0419', '0511'],
  ['Napoli', 'Bologna', '0118', '0126', '0419', '0511'],
  ['Inter Milan', 'Genoa', '0112', '0126', '0419', '0511'],
  ['Sampdoria', 'Udinese', '0119', '0126', '0420', '0510'],
  ['AC Milan', 'Bari', '0120', '0126', '0420', '0510'],
  ['Palermo', 'Chievo Verona', '0112', '0125', '0420', '0510'],
  ['Parma', 'Fiorentina', '1214', '0125', '0420', '0510'],
];
const dates = (s: CareerState, type: string) => entryDatesOf(s).flatMap((day, i) =>
  s.calendar[i].type === type ? [isoDate(day).slice(5).replace('-', '')] : []);

it.each(routes)('reserves both paths for %s and %s without importing a score', (a, b, ...path) => {
  for (const name of [a, b]) {
    const s = reload(open(name))!;
    expect(dates(s, 'cup')).toEqual([...path, '0529']);
    expect(isoDate(kickoffOf(s))).toBe('2010-08-28');
    expect(dates(s, 'window')).toEqual(['0101']);
    expect(dates(s, 'league')).toHaveLength(38);
    expect(tickingWeeksIn(s.calendar)).toBe(56);
    const grid = seasonDays(s);
    expect(grid.entryDates).toEqual(entryDatesOf(s));
    expect(grid.entryDays.get((path[0] === '1214' ? 20100000 : 20110000) + Number(path[0]))?.competition).toBe('cup');
    const days = grid.entryDates.map(d => Date.parse(isoDate(d)) / 86400000);
    expect(days.every((d, i) => !i || d - days[i - 1] >= (i === days.length - 1 ? 1 : 3))).toBe(true);
    expect(s.cupBracket!.every(t => !t.winner)).toBe(true);
  }
});

it.each([
  ['Inter Milan', '0223', '0315', '0405', '0413', '0426', '0504'],
  ['Roma', '0216', '0308', '0406', '0412', '0427', '0503'],
  ['AC Milan', '0215', '0309', '0406', '0412', '0427', '0503'],
])('keeps %s in the two European windows and preserves a legacy draw', (club, ...nights) => {
  const current = open(club);
  const old = reload(open(club, { ...CAREER_RULES, italianDates: undefined }))!;
  expect(dates(current, 'uclKo')).toEqual([...nights, '0528']);
  expect(dates(old, 'uclKo').slice(0, 2)).toEqual(['0112', '0119']);
  expect(dates(old, 'cup')).toEqual(['0929', '1124', '0223', '0302', '0420']);
  expect(old.italianDates).toBeUndefined();
  expect(reload({ ...old, italianDates: current.italianDates })).toBeNull();
});

it('moves only a shared final to Wednesday, regardless of which team is at home', () => {
  const s = open('Parma');
  const cup = [{ round: 'F', home: 'Parma', away: 'Roma' }];
  for (const finalist of ['Parma', 'Roma', 'Chelsea']) {
    const ucl = [{ round: 'F', home: 'Porto', away: finalist }];
    const days = italianEntryDates(s, cup, ucl).map(isoDate);
    expect(days.slice(-2)).toEqual(['2011-05-28', finalist === 'Chelsea' ? '2011-05-29' : '2011-06-01']);
    expect(days.slice(0, -1)).toEqual(entryDatesOf(s).map(isoDate).slice(0, -1));
  }
});

it('rejects a broken calendar and keeps other editions and foreign starts unchanged', () => {
  const s = open('Inter Milan');
  const calendar = [...s.calendar];
  const i = calendar.findIndex(e => e.uclRound === 'R16');
  [calendar[i], calendar[i + 1]] = [calendar[i + 1], calendar[i]];
  expect(reload({ ...s, calendar })).toBeNull();
  expect(reload({ ...s, italianDates: { version: 1, opening: 8 } })).toBeNull();
  // Replay the foreign schedule before dated Spanish starts, plus a current foreign start.
  for (const other of [open('Real Madrid', { ...CAREER_RULES, spanishStartDates: undefined }),
    open('Chelsea'), open('Inter Milan', CAREER_RULES, 'era2015')]) {
    expect(other.italianDates).toBeUndefined();
    expect(reload(other)).toBeTruthy();
  }
});
