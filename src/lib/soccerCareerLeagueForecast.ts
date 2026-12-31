import { LAW } from './leagueScoreLaw';
import { PREMIER_CLOCK_V2, PREMIER_INTERVALS, premierIntervalMeans } from './soccerCareerPremierMatchClock';

type ForecastClock = 'premier-clock-v1' | typeof PREMIER_CLOCK_V2;

// Mirror poissonDraw's cap. Every score above it is recorded at the cap.
// Use only the pre-match goal rates, with no access to a result or a random draw.
function probabilities(rate: number) {
  const goals = [Math.exp(-rate)];
  for (let i = 1; i < LAW.cap; i++) goals.push(goals[i - 1] * rate / i);
  goals.push(Math.max(0, 1 - goals.reduce((sum, p) => sum + p, 0)));
  return goals;
}

// A lead at the start of a period changes both rates. Carry forward the
// whole score distribution so even a comeback from several goals down counts.
// This never looks at the seed, player actions or the match result.
function clockScores(rates: readonly [number, number], clock: ForecastClock) {
  const size = LAW.cap + 1;
  let scores = new Float64Array(size * size);
  scores[0] = 1;
  for (let interval = 0; interval < PREMIER_INTERVALS; interval++) {
    const next = new Float64Array(scores.length);
    const byMargin = new Map<number, number[][]>();
    for (let h = 0; h < size; h++) {
      for (let a = 0; a < size; a++) {
        const mass = scores[h * size + a];
        if (!mass) continue;
        const margin = h - a;
        let goals = byMargin.get(margin);
        if (!goals) {
          goals = premierIntervalMeans(rates, margin, interval, clock === PREMIER_CLOCK_V2 ? clock : undefined).map(probabilities);
          byMargin.set(margin, goals);
        }
        for (let i = 0; i < size; i++) {
          const row = Math.min(h + i, LAW.cap) * size;
          const p = mass * goals[0][i];
          for (let j = 0; j < size; j++) next[row + Math.min(a + j, LAW.cap)] += p * goals[1][j];
        }
      }
    }
    scores = next;
  }
  return scores;
}

/** Win, draw and loss for the player’s team. The baseline precedes live choices. */
export function leagueForecast(rates: readonly [number, number], home: boolean, clock?: ForecastClock): [number, number, number] {
  const scores = clock && clockScores(rates, clock);
  const chances = [0, 0, 0];
  const away = probabilities(rates[1]);
  for (const [h, p] of probabilities(rates[0]).entries()) {
    for (const [a, q] of away.entries()) {
      const mass = scores ? scores[h * away.length + a] : p * q;
      chances[h === a ? 1 : (h > a) === home ? 0 : 2] += mass * 100;
    }
  }
  // Hand spare percentage points to the largest remainders so the labels add to 100.
  const rounded: [number, number, number] = [Math.floor(chances[0]), Math.floor(chances[1]), Math.floor(chances[2])];
  const spare = 100 - rounded[0] - rounded[1] - rounded[2];
  const order = chances.map((chance, i) => ({ i, remainder: chance - rounded[i] })).sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < spare; i++) rounded[order[i].i]++;
  return rounded;
}
