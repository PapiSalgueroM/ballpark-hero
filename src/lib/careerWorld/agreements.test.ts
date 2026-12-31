import { describe, it, expect } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, type World } from './engine';
import { bargaining, eventDeal, packages, propose, statement, terms } from './agreements';
import { offers } from './market';
import { readWorld } from './storage';
import { prospects } from './depth';

const plan = { prep: 2, choice: 0, tactic: 0 };
const finish = { type: 'simulate', plan, until: 'season' } as const;
const base = { type: 'negotiate', option: 'form', ask: 2, season: 1 } as const;

for (const f of formats) for (const job of ['athlete', 'manager'] as const) {
  describe(f.name + ' ' + job, () => {
    const fresh = () => createWorld(f, job, 'Leigh', f.roles[0], 1, 'finance');
    const save = (w: World) => readWorld(JSON.stringify(w), f, job);
    it('settles each type once through quick sim, reload, a move and renewal', () => {
      const start = fresh();
      for (const option of packages) {
        const action = { ...base, option };
        const agreed = act(f, start, action);
        expect(agreed.agreement?.option).toBe(option);
        const a = agreed.agreement!;
        expect(terms(a)).toMatchObject({ counter: true, level: 1 });
        expect(act(f, agreed, action)).toBe(agreed);
        const deal = eventDeal(job, 0, a);
        const first = act(f, agreed, { type: 'compete', plan });
        expect(save(first)).toEqual(first);
        const final = act(f, save(first)!, finish);
        expect(final.events).toHaveLength(f.calendar.length);
        const hits = final.events.filter(e => e.performance >= deal.target).length;
        const met = option === 'form' ? hits >= a.target : final.history[0].finish <= a.target;
        const award = met ? terms(a).award * f.calendar.length : 0;
        const budget = statement(final, 1);
        expect(budget.opening).toBe(8000);
        expect(budget.pay).toBe(deal.base * f.calendar.length + hits * deal.bonus + award);
        expect(final.events.filter(e => e.settlement)).toHaveLength(option === 'guarantee' ? 0 : 1);
        if (option !== 'guarantee') expect(final.events.at(-1)?.settlement).toMatchObject({ paid: award, met });
        expect(save(final)).toEqual(final);
        expect(act(f, final, finish)).toBe(final);
        const offer = offers(final).at(-1)!;
        const next = act(f, final, { type: 'renew', destination: offer.index, index: 0 });
        expect(next.agreement).toBeUndefined();
        expect(next.history[0].agreement).toEqual(a);
        expect(act(f, next, action)).toBe(next);
        expect(bargaining(next).rank).toBeGreaterThan(0);
        expect(statement(next, 1)).toEqual(budget);
        expect(statement(next, 2)).toMatchObject({ opening: final.resources, closing: next.resources, net: 2400 - offer.fee });
        expect(save(next)).toEqual(next);
      }
    });
    it('protects locked terms and old snapshots', () => {
      const w = fresh();
      for (const ask of [-1, 3, 0.2, NaN]) expect(act(f, w, { ...base, ask })).toBe(w);
      const legacy = { ...w, accountsFrom: undefined };
      const first = act(f, legacy, { type: 'compete', plan });
      expect(save(first)).toEqual(first);
      expect(act(f, first, base)).toBe(first);
      const late = act(f, act(f, first, finish), { type: 'renew', index: 0 });
      expect(late.accountsFrom).toBe(2);
      const final = act(f, act(f, w, base), finish);
      const broken = structuredClone(final);
      broken.events.at(-1)!.settlement!.paid++;
      expect(save(broken)).toBeNull();
      expect(save({ ...final, agreement: { ...final.agreement!, leverage: 101 } })).toBeNull();
      const hired = act(f, w, { type: 'staff', index: 0 });
      expect(statement(hired, 1)).toMatchObject({ opening: 8000, closing: 3700, other: -4300 });
      hired.transactions![0].season = 3;
      expect(save(hired)).toBeNull();
    });
  });
}

it('calculates the offer ceiling from trust and sponsor reliability', () => {
  const f = formats[0];
  const w = createWorld(f, 'athlete', 'Kim', f.roles[0], 1, 'low');
  const low = propose(f, { ...w, trust: 0 }, 'form', 2)!;
  const high = propose(f, { ...w, trust: 100 }, 'form', 2)!;
  expect(terms(low).level).toBe(0);
  expect(terms(high).level).toBe(2);
  expect(terms(high).thresholdChange).toBeGreaterThan(terms(low).thresholdChange);
  expect(terms(high).award).toBeGreaterThan(terms(low).award);
});

it('records scouting, signing and car development without charging twice', () => {
  const f = formats.find(f => f.id === 'cfb')!;
  const w = createWorld(f, 'manager', 'Jules', f.roles[0], 1, 'finance');
  const offer = prospects(w, w.role)[0];
  const action = { type: 'squad', role: w.role, id: offer.player.id, task: 'scout' } as const;
  const scout = act(f, w, action);
  const signed = act(f, scout, { ...action, task: 'sign' });
  expect(statement(signed, 1).items.map(t => t.amount)).toEqual([-400, -offer.fee]);
  const track = formats.find(f => f.id === 'f1')!;
  const manager = createWorld(track, 'manager', 'Jules', track.roles[0], 1, 'garage');
  const order = { type: 'project', index: 2 } as const;
  const project = act(track, manager, order);
  expect(act(track, project, order)).toBe(project);
  expect(statement(project, 1).other).toBe(-2500);
});
