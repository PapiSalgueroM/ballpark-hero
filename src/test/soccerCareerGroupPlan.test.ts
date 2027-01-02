import { describe, expect, it } from 'vitest';
import { groupPlanSeal, planGroupScore, validGroupPlans, type GroupPlan } from '@/lib/soccerCareerGroupPlan';
import { playGermanPhase } from '@/lib/soccerCareerGermanPhase';
import { firstStageShape, playFirstStage, type GroupSnapshot } from '@/lib/soccerCareerContinental';
import { keyedRng } from '@/lib/keyedRng';

describe('Champions League match plans', () => {
  it('accepts nonconsecutive plans and rejects stale or malformed choices', () => {
    const plans: GroupPlan[] = [{ game: 1, call: 'contain' }, { game: 5, call: 'attack' }];
    const seal = groupPlanSeal('Bremen', plans);
    expect(validGroupPlans('Bremen', plans, seal)).toBe(true);
    expect(validGroupPlans('Hamburg', plans, seal)).toBe(false);
    expect(validGroupPlans('Bremen', [{ ...plans[0], call: 'balance' }, plans[1]], seal)).toBe(false);
    for (const bad of [[], plans.slice().reverse(), [plans[0], plans[0]], [null], [{ game: 3, call: 'other' }],
      ...[0, -1, 7, 3.2, '4'].map(game => [{ game, call: 'attack' }])]) {
      const input = bad as GroupPlan[];
      expect(validGroupPlans('Bremen', input, groupPlanSeal('Bremen', input))).toBe(false);
    }
  });

  it('accepts games seven and eight only for an eight-game draw', () => {
    const valid = (plans: GroupPlan[], limit: 6 | 8) =>
      validGroupPlans('phase', plans, groupPlanSeal('phase', plans), limit);
    const plans: GroupPlan[] = Array.from({ length: 8 }, (_, i) => ({ game: i + 1, call: 'balance' }));
    expect(valid(plans, 8)).toBe(true);
    expect(valid(plans.slice(-2), 8)).toBe(true);
    expect(valid(plans.slice(-2), 6)).toBe(false);
    expect(valid(plans.slice(-2).reverse(), 8)).toBe(false);
    expect(valid([{ game: 9, call: 'attack' }], 8)).toBe(false);
    expect(validGroupPlans('phase', plans.slice(1), groupPlanSeal('phase', plans), 8)).toBe(false);
  });

  it.each([[2024, 'Stuttgart'], [2025, 'Dortmund'], [2025, 'Werder Bremen']] as const)(
    'keeps the first seven dates and every neutral fixture intact in %i for %s', (year, club) => {
      const routes = new Set<string>();
      let affected = 0;
      for (let n = 0; n < 16; n++) {
        const run = (call?: GroupPlan['call']) => {
          const rng = keyedRng('phase-' + n);
          const snapshot: GroupSnapshot = { through: 7, results: [] };
          const { stage } = playGermanPhase(year, club, club, n, (n - 8) / 4, rng, goals => goals, snapshot,
            call && planGroupScore('plan-' + n, [{ game: 8, call }]));
          return { stage, snapshot, next: rng() };
        };
        const old = run();
        expect(run('balance')).toEqual(old);
        for (const call of ['attack', 'contain'] as const) {
          const { stage, snapshot, next } = run(call);
          expect(next).toBe(old.next);
          expect(snapshot).toEqual(old.snapshot);
          expect(snapshot.results).toHaveLength(119);
          const baseline = old.stage.stages[0];
          const final = stage.stages[0];
          expect(final.games.slice(0, 7)).toEqual(baseline.games.slice(0, 7));
          expect(final.leagueScores).toHaveLength(288);
          const edited = final.leagueScores!.filter((score, i) => score !== baseline.leagueScores![i]).length;
          const match = final.games[7], previous = baseline.games[7];
          const changes = Number(match.goalsFor !== previous.goalsFor) + Number(match.goalsAgainst !== previous.goalsAgainst);
          expect(edited).toBe(changes);
          if (changes) affected++;
          expect(final.myRow.club).toBe(club);
          expect(final.myRow.gf).toBe(final.games.reduce((sum, g) => sum + g.playerGoals, 0));
          expect(final.cutoffs).toEqual({ direct: final.table![7].pts, playoff: final.table![23].pts });
          expect(stage.through).toBe(final.position <= 8);
          expect(stage.playoff).toBe(final.position > 8 && final.position <= 24);
          routes.add(stage.through ? 'direct' : stage.playoff ? 'playoff' : 'out');
        }
      }
      expect(affected).toBeGreaterThan(0);
      expect(routes.size).toBe(3);
    });

  it('changes only the chosen game and preserves home and away orientation', () => {
    const effects = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const change = (call: GroupPlan['call']) => planGroupScore('sample-' + i, [{ game: 2, call }]);
      const attack = change('attack');
      const contain = change('contain');
      const high = attack(2, true, [2, 1]);
      const low = contain(2, true, [2, 1]);
      expect(attack(2, false, [1, 2])).toEqual([...high].reverse());
      expect(contain(2, false, [1, 2])).toEqual([...low].reverse());
      expect(contain(2, true, [0, 0])).toEqual([0, 0]);
      expect(change('balance')(2, true, [2, 1])).toEqual([2, 1]);
      expect(attack(1, true, [2, 1])).toEqual([2, 1]);
      effects.add(high.join('-'));
    }
    expect(effects).toEqual(new Set(['2-1', '2-2', '3-1', '3-2']));
  });

  it('keeps the other results, personal scoring limits and next simulation draw intact', () => {
    const shape = firstStageShape(2006, true);
    for (let i = 0; i < 64; i++) {
      const run = (plans?: GroupPlan[]) => {
        const rng = keyedRng('draw-' + i);
        const result = playFirstStage(shape, 'Hamburg', 0.4, ['Lyon', 'Inter Milan', 'Celtic'], rng,
          goals => Math.ceil(goals / 2), undefined, true, plans && planGroupScore('test-' + i, plans));
        return { stage: result.stages[0], next: rng() };
      };
      const original = run();
      expect(run([{ game: 4, call: 'balance' }])).toEqual(original);
      for (const call of ['attack', 'contain'] as const) {
        const changed = run([{ game: 4, call }]);
        expect(changed.next).toBe(original.next);
        const earlier = original.stage.games;
        expect(changed.stage.games.slice(0, 3)).toEqual(earlier.slice(0, 3));
        expect(changed.stage.games.slice(4)).toEqual(earlier.slice(4));
        const match = changed.stage.games[3];
        expect(match.playerGoals).toBeLessThanOrEqual(match.goalsFor);
        expect(changed.stage.myRow.gf).toBe(changed.stage.games.reduce((n, g) => n + g.goalsFor, 0));
      }
    }
  });
});
