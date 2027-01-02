import { LAW, poissonDraw, premierLeagueGoalRates } from './leagueScoreLaw';

// Only set for new careers with captured club estimates. Missing means the original clock.
export const PREMIER_CLOCK_V2 = 'premier-clock-v2';

// Nominal share by half, distributed over three intervals within each half.
const FIRST_HALF_SHARE = [0.4753, 0.4189];
const INTERVAL_SHARE = [0.135, 0.14, 0.16, 0.18, 0.185, 0.20];
const VENUE_ADJUSTMENT = 0.035;

export function regulationRates(baseline: readonly [number, number], difference: number, interval: number,
  clock?: typeof PREMIER_CLOCK_V2): readonly [number, number] {
  if (interval < 3 || difference === 0) return baseline;
  // A full late push straight after half-time produced too many quick equalisers.
  // From minute 76 both versions use the same end-of-match pressure.
  const building = clock === PREMIER_CLOCK_V2 && interval < 5;
  const close = Math.abs(difference) === 1;
  const leader = building ? 0.92 : 0.77;
  const chasing = building ? (close ? 1.04 : 1.08) : (close ? 1.32 : 1.192);
  return difference > 0
    ? [baseline[0] * leader, baseline[1] * chasing]
    : [baseline[0] * chasing, baseline[1] * leader];
}

export function premierClockBaseline(edge: number) {
  return premierLeagueGoalRates(edge, LAW.home - VENUE_ADJUSTMENT, LAW.away + VENUE_ADJUSTMENT);
}

export const PREMIER_INTERVALS = INTERVAL_SHARE.length;

// Share the same time weights and score-dependent pressure with the kickoff forecast.
export function premierIntervalMeans(baseline: readonly [number, number], difference: number, interval: number,
  clock?: typeof PREMIER_CLOCK_V2): [number, number] {
  const rates = regulationRates(baseline, difference, interval, clock);
  const mean = (slot: 0 | 1) => {
    const halfWeight = interval < 3 ? FIRST_HALF_SHARE[slot] / 0.435 : (1 - FIRST_HALF_SHARE[slot]) / 0.565;
    return rates[slot] * INTERVAL_SHARE[interval] * halfWeight;
  };
  return [mean(0), mean(1)];
}

export function playedPremierMatchClock(homeStrength: number, awayStrength: number, scoreRng: () => number, timeRng: () => number,
  estimate?: readonly [number, number], clock?: typeof PREMIER_CLOCK_V2) {
  const baseline = estimate ?? premierClockBaseline(homeStrength - awayStrength);
  const score: [number, number] = [0, 0];
  const halfTime: [number, number] = [0, 0];
  const goals: { minute: number; side: 'home' | 'away' }[] = [];
  for (let interval = 0; interval < PREMIER_INTERVALS; interval++) {
    const firstHalf = interval < 3;
    const means = premierIntervalMeans(baseline, score[0] - score[1], interval, clock);
    for (const [slot, side] of (['home', 'away'] as const).entries()) {
      const count = Math.min(LAW.cap - score[slot], poissonDraw(means[slot], scoreRng));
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
