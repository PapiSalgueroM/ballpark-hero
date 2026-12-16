import { FO_HISTORY_CAP } from './foSeasonClose';
import { ownFoRoundBookings, readFoBookedRoundOutcomes, readFoRoundHistory, readFoRoundInjuryReceipt,
  type FoRoundHistory, type FoRoundInjuryReceipt, type FoRoundRecord } from './foRoundHistory';
import { isSavedFrontOfficePostseason } from './frontOfficeSave';
import { readFoRegularCalendar, type FoRegularCalendar } from './foRegularCalendar';
import { NHL_FO_DIVISIONS, NHL_FO_ROUNDS, NHL_GAMES_PER_ROUND, type NhlLeague, type NhlSeriesResult } from './nhlFrontOffice';
import { nhlSeasonGoals, readNhlRoundGoals, type NhlSeasonGoals } from './nhlFoRoundGoals';
import { readNhlPlayoffScorebook } from './nhlFoPlayoffGoals';
import { NHL_PLAYOFF_SERIES_COUNT } from './simulationCompetitionRules';

type ArchivedRound = {
  round: number;
  wins: number;
  losses: number;
  otLosses: number;
  booked?: [fixtureIndex: number, home: string, away: string][];
  outcomes?: [winner: string, overtime: boolean][];
  injuryReport?: FoRoundInjuryReceipt;
};

type NhlArchivedPostseason = { champion: string; series: NhlSeriesResult[] };
export type NhlArchivedRoundSeason = {
  v: 1; season: number; team: string; rounds: ArchivedRound[]; postseason?: NhlArchivedPostseason;
  calendar?: FoRegularCalendar; roundGoals?: NhlSeasonGoals;
};
type NhlArchivedRoundHistory = FoRoundHistory & { postseason?: NhlArchivedPostseason; roundGoals?: NhlSeasonGoals };

export function readNhlFoPostseason(value: unknown, league: NhlLeague, season: number): NhlArchivedPostseason | undefined {
  if (!value || !isSavedFrontOfficePostseason(value, { season, teams: league.teams, champions: league.champions }, 'NHL')) return undefined;
  const { champion, series } = value as NhlArchivedPostseason;
  const recorded = league.champions.filter(row => row.season === season);
  if (series.length !== NHL_PLAYOFF_SERIES_COUNT || recorded.length !== 1 || recorded[0].team !== champion) return undefined;

  const conferenceWinners: string[] = [];
  for (const [side, conference] of ['Eastern', 'Western'].entries()) {
    const divisions = NHL_FO_DIVISIONS.slice(side * 2, side * 2 + 2);
    const members = new Set(divisions.flatMap(division => division.teams));
    const entrants = new Set<string>();
    const divisionWinners: string[] = [];
    for (const [index, division] of divisions.entries()) {
      const [first, second, final] = series.slice(side * 7 + index * 3, side * 7 + index * 3 + 3);
      if (first.name !== `${division.name} Semi` || second.name !== first.name || final.name !== `${division.name} Final`
        || ![first.home, second.home, second.away].every(club => division.teams.includes(club)) || !members.has(first.away)
        || final.home !== first.winner || final.away !== second.winner) return undefined;
      for (const club of [first.home, first.away, second.home, second.away]) entrants.add(club);
      divisionWinners.push(final.winner);
    }
    const final = series[side * 7 + 6];
    if (entrants.size !== 8 || final.name !== `${conference} Final` || final.home !== divisionWinners[0] || final.away !== divisionWinners[1]) return undefined;
    conferenceWinners.push(final.winner);
  }

  const cup = series.at(-1)!;
  if (cup.name !== 'Stanley Cup Final' || cup.home !== conferenceWinners[0] || cup.away !== conferenceWinners[1]) return undefined;
  return { champion, series: series.map((row, index) => {
    const { name, home, away, homeWins, awayWins, winner } = row;
    const goalScores = readNhlPlayoffScorebook(row, index, season);
    return { name, home, away, homeWins, awayWins, winner, ...(goalScores ? { goalScores } : {}) };
  }) };
}

function readOutcomes(row: ArchivedRound, league: NhlLeague, team: string) {
  const { booked, outcomes } = row;
  if (!Array.isArray(booked) || booked.length !== NHL_GAMES_PER_ROUND || !Array.isArray(outcomes) || outcomes.length !== booked.length) return undefined;
  const expected: ReturnType<typeof ownFoRoundBookings> = [];
  const maxIndex = Object.keys(league.teams).length * NHL_GAMES_PER_ROUND / 2;
  let previous = -1;
  for (const fixture of booked) {
    if (!Array.isArray(fixture) || fixture.length !== 3) return undefined;
    const [fixtureIndex, home, away] = fixture;
    if (!Number.isInteger(fixtureIndex) || fixtureIndex <= previous || fixtureIndex >= maxIndex
      || typeof home !== 'string' || typeof away !== 'string' || (home !== team && away !== team)) return undefined;
    expected.push({ fixtureIndex, home, away });
    previous = fixtureIndex;
  }
  if (!outcomes.every(outcome => Array.isArray(outcome) && outcome.length === 2)) return undefined;
  return readFoBookedRoundOutcomes(outcomes.map(([winner, overtime], index) => ({ ...expected[index], winner, overtime })),
    expected, league.teams, team, row);
}

function readEdition(value: unknown, league: NhlLeague, throughSeason: number): NhlArchivedRoundHistory | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<NhlArchivedRoundSeason>;
  const { team, season } = row;
  if (row.v !== 1 || typeof season !== 'number' || !Number.isSafeInteger(season) || season < 1 || season > throughSeason
    || typeof team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, team)
    || !Array.isArray(row.rounds) || row.rounds.length > NHL_FO_ROUNDS) return null;
  const maxRoundGames = Object.keys(league.teams).length * NHL_GAMES_PER_ROUND;
  const rounds = row.rounds.flatMap(round => {
    if (!round || !Number.isInteger(round.round) || round.round < 1 || round.round > NHL_FO_ROUNDS
      || ![round.wins, round.losses, round.otLosses].every(count => Number.isSafeInteger(count) && count >= 0)
      || round.wins + round.losses + round.otLosses > maxRoundGames) return [];
    const gameOutcomes = readOutcomes(round, league, team);
    const injuryReport = readFoRoundInjuryReceipt(round.injuryReport, 'nhl');
    return [{ round: round.round, wins: round.wins, losses: round.losses, otLosses: round.otLosses, changes: null,
      ...(gameOutcomes ? { gameOutcomes } : {}), ...(injuryReport ? { injuryReport } : {}) }];
  });
  const postseason = readNhlFoPostseason(row.postseason, league, season);
  const calendar = readFoRegularCalendar(row.calendar, 'nhl', season);
  if ((!rounds.length && !postseason) || new Set(rounds.map(round => round.round)).size !== rounds.length) return null;
  const roundGoals = nhlSeasonGoals(row.roundGoals, season, team);
  return { season, team, rounds, ...(postseason ? { postseason } : {}), ...(calendar ? { calendar } : {}), ...(roundGoals ? { roundGoals } : {}) };
}

function admittedEditions(league: NhlLeague, throughSeason = league.season - 1) {
  const archive = league.roundArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.flatMap(entry => {
    const history = readEdition(entry, league, throughSeason);
    return history ? [{ entry, history }] : [];
  });
  return valid.filter(({ entry }) => valid.filter(other => other.entry.season === entry.season).length === 1)
    .sort((a, b) => a.entry.season - b.entry.season);
}

export function readNhlFoRoundArchive(league: NhlLeague): NhlArchivedRoundHistory[] {
  return admittedEditions(league).map(({ history }) => history);
}

/** Hold only already recorded rounds, using the old schedule while it is still present. */
export function archiveNhlFoRounds(league: NhlLeague, team: string, history: FoRoundHistory | null,
  last: (FoRoundRecord & { team: string; season: number }) | null, recap?: NhlArchivedPostseason): NhlArchivedRoundSeason[] | undefined {
  if (league.round !== NHL_FO_ROUNDS) return undefined;
  const prospective = league.roundGoals?.v === 1 || league.playoffGoalScoring === 1;
  const previous = admittedEditions(league, prospective ? league.season : league.season - 1)
    .filter(({ history }) => history.season < league.season || history.postseason?.series.some(row => row.goalScores)
      || history.rounds.some(round => readNhlRoundGoals(history.roundGoals, history.season, history.team, round)))
    .map(({ entry }) => entry);
  // A seat change can already have archived this season under the earlier club.
  if (previous.some(entry => entry.season === league.season)) return previous;
  const rounds = readFoRoundHistory(history, league, team, NHL_FO_ROUNDS, 'overtime', 'nhl')?.rounds ?? [];
  if (last && !rounds.some(row => row.round === last.round)) {
    const single = readFoRoundHistory({ team: last.team, season: last.season, rounds: [{ ...last, changes: null }] }, league, team, NHL_FO_ROUNDS, 'overtime', 'nhl');
    if (single) rounds.push(...single.rounds);
  }
  const postseason = readNhlFoPostseason(recap, league, league.season);
  const calendar = readFoRegularCalendar(league.regularCalendar, 'nhl', league.season);
  if (!rounds.length && !postseason) return undefined;
  const goals = rounds.flatMap(round => readNhlRoundGoals(league.roundGoals, league.season, team, round) ?? []);
  const edition: NhlArchivedRoundSeason = { v: 1, season: league.season, team,
    rounds: rounds.map(({ round, wins, losses, otLosses, gameOutcomes, injuryReport }) => {
      const row: ArchivedRound = { round, wins, losses, otLosses: otLosses!, ...(injuryReport ? { injuryReport } : {}) };
      const fixtures = league.schedule?.[round - 1];
      if (fixtures && gameOutcomes) {
        row.booked = ownFoRoundBookings(fixtures, team).map(({ fixtureIndex, home, away }) => [fixtureIndex, home, away]);
        row.outcomes = gameOutcomes.map(({ winner, overtime }) => [winner, overtime!]);
      }
      return row;
    }) };
  if (postseason) edition.postseason = postseason;
  if (calendar) edition.calendar = calendar;
  if (goals.length) edition.roundGoals = { v: 1, season: league.season, team, rounds: goals };
  return [...previous, edition].slice(-FO_HISTORY_CAP);
}
