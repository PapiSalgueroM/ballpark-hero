import { premierLeagueRoundDates } from './premierLeagueCalendar';
import type { DutyRecovery } from './soccerCareerDutyRecovery';
import type { NationsLeagueInvitation } from './soccerNationsLeague';
import { daysBetween, isoDate, parseIsoDate, type CalDate } from './calDate';
import { VERIFIED_WINDOWS } from './soccerConfirmedWindows';
import type { PlayedLeagueView } from './soccerCareerPlayedLeague';

interface ClubGame {
  opponent: string;
  home: boolean;
  round: number;
  date: CalDate;
}

export interface SeniorWindow {
  start: CalDate;
  end: CalDate;
  before: ClubGame;
  after: ClubGame;
  clashes: ClubGame[];
  daysBefore: number;
  daysAfter: number;
  recovery?: DutyRecovery;
  forecast?: DutyRecovery;
  invitation?: NationsLeagueInvitation & { fixture?: string; appearances?: string[] };
}

export interface LeagueDuty {
  windows: SeniorWindow[];
  nextDecision?: number;
  nation: string;
  answer?: { deferred: boolean; deadline: number; fixture?: string; lastChance: boolean };
}

// New academy careers can graduate in 2026 without a match book. Give
// those round-robin fixtures the same simulated slots, keeping every pair.
// Only fill a wholly undated calendar on the newly projected view.
export function schedulePremierDuty(view: PlayedLeagueView) {
  if (view.year !== 2026 || view.league !== 'Premier League' || view.totalRounds !== 38
    || view.rounds.length !== view.totalRounds || view.rounds.some(r => r.matches.some(m => m.date !== undefined))) return;
  const dates = premierLeagueRoundDates(view.year).map(isoDate);
  for (const { round, matches } of view.rounds) {
    for (const match of matches) match.date = dates[round - 1];
  }
}

// Use the actual round dates in this league view. Never interpolate an
// undated fixture, or infer caps, travel or recovery from a calendar gap.
export function leagueDutyWindows(view: Pick<PlayedLeagueView, 'year' | 'rounds' | 'club' | 'totalRounds'>): SeniorWindow[] {
  const periods = Object.values(VERIFIED_WINDOWS)
    .filter(({ start }) => start.y === view.year && start.m >= 7 || start.y === view.year + 1 && start.m < 7)
    .sort((a, b) => daysBetween(b.start, a.start));
  if (!periods.length || !view.club || view.rounds.length !== view.totalRounds) return [];
  const games: ClubGame[] = [];
  for (const { round, matches } of view.rounds) {
    const own = matches.filter(m => m.home === view.club || m.away === view.club);
    if (own.length !== 1 || !own[0].date || own[0].round !== round || round !== games.length + 1) return [];
    const match = own[0];
    const home = match.home === view.club;
    const opponent = home ? match.away : match.home;
    if (!opponent || opponent === view.club) return [];
    let date: CalDate;
    try { date = parseIsoDate(own[0].date); } catch { return []; }
    const previous = games.at(-1);
    if (previous && daysBetween(previous.date, date) <= 0) return [];
    games.push({ round, opponent, home, date });
  }
  const windows: SeniorWindow[] = [];
  for (const { start, end } of periods) {
    const before = games.filter(m => daysBetween(m.date, start) > 0).at(-1);
    const after = games.find(m => daysBetween(end, m.date) > 0);
    if (!before || !after) continue;
    const clashes = games.filter(m => m.round > before.round && m.round < after.round);
    windows.push({ start, end, before, after, clashes,
      daysBefore: daysBetween(before.date, start) - 1, daysAfter: daysBetween(end, after.date) - 1 });
  }
  return windows;
}
