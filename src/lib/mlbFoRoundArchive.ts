import { FO_HISTORY_CAP } from './foSeasonClose';
import { ownFoRoundBookings, readFoBookedRoundOutcomes, readFoRoundHistory, readFoRoundInjuryReceipt,
  type FoRoundHistory, type FoRoundInjuryReceipt, type FoRoundRecord } from './foRoundHistory';
import { isSavedFrontOfficePostseason } from './frontOfficeSave';
import { readFoRegularCalendar, type FoRegularCalendar } from './foRegularCalendar';
import { mlbSeasonRuns, readMlbRoundRuns, type MlbSeasonRuns } from './mlbFoRoundRuns';
import { readMlbOctoberScorebook } from './mlbFoOctoberRuns';
import { MLB_OCTOBER_SERIES_COUNT } from './simulationCompetitionRules';
import { AL, NL, MLB_GAMES_PER_ROUND, MLB_ROUNDS, readMlbOctoberReceipt, type MlbLeague, type MlbSeriesResult } from './mlbFrontOffice';

type ArchivedRound = {
  round: number;
  wins: number;
  losses: number;
  booked?: [fixtureIndex: number, home: string, away: string][];
  winners?: string[];
  injuryReport?: FoRoundInjuryReceipt;
};

type MlbArchivedPostseason = { champion: string; series: MlbSeriesResult[] };
export type MlbArchivedRoundSeason = {
  v: 1; season: number; team: string; rounds: ArchivedRound[]; postseason?: MlbArchivedPostseason; calendar?: FoRegularCalendar; roundRuns?: MlbSeasonRuns;
};
type MlbArchivedRoundHistory = FoRoundHistory & { postseason?: MlbArchivedPostseason; roundRuns?: MlbSeasonRuns };

function readPostseason(value: unknown, league: MlbLeague, season: number, team: string): MlbArchivedPostseason | undefined {
  if (!value || !isSavedFrontOfficePostseason(value, { season, teams: league.teams, champions: league.champions }, 'MLB')) return undefined;
  const { champion, series } = value as MlbArchivedPostseason;
  if (series.length !== MLB_OCTOBER_SERIES_COUNT) return undefined;

  // The old season's seeding is gone after winter. Check progression against the recorded field.
  for (const [offset, name, members] of [[0, 'AL', AL], [5, 'NL', NL]] as const) {
    const [wildA, wildB, divisionA, divisionB, final] = series.slice(offset, offset + 5);
    const entrants = new Set([wildA.home, wildA.away, wildB.home, wildB.away, divisionA.home, divisionB.home]);
    if (entrants.size !== 6 || [...entrants].some(club => !members.includes(club))
      || wildA.name !== `${name} Wild Card 3v6` || wildB.name !== `${name} Wild Card 4v5`
      || divisionA.name !== `${name}DS` || divisionB.name !== divisionA.name
      || divisionA.away !== wildB.winner || divisionB.away !== wildA.winner
      || final.name !== `${name}CS` || final.home !== divisionA.winner || final.away !== divisionB.winner) return undefined;
  }
  const final = series[10];
  if (final.name !== 'World Series' || final.home !== series[4].winner || final.away !== series[9].winner) return undefined;

  return { champion, series: series.map((row, index) => {
    const { name, home, away, homeWins, awayWins, winner } = row;
    const saved: MlbSeriesResult = { name, home, away, homeWins, awayWins, winner };
    const october = readMlbOctoberReceipt(row, team);
    if (october) saved.october = { team, games: october.games.map(({ pitcher, rating, won, shortRest, aceOverride }) => ({
      pitcher, rating, won, ...(shortRest ? { shortRest } : {}), ...(aceOverride ? { aceOverride } : {}),
    })), ...(october.mode ? { mode: october.mode } : {}) };
    const runScores = readMlbOctoberScorebook(row, index, season, team);
    if (runScores) saved.runScores = runScores;
    return saved;
  }) };
}

function readWinners(row: ArchivedRound, league: MlbLeague, team: string) {
  const { booked, winners } = row;
  if (!Array.isArray(booked) || booked.length !== MLB_GAMES_PER_ROUND || !Array.isArray(winners)
    || winners.length !== booked.length || !winners.every(winner => typeof winner === 'string')) return undefined;
  const expected: ReturnType<typeof ownFoRoundBookings> = [];
  const maxIndex = Object.keys(league.teams).length * MLB_GAMES_PER_ROUND / 2;
  let previous = -1;
  for (const fixture of booked) {
    if (!Array.isArray(fixture) || fixture.length !== 3) return undefined;
    const [fixtureIndex, home, away] = fixture;
    if (!Number.isInteger(fixtureIndex) || fixtureIndex <= previous || fixtureIndex >= maxIndex
      || typeof home !== 'string' || typeof away !== 'string' || (home !== team && away !== team)) return undefined;
    expected.push({ fixtureIndex, home, away });
    previous = fixtureIndex;
  }
  return readFoBookedRoundOutcomes(winners.map((winner, index) => ({ ...expected[index], winner })), expected,
    league.teams, team, row, 'winner-only');
}

function readEdition(value: unknown, league: MlbLeague): MlbArchivedRoundHistory | null {
  if (!value || typeof value !== 'object') return null;
  const edition = value as Partial<MlbArchivedRoundSeason>;
  const { team, season } = edition;
  if (edition.v !== 1 || typeof season !== 'number' || !Number.isSafeInteger(season) || season < 1 || season >= league.season
    || typeof team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, team)
    || !Array.isArray(edition.rounds) || edition.rounds.length > MLB_ROUNDS) return null;
  const maxRoundGames = Object.keys(league.teams).length * MLB_GAMES_PER_ROUND;
  const rounds = edition.rounds.flatMap(row => {
    if (!row || !Number.isInteger(row.round) || row.round < 1 || row.round > MLB_ROUNDS
      || ![row.wins, row.losses].every(count => Number.isSafeInteger(count) && count >= 0)
      || row.wins + row.losses > maxRoundGames) return [];
    const gameOutcomes = readWinners(row, league, team);
    const injuryReport = readFoRoundInjuryReceipt(row.injuryReport, 'mlb');
    return [{ round: row.round, wins: row.wins, losses: row.losses, changes: null,
      ...(gameOutcomes ? { gameOutcomes } : {}), ...(injuryReport ? { injuryReport } : {}) }];
  });
  const postseason = readPostseason(edition.postseason, league, season, team);
  const calendar = readFoRegularCalendar(edition.calendar, 'mlb', season);
  if ((!rounds.length && !postseason) || new Set(rounds.map(row => row.round)).size !== rounds.length) return null;
  const roundRuns = mlbSeasonRuns(edition.roundRuns, season, team);
  return { season, team, rounds, ...(postseason ? { postseason } : {}), ...(calendar ? { calendar } : {}), ...(roundRuns ? { roundRuns } : {}) };
}

function admittedEditions(league: MlbLeague) {
  const archive = league.roundArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.flatMap(entry => {
    const history = readEdition(entry, league);
    return history ? [{ entry, history }] : [];
  });
  return valid.filter(({ entry }) => valid.filter(other => other.entry.season === entry.season).length === 1)
    .sort((a, b) => a.entry.season - b.entry.season);
}

export function readMlbFoRoundArchive(league: MlbLeague): MlbArchivedRoundHistory[] {
  return admittedEditions(league).map(({ history }) => history);
}

/** Copy the admitted regular rounds and completed postseason before the schedule changes. */
export function archiveMlbFoRounds(league: MlbLeague, team: string, history: FoRoundHistory | null,
  last: (FoRoundRecord & { team: string; season: number }) | null, recap?: MlbArchivedPostseason): MlbArchivedRoundSeason[] | undefined {
  if (league.round !== MLB_ROUNDS) return undefined;
  const rounds = readFoRoundHistory(history, league, team, MLB_ROUNDS, 'winner-only', 'mlb')?.rounds ?? [];
  if (last && !rounds.some(row => row.round === last.round)) {
    const single = readFoRoundHistory({ team: last.team, season: last.season, rounds: [{ ...last, changes: null }] }, league, team, MLB_ROUNDS, 'winner-only', 'mlb');
    if (single) rounds.push(...single.rounds);
  }
  const postseason = readPostseason(recap, league, league.season, team);
  const calendar = readFoRegularCalendar(league.regularCalendar, 'mlb', league.season);
  if (!rounds.length && !postseason) return undefined;
  const runs = rounds.flatMap(row => readMlbRoundRuns(league.roundRuns, league.season, team, row) ?? []);
  const edition: MlbArchivedRoundSeason = { v: 1, season: league.season, team,
    rounds: rounds.map(({ round, wins, losses, gameOutcomes, injuryReport }) => {
      const row: ArchivedRound = { round, wins, losses, ...(injuryReport ? { injuryReport } : {}) };
      const fixtures = league.schedule?.[round - 1];
      if (fixtures && gameOutcomes) {
        row.booked = ownFoRoundBookings(fixtures, team).map(({ fixtureIndex, home, away }) => [fixtureIndex, home, away]);
        row.winners = gameOutcomes.map(({ winner }) => winner);
      }
      return row;
    }), ...(postseason ? { postseason } : {}), ...(calendar ? { calendar } : {}),
    ...(runs.length ? { roundRuns: { v: 1, team, season: league.season, rounds: runs } } : {}) };
  return [...admittedEditions(league).map(({ entry }) => entry), edition].slice(-FO_HISTORY_CAP);
}
