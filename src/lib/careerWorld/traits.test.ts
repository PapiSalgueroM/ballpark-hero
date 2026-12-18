import { afterEach, expect, it } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, previewPlan } from './engine';
import { backupFile, readBackup } from './portable';
import { openSlot, readWorld } from './storage';
import { careerTraits, traitEffect } from './traits';

const plan = { prep: 2, tactic: 0, choice: 0 };
const finish = { type: 'simulate', plan, until: 'season' } as const;
afterEach(() => localStorage.clear());

for (const f of formats) for (const job of ['athlete', 'manager'] as const) {
  it(f.id + ' ' + job + ' earns a trait, backs up the season and preserves the exact next result', async () => {
    let w = createWorld(f, job, 'Sam', f.roles[0], 0, 'carry');
    const option = { type: 'trait', id: 'stamina', round: 0, season: 1 } as const;
    expect(act(f, w, option)).toBe(w);
    expect(readWorld(JSON.stringify({ ...w, trait: option.id }), f, job)).toBeNull();
    for (let i = 0; i < 3; i++) w = act(f, w, { type: 'compete', plan });
    expect(careerTraits(w)[0].progress).toBe(3);
    expect(act(f, w, option)).toBe(w);
    const active = act(f, w, { ...option, round: 3 });
    expect(active.trait).toBe('stamina');
    const hard = { ...plan, prep: 1 };
    const quote = previewPlan(active, hard)!;
    expect(quote.energy).toBe(previewPlan(w, hard)!.energy + 8);
    const event = act(f, active, { type: 'compete', plan: hard });
    expect(event.events.at(-1)?.readiness).toBe(quote.energy);
    expect(event.events.at(-1)?.highlights).toContain('Second wind · +8 energy');
    const review = act(f, event, finish);
    expect(careerTraits(review)[0].progress).toBe(review.events.filter(e => e.readiness >= 85).length);
    const file = backupFile(review);
    const copy = await readBackup(file, f, job);
    expect(copy).toEqual(review);
    const slot = openSlot(f, job);
    expect(slot.write(copy)).toBe('written');
    const reopened = openSlot(f, job).initial!;
    const renewed = act(f, reopened, { type: 'renew', index: 0 });
    expect(renewed.season).toBe(2);
    expect(renewed.trait).toBe('stamina');
    expect(act(f, renewed, finish)).toEqual(act(f, act(f, review, { type: 'renew', index: 0 }), finish));
    const cleared = act(f, renewed, { ...option, id: null, season: 2 });
    expect(cleared.trait).toBeUndefined();
    expect(cleared.xp).toBe(renewed.xp);
  });
}

it('uses the chosen preparation, applies caps and ends the rivalry bonus after three events', () => {
  const f = formats[0];
  const w = act(f, createWorld(f, 'manager', 'Sam', f.roles[0], 0, 'logic'), finish);
  const start = act(f, w, { type: 'renew', index: 0 });
  const events = start.history[0].events;
  for (const e of events.slice(0, 3)) e.performance = 80;
  for (const e of events.slice(0, 2)) e.memory = { ...e.memory!, state: 'kept' };
  events[2].duel = { total: 3, against: 2, xp: 15, own: 1, rival: 0, trust: 0 };
  expect(traitEffect({ ...start, trait: 'trust' }, 2, 40, 99)?.trustGain).toBe(1);
  expect(traitEffect({ ...start, trait: 'study' }, 1, 70, 60)?.xp).toBe(0);
  const technical = { ...plan, prep: 0 };
  const trained = act(f, { ...start, trait: 'study' }, { type: 'compete', plan: technical });
  expect(trained.xp).toBe(act(f, start, { type: 'compete', plan: technical }).xp + 8);
  const challenge = { id: 1, public: false, reward: 15, start: 0 };
  for (const n of [0, 1, 2, 3]) {
    expect(traitEffect({ ...start, events: events.slice(0, n), trait: 'rival', challenge }, 1, 70, 60)?.xp).toBe(n < 3 ? 10 : 0);
  }
});

it('previews a live backup without advancing the round or overwriting another tab', async () => {
  const f = formats.find(x => x.id === 'golf')!;
  const w = createWorld(f, 'athlete', 'Avery', f.roles[0], 1, 'live');
  const live = act(f, w, { type: 'beginTour', season: 1, round: 0, plan });
  expect(live.live?.stages).toHaveLength(1);
  const slot = openSlot(f, w.job);
  const file = backupFile(live);
  const copy = await readBackup(file, f, w.job);
  expect(copy).toEqual(live);
  expect(localStorage.getItem(slot.key)).toBeNull();
  expect(openSlot(f, w.job).write(w)).toBe('written');
  expect(slot.write(copy)).toBe('moved');
  expect(openSlot(f, w.job).initial).toEqual(w);
  await expect(readBackup(file, f, 'manager')).rejects.toThrow(/separate save/);
  await expect(readBackup(file, formats.find(x => x.id !== f.id)!, w.job)).rejects.toThrow(/separate save/);
  await expect(readBackup(backupFile({ ...live, seed: '' }), f, w.job)).rejects.toThrow(/save checks/);
  for (const bad of ['lz1:bad', '{"format":"douknowball-career-hub","version":1,"world":{"__proto__":{}}}', '', 'x'.repeat(8388609)]) {
    await expect(readBackup(new Blob([bad]), f, w.job)).rejects.toThrow();
  }
});
