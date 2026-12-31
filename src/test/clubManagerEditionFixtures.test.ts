import { describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { loadCareer, playNextEntry, resumeMatch, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { editionCalendar, editionKey, orderEdition, type EditionYear } from '@/lib/clubManagerEditionDates';
import { isoDate } from '@/lib/calDate';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
function start(year: EditionYear, club = 'Chelsea', rules = CAREER_RULES) {
  return turnOnNoSack(startCareer(club, `era${year}`, undefined, undefined, undefined, undefined, rules))!;
}
function step(s: CareerState) {
  const next = playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 }).state;
  expect(next.week).toBe(s.week + 1);
  return next;
}
function totals(s: CareerState) {
  return ['laliga', 'seriea'].map(prefix => Object.keys(s.pairResults?.[prefix + s.startYear] ?? {}).length);
}
function move(s: CareerState, club: string) {
  const league = (club === 'Valencia' ? 'laliga' : 'seriea') + s.startYear;
  const open = { club, league, season: 1, week: s.week, matchesLeft: 1, roll: 0, tier: 1 as const, status: 'accepted' as const };
  const joined = joinClubNow({ ...s, jobHunt: { open, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
  expect(joined?.clubName).toBe(club);
  return reload(joined!)!;
}

describe('Spanish and Italian results from another league', () => {
  it.each([
    [2005, 20050827, 3, 2, '2005-08-28'],
    [2015, 20150822, 5, 2, '2015-08-23'],
    [2020, 20200919, 10, 2, '2020-09-20'],
  ] as const)('carries a partial weekend through two jobs in %i', (year, date, spain, italy, kickoff) => {
    const s = reload(step(step(step(start(year)))))!;
    expect(totals(s)).toEqual([spain, italy]);
    expect(s.editionDates?.resume).toEqual({ step: 3, date });
    const valencia = move(s, 'Valencia');
    const juve = move(valencia, 'Juventus');
    expect(juve.editionDates?.resume?.date).toEqual(date);
    expect(juve.handover?.played).toBe(0);
    expect(isoDate(entryDatesOf(juve)[juve.week])).toBe(kickoff);
    for (const id of ['laliga' + year, 'seriea' + year]) {
      expect(juve.pairResults![id]).toEqual(s.pairResults![id]);
    }
    expect(reload(step(juve))!.table.find(row => row.club === 'Juventus')).toBeDefined();
  });

  it.each([2005, 2015, 2020] as const)('keeps all 40 club diaries in order in %i', year => {
    for (const spain of [true, false]) {
      const field = editionCalendar(year, spain);
      // Convert an original, unordered calendar independently of the new
      // direct-start path. An already sorted fixture list could hide a bug.
      const base = start(year, spain ? 'Valencia' : 'Juventus', { ...CAREER_RULES, directFixtureDates: undefined });
      expect(base.editionDates).toBeUndefined();
      expect(field.clubs.size).toBe(20);
      for (const [clubName, games] of field.clubs) {
        const state = { ...base, clubName, calendar: [...base.calendar] };
        expect(orderEdition(state, year), clubName).toBe(true);
        const days = state.calendar.map(e => editionKey(state, e));
        expect(days).toEqual([...new Set(days)].sort((a, b) => a - b));
        expect(days.filter(d => games.includes(d))).toHaveLength(38);
        expect(days).toContain(field.windows.january);
        expect(days).toContain(field.windows.summer);
      }
    }
  });

  it('holds the September opener until full time and rejects future results or an altered date', () => {
    const s = reload(start(2020))!;
    const half = reload(playNextEntry(s, { noCoach: true }).state)!;
    expect(half.live).toBeDefined();
    expect(totals(half)).toEqual([0, 0]);
    const full = reload(resumeMatch(half, true).state)!;
    expect(totals(full)).toEqual([3, 0]);
    expect(reload({ ...half, pairResults: full.pairResults, world: full.world })).toBeNull();
    expect(reload({ ...full, editionDates: { version: 1, year: 2020, resume: { step: 1, date: 20200913 } } })).toBeNull();
    expect(reload({ ...full, editionDates: { version: 1, year: 2005 } })).toBeNull();
  });

  it('preserves whole rounds in a save without the calendar rule', () => {
    const s = reload(step(start(2005, 'Chelsea', { ...CAREER_RULES, editionFixtureDates: undefined })))!;
    expect(s.editionDates).toBeUndefined();
    expect(totals(s)).toEqual([10, 10]);
    expect(totals(reload(step(s))!)).toEqual([20, 20]);
  });
});
