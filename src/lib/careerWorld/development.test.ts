import { describe, expect, it } from 'vitest';
import { formats } from './catalog';
import { candidate, mentoring } from './development';
import { act, createWorld, endOfSeason, previewPlan, type World } from './engine';
import { readWorld } from './storage';

const circuits = formats.flatMap(f => (['athlete', 'manager'] as const).map(job => ({ f, sport: f.id, job })));
const strategy = { type: 'specialize', season: 1, index: 1, path: 'strategy' } as const;
const resilience = { ...strategy, path: 'resilience' } as const;
const plan = { tactic: 1, prep: 0, choice: 1 };

describe.each(circuits)('$sport · $job development', ({ f, job }) => {
  const start = () => createWorld(f, job, 'Jamie Ellis', f.roles[0], 0, 'development');
  const load = (w: World) => readWorld(JSON.stringify(w), f, job);
  function train() {
    const first = act(f, { ...start(), xp: 500 }, { type: 'improve', index: 1 });
    expect(act(f, first, strategy)).toBe(first);
    return act(f, first, { type: 'improve', index: 1 });
  }
  it('locks one focus and awards the actual capped gain before peak spending', () => {
    const base = train();
    const w = act(f, base, strategy);
    expect(load(w)).toEqual(w);
    expect(act(f, w, resilience)).toBe(w);
    expect(act(f, base, { ...strategy, season: 2 })).toBe(base);
    expect(act(f, base, { ...strategy, index: 3 })).toBe(base);
    expect(previewPlan(w, plan)?.focusGain).toBe(4);
    expect(previewPlan(w, { ...plan, tactic: 0 })?.focusGain).toBe(0);
    const final = act(f, w, { type: 'improve', index: 1 });
    expect(previewPlan(final, plan)?.focusGain).toBe(6);
    const capped = { ...final, xp: 200, field: final.field.map(p => ({ ...p, skills: [90, 99, 90] as [number, number, number] })) };
    expect(previewPlan(capped, { ...plan, peak: 1 })).toMatchObject({ focusGain: 0, peak: null });
    expect(load({ ...start(), focus: { index: 1, path: 'strategy' } })).toBeNull();
    expect(load({ ...w, hiredAt: 0 })).toBeNull();
    expect(load({ ...w, focus: { index: -1, path: 'strategy' } })).toBeNull();
  });
  it('uses post-preparation energy for resilience and recovery', () => {
    const w = act(f, train(), resilience);
    expect(previewPlan(w, { ...plan, prep: 2 })!.focusGain).toBe(0);
    expect(previewPlan({ ...w, recovery: 1 }, plan)!.focusGain).toBe(5);
    const tired = { ...w, energy: 38 };
    const healthyRisk = previewPlan({ ...tired, focus: undefined }, plan)!.risk;
    expect(healthyRisk).toBeGreaterThan(0);
    expect(previewPlan(tired, plan)).toMatchObject({ risk: Math.ceil(healthyRisk / 2), focusGain: 5 });
  });
  it('credits matching sessions once, persists them and clears season benefits on renewal', () => {
    const candidates = [0, 1, 2].map(index => candidate(start(), index));
    expect(new Set(candidates.map(c => c.name))).toHaveLength(3);
    expect(new Set(candidates.map(c => c.prep))).toHaveLength(3);
    const index = candidates.findIndex(c => c.prep === 0);
    const base = act(f, train(), strategy);
    const hired = act(f, base, { type: 'staff', index });
    expect(previewPlan(hired, plan)!.xp - previewPlan(base, plan)!.xp).toBe(8);
    expect(previewPlan(hired, { ...plan, prep: 1 })!.mentor?.active).toBe(false);
    const old = { ...hired, hiredAt: undefined };
    expect(previewPlan(load(old)!, plan)?.mentor).toBeNull();
    let w = hired;
    for (let n = 0; n < 3; n++) {
      expect(mentoring(w, 0)?.sessions).toBe(n);
      expect(previewPlan(w, plan)!.staffGain).toBe(n === 2 ? 2 : 0);
      const played = act(f, w, { type: 'compete', plan });
      expect(played.events[n].highlights.join(' ')).toContain(candidates[index].name);
      w = load(played)!;
    }
    expect(load({ ...w, hiredAt: 1 })).toBeNull();
    for (let r = w.events.length; r < f.calendar.length; r++) {
      w = act(f, w, { type: 'compete', plan: { ...plan, prep: 2 } });
    }
    expect(endOfSeason(f, w)).toBe(true);
    const next = load(act(f, w, { type: 'renew', index: 0 }))!;
    expect(next.season).toBe(2);
    expect(next.staff).toBeNull();
    expect(next.focus).toBeUndefined();
    expect(next.hiredAt).toBeUndefined();
    expect(next.levels[1]).toBe(2);
    expect(act(f, next, strategy)).toBe(next);
    expect(act(f, next, { ...resilience, season: 2 }).focus?.path).toBe('resilience');
  });
});
