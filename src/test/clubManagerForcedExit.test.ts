import { afterEach, describe, expect, it, vi } from 'vitest';
import * as cm from '@/lib/clubManager';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); localStorage.clear(); });

function substitute() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T00:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  let first = cm.startCareer('Aston Villa');
  for (let i = 0; i < 8 && !first.live; i++) first = cm.playNextEntry(first).state;
  const outId = first.live!.onPitch[10];
  const arrival = cm.benchFor(first, outId)[0];
  const changed = cm.changeLive(first, 24, { kind: 'sub', outId, inId: arrival.id })!;
  const half = cm.markLiveMinute(changed, 45, changed.live!.added?.h1);
  const { id, name } = arrival;
  return { half, outId, id, name };
}

function settle(half: cm.CareerState) {
  const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(half)))!;
  const { state, report } = cm.resumeMatch(cm.startSecondHalf(saved)!, true);
  const share = (id: string) => state.squad.find(p => p.id === id)!.lastTen!.at(-1);
  return { share, detail: report!.detail! };
}

describe('time credited to a substitute who has to come off', () => {
  it.each([
    [24, false, 0.01], [40, false, 0.19], [40, true, 0.19], [45, true, 0.24],
  ] as const)('injured at %i, replaced at the break %s', (minute, replace, earned) => {
    const { half, id, name, outId } = substitute();
    half.live!.h1Injuries = [{ id, name, minute, weeks: 2 }];
    const next = cm.benchFor(half, id)[0];
    const { share, detail } = settle(replace ? cm.makeHalftimeSub(half, id, next.id)! : half);
    expect(detail.injuries).toContainEqual(expect.objectContaining({ name, minute }));
    expect(share(id)).toBe(earned);
    expect(share(outId)).toBe(1);
    expect(share(next.id)).toBe(replace ? 0.5 : 0);
  });

  it.each(['yellow', 'red', 'second', 'legacy'] as const)('checks the event type and player link for %s', kind => {
    const { half, id, name } = substitute();
    half.live!.h1Cards = kind === 'second'
      ? [{ id, name, kind: 'yellow', minute: 32 }, { id, name, kind: 'red', second: true, minute: 39 }]
      : [{ ...(kind === 'legacy' ? {} : { id }), name, kind: kind === 'yellow' ? 'yellow' : 'red', minute: 39 }];
    const { share, detail } = settle(half);
    expect(detail.cards.some(c => c.minute === 39 && c.name === name)).toBe(true);
    expect(share(id)).toBe(kind === 'yellow' || kind === 'legacy' ? 0.74 : 0.18);
  });
});
