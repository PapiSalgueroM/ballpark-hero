import { afterEach, describe, expect, it } from 'vitest';
import { formats, careers } from './catalog';
import { act, contracts, createWorld, eventContext, PEAK_COST, previewPlan } from './engine';
import type { Discipline } from './format';
import { offers } from './market';
import { openSlot, readWorld } from './storage';
import { ALL_GAMES } from '@/data/gameRegistry';

const format = (sport: Discipline) => formats.find(f => f.id === sport)!;
const plan = { prep: 2, tactic: 0, choice: 0 };
const finish = { type: 'simulate', plan, until: 'season' } as const;
afterEach(() => localStorage.clear());

describe('Career Hub decisions and results', () => {
  it('has an athlete and management destination for every directory card', () => {
    for (const item of careers) {
      if (item.id) expect(format(item.id)).toBeDefined();
      else expect(item.athlete && item.manager).toBeTruthy();
      for (const path of [item.athlete, item.manager]) {
        if (path) expect(ALL_GAMES.some(g => g.path === path), path).toBe(true);
      }
    }
  });

  it('keeps a changed manager unit through a sim, then applies a move and deal exactly once', () => {
    const f = format('cfb');
    const first = createWorld(f, 'manager', 'Jordan', 'Quarterback', 1, 'coach', 3);
    const three = act(f, first, { type: 'simulate', plan: { ...plan, unit: 'Cornerback' }, until: 'three' });
    expect(three.events.map(e => e.automatic)).toEqual([false, true, true]);
    expect(three.events.every(e => e.role === 'Cornerback' && e.stats.some(s => s.label === 'Forced incompletions'))).toBe(true);
    expect(three.events.slice(1).every(e => e.cash >= e.income)).toBe(true);
    expect(act(f, three, { type: 'compete', plan: { ...plan, unit: 'Invalid' } })).toBe(three);
    const final = { ...act(f, three, finish), trust: 70 };
    const offer = offers(final).find(o => o.fee < 0)!;
    expect(offer).toBeDefined();
    const renew = { type: 'renew', index: 0, destination: offer.index } as const;
    expect(act(f, final, { ...renew, index: 2 })).toBe(final);
    expect(act(f, final, { ...renew, destination: -1 })).toBe(final);
    const next = act(f, final, renew);
    expect(next.field[0].team).toBe(offer.team);
    expect(next.resources).toBe(final.resources - offer.fee + contracts(final)[0].upfront);
    expect(next.history[0].entries[0].team).toBe(first.field[0].team);
    expect(next.history[0].events).toEqual(final.events);
    expect(act(f, next, renew)).toBe(next);
    expect(readWorld(JSON.stringify(next), f, 'manager')).toEqual(next);
  });

  it('never charges for a peak at the cap, and debits one useful peak per run', () => {
    const f = format('tennis');
    const w = createWorld(f, 'athlete', 'Peak', f.roles[0], 0, 'peak');
    w.levels = [3, 3, 0];
    w.field[0].skills = [89, 79, 70];
    w.staff = 0;
    w.xp = 500;
    const prepared = { ...plan, prep: 3, choice: 1 };
    expect(previewPlan(w, prepared)!.effective.skills[0]).toBe(99);
    const noPeak = act(f, w, { ...finish, plan: prepared });
    expect(act(f, w, { ...finish, plan: { ...prepared, peak: 0 } })).toEqual(noPeak);
    const used = act(f, w, { ...finish, plan: { ...prepared, peak: 1 } });
    expect(used.events.filter(e => e.peak)).toHaveLength(1);
    const opening = used.events[0];
    expect(opening.earned).toBe(previewPlan(w, prepared)!.xp + 12 + Math.round(opening.performance / 5) - PEAK_COST);
    expect(used.xp).toBe(w.xp + used.events.reduce((xp, e) => xp + e.earned, 0));
  });

  it('draws tennis opponents by pre-training ratings after changing the starting academy', () => {
    const f = format('tennis');
    const w = createWorld(f, 'athlete', 'Lee', f.roles[0], 0, 'draw', 1);
    const rival = [...w.field].sort((a, b) => b.rating - a.rating)[0];
    expect(rival.name).toBe('Milos Arven');
    expect(f.preview(eventContext(w))).toContain(rival.name);
    const played = act(f, w, { type: 'compete', plan: { ...plan, prep: 3 } });
    expect(played.events[0].highlights[0]).toContain(rival.name);
  });

  it('counts only defensive involvement and records scoring kicks as disposals', () => {
    const cfb = format('cfb');
    for (const role of ['Linebacker', 'Cornerback']) {
      const w = createWorld(cfb, 'athlete', 'Sam', role, 0, 'smoke');
      const year = act(cfb, w, finish);
      const rows = year.events.map(e => Object.fromEntries(e.stats.map(s => [s.label, Number(s.value)])));
      expect(rows.every(r => r['Defensive involvements'] >= r.Tackles)).toBe(true);
      expect(rows.reduce((sum, r) => sum + r['Defensive involvements'], 0) / rows.length).toBeLessThan(30);
    }
    const afl = format('afl');
    const forward = createWorld(afl, 'athlete', 'Sam', 'Key forward', 0, 'roll31');
    const season = act(afl, forward, { ...finish, plan: { ...plan, tactic: 2 } });
    for (const e of season.events) {
      const s = Object.fromEntries(e.stats.map(item => [item.label, Number(item.value)]));
      expect(s.Disposals).toBeGreaterThanOrEqual(s.Goals + s.Behinds);
    }
  });

  it('uses distinct MMA divisions with a full seven-opponent round robin', () => {
    const f = format('mma');
    const opponents = new Set<string>();
    for (const role of f.roles) {
      const w = createWorld(f, 'athlete', 'Jordan', role, 0, 'league');
      const year = act(f, w, finish);
      expect(year.field.reduce((sum, fighter) => sum + fighter.wins, 0)).toBe(28);
      for (const rival of w.field.slice(1)) {
        expect(year.events.filter(e => e.headline.includes(rival.name))).toHaveLength(1);
        opponents.add(rival.name);
      }
    }
    expect(opponents.size).toBe(21);
  });

  it('compresses long careers and preserves race teams and every result on reload', () => {
    const f = format('nascar');
    let w = createWorld(f, 'manager', 'Casey', f.roles[0], 0, 'long schedule', 2);
    for (let i = 0; i < 3; i++) {
      if (i) w = act(f, w, { type: 'renew', index: 0 });
      w = act(f, w, finish);
    }
    expect(w.field[0].team).toBe(w.field[1].team);
    expect(w.history).toHaveLength(3);
    const slot = openSlot(f, 'manager');
    expect(slot.write(w)).toBe('written');
    const stored = localStorage.getItem(slot.key)!;
    expect(stored.startsWith('lz1:')).toBe(true);
    expect(stored.length).toBeLessThan(JSON.stringify(w).length / 2);
    expect(openSlot(f, 'manager').initial).toEqual(w);
    expect(readWorld(stored.slice(0, 300), f, 'manager')).toBeNull();
  });
});
