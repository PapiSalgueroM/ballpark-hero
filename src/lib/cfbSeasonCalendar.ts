import { addDays, dayOfWeek, isoDate, parseIsoDate } from './calDate';
import { CFB_ROUNDS } from './cfbDynasty';

export interface CfbSeasonCalendar {
  version: 1;
  opening: string;
}

/** Simulated Saturdays are keyed to the world's season, with two open weekends. */
export function createCfbSeasonCalendar(season: number): CfbSeasonCalendar | undefined {
  if (!Number.isSafeInteger(season) || season < 2026 || season > 9999) return undefined;
  const daysSinceSaturday = (dayOfWeek(season, 8, 31) + 1) % 7;
  return { version: 1, opening: isoDate({ y: season, m: 8, d: 31 - daysSinceSaturday }) };
}

export function isCfbSeasonCalendar(calendar: unknown, season: number): calendar is CfbSeasonCalendar {
  const expected = createCfbSeasonCalendar(season);
  if (!expected || !calendar || typeof calendar !== 'object') return false;
  const saved = calendar as Partial<CfbSeasonCalendar>;
  return saved.version === expected.version && saved.opening === expected.opening;
}

export function cfbCalendarWeekDate(calendar: unknown, season: number, week: number): string | undefined {
  if (!Number.isInteger(week) || week < 1 || week > CFB_ROUNDS || !isCfbSeasonCalendar(calendar, season)) return undefined;
  const openWeekends = Number(week > 4) + Number(week > 9);
  return isoDate(addDays(parseIsoDate(calendar.opening), (week - 1 + openWeekends) * 7));
}
