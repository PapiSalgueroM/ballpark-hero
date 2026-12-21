import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { LineupUndo } from '@/components/club-manager/LineupUndo';
import { TacticsScreen } from '@/components/club-manager/TacticsScreen';
import { FORMATIONS, slotPosition, startCareer, withUpcomingMatchAvailability, xiFitReport, type CareerState } from '@/lib/clubManager';

let career: CareerState;
beforeAll(() => { career = startCareer('Brentford'); }, 60000);
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function swap(c: CareerState, i: number, j: number) {
  const xiIds = [...c.xiIds];
  [xiIds[i], xiIds[j]] = [xiIds[j], xiIds[i]];
  return { ...c, xiIds };
}

const undo = () => screen.queryByRole('button', { name: 'Undo lineup edit' });
it('offers one step back through the lineup and does not undo the undo', () => {
  const restore = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const app = render(view(career));
  expect(undo()).toBeNull();
  const first = swap(career, 1, 2);
  const last = swap(first, 3, 4);
  app.rerender(view(first));
  app.rerender(view(last));
  expect(screen.getByText('2 spots changed')).toBeVisible();
  fireEvent.click(undo()!);
  expect(screen.getByText(/Could not restore/)).toBeVisible();
  expect(restore).toHaveBeenCalledWith(last, first.xiIds);
  expect(restore.mock.calls[0][1]).not.toBe(first.xiIds);
  fireEvent.click(undo()!);
  app.rerender(view({ ...last, xiIds: restore.mock.calls[1][1] }));
  expect(screen.getByText('Previous lineup restored.')).toBeVisible();
  expect(undo()).toBeNull();
});

it('cannot restore a previous formation, a different save, invalid IDs or a team already in a match', () => {
  const changed = swap(career, 1, 2);
  const restore = vi.fn();
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  for (const next of [
    { ...changed, formationIndex: career.formationIndex + 1 },
    { ...changed, live: {} } as CareerState,
    structuredClone(changed),
    { ...changed, xiIds: [career.xiIds[1], ...career.xiIds.slice(1)] },
    { ...changed, xiIds: ['not-in-the-squad', ...career.xiIds.slice(1)] },
    { ...changed, xiIds: [] },
  ]) {
    const app = render(view(career));
    app.rerender(view(next));
    expect(undo()).toBeNull();
    app.unmount();
  }
  const app = render(view(career));
  app.rerender(view(changed));
  expect(undo()).toBeVisible();
  app.rerender(view({ ...changed, budget: 0 }));
  expect(undo()).toBeNull();
  expect(restore).not.toHaveBeenCalled();
});

it('handles replacements and automatic lineups, including empty spots', () => {
  const restore = vi.fn();
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const original = { ...career, xiIds: [null, ...career.xiIds.slice(1)] };
  const app = render(view(original));
  app.rerender(view(career));
  expect(screen.getByText('1 spot changed')).toBeVisible();
  fireEvent.click(undo()!);
  expect(restore).toHaveBeenCalledWith(career, original.xiIds);
  app.rerender(view({ ...career, xiIds: [...career.xiIds].reverse() }));
  expect(screen.getByText('10 spots changed')).toBeVisible();
});

it('cancels a held swap on Escape, lost capture, blur or a career change and ignores other pointers', () => {
  const onSwap = vi.fn();
  const view = (c: CareerState) => <TacticsScreen career={c} onSwap={onSwap} onSlot={vi.fn()}
    onFormation={vi.fn()} onMentality={vi.fn()} onAutoPick={vi.fn()} onDuty={vi.fn()}
    onSetPiece={vi.fn()} onAutoSetPieces={vi.fn()} onShootoutOrder={vi.fn()} />;
  const app = render(view(career));
  const source = app.container.querySelector<HTMLButtonElement>('[data-cm-slot="1"]')!;
  const pitch = app.container.querySelector<HTMLElement>('[data-cm-pitch]')!;
  const area = { x: 0, y: 0, left: 0, top: 0, right: 300, bottom: 400, width: 300, height: 400 };
  vi.spyOn(pitch, 'getBoundingClientRect').mockReturnValue({ ...area, toJSON: () => area });
  function send(type: string, index: number, pointerId = 1) {
    const point = slotPosition(FORMATIONS[career.formationIndex].slots[index], career.mentality);
    const event = new MouseEvent(type, { bubbles: true, clientX: point.x * 3, clientY: point.y * 4 });
    Object.defineProperties(event, { pointerId: { value: pointerId }, isPrimary: { value: pointerId === 1 } });
    fireEvent(source, event);
  }
  for (const cancel of [
    () => fireEvent.keyDown(window, { key: 'Escape' }),
    () => send('lostpointercapture', 2),
    () => fireEvent.blur(window),
    () => app.rerender(view({ ...career, budget: 0 })),
  ]) {
    send('pointerdown', 1);
    send('pointermove', 2);
    expect(screen.getByText(/Drop to swap/)).toBeVisible();
    const fit = xiFitReport(swap(withUpcomingMatchAvailability(career), 1, 2));
    expect(app.container.querySelector('[data-cm-preview]')).toHaveAttribute('data-cm-preview', String(fit.rating));
    cancel();
    send('pointerup', 2);
    expect(onSwap).not.toHaveBeenCalled();
    expect(screen.queryByText(/Drop to swap/)).toBeNull();
  }
  send('pointerdown', 1);
  send('pointermove', 2);
  send('pointerdown', 3, 9);
  send('pointerup', 3, 9);
  expect(onSwap).not.toHaveBeenCalled();
  send('pointerup', 2);
  expect(onSwap.mock.calls).toEqual([[1, 2]]);
  send('pointerdown', 1);
  send('pointerup', 2);
  expect(onSwap.mock.calls).toEqual([[1, 2], [1, 2]]);
});
