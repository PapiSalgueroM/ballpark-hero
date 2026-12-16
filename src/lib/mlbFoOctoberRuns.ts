import { isMlbFixtureRuns, type MlbFixtureRuns } from './mlbFoRoundRuns';
import { readMlbOctoberReceipt, type MlbSeriesResult } from './mlbFrontOffice';
import { MLB_FRONT_OFFICE_OCTOBER_RULES, MLB_OCTOBER_SERIES_COUNT } from './simulationCompetitionRules';
import { indexCompletedMatches } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

export type MlbOctoberScorebook = { v: 1; season: number; round: number; games: MlbFixtureRuns[] };

/** The series totals have already passed the bracket or recap reader. */
export function readMlbOctoberScorebook(series: MlbSeriesResult, index: number, season: number, team: string): MlbOctoberScorebook | undefined {
  const { home, away, winner, homeWins, awayWins, runScores } = series;
  const round = MLB_FRONT_OFFICE_OCTOBER_RULES.postseason.firstRound + index;
  if (!Number.isInteger(index) || index < 0 || index >= MLB_OCTOBER_SERIES_COUNT
    || runScores?.v !== 1 || runScores.season !== season || runScores.round !== round || !Array.isArray(runScores.games)
    || runScores.games.length < 2 || runScores.games.length > 7 || runScores.games.length !== homeWins + awayWins) return undefined;

  const pitcherGames = readMlbOctoberReceipt(series, team)?.games;
  let homeTally = 0;
  for (const [gameIndex, game] of runScores.games.entries()) {
    if (!isMlbFixtureRuns(game, gameIndex, home, away)) return undefined;
    const homeWon = game[3] > game[4];
    if (pitcherGames && (homeWon === (home === team)) !== pitcherGames[gameIndex].won) return undefined;
    if (gameIndex === runScores.games.length - 1 && (homeWon ? home : away) !== winner) return undefined;
    homeTally += Number(homeWon);
  }
  return homeTally === homeWins ? runScores : undefined;
}

export function readMlbOctoberScoredMatches(series: MlbSeriesResult, index: number, season: number, team: string, worldId?: string) {
  const scorebook = readMlbOctoberScorebook(series, index, season, team);
  if (!scorebook || (worldId !== undefined && !isSimulationWorldId(worldId))) return undefined;
  const { competition, sport } = MLB_FRONT_OFFICE_OCTOBER_RULES;
  const { round, games } = scorebook;
  try {
    return [...indexCompletedMatches({ competition, sport, startYear: season, ...(worldId ? { worldId } : {}) },
      games.map(([game, home, away, homeScore, awayScore]) => ({
        id: [competition, worldId, season, round, game].join(':'),
        stage: 'postseason', round, home, away, homeScore, awayScore,
      }))).values()];
  } catch { return undefined; }
}
