import { expect, it } from 'vitest';
import { restPlan } from '@/lib/clubManagerInternationals';
import { startCareer, effectiveXIWithSlots, autoPickXI, FORMATIONS, benchFor, withLegacyKeeperSelection } from '@/lib/clubManager';

it('restores current keeper rules after a nested or interrupted historical replay', () => {
  const state = startCareer('Inter Miami');
  for (const p of state.squad) if (p.position === 'GK') p.injuryWeeks = 2;
  const chosen = () => autoPickXI(state.squad, FORMATIONS[state.formationIndex])[0];
  const today = chosen();
  const older = withLegacyKeeperSelection(chosen);
  expect(older).not.toBe(today);
  expect(() => withLegacyKeeperSelection(() => {
    expect(withLegacyKeeperSelection(chosen)).toBe(older);
    expect(chosen()).toBe(older);
    throw new Error('interrupted');
  })).toThrow('interrupted');
  expect(chosen()).toBe(today);
});

it('ranks defensive cover first only when the keeper bench has no fit keeper', () => {
  const career = startCareer('Everton');
  const first = career.xiIds[0]!;
  const reserve = (position: 'GK' | 'ST' | 'CB', rating: number) => ({
    ...career.squad[0], position, id: 'reserve-' + position, rating, fitness: 100,
    injuryWeeks: 0, suspendedMatches: 0, secondaryPositions: [], verifiedPositions: [],
  });
  const keeper = reserve('GK', 55);
  const striker = reserve('ST', 90);
  const defender = reserve('CB', 79);
  career.squad = [...career.squad.filter(p => career.xiIds.includes(p.id)), defender, keeper, striker];
  const order = () => benchFor(career, first).map(p => p.id);
  expect(order()).toEqual([keeper.id, striker.id, defender.id]);
  striker.fitness = 90;
  expect(order()).toEqual([keeper.id, defender.id, striker.id]);
  striker.fitness = 100;
  keeper.suspendedMatches = 1;
  expect(order()).toEqual([defender.id, striker.id, keeper.id]);
  expect(benchFor(career, undefined, 0).map(p => p.id)).toEqual(order());
  expect(benchFor(career).map(p => p.id)).toEqual([striker.id, defender.id, keeper.id]);
  defender.injuryWeeks = 1;
  expect(order()[0]).toBe(striker.id);
});

it('starts the available reserve keeper even when a forward beats his rating after the fit penalty', () => {
  const career = startCareer('Inter Miami');
  const [first, reserve] = career.squad.filter(p => p.position === 'GK');
  first.suspendedMatches = 1;
  reserve.rating = 49;
  const xi = effectiveXIWithSlots(career);
  expect(xi[0].p.id).toBe(reserve.id);
  expect(xi.find(x => x.p.name === 'Lionel Messi')?.slot?.label).toBe('RW');
  expect(new Set(xi.map(x => x.p.id)).size).toBe(11);
  expect(career.xiIds[0]).toBe(first.id);
});

it('uses defensive cover with no healthy keeper, preserving a manually assigned keeper', () => {
  const career = startCareer('Inter Miami');
  const messi = career.squad.find(p => p.name === 'Lionel Messi')!;
  for (const p of career.squad) if (p.position === 'GK') p.injuryWeeks = 2;
  const shape = FORMATIONS[career.formationIndex];
  for (const fresh of [false, true]) {
    const chosen = autoPickXI(career.squad, shape, fresh);
    expect(career.squad.find(p => p.id === chosen[0])?.position).toBe('CB');
    expect(new Set(chosen).size).toBe(11);
  }
  const xi = effectiveXIWithSlots(career);
  expect(xi[0].p.id).toBe(benchFor(career, career.xiIds[0]!)[0].id);
  expect(xi[0].p.id).not.toBe(messi.id);
  expect(xi.find(x => x.p.id === messi.id)?.slot?.label).toBe('RW');
  career.xiIds[0] = messi.id;
  expect(effectiveXIWithSlots(career)[0].p.id).toBe(messi.id);
});

it('keeps a rested keeper out of a vacant slot until the manager picks him or his rest ends', () => {
  const career = startCareer('Juventus');
  const [first, backup] = career.squad.filter(p => p.position === 'GK');
  first.injuryWeeks = 1;
  career.xiIds[0] = first.id;
  career.squad = career.squad.filter(p => p.position !== 'GK' || p === first || p === backup);
  const picked = [...career.xiIds];
  const rest = { week: career.week, ids: [backup.id] };
  career.intl = { season: career.season, fired: [], rest };
  const starters = effectiveXIWithSlots(career);
  expect(starters).toHaveLength(11);
  expect(starters.some(row => row.p.id === backup.id)).toBe(false);
  expect(starters[0].p.position).toBe('CB');
  expect(career.xiIds).toEqual(picked);
  career.xiIds[0] = backup.id;
  expect(effectiveXIWithSlots(career)[0].p.id).toBe(backup.id);
  career.xiIds = picked;
  career.week += 1;
  expect(effectiveXIWithSlots(career)[0].p.id).toBe(backup.id);
});

it('keeps the last keeper in goal when there are exactly eleven available players', () => {
  const career = startCareer('Juventus');
  const picked = [...career.xiIds];
  career.squad = career.squad.filter(p => picked.includes(p.id));
  career.xiIds[0] = null;
  career.intl = { season: career.season, fired: [], rest: { week: career.week, ids: [picked[0]!] } };
  expect(effectiveXIWithSlots(career).map(row => row.p.id)).toEqual(picked);
  career.intl.last = { windowId: '2026-nov', label: 'November', backOpponent: null,
    atWeek: career.week, backWeek: career.week,
    called: [{ id: picked[0]!, name: 'Keeper', nation: 'Italy', cost: 50, injuredWeeks: 0, far: false, starts: true }] };
  career.squad.find(p => p.id === picked[0])!.fitness = 50;
  expect(restPlan(career)).toEqual([]);
});
