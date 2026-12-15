import { FO_HISTORY_CAP } from './foSeasonClose';
import { readFoRoundHistory, readFoRoundInjuryReceipt, type FoRoundHistory, type FoRoundRecord } from './foRoundHistory';
import { readFoRegularCalendar, type FoRegularCalendar } from './foRegularCalendar';
import { isSavedFrontOfficePostseason } from './frontOfficeSave';
import { EAST, WEST, GAMES_PER_ROUND, NBA_ROUNDS, type NbaLeague, type SeriesResult } from './nbaFrontOffice';

type ArchivedRound = Pick<FoRoundRecord, 'round' | 'wins' | 'losses' | 'injuryReport'>;
type NbaArchivedPostseason = { champion: string; series: SeriesResult[] };
export type NbaArchivedRoundSeason = { v: 1; season: number; team: string; rounds: ArchivedRound[]; postseason?: NbaArchivedPostseason; calendar?: FoRegularCalendar };
type NbaArchivedRoundHistory = FoRoundHistory & { postseason?: NbaArchivedPostseason };

function readPostseason(value: unknown, league: NbaLeague, season: number): NbaArchivedPostseason | undefined {
  if (!value || !isSavedFrontOfficePostseason(value, { season, teams: league.teams, champions: league.champions }, 'NBA')) return undefined;
  const { champion, series } = value as NbaArchivedPostseason;
  if (series.length !== 21) return undefined;

  for (const [offset, conf, members] of [[0, 'East', EAST], [10, 'West', WEST]] as const) {
    const [g78, g910, playIn, first, second, third, fourth, semiA, semiB, final] = series.slice(offset, offset + 10);
    const firstRound = [first, second, third, fourth];
    const entrants = new Set([g78.home, g78.away, g910.home, g910.away, first.home,
      second.home, second.away, third.home, third.away, fourth.home]);
    const loser78 = g78.winner === g78.home ? g78.away : g78.home;
    if (entrants.size !== 10 || [...entrants].some(team => !members.includes(team))
      || g78.name !== conf + ' Play-In 7v8' || g910.name !== conf + ' Play-In 9v10' || playIn.name !== conf + ' Play-In final'
      || playIn.home !== loser78 || playIn.away !== g910.winner
      || firstRound.some(row => row.name !== conf + ' R1') || first.away !== playIn.winner || fourth.away !== g78.winner
      || semiA.name !== conf + ' Semis' || semiA.name !== semiB.name
      || semiA.home !== first.winner || semiA.away !== second.winner || semiB.home !== third.winner || semiB.away !== fourth.winner
      || final.name !== conf + ' Finals' || final.home !== semiA.winner || final.away !== semiB.winner) return undefined;
  }

  const final = series[20];
  if (final.name !== 'NBA Finals' || final.home !== series[9].winner || final.away !== series[19].winner) return undefined;
  return { champion, series: series.map(({ name, home, away, homeWins, awayWins, winner }) => ({ name, home, away, homeWins, awayWins, winner })) };
}

function readEdition(value: unknown, league: NbaLeague): NbaArchivedRoundHistory | null {
  if (!value || typeof value !== 'object') return null;
  const edition = value as Partial<NbaArchivedRoundSeason>;
  const { team, season } = edition;
  if (edition.v !== 1 || typeof season !== 'number' || !Number.isSafeInteger(season) || season < 1 || season >= league.season
    || typeof team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, team)
    || !Array.isArray(edition.rounds) || edition.rounds.length > NBA_ROUNDS) return null;
  // Pre-schedule saves can have a different number of games in each completed round.
  const maxGames = Object.keys(league.teams).length * GAMES_PER_ROUND;
  const rounds = edition.rounds.flatMap(row => {
    if (!row || !Number.isInteger(row.round) || row.round < 1 || row.round > NBA_ROUNDS
      || ![row.wins, row.losses].every(count => Number.isSafeInteger(count) && count >= 0) || row.wins + row.losses > maxGames) return [];
    const injuryReport = readFoRoundInjuryReceipt(row.injuryReport, 'nba');
    return [{ round: row.round, wins: row.wins, losses: row.losses, changes: null, ...(injuryReport ? { injuryReport } : {}) }];
  });
  const postseason = readPostseason(edition.postseason, league, season);
  const calendar = readFoRegularCalendar(edition.calendar, 'nba', season);
  if ((!rounds.length && !postseason) || new Set(rounds.map(row => row.round)).size !== rounds.length) return null;
  return { season, team, rounds, ...(postseason ? { postseason } : {}), ...(calendar ? { calendar } : {}) };
}

function admittedEditions(league: NbaLeague) {
  const archive = league.roundArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.flatMap(entry => {
    const history = readEdition(entry, league);
    return history ? [{ entry, history }] : [];
  });
  return valid.filter(({ entry }) => valid.filter(other => other.entry.season === entry.season).length === 1)
    .sort((a, b) => a.entry.season - b.entry.season);
}

export function readNbaFoRoundArchive(league: NbaLeague): NbaArchivedRoundHistory[] {
  return admittedEditions(league).map(({ history }) => history);
}

/** Classic Front Office saves round tallies and series results before the next season starts. */
export function archiveNbaFoRounds(league: NbaLeague, team: string, history: FoRoundHistory | null,
  last: (FoRoundRecord & { team: string; season: number }) | null, recap?: NbaArchivedPostseason): NbaArchivedRoundSeason[] | undefined {
  if (league.round !== NBA_ROUNDS) return undefined;
  const rounds = readFoRoundHistory(history, league, team, NBA_ROUNDS, undefined, 'nba')?.rounds ?? [];
  if (last && !rounds.some(row => row.round === last.round)) {
    const legacy = readFoRoundHistory({ team: last.team, season: last.season, rounds: [{ ...last, changes: null }] }, league, team, NBA_ROUNDS, undefined, 'nba');
    if (legacy) rounds.push(...legacy.rounds);
  }
  const postseason = readPostseason(recap, league, league.season);
  const calendar = readFoRegularCalendar(league.regularCalendar, 'nba', league.season);
  if (!rounds.length && !postseason) return undefined;
  const edition: NbaArchivedRoundSeason = { v: 1, season: league.season, team,
    rounds: rounds.map(({ round, wins, losses, injuryReport }) => ({ round, wins, losses, ...(injuryReport ? { injuryReport } : {}) })),
    ...(postseason ? { postseason } : {}), ...(calendar ? { calendar } : {}) };
  return [...admittedEditions(league).map(({ entry }) => entry), edition].slice(-FO_HISTORY_CAP);
}
