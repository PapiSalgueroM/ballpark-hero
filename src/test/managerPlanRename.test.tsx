import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FORMATIONS, SET_PIECE_KEYS, SAVE_KEY, dutyOptions,
  loadCareer, saveCareer, setDuty, setSetPiece, setShootoutOrder, startCareer,
} from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import { retireCareer } from '@/lib/clubManagerRetire';
import { renameMatchPlan, saveMatchPlan } from '@/lib/clubManagerMatchPlans';
import { TacticsScreen } from '@/components/club-manager/TacticsScreen';
import { useClubManager } from '@/hooks/useClubManager';
import type { ClubManagerGame } from '@/hooks/useClubManager';
import { SLOTS_INDEX_KEY } from '@/lib/clubManagerSlots';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));

const stream = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const tactics = (c: CareerState) => ({ formationIndex: c.formationIndex, mentality: c.mentality, xiIds: c.xiIds, xiDuties: c.xiDuties, setPieces: c.setPieces, shootoutOrder: c.shootoutOrder ?? [] });
let api: ClubManagerGame;
function Harness() {
  const g = useClubManager();
  api = g;
  if (!g.career) return <p>Opening career</p>;
  return <TacticsScreen career={g.career} onFormation={g.setFormationIndex} onMentality={g.setMentality}
    onSlot={g.setXiSlot} onSwap={g.swapXiSlots} onAutoPick={g.autoPick} onDuty={g.setSlotDuty}
    onSetPiece={g.assignSetPiece} onAutoSetPieces={g.autoPickSetPieces} onShootoutOrder={g.setShootoutOrder}
    onSaveMatchPlan={g.saveMatchPlan} onRenameMatchPlan={g.renameMatchPlan} onApplyMatchPlan={g.applyMatchPlan} onDeleteMatchPlan={g.deleteMatchPlan} />;
}

function fixture() {
  let c = startCareer('Real Madrid');
  c = { ...c, mentality: 'attacking', form: ['W', 'D', 'W'] };
  c.squad = c.squad.map((p, i) => ({ ...p, fitness: 58 + i % 25, morale: 65 + i % 12, injuryWeeks: 0, suspendedMatches: 0 }));
  FORMATIONS[c.formationIndex].slots.forEach((slot, i) => { c = setDuty(c, i, dutyOptions(slot)[0])!; });
  const outfield = c.squad.filter(p => p.position !== 'GK' && !p.onLoan);
  SET_PIECE_KEYS.forEach((key, i) => { c = setSetPiece(c, key, outfield[i].id)!; });
  c = setShootoutOrder(c, outfield.slice(0, 5).map(p => p.id))!;
  return c;
}

async function mountCareer(career: CareerState, resume = true) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(career));
  const view = render(<Harness />);
  await waitFor(() => expect(api.phase).toBe('resume'));
  if (resume) act(() => api.resume());
  return view;
}
const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const openPlans = () => fireEvent.click(q('[data-cm-tile-btn="plans"]'));
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(stream(1079));
  vi.spyOn(Date, 'now').mockReturnValue(1791360000000);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

describe('Naming a saved Club Manager formation', () => {
  it('renames only a saved formation while the current team and custom positions differ', async () => {
    const original = fixture();
    const points = FORMATIONS[original.formationIndex].slots.map(({ x, y }) => ({ x, y }));
    points[1].x += 2;
    const saved = saveMatchPlan({ ...original, customShape: { v: 1, formationIndex: original.formationIndex, points } }, 1, 'Narrow');
    const oldPlan = saved.matchPlans![0];
    expect(oldPlan).toMatchObject({ version: 2, customShape: { points } });
    const current = saveMatchPlan({
      ...saved, customShape: undefined, mentality: 'defensive', xiIds: saved.xiIds.map(() => null),
    }, 0, 'Second team');
    const mounted = await mountCareer(current);
    openPlans();
    fireEvent.click(q('[data-cm-plan-slot="1"]'));
    const input = screen.getByRole('textbox', { name: 'Plan name' });
    const rename = screen.getByRole('button', { name: 'Rename' });
    expect(rename).toBeDisabled();
    fireEvent.change(input, { target: { value: '  Fast wings  ' } });
    const before = structuredClone(api.career!);
    const expected = { ...before, matchPlans: [before.matchPlans![0], { ...oldPlan, name: 'Fast wings' }] };
    fireEvent.click(rename);
    expect(api.career).toEqual(expected);
    expect(q('[data-cm-plan-title]')).toHaveTextContent('Fast wings');
    expect(q('[data-cm-plan-notice]')).toHaveTextContent('Renamed to Fast wings.');
    expect(input).toHaveValue('Fast wings');
    expect(rename).toBeDisabled();
    expect(oldPlan.name).toBe('Narrow');
    mounted.unmount();
    render(<Harness />);
    await waitFor(() => expect(api.phase).toBe('resume'));
    act(() => api.resume());
    expect(api.career!.matchPlans).toEqual(expected.matchPlans);
    expect(tactics(api.career!)).toEqual(tactics(before));
    act(() => { expect(api.applyMatchPlan(1)).toBe(true); });
    expect(api.career!.customShape).toEqual({ v: 1, formationIndex: original.formationIndex, points });
    expect(api.career!.xiIds).toEqual(oldPlan.xiIds);
  });

  it('preserves a legacy plan and all other stored data when only its name changes', () => {
    const career = saveMatchPlan(fixture(), 2, 'Original');
    const plan = career.matchPlans![0];
    const legacy = {
      version: 1 as const, slot: plan.slot, name: plan.name, clubName: plan.clubName, eraId: plan.eraId,
      formationIndex: plan.formationIndex, mentality: plan.mentality, xiIds: plan.xiIds, xiDuties: plan.xiDuties,
      setPieces: plan.setPieces, shootoutOrder: plan.shootoutOrder,
    };
    const other = { ...plan, clubName: 'Another team', slot: 0 };
    const source = { ...career, matchPlans: [legacy, other] };
    const expected = { ...source, matchPlans: [{ ...legacy, name: 'A very old XI' }, other] };
    const changed = renameMatchPlan(source, 2, 'A very old XI');
    expect(changed).toEqual(expected);
    expect(changed.matchPlans![1]).toBe(other);
    expect(saveCareer(changed)).toBe(true);
    expect(loadCareer()?.matchPlans).toEqual(expected.matchPlans);
    for (const label of ['', '  ', 'Original ', 'a'.repeat(25), 'no\nbreak']) {
      expect(renameMatchPlan(source, 2, label)).toBe(source);
    }
    for (const slot of [-1, 0, 1, 3, 1.5]) expect(renameMatchPlan(source, slot, 'Wrong')).toBe(source);
    for (const c of [retireCareer(source)!, { ...source, matchPlans: [legacy, legacy] },
      { ...source, clubName: 'New club' }, { ...source, matchPlans: undefined }]) {
      expect(renameMatchPlan(c, 2, 'Blocked')).toBe(c);
    }
  });

  it('keeps the saved name on a failed write and when another tab changes slots', async () => {
    await mountCareer(saveMatchPlan(fixture(), 0, 'Original'));
    openPlans();
    const before = api.career, disk = localStorage.getItem(SAVE_KEY);
    const write = Storage.prototype.setItem;
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === SAVE_KEY) throw new DOMException('No room', 'QuotaExceededError');
      write.call(this, key, value);
    });
    const input = screen.getByRole('textbox', { name: 'Plan name' });
    const rename = screen.getByRole('button', { name: 'Rename' });
    fireEvent.change(input, { target: { value: 'New name' } });
    for (const moved of [false, true]) {
      if (moved) {
        fail.mockRestore();
        localStorage.setItem(SLOTS_INDEX_KEY, JSON.stringify({ active: 2 }));
      }
      fireEvent.click(rename);
      expect(api.career).toBe(before);
      expect(localStorage.getItem(SAVE_KEY)).toBe(disk);
      expect(q('[data-cm-plan-title]')).toHaveTextContent('Original');
      expect(q('[data-cm-plan-notice]')).toHaveAttribute('role', 'alert');
      expect(q('[data-cm-plan-notice]')).not.toHaveTextContent('Renamed');
      expect(input).toHaveValue('New name');
    }
  });
});
