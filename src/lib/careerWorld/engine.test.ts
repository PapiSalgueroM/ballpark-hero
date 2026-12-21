import { afterEach, describe, expect, it, vi } from 'vitest';
import { formats } from './catalog';
import {
  act, contracts, createWorld, endOfSeason, previewPlan, seasonLimit, STAFF_FEE, skillCost, standings,
  type Action, type Plan, type World,
} from './engine';
import type { Discipline, Job, SportFormat } from './format';
import { openSlot, readWorld, saveKey } from './storage';

const jobs = ['athlete', 'manager'] as const;
const cases = formats.flatMap(format => jobs.map(job => ({ format, id: format.id, job })));

function named(id: Discipline): SportFormat {
  const format = formats.find(item => item.id === id);
  if (!format) throw new Error(`Missing format: ${id}`);
  return format;
}

function start(format: SportFormat, job: Job) {
  return createWorld(format, job, '  Avery Test  ', format.roles[0], 1, `world-test|${format.id}|${job}`);
}

function reload(format: SportFormat, source: World): World {
  const raw = JSON.stringify(source);
  const value = readWorld(raw, format, source.job);
  if (!value) throw new Error(`${format.id} ${source.job} season ${source.season} after ${source.events.length} events did not load`);
  expect(JSON.stringify(value)).toBe(raw);
  return value;
}

function apply(format: SportFormat, world: World, action: Action) {
  const bytes = JSON.stringify(world);
  const changed = act(format, world, action);
  expect(JSON.stringify(world)).toBe(bytes);
  expect(changed).not.toBe(world);
  return reload(format, changed);
}

function complete(format: SportFormat, current: World, detailed = false): World {
  let world = current;
  while (!endOfSeason(format, world)) {
    const count = world.events.length;
    const diverse: Plan = { tactic: count % 3, prep: count % 4, choice: count % 2 };
    const plan = (previewPlan(world, diverse)?.cost ?? 0) + world.resources >= 0
      ? diverse : { tactic: 0, prep: 2, choice: previewPlan(world, { tactic: 0, prep: 2, choice: 0 })!.cost < 0 ? 1 : 0 };
    const quote = previewPlan(world, plan)!;
    const previous = world;
    world = apply(format, world, { type: 'compete', plan });
    if (detailed) {
      const receipt = world.events[count];
      const deal = contracts(previous)[previous.contract];
      expect(receipt.marks).toHaveLength(format.field.length);
      expect(receipt.stats.length).toBeGreaterThan(0);
      expect(receipt.performance).toBeGreaterThanOrEqual(0);
      expect(receipt.performance).toBeLessThanOrEqual(100);
      expect(receipt.cash).toBe(quote.cost + deal.base + (receipt.performance >= deal.target ? deal.bonus : 0));
      expect(receipt.earned).toBe(quote.xp + 12 + Math.round(receipt.performance / 5));
      expect(world.xp).toBe(previous.xp + receipt.earned);
      expect(world.resources).toBe(previous.resources + receipt.cash);
      const table = standings(format, world);
      expect(receipt.rank).toBe(table.findIndex(row => row.id === 0) + 1);
      expect(receipt.points).toBe(world.field[0].points);
      expect(world.field.every(row => row.starts <= count + 1 && row.wins <= row.starts)).toBe(true);
      expect(world.events.slice(0, count)).toEqual(previous.events);
    }
  }
  return world;
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Career World athlete and manager seasons', () => {
  it('covers the ten formats for both seats', () => {
    expect(new Set(formats.map(format => format.id))).toEqual(new Set<Discipline>([
      'cfb', 'cbb', 'afl', 'nrl', 'f1', 'nascar', 'tennis', 'golf', 'athletics', 'mma',
    ]));
    expect(cases).toHaveLength(20);
  });

  it.each(cases)('$id $job plays, saves, renews and finishes two seasons', ({ format, job }) => {
    const initial = reload(format, start(format, job));
    expect(initial).toMatchObject({ name: 'Avery Test', season: 1, levels: [0, 0, 0], xp: 0, resources: 8000 });
    expect(initial.field[0].skills).toEqual([70, 80, 70]);
    expect(new Set(initial.field.map(row => row.id)).size).toBe(format.field.length);
    expect(act(format, initial, { type: 'retire' })).toBe(initial);
    expect(act(format, initial, { type: 'renew', index: 0 })).toBe(initial);

    const hired = apply(format, initial, { type: 'staff', index: 1 });
    expect(hired.resources).toBe(initial.resources - STAFF_FEE);
    expect(hired.staff).toBe(1);
    expect(act(format, hired, { type: 'staff', index: 0 })).toBe(hired);
    const firstAction = { type: 'compete', plan: { tactic: 1, prep: 1, choice: 0 } } as const;
    const first = apply(format, hired, firstAction);
    expect(act(format, reload(format, hired), firstAction)).toEqual(first);
    const second = apply(format, first, firstAction);
    const trained = apply(format, second, { type: 'improve', index: 1 });
    expect(trained.levels).toEqual([0, 1, 0]);
    expect(trained.field[0].skills).toEqual([70, 83, 70]);
    expect(trained.xp).toBe(second.xp - skillCost(0));

    const final = complete(format, trained, true);
    const table = standings(format, final);
    expect(final.history).toHaveLength(1);
    expect(final.history[0]).toMatchObject({
      season: 1, winner: table[0].name, finish: table.findIndex(row => row.id === 0) + 1,
      points: final.field[0].points, wins: final.field[0].wins, events: final.events,
      contract: contracts(final)[0].name,
    });
    expect(final.history[0].standings.map(row => row.name)).toEqual(table.map(row => row.name));
    expect(act(format, final, firstAction)).toBe(final);
    expect(act(format, final, { type: 'staff', index: 0 })).toBe(final);

    const deal = contracts(final)[0];
    const renewed = apply(format, final, { type: 'renew', index: 0 });
    expect(renewed).toMatchObject({ season: 2, events: [], levels: [0, 1, 0], xp: final.xp,
      history: final.history, energy: 95, recovery: 0, staff: null, resources: final.resources + deal.upfront,
    });
    expect(renewed.field.every(row => row.starts === 0 && row.points === 0 && row.wins === 0 && row.log.length === 0)).toBe(true);
    const secondFinal = complete(format, renewed);
    const retired = apply(format, secondFinal, { type: 'retire' });
    expect(retired).toMatchObject({ retired: true, season: 2, history: [{ season: 1 }, { season: 2 }] });
    expect(act(format, retired, { type: 'renew', index: 0 })).toBe(retired);
    expect(act(format, retired, firstAction)).toBe(retired);
  }, 20000);
});

describe('Career World action and save boundaries', () => {
  it('rejects incomplete actions, invalid setup, unaffordable plans, and malformed saves', () => {
    const f = named('cfb');
    const world = start(f, 'athlete');
    expect(() => createWorld(f, 'athlete', ' ', f.roles[0], 0, 'seed')).toThrow();
    expect(() => createWorld(f, 'athlete', 'Avery', 'unknown role', 0, 'seed')).toThrow();
    expect(() => createWorld(f, 'athlete', 'Avery', f.roles[0], -1, 'seed')).toThrow();
    expect(() => createWorld(f, 'athlete', 'Avery', f.roles[0], 0, '')).toThrow();
    expect(act(f, world, { type: 'compete', plan: { tactic: 3, prep: 0, choice: 1 } })).toBe(world);
    expect(act(f, world, { type: 'compete', plan: { tactic: 2, prep: -1, choice: 0 } })).toBe(world);
    expect(act(f, world, { type: 'compete', plan: { tactic: 2, prep: 0, choice: 2 } })).toBe(world);
    expect(previewPlan(world, null as unknown as Plan)).toBeNull();
    expect(act(f, world, { type: 'compete', plan: null } as unknown as Action)).toBe(world);
    expect(act(f, world, { type: 'compete' } as Action)).toBe(world);
    expect(act(f, world, { type: 'unknown', index: 0 } as unknown as Action)).toBe(world);
    expect(act(f, world, null as unknown as Action)).toBe(world);
    expect(act(f, world, { type: 'staff', index: 1.5 })).toBe(world);
    expect(act(f, world, { type: 'improve', index: 0 })).toBe(world);
    const poor = { ...world, resources: 0 };
    expect(previewPlan(poor, { tactic: 0, prep: 3, choice: 1 })!.cost).toBeLessThan(0);
    expect(act(f, poor, { type: 'compete', plan: { tactic: 0, prep: 3, choice: 1 } })).toBe(poor);
    expect(act(f, poor, { type: 'staff', index: 0 })).toBe(poor);
    expect(act(named('cbb'), world, { type: 'staff', index: 0 })).toBe(world);

    for (const invalid of [
      '{broken', 'null', JSON.stringify({ ...world, version: 2 }), JSON.stringify({ ...world, retired: true }),
      JSON.stringify({ ...world, season: 2 }), JSON.stringify({ ...world, energy: 101 }),
      JSON.stringify({ ...world, resources: -1 }), JSON.stringify({ ...world, levels: [4, 0, 0] }),
      JSON.stringify({ ...world, field: world.field.map((row, index) => index === 1 ? { ...row, id: 0 } : row) }),
    ]) expect(readWorld(invalid, f, 'athlete')).toBeNull();
    expect(readWorld(JSON.stringify(world), f, 'manager')).toBeNull();
    expect(readWorld(JSON.stringify(world), named('cbb'), 'athlete')).toBeNull();
  });

  it('deducts exact XP, caps skills, and pays the unlocked contract only once', () => {
    const f = named('tennis');
    let w = { ...start(f, 'manager'), xp: skillCost(0) + skillCost(1) + skillCost(2) };
    for (let rank = 0; rank < 3; rank += 1) {
      const balance = w.xp;
      w = apply(f, w, { type: 'improve', index: 1 });
      expect(w.xp).toBe(balance - skillCost(rank));
      expect(w.levels[1]).toBe(rank + 1);
    }
    expect(w.field[0].skills[1]).toBe(89);
    expect(w.ledger[0]).toContain(f.traits[1]);
    const capped = { ...w, xp: 3000 };
    expect(act(f, capped, { type: 'improve', index: 1 })).toBe(capped);
    const final = complete(f, w);
    const below = { ...final, trust: 69 };
    expect(act(f, below, { type: 'renew', index: 2 })).toBe(below);
    const eligible = { ...final, trust: 70 };
    const signed = apply(f, eligible, { type: 'renew', index: 2 });
    expect(signed.contract).toBe(2);
    expect(signed.resources).toBe(eligible.resources + contracts(eligible)[2].upfront);
    expect(act(f, signed, { type: 'renew', index: 2 })).toBe(signed);
  });

  it.each([{ id: 'cfb', job: 'athlete', years: 4 }, { id: 'mma', job: 'manager', years: 12 }] as const)(
    'holds the $id $job career at $years seasons', ({ id, job, years }) => {
      const f = named(id);
      let w = start(f, job);
      expect(seasonLimit(w)).toBe(years);
      for (let season = 1; season <= years; season += 1) {
        expect(w.season).toBe(season);
        w = complete(f, w);
        if (season < years) w = apply(f, w, { type: 'renew', index: 0 });
      }
      expect(w.history).toHaveLength(years);
      expect(act(f, w, { type: 'renew', index: 0 })).toBe(w);
      expect(apply(f, w, { type: 'retire' }).retired).toBe(true);
      expect(readWorld(JSON.stringify({ ...w, season: years + 1 }), f, job)).toBeNull();
    }, 20000,
  );

  it('keeps current browser save bytes when a stale slot tries to save or clear', () => {
    const f = named('golf');
    const job = 'athlete';
    const first = openSlot(f, job);
    const world = start(f, job);
    expect(first.initial).toBeNull();
    expect(first.write(world)).toBe('written');
    const current = openSlot(f, job);
    const stale = openSlot(f, job);
    expect(stale.initial).toEqual(world);
    const later = act(f, world, { type: 'staff', index: 2 });
    expect(current.write(later)).toBe('written');
    const bytes = localStorage.getItem(first.key);

    expect(openSlot(f, 'manager').initial).toBeNull();
    expect(stale.write(world)).toBe('moved');
    expect(stale.write(null)).toBe('moved');
    expect(localStorage.getItem(first.key)).toBe(bytes);
    expect(openSlot(f, job).initial).toEqual(later);
  });

  it('allows retry after a quota refusal and preserves a damaged slot until explicit clear', () => {
    const f = named('nrl');
    const job = 'manager';
    const active = openSlot(f, job);
    const world = start(f, job);
    expect(active.write(world)).toBe('written');
    const bytes = localStorage.getItem(active.key);
    const changed = act(f, world, { type: 'staff', index: 2 });
    const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); });
    expect(active.write(changed)).toBe('failed');
    expect(active.write(null)).toBe('failed');
    expect(localStorage.getItem(active.key)).toBe(bytes);
    quota.mockRestore();
    expect(active.write(changed)).toBe('written');

    const damagedKey = saveKey(f.id, 'athlete');
    localStorage.setItem(damagedKey, '{broken');
    const damaged = openSlot(f, 'athlete');
    expect(damaged.damaged).toBe(true);
    expect(damaged.write(start(f, 'athlete'))).toBe('failed');
    expect(localStorage.getItem(damagedKey)).toBe('{broken');
    expect(damaged.write(null)).toBe('written');
    expect(localStorage.getItem(damagedKey)).toBeNull();
    expect(openSlot(f, job).initial).toEqual(changed);

    const blocked = openSlot(f, job, () => { throw new Error('Storage unavailable'); });
    expect(blocked.blocked).toBe(true);
    expect(blocked.write(world)).toBe('failed');
    expect(blocked.write(null)).toBe('failed');
  });
});
