import { describe, expect, it } from 'vitest';
import {
  benchFor, changeLive, changeRoom, dismissalTrigger, effectiveXIWithSlots, fitnessBenchPlayers, fitnessBenchTrigger,
  loadCareer, markLiveMinute, playNextEntry, resolveDismissalPlan, resolveFitnessBench, resumeMatch, startCareer, startSecondHalf,
  type CareerState,
} from '@/lib/clubManager';
import type { FitnessBenchPlan } from '@/lib/clubManagerFitnessBench';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';

function seeded<T>(initial: number, run: () => T): T {
  const previous = Math.random;
  let seed = initial;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try { return run(); } finally { Math.random = previous; }
}

function withoutDraw<T>(run: () => T): T {
  const previous = Math.random;
  Math.random = () => { throw new Error('This decision must leave the match draws alone'); };
  try { return run(); } finally { Math.random = previous; }
}

const plan: FitnessBenchPlan = { outId: 'p-michael-kayode', inId: 'p-kristoffer-ajer', threshold: 70, decision: 'ask' };
const openingSeed = 65096;
const reload = (career: CareerState) => loadCareer(JSON.stringify(career))!;

function fixture() {
  const initial = seeded(12207, () => startCareer('Brentford'));
  const first = seeded(2071, () => playNextEntry(initial));
  const later = seeded(2072, () => startSecondHalf(first.state))!;
  const played = seeded(2073, () => resumeMatch(later));
  expect(played.report?.competition).toBe('league');
  const career = played.state;
  const starter = career.squad.find(player => player.id === plan.outId)!;
  const reserve = career.squad.find(player => player.id === plan.inId)!;
  expect(career.week).toBe(1);
  expect(starter).toMatchObject({ name: 'Michael Kayode', fitness: 83 });
  expect(reserve).toMatchObject({ name: 'Kristoffer Ajer', fitness: 100 });
  expect(effectiveXIWithSlots(career).find(({ p }) => p.id === starter.id)?.slot.label).toBe('RB');
  return { career, starter, reserve };
}

function watched(career: CareerState, fitnessBenchPlan = plan) {
  const first = seeded(openingSeed, () => playNextEntry(career, { fitnessBenchPlan }));
  expect(first.live?.opponent).toBe('Leeds United');
  return seeded(openingSeed + 1, () => startSecondHalf(first.state))!;
}

const namedMove = (sub: { off: string; on: string; minute: number }) =>
  sub.off === 'Michael Kayode' && sub.on === 'Kristoffer Ajer' && sub.minute === 59;

describe('Club Manager fitness bench instructions', () => {
  it('offers an actual starting outfielder and a fitting reserve without touching the save', () => {
    const { career, starter, reserve } = fixture();
    const before = JSON.stringify(career);
    const options = withoutDraw(() => fitnessBenchPlayers(career, starter.id));
    expect(options.starters.map(p => p.id)).toContain(starter.id);
    expect(options.starters.every(p => p.position !== 'GK')).toBe(true);
    expect(options.bench.map(p => p.id)).toContain(reserve.id);
    expect(options.bench.every(p => !career.xiIds.includes(p.id) && p.position !== 'GK')).toBe(true);
    const unavailable = structuredClone(career);
    unavailable.squad.find(p => p.id === reserve.id)!.injuryWeeks = 2;
    expect(fitnessBenchPlayers(unavailable, starter.id).bench.map(p => p.id)).not.toContain(reserve.id);
    const invalid = withoutDraw(() => playNextEntry(career, { fitnessBenchPlan: { ...plan, inId: starter.id } }));
    expect(invalid.blocked).toBe('fitness-bench-unavailable');
    expect(invalid.state).toEqual(career);
    const conflicting = withoutDraw(() => playNextEntry(career, {
      skipHalftime: true, fitnessBenchPlan: plan,
      benchOrder: { outId: starter.id, inId: reserve.id, window: 'hour', when: 'any' },
    }));
    expect(conflicting.blocked).toBe('fitness-bench-unavailable');
    expect(conflicting.state).toEqual(career);
    expect(JSON.stringify(career)).toBe(before);
  });

  it('does not trigger at kickoff or halftime and holds the watched save at the exact crossing', () => {
    const { career } = fixture();
    const first = seeded(openingSeed, () => playNextEntry(career, { fitnessBenchPlan: plan }));
    expect(first.live?.subsUsed).toBe(0);
    expect(first.live?.fitnessBenchReceipt).toBeUndefined();
    expect(fitnessBenchTrigger(first.state, 85)).toBeNull();
    expect(withoutDraw(() => resolveFitnessBench(first.state, 45, 'apply'))).toBeNull();
    const second = seeded(openingSeed + 1, () => startSecondHalf(first.state))!;
    expect(second.live?.h2Drawn).toBe(true);
    expect(second.live?.subsUsed).toBe(0);
    expect(fitnessBenchTrigger(second, 58)).toBeNull();
    expect(fitnessBenchTrigger(second, 59)).toMatchObject({ minute: 59, estimate: 70, threshold: 70,
      outName: 'Michael Kayode', inName: 'Kristoffer Ajer' });
    expect(withoutDraw(() => resolveFitnessBench(second, 58, 'apply'))).toBeNull();
    const held = reload(markLiveMinute(second, 85));
    expect(held.live?.minute).toBe(59);
    expect(held.live?.fitnessBenchReceipt).toBeUndefined();
    expect(fitnessBenchTrigger(held, 59)?.minute).toBe(59);
    const barrier = withoutDraw(() => resumeMatch(held));
    expect(barrier.state.week).toBe(career.week);
    expect(barrier.report).toBeUndefined();
    expect(barrier.state.live?.minute).toBe(59);
    const earlyLimit = watched(career, { ...plan, threshold: 75 });
    expect(fitnessBenchTrigger(earlyLimit, 45)).toBeNull();
    expect(fitnessBenchTrigger(earlyLimit, 46)).toMatchObject({ minute: 46, threshold: 75 });
  });

  it('uses the one real change or stands down at the same fixture without redrawing earlier play', () => {
    const { career } = fixture();
    const atCrossing = markLiveMinute(watched(career), 59);
    const original = JSON.stringify(atCrossing);
    const apply = seeded(openingSeed + 2, () => resolveFitnessBench(atCrossing, 59, 'apply'))!;
    const keep = withoutDraw(() => resolveFitnessBench(atCrossing, 59, 'keep'))!;
    expect(JSON.stringify(atCrossing)).toBe(original);
    expect(apply.live?.subs).toContainEqual(expect.objectContaining({ offId: plan.outId, onId: plan.inId, minute: 59 }));
    expect(apply.live?.subsUsed).toBe(1);
    expect(apply.live?.fitnessBenchReceipt).toMatchObject({ status: 'used', minute: 59, threshold: 70 });
    expect(apply.live?.fitnessBenchReceipt?.chargeSaving).toBeUndefined();
    expect(keep.live?.fitnessBenchReceipt).toMatchObject({ status: 'stood-down', minute: 59 });
    expect(keep.live?.subsUsed).toBe(0);
    expect(keep.live?.h2Play).toEqual(atCrossing.live!.h2Play);
    expect(apply.live?.h2Play?.filter(event => event.minute < 59)).toEqual(atCrossing.live!.h2Play?.filter(event => event.minute < 59));
    expect(withoutDraw(() => resolveFitnessBench(apply, 59, 'apply')) ?? apply).toEqual(apply);
    const rested = seeded(openingSeed + 3, () => resumeMatch(reload(apply)));
    const remained = seeded(openingSeed + 3, () => resumeMatch(reload(keep)));
    expect(rested.report?.detail?.fitnessBenchReceipt).toMatchObject(apply.live!.fitnessBenchReceipt!);
    expect(rested.report?.detail?.fitnessBenchReceipt?.chargeSaving).toBeGreaterThan(0);
    expect(remained.report?.detail?.fitnessBenchReceipt).toEqual(keep.live?.fitnessBenchReceipt);
    const fitnessOf = (state: CareerState) => state.squad.find(player => player.id === plan.outId)!.fitness;
    expect(fitnessOf(rested.state)).toBeGreaterThan(fitnessOf(remained.state));
    expect(rested.report?.detail?.subs.filter(namedMove)).toHaveLength(1);
    expect(remained.report?.detail?.subs.filter(namedMove)).toHaveLength(0);
    expect([rested.report?.homeGoals, rested.report?.awayGoals]).toEqual([2, 1]);
    expect([remained.report?.homeGoals, remained.report?.awayGoals]).toEqual([1, 1]);
    expect([rested.state.week, remained.state.week]).toEqual([career.week + 1, career.week + 1]);
  });

  it('lets Quick Sim file one action for a reached limit and report a lower, unmet limit', () => {
    const { career } = fixture();
    const ordinary = seeded(openingSeed, () => playNextEntry(career, { skipHalftime: true }));
    const high = seeded(openingSeed, () => playNextEntry(career, { fitnessBenchPlan: plan, skipHalftime: true }));
    const low = seeded(openingSeed, () => playNextEntry(career, { fitnessBenchPlan: { ...plan, threshold: 55 }, skipHalftime: true }));
    expect(high.report?.detail?.fitnessBenchReceipt).toMatchObject({ status: 'used', minute: 59, threshold: 70 });
    expect(high.report?.detail?.subs.filter(namedMove)).toHaveLength(1);
    expect(low.report?.detail?.fitnessBenchReceipt).toMatchObject({ status: 'not-triggered', threshold: 55 });
    expect(low.report?.detail?.subs.filter(namedMove)).toHaveLength(0);
    expect(low.report?.events.filter(event => ordinary.report!.events.includes(event))).toEqual(ordinary.report!.events);
    const { fitnessBenchReceipt: _receipt, ...football } = low.report!.detail!;
    expect({ ...low.report, detail: football, events: ordinary.report!.events }).toEqual(ordinary.report);
    expect([high.state.week, low.state.week]).toEqual([career.week + 1, career.week + 1]);
  });

  it('records an unavailable change when the named reserve has already played', () => {
    const { career } = fixture();
    const second = watched(career);
    const before = seeded(828, () => changeLive(second, 48, { kind: 'sub', outId: 'p-el-hadji-malick-diouf', inId: plan.inId }))!;
    expect(before.live?.subsUsed).toBe(1);
    const at = markLiveMinute(before, 59);
    const rejected = withoutDraw(() => resolveFitnessBench(at, 59, 'apply'))!;
    expect(rejected.live?.fitnessBenchReceipt?.status).toBe('unavailable');
    expect(rejected.live?.fitnessBenchReceipt?.chargeSaving).toBeUndefined();
    expect(rejected.live?.subs).toEqual(before.live?.subs);
    expect(rejected.live?.h2Play).toEqual(before.live?.h2Play);
  });

  it('does not invent a fourth change stoppage for the fitness instruction', () => {
    const { career } = fixture();
    let game = watched(career);
    for (const at of [47, 49, 51]) {
      let next = null;
      for (const outId of game.live!.onPitch) {
        if (outId === plan.outId || game.squad.find(p => p.id === outId)?.position === 'GK') continue;
        for (const reserve of benchFor(game, outId)) {
          if (reserve.id === plan.inId || reserve.position === 'GK') continue;
          next = seeded(1010 + at, () => changeLive(game, at, { kind: 'sub', outId, inId: reserve.id }));
          if (next) break;
        }
        if (next) break;
      }
      expect(next).not.toBeNull();
      game = next!;
    }
    const at = markLiveMinute(game, 59);
    expect(changeRoom(at, at.live!, 59).stopsLeft).toBe(0);
    const refused = withoutDraw(() => resolveFitnessBench(at, 59, 'apply'))!;
    expect(refused.live?.fitnessBenchReceipt?.status).toBe('unavailable');
    expect(refused.live?.subsUsed).toBe(3);
    expect(refused.live?.subs).toEqual(game.live?.subs);
  });

  it('does not award fatigue savings for a restored receipt with no actual substitution', () => {
    const { career } = fixture();
    const at = markLiveMinute(watched(career), 59);
    const fake = structuredClone(at);
    fake.live!.fitnessBenchReceipt = { ...fitnessBenchTrigger(at, 59)!, status: 'used', chargeSaving: 8 };
    const genuine = withoutDraw(() => resolveFitnessBench(at, 59, 'keep'))!;
    const settled = seeded(openingSeed + 3, () => resumeMatch(reload(fake)));
    const ordinary = seeded(openingSeed + 3, () => resumeMatch(reload(genuine)));
    expect(settled.report?.detail?.fitnessBenchReceipt?.status).toBe('unavailable');
    expect(settled.report?.detail?.fitnessBenchReceipt?.chargeSaving).toBeUndefined();
    expect(settled.report?.detail?.subs.filter(namedMove)).toHaveLength(0);
    const fitnessOf = (state: CareerState) => state.squad.find(player => player.id === plan.outId)!.fitness;
    expect(fitnessOf(settled.state)).toBe(fitnessOf(ordinary.state));
  });

  it('honors real dismissal and fitness decisions in clock order, with the dismissal first on a tie', () => {
    const { career } = fixture();
    const red: DismissalPlan = { mode: 'outlet', outletId: 'p-igor-thiago', decision: 'ask' };
    const cases = [
      { seed: 796135283, card: 52, player: 'El Hadji Malick Diouf' },
      { seed: 3868860264, card: 59, player: 'Sepp van den Berg' },
      { seed: 3872769170, card: 61, player: 'Dango Ouattara' },
    ];
    for (const { seed, card, player } of cases) {
      const first = seeded(seed, () => playNextEntry(career, { fitnessBenchPlan: plan, dismissalPlan: red })).state;
      const second = seeded(seed + 1, () => startSecondHalf(first))!;
      expect(dismissalTrigger(second, 85)).toMatchObject({ minute: card, name: player });
      expect(fitnessBenchTrigger(second, 85)?.minute).toBe(59);
      const held = reload(markLiveMinute(second, 85));
      expect(held.live?.minute).toBe(Math.min(card, 59));
      let resolved: CareerState;
      if (card <= 59) {
        expect(withoutDraw(() => resolveFitnessBench(held, 59, 'keep'))).toBeNull();
        const continued = withoutDraw(() => resolveDismissalPlan(held, card, 0, 'keep'))!;
        const atFitness = reload(markLiveMinute(continued, 85));
        expect(atFitness.live?.minute).toBe(59);
        resolved = withoutDraw(() => resolveFitnessBench(atFitness, 59, 'keep'))!;
      } else {
        expect(withoutDraw(() => resolveDismissalPlan(held, card, 0, 'keep') !== null), 'A later red cannot skip a pending fitness call').toBe(false);
        const continued = withoutDraw(() => resolveFitnessBench(held, 59, 'keep'))!;
        const atCard = reload(markLiveMinute(continued, 85));
        expect(atCard.live?.minute).toBe(card);
        resolved = withoutDraw(() => resolveDismissalPlan(atCard, card, 0, 'keep'))!;
      }
      expect(resolved.live?.fitnessBenchReceipt).toMatchObject({ status: 'stood-down', minute: 59 });
      expect(resolved.live?.dismissalReceipt).toMatchObject({ status: 'stood-down', minute: card, sentOff: { name: player } });
      expect(resolved.live?.h2Play).toEqual(second.live?.h2Play);
      expect(resolved.live?.subsUsed).toBe(0);
    }
  });
});
