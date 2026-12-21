import { describe, expect, it } from 'vitest';
import { act, createWorld, type Plan, type World } from './engine';
import { teamSports } from './teamSports';
import { readWorld } from './storage';
import { activeCareers } from './resume';
import { backupFile, readBackup } from './portable';
import { formats } from './catalog';

const open = (w: World, plan: Plan) => ({ type: 'playHalf', season: w.season, round: w.events.length, plan } as const);
const close = (w: World, tactic: number, unit?: string) => ({ type: 'finishMatch', season: w.season, round: w.events.length, tactic, unit } as const);
const standard = { tactic: 0, prep: 2, choice: 1 };

for (const f of teamSports) for (const job of ['athlete', 'manager'] as const) describe(f.id + ' ' + job + ' halftime', () => {
  const create = (n: number) => createWorld(f, job, 'Jay', f.roles[n % f.roles.length], n % 3, 'split-' + n);
  const load = (w: World) => readWorld(JSON.stringify(w), f, job);
  it('replays the opening, then settles exactly once with the original team and career totals', () => {
    let w = create(0);
    const locations = new Set<boolean>();
    for (let i = 0; i < f.calendar.length; i++) {
      const plan = { ...standard, tactic: i % 3, unit: job === 'manager' ? f.roles[i % f.roles.length] : undefined };
      const continuous = act(f, w, { type: 'compete', plan });
      const raw = JSON.stringify(w);
      const middle = act(f, w, open(w, plan));
      expect(JSON.stringify(w)).toBe(raw);
      const { live, ...held } = middle;
      expect(held).toEqual(w);
      const half = live!.halftime!;
      locations.add(half.home);
      expect(half.scores.at(-1)).toEqual([half.us, half.them]);
      expect(half.stats.length).toBeGreaterThan(2);
      expect(half.opposition.length).toBeGreaterThan(2);
      expect(live).not.toHaveProperty('results');
      const reloaded = load(middle)!;
      expect(reloaded).toEqual(middle);
      const call = close(w, plan.tactic);
      const full = act(f, reloaded, call);
      expect(full.events.at(-1)!.halves?.interval).toEqual(half);
      const restored = load(full)!;
      expect(restored).toEqual(full);
      // A split game has an extra report. Every other field must match.
      const withoutReport = structuredClone(restored);
      delete withoutReport.events[i].halves;
      if (withoutReport.history.length) delete withoutReport.history[0].events[i].halves;
      expect(withoutReport).toEqual(continuous);
      expect(act(f, full, call)).toBe(full);
      w = restored;
    }
    expect(locations.size).toBe(2);
    expect(w.history[0].events).toEqual(w.events);
  });
  it('changes second-half play without altering the first half or simulating different league fixtures', () => {
    let changed = 0;
    for (let i = 0; i < 20; i++) {
      const w = create(i);
      const middle = act(f, w, open(w, standard));
      const unit = job === 'manager' ? f.roles[(i + 1) % f.roles.length] : undefined;
      const a = act(f, middle, close(w, 1, unit)), b = act(f, middle, close(w, 2));
      const first = a.events[0], second = b.events[0];
      expect(first.halves?.interval).toEqual(second.halves?.interval);
      expect(first.halves?.restart.role).toBe(unit ?? w.role);
      expect(load(a)).toEqual(a);
      if (first.marks[0] !== second.marks[0]) changed++;
      for (const p of a.field.slice(1)) if (p.team !== first.halves!.interval.rival) expect(p).toEqual(b.field[p.id]);
    }
    expect(changed).toBeGreaterThan(10);
  });
  it('locks the live game, survives a portable backup and rejects invalid halftime saves', async () => {
    const w = create(1);
    const begin = open(w, standard);
    expect(act(f, w, { ...begin, round: 1 })).toBe(w);
    expect(act(f, w, { ...begin, plan: { ...standard, tactic: -1 } })).toBe(w);
    const middle = act(f, w, begin);
    for (const action of [begin, close(w, 4), close(w, 0, job === 'athlete' ? w.role : 'bogus'),
      { ...close(w, 1), season: 2 }, { type: 'compete', plan: standard }, { type: 'simulate', plan: standard, until: 'season' },
      { type: 'improve', index: 0 }, { type: 'staff', index: 0 }, { type: 'book', service: 'rest', season: 1, round: 0 }] as const) {
      expect(act(f, middle, action)).toBe(middle);
    }
    const restored = await readBackup(backupFile(middle), f, job);
    expect(restored).toEqual(middle);
    const next = activeCareers({ getItem: () => JSON.stringify(restored) });
    expect(next).toHaveLength(1);
    expect(next[0].next).toContain('Halftime');
    const broken = structuredClone(middle);
    broken.live!.halftime!.us++;
    expect(load(broken)).toBeNull();
    expect(act(f, broken, close(w, 2))).toBe(broken);
    const done = act(f, middle, close(w, 1));
    done.events[0].halves!.restart.tactic = -1;
    expect(load(done)).toBeNull();
  });
});

it('keeps racing and individual competitions on their own rules', () => {
  for (const f of formats.filter(format => !teamSports.includes(format))) {
    const w = createWorld(f, 'athlete', 'Jay', f.roles[0], 1, 'other');
    expect(act(f, w, open(w, standard))).toBe(w);
    expect(act(f, w, close(w, 0))).toBe(w);
  }
});
