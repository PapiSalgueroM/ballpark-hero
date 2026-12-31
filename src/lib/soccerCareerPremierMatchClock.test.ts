import { expect, it } from 'vitest';
import { keyedRng } from './keyedRng';
import { PREMIER_CLOCK_V2, playedPremierMatchClock, regulationRates } from './soccerCareerPremierMatchClock';

it('changes late scoring rates when either club has a narrow lead', () => {
  const baseline = [1.56, 1.28] as const;
  expect(regulationRates(baseline, 0, 4)).toEqual(baseline);
  expect(regulationRates(baseline, 1, 2)).toEqual(baseline);
  for (const side of [1, -1]) {
    const winning = side === 1 ? 0 : 1;
    const chasing = 1 - winning;
    const close = regulationRates(baseline, side, 3);
    const clear = regulationRates(baseline, side * 2, 3);
    expect(close[winning]).toBeLessThan(baseline[winning]);
    expect(close[chasing]).toBeGreaterThan(baseline[chasing]);
    expect(clear[chasing]).toBeLessThan(close[chasing]);
  }
});

it('creates one legal goal time for every goal and preserves the same half-time score on replay', () => {
  const run = (seed: string) => playedPremierMatchClock(67, 59, keyedRng(seed), keyedRng(seed + '|minutes'));
  let homeScore = 0;
  let awayScore = 0;
  let firstHalfGoals = 0;
  let secondHalfGoals = 0;
  for (let index = 0; index < 300; index++) {
    const seed = 'test-regulation-' + index;
    const fixture = run(seed);
    expect(run(seed)).toEqual(fixture);
    const clock = fixture.goals.map(goal => goal.minute);
    expect(clock.every(minute => Number.isInteger(minute) && minute >= 1 && minute <= 90)).toBe(true);
    expect(clock).toEqual([...clock].sort((a, b) => a - b));
    for (const [side, slot] of [['home', 0], ['away', 1]] as const) {
      const team = fixture.goals.filter(goal => goal.side === side);
      expect(team.length).toBe(fixture.score[slot]);
      expect(team.filter(goal => goal.minute <= 45)).toHaveLength(fixture.halfTime[slot]);
    }
    homeScore += fixture.score[0];
    awayScore += fixture.score[1];
    firstHalfGoals += fixture.halfTime[0] + fixture.halfTime[1];
    secondHalfGoals += clock.filter(minute => minute > 45).length;
  }
  expect(homeScore).toBeGreaterThan(awayScore);
  expect(secondHalfGoals).toBeGreaterThan(firstHalfGoals);
});

it('builds pressure during minutes 46 to 75 on either side and retains the full late push', () => {
  const base = [1.65, 1.2] as const;
  for (const difference of [-3, -2, -1, 0, 1, 2, 3]) {
    for (const interval of [0, 1, 2, 3, 4, 5]) {
      const old = regulationRates(base, difference, interval);
      const next = regulationRates(base, difference, interval, PREMIER_CLOCK_V2);
      if (!difference || interval < 3 || interval === 5) {
        expect(next).toEqual(old);
        continue;
      }
      const leader = difference > 0 ? 0 : 1;
      const trailing = 1 - leader;
      expect(next[leader]).toBeGreaterThan(old[leader]);
      expect(next[leader]).toBeLessThan(base[leader]);
      expect(next[trailing]).toBeLessThan(old[trailing]);
      expect(next[trailing]).toBeGreaterThan(base[trailing]);
    }
  }
});
