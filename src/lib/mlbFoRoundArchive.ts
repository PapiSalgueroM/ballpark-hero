import { FO_HISTORY_CAP } from './foSeasonClose';
import { ownFoRoundBookings, readFoBookedRoundOutcomes, readFoRoundHistory, type FoRoundHistory, type FoRoundRecord } from './foRoundHistory';
import { MLB_GAMES_PER_ROUND, MLB_ROUNDS, type MlbLeague } from './mlbFrontOffice';

type ArchivedRound = {
  round: number;
  wins: number;
  losses: number;
  booked?: [fixtureIndex: number, home: string, away: string][];
  winners?: string[];
};

export type MlbArchivedRoundSeason = { v: 1; season: number; team: string; rounds: ArchivedRound[] };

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

function readEdition(value: unknown, league: MlbLeague): FoRoundHistory | null {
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
    return [{ round: row.round, wins: row.wins, losses: row.losses, changes: null, ...(gameOutcomes ? { gameOutcomes } : {}) }];
  });
  if (!rounds.length || new Set(rounds.map(row => row.round)).size !== rounds.length) return null;
  return { season, team, rounds };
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

export function readMlbFoRoundArchive(league: MlbLeague): FoRoundHistory[] {
  return admittedEditions(league).map(({ history }) => history);
}

/** Copy only rounds that the old season still admits before winter replaces its schedule. */
export function archiveMlbFoRounds(league: MlbLeague, team: string, history: FoRoundHistory | null,
  last: (FoRoundRecord & { team: string; season: number }) | null): MlbArchivedRoundSeason[] | undefined {
  if (league.round !== MLB_ROUNDS) return undefined;
  const rounds = readFoRoundHistory(history, league, team, MLB_ROUNDS, 'winner-only')?.rounds ?? [];
  if (last && !rounds.some(row => row.round === last.round)) {
    const single = readFoRoundHistory({ team: last.team, season: last.season, rounds: [{ ...last, changes: null }] }, league, team, MLB_ROUNDS, 'winner-only');
    if (single) rounds.push(...single.rounds);
  }
  if (!rounds.length) return undefined;
  const edition: MlbArchivedRoundSeason = { v: 1, season: league.season, team,
    rounds: rounds.map(({ round, wins, losses, gameOutcomes }) => {
      const row: ArchivedRound = { round, wins, losses };
      const fixtures = league.schedule?.[round - 1];
      if (fixtures && gameOutcomes) {
        row.booked = ownFoRoundBookings(fixtures, team).map(({ fixtureIndex, home, away }) => [fixtureIndex, home, away]);
        row.winners = gameOutcomes.map(({ winner }) => winner);
      }
      return row;
    }) };
  return [...admittedEditions(league).map(({ entry }) => entry), edition].slice(-FO_HISTORY_CAP);
}
