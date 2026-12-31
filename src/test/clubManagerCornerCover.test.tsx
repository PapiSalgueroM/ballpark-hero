import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import {
  benchFor, bookCornerRoutine, changeLive, cornerTrainingDesk, isCornerRoutine, liveGoneIds, loadCareer,
  playNextEntry, resumeMatch, setSetPiece, startCareer, startSecondHalf, trimCareer,
  type CareerState, type CornerRoutine, type PlayEvent,
} from '@/lib/clubManager';
import { cornerAssistId, cornerCover, resolveCornerDeliveries } from '@/lib/clubManagerCornerDelivery';
import { RehearsedCornerReview } from '@/components/club-manager/RehearsedCornerReview';

function seeded<T>(n: number, play: () => T) {
  const original = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return play(); } finally { Math.random = original; }
}
const reopen = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;
function start() {
  const career = seeded(123, () => startCareer('Brentford'));
  const desk = cornerTrainingDesk(career, 'left');
  const order: CornerRoutine = { flag: 'left', kind: 'near-post', takerId: desk.taker!.id, targetId: desk.targets.at(-1)!.id, keepBack: 2 };
  return { career, order, on: [desk.taker!, ...desk.targets] };
}

it('keeps the near-post runner and cover through paid training, kickoff and reload', () => {
  const { career, order } = start();
  const booked = reopen(bookCornerRoutine(career, order)!);
  expect(cornerTrainingDesk(booked, 'left')).toMatchObject({ status: 'pending', order });
  booked.calendar.splice(booked.week, 0, { type: 'window', round: 0 });
  const trained = reopen(seeded(8642, () => playNextEntry(booked)).state);
  expect(cornerTrainingDesk(trained, 'left')).toMatchObject({ status: 'ready', order, paid: { taker: 3, target: 3 } });
  const match = reopen(seeded(548, () => playNextEntry(trained)).state);
  expect(match.live!.cornerRoutine).toEqual(order);
  expect(match.cornerTraining).toBeUndefined();
  const done = seeded(365, () => resumeMatch(match));
  expect(done.report!.detail!.cornerRoutine).toEqual(order);
  expect(reopen(done.state).cornerTraining).toBeUndefined();
});

it('keeps old orders intact and rejects unrecognized coverage before charging for training', () => {
  const { career, order } = start();
  const old: CornerRoutine = { flag: 'left', kind: 'short', takerId: order.takerId, targetId: order.targetId };
  expect(reopen(bookCornerRoutine(career, old)!).cornerTraining!.order).toEqual(old);
  for (const invalid of [-1, 0.5, 3, '1', false, null, undefined]) {
    const bad = { ...order, keepBack: invalid } as CornerRoutine;
    expect(isCornerRoutine(bad)).toBe(false);
    expect(bookCornerRoutine(career, bad)).toBeNull();
  }
  expect(isCornerRoutine({ ...old, target: 'someone' })).toBe(false);
  expect(career.cornerTraining).toBeUndefined();
});

it('keeps taker and runner out of cover and fills vacancies only with defenders still on the pitch', () => {
  const { on, order } = start();
  const backs = cornerCover(on, order);
  expect(backs).toHaveLength(2);
  const pair = { ...order, takerId: backs[0].id, targetId: backs[1].id };
  const remaining = cornerCover(on, pair);
  expect(remaining.every(p => !backs.includes(p))).toBe(true);
  expect(cornerCover(backs, pair)).toEqual([]);
  expect(cornerCover(on.filter(p => p !== backs[0]), order)[0]).toBe(backs[1]);
  expect(cornerCover(on, { ...order, keepBack: 0 })).toEqual([]);
});

it('connects the near-post shot, assist, turnover and counter review to the original corner', () => {
  const { on, order } = start();
  const taker = on.find(p => p.id === order.takerId)!;
  const run = (i: number, keepBack: 0 | 2) => {
    const event: PlayEvent = { kind: 'corner', minute: 48, side: 'me', who: taker.name, flank: 'left' };
    const result = resolveCornerDeliveries({ ...order, keepBack }, taker.id, [event], [], () => on,
      'cover/' + i, true, () => [{ n: 'Counter striker', p: 'ST', r: 81 }]);
    return { ...result, event, delivery: event.cornerDelivery! };
  };
  let goal = false, stopped = false, counter = false;
  for (let i = 1; i <= 2000 && !(goal && stopped && counter); i++) {
    const attack = run(i, 0), defend = run(i, 2);
    if (!goal && defend.goals.length) {
      expect(defend.goals[0].id).toBe(order.targetId);
      expect(cornerAssistId(defend.goals[0], [defend.event])).toBe(order.takerId);
      goal = true;
    }
    if (!stopped && attack.delivery.breakShot && defend.delivery.breakStoppedBy) {
      const name = defend.delivery.cover!.find(p => p.id === defend.delivery.breakStoppedBy)!.name;
      const review = renderToStaticMarkup(<RehearsedCornerReview play={[defend.event]} routine={order} />);
      expect(review).toContain('Near-post run');
      expect(review).toContain(name + ' cut out the counter.');
      expect(defend.plays).toEqual([]);
      expect(defend.counters).toEqual([]);
      stopped = true;
    }
    if (!counter && attack.counters.length) {
      expect(attack.goals).toEqual([]);
      expect(attack.counters[0]).toMatchObject({ minute: 48, name: 'Counter striker', cornerChance: attack.delivery.id });
      expect(attack.plays.filter(e => e.goal && e.side === 'opp')).toHaveLength(1);
      const review = renderToStaticMarkup(<RehearsedCornerReview play={[attack.event, ...attack.plays]} routine={{ ...order, keepBack: 0 }} />);
      expect(review).toContain('scored on the break.');
      counter = true;
    }
  }
  expect([goal, stopped, counter]).toEqual([true, true, true]);
});

it('preserves a previous delivery after taking a covering defender off', () => {
  const base = seeded(12207, () => startCareer('Brentford'));
  const started = seeded(18031, () => playNextEntry(base)).state;
  const starters = started.live!.startXi.filter(id => id && started.squad.find(p => p.id === id)?.position !== 'GK');
  const taker = started.setPieces!.cornersLeft!;
  const state = setSetPiece(started, 'cornersLeft', taker)!;
  state.live!.cornerRoutine = { flag: 'left', kind: 'near-post', takerId: taker,
    targetId: starters.filter(id => id !== taker).at(-1)!, keepBack: 2 };
  const active = seeded(Math.imul(112, 2654435761) >>> 0, () => startSecondHalf(state))!;
  const first = active.live!.h2Play!.find(e => e.cornerDelivery)!;
  const outId = first.cornerDelivery!.cover![0].id;
  const bench = benchFor(active, outId).find(p => !p.onLoan && p.position !== 'GK')!;
  const changed = reopen(seeded(913, () => changeLive(active, first.minute, { kind: 'sub', outId, inId: bench.id }))!);
  expect(changed.live!.h2Play!.filter(e => e.minute <= first.minute)).toEqual(active.live!.h2Play!.filter(e => e.minute <= first.minute));
  expect(changed.live!.onPitch).not.toContain(outId);
  const stillOn = changed.squad.filter(p => changed.live!.onPitch.includes(p.id));
  expect(cornerCover(stillOn, changed.live!.cornerRoutine!).some(p => p.id === outId)).toBe(false);
});

it.each([[48, 67, 0], [122, 90, 2]])('checks eligibility on the actual injury or dismissal at seed %i', (n, minute, plus) => {
  const base = seeded(12207, () => startCareer('Brentford'));
  const started = seeded(18031, () => playNextEntry(base)).state;
  const state = reopen(seeded(Math.imul(n, 2654435761) >>> 0, () => startSecondHalf(started))!);
  const live = state.live!;
  const on = (m: number, p: number) => state.squad.filter(x => live.onPitch.includes(x.id) && !liveGoneIds(live, m, p).has(x.id));
  const runner = 'p-dango-ouattara', taker = 'p-igor-thiago';
  const order: CornerRoutine = { kind: 'near-post', flag: 'left', targetId: runner, takerId: taker, keepBack: 2 };
  const kick = (m: number, p: number) => {
    const available = on(m, p);
    const event: PlayEvent = { minute: m, plus: p, kind: 'corner', side: 'me', flank: 'left', who: state.squad.find(x => x.id === taker)!.name };
    resolveCornerDeliveries(order, taker, [event], [], () => available, 'eligibility', false);
    return event.cornerDelivery;
  };
  expect(kick(plus ? minute : minute - 1, Math.max(0, plus - 1))?.targetId).toBe(runner);
  expect(kick(minute, plus)).toBeUndefined();
});
