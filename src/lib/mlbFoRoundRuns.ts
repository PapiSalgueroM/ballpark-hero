import type { FoRoundGameOutcome, FoRoundRecord } from './foRoundHistory';
import { keyedRng } from './keyedRng';
import { MLB_MAX_FINAL_RUNS, mlbScore } from './season/mlbScoring';
import { MLB_FRONT_OFFICE_SCORED_RULES } from './simulationCompetitionRules';
import { indexCompletedMatches } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

export type MlbFixtureRuns = [fixture: number, home: string, away: string, homeRuns: number, awayRuns: number];
type MlbRoundRuns = { round: number; games: MlbFixtureRuns[] };
export type MlbSeasonRuns = { v: 1; season: number; team: string; rounds: MlbRoundRuns[] };

export function mlbSeasonRuns(history: MlbSeasonRuns | undefined, season: number, team: string): MlbSeasonRuns | undefined {
  return history?.v === 1 && history.season === season && history.team === team
    && Array.isArray(history.rounds) && history.rounds.length <= MLB_FRONT_OFFICE_SCORED_RULES.regularRounds
    ? history : undefined;
}

/** Sample the baseball run law conditional on the winner. The original game draw
 *  seeds this fixture's score stream without advancing the league's random tape. */
export function settleMlbFixtureRuns(season: number, round: number, fixture: FoRoundGameOutcome, draw: number, park: true | null = true): MlbFixtureRuns {
  const { fixtureIndex, home, away, winner } = fixture;
  const rng = keyedRng(['mlb-fo-runs-v1', season, round, fixtureIndex, home, away, draw].join(':'));
  const homeWon = winner === home;
  let [homeRuns, awayRuns] = mlbScore(0, park, rng, undefined);
  for (let attempt = 1; attempt < 32 && (homeRuns > awayRuns) !== homeWon; attempt += 1) {
    [homeRuns, awayRuns] = mlbScore(0, park, rng, undefined);
  }
  // An exhausted search keeps the last draw's run totals in the settled order.
  if ((homeRuns > awayRuns) !== homeWon) [homeRuns, awayRuns] = [awayRuns, homeRuns];
  return [fixtureIndex, home, away, homeRuns, awayRuns];
}

export function isMlbFixtureRuns(game: unknown, fixtureIndex: number, home: string, away: string): game is MlbFixtureRuns {
  if (!Array.isArray(game) || game.length !== 5
    || game[0] !== fixtureIndex || game[1] !== home || game[2] !== away) return false;
  const [, , , homeRuns, awayRuns] = game;
  return Number.isInteger(homeRuns) && Number.isInteger(awayRuns)
    && homeRuns >= 0 && awayRuns >= 0 && homeRuns <= MLB_MAX_FINAL_RUNS && awayRuns <= MLB_MAX_FINAL_RUNS && homeRuns !== awayRuns;
}

/** The winner report has already been checked against the original booked fixtures. */
export function readMlbRoundRuns(history: MlbSeasonRuns | undefined, season: number, team: string, round: FoRoundRecord): MlbRoundRuns | undefined {
  const reports = mlbSeasonRuns(history, season, team)?.rounds.filter(row => row?.round === round.round);
  const outcomes = round.gameOutcomes;
  if (reports?.length !== 1 || !outcomes?.length) return undefined;
  const [receipt] = reports;
  if (!Array.isArray(receipt.games) || receipt.games.length !== outcomes.length) return undefined;
  const valid = outcomes.every(({ fixtureIndex, home, away, winner }, index) => {
    const game = receipt.games[index];
    return isMlbFixtureRuns(game, fixtureIndex, home, away) && (game[3] > game[4] ? home : away) === winner;
  });
  return valid ? receipt : undefined;
}

export function readMlbRoundScoredMatches(history: MlbSeasonRuns | undefined, season: number, team: string, round: FoRoundRecord, worldId?: string) {
  const receipt = readMlbRoundRuns(history, season, team, round);
  if (!receipt || (worldId !== undefined && !isSimulationWorldId(worldId))) return undefined;
  const { competition, sport } = MLB_FRONT_OFFICE_SCORED_RULES;
  try {
    return [...indexCompletedMatches({ competition, sport, startYear: season, ...(worldId ? { worldId } : {}) },
      receipt.games.map(([index, home, away, homeScore, awayScore]) => ({
        id: [competition, worldId, season, round.round, index].join(':'),
        stage: 'regular', round: round.round, home, away, homeScore, awayScore,
      }))).values()];
  } catch {
    return undefined;
  }
}
