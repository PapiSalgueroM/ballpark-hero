import { LAW, poissonDraw, premierLeagueGoalRates } from './leagueScoreLaw';

// Nominal share by half, distributed over three intervals within each half.
const FIRST_HALF_SHARE = [0.4753, 0.4189];
const INTERVAL_SHARE = [0.135, 0.14, 0.16, 0.18, 0.185, 0.20];
const VENUE_ADJUSTMENT = 0.035;

export function regulationRates(baseline: readonly [number, number], difference: number, interval: number): readonly [number, number] {
  if (interval < 3 || difference === 0) return baseline;
  const leader = 0.77;
  const chasing = Math.abs(difference) === 1 ? 1.32 : 1.192;
  return difference > 0
    ? [baseline[0] * leader, baseline[1] * chasing]
    : [baseline[0] * chasing, baseline[1] * leader];
}

export function playedPremierMatchClock(homeStrength: number, awayStrength: number, scoreRng: () => number, timeRng: () => number,
  estimate?: readonly [number, number]) {
  const baseline = estimate ?? premierLeagueGoalRates(homeStrength - awayStrength, LAW.home - VENUE_ADJUSTMENT, LAW.away + VENUE_ADJUSTMENT);
  const score: [number, number] = [0, 0];
  const halfTime: [number, number] = [0, 0];
  const goals: { minute: number; side: 'home' | 'away' }[] = [];
  for (const [interval, weight] of INTERVAL_SHARE.entries()) {
    const firstHalf = interval < 3;
    const rates = regulationRates(baseline, score[0] - score[1], interval);
    for (const [slot, side] of (['home', 'away'] as const).entries()) {
      const halfWeight = firstHalf ? FIRST_HALF_SHARE[slot] / 0.435 : (1 - FIRST_HALF_SHARE[slot]) / 0.565;
      const count = Math.min(LAW.cap - score[slot], poissonDraw(rates[slot] * weight * halfWeight, scoreRng));
      score[slot] += count;
      if (firstHalf) halfTime[slot] += count;
      for (let index = 0; index < count; index++) {
        goals.push({ minute: interval * 15 + 1 + Math.floor(timeRng() * 15), side });
      }
    }
  }
  goals.sort((a, b) => a.minute - b.minute);
  return { score, halfTime, goals };
}
