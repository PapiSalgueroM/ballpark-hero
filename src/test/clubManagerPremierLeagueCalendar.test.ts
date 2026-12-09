import { describe, expect, it } from 'vitest';
import { dayOfWeek, daysBetween, isoDate } from '@/lib/calDate';
import { buildCalendar, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, startCareer, leagueOf } from '@/lib/clubManager';
import { dateOfEntries, entryDatesOf, kickoffOf, placePremierEuropeanNights, premierLeagueRoundDates } from '@/lib/clubManagerCalendar';
import { placeNights } from '@/lib/worldNights';

const stamp = PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1;

describe('Club Manager simulated Premier League round dates', () => {
  it('uses five midweeks, seven short turnarounds and a May Sunday finale', () => {
    for (const year of [2026, 2027, 2028, 2030]) {
      const dates = premierLeagueRoundDates(year);
      const midweeks = dates.filter(date => dayOfWeek(date.y, date.m, date.d) === 3);
      const gaps = dates.slice(1).map((date, i) => daysBetween(dates[i], date));
      expect(dates).toHaveLength(38);
      expect(midweeks).toHaveLength(5);
      expect(midweeks[0].m).toBe(12);
      expect(midweeks[1].m === 12 ? midweeks[1].d >= 28 : midweeks[1].m === 1 && midweeks[1].d <= 3).toBe(true);
      expect(midweeks.slice(2).map(date => date.m)).toEqual([1, 2, 3]);
      expect(gaps.filter(gap => gap <= 4)).toHaveLength(7);
      expect(Math.min(...gaps)).toBe(3);
      expect(dates[0]).toMatchObject({ y: year, m: 8 });
      expect(dates.at(-1)).toMatchObject({ y: year + 1, m: 5 });
      expect(dayOfWeek(year + 1, 5, dates.at(-1)!.d)).toBe(0);
    }
    const dates = premierLeagueRoundDates(2026);
    expect(isoDate(dates[0])).toBe('2026-08-22');
    expect(isoDate(dates.at(-1)!)).toBe('2027-05-30');
  });

  it('keeps one managed and background league calendar across actual cup and Europe programmes', () => {
    for (const club of leagueOf('Everton').clubs) {
      const career = startCareer(club, 'now', undefined, undefined, undefined, undefined, {
        premierLeagueRivalAvailability: stamp,
      });
      const dates = entryDatesOf(career);
      expect(dates).toHaveLength(career.calendar.length);
      expect(career.calendar.flatMap((entry, i) => entry.type === 'league' ? [dates[i]] : [])).toEqual(premierLeagueRoundDates(2026));
      expect(dates.slice(1).every((date, i) => daysBetween(dates[i], date) > 0)).toBe(true);
      expect(dates[career.calendar.findIndex(entry => entry.type === 'window')].m).toBe(1);
      expect(kickoffOf(career)).toEqual(premierLeagueRoundDates(2026)[0]);
      expect(entryDatesOf({ ...career, season: 2 }).filter((_, i) => career.calendar[i].type === 'league'))
        .toEqual(premierLeagueRoundDates(2027));
    }
  });

  it('fits an opening super cup and later Europe without changing original dates', () => {
    const calendar = buildCalendar(20, true, true, true);
    const redate = (entries: { type: string }[]) => dateOfEntries(2026, entries, null, true);
    const before = redate(calendar);
    expect(placeNights(calendar, before, [{ place: 'open' }], redate)).toEqual([0]);
    const entries = [{ type: 'oneOff', round: 0 }, ...calendar];
    const anchor = entries.findIndex(entry => entry.type === 'league' && entry.round === 12);
    const [slot] = placePremierEuropeanNights(entries, [anchor], 'uel', redate);
    expect(slot).toBeGreaterThan(anchor);
    entries.splice(slot, 0, { type: 'uel', round: 0 });
    const after = redate(entries);
    expect(daysBetween(after[0], after[1])).toBe(3);
    expect(after.slice(1).every((date, i) => daysBetween(after[i], date) > 0)).toBe(true);
    const retainsDate = (type: string) => ['league', 'cup', 'window'].includes(type);
    const preservedAfter = after.filter((_, i) => retainsDate(entries[i].type));
    const left = after.slice(0, slot).filter((_, i) => retainsDate(entries[i].type)).at(-1)!;
    const right = after.find((_, i) => i > slot && retainsDate(entries[i].type))!;
    expect(daysBetween(left, after[slot])).toBeGreaterThanOrEqual(3);
    expect(daysBetween(after[slot], right)).toBeGreaterThanOrEqual(3);
    expect(preservedAfter).toEqual(before.filter((_, i) => retainsDate(calendar[i].type)));
  });

  it('allows three days around every scheduled European match without dropping competition nights', () => {
    const fixtureTypes = new Set(['league', 'cup', 'oneOff', 'uclNight', 'uel']);
    const european = (entry: { type: string }) => entry.type === 'uclNight' || entry.type === 'uel';
    let nights = 0;
    for (const club of leagueOf('Everton').clubs) {
      const career = startCareer(club, 'now', undefined, undefined, undefined, undefined, { premierLeagueRivalAvailability: stamp });
      const legacy = startCareer(club);
      const dates = entryDatesOf(career);
      const fixtures = career.calendar.flatMap((entry, i) => fixtureTypes.has(entry.type) ? [{ entry, date: dates[i] }] : []);
      const calendarNights = career.calendar.filter(european).map(entry => entry.night);
      expect(calendarNights).toEqual(legacy.calendar.filter(european).map(entry => entry.night));
      nights += calendarNights.length;
      for (let i = 1; i < fixtures.length; i += 1) {
        const first = fixtures[i - 1];
        const second = fixtures[i];
        if (!european(first.entry) && !european(second.entry)) continue;
        expect(daysBetween(first.date, second.date), `${club}, ${isoDate(first.date)} to ${isoDate(second.date)}`).toBeGreaterThanOrEqual(3);
      }
    }
    expect(nights).toBeGreaterThan(0);
  });

  it('retains old unmarked, historical and non-Premier dates, including historic late start', () => {
    const calendar = buildCalendar(20, true, true, true);
    const state = { calendar, startYear: 2026, season: 1, eraId: 'now', clubName: 'Everton' };
    const historical = { ...state, eraId: 'era2020', startYear: 2020 };
    const outside = { ...state, clubName: 'Real Madrid' };
    for (const legacy of [historical, outside]) {
      expect(entryDatesOf({ ...legacy, premierLeagueRivalAvailability: stamp })).toEqual(entryDatesOf(legacy));
    }
    expect(entryDatesOf(state)).toEqual(dateOfEntries(2026, calendar));
    expect(isoDate(kickoffOf(state))).toBe('2026-08-08');
    expect(isoDate(kickoffOf(historical))).toBe('2020-09-12');
    expect(entryDatesOf({ ...state, premierLeagueRivalAvailability: stamp })).not.toEqual(entryDatesOf(state));
  });
});
