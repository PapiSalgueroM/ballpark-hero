import { NHL_SCORING } from '@/data/usSeasonLedgerNhl';
import type { FoRoundGameOutcome, FoRoundRecord } from './foRoundHistory';
import { keyedRng } from './keyedRng';
import { NHL_MAX_LOSING_GOALS, NHL_MAX_REGULATION_MARGIN, nhlGoals } from './season/nhlScoring';
import { NHL_FRONT_OFFICE_SCORED_RULES } from './simulationCompetitionRules';
import { indexCompletedMatches } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

type NhlFixtureGoals = [fixture: number, home: string, away: string, homeGoals: number, awayGoals: number, overtime: boolean];
type NhlRoundGoals = { round: number; games: NhlFixtureGoals[] };
export type NhlSeasonGoals = { v: 1; season: number; team: string; rounds: NhlRoundGoals[] };

export function nhlSeasonGoals(history: NhlSeasonGoals | undefined, season: number, team: string): NhlSeasonGoals | undefined {
  return history?.v === 1 && history.season === season && history.team === team
    && Array.isArray(history.rounds) && history.rounds.length <= NHL_FRONT_OFFICE_SCORED_RULES.regularRounds
    ? history : undefined;
}

/** The league has already settled the winner and overtime. This models goals
 *  without consuming additional draws from that league's random stream. */
export function settleNhlFixtureGoals(season: number, round: number, game: FoRoundGameOutcome & { overtime: boolean }, draw: number): NhlFixtureGoals {
  const { fixtureIndex, home, away, winner, overtime } = game;
  const rng = keyedRng(['nhl-fo-goals-v1', season, round, fixtureIndex, home, away, draw].join(':'));
  const { below, margin } = nhlGoals(NHL_SCORING.now.inPlay, rng, overtime);
  return [fixtureIndex, home, away, below + (winner === home ? margin : 0), below + (winner === away ? margin : 0), overtime];
}

/** The outcomes have already been checked against the original bookings. */
export function readNhlRoundGoals(history: NhlSeasonGoals | undefined, season: number, team: string, round: FoRoundRecord): NhlRoundGoals | undefined {
  const reports = nhlSeasonGoals(history, season, team)?.rounds.filter(row => row?.round === round.round);
  const outcomes = round.gameOutcomes;
  if (reports?.length !== 1 || !outcomes?.length) return undefined;
  const [receipt] = reports;
  if (!Array.isArray(receipt.games) || receipt.games.length !== outcomes.length) return undefined;
  const valid = outcomes.every(({ fixtureIndex, home, away, winner, overtime }, index) => {
    const game = receipt.games[index];
    if (!Array.isArray(game) || game.length !== 6 || game[0] !== fixtureIndex || game[1] !== home || game[2] !== away) return false;
    const [, , , homeGoals, awayGoals, savedOvertime] = game;
    if (!Number.isInteger(homeGoals) || !Number.isInteger(awayGoals)) return false;
    const margin = Math.abs(homeGoals - awayGoals);
    return typeof overtime === 'boolean' && savedOvertime === overtime
      && homeGoals >= 0 && awayGoals >= 0 && Math.min(homeGoals, awayGoals) <= NHL_MAX_LOSING_GOALS
      && margin > 0 && margin <= (overtime ? 1 : NHL_MAX_REGULATION_MARGIN)
      && (homeGoals > awayGoals ? home : away) === winner;
  });
  return valid ? receipt : undefined;
}

export function readNhlRoundScoredMatches(history: NhlSeasonGoals | undefined, season: number, team: string, round: FoRoundRecord, worldId?: string) {
  const receipt = readNhlRoundGoals(history, season, team, round);
  if (!receipt || (worldId !== undefined && !isSimulationWorldId(worldId))) return undefined;
  const { competition, sport } = NHL_FRONT_OFFICE_SCORED_RULES;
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
