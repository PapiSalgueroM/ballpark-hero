// @vitest-environment node
import { afterEach, expect, it } from 'vitest';
import { competitionMinutes, competitionStarts, minutesOnPitch, nextMinutes, nextStarts } from '@/lib/clubManagerMinutes';
import { startCareer, playNextEntry, loadCareer, markLiveMinute, changeLive, benchFor, startSecondHalf,
  resumeMatch, type CMPlayer, type LiveMatch } from '@/lib/clubManager';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { keyedRng } from '@/lib/keyedRng';

const old = Math.random;
afterEach(() => { Math.random = old; });
const sub = (offId: string, onId: string, minute: number, plus?: number) =>
  ({ offId, onId, off: offId, on: onId, minute, ...(plus ? { plus } : {}) });
const tie = { startXi: ['keeper', 'a', 'b', 'c', 'd'], et: { from: 90, to: 120 },
  h2Cards: [{ id: 'keeper', name: 'Keeper', kind: 'red', minute: 89 }],
  subs: [sub('a','e',46), sub('b','f',90), { ...sub('c','g',95), stop: true }, sub('g','h',105)] } as LiveMatch;

it('credits actual minutes, with two free intervals, a dismissal and a sub who came off', () => {
  const minutes = minutesOnPitch(tie, true);
  expect(Object.fromEntries(minutes)).toEqual({ keeper: 89, a: 45, b: 90, c: 94, d: 120, e: 75, f: 30, g: 11, h: 15 });
  expect([...minutes.values()].reduce((n, m) => n + m, 0)).toBe(120 * 5 - 31);
});

it('stops at a forced exit and credits neither overlapping minutes nor the added-time board', () => {
  const minutes = minutesOnPitch({ ...tie, et: undefined, subs: [sub('a','e',45,2), sub('b','f',90,1)],
    h1Injuries: [{ name: 'D', id: 'd', minute: 18, weeks: 3 }],
    h2Injuries: [{ name: 'E', id: 'e', minute: 53, weeks: 2 }] }, false);
  expect(Object.fromEntries(minutes)).toEqual({ keeper: 89, a: 45, b: 90, c: 90, d: 18, e: 8, f: 0 });
  const again = minutesOnPitch({ ...tie, subs: [sub('a','e',75), sub('e','f',75)] }, true);
  expect(again.get('e')).toBe(0);
  expect(again.get('a')! + again.get('f')!).toBe(120);
});

it('leaves a partial record unknown without treating it as zero or multiplying appearances by 90', () => {
  const p = { apps: 3, comp: { cup: { apps: 1, minutes: 15 }, league: { apps: 2 } } } as CMPlayer;
  expect(competitionMinutes(p, 'cup')).toBe(15);
  expect(competitionMinutes(p, 'league')).toBeNull();
  expect(competitionMinutes(p, 'all')).toBeNull();
  expect(nextMinutes(p.comp!.league!, 90)).toBeUndefined();
  p.comp!.league!.minutes = 134;
  expect(competitionMinutes(p, 'all')).toBe(149);
  expect(nextMinutes(p.comp!.league!, 45)).toBe(179);
  p.apps = 4;
  expect(competitionMinutes(p, 'all')).toBeNull();
  p.comp!.league!.minutes = 241;
  expect(competitionMinutes(p, 'league')).toBeNull();
  expect(competitionMinutes(p, 'other')).toBe(0);
});

it('records a real first-half change through reload, with identical outcomes and unmodified legacy careers', () => {
  const run = (withClock: boolean) => {
    Math.random = keyedRng('minutes|arsenal');
    const options = { ...CAREER_RULES, competitionMinutes: withClock ? 1 as const : undefined };
    let s = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, options);
    for (let n = 0; !s.live && n < 5; n++) s = playNextEntry(s).state;
    const outId = s.live!.startXi[3];
    const inId = benchFor(s, outId)[0].id;
    const after = changeLive(s, 28, { kind: 'sub', inId, outId })!;
    const half = loadCareer(JSON.stringify(markLiveMinute(after,45)))!;
    const result = resumeMatch(startSecondHalf(half)!);
    const loaded = loadCareer(JSON.stringify(result.state))!;
    return { loaded, report: result.report!, outId, inId };
  };
  const updated = run(true), old = run(false);
  expect(updated.loaded.resultLog).toEqual(old.loaded.resultLog);
  expect(updated.report.detail).toEqual(old.report.detail);
  const read = (s: typeof updated, id: string) => s.loaded.squad.find(p => p.id === id)!;
  expect(updated.loaded.competitionMinutes).toBe(1);
  expect(old.loaded.competitionMinutes).toBeUndefined();
  expect(competitionMinutes(read(updated, updated.outId),'all')).toBe(27);
  expect(competitionMinutes(read(updated, updated.inId),'all')).toBe(63);
  expect(competitionMinutes(read(old, old.outId),'all')).toBeNull();
  expect(updated.loaded.squad.map(p => p.lastTen)).toEqual(old.loaded.squad.map(p => p.lastTen));
  expect(loadCareer(JSON.stringify({ ...updated.loaded, competitionMinutes: 2 }))).toBeNull();
});

it('does not invent an old start from playing time or a partial competition record', () => {
  expect(nextStarts({ apps: 0 }, false)).toBe(0);
  expect(nextStarts({ apps: 0 }, true)).toBe(1);
  expect(nextStarts({ apps: 8, starts: 4 }, true)).toBe(5);
  for (const starts of [undefined, -1, 0.5, 2, NaN]) {
    expect(nextStarts({ apps: 1, minutes: 90, starts }, false)).toBeUndefined();
  }
  const p = { apps: 4, comp: { league: { apps: 2, starts: 1 }, cup: { apps: 2, minutes: 170 } } } as CMPlayer;
  expect(competitionStarts(p, 'all')).toBeNull();
  expect(competitionStarts(p, 'league')).toBe(1);
  expect(competitionStarts(p, 'other')).toBe(0);
  p.comp!.cup!.starts = 2;
  expect(competitionStarts(p, 'all')).toBe(3);
  p.apps = 5;
  expect(competitionStarts(p, 'all')).toBeNull();
});

it('uses the actual kickoff IDs even when two players share a name and the substitute plays longer', () => {
  const run = (track: boolean) => {
    Math.random = keyedRng('minutes|arsenal');
    let s = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
      { ...CAREER_RULES, competitionStarts: track ? CAREER_RULES.competitionStarts : undefined });
    for (let n = 0; !s.live && n < 5; n++) s = playNextEntry(s).state;
    const xi = s.live!.startXi, outId = xi[3], inId = benchFor(s, outId)[0].id;
    const name = s.squad.find(p => p.id === outId)!.name;
    s.squad = s.squad.map(p => p.id === inId ? { ...p, name } : p);
    const after = changeLive(s, 28, { kind: 'sub', inId, outId })!;
    const half = loadCareer(JSON.stringify(markLiveMinute(after, 45)))!;
    const result = resumeMatch(startSecondHalf(half)!);
    const save = loadCareer(JSON.stringify(result.state))!;
    expect(save.competitionStarts).toBe(track ? 1 : undefined);
    const read = (id: string) => save.squad.find(p => p.id === id)!;
    expect(competitionMinutes(read(outId), 'all')).toBe(27);
    expect(competitionMinutes(read(inId), 'all')).toBe(63);
    expect(competitionStarts(read(inId), 'all')).toBe(track ? 0 : null);
    for (const id of xi) expect(competitionStarts(read(id), 'all')).toBe(track ? 1 : null);
    expect(loadCareer(JSON.stringify({ ...save, competitionStarts: '1' }))).toBeNull();
    return { detail: result.report!.detail, results: save.resultLog, draws: Math.random(), money: save.budget,
      players: save.squad.map(p => [p.id, p.apps, p.lastTen, p.morale, p.rating, competitionMinutes(p, 'all')]) };
  };
  expect(run(true)).toEqual(run(false));
});
