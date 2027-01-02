import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HalftimeScreen } from '@/components/club-manager/HalftimeScreen';
import * as cm from '@/lib/clubManager';

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

function interval() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T00:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  let state = cm.startCareer('Aston Villa');
  for (let i = 0; i < 8 && !state.live; i++) state = cm.playNextEntry(state).state;
  const outId = state.live!.onPitch[10];
  const sub = cm.benchFor(state, outId)[0];
  const changed = cm.changeLive(state, 24, { kind: 'sub', outId, inId: sub.id })!;
  const half = cm.markLiveMinute(changed, 45, changed.live!.added?.h1);
  return { half, outId, sub, replacement: cm.benchFor(half, sub.id)[0] };
}

function mount(career: cm.CareerState) {
  const onSub = vi.fn();
  const { getByText } = render(<HalftimeScreen career={career} onSub={onSub}
    onShape={vi.fn()} onTalk={vi.fn()} onSecondHalf={vi.fn()} />);
  return { onSub, row: (name: string) => getByText(name, { exact: false }).closest('button')! };
}

describe('a first-half substitute at the break', () => {
  it('can be taken off when injured, without allowing the original player back', () => {
    const { half, outId, sub, replacement } = interval();
    half.live!.h1Injuries = [{ id: sub.id, name: sub.name, minute: 40, weeks: 2 }];
    const { row, onSub } = mount(half);
    const button = row(sub.name);
    expect(button).toBeEnabled();
    expect(button).toHaveTextContent("On at 24'");
    expect(button).toHaveTextContent('needs replacing');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(cm.benchFor(half, sub.id).some(p => p.id === outId)).toBe(false);
    fireEvent.click(row(replacement.name));
    expect(onSub).toHaveBeenCalledExactlyOnceWith(sub.id, replacement.id);
    expect(cm.makeHalftimeSub(half, sub.id, outId)).toBeNull();
  });

  it('keeps first-half added time separate from restart changes', () => {
    const { half, sub } = interval();
    half.live!.added!.h1 = 2;
    Object.assign(half.live!.subs![0], { minute: 45, plus: 2 });
    const { row } = mount(half);
    expect(row(sub.name)).toHaveTextContent("On at 45+2'");
    expect(row(sub.name)).toBeEnabled();
  });

  it.each(['dismissed', 'spent', 'legacy'] as const)('keeps the lock for %s', reason => {
    const { half, sub } = interval();
    if (reason === 'dismissed') half.live!.h1Cards = [{ kind: 'red', id: sub.id, name: sub.name, minute: 44 }];
    if (reason === 'spent') half.live!.subsUsed = cm.matchRuleOf(half).subs;
    if (reason === 'legacy') delete half.live!.subs;
    const { row } = mount(half);
    expect(row(sub.name)).toBeDisabled();
    if (reason === 'legacy') expect(row(sub.name)).not.toHaveTextContent("24'");
  });

  it('counts only the stint, keeps the restart player locked and charges no extra stop', () => {
    const { half, sub, replacement } = interval();
    const changed = cm.makeHalftimeSub(half, sub.id, replacement.id)!;
    const { row } = mount(changed);
    expect(row(replacement.name)).toBeDisabled();
    expect(row(replacement.name)).toHaveTextContent(/on at the break/i);
    expect(cm.stopsUsed(changed.live!)).toBe(1);
    expect(cm.subsLeftOf(changed)).toBe(3);
    const { state, report } = cm.resumeMatch(cm.startSecondHalf(changed)!, true);
    expect(report!.detail!.subs.map(s => s.minute)).toEqual([24, 46]);
    const last = (id: string) => state.squad.find(p => p.id === id)!.lastTen!.at(-1);
    expect(last(sub.id)).toBe(0.24);
    expect(last(replacement.id)).toBe(0.5);
  });
});
