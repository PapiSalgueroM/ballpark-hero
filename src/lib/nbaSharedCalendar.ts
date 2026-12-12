import { daysBetween, isoDate, parseIsoDate } from './calDate';
import { GM_LEAGUE_YEARS, periodRanges } from './gmCalendar';
import type { NbaSharedSeasonRecord } from './nbaSharedSeason';

export interface NbaSharedCalendarV1 {
  version: 1;
  regularStart: string;
  regularEnd: string;
}

export interface NbaSharedRoundWindow {
  round: number;
  start: string;
  end: string;
}

export function createNbaSharedCalendar(season: number): NbaSharedCalendarV1 {
  const { regularStart, regularEnd } = GM_LEAGUE_YEARS.nba;
  return {
    version: 1,
    regularStart: `${season}${regularStart.slice(4)}`,
    regularEnd: `${season + 1}${regularEnd.slice(4)}`,
  };
}

export function validNbaSharedCalendar(calendar: unknown, season: number, rounds: number): boolean {
  if (calendar === undefined) return true;
  if (typeof calendar !== 'object' || calendar === null) return false;
  const { version, regularStart, regularEnd } = calendar as Partial<NbaSharedCalendarV1>;
  if (version !== 1 || typeof regularStart !== 'string' || typeof regularEnd !== 'string') return false;
  try {
    const start = parseIsoDate(regularStart);
    const end = parseIsoDate(regularEnd);
    return start.y === season && end.y === season + 1 && daysBetween(start, end) + 1 >= rounds;
  } catch {
    return false;
  }
}

/** Model one date window per saved slate. A window does not date an individual game. */
export function nbaSharedRoundWindows(world: Pick<NbaSharedSeasonRecord, 'calendar' | 'league'>): NbaSharedRoundWindow[] {
  const { calendar, league } = world;
  if (!calendar || !league.schedule?.length) return [];
  const { regularStart, regularEnd } = calendar;
  return periodRanges(parseIsoDate(regularStart), parseIsoDate(regularEnd), league.schedule.length, 0)
    .map(({ index, start, end }) => ({ round: index, start: isoDate(start), end: isoDate(end) }));
}
