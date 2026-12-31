import { describe, expect, it } from 'vitest';
import { act, createWorld, eventContext, previewPlan, type World } from './engine';
import { emptyGarage, secondCall, teammateRecord } from './garage';
import { offers } from './market';
import { garagePreview, racing } from './racing';
import { openSlot, readWorld } from './storage';
import { teamSports } from './teamSports';

const plan = { tactic: 2, prep: 2, choice: 0 };
const compete = { type: 'compete', plan } as const;
const project = { type: 'project', index: 0 } as const;
const finish = { type: 'simulate', until: 'season', plan } as const;

describe.each(racing)('$name garage', f => {
  const start = (job: World['job'] = 'manager') => createWorld(f, job, 'Sam', f.roles[1], 1, 'garage');
  const save = (w: World) => readWorld(JSON.stringify(w), f, w.job);

  it('matches the projections, changes the second pit call and leaves the preset recoverable', () => {
    const original = start();
    const tuned = act(f, original, { type: 'setup', car: 0, index: 1 });
    const both = act(f, tuned, { type: 'setup', car: 1, index: 2 });
    const override = act(f, both, { type: 'pit', index: 1 });
    const race = act(f, override, compete);
    const weekend = garagePreview(f, { ...eventContext(override), field: [previewPlan(override, plan)!.effective, override.field[1]] });
    const cars = race.events[0].cars!;
    expect(cars.map(c => c.call)).toEqual([2, 1]);
    expect(cars.map(c => c.setup)).toEqual([1, 2]);
    expect(cars.map(c => c.attributes)).toEqual(weekend.cars.map(c => [c.pace, c.care, c.craft].map(Math.round)));
    const preset = act(f, override, { type: 'pit', index: null });
    expect(act(f, preset, compete).events[0].cars![1].call).toBe(secondCall(f.id, 2));
    expect(act(f, original, compete).events[0].cars![0].attributes[0]).toBe(cars[0].attributes[0] - 5);
    expect(save(race)).toEqual(race);
    expect(original.garage).toBeUndefined();
  });

  it('does not let a driver control the other car or use team funds for development', () => {
    const w = start('athlete');
    expect(act(f, w, { type: 'setup', car: 1, index: 1 })).toBe(w);
    expect(act(f, w, { type: 'pit', index: 0 })).toBe(w);
    expect(act(f, w, project)).toBe(w);
    const ordered = act(f, { ...w, xp: 65 }, project);
    expect(ordered.xp).toBe(0);
    expect(ordered.resources).toBe(w.resources);
    expect(ordered.garage!.project!.ready).toBe(2);
    expect(save({ ...w, garage: { ...emptyGarage(), secondCall: 0 } })).toBeNull();
  });

  it('charges once and installs both upgrades only after two completed races including quick sim', () => {
    const w = start();
    const paid = act(f, w, project);
    expect(paid.resources).toBe(w.resources - 2500);
    expect(act(f, paid, { ...project, index: 2 })).toBe(paid);
    const first = act(f, paid, compete);
    expect(first.garage!.levels[0]).toBe(0);
    const second = act(f, save(first)!, compete);
    expect(second.garage).toMatchObject({ levels: [1, 0, 0], project: null });
    expect(second.events[1].highlights.join(' ')).toContain('Both cars gain 3');
    const third = act(f, second, compete);
    const plain = act(f, { ...second, garage: undefined }, compete);
    for (const i of [0, 1]) {
      expect(third.events[2].cars![i].attributes[0]).toBe(plain.events[2].cars![i].attributes[0] + 3);
    }
    const sim = act(f, paid, { ...finish, until: 'three' });
    expect(sim.garage).toEqual(second.garage);
    expect(sim.events[2].cars![1].attributes).toEqual(third.events[2].cars![1].attributes);
  });

  it('resets setup after the season, retains completed research on renewal and leaves it behind on a move', () => {
    let w = start();
    for (let i = 0; i < 2; i++) {
      w = act(f, w, project);
      w = act(f, act(f, w, compete), compete);
    }
    expect(w.garage!.levels[0]).toBe(2);
    expect(act(f, w, project)).toBe(w);
    w = act(f, w, { type: 'setup', car: 1, index: 1 });
    const done = act(f, w, finish);
    const late = { ...done, events: done.events.slice(0, -2) };
    expect(act(f, late, { ...project, index: 1 })).toBe(late);
    expect(act(f, done, { type: 'pit', index: 0 })).toBe(done);
    const renew = { type: 'renew', index: 0 } as const;
    const next = act(f, done, renew);
    expect(next.garage).toEqual({ ...emptyGarage(), levels: [1, 0, 0] });
    const moved = act(f, done, { ...renew, destination: offers(done)[0].index });
    expect(moved.garage).toBeUndefined();
    expect(moved.history[0].entries[1].name).toEqual(done.field[1].name);
    expect(save(moved)).toEqual(moved);
  });

  it('keeps the race ledger independent of reseeding and does not invent new data on old saves', () => {
    const w = act(f, start(), finish);
    const stats = teammateRecord(w.events);
    expect(stats.count).toBe(f.calendar.length);
    const [a, b] = stats.drivers;
    expect(a.qualifiedAhead + b.qualifiedAhead).toBe(stats.count);
    expect(a.classifiedAhead + b.classifiedAhead).toBe(stats.count);
    expect(a.wins).toBe(w.field[0].wins);
    expect(a.points + b.points).toBe(w.events.reduce((sum, e) =>
      sum + Number(e.stats.find(s => s.label === 'Both cars')!.value.split(' ')[0]), 0));
    const old = act(f, start(), compete);
    delete old.events[0].cars;
    expect(save(old)).toEqual(old);
    expect(teammateRecord(act(f, old, compete).events).count).toBe(1);
  });

  it('reopens a compressed twelve-season career with every weekend intact', () => {
    let w = start();
    for (let year = 1; year <= 12; year++) {
      w = act(f, w, { type: 'setup', car: 1, index: 2 });
      w = act(f, w, { type: 'pit', index: year % 3 });
      w = act(f, w, { ...project, index: year % 3 });
      w = act(f, w, finish);
      expect(w.history).toHaveLength(year);
      if (year < 12) w = act(f, w, { type: 'renew', index: 0 });
    }
    const slot = openSlot(f, w.job);
    expect(slot.write(w)).toBe('written');
    expect(localStorage.getItem(slot.key)?.startsWith('lz1:')).toBe(true);
    const restored = openSlot(f, w.job).initial!;
    expect(restored).toEqual(w);
    for (const year of restored.history) {
      expect(teammateRecord(year.events).count).toBe(f.calendar.length);
    }
    localStorage.clear();
  }, 20000);

  it('rejects invalid requests, insufficient budget and malformed slots', () => {
    const w = start();
    const poor = { ...w, resources: 2499 };
    expect(act(f, poor, project)).toBe(poor);
    expect(act(f, w, { type: 'pit', index: 3 })).toBe(w);
    expect(act(f, w, { type: 'setup', car: 2, index: 1 })).toBe(w);
    expect(act(f, w, { ...project, index: -1 })).toBe(w);
    const pending = act(f, w, project);
    pending.garage!.project!.ready = 10;
    expect(save(pending)).toBeNull();
    const after = act(f, w, compete);
    after.events[0].cars![0].setup = 3;
    expect(save(after)).toBeNull();
  });
});

it('keeps garage actions out of team sports', () => {
  const f = teamSports[0];
  const w = createWorld(f, 'manager', 'Sam', f.roles[0], 0, 'garage');
  expect(act(f, w, project)).toBe(w);
  expect(readWorld(JSON.stringify({ ...w, garage: emptyGarage() }), f, w.job)).toBeNull();
});
