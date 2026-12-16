import { poissonDraw } from './law';

export const NHL_MAX_LOSING_GOALS = 6;
export const NHL_MAX_REGULATION_MARGIN = 3;

export function nhlGoals(scoring: number, rng: () => number, overtime = false) {
  const below = Math.min(NHL_MAX_LOSING_GOALS, poissonDraw(scoring - 0.65, rng));
  const margin = overtime || rng() < 0.66 ? 1 : rng() < 0.82 ? 2 : NHL_MAX_REGULATION_MARGIN;
  return { below, margin };
}
