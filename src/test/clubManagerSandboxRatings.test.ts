import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  loadCareer, marketForScreen, matchOvr, oppRosterFor, playerFormImpact, playNextEntry,
  refreshWorldRoster, startCareer, trimCareer, worldRatingProgress, type CareerState,
} from '@/lib/clubManager';
import { playerCardOf } from '@/lib/clubManagerCards';
import { editSandbox, sandboxRoster } from '@/lib/clubManagerSandbox';
import { postsScore } from '@/lib/clubManagerStart';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const villa = 'Aston Villa';
const player = 'Ian Maatsen';
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
let opening: CareerState;
let afterTwo: CareerState;
let midseason: CareerState;
beforeAll(() => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('villa-edit-window'));
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  try {
    const start = startCareer('Brighton', 'now', undefined, undefined, undefined, undefined, {
      inSeasonRatings: true, worldRatingTiming: true,
    });
    opening = editSandbox({ ...start, worldRatingSeason: start.season }, { kind: 'enable' })!;
    let s = opening;
    for (let i = 0; i < 70 && worldRatingProgress(s) < 0.65; i++) {
      s = playNextEntry(s, { skipHalftime: true }).state;
      if (worldRatingProgress(s) === 2 / 38) afterTwo = s;
    }
    midseason = s;
    expect(worldRatingProgress(afterTwo)).toBe(2 / 38);
    expect(worldRatingProgress(midseason)).toBeGreaterThanOrEqual(0.65);
  } finally { random.mockRestore(); clock.mockRestore(); }
}, 30000);
afterEach(() => { vi.restoreAllMocks(); });

function rate(s: CareerState, overall: number) {
  const id = sandboxRoster(s, villa).find(x => x.player.name === player)!.id;
  return editSandbox(s, { kind: 'rate', club: villa, id, overall })!;
}

function check(s: CareerState, expected: number, name = player) {
  const matches = sandboxRoster(s, villa).filter(x => x.player.name === name);
  expect(matches).toHaveLength(1);
  const p = matches[0].player;
  expect(p.rating).toBe(expected);
  expect(oppRosterFor(s, villa).find(p => p.n === name)?.r).toBe(expected);
  expect(marketForScreen(s).find(p => p.name === name && p.club === villa)?.rating).toBe(expected);
  expect(playerCardOf(s, { k: 'man', club: villa, pos: p.position, name })?.rating).toBe(expected);
  expect(postsScore(s)).toBe(false);
}

it('keeps a 1 OVR at Villa after two league games and on reload without replaying earlier development', () => {
  const before = JSON.stringify(afterTwo);
  const edited = rate(afterTwo, 1);
  check(edited, 1);
  check(reload(edited), 1);
  const entry = worldRosterView(edited)!.records.find(r => r.player.name === player)!;
  expect(entry.player.worldRatingStart).toEqual([2026, 2 / 38]);
  expect(entry.player.worldRatingForecast).toBeUndefined();
  expect(JSON.stringify(afterTwo)).toBe(before);
});

it('honours edits across the slider and rejects numbers outside the editor range', () => {
  let state = midseason;
  for (const n of [99, 78, 40, 39, 2, 1]) {
    state = reload(rate(state, n));
    check(state, n);
  }
  for (const n of [0, 1.2, 100, NaN]) expect(rate(state, n)).toBeNull();
  expect(rate({ ...state, sandbox: undefined }, 72)).toBeNull();
});

it('does not promote a created player to 40 on the squad desk or over the summer', () => {
  const name = 'Noel Fairway';
  const fresh = editSandbox(midseason, { kind: 'create', club: villa, name, position: 'CB', age: 23, overall: 1 })!;
  check(reload(fresh), 1, name);
  const refreshed = refreshWorldRoster({ ...fresh, season: 2 });
  const next = worldRosterView(refreshed)!.records.find(r => r.player.name === name)!;
  expect(next.player.age).toBe(24);
  expect(next.player.rating).toBeGreaterThanOrEqual(1);
  expect(next.player.rating).toBeLessThanOrEqual(5);
  expect(next.player.worldRatingStart).toBeUndefined();
});

it('reads the same base and match overall at the manager’s club before form applies', () => {
  const man = opening.squad.find(p => !p.onLoan)!;
  const state = reload(editSandbox(opening, { kind: 'rate', club: opening.clubName, id: man.id, overall: 1 })!);
  const p = state.squad.find(x => x.id === man.id)!;
  expect(playerFormImpact(p).matchOvr).toBe(1);
  expect(matchOvr({ ...p, recentGrades: [53, 46, 51] })).toBe(1);
  expect(matchOvr({ ...p, recentGrades: [99, 98, 100] })).toBe(3);
  expect(matchOvr({ ...p, rating: 40, recentGrades: [53, 46, 51] })).toBe(40);
  expect(matchOvr({ ...p, rating: 99, recentGrades: [99, 98, 100] })).toBe(99);
});
