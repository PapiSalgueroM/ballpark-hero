// @vitest-environment node
// Current squads are already loaded. Run the nine fixture setup in the engine only.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { benchFor, changeLive, dismissalPlanPlayers, faCupTeamSheet, isAvailable, loadCareer, markLiveMinute,
  matchRuleOf, playNextEntry, registerLeagueOverrides, startCareer, startSecondHalf, type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { CAREER_RULES } from '@/hooks/useClubManager';

let first: CareerState;
let cup: CareerState;

beforeAll(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('FA cup team sheet'));
  first = startCareer('Manchester City', 'now', undefined, undefined, undefined, undefined, CAREER_RULES);
  cup = first;
  for (let i = 0; i < 20 && cup.calendar[cup.week].type !== 'cup'; i++) {
    cup = playNextEntry(cup, { skipHalftime: true }).state;
  }
  expect(cup.calendar[cup.week].type).toBe('cup');
});

afterAll(() => { vi.restoreAllMocks(); registerLeagueOverrides(null); });

it('only names a cup bench for the current edition, with at most nine fit reserves including cover in goal', () => {
  expect(faCupTeamSheet(first)).toBeNull();
  expect(faCupTeamSheet({ ...cup, faCup2026: undefined })).toBeNull();
  const { available, suggested } = faCupTeamSheet(cup)!;
  expect(available.length).toBeGreaterThan(9);
  expect(available.every(isAvailable)).toBe(true);
  expect(new Set(suggested).size).toBe(9);
  expect(available.some(p => p.position === 'GK' && suggested.includes(p.id))).toBe(true);
  const game = playNextEntry(cup).state;
  expect(game.live!.faCupBench).toEqual(suggested);
  expect(benchFor(game).map(p => p.id).sort()).toEqual([...suggested].sort());
  expect(game.live!.startXi.some(id => suggested.includes(id))).toBe(false);
  expect(matchRuleOf(game).subs).toBe(5);
  const short = { ...cup, squad: cup.squad.filter(p => !available.slice(3).includes(p)) };
  expect(faCupTeamSheet(short)!.suggested).toHaveLength(3);
  expect(benchFor(playNextEntry(short).state)).toHaveLength(3);
});

it('rejects duplicate, unavailable, stale and oversized sheets before drawing a match', () => {
  const { available, suggested, starters } = faCupTeamSheet(cup)!;
  const snapshot = JSON.stringify(cup);
  const random = vi.mocked(Math.random);
  for (const list of [[suggested[0], suggested[0]], [starters[0]], ['missing'], available.slice(0, 10).map(p => p.id)]) {
    const count = random.mock.calls.length;
    const res = playNextEntry(cup, { faCupBench: list });
    expect(res.blocked).toBe('cup-bench-unavailable');
    expect(res.state).toBe(cup);
    expect(random.mock.calls.length).toBe(count);
  }
  const injured = { ...cup, squad: cup.squad.map(p => p.id === suggested[0] ? { ...p, suspendedMatches: 1 } : p) };
  expect(playNextEntry(injured, { faCupBench: suggested }).blocked).toBe('cup-bench-unavailable');
  expect(playNextEntry(first, { faCupBench: [] }).blocked).toBe('cup-bench-unavailable');
  expect(JSON.stringify(cup)).toBe(snapshot);
});

it('locks the manager’s selection across halftime and reload, even for a direct or double change', () => {
  const { available, suggested } = faCupTeamSheet(cup)!;
  const extra = available.find(p => !suggested.includes(p.id))!;
  const chosen = [...suggested.slice(1), extra.id];
  const half = playNextEntry(cup, { faCupBench: [...chosen] }).state;
  const loaded = loadCareer(JSON.stringify(half))!;
  expect(loaded.live!.faCupBench).toEqual(chosen);
  const [off, second] = loaded.live!.onPitch.slice(2, 4);
  const denied = { outId: off, inId: suggested[0] };
  const allowed = { outId: second, inId: extra.id };
  expect(changeLive(loaded, 46, { kind: 'sub', ...denied })).toBeNull();
  expect(changeLive(loaded, 46, { kind: 'doubleSub', first: allowed, second: denied })).toBeNull();
  expect(loaded.live!.subsUsed).toBe(0);
  const changed = changeLive(loaded, 46, { kind: 'sub', ...allowed })!;
  const next = markLiveMinute(startSecondHalf(changed)!, 53);
  const restored = loadCareer(JSON.stringify(next))!;
  expect(restored.live!.faCupBench).toEqual(chosen);
  expect(benchFor(restored)).toHaveLength(8);
  expect(changeLive(restored, 53, { kind: 'sub', ...denied })).toBeNull();
  const malformed = (list: string[]) => JSON.stringify({ ...next, live: { ...next.live, faCupBench: list } });
  expect(loadCareer(malformed([...chosen, chosen[0]]))).toBeNull();
  expect(loadCareer(malformed(suggested))).toBeNull();
  const old = loadCareer(JSON.stringify({ ...next, live: { ...next.live, faCupBench: undefined } }))!;
  expect(old.live!.faCupBench).toBeUndefined();
  expect(benchFor(old).length).toBeGreaterThan(8);
});

it('keeps Quick Sim and the coach inside the named pool and allows a short or empty bench', () => {
  const { suggested } = faCupTeamSheet(cup)!;
  const empty = playNextEntry(cup, { skipHalftime: true, faCupBench: [] });
  expect(empty.report!.detail!.subs ?? []).toHaveLength(0);
  const half = playNextEntry(cup, { faCupBench: suggested.slice(0, 1) }).state;
  expect(benchFor(half).map(p => p.id)).toEqual(suggested.slice(0, 1));
  const order = { outId: half.live!.startXi[4], inId: suggested[1], when: 'any', window: 'hour' } as const;
  const blocked = playNextEntry(cup, { skipHalftime: true, faCupBench: [], benchOrder: order });
  expect(blocked.blocked).toBe('cup-bench-unavailable');
  const auto = playNextEntry(cup, { skipHalftime: true, faCupBench: suggested });
  expect(auto.kind).toBe('match');
  const names = cup.squad.filter(p => suggested.includes(p.id)).map(p => p.name);
  expect(auto.report!.detail!.subs.length).toBeGreaterThan(0);
  expect(auto.report!.detail!.subs.every(sub => names.includes(sub.on))).toBe(true);
});

it('reserves the planned defender, refuses a conflicting list and keeps a missing keeper off the warmup line', () => {
  const { available } = faCupTeamSheet(cup)!;
  const { outlets, defenders } = dismissalPlanPlayers(cup);
  const defender = defenders.at(-1)!;
  const plan = { mode: 'rebuild', defenderId: defender.id, outletId: outlets[0].id, decision: 'ask' } as const;
  const reserve = available.find(p => p.position === 'GK')!;
  const outfield = available.filter(p => p.position !== 'GK' && p.id !== defender.id);
  const invalid = playNextEntry(cup, { faCupBench: outfield.slice(0, 8).map(p => p.id), dismissalPlan: plan });
  expect(invalid.blocked).toBe('cup-bench-unavailable');
  const automatic = playNextEntry(cup, { dismissalPlan: plan }).state;
  expect(automatic.live!.faCupBench).toContain(defender.id);
  const manual = playNextEntry(cup, { faCupBench: [defender.id], dismissalPlan: plan }).state;
  const loaded = loadCareer(JSON.stringify(manual))!;
  expect(loaded.live!.dismissalPlan).toEqual(plan);
  expect(benchFor(loaded, loaded.live!.startXi[0]).map(p => p.id)).toEqual([defender.id]);
  expect(changeLive(loaded, 24, { kind: 'warmup', playerId: reserve.id, start: true })).toBeNull();
  const warm = changeLive(loaded, 24, { kind: 'warmup', playerId: defender.id, start: true });
  expect(loadCareer(JSON.stringify(warm))!.live!.warmups?.map(w => w.playerId)).toEqual([defender.id]);
});
