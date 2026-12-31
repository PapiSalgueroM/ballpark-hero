import { clubKeyOf } from '@/data/clubRivalries';
import type { SeasonRecord } from './soccerCareerEngine';
import { readCareerPlayedLeague } from './soccerCareerClubGoals';
import { playedLeagueOwnResults, type PlayedLeagueFixture, type PlayedLeagueView } from './soccerCareerPlayedLeague';

export type LeagueMeeting = {
  year: number;
  league: string;
  matchday: number;
  club: string;
  opponent: string;
  home: boolean;
  scored: number;
  conceded: number;
  result: 'W' | 'D' | 'L';
  minutes: number;
  goals: number[];
  assists: number[];
};

function meeting(fixture: PlayedLeagueFixture, club: string, year: number, league: string): LeagueMeeting | null {
  const { homeGoals, awayGoals, appearance, goals } = fixture;
  if (fixture.home !== club && fixture.away !== club) return null;
  if (homeGoals === null || awayGoals === null || appearance === undefined) return null;
  const home = fixture.home === club;
  const scored = home ? homeGoals : awayGoals;
  const conceded = home ? awayGoals : homeGoals;
  const side = home ? 'home' : 'away';
  const events = appearance ? goals?.filter(event => event.side === side) ?? [] : [];
  return {
    year, league, matchday: fixture.round, club, opponent: home ? fixture.away : fixture.home,
    home, scored, conceded, result: scored === conceded ? 'D' : scored > conceded ? 'W' : 'L',
    minutes: appearance ? appearance.offAt - appearance.onAt : 0,
    goals: events.filter(e => e.credit === 'player').map(e => e.minute),
    assists: events.filter(e => e.credit === 'assist').map(e => e.minute),
  };
}

// Use settled games in this view, then earlier completed seasons. Looking back
// at an old table must never reveal matches that had not happened yet.
export function leagueMeetings(view: PlayedLeagueView, seasons: readonly SeasonRecord[]) {
  const meetings: LeagueMeeting[] = [];
  for (const { round, matches } of view.rounds) {
    if (round > view.roundsPlayed) continue;
    const fixture = matches.find(game => game.home === view.club || game.away === view.club);
    const row = fixture && meeting(fixture, view.club, view.year, view.league);
    if (row) meetings.push(row);
  }
  const years = new Set<number>();
  for (const season of seasons) {
    if (!season?.playedLeague || season.year >= view.year || years.has(season.year)) continue;
    const ledger = readCareerPlayedLeague(season);
    if (!ledger) continue;
    years.add(ledger.year);
    for (const fixture of playedLeagueOwnResults(ledger)) {
      const row = meeting(fixture, ledger.club, ledger.year, ledger.league);
      if (row) meetings.push(row);
    }
  }
  return meetings.sort((a, b) => b.year - a.year || b.matchday - a.matchday);
}

export function meetingRecord(meetings: readonly LeagueMeeting[], opponent: string, club?: string) {
  const key = clubKeyOf(opponent);
  const team = club && clubKeyOf(club);
  const rows = meetings.filter(row => clubKeyOf(row.opponent) === key && (!team || clubKeyOf(row.club) === team));
  const played = rows.filter(row => row.minutes > 0);
  return {
    rows,
    wins: rows.filter(row => row.result === 'W').length,
    draws: rows.filter(row => row.result === 'D').length,
    losses: rows.filter(row => row.result === 'L').length,
    appearances: played.length,
    goals: played.reduce((sum, row) => sum + row.goals.length, 0),
    assists: played.reduce((sum, row) => sum + row.assists.length, 0),
  };
}
