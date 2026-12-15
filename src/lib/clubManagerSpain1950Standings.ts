import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_LEAGUE_RESULTS } from '@/data/clubManagerSpain1950SeasonResults';
import { resolveSpain1950Tie, SPAIN_1950_LEAGUE, spain1950Points } from './clubManagerSpain1950Rules';

export interface Spain1950Standing {
  club: string;
  played: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  points: number;
  rank: number;
}

type StandingTotals = Omit<Spain1950Standing, 'rank'>;

const clubs = SPAIN_1950_OPENING.fixtures.flatMap(({ home, away }) => [home, away]);
const byClubName = (first: string, second: string) => first.localeCompare(second, 'es');

export const SPAIN_1950_PLAYED_DATES: readonly string[] = [...new Set(SPAIN_1950_LEAGUE_RESULTS.map(result => result.date))].sort();

function record(row: StandingTotals, goalsFor: number, goalsAgainst: number) {
  row.played++;
  row.w += Number(goalsFor > goalsAgainst);
  row.d += Number(goalsFor === goalsAgainst);
  row.l += Number(goalsFor < goalsAgainst);
  row.gf += goalsFor;
  row.ga += goalsAgainst;
}

export function spain1950StandingsThrough(date: string): Spain1950Standing[] {
  const table = new Map<string, StandingTotals>(clubs.map(club =>
    [club, { club, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, points: 0 }]));
  const matches = SPAIN_1950_LEAGUE_RESULTS.filter(match => match.date <= date);
  for (const { home, away, homeGoals, awayGoals } of matches) {
    record(table.get(home)!, homeGoals, awayGoals);
    record(table.get(away)!, awayGoals, homeGoals);
  }

  const rows = [...table.values()];
  for (const row of rows) row.points = spain1950Points(row.w, row.d);
  rows.sort((first, second) => second.points - first.points || byClubName(first.club, second.club));
  const byPoints = new Map<number, StandingTotals[]>();
  for (const row of rows) {
    const group = byPoints.get(row.points);
    if (group) group.push(row);
    else byPoints.set(row.points, [row]);
  }

  const complete = matches.length === SPAIN_1950_LEAGUE.rounds * SPAIN_1950_LEAGUE.clubs / 2
    && rows.every(row => row.played === SPAIN_1950_LEAGUE.rounds);
  const standings: Spain1950Standing[] = [];
  for (const group of byPoints.values()) {
    const tie = complete && group.length > 1 ? resolveSpain1950Tie(group, matches) : null;
    const places = tie?.status === 'ranked' ? tie.clubs.map(club => [club])
      : tie?.status === 'playoff-required' ? tie.groups
      : [group.map(row => row.club)];
    for (const place of places) {
      const rank = standings.length + 1;
      for (const club of [...place].sort(byClubName)) standings.push({ ...table.get(club)!, rank });
    }
  }
  return standings;
}
