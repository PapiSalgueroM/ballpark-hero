import { describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { careerFixtureCoverage, fixtureFor, loadCareer, playNextEntry, resumeMatch, startCareer, trimCareer,
  type CareerState } from '@/lib/clubManager';
import { entryDatesOf, simToWeek } from '@/lib/clubManagerCalendar';
import { deadlineIndex } from '@/lib/clubManagerItalianSchedule';
import { isoDate } from '@/lib/calDate';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const days = (s: CareerState) => entryDatesOf(s).map(isoDate);
function start(club: string, year: number, rules = CAREER_RULES) {
  return turnOnNoSack(startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, rules))!;
}
function advance(c: CareerState, week: number) {
  while (c.week < week) {
    const next = playNextEntry(c, { noCoach: true, skipHalftime: true, untilWeek: c.week + 1 }).state;
    expect(next.week).toBe(c.week + 1);
    c = next;
  }
  return reload(c)!;
}

describe('historical jobs starting directly in Italy and Spain', () => {
  it.each([
    [2005, 'Valencia', '2005-08-27', 3],
    [2005, 'Juventus', '2005-08-28', 10],
    [2015, 'Valencia', '2015-08-22', 5],
    [2015, 'Juventus', '2015-08-23', 10],
    [2020, 'Valencia', '2020-09-13', 7],
    [2020, 'Juventus', '2020-09-20', 6],
  ] as const)('starts %i %s on its own opening day', (year, club, kickoff, scores) => {
    const s = reload(start(club, year))!;
    expect(careerFixtureCoverage(s)?.label).toContain('original dates');
    expect(days(s)[0]).toBe(kickoff);
    const id = (club === 'Valencia' ? 'laliga' : 'seriea') + year;
    const full = advance(s, 1);
    expect(Object.keys(full.pairResults![id])).toHaveLength(scores);
    expect(full.table.reduce((n, t) => n + t.w + t.d + t.l, 0)).toBe(scores * 2);
    expect(reload({ ...s, table: full.table, pairResults: full.pairResults })).toBeNull();
  });

  it.each([
    [2015, 'Rayo Vallecano', 'Deportivo La Coruña'],
    [2020, 'Real Betis', 'Osasuna'],
  ] as const)('keeps the %i window open at halftime and closes it after the 1 February game', (year, club, opponent) => {
    const startState = start(club, year);
    const last = deadlineIndex(startState, 'january');
    expect(days(startState).filter(d => d === (year + 1) + '-02-01')).toHaveLength(1);
    expect(days(startState)[last]).toBe((year + 1) + '-02-01');
    expect(fixtureFor(startState, startState.calendar[last])?.opponent).toBe(opponent);
    const s = advance(startState, last);
    expect(s.transferWindow).toBe('january');
    expect(s.windowWeeksLeft).toBe(1);
    const half = reload(playNextEntry(s, { noCoach: true }).state)!;
    expect(half.live).toBeTruthy();
    expect(half.transferWindow).toBe('january');
    // Other nations still play their proportional round at kickoff.
    // These two countries use the last completed day until full time.
    expect(half.editionDates).toEqual(s.editionDates);
    for (const id of ['laliga' + year, 'seriea' + year]) {
      expect(half.pairResults![id]).toEqual(s.pairResults![id]);
    }
    expect(half.table).toEqual(s.table);
    const full = reload(resumeMatch(half, true).state)!;
    expect(full.transferWindow).toBeNull();
    expect(full.windowWeeksLeft).toBe(0);
    expect(full.week).toBe(last + 1);
    expect(reload({ ...full, transferWindow: 'january', windowWeeksLeft: 1 })).toBeNull();
  });

  it('stops the fast forward on the October deadline and only counts paid weeks', () => {
    const c = start('Juventus', 2020);
    const close = deadlineIndex(c, 'summer');
    expect(days(c)[close]).toBe('2020-10-05');
    const result = simToWeek(c, close + 2);
    const before = reload(result.state)!;
    expect(before.week).toBe(close);
    expect(before.transferWindow).toBe('summer');
    const after = advance(before, close + 1);
    expect(after.transferWindow).toBeNull();
    expect(after.books!.season.weeks).toBe(before.books!.season.weeks);
    expect(after.editionDates!.resume!.date).toBe(20201005);
  });

  it('keeps earlier saves on the date they previously showed', () => {
    const old = start('Juventus', 2005, { ...CAREER_RULES, directFixtureDates: undefined });
    expect(days(old)[0]).toBe('2005-08-13');
    const s = advance(old, 1);
    expect(s.editionDates).toBeUndefined();
    expect(Object.keys(s.pairResults!.seriea2005)).toHaveLength(10);
    expect(days(s)).toEqual(days(old));
    expect(reload({ ...s, editionDates: { version: 1, year: 2005 } })).toBeNull();
  });
});
