import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveSimScreen } from '@/components/club-manager/LiveSimScreen';
import { DoubleSubPlanner } from '@/components/club-manager/DoubleSubPlanner';
import * as cm from '@/lib/clubManager';
import '@/lib/clubManagerTactics';

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

// Each speed starts from an independent copy of the identical match, with
// both the clock and the random stream restored at the 68th minute.
let fixture: { match: cm.CareerState; seed: number } | undefined;
function leadingAt68() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-08-01T00:00:00Z'));
  let seed = fixture?.seed ?? 7162;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  if (!fixture) {
    const start = cm.beginLeagueCoachSeason(cm.startCareer('Everton', 'now', undefined,
      undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true }));
    let s = cm.playNextEntry(start).state;
    for (const minute of [2, 4]) {
      const outId = s.live!.onPitch[10 - s.live!.subsUsed];
      const inId = cm.benchFor(s, outId).find(p => p.position !== 'GK')!.id;
      s = cm.changeLive(s, minute, { kind: 'sub', outId, inId })!;
    }
    seed = Math.imul(18, 2654435761) >>> 0;
    const match = cm.markLiveMinute(cm.startSecondHalf(cm.markLiveMinute(s, 6))!, 68);
    fixture = { match, seed };
  }
  const match = structuredClone(fixture.match);
  const live = match.live!;
  const score = live.myGoals + live.h2My!.filter(cm.playedBy(68)).length
    - live.oppGoals - live.h2Opp!.filter(cm.playedBy(68)).length;
  expect(score).toBe(1);
  expect(cm.stopsLeftOf(match)).toBe(1);
  return match;
}

describe('a pending double sub at 68 minutes with a one-goal lead', () => {
  it.each([
    [0, 0.5], [1, 1], [2, 2], [0, 4],
  ])('holds play and replaces only the unavailable selection in slot %i at %sx', (index, speed) => {
    const match = leadingAt68();
    const onChange = vi.fn();
    const actions = { onSub: vi.fn(), onShape: vi.fn(), onTalk: vi.fn(), onSecondHalf: vi.fn(),
      onStartSecondHalf: vi.fn(), onStartExtraTime: vi.fn(), onMark: vi.fn(), onExit: vi.fn(), onChange };
    const view = (career: cm.CareerState) => <LiveSimScreen career={career} live={career.live!} report={null}
      clubColor="#16824d" {...actions} />;
    const ui = render(view(match));
    const controls = within(ui.container.querySelector<HTMLElement>('[data-cm-live-controls]')!);
    fireEvent.click(controls.getByRole('button', { name: speed + 'x' }));
    const [firstOff, secondOff, alternate] = match.live!.onPitch.slice(3, 6);
    fireEvent.click(ui.container.querySelector(`[data-cm-dot="${firstOff}"]`)!);
    const sheet = within(ui.container.querySelector<HTMLElement>('[data-cm-live-sheet]')!);
    fireEvent.click(sheet.getByRole('button', { name: 'Plan double sub' }));
    const plan = within(ui.container.querySelector<HTMLElement>('[data-cm-double-sub]')!);
    const picks = () => plan.getAllByRole('combobox') as HTMLSelectElement[];
    const choose = (i: number, value: string) => fireEvent.change(picks()[i], { target: { value } });
    const [a, b, reserve] = cm.benchFor(match, firstOff).filter(p => p.position !== 'GK');
    const selection = [a.id, secondOff, b.id];
    selection.forEach((id, i) => choose(i, id));
    const confirm = plan.getByRole('button', { name: 'Confirm both' });
    expect(confirm).toBeEnabled();
    const both = () => ({ kind: 'doubleSub' as const, first: { outId: firstOff, inId: selection[0] },
      second: { outId: selection[1], inId: selection[2] } });
    const invalid = structuredClone(match);
    const lost = invalid.squad.find(p => p.id === selection[index])!;
    if (index === 1) {
      invalid.live!.h2Cards = [...invalid.live!.h2Cards ?? [], { id: lost.id, name: lost.name, kind: 'red', minute: 68 }];
    } else {
      lost.injuryWeeks = 1;
    }
    const before = JSON.stringify(invalid);
    expect(cm.changeLive(invalid, 68, both())).toBeNull();
    ui.rerender(view(invalid));
    expect(confirm).toBeDisabled();
    expect(plan.getByRole('alert')).toHaveTextContent(/pick another/i);
    fireEvent.click(confirm);
    act(() => vi.advanceTimersByTime(5000));
    expect(ui.container.querySelector('[data-cm-live-stage="second"]')).toHaveAttribute('data-cm-live-minute', '68');
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(invalid)).toBe(before);
    // A later eligibility update must never silently reselect a stale choice.
    ui.rerender(view(match));
    expect(confirm).toBeDisabled();
    expect(picks().map(p => p.value)).toEqual(selection.map((id, i) => i === index ? '' : id));
    selection[index] = index === 1 ? alternate : reserve.id;
    choose(index, selection[index]);
    expect(plan.queryByRole('alert')).toBeNull();
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onChange).toHaveBeenCalledTimes(1);
    const [minute, change, plus] = onChange.mock.calls[0];
    expect(minute).toBe(68);
    expect(change).toEqual(both());
    const result = cm.changeLive(match, minute, change, plus)!;
    const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(result)))!;
    expect(cm.stopsLeftOf(saved)).toBe(0);
    expect(cm.subsLeftOf(saved)).toBe(1);
    expect(saved.live!.onPitch).toEqual(match.live!.onPitch.map(id =>
      id === firstOff ? selection[0] : id === selection[1] ? selection[2] : id));
    expect(saved.live!.subs!.slice(-2).map(sub => sub.minute)).toEqual([68, 68]);
    const finish = (s: cm.CareerState) => {
      let draw = 97651;
      vi.mocked(Math.random).mockImplementation(() => ((draw = Math.imul(draw, 16807) >>> 0) / 4294967296));
      return cm.resumeMatch(s, true).report!;
    };
    const end = finish(saved);
    expect(end.detail!.subs.slice(-2).map(sub => sub.minute)).toEqual([68, 68]);
    expect(end.detail).toEqual(finish(result).detail);
  });
  it('explains the loss of a whole window and cancels the draft without committing either player', () => {
    const s = leadingAt68();
    const firstOff = s.squad.find(p => p.id === s.live!.onPitch[4])!;
    const others = s.squad.filter(p => p.id !== firstOff.id && s.live!.onPitch.includes(p.id));
    const onConfirm = vi.fn();
    const bench = cm.benchFor(s, firstOff.id);
    const view = (open: boolean) => (
      <DoubleSubPlanner career={s} firstOff={firstOff} others={others} bench={open ? bench : []}
        minute={68} stops={open ? 1 : 0} onConfirm={onConfirm}>
        <span>Team options</span>
      </DoubleSubPlanner>
    );
    const ui = render(view(true));
    const plan = () => fireEvent.click(ui.getByRole('button', { name: 'Plan double sub' }));
    plan();
    fireEvent.change(ui.getAllByRole('combobox')[0], { target: { value: bench[0].id } });
    ui.rerender(view(false));
    expect(ui.getByRole('alert')).toHaveTextContent('Your lineup stays the same');
    expect(ui.queryByRole('button', { name: 'Confirm both' })).toBeNull();
    fireEvent.click(ui.getByRole('button', { name: 'Cancel' }));
    expect(ui.queryByRole('alert')).toBeNull();
    ui.rerender(view(true));
    plan();
    expect(ui.getAllByRole('combobox').every(pick => (pick as HTMLSelectElement).value === '')).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
