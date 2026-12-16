import { addDays, daysBetween, isoDate, parseIsoDate } from './calDate';
import { GM_LEAGUE_YEARS, NBA_2026_POSTSEASON_WINDOW, NBA_2026_TRADE_DEADLINE, periodRanges } from './gmCalendar';
import type { NbaSharedSeason, NbaSharedSeasonRecord } from './nbaSharedSeason';
import { NBA_SHARED_POSTSEASON_STAGES } from './nbaSharedPostseason';

const FIRST_POSTSEASON_WINDOW_SEASON = 2027;

interface NbaSharedRegularDates {
  regularStart: string;
  regularEnd: string;
  tradeDeadline?: string;
}

export interface NbaSharedCalendarV1 extends NbaSharedRegularDates {
  version: 1;
}

interface NbaSharedCalendarV2 extends NbaSharedRegularDates {
  version: 2;
  postseason: { start: string; end: string };
}

export type NbaSharedCalendar = NbaSharedCalendarV1 | NbaSharedCalendarV2;

export interface NbaSharedRoundWindow {
  round: number;
  start: string;
  end: string;
}

export interface NbaSharedDateAdvanceV1 {
  version: 1;
  id: string;
  worldId: string;
  season: number;
  startRound: number;
  throughRound: number;
  throughDate: string;
}

function postseasonWindow(season: number): NbaSharedCalendarV2['postseason'] {
  return {
    start: `${season + 1}${NBA_2026_POSTSEASON_WINDOW.start.slice(4)}`,
    end: `${season + 1}${NBA_2026_POSTSEASON_WINDOW.end.slice(4)}`,
  };
}

export function createNbaSharedCalendar(season: number, stagedPostseason = false): NbaSharedCalendar {
  const { regularStart, regularEnd } = GM_LEAGUE_YEARS.nba;
  const regular = {
    regularStart: `${season}${regularStart.slice(4)}`,
    regularEnd: `${season + 1}${regularEnd.slice(4)}`,
    tradeDeadline: `${season + 1}${NBA_2026_TRADE_DEADLINE.slice(4)}`,
  };
  return stagedPostseason || season >= FIRST_POSTSEASON_WINDOW_SEASON
    ? { version: 2, ...regular, postseason: postseasonWindow(season) }
    : { version: 1, ...regular };
}

export function validNbaSharedCalendar(
  calendar: unknown, season: number, rounds: number, stagedPostseason = false,
): calendar is NbaSharedCalendar | undefined {
  if (calendar === undefined) return true;
  if (typeof calendar !== 'object' || calendar === null) return false;
  const { version, regularStart, regularEnd, tradeDeadline } = calendar as Partial<NbaSharedCalendar>;
  if ((version !== 1 && version !== 2) || typeof regularStart !== 'string' || typeof regularEnd !== 'string') return false;
  if (version === 2) {
    const { postseason } = calendar as Partial<NbaSharedCalendarV2>;
    const expected = postseasonWindow(season);
    if ((!stagedPostseason && season < FIRST_POSTSEASON_WINDOW_SEASON) || !postseason || typeof postseason !== 'object' || Array.isArray(postseason)
      || postseason.start !== expected.start || postseason.end !== expected.end || postseason.start <= regularEnd) return false;
  }
  try {
    const start = parseIsoDate(regularStart);
    const end = parseIsoDate(regularEnd);
    if (tradeDeadline !== undefined) {
      if (typeof tradeDeadline !== 'string' || tradeDeadline <= regularStart || tradeDeadline >= regularEnd) return false;
      parseIsoDate(tradeDeadline);
    }
    return start.y === season && end.y === season + 1 && daysBetween(start, end) + 1 >= rounds;
  } catch {
    return false;
  }
}

function roundWindows(calendar: NbaSharedCalendar, rounds: number): NbaSharedRoundWindow[] {
  const { regularStart, regularEnd } = calendar;
  return periodRanges(parseIsoDate(regularStart), parseIsoDate(regularEnd), rounds, 0)
    .map(({ index, start, end }) => ({ round: index, start: isoDate(start), end: isoDate(end) }));
}

/** Model one date window per saved slate. A window does not date an individual game. */
export function nbaSharedRoundWindows(world: Pick<NbaSharedSeasonRecord, 'calendar' | 'league'>): NbaSharedRoundWindow[] {
  const { calendar, league } = world;
  return calendar && league.schedule?.length ? roundWindows(calendar, league.schedule.length) : [];
}

export function nbaSharedPostseasonStageWindow(calendar: NbaSharedCalendar | undefined, stage: number) {
  if (calendar?.version !== 2 || !Number.isInteger(stage) || stage < 1 || stage > NBA_SHARED_POSTSEASON_STAGES.length) return undefined;
  const first = parseIsoDate(calendar.postseason.start);
  // The model reserves four days for the play-in before distributing the remaining span.
  const playInEnd = addDays(first, 3);
  if (stage === 1) return { start: isoDate(first), end: isoDate(playInEnd) };
  const window = periodRanges(addDays(playInEnd, 1), parseIsoDate(calendar.postseason.end), NBA_SHARED_POSTSEASON_STAGES.length - 1, 0)[stage - 2];
  return { start: isoDate(window.start), end: isoDate(window.end) };
}

/** Trade decisions happen before a slate is played. The deadline's slate is the last chance. */
export function nbaSharedLastTradeRound(calendar: NbaSharedCalendar | undefined, rounds: number): number | undefined {
  const date = calendar?.tradeDeadline;
  if (!date) return undefined;
  return roundWindows(calendar, rounds).find(({ start, end }) => start <= date && date <= end)?.round;
}

function dateAdvanceFor(world: NbaSharedSeason, date: string, startRound: number): NbaSharedDateAdvanceV1 | undefined {
  if (world.phase !== 'regular' || !Number.isInteger(startRound) || startRound < 1) return undefined;
  const target = nbaSharedRoundWindows(world).find(window => window.end === date);
  if (!target || target.round < world.league.round || target.round < startRound) return undefined;
  return {
    version: 1,
    id: `${world.id}:nba-${world.league.season}:date-advance:${startRound}-${target.round}`,
    worldId: world.id,
    season: world.league.season,
    startRound,
    throughRound: target.round,
    throughDate: target.end,
  };
}

export function planNbaSharedDateAdvance(world: NbaSharedSeason, throughDate: string): NbaSharedDateAdvanceV1 | undefined {
  if (world.dateAdvance) return world.dateAdvance.throughDate === throughDate ? world.dateAdvance : undefined;
  return dateAdvanceFor(world, throughDate, world.league.round);
}

export function validNbaSharedDateAdvance(world: NbaSharedSeason): boolean {
  const saved = world.dateAdvance;
  if (saved === undefined) return true;
  if (!saved || typeof saved !== 'object' || saved.startRound >= world.league.round) return false;
  const expected = dateAdvanceFor(world, saved.throughDate, saved.startRound);
  return !!expected && saved.version === expected.version && saved.id === expected.id
    && saved.worldId === expected.worldId && saved.season === expected.season && saved.throughRound === expected.throughRound;
}

export function cancelNbaSharedDateAdvance(world: NbaSharedSeason, id: string): NbaSharedSeason {
  if (world.dateAdvance?.id !== id) return world;
  const { dateAdvance: _cancelled, ...season } = world;
  return season;
}
