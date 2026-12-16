import { NHL_SCORING } from '@/data/usSeasonLedgerNhl';
import type { FoRoundGameOutcome } from './foRoundHistory';
import { keyedRng } from './keyedRng';
import type { NhlSeriesResult } from './nhlFrontOffice';
import { NHL_MAX_LOSING_GOALS, NHL_MAX_REGULATION_MARGIN, nhlGoals } from './season/nhlScoring';
import { NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES, NHL_PLAYOFF_SERIES_COUNT } from './simulationCompetitionRules';
import { indexCompletedMatches } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

export type NhlPlayoffGoalGame = [index: number, winner: string, homeGoals: number, awayGoals: number];
export type NhlPlayoffScorebook = { v: 1; season: number; round: number; home: string; away: string; games: NhlPlayoffGoalGame[] };

export function settleNhlPlayoffGoals(season: number, round: number, outcome: FoRoundGameOutcome, draw: number): NhlPlayoffGoalGame {
  const { fixtureIndex, home, away, winner } = outcome;
  const rng = keyedRng(['nhl-fo-playoff-goals-v1', season, round, fixtureIndex, home, away, draw].join(':'));
  const { below, margin } = nhlGoals(NHL_SCORING.now.inPlay, rng);
  return [fixtureIndex, winner, below + (winner === home ? margin : 0), below + (winner === away ? margin : 0)];
}

/** A series has already passed the bracket reader. Each score must agree with
 *  its recorded game winner and the series must end at the fourth win. */
export function readNhlPlayoffScorebook(series: NhlSeriesResult, index: number, season: number): NhlPlayoffScorebook | undefined {
  const { home, away, homeWins, awayWins, winner, goalScores } = series;
  const round = NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES.postseason.firstRound + index;
  if (!Number.isInteger(index) || index < 0 || index >= NHL_PLAYOFF_SERIES_COUNT
    || goalScores?.v !== 1 || goalScores.season !== season || goalScores.round !== round
    || goalScores.home !== home || goalScores.away !== away || !Array.isArray(goalScores.games)
    || goalScores.games.length < 4 || goalScores.games.length > 7 || goalScores.games.length !== homeWins + awayWins) return undefined;
  let firstWins = 0, secondWins = 0;
  for (const [gameIndex, game] of goalScores.games.entries()) {
    if (!Array.isArray(game) || game.length !== 4 || game[0] !== gameIndex || firstWins === 4 || secondWins === 4) return undefined;
    const [, gameWinner, homeGoals, awayGoals] = game;
    if (!Number.isInteger(homeGoals) || !Number.isInteger(awayGoals)
      || homeGoals < 0 || awayGoals < 0 || Math.min(homeGoals, awayGoals) > NHL_MAX_LOSING_GOALS) return undefined;
    const margin = Math.abs(homeGoals - awayGoals);
    if (margin < 1 || margin > NHL_MAX_REGULATION_MARGIN || gameWinner !== (homeGoals > awayGoals ? home : away)) return undefined;
    if (gameWinner === home) firstWins += 1;
    else secondWins += 1;
  }
  return firstWins === homeWins && secondWins === awayWins && Math.max(firstWins, secondWins) === 4
    && (firstWins === 4 ? home : away) === winner ? goalScores : undefined;
}

export function readNhlPlayoffScoredMatches(series: NhlSeriesResult, index: number, season: number, worldId?: string) {
  const scores = readNhlPlayoffScorebook(series, index, season);
  if (!scores || (worldId !== undefined && !isSimulationWorldId(worldId))) return undefined;
  const { competition, sport } = NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES;
  const { round, home, away, games } = scores;
  try {
    return [...indexCompletedMatches({ competition, sport, startYear: season, ...(worldId ? { worldId } : {}) },
      games.map(([game, , homeScore, awayScore]) => ({
        id: [competition, worldId, season, round, game].join(':'), stage: 'postseason', round, home, away, homeScore, awayScore,
      }))).values()];
  } catch { return undefined; }
}
