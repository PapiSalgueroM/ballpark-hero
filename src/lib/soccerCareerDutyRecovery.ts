import { daysBetween, isoDate, parseIsoDate } from './calDate';
import { premierLeagueRoundDates } from './premierLeagueCalendar';
import { VERIFIED_WINDOWS } from './soccerConfirmedWindows';
import { nationsLeagueSchedule } from './soccerNationsLeagueDates';
import type { PlayedLeague, PlayedLeagueAppearance } from './soccerCareerPlayedLeague';

export interface DutyTrip {
  nation: string;
  clubCountry: string;
  dates: string[];
  minutesPerGame: number;
  round: number;
}

export interface DutyRecovery extends DutyTrip {
  trips: number;
  clearDays: number;
  planned: number;
  minutes: number;
}

const fixtures = premierLeagueRoundDates(2026);
const periods = Object.values(VERIFIED_WINDOWS).filter(p => p.start.y === 2026).map(p => ({
  start: isoDate(p.start), end: isoDate(p.end),
  round: fixtures.findIndex(date => daysBetween(p.end, date) > 0) + 1,
}));
export const returnRounds = periods.map(period => period.round);

type League = Pick<PlayedLeague, 'league' | 'year' | 'player'>;

// Gameplay estimates, not measured minutes or medical thresholds. Use the
// national sim's existing share of a match and the listed host as a travel
// proxy. A bench day is a recovery day. Never assign duty on a missing date.
export function dutyRecovery(league: League, trip: DutyTrip): DutyRecovery | undefined {
  if (league.year !== 2026 || league.league !== 'Premier League' || !trip || typeof trip.nation !== 'string'
    || typeof trip.clubCountry !== 'string' || !trip.clubCountry.trim() || trip.clubCountry.length > 80
    || !Array.isArray(trip.dates) || !trip.dates.length || trip.dates.length > 4
    || !Number.isInteger(trip.minutesPerGame) || trip.minutesPerGame <= 0 || trip.minutesPerGame > 90) return;
  const period = periods.find(p => p.round === trip.round);
  if (!period || !trip.round) return;
  const schedule = nationsLeagueSchedule(league.year, trip.nation);
  let load = 0, trips = 0;
  let last: ReturnType<typeof parseIsoDate> | undefined;
  for (const day of trip.dates) {
    const fixture = schedule.find(g => g.day === day);
    if (!fixture || day < period.start || day > period.end) return;
    const date = parseIsoDate(day);
    if (last && daysBetween(last, date) <= 0) return;
    if (last) load = recover(load, daysBetween(last, date) - 1);
    const travel = fixture.home !== trip.clubCountry;
    if (travel) trips++;
    load += trip.minutesPerGame + (travel ? 12 : 0);
    last = date;
  }
  if (!last) return;
  const clearDays = daysBetween(last, fixtures[trip.round - 1]) - 1;
  load = recover(load, clearDays);
  const shift = league.player.appearances[trip.round - 1];
  const planned = shift ? shift.offAt - shift.onAt : 0;
  // Limit outfield minutes once. Don't promote an omitted player, extend
  // a short shift or force the manager to substitute a goalkeeper.
  const cap = 90 - Math.min(25, 5 * Math.floor(load / 25));
  const minutes = league.player.position === 'GK' ? planned : Math.min(planned, cap);
  return { ...trip, trips, clearDays, planned, minutes };
}

function recover(load: number, clearDays: number) {
  return Math.max(0, load - clearDays * 18);
}

export function returnAppearance(league: PlayedLeague, round: number): PlayedLeagueAppearance | null {
  const shift = league.player.appearances[round - 1];
  const report = league.dutyReturns?.find(row => row.round === round);
  return shift && report && report.minutes < report.planned
    ? { onAt: shift.onAt, offAt: shift.onAt + report.minutes } : shift;
}
