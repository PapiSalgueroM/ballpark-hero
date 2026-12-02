import { describe, expect, it } from 'vitest';
import {
  changeLive, coachQuickMatch, dismissalPlanPlayers, lateEqualizerTrigger, loadCareer, markLiveMinute, nextPreparedDecision,
  playNextEntry, resolveDismissalPlan, resolveLateEqualizer, resumeMatch, startCareer, startSecondHalf, type CareerState,
} from '@/lib/clubManager';
import { findLateEqualizer, type LateEqualizerPlan } from '@/lib/clubManagerLateEqualizer';

function seeded<T>(initial: number, run: () => T) {
  const previous = Math.random;
  let seed = initial;
  let draws = 0;
  Math.random = () => {
    draws++;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    const result = run();
    return { result, draws };
  } finally { Math.random = previous; }
}

const plan: LateEqualizerPlan = { version: 1, decision: 'ask', fallback: 'hold' };
const reload = (career: CareerState) => loadCareer(JSON.stringify(career))!;
const opener = 535215649;
const counterSeed = 2246892734;
const sealSeed = 70218;

function fixture() {
  const career = seeded(12207, () => startCareer('Brentford')).result;
  const first = seeded(opener, () => playNextEntry(career, { lateEqualizerPlan: plan })).result;
  const second = seeded(opener + 1, () => startSecondHalf(first.state)).result!;
  const stopped = markLiveMinute(second, 90);
  return { career, first, second, stopped };
}

const score = (career: CareerState) => {
  const { live } = career;
  return [live!.myGoals + live!.h2My!.length, live!.oppGoals + live!.h2Opp!.length];
};

describe('Club Manager late equalizer response', () => {
  it('finds the first distinct opposition equalizer in regulation from 60 through 85', () => {
    const goals = (minutes: number[]) => minutes.map(minute => ({ minute }));
    expect(findLateEqualizer(1, 0, [], goals([59, 80]))).toBeNull();
    expect(findLateEqualizer(1, 0, [], goals([60]))).toEqual({ minute: 60, goals: 1 });
    expect(findLateEqualizer(1, 0, goals([55, 70]), goals([63, 65, 85]))).toEqual({ minute: 65, goals: 2 });
    expect(findLateEqualizer(1, 0, goals([62]), goals([62, 85]))).toEqual({ minute: 85, goals: 2 });
    expect(findLateEqualizer(1, 0, [], goals([61, 61]))).toBeNull();
    expect(findLateEqualizer(1, 0, [], goals([86]))).toBeNull();
    expect(findLateEqualizer(0, 1, goals([65]), [])).toBeNull();
  });

  it('stops the watched match at the actual goal across Skip and reload without drawing more football', () => {
    const { career, first, second, stopped } = fixture();
    expect(first.live?.opponent).toBe('Tottenham');
    expect(lateEqualizerTrigger(first.state)).toBeNull();
    expect(lateEqualizerTrigger(second, 70)).toBeNull();
    expect(lateEqualizerTrigger(second, 71)).toEqual({ minute: 71, goals: 1 });
    expect(resolveLateEqualizer(second, 71, 'chase')).toBeNull();
    expect(stopped.live?.minute).toBe(71);
    const loaded = reload(stopped);
    expect(loaded.live?.minute).toBe(71);
    const paused = seeded(sealSeed, () => resumeMatch(loaded));
    expect(paused.draws).toBe(0);
    expect(paused.result).toMatchObject({ kind: 'halftime', state: { week: career.week }, live: { minute: 71 } });
    expect(paused.result.report).toBeUndefined();
    expect(changeLive(loaded, 74, { kind: 'shape', mentality: 'attacking' })).toBeNull();
    expect(resolveLateEqualizer(loaded, 72, 'chase')).toBeNull();
  });

  it('changes future play and settles the one saved choice in the ordinary result', () => {
    const { career, stopped } = fixture();
    const original = JSON.stringify(stopped);
    const hold = seeded(counterSeed, () => resolveLateEqualizer(stopped, 71, 'hold')).result!;
    const chase = seeded(counterSeed, () => resolveLateEqualizer(stopped, 71, 'chase')).result!;
    const kept = seeded(counterSeed, () => resolveLateEqualizer(stopped, 71, 'keep'));
    expect(JSON.stringify(stopped)).toBe(original);
    expect(hold.live?.mentality).toBe('defensive');
    expect(chase.live?.mentality).toBe('attacking');
    expect(hold.mentality).toBe(career.mentality);
    expect(chase.mentality).toBe(career.mentality);
    expect(hold.live?.h2Segs?.at(-1)?.lamMine).toBeLessThan(chase.live!.h2Segs!.at(-1)!.lamMine);
    expect(hold.live?.h2Segs?.at(-1)?.lamOpp).toBeLessThan(chase.live!.h2Segs!.at(-1)!.lamOpp);
    for (const branch of [hold, chase]) {
      expect(branch.live?.h2Play?.filter(event => event.minute <= 71))
        .toEqual(stopped.live?.h2Play?.filter(event => event.minute <= 71));
    }
    expect(score(hold)).toEqual([2, 1]);
    expect(score(chase)).toEqual([2, 2]);
    expect(kept.draws).toBe(0);
    expect(kept.result?.live?.h2Play).toEqual(stopped.live?.h2Play);
    expect(kept.result?.live?.lateEqualizerReceipt).toMatchObject({ status: 'kept', minute: 71 });

    const loaded = reload(chase);
    expect(loaded.live?.lateEqualizerReceipt).toEqual(chase.live?.lateEqualizerReceipt);
    expect(lateEqualizerTrigger(loaded)).toBeNull();
    const duplicate = seeded(counterSeed, () => resolveLateEqualizer(loaded, 71, 'hold'));
    expect(duplicate.result).toBeNull();
    expect(duplicate.draws).toBe(0);
    const completed = seeded(sealSeed, () => resumeMatch(loaded)).result;
    expect(completed.report?.detail?.lateEqualizerReceipt).toEqual({
      status: 'used', minute: 71, goals: 1, choice: 'chase', before: 'balanced', after: 'attacking',
    });
    expect(completed.state.live).toBeNull();
    expect(completed.state.mentality).toBe(career.mentality);
    expect(completed.state.week).toBe(career.week + 1);
  });

  it('uses the prepared fallback when a stopped watched fixture is quick-simmed', () => {
    const { stopped } = fixture();
    const quick = seeded(counterSeed, () => coachQuickMatch(reload(stopped))).result;
    expect(quick.live?.lateEqualizerPlan?.decision).toBe('auto');
    expect(quick.live?.lateEqualizerReceipt).toEqual({
      status: 'used', minute: 71, goals: 1, choice: 'hold', before: 'balanced', after: 'defensive',
    });
    expect(seeded(sealSeed, () => resumeMatch(quick)).result.report?.detail?.lateEqualizerReceipt)
      .toEqual(quick.live?.lateEqualizerReceipt);
  });

  it('keeps an earlier equalizer ahead of a dismissal and gives the referee priority on a tie', () => {
    const { career, stopped } = fixture();
    const outletId = dismissalPlanPlayers(career).outlets[0].id;
    const sent = career.squad.find(player => player.id !== outletId && stopped.live!.onPitch.includes(player.id))!;
    const armed = structuredClone(stopped);
    armed.live!.dismissalPlan = { mode: 'outlet', outletId, decision: 'ask' };
    const addRed = (minute: number) => {
      armed.live!.h1Cards = [];
      armed.live!.h2Cards = [{ minute, name: sent.name, id: sent.id, kind: 'red' }];
    };

    addRed(72);
    expect(nextPreparedDecision(armed, 90)).toEqual({ kind: 'late-equalizer', minute: 71 });
    expect(resolveDismissalPlan(armed, 72, undefined, 'keep')).toBeNull();

    addRed(71);
    expect(nextPreparedDecision(armed, 90)).toEqual({ kind: 'dismissal', minute: 71, plus: 0 });
    expect(resolveLateEqualizer(armed, 71, 'keep')).toBeNull();
    const stoodDown = resolveDismissalPlan(armed, 71, undefined, 'keep')!;
    expect(nextPreparedDecision(stoodDown, 90)).toEqual({ kind: 'late-equalizer', minute: 71 });
    expect(resolveLateEqualizer(stoodDown, 71, 'keep')?.live?.lateEqualizerReceipt?.status).toBe('kept');
  });

  it('rejects new plans outside a new fixture and never retrofits an old live save', () => {
    const { career, first } = fixture();
    const invalid = seeded(opener, () => playNextEntry(career, {
      lateEqualizerPlan: { ...plan, version: 2 } as unknown as LateEqualizerPlan,
    }));
    expect(invalid.draws).toBe(0);
    expect(invalid.result).toMatchObject({ blocked: 'late-equalizer-unavailable' });
    expect(invalid.result.state).toBe(career);
    expect(playNextEntry(first.state, { lateEqualizerPlan: plan }).state).toBe(first.state);
    const original = seeded(opener, () => playNextEntry(career)).result;
    const legacy = reload(seeded(opener + 1, () => startSecondHalf(original.state)).result!);
    expect(lateEqualizerTrigger(legacy)).toBeNull();
    expect(markLiveMinute(legacy, 90).live?.minute).toBe(90);
    expect(seeded(sealSeed, () => resumeMatch(legacy)).result.report?.detail?.lateEqualizerReceipt).toBeUndefined();
  });
});
