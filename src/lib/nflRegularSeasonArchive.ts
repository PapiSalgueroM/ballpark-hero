import { FO_TEAMS } from '@/data/frontOfficePlayers';
import { FO_HISTORY_CAP } from './foSeasonClose';
import { readNflSettledWeek, REGULAR_WEEKS, settledNflGame, type GmGame, type LeagueState } from './frontOffice';
import { archiveNflPlayoffBook, nflRoundsOf, NFL_POSTSEASON, readNflSettledPlayoffs } from './frontOfficePostseason';
import type { GmBracketSave } from './gmBracket';

type NflArchivedScore = [home: string, away: string, homeScore: number, awayScore: number];

export interface NflArchivedRegularSeason {
  v: 1;
  season: number;
  weeks: NflArchivedScore[][];
  playoffs?: GmBracketSave;
}

export function nflArchivedWeek(scores: readonly NflArchivedScore[], week: number): GmGame[] {
  return scores.map(([home, away, homeScore, awayScore]) => ({
    week, home, away, homeScore, awayScore, winner: homeScore > awayScore ? home : away,
  }));
}

function isScore(row: unknown): row is NflArchivedScore {
  return Array.isArray(row) && row.length === 4 && typeof row[0] === 'string' && typeof row[1] === 'string'
    && typeof row[2] === 'number' && typeof row[3] === 'number';
}

function isCompleteSeason(value: unknown, teams: Set<string>): value is NflArchivedRegularSeason {
  if (!value || typeof value !== 'object' || teams.size !== FO_TEAMS.length) return false;
  const row = value as Partial<NflArchivedRegularSeason>;
  if (row.v !== 1 || typeof row.season !== 'number' || !Number.isSafeInteger(row.season) || row.season < 1
    || !Array.isArray(row.weeks) || row.weeks.length !== REGULAR_WEEKS) return false;

  return row.weeks.every((scores, index) => {
    if (!Array.isArray(scores) || scores.length !== teams.size / 2 || !scores.every(isScore)) return false;
    const clubs = new Set<string>();
    for (const game of nflArchivedWeek(scores, index + 1)) {
      if (game.home === game.away || !teams.has(game.home) || !teams.has(game.away) || clubs.has(game.home) || clubs.has(game.away)
        || !settledNflGame(game, index + 1)) return false;
      clubs.add(game.home);
      clubs.add(game.away);
    }
    return true;
  });
}

/** A damaged optional edition does not block the active franchise or other editions. */
export function readNflRegularSeasonArchive(league: LeagueState): NflArchivedRegularSeason[] {
  const seasons = league.regularSeasonArchive;
  if (!Array.isArray(seasons) || seasons.length > FO_HISTORY_CAP) return [];
  const teams = new Set(Object.keys(league.teams));
  const admitted = seasons.filter(row => isCompleteSeason(row, teams) && row.season < league.season);
  return admitted.filter(row => admitted.filter(other => other.season === row.season).length === 1)
    .sort((a, b) => a.season - b.season);
}

export function readNflArchivedPlayoffRounds(league: LeagueState, edition: NflArchivedRegularSeason) {
  const format = NFL_POSTSEASON.formatFor(edition.season);
  const book = readNflSettledPlayoffs(league, edition.season, edition.playoffs);
  return format && book ? nflRoundsOf(format, book) : [];
}

/** Take a score-only copy before the new season replaces the active schedule. */
export function archiveNflRegularSeason(league: LeagueState, recap?: Parameters<typeof archiveNflPlayoffBook>[1]): NflArchivedRegularSeason[] | undefined {
  const edition: NflArchivedRegularSeason = {
    v: 1,
    season: league.season,
    weeks: league.schedule.map((_, i) => readNflSettledWeek(league, i + 1)
      .map(game => [game.home, game.away, game.homeScore, game.awayScore])),
  };
  if (!isCompleteSeason(edition, new Set(Object.keys(league.teams)))) return undefined;
  const playoffs = recap ? archiveNflPlayoffBook(league, recap) : null;
  if (playoffs) edition.playoffs = playoffs;
  return [...readNflRegularSeasonArchive(league), edition].slice(-FO_HISTORY_CAP);
}
