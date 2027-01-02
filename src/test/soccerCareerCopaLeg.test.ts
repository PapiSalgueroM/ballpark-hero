import { describe, expect, it } from 'vitest';
import { applyCopaSheets, changeCopaLeg, copaMark, playCopaLeg, validCopaSheet, type CopaCalls } from '@/lib/soccerCareerCopaLeg';
import { copaResult, type CopaGame } from '@/lib/soccerCareerCopaField';
import { cupShotTotals, shootoutScore } from '@/lib/soccerCareerCupMoments';

const a = 'Barcelona', b = 'Real Madrid';
const league = (year: number, club: string, position = 'ST') => ({ year, club, player: {
  position, goalShare: position === 'GK' ? 0 : .25, assistShare: .2, appearances: [],
} });
const initial: CopaCalls = { fixture: 'return', calls: ['fast', 'fast'] };
const extra: CopaCalls = { ...initial, extra: true, calls: ['fast', 'fast', 'fast'] };
const level: CopaGame = { a, b, first: [1, 0], second: [0, 1], extra: [0, 0], kicks: '101010' };

describe('Copa semifinal matchdays', () => {
  it.each([a, b])('ends the opening leg at 90 even when level for %s', club => {
    const l = league(2025, club);
    const draw: CopaGame = { ...level, first: [2, 2] };
    const opening = playCopaLeg(l, draw, 'return', false, 0, initial)!;
    expect(opening.view.playoff.firstLeg).toBeUndefined();
    expect(opening.view.extraNeeded).toBe(false);
    expect(opening.view.duel).toBeUndefined();
    expect(opening.sheet?.regulation).toEqual([2, 2]);
    expect(copaMark(opening.sheet!)?.minutes).toBe(90);
    expect(playCopaLeg(l, draw, 'return', false, 0, extra)).toBeNull();
    expect(playCopaLeg(l, draw, 'wrong', false, 0, initial)).toBeNull();
  });

  it.each([2019, 2020, 2021, 2025])('applies the rule in both orientations during %i', year => {
    for (const club of [a, b]) {
      const l = league(year, club);
      const draw: CopaGame = { a, b, first: [2, 1], second: [0, 1] };
      const regular = playCopaLeg(l, draw, 'return', true, 0, initial)!;
      expect(regular.view.playoff.firstLeg).toEqual(club === a ? [2, 1] : [1, 2]);
      expect(regular.view.extraNeeded).toBe(year >= 2021);
      expect(regular.view.match.home).toBe(club === b);
      if (year < 2021) {
        expect(regular.view.playoff.verdict).toContain(club === a ? 'out on away goals' : 'final on away goals');
        expect(playCopaLeg(l, draw, 'return', true, 0, extra)).toBeNull();
      } else expect(regular.sheet).toBeNull();
      const at120 = playCopaLeg(l, { ...level, extra: [1, 1] }, 'return', true, 0, extra)!;
      if (year < 2021) {
        expect(at120.view.playoff.verdict).toContain(club === a ? 'final on away goals' : 'out on away goals');
        expect(at120.sheet?.extra).toEqual([1, 1]);
      } else {
        expect(at120.view.duel).toBeDefined();
        expect(at120.sheet).toBeNull();
      }
    }
  });

  it.each(['ST', 'CB', 'GK'])('keeps the first host kicking first and credits the right %s decision', position => {
    for (const club of [a, b]) {
      const l = league(2024, club, position);
      const tie = structuredClone(level);
      const first = playCopaLeg(l, tie, 'first', false, 0, 'sim')!.sheet!;
      expect(first.player).toBeUndefined();
      const input: CopaCalls = { ...extra, aim: 'left' };
      const { sheet, view } = playCopaLeg(l, tie, 'return', true, 0, input)!;
      const result = view.duel!.result!;
      expect(result.first).toBe(club === a ? 0 : 1);
      expect(result.mine).toBe(Number((club === b) !== (position === 'GK')));
      expect(changeCopaLeg(input, view, { kind: 'cup-kick', fixture: input.fixture, aim: 'right' })).toBeNull();
      expect(copaMark(sheet!)?.minutes).toBe(120);
      expect(sheet!.shots.filter(s => s[2] === 'goal')).toHaveLength(1);
      const archived = cupShotTotals(JSON.parse(JSON.stringify(sheet!.shots)));
      const live = cupShotTotals(view.shots);
      for (const key of ['shots', 'goals', 'onTarget', 'saves'] as const) {
        expect(archived[key]).toEqual(view.match.home ? live[key] : [...live[key]].reverse());
      }
      for (const side of [0, 1]) {
        expect(archived.saves[side]).toBe(archived.onTarget[1 - side] - archived.goals[1 - side]);
      }
      applyCopaSheets(l.year, tie, [first, sheet!], 'test', 0);
      expect(copaResult(l.year, tie)?.pens).toEqual(shootoutScore(0, result.kicks)?.score);
      expect(copaResult(l.year, tie)?.winner === club).toBe(result.score[0] > result.score[1]);
      expect(validCopaSheet(sheet!, tie, club, true)).toBe(true);
      const corrupt = structuredClone(sheet!);
      corrupt.player!.goals[0].side = 'away';
      expect(validCopaSheet(corrupt, tie, club, true)).toBe(false);
    }
  });

  it('keeps unplayed minutes hidden and rejects events for the other leg', () => {
    const l = league(2019, b);
    const input = { fixture: 'first', calls: [] };
    const { view, sheet } = playCopaLeg(l, level, input.fixture, false, 0, input)!;
    const stop = view.match.stop!;
    expect(sheet).toBeNull();
    expect(view.match.goals.every(g => g.minute < stop.minute)).toBe(true);
    expect(view.shots.every(([minute]) => minute < stop.minute)).toBe(true);
    expect(changeCopaLeg(input, view, { kind: 'cup-call', id: 'another', choice: 'commit' })).toBeNull();
    expect(changeCopaLeg(input, view, { kind: 'cup-extra', fixture: 'first' })).toBeNull();
    const changed = changeCopaLeg(input, view, { kind: 'cup-call', id: stop.id, choice: 'support' })!;
    const second = playCopaLeg(l, level, input.fixture, false, 0, changed)!;
    expect(second.view.shots.filter(([minute]) => minute < stop.minute)).toEqual(view.shots);
    expect(second.view.match.plays).toHaveLength(1);
    expect(second.view.match.stop!.minute).toBeGreaterThan(45);
  });
});
