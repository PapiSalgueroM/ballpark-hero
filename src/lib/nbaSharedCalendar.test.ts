import { describe, expect, it } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason, NBA_SHARED_ROUNDS } from './nbaSharedSeason';
import { createNbaSharedCalendar, nbaSharedLastTradeRound, nbaSharedRoundWindows, validNbaSharedCalendar } from './nbaSharedCalendar';

describe('NBA Shared Season calendar', () => {
  it('covers the whole pinned regular season with 41 consecutive inclusive round windows', () => {
    const opening = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });
    expect(opening.calendar).toEqual({ version: 1, regularStart: '2026-10-20', regularEnd: '2027-04-11', tradeDeadline: '2027-02-11' });
    const periods = nbaSharedRoundWindows(opening);
    expect(periods).toHaveLength(opening.league.schedule!.length);
    expect(periods[0]).toEqual({ round: 1, start: '2026-10-20', end: '2026-10-24' });
    expect(periods.at(-1)?.end).toBe('2027-04-11');
    const dateInDays = (day: string) => Date.parse(day) / 86_400_000;
    const widths = periods.map(({ round, start, end }, index) => {
      expect(round).toBe(index + 1);
      if (index > 0) expect(dateInDays(start) - dateInDays(periods[index - 1].end)).toBe(1);
      return dateInDays(end) - dateInDays(start) + 1;
    });
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBe(dateInDays('2027-04-11') - dateInDays('2026-10-20') + 1);

    const { calendar: _calendar, ...legacy } = opening;
    expect(nbaSharedRoundWindows(legacy)).toEqual([]);
    const { calendar: _dated, ...datedResults } = advanceNbaSharedSeason(opening, 7);
    expect(JSON.stringify(datedResults)).toBe(JSON.stringify(advanceNbaSharedSeason(legacy, 7)));
  });

  it('models a future season on the same month and day template and accepts only valid dated windows', () => {
    const calendar = createNbaSharedCalendar(2027);
    expect(calendar).toEqual({ version: 1, regularStart: '2027-10-20', regularEnd: '2028-04-11', tradeDeadline: '2028-02-11' });
    expect(validNbaSharedCalendar(calendar, 2027, NBA_SHARED_ROUNDS)).toBe(true);
    expect(validNbaSharedCalendar(calendar, 2026, NBA_SHARED_ROUNDS)).toBe(false);
    expect(validNbaSharedCalendar({ ...calendar, version: 2 }, 2027, NBA_SHARED_ROUNDS)).toBe(false);
    expect(validNbaSharedCalendar({ ...calendar, regularEnd: '2028-04-31' }, 2027, NBA_SHARED_ROUNDS)).toBe(false);
    expect(validNbaSharedCalendar({ ...calendar, regularStart: '2027-12-31', regularEnd: '2028-01-01' }, 2027, NBA_SHARED_ROUNDS)).toBe(false);
    const { tradeDeadline: _deadline, ...legacy } = calendar;
    expect(validNbaSharedCalendar(legacy, 2027, NBA_SHARED_ROUNDS)).toBe(true);
    expect(nbaSharedLastTradeRound(legacy, NBA_SHARED_ROUNDS)).toBeUndefined();
    expect(nbaSharedLastTradeRound(calendar, NBA_SHARED_ROUNDS)).toBe(27);
    const league = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 }).league;
    expect(nbaSharedRoundWindows({ calendar, league })[26]).toEqual({ round: 27, start: '2028-02-08', end: '2028-02-12' });
    for (const tradeDeadline of ['2028-02-30', '2027-10-20', '2028-04-11', null, 20280211]) {
      expect(validNbaSharedCalendar({ ...calendar, tradeDeadline }, 2027, NBA_SHARED_ROUNDS)).toBe(false);
    }
  });
});
