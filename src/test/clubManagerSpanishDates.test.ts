import { describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  careerFixtureCoverage, customBoardPreview, fixtureFor, loadCareer, playNextEntry, resumeMatch,
  startCareer, trimCareer, type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { entryDatesOf, seasonDays, simToWeek } from '@/lib/clubManagerCalendar';
import { spanishManagerGames } from '@/lib/clubManagerSpanishCalendar';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { isoDate } from '@/lib/calDate';
import { tickingWeeksIn } from '@/lib/worldNights';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const dates = (s: CareerState) => entryDatesOf(s).map(isoDate);
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const open = (club: string, rules = CAREER_RULES, era = 'era2010', custom?: CustomClubSpec) =>
  startCareer(club, era, custom, undefined, undefined, undefined, rules);
function before(s: CareerState, day: string) {
  const end = dates(s).indexOf(day);
  expect(end).toBeGreaterThanOrEqual(s.week);
  while (s.week < end) {
    const w = s.week;
    s = playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: w + 1 }).state;
    expect(s.week).toBe(w + 1);
  }
  return s;
}

it.each(['Real Madrid', 'Barcelona', 'Racing Santander', 'Valencia'])('opens %s on its 38 archived match dates', club => {
  const s = reload(open(club))!;
  expect(s.italianDates?.linked).toBe(1);
  expect(s.italianDates?.resume).toBeUndefined();
  expect(careerFixtureCoverage(s)?.label).toContain('original dates');
  const calendar = dates(s);
  expect(calendar).toEqual([...new Set(calendar)].sort());
  expect(tickingWeeksIn(s.calendar)).toBe(56);
  const archive = spanishManagerGames(s)!;
  expect(archive).toHaveLength(38);
  expect(calendar.filter((_, i) => s.calendar[i].type === 'league')).toEqual(
    archive.map(m => new Date(m.date + ' 00:00:00 UTC').toISOString().slice(0, 10)));
  const run = simToWeek(s, 4);
  expect(run.halt).toBe('window');
  const deadline = reload(run.state)!;
  expect(calendar[deadline.week]).toBe('2010-08-31');
  expect(deadline.windowWeeksLeft).toBe(1);
  const closed = reload(simToWeek(deadline, 4).state)!;
  expect(closed.transferWindow).toBeNull();
  expect(closed.books!.season.weeks).toBe(1);
});

it('keeps existing Spanish calendars and the other three editions on their own schedules', () => {
  const old = open('Real Madrid', { ...CAREER_RULES, spanishStartDates: undefined });
  const original = { ...CAREER_RULES, directFixtureDates: undefined };
  for (const s of [old, ...['era2005', 'era2015', 'era2020'].map(era => open('Real Madrid', original, era))]) {
    const restored = reload(s)!;
    expect(restored.italianDates).toBeUndefined();
    expect(dates(restored)).toEqual(dates(s));
    expect(careerFixtureCoverage(restored)?.label).toContain('dates and scores are simulated');
  }
  expect(reload({ ...old, italianDates: open('Real Madrid').italianDates })).toBeNull();
});

it('uses the replaced club’s match dates for a new club and keeps its name on the draw', () => {
  const spec: CustomClubSpec = { name: 'Puerto Azul', stadium: 'Parque', leagueId: 'laliga2010',
    identity: 'balanced', budgetTier: 'mid', replacedClub: '',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'PA' } };
  spec.replacedClub = customBoardPreview(spec, 'era2010').replaced!;
  const expected = dates(open(spec.replacedClub));
  const s = reload(open(spec.name, CAREER_RULES, 'era2010', spec))!;
  expect(s.italianDates?.linked).toBe(1);
  expect(dates(s)).toEqual(expected);
  expect(careerFixtureCoverage(s)?.label).toContain(spec.replacedClub);
  expect(spanishManagerGames(s)!.every(g => [g.home, g.away].includes(spec.name))).toBe(true);
});

describe('Valencia on deadline day', () => {
  const resume = italianCheckpoint(() => before(turnOnNoSack(open('Valencia'))!, '2011-01-31'));

  it('can save at halftime, finish against Racing and pay for just one game', () => {
    const s = resume();
    expect(seasonDays(s).entryDays.get(20110131)).toMatchObject({
      kind: 'match', opponent: 'Racing Santander', deadline: 'january', windowOpen: true,
    });
    const half = reload(playNextEntry(s).state)!;
    expect(half.live?.opponent).toBe('Racing Santander');
    expect(half.week).toBe(s.week);
    expect(half.transferWindow).toBe('january');
    const full = reload(resumeMatch(half, true).state)!;
    expect(full.transferWindow).toBeNull();
    expect(full.books!.season.weeks).toBe(s.books!.season.weeks + 1);
    expect(full.italianAwayCup!.scorers.nights).toBe(9);
    const next = before(full, '2011-02-06');
    expect(fixtureFor(next, next.calendar[next.week])?.opponent).toBe('Hércules');
  });

  it('rejects a premature cup result, a second deadline and an early close', () => {
    const s = resume();
    const next = before(s, '2011-02-06');
    expect(reload({ ...s, italianAwayCup: next.italianAwayCup })).toBeNull();
    expect(reload({ ...next, italianAwayCup: s.italianAwayCup })).toBeNull();
    expect(reload({ ...s, transferWindow: null, windowWeeksLeft: 0 })).toBeNull();
    expect(reload({ ...s, calendar: [...s.calendar, { type: 'window', round: 0, marketClose: 'january' }] })).toBeNull();
  });
});
