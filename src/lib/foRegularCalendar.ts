import { isoDate, parseIsoDate } from './calDate';
import { GM_LEAGUE_YEARS, periodRanges } from './gmCalendar';

type CalendarSport = 'mlb' | 'nba' | 'nfl' | 'nhl';

export type FoRegularCalendar = { v: 1; sport: CalendarSport; opening: string; finalDay: string };

// Version 1 uses the 2026 model's month and day in later fictional editions.
export function createFoRegularCalendar(sport: CalendarSport, season: number): FoRegularCalendar | undefined {
  const def = GM_LEAGUE_YEARS[sport];
  const offset = season - def.season;
  if (!Number.isSafeInteger(season) || offset < 0 || season > (sport === 'mlb' ? 9999 : 9998)) return undefined;
  const shift = (iso: string) => {
    const date = parseIsoDate(iso);
    return isoDate({ ...date, y: date.y + offset });
  };
  return { v: 1, sport, opening: shift(def.regularStart), finalDay: shift(def.regularEnd) };
}

export function readFoRegularCalendar(value: unknown, sport: CalendarSport, season: number): FoRegularCalendar | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const saved = value as Partial<FoRegularCalendar>;
  const expected = createFoRegularCalendar(sport, season);
  return expected && saved.v === 1 && saved.sport === sport && saved.opening === expected.opening && saved.finalDay === expected.finalDay
    ? expected : undefined;
}

export function foRegularRoundWindow(calendar: FoRegularCalendar, round: number) {
  const def = GM_LEAGUE_YEARS[calendar.sport];
  if (!Number.isInteger(round) || round < 1 || round > def.periods) return undefined;
  return periodRanges(parseIsoDate(calendar.opening), parseIsoDate(calendar.finalDay), def.periods, def.gamesPerPeriod)[round - 1];
}
