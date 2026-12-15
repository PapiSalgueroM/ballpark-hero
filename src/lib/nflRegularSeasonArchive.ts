import { FO_TEAMS } from '@/data/frontOfficePlayers';
import { FO_HISTORY_CAP } from './foSeasonClose';
import { readFoRegularCalendar, type FoRegularCalendar } from './foRegularCalendar';
import { readNflGameInjuries, readNflSettledWeek, REGULAR_WEEKS, settledNflGame,
  type GmGame, type LeagueState, type NflWeekInjuryReceipt } from './frontOffice';
import { archiveNflPlayoffBook, nflRoundsOf, NFL_POSTSEASON, readNflSettledPlayoffs } from './frontOfficePostseason';
import type { GmBracketSave } from './gmBracket';
import { indexCompletedMatches, type MatchCompletedV1 } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

type NflArchivedScore = [home: string, away: string, homeScore: number, awayScore: number];
type PersonnelResult = NonNullable<NonNullable<GmGame['personnel']>['result']>;
type PersonnelFixture = [week: number, home: string, away: string, result: PersonnelResult];

export interface NflArchivedRegularSeason {
  v: 1;
  season: number;
  weeks: NflArchivedScore[][];
  playoffs?: GmBracketSave;
  personnel?: { team: string; games: PersonnelFixture[] };
  injuries?: { team: string; weeks: NflWeekInjuryReceipt[] };
  calendar?: FoRegularCalendar;
}

export function nflArchivedWeek(scores: readonly NflArchivedScore[], week: number): GmGame[] {
  return scores.map(([home, away, homeScore, awayScore]) => ({
    week, home, away, homeScore, awayScore, winner: homeScore > awayScore ? home : away,
  }));
}

function isScore(row: unknown): row is NflArchivedScore {
  return Array.isArray(row) && row.length === 4 && typeof row[0] === 'string' && typeof row[1] === 'string'
    && Number.isSafeInteger(row[2]) && Number.isSafeInteger(row[3]);
}

function isWeekSlate(games: readonly GmGame[], teams: ReadonlySet<string>, week: number): boolean {
  if (!Array.isArray(games) || !games.length || games.length > teams.size / 2) return false;
  const clubs = new Set<string>();
  for (const game of games) {
    if (!game || game.week !== week || game.home === game.away || !teams.has(game.home) || !teams.has(game.away)
      || clubs.has(game.home) || clubs.has(game.away)) return false;
    clubs.add(game.home);
    clubs.add(game.away);
  }
  return true;
}

function isCompleteWeek(games: readonly GmGame[], teams: ReadonlySet<string>, week: number): boolean {
  return isWeekSlate(games, teams, week) && games.length === teams.size / 2;
}

/** The fixture has a recorded week. Its modeled window does not specify kickoff day. */
export function readNflWeekMatches(
  league: Pick<LeagueState, 'teams'>, season: number, week: number, games: readonly GmGame[], worldId?: string,
): MatchCompletedV1[] {
  if ((worldId !== undefined && !isSimulationWorldId(worldId))
    || !isWeekSlate(games, new Set(Object.keys(league.teams)), week)
    || !games.every(game => settledNflGame(game, week))) return [];
  try {
    const matches = indexCompletedMatches({
      competition: 'nfl-front-office', sport: 'american-football', startYear: season,
      ...(worldId === undefined ? {} : { worldId }),
    }, games.map(({ home, away, homeScore, awayScore }) => ({
      id: `week-${week}:${home}:${away}`, stage: 'regular' as const, round: week, home, away, homeScore, awayScore,
    })));
    return [...matches.values()];
  } catch {
    return [];
  }
}

/** The versioned model describes a complete classic schedule. Earlier partial slates keep their own rows. */
export function readNflRegularSeasonCalendar(league: LeagueState): FoRegularCalendar | undefined {
  const calendar = readFoRegularCalendar(league.regularCalendar, 'nfl', league.season);
  if (!calendar || league.schedule.length !== REGULAR_WEEKS) return undefined;
  const teams = new Set(Object.keys(league.teams));
  return teams.size === FO_TEAMS.length && league.schedule.every((games, index) => isCompleteWeek(games, teams, index + 1))
    ? calendar : undefined;
}

function isCompleteSeason(value: unknown, teams: Set<string>): value is NflArchivedRegularSeason {
  if (!value || typeof value !== 'object' || teams.size !== FO_TEAMS.length) return false;
  const row = value as Partial<NflArchivedRegularSeason>;
  if (row.v !== 1 || typeof row.season !== 'number' || !Number.isSafeInteger(row.season) || row.season < 1
    || !Array.isArray(row.weeks) || row.weeks.length !== REGULAR_WEEKS) return false;

  return row.weeks.every((scores, index) => {
    if (!Array.isArray(scores) || scores.length !== teams.size / 2 || !scores.every(isScore)) return false;
    const week = index + 1;
    const games = nflArchivedWeek(scores, week);
    return isCompleteWeek(games, teams, week) && games.every(game => settledNflGame(game, week));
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

/** The selected week's recorded disposition, if it belongs to the archived fixture. */
export function readNflArchivedPersonnel(edition: NflArchivedRegularSeason, week: number): { team: string; result: PersonnelResult } | null {
  const book = edition.personnel;
  if (!book || typeof book.team !== 'string' || !Array.isArray(book.games) || book.games.length > REGULAR_WEEKS) return null;
  const matches = book.games.filter(row => Array.isArray(row) && row[0] === week);
  if (matches.length !== 1 || matches[0].length !== 4) return null;
  const [, home, away, result] = matches[0];
  if ((result !== 'used' && result !== 'unavailable') || (book.team !== home && book.team !== away)
    || !edition.weeks[week - 1]?.some(([bookedHome, bookedAway]) => bookedHome === home && bookedAway === away)) return null;
  return { team: book.team, result };
}

export function readNflArchivedInjuries(edition: NflArchivedRegularSeason, week: number): NflWeekInjuryReceipt | undefined {
  const book = edition.injuries;
  if (!book || typeof book.team !== 'string' || !Array.isArray(book.weeks) || book.weeks.length > REGULAR_WEEKS) return undefined;
  const matches = book.weeks.filter(report => report?.week === week);
  const scores = edition.weeks[week - 1];
  if (matches.length !== 1 || !scores) return undefined;
  const game = nflArchivedWeek(scores, week).find(row => row.home === book.team || row.away === book.team);
  return game ? readNflGameInjuries({ ...game, injuryReport: matches[0] }, book.team, edition.season) : undefined;
}

/** Keep the recorded scores and optional receipts before the next season replaces the schedule. */
export function archiveNflRegularSeason(league: LeagueState, recap?: Parameters<typeof archiveNflPlayoffBook>[1], team?: string): NflArchivedRegularSeason[] | undefined {
  const settledWeeks = league.schedule.map((_, i) => readNflSettledWeek(league, i + 1));
  const edition: NflArchivedRegularSeason = {
    v: 1,
    season: league.season,
    weeks: settledWeeks.map(games => games.map(game => [game.home, game.away, game.homeScore, game.awayScore])),
  };
  if (!isCompleteSeason(edition, new Set(Object.keys(league.teams)))) return undefined;
  const calendar = readFoRegularCalendar(league.regularCalendar, 'nfl', league.season);
  if (calendar) edition.calendar = calendar;
  const playoffs = recap ? archiveNflPlayoffBook(league, recap) : null;
  if (playoffs) edition.playoffs = playoffs;
  if (team && Object.prototype.hasOwnProperty.call(league.teams, team)) {
    const ownGames = settledWeeks.flatMap(week => week.filter(row => row.home === team || row.away === team));
    const games = ownGames.flatMap<PersonnelFixture>(game => {
      const plan = game.personnel;
      return plan?.team === team && (plan.result === 'used' || plan.result === 'unavailable')
        ? [[game.week, game.home, game.away, plan.result]] : [];
    });
    if (games.length) edition.personnel = { team, games };
    const weeks = ownGames.flatMap(game => {
      const injuries = readNflGameInjuries(game, team, league.season);
      return injuries ? [injuries] : [];
    });
    if (weeks.length) edition.injuries = { team, weeks };
  }
  return [...readNflRegularSeasonArchive(league), edition].slice(-FO_HISTORY_CAP);
}
