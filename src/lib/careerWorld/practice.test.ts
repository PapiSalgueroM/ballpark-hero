import { describe, expect, it, vi } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, endOfSeason, prepareEvent, type World } from './engine';
import { PRACTICE_RUNS, practiceTrials } from './practice';
import { readWorld } from './storage';
import type { SportFormat } from './format';

const setup = { prep: 0, choice: 1 };
const plan = { ...setup, tactic: 0 };
const play = { type: 'compete', plan } as const;
const jobs = formats.flatMap(f => (['manager', 'athlete'] as const).map(job => ({ f, sport: f.id, job })));

function compare(f: SportFormat, w: World) {
  const trials = practiceTrials(f, w, setup);
  let row = trials.next();
  while (!row.done) row = trials.next();
  return row.value;
}

describe.each(jobs)('$sport $job practice', ({ f, job }) => {
  it('compares all three tactics on fresh draws, keeps the next result intact and survives a reload', () => {
    const fresh = createWorld(f, job, 'Test', f.roles[0], 0, 'test-' + f.id + job);
    const w = act(f, fresh, { type: 'book', service: 'community', season: 1, round: 0 });
    const before = JSON.stringify(w);
    const actual = act(f, w, play);
    const rows = compare(f, w)!;
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(compare(f, readWorld(before, f, job)!));
    expect(JSON.stringify(w)).toBe(before);
    expect(act(f, w, play)).toEqual(actual);
    rows.forEach((row, tactic) => {
      expect(row.name).toBe(f.plans[job][tactic].name);
      expect(row.rating).toBe(prepareEvent(f, w, { ...setup, tactic })!.quote.effective.rating);
      expect(row.upper).toBeGreaterThanOrEqual(row.lower);
      expect(row.performance).toBeGreaterThanOrEqual(0);
      expect(row.performance).toBeLessThanOrEqual(100);
      for (const n of [row.wins, row.bonuses]) {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(PRACTICE_RUNS);
      }
      expect(row.points).toBeGreaterThanOrEqual(0);
      if ((f.id === 'f1' || f.id === 'nascar') && job === 'manager') expect(row.partnerPoints).toBeGreaterThan(0);
    });
  });
});

it('pairs each tactic on the same stream, uses the negotiated bonus threshold and excludes playoff reseeding', () => {
  const f = formats.find(format => format.id === 'nascar')!;
  const w = createWorld(f, 'manager', 'Lou', f.roles[0], 0, 'grid');
  const signed = act(f, w, { type: 'negotiate', season: 1, option: 'form', ask: 1 });
  const streams = [[], [], []] as number[][];
  const probe: SportFormat = { ...f, play: ctx => {
    streams[ctx.tactic].push(ctx.rng());
    return { results: [{ id: 0, win: true, points: 2100, eventPoints: 55, mark: 'P1' },
      { id: 1, win: false, points: 1900, eventPoints: 30, mark: 'P2' }],
      performance: [65, 67, 68][ctx.tactic], headline: 'Test', detail: '', highlights: [], stats: [] };
  } };
  const result = compare(probe, signed)!;
  expect(streams[0]).toEqual(streams[1]);
  expect(streams[1]).toEqual(streams[2]);
  expect(new Set(streams[0]).size).toBe(PRACTICE_RUNS);
  expect(result.map(r => r.bonuses)).toEqual([0, 0, PRACTICE_RUNS]);
  expect(result[0]).toMatchObject({ partnerPoints: 30, points: 55, wins: PRACTICE_RUNS });
});

it('rejects live, finished, retired and invalid plans without playing a trial', () => {
  const f = formats.find(format => format.id === 'golf')!;
  const w = createWorld(f, 'manager', 'Alex', f.roles[0], 0, 'test');
  const live = act(f, w, { type: 'beginTour', season: 1, round: 0, plan });
  const spy = { ...f, play: vi.fn(f.play) };
  expect(live.live).toBeDefined();
  expect(compare(spy, live)).toBeNull();
  expect(compare(spy, { ...w, retired: true })).toBeNull();
  expect(practiceTrials(spy, w, { ...setup, unit: 'invalid' }).next().value).toBeNull();
  expect(practiceTrials(spy, { ...w, resources: 0 }, { ...setup, prep: 3 }).next().value).toBeNull();
  let done = w;
  while (!endOfSeason(f, done)) done = act(f, done, play);
  expect(compare(spy, done)).toBeNull();
  expect(spy.play).not.toHaveBeenCalled();
});
