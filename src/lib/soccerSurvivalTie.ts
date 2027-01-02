import { simulateShootout } from './soccerCareerCupMoments';
import { uclTieOutcome } from './uclTieRule';

export type Score = readonly [number, number];
export type Result = readonly [year: number, first: string, second: string, leg1: Score, leg2: Score,
  extraTime?: boolean, shootout?: Score];

// First and second are the hosts of legs one and two respectively.
// Scores (including the shootout) always list that game's home side first.
// France retained away goals in 2021/22, including extra time (LFP
// article 519 ter). Germany dropped them from that season.
type Division = 'Ligue 1' | 'Bundesliga';
export function survivalAwayGoals(year: number, division: Division) {
  return year < 2021 || (division === 'Ligue 1' && year === 2021);
}

export function survivalAggregate(year: number, first: Score, second: Score, division: Division = 'Bundesliga') {
  return uclTieOutcome({
    leg1: { homeGoals: first[0], awayGoals: first[1] },
    leg2: { homeGoals: second[1], awayGoals: second[0] },
  }, survivalAwayGoals(year, division));
}

export function settleSurvivalTie([year, first, second, leg1, leg2, extraTime, shootout]: Result, division: Division = 'Bundesliga') {
  const tie = survivalAggregate(year, leg1, leg2, division);
  if (shootout && (tie.winner || !extraTime || shootout[0] === shootout[1])) return null;
  if (!shootout && !tie.winner) return null;
  const firstWon = shootout ? shootout[1] > shootout[0] : tie.winner === 'home';
  return { year, first, second, leg1, leg2, extraTime: !!extraTime, shootout,
    aggregate: [tie.homeAgg, tie.awayAgg] as const, awayGoals: tie.byAwayGoals,
    winner: firstWon ? first : second, loser: firstWon ? second : first };
}

export function simulateSurvivalTie(year: number, first: string, draw: {
  second: string; leg1: Score; leg2: Score; extraGoals: Score; rng: () => number;
}, division: Division = 'Bundesliga') {
  const { leg1, extraGoals, second, rng } = draw;
  const leg2: [number, number] = [...draw.leg2];
  const extra = !survivalAggregate(year, leg1, leg2, division).winner;
  if (extra) {
    leg2[0] += extraGoals[0];
    leg2[1] += extraGoals[1];
  }
  const pens = !survivalAggregate(year, leg1, leg2, division).winner ? simulateShootout(rng).score : undefined;
  return settleSurvivalTie([year, first, second, leg1, leg2, extra, pens], division);
}
