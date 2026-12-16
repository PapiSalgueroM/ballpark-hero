import { describe, expect, it } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, endOfSeason, type World } from './engine';
import { bothCars, challengeResult, fieldName, rivalProfile } from './rivals';
import { readWorld } from './storage';
import { offers } from './market';
import type { ResultLine } from './format';

const cases = formats.flatMap(f => (['manager', 'athlete'] as const).map(job => ({ job, sport: f.id, f })));
const plan = { prep: 2, choice: 1, tactic: 0 };
const compete = { type: 'compete', plan } as const;
const start = { type: 'challenge', id: 2, public: true, start: 0, season: 1 } as const;
const result = (id: number, points: number): ResultLine => ({ id, points, mark: 'Complete', win: false });

describe.each(cases)('$job $sport rivalry', ({ f, job }) => {
  const fresh = () => createWorld(f, job, 'Sam Ellis', f.roles[0], 1, 'rivals-' + f.id);
  const reload = (w: World) => readWorld(JSON.stringify(w), f, job);
  it('awards once on the third completed event and preserves the original competitor after a move', () => {
    const free = fresh();
    let w = act(f, free, start);
    const name = fieldName(w, w.field, 2);
    expect(w.challenge?.id).toBe(2);
    expect(act(f, w, start)).toBe(w);
    expect(reload(w)).toEqual(w);
    expect(rivalProfile(w, 2).name).toBe(name);
    let original = free;
    for (let i = 0; i < 3; i++) {
      const before = w;
      original = act(f, original, compete);
      w = act(f, w, compete);
      const event = w.events[i], duel = event.duel!;
      expect(duel).toBeDefined();
      expect(event.marks).toEqual(original.events[i].marks);
      expect(duel.total).toBe(w.field[0].points + (bothCars(w) ? w.field[1].points : 0));
      expect(duel.against).toBe(w.field[2].points + (bothCars(w) ? w.field[3].points : 0));
      expect(duel.xp).toBe(i === 2 && duel.total > duel.against ? w.challenge!.reward : 0);
      expect(w.xp).toBe(original.xp + duel.xp);
      expect(w.trust).toBe(original.trust + duel.trust);
      expect(w).toEqual(act(f, reload(before)!, compete));
    }
    const quick = act(f, act(f, free, start), { type: 'simulate', until: 'three', plan });
    expect(quick.events).toHaveLength(3);
    expect(quick.events.every(e => e.duel)).toBe(true);
    expect(reload(quick)).toEqual(quick);
    while (!endOfSeason(f, w)) w = act(f, w, compete);
    expect(w.events.slice(3).every(e => !e.duel)).toBe(true);
    expect(reload(w)).toEqual(w);
    const next = act(f, w, { type: 'renew', index: 0, destination: offers(w)[0].index });
    expect(next.challenge).toBeUndefined();
    expect(next.history[0].challenge).toEqual(w.challenge);
    expect(fieldName(next, next.history[0].entries, next.history[0].challenge!.id)).toBe(name);
    expect(reload(next)).toEqual(next);
    expect(act(f, next, start)).toBe(next);
  });
  it('rejects invalid, late, duplicate or inconsistent challenges', () => {
    const w = fresh();
    for (const id of [-1, 0, 1.2, w.field.length, ...(bothCars(w) ? [1, 3] : [])]) {
      expect(act(f, w, { ...start, id })).toBe(w);
    }
    const first = act(f, w, compete);
    expect(act(f, first, start)).toBe(first);
    const late = { ...w, events: Array(f.calendar.length - 2).fill(first.events[0]) };
    expect(act(f, late, { ...start, start: late.events.length })).toBe(late);
    const signed = act(f, first, { ...start, start: 1 });
    expect(reload({ ...signed, challenge: { ...signed.challenge!, reward: 999 } })).toBeNull();
    const once = act(f, signed, compete);
    expect(reload(once)).toEqual(once);
    const corrupt = structuredClone(once);
    corrupt.events[1].duel!.total++;
    expect(reload(corrupt)).toBeNull();
    expect(reload({ ...once, challenge: undefined })).toBeNull();
  });
});

it('caps trust and settles private, public and tied series with different consequences', () => {
  const f = formats.find(f => f.id === 'cfb')!;
  const w = createWorld(f, 'manager', 'Sam', f.roles[0], 1, 'target');
  const world = act(f, act(f, act(f, w, start), compete), compete);
  const points = (mine: number, theirs: number) => new Map([[0, result(0, mine)], [2, result(2, theirs)]]);
  const prior = world.events[1].duel!;
  const tied = points(prior.against, prior.total);
  expect(challengeResult(world, tied, 50)).toMatchObject({ trust: 0, xp: 0 });
  expect(challengeResult(world, points(5, 0), 99)).toMatchObject({ trust: 1, xp: world.challenge!.reward });
  expect(challengeResult(world, points(0, 5), 2)).toMatchObject({ trust: -2, xp: 0 });
  const privateWorld = { ...world, challenge: act(f, w, { ...start, public: false }).challenge };
  expect(challengeResult(privateWorld, points(5, 0), 40)).toMatchObject({ trust: 0, xp: world.challenge!.reward / 2 });
});

it('uses race points rather than the NASCAR championship reset on race 26', () => {
  const f = formats.find(f => f.id === 'nascar')!;
  let w = createWorld(f, 'manager', 'Sam', f.roles[0], 1, 'season');
  for (let i = 0; i < 25; i++) w = act(f, w, compete);
  const next = act(f, act(f, w, { ...start, start: 25 }), compete);
  const event = next.events[25];
  expect(event.duel!.own).toBe(event.cars!.reduce((sum, c) => sum + c.base + c.bonus, 0));
  expect(event.duel!.rival).toBeLessThanOrEqual(150);
});

it('does not advance a challenge between rounds or accept one mid-event', () => {
  const f = formats.find(f => f.id === 'golf')!;
  const free = createWorld(f, 'athlete', 'Sam', f.roles[0], 1, 'live');
  const begin = { type: 'beginTour', round: 0, season: 1, plan } as const;
  const playing = act(f, free, begin);
  expect(playing.live).toBeDefined();
  expect(act(f, playing, start)).toBe(playing);
  const active = act(f, act(f, free, start), begin);
  expect(active.events).toHaveLength(0);
  expect(readWorld(JSON.stringify(active), f, 'athlete')).toEqual(active);
  const done = act(f, active, { type: 'continueTour', played: 1, season: 1, round: 0, tactic: 0, finish: true });
  expect(done.events[0].duel?.total).toBe(done.field[0].points);
});
