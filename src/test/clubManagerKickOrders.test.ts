import { expect, it } from 'vitest';
import {
  autoSetPieces, benchFor, changeLive, ensureSetPieces, liveGoneIds, loadCareer, playNextEntry, resumeMatch,
  setPiecesWithout, setSetPiece, startCareer, startSecondHalf, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { applyMatchPlan, saveMatchPlan } from '@/lib/clubManagerMatchPlansCore';
import { kickTaker, setKickOrder } from '@/lib/clubManagerKickOrders';
import { liveFeed } from '@/lib/clubManagerLivePresentation';

function seeded<T>(n: number, play: () => T) {
  const original = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return play(); } finally { Math.random = original; }
}
const ids = ['p-dango-ouattara', 'p-igor-thiago', 'p-kevin-schade'];
const job = 'longFreeKicks';
const reopen = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;
function start() {
  const state = seeded(12207, () => startCareer('Brentford'));
  ensureSetPieces(state);
  return state;
}
function match(plan: CareerState, seed: number) {
  const first = seeded(18031, () => playNextEntry(plan)).state;
  return seeded(Math.imul(seed, 2654435761) >>> 0, () => startSecondHalf(first))!;
}

it('does not add fields to an older save and keeps valid takers through a plan and reload', () => {
  const base = start();
  expect(reopen(base).setPieces).toEqual(base.setPieces);
  expect(reopen(base).setPieces).not.toHaveProperty('kickOrders');
  const order = setKickOrder(base, job, ids);
  const plan = saveMatchPlan(order, 0, 'From range');
  const cleared = autoSetPieces(plan);
  expect(cleared.setPieces).not.toHaveProperty('kickOrders');
  const restored = applyMatchPlan(reopen(cleared), 0);
  expect(restored.setPieces!.kickOrders).toEqual({ longFreeKicks: ids });
  expect(base.setPieces).not.toHaveProperty('kickOrders');
  const transferred = setPiecesWithout(restored.setPieces, ids[0])!;
  expect(transferred.kickOrders?.[job]).toEqual(ids.slice(1));
  expect(restored.setPieces!.kickOrders?.[job]).toEqual(ids);
  expect(setKickOrder(order, job, [])).toEqual(base);
  const gk = base.squad.find(p => p.position === 'GK')!.id;
  for (const invalid of [['unknown'], [gk], [ids[0], ids[0]], [...ids, 'fourth']]) {
    expect(setKickOrder(order, job, invalid)).toBe(order);
  }
  order.setPieces!.kickOrders = { longFreeKicks: ['unknown', ids[0], ids[0], gk, ids[1]], penalties: null as never };
  expect(reopen(order).setPieces!.kickOrders).toEqual({ longFreeKicks: ids.slice(0, 2) });
});

it.each(['cornersLeft', 'cornersRight', 'penalties', 'freeKicks'] as const)('uses the ranked %s reserves in order and never repeats the primary', role => {
  const state = setSetPiece(start(), role, ids[0])!;
  expect(setKickOrder(state, role, [ids[0]])).toBe(state);
  const ordered = reopen(setKickOrder(state, role, ids.slice(1)));
  for (let i = 0; i <= 3; ++i) {
    const available = ordered.squad.filter(p => !ids.slice(0, i).includes(p.id));
    expect(kickTaker(ordered.setPieces, role, available)?.id).toBe(ids[i]);
  }
  expect(setSetPiece(ordered, role, ids[1])!.setPieces!.kickOrders?.[role]).toEqual([ids[2]]);
});

it.each([[3, 'save', 58], [5, 'shot', 48], [21, 'goal', 86]] as const)('keeps the score and matches the live attempt to the final report for seed %i', (seed, kind, minute) => {
  const base = start();
  const plain = match(base, seed);
  const chosen = reopen(match(setKickOrder(base, job, ids), seed));
  expect(setKickOrder(chosen, job, [])).toBe(chosen);
  const shots = (s: CareerState) => s.live!.h2Play!.filter(e => e.kind === 'shot').map(e => [e.minute, e.plus, e.side, e.on, e.goal, e.xg]);
  expect(shots(chosen)).toEqual(shots(plain));
  const event = { minute, kind, side: 'me', freeKick: true, longFreeKick: true, text: 'Dango Ouattara' };
  expect(liveFeed(chosen.live!)).toContainEqual(expect.objectContaining(event));
  if (kind === 'goal') expect(chosen.live!.h2My).toContainEqual(expect.objectContaining({ id: ids[0], minute, longFreeKick: true }));
  const settled = seeded(567, () => resumeMatch(chosen));
  expect(settled.report!.detail!.timeline).toContainEqual(expect.objectContaining(event));
});

it('skips a player at the actual injury and red card and keeps the appointment for the next match', () => {
  for (const [seed, minute, plus] of [[48, 67, 0], [122, 90, 2]]) {
    const state = reopen(match(setKickOrder(start(), job, ids), seed));
    const live = state.live!;
    const on = (m: number, p: number) => state.squad.filter(x => live.onPitch.includes(x.id) && !liveGoneIds(live, m, p).has(x.id));
    expect(kickTaker(state.setPieces, job, on(plus ? minute : minute - 1, Math.max(0, plus - 1)))?.id).toBe(ids[0]);
    expect(kickTaker(state.setPieces, job, on(minute, plus))?.id).toBe(ids[1]);
    expect(state.setPieces!.kickOrders?.[job]).toEqual(ids);
  }
});

it('preserves the earlier corner when a new right taker takes over on the next restart', () => {
  const base = setSetPiece(setSetPiece(start(), 'cornersLeft', ids[1])!, 'cornersRight', ids[2])!;
  const active = match(setKickOrder(base, 'cornersRight', [ids[1], ids[0]]), 1);
  const bench = benchFor(active, ids[2]).find(p => !p.onLoan && p.position !== 'GK')!;
  const changed = reopen(seeded(901, () => changeLive(active, 51, { kind: 'sub', outId: ids[2], inId: bench.id }))!);
  const corners = changed.live!.h2Play!.filter(e => e.side === 'me' && e.kind === 'corner');
  expect(corners[0]).toMatchObject({ minute: 51, who: 'Igor Thiago', flank: 'left' });
  expect(corners.some(e => e.flank === 'right' && e.minute > 51 && e.who === 'Igor Thiago')).toBe(true);
  expect(changed.live!.onPitch).not.toContain(ids[2]);
});
