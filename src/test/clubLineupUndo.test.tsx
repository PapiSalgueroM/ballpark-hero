import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { LineupUndo } from '@/components/club-manager/LineupUndo';
import { TacticsScreen } from '@/components/club-manager/TacticsScreen';
import { keyedRng } from '@/lib/keyedRng';
import { submitUclList, uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';
import { isAvailable, matchFacts, nextFixture, playNextEntry, FORMATIONS, slotPosition, startCareer, withUpcomingMatchAvailability, xiFitReport, type CareerState } from '@/lib/clubManager';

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

const restoreFull = () => screen.queryByRole('button', { name: 'Restore full XI' });
const leaveOpen = (c: CareerState, i: number) => ({ ...c, xiIds: c.xiIds.map((id, at) => i === at ? null : id) });

it('keeps the most recent full XI through successive vacancies, one undo, a failed write and retry', () => {
  const restore = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false).mockReturnValue(true);
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const app = render(view(career));
  const latest = swap(career, 3, 4);
  const one = leaveOpen(latest, 8);
  const two = leaveOpen(one, 10);
  app.rerender(view(latest));
  app.rerender(view(one));
  expect(undo()).toBeVisible();
  expect(restoreFull()).toBeNull();
  app.rerender(view(two));
  expect(restoreFull()).toBeVisible();
  fireEvent.click(undo()!);
  expect(restore).toHaveBeenCalledWith(two, one.xiIds);
  app.rerender(view({ ...two, xiIds: restore.mock.calls[0][1] }));
  expect(undo()).toBeNull();
  fireEvent.click(restoreFull()!);
  expect(screen.getByText(/Could not restore/)).toBeVisible();
  expect(restore).toHaveBeenLastCalledWith(one, latest.xiIds);
  fireEvent.click(restoreFull()!);
  expect(restore.mock.calls[2][1]).not.toBe(latest.xiIds);
  app.rerender(view({ ...one, xiIds: restore.mock.calls[2][1] }));
  expect(screen.getByText('Previous lineup restored.')).toBeVisible();
  expect(undo()).toBeNull();
  expect(restoreFull()).toBeNull();
});

it('forgets both targets after a transfer, a week change, a slot switch or an availability change', () => {
  const restore = vi.fn();
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const one = leaveOpen(career, 2);
  const two = leaveOpen(one, 3);
  const id = career.xiIds[2];
  for (const changed of [
    { ...two, squad: two.squad.filter(p => p.id !== id) },
    { ...two, squad: two.squad.map(p => p.id === id ? { ...p, injuryWeeks: 1 } : p) },
    { ...two, squad: two.squad.map(p => p.id === id ? { ...p, suspendedMatches: 1 } : p) },
    { ...two, week: two.week + 1 },
    structuredClone(two),
  ]) {
    const app = render(view(career));
    app.rerender(view(one));
    app.rerender(view(two));
    expect(restoreFull()).toBeVisible();
    app.rerender(view(changed));
    expect(restoreFull()).toBeNull();
    expect(undo()).toBeNull();
    app.unmount();
  }
  expect(restore).not.toHaveBeenCalled();
});

it.each(['injuryWeeks', 'suspendedMatches'] as const)('checks %s again on the actual click', key => {
  const start = structuredClone(career);
  const one = leaveOpen(start, 2);
  const two = leaveOpen(one, 3);
  const restore = vi.fn();
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const app = render(view(start));
  app.rerender(view(one));
  app.rerender(view(two));
  const player = two.squad.find(p => p.id === start.xiIds[2])!;
  player[key] = 2;
  fireEvent.click(restoreFull()!);
  expect(restore).not.toHaveBeenCalled();
  expect(screen.getByText(/no longer available/)).toBeVisible();
  expect(restoreFull()).toBeNull();
  expect(undo()).toBeNull();
});

it('refuses a player missing from a managed European list and keeps a damaged list closed', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('registration-opening'));
  let state = startCareer('Real Madrid');
  vi.mocked(Math.random).mockImplementation(keyedRng('registration-to-europe'));
  for (let i = 0; i < 40; i++) {
    const game = nextFixture(state);
    if (game.kind === 'match' && game.competition === 'uclGroup') break;
    state = playNextEntry(state, { skipHalftime: true }).state;
  }
  const chosen = uclRegistrationDesk(state)!.suggested.slice(0, 17);
  const saved = submitUclList(state, chosen)!;
  const allowed = matchFacts(saved)!.uclSquad!;
  const fit = saved.squad.filter(isAvailable);
  const absent = fit.find(p => !allowed.includes(p.id))!;
  const eleven = fit.filter(p => allowed.includes(p.id)).slice(0, 11).map(p => p.id);
  expect(eleven).toHaveLength(11);
  const restore = vi.fn();
  const view = (c: CareerState) => <LineupUndo career={c} restore={restore} />;
  const good = { ...saved, xiIds: eleven };
  const app = render(view(good));
  app.rerender(view(leaveOpen(good, 0)));
  expect(undo()).toBeVisible();
  const broken = { ...good, uclRegistration: { ...saved.uclRegistration!, ids: [...chosen, chosen[0]] } };
  expect(matchFacts(broken)?.uclSquad).toEqual([]);
  const outside = { ...good, xiIds: [absent.id, ...eleven.slice(1)] };
  app.rerender(view(outside));
  app.rerender(view(leaveOpen(outside, 0)));
  expect(undo()).toBeNull();
  fireEvent.click(restoreFull()!);
  expect(restore).toHaveBeenCalledWith(leaveOpen(outside, 0), eleven);
  app.unmount();
  restore.mockClear();
  for (const bad of [outside, broken]) {
    const isolated = render(view(bad));
    isolated.rerender(view(leaveOpen(bad, 0)));
    expect(undo()).toBeNull();
    expect(restoreFull()).toBeNull();
    isolated.unmount();
  }
  expect(restore).not.toHaveBeenCalled();
});
