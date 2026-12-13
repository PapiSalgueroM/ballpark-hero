import { usLeagueShape } from '@/data/usLeagueShape';
import { MLB_DIVISIONS_2026 } from '@/data/usSeasonLedgerMlb';
import { NHL_ALIGNMENTS } from '@/data/usSeasonLedgerNhl';
import { keyedRng } from '@/lib/keyedRng';
import type { UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

const titles = {
  mlb: { name: 'World Series', won: 'WON THE WORLD SERIES', lost: 'Lost the World Series' },
  nba: { name: 'NBA', won: 'WON THE NBA FINALS', lost: 'Lost the NBA Finals' },
  nfl: { name: 'Super Bowl', won: 'WON THE SUPER BOWL', lost: 'Lost the Super Bowl' },
  nhl: { name: 'Stanley Cup', won: 'WON THE STANLEY CUP', lost: 'Lost the Cup Final' },
};

type Sport = keyof typeof titles;
type Final = Pick<UsCareerSeason, 'year' | 'team' | 'teamResult'>;

const mlbOpeningIds: Record<string, string> = { ANA: 'LAA', FLA: 'MIA', MON: 'WSN', OAK: 'ATH', TBD: 'TBR' };
const nflOpeningIds: Record<string, string> = { OAK: 'LV', SD: 'LAC', STL: 'LA', WSH: 'WAS' };

function leagueSide(sport: Sport, era: string, year: number, team: string): string | undefined {
  if (sport === 'mlb') {
    // Houston moved from the NL to the AL for the 2013 season.
    if (year < 2013 && team === 'HOU') return 'NL';
    return MLB_DIVISIONS_2026.find(division => division.teams.includes(mlbOpeningIds[team] ?? team))?.conf;
  }
  if (sport === 'nhl') {
    const alignment = era === 'y2006' ? 2006 : year;
    return NHL_ALIGNMENTS.find(row => alignment >= row.from && (row.to === null || alignment <= row.to))
      ?.divisions.find(division => division.teams.includes(team))?.conf ?? undefined;
  }
  if (sport === 'nba' && era === 'y2004') {
    // The throwback opens before the Hornets moved west in 2004-05.
    if (team === 'NOH') return year < 2004 ? 'East' : 'West';
    if (team === 'NJN') return 'East';
    if (team === 'SEA') return 'West';
  }
  const id = sport === 'nfl' ? nflOpeningIds[team] ?? team : team;
  return usLeagueShape(sport, 'now', Math.max(2025, year))?.divisions.find(division => division.teams.includes(id))?.conf;
}

/** The career sim does not play the other clubs' seasons. Settle their
 *  champion in a separate draw and honor the player's club result. */
export function settleUsCareerChampion(
  sport: Sport, row: Final, career: { name: string; eraId?: string }, teams: readonly string[],
): string | undefined {
  const title = titles[sport];
  if (row.teamResult === title.won) return row.team;
  const era = career.eraId ?? 'now';
  const side = row.teamResult === title.lost ? leagueSide(sport, era, row.year, row.team) : undefined;
  const eligible = teams.filter(team => {
    if (team === row.team) return false;
    if (!side) return true;
    const other = leagueSide(sport, era, row.year, team);
    return other !== undefined && other !== side;
  });
  if (!eligible.length) return undefined;
  const roll = keyedRng(JSON.stringify(['career-champion-v1', sport, era, career.name, row.year]))();
  return eligible[Math.floor(roll * eligible.length)];
}

export function readUsCareerChampionTeam(
  sport: Sport, row: Final & Pick<UsCareerSeason, 'championTeam'>, era = 'now',
): string | null {
  const title = titles[sport];
  const team = row.teamResult === title.won ? row.team : row.championTeam;
  if (!team || typeof team !== 'string') return null;
  if (row.teamResult === title.won) return team;
  if (team === row.team) return null;
  if (row.teamResult === title.lost) {
    const side = leagueSide(sport, era, row.year, row.team);
    if (side) {
      const other = leagueSide(sport, era, row.year, team);
      if (!other || other === side) return null;
    }
  }
  return team;
}

export function usCareerChampionText(
  sport: Pick<UsCareerSport, 'slug' | 'teamLabelOf'>, row: UsCareerSeason, eraId?: string,
): string | null {
  const team = readUsCareerChampionTeam(sport.slug, row, eraId);
  if (!team) return null;
  const label = sport.teamLabelOf(team, eraId);
  return label !== team ? `Simulated ${titles[sport.slug].name} champion: ${label}` : null;
}
