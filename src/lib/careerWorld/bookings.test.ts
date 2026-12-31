import { describe, expect, it } from 'vitest';
import { act, createWorld, previewPlan, type World } from './engine';
import { formats } from './catalog';
import { statement } from './agreements';
import { activeBooking, offerBooking, type BookingAction } from './bookings';
import { readWorld } from './storage';

const jobs = formats.flatMap(f => (['athlete', 'manager'] as const).map(job => ({ f, job, sport: f.id })));
const plan = { prep: 0, choice: 1, tactic: 0 };
const request: BookingAction = { type: 'book', service: 'practice', round: 0, season: 1 };
const play = { type: 'compete', plan } as const;

describe.each(jobs)('$job $sport bookings', ({ f, job }) => {
  const fresh = () => createWorld(f, job, 'Lee Xu', f.roles[0], 1, 'book-' + f.id);
  const reload = (w: World) => readWorld(JSON.stringify(w), f, job);
  it('charges once, respects rest days, expires and keeps the original results', () => {
    const free = fresh();
    let w = act(f, free, request);
    expect(w.resources).toBe(free.resources - 1200);
    expect(reload(w)).toEqual(w);
    expect(statement(w, 1).opening).toBe(free.resources);
    expect(statement(w, 1).items).toHaveLength(1);
    expect(act(f, w, request)).toBe(w);
    let base = free;
    for (let i = 0; i < 3; i++) {
      const action = { ...play, plan: { ...plan, prep: i === 1 ? 2 : 0 } };
      expect(activeBooking(w)?.left).toBe(3 - i);
      const boost = i === 1 ? 0 : 14;
      expect(previewPlan(w, action.plan)!.xp).toBe(previewPlan(base, action.plan)!.xp + boost);
      const next = act(f, w, action);
      expect(next).toEqual(act(f, reload(w)!, action));
      w = next;
      base = act(f, base, action);
      expect(w.events[i].marks).toEqual(base.events[i].marks);
      expect(w.events[i].earned).toBe(base.events[i].earned + boost);
      expect(w.resources).toBe(base.resources - 1200);
    }
    expect(activeBooking(w)).toBeNull();
    expect(act(f, w, request)).toBe(w);
    expect(w.events[2].highlights.join(' ')).toContain('Booking ended');
    const again = act(f, w, { ...request, round: 3, service: 'community' });
    expect(activeBooking(again)?.service).toBe('community');
    expect(reload(again)).toEqual(again);
  });
  it('applies capped recovery and community effects to the preview, risk and receipt', () => {
    const w = { ...fresh(), energy: 45 };
    const base = previewPlan(w, plan)!;
    const rest = act(f, w, { ...request, service: 'rest' });
    const quote = previewPlan(rest, plan)!;
    expect(quote.energy).toBe(base.energy + 8);
    expect(quote.risk).toBeLessThanOrEqual(base.risk);
    const played = act(f, rest, play);
    expect(played.events[0].readiness).toBe(quote.energy);
    expect(played.events[0].rating).toBe(quote.effective.rating);
    const community = act(f, w, { ...request, service: 'community' });
    const outreach = previewPlan(community, plan)!;
    expect(outreach.energy).toBe(base.energy - 4);
    expect(outreach.morale).toBe(base.morale + 5);
    expect(outreach.trust).toBe(base.trust + 3);
    expect(previewPlan({ ...rest, energy: 100 }, { ...plan, prep: 2 })!.energy).toBe(100);
    expect(previewPlan({ ...community, trust: 100, morale: 100 }, plan)!.trust).toBeLessThanOrEqual(100);
  });
  it('prorates the last event, keeps archived costs and never renews a booking', () => {
    let w = fresh();
    while (w.events.length < f.calendar.length - 1) w = act(f, w, { ...play, plan: { ...plan, prep: 2 } });
    expect(offerBooking(f, w, 'practice')?.cost).toBe(400);
    const booked = act(f, w, { ...request, round: w.events.length });
    const done = act(f, booked, play);
    expect(activeBooking(done)).toBeNull();
    expect(act(f, done, { ...request, round: done.events.length })).toBe(done);
    const next = act(f, done, { type: 'renew', index: 0 });
    expect(next.season).toBe(2);
    expect(activeBooking(next)).toBeNull();
    expect(statement(next, 1).closing).toBe(done.resources);
    expect(statement(next, 1).items.at(-1)?.amount).toBe(-400);
    expect(reload(next)).toEqual(next);
  });
});

it('rejects stale, overlapping, unaffordable and corrupted bookings and accepts old saves', () => {
  const f = formats[0], job = 'athlete';
  const w = createWorld(f, job, 'Vic', f.roles[0], 1, 'bad');
  const paid = act(f, w, request);
  const row = paid.transactions![0];
  const read = (transactions?: World['transactions']) => readWorld(JSON.stringify({ ...paid, transactions }), f, job);
  expect(read()).not.toBeNull();
  expect(read([row, row])).toBeNull();
  expect(read([{ ...row, amount: -100 }])).toBeNull();
  expect(read([{ ...row, booking: { service: 'practice', duration: 4 } }])).toBeNull();
  expect(read([{ ...row, kind: 'Specialist' }])).toBeNull();
  const poor = { ...w, resources: 1199 };
  expect(act(f, poor, request)).toBe(poor);
  expect(act(f, w, { ...request, season: 2 })).toBe(w);
  const retired = { ...w, retired: true };
  expect(act(f, retired, request)).toBe(retired);
});

it('keeps golf rounds on the same booking and blocks purchases until the event is over', () => {
  const f = formats.find(s => s.id === 'golf')!;
  const w = createWorld(f, 'manager', 'Jules', f.roles[0], 1, 'live');
  const begin = { type: 'beginTour', season: 1, round: 0, plan } as const;
  const live = act(f, w, begin);
  expect(live.live).toBeDefined();
  expect(act(f, live, request)).toBe(live);
  const booked = act(f, w, request);
  const first = act(f, booked, begin);
  expect(activeBooking(first)?.left).toBe(3);
  const loaded = readWorld(JSON.stringify(first), f, w.job)!;
  const done = act(f, loaded, { type: 'continueTour', played: 1, season: 1, round: 0, tactic: 0, finish: true });
  expect(activeBooking(done)?.left).toBe(2);
  expect(done.events[0].earned).toBe(act(f, booked, play).events[0].earned);
  const quick = act(f, booked, { type: 'simulate', plan, until: 'three' });
  expect(quick.events).toHaveLength(3);
  expect(activeBooking(quick)).toBeNull();
  expect(quick.events[2].highlights.join(' ')).toContain('Booking ended');
});
