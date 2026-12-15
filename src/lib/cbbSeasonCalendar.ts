import { addDays, dayOfWeek, isoDate, parseIsoDate } from './calDate';
import { CBB_ROUNDS } from './cbbDynasty';

export interface CbbSeasonCalendar {
  version: 1;
  opening: string;
}

// Compressed model anchored to the November opening and March regular-season close.
// The ACC's 2026-27 Duke schedule opens Nov 2 and Nov 5 and closes Mar 6.
// https://admin.theacc.com/schedule.aspx?schedule=4772
export function createCbbSeasonCalendar(season: number): CbbSeasonCalendar | undefined {
  if (!Number.isSafeInteger(season) || season < 2026 || season > 9998) return undefined;
  const firstMonday = 1 + (8 - dayOfWeek(season, 11, 1)) % 7;
  return { version: 1, opening: isoDate({ y: season, m: 11, d: firstMonday }) };
}

export function isCbbSeasonCalendar(value: unknown, season: number): value is CbbSeasonCalendar {
  const expected = createCbbSeasonCalendar(season);
  if (!expected || !value || typeof value !== 'object') return false;
  const saved = value as Partial<CbbSeasonCalendar>;
  return saved.version === expected.version && saved.opening === expected.opening;
}

export function cbbCalendarRoundWindow(value: unknown, season: number, round: number) {
  if (!Number.isInteger(round) || round < 1 || round > CBB_ROUNDS || !isCbbSeasonCalendar(value, season)) return undefined;
  const final = round === CBB_ROUNDS;
  const from = addDays(parseIsoDate(value.opening), (round - 1) * 14 - (final ? 7 : 0));
  return { from: isoDate(from), through: isoDate(addDays(from, final ? 5 : 3)) };
}
