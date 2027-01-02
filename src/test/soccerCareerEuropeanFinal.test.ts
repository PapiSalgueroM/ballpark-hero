import { expect, it } from 'vitest';
import {
  changeNeutralFinal, simulateNeutralFinal, simulateDomesticFinal, type NeutralFinal,
} from '@/lib/soccerCareerDomesticFinal';

// Stuttgart after progressing against Monaco in the 2024-25 knockout draw.
const kickoff: NeutralFinal = {
  v: 1, fixture: 'europe-final-x8bd8e', year: 2024, club: 'Stuttgart', cup: 'Champions League',
  opponent: 'Manchester City', position: 'ST', gap: -0.8541666666666665,
  goalShare: 0.22075836992964065, assistShare: 0.10034471360438212, calls: [],
};

it('keeps competition rules, identity and extra time separate', () => {
  expect(simulateDomesticFinal(kickoff)).toBeNull();
  for (const year of [2005, 2018, 2020, 2023, 2025]) {
    expect(simulateNeutralFinal({ ...kickoff, year }, 'ucl')).toBeTruthy();
  }
  for (const invalid of [
    { year: 2004 }, { year: 2019 }, { year: 2026 }, { cup: 'DFB-Pokal' }, { opponent: kickoff.club },
    { gap: NaN }, { calls: ['pass'] }, { aim: 'left' }, { extra: true }, { goalShare: 1 },
  ]) expect(simulateNeutralFinal({ ...kickoff, ...invalid } as NeutralFinal, 'ucl')).toBeNull();
  expect(changeNeutralFinal(kickoff, { kind: 'cup-extra', fixture: kickoff.fixture }, 'ucl')).toBeNull();
});

it('reveals only completed events, restores all three decisions and settles one neutral final', () => {
  let game = kickoff;
  const fixture = game.fixture;
  for (const [first, last] of [[1, 45], [46, 90], [91, 120]]) {
    const before = simulateNeutralFinal(game, 'ucl')!;
    expect(before.result).toBeNull();
    const { stop, goals } = before.view.match;
    expect(stop!.minute).toBeGreaterThanOrEqual(first);
    expect(stop!.minute).toBeLessThanOrEqual(last);
    expect(goals.every(g => g.minute < stop!.minute)).toBe(true);
    expect(before.view.shots.every(([minute]) => minute < stop!.minute)).toBe(true);
    const act = { kind: 'cup-call', id: stop!.id, choice: 'commit' } as const;
    expect(changeNeutralFinal(game, { ...act, id: 'different' }, 'ucl')).toBeNull();
    const next = changeNeutralFinal(game, act, 'ucl')!;
    expect(changeNeutralFinal(next, act, 'ucl')).toBeNull();
    game = JSON.parse(JSON.stringify(next));
    const after = simulateNeutralFinal(game, 'ucl')!;
    expect(after.view.shots.filter(([minute]) => minute < stop!.minute)).toEqual(before.view.shots);
    expect(after.view.match.goals.filter(g => g.minute < stop!.minute)).toEqual(goals);
    if (last === 90) {
      expect(after.view.extraNeeded).toBe(true);
      expect(changeNeutralFinal(game, { kind: 'cup-extra', fixture: 'different' }, 'ucl')).toBeNull();
      game = changeNeutralFinal(game, { kind: 'cup-extra', fixture }, 'ucl')!;
    }
  }
  const aim = { kind: 'cup-kick', fixture, aim: 'centre' } as const;
  expect(simulateNeutralFinal(game, 'ucl')!.view.duel?.result).toBeUndefined();
  expect(changeNeutralFinal(game, { ...aim, fixture: 'wrong' }, 'ucl')).toBeNull();
  const finished = changeNeutralFinal(game, aim, 'ucl')!;
  expect(changeNeutralFinal(finished, aim, 'ucl')).toBeNull();
  const settled = simulateNeutralFinal(finished, 'ucl')!;
  expect(settled.result).toMatchObject({
    final: { for: 2, against: 2, decidedBy: 'penalties', pensFor: 4, pensAgainst: 3 },
    won: true, mark: { minutes: 120, scored: 0, assists: 0 },
  });
  expect(simulateNeutralFinal(JSON.parse(JSON.stringify(finished)), 'ucl')).toEqual(settled);
  expect(kickoff.calls).toEqual([]);
});
