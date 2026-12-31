import { describe, expect, it } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, previewPlan, type Plan, type World } from './engine';
import { connections, invitation, memories, pending, replyChange, type Person } from './life';
import { offers } from './market';
import { readWorld } from './storage';

const base: Plan = { prep: 2, choice: 0, tactic: 1 };
const promise = (person: Person): Plan => ({ ...base, promise: person });
const reply = (i: number): Plan => ({ ...base, reply: i });

for (const f of formats) for (const job of ['athlete', 'manager'] as const) {
  it(f.name + ' ' + job + ' saves a commitment, pauses sim, collects the reply and archives the outcome once', () => {
    const start = createWorld(f, job, 'Taylor', f.roles[0], 0, 'circle');
    const save = (w: World) => readWorld(JSON.stringify(w), f, job)!;
    const open = act(f, start, { type: 'simulate', until: 'season', plan: promise(1) });
    expect(open.events.length).toBe(1);
    expect(pending(open)?.person).toBe(1);
    expect(save(open)).toEqual(open);
    expect(act(f, open, { type: 'compete', plan: base })).toBe(open);
    expect(act(f, open, { type: 'compete', plan: promise(2) })).toBe(open);
    expect(act(f, open, { type: 'compete', plan: { ...reply(0), promise: 0 } })).toBe(open);
    const kept = act(f, save(open), { type: 'compete', plan: reply(0) });
    expect(kept.events[1].memory).toMatchObject({ state: 'kept', before: 50, after: 65 });
    expect(kept.events[1].memory!.contact).toBe(open.events[0].memory!.contact);
    expect(kept.resources).toBe(open.resources + kept.events[1].cash);
    expect(kept.xp).toBe(open.xp + kept.events[1].earned);
    expect(pending(kept)).toBeUndefined();
    expect(previewPlan(kept, { ...base, prep: 0 })!.life.coach).toBe(6);
    expect(previewPlan(kept, base)!.life.coach).toBe(0);
    expect(act(f, kept, { type: 'compete', plan: promise(1) })).toBe(kept);
    expect(act(f, kept, { type: 'compete', plan: reply(0) })).toBe(kept);
    const done = act(f, kept, { type: 'simulate', until: 'season', plan: base });
    expect(memories(done)).toHaveLength(2);
    expect(save(done)).toEqual(done);
    const renewed = act(f, done, { type: 'renew', index: 0 });
    expect(connections(renewed)[1]).toMatchObject({ available: true, score: 65 });
    const moved = act(f, done, { type: 'renew', index: 0, destination: offers(done)[0].index });
    expect(connections(moved)[1]).toMatchObject({ available: true, score: 50 });
    expect(memories(moved)).toEqual(memories(done));
    expect(save(moved)).toEqual(moved);
    expect(start.events).toHaveLength(0);
  });
}

describe('relationship effects', () => {
  const f = formats.find(f => f.id === 'golf')!;
  const w = createWorld(f, 'manager', 'Parker', f.roles[0], 0, 'local');
  const play = (s: World, plan: Plan) => act(f, s, { type: 'compete', plan });
  const save = (s: World) => readWorld(JSON.stringify(s), f, w.job);

  it('shows a real choice between keeping a promise, changing the terms and missing it', () => {
    const start = play(w, promise(0));
    const variants = [0, 1, 2].map(i => play(start, reply(i)));
    expect(variants.map(v => connections(v)[0].score)).toEqual([65, 53, 32]);
    expect(variants.map(v => previewPlan(v, base)!.life.home)).toEqual([4, 0, 0]);
    expect(variants.map(v => v.events[1].memory!.state)).toEqual(['kept', 'changed', 'missed']);
    expect(variants.every(v => save(v))).toBe(true);
  });

  it('settles one sponsor fee on a staged event, keeps the result on a move and pays only when the target is hit', () => {
    const begin = { type: 'beginTour', season: 1, round: 0, plan: promise(2) } as const;
    const active = act(f, w, begin);
    expect(active.live).toBeDefined();
    expect(active.resources).toBe(w.resources);
    expect(memories(active)).toHaveLength(0);
    const agreed = act(f, save(active)!, { type: 'continueTour', season: 1, round: 0, played: 1, finish: true, tactic: base.tactic });
    expect(agreed).toEqual(play(w, promise(2)));
    expect(agreed.events[0].cash - agreed.events[0].income).toBe(previewPlan(w, base)!.cost + 500);
    const kept = play(agreed, reply(0));
    expect(kept.events[1].cash - kept.events[1].income).toBe(previewPlan(agreed, reply(0))!.cost);
    const final = act(f, kept, { type: 'simulate', until: 'season', plan: base });
    for (const event of final.events.slice(2)) {
      expect(event.partnerBonus ?? 0).toBe(event.performance >= 65 ? 200 : 0);
      expect(event.income).toBe(event.performance >= 65 ? 1000 : 600);
    }
    const moved = act(f, final, { type: 'renew', index: 0, destination: offers(final)[0].index });
    expect(connections(moved)[2].score).toBe(65);
    expect(save(moved)).toEqual(moved);
  });

  it('changes the next sponsor offer based on last season and caps the displayed relationship change', () => {
    const next = (i: number) => {
      const resolved = play(play(w, promise(2)), reply(i));
      const done = act(f, resolved, { type: 'simulate', until: 'season', plan: base });
      return act(f, done, { type: 'renew', index: 0 });
    };
    const offers = [next(0), next(1), next(2)];
    expect(offers.map(s => invitation(s, 2).cash)).toEqual([800, 500, 150]);
    for (const state of offers) {
      const agreed = play(state, promise(2));
      expect(agreed.events[0].memory!.title).toBe(invitation(state, 2).title);
      expect(save(agreed)).toEqual(agreed);
    }
    expect(replyChange(95, 0)).toBe(5);
    expect(replyChange(100, 1)).toBe(0);
    expect(replyChange(7, 2)).toBe(-7);
  });

  it('does not allow an unanswerable promise, a forged reward or a reply without an invitation', () => {
    let last = w;
    for (let i = 1; i < f.calendar.length; i++) last = play(last, base);
    expect(play(last, promise(1))).toBe(last);
    expect(play(w, reply(0))).toBe(w);
    const altered = play(play(w, promise(1)), reply(0));
    altered.events[1].memory!.after = 100;
    expect(save(altered)).toBeNull();
    delete altered.events[0].memory;
    expect(save(altered)).toBeNull();
  });
});
