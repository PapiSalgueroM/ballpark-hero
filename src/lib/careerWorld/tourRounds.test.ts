import { mma } from './mma';
import { keyedRng } from '../keyedRng';
import { qualifyingField } from './tourAthletics';
import { playSingles, singlesDraw } from './tourTennis';
import { describe, expect, it } from 'vitest';
import { act, createWorld, type World } from './engine';
import { readWorld } from './storage';
import { tour } from './tour';
import { golfPar } from './tourGolf';
import { teamSports } from './teamSports';

const plan = { prep: 3, choice: 0, tactic: 0 };
const begin = { type: 'beginTour', season: 1, round: 0, plan } as const;
const next = (w: World, tactic: number, finish = false) => ({
  type: 'continueTour', played: w.live!.stages.length, season: w.season, round: w.events.length, tactic, finish,
} as const);

for (const f of tour) describe(f.name + ' staged events', () => {
  const save = (w: World) => readWorld(JSON.stringify(w), f, w.job)!;
  for (const job of ['athlete', 'manager'] as const) {
    const start = (i: number) => createWorld(f, job, 'Ari', f.roles[i % 3], 1, 'stages-' + i);

    it('keeps every result and financial entry identical when the ' + job + ' holds the plan through reloads', () => {
      let pauses = 0;
      for (let i = 0; i < 25; i++) {
        const w = start(i);
        const expected = act(f, w, { type: 'compete', plan });
        let played = act(f, w, begin);
        while (played.live) {
          pauses++;
          expect(played.field).toEqual(w.field);
          expect(played.resources).toBe(w.resources);
          expect(played.xp).toBe(w.xp);
          expect(played.events).toHaveLength(0);
          expect(played.live.stages).toEqual(expected.events[0].stages!.slice(0, played.live.stages.length));
          const restored = save(played);
          expect(restored).toEqual(played);
          const action = next(restored, plan.tactic);
          played = act(f, restored, action);
          expect(act(f, played, action)).toBe(played);
        }
        expect(played).toEqual(expected);
        expect(save(played)).toEqual(expected);
      }
      expect(pauses).toBeGreaterThan(0);
    });

    it('lets the ' + job + ' pivot without changing any completed round or leaking later rounds', () => {
      let changed = 0;
      for (let i = 0; i < 45; i++) {
        const active = act(f, start(i), begin);
        if (!active.live) continue;
        expect(active.live.stages).toHaveLength(1);
        const same = act(f, active, next(active, 0, true)).events[0];
        const other = act(f, active, next(active, 2, true)).events[0];
        expect(other.stages![0]).toEqual(same.stages![0]);
        expect(other.stages!.slice(1).every(s => s.tactic === 2)).toBe(true);
        if (JSON.stringify(same.stats) !== JSON.stringify(other.stats)) changed++;
      }
      expect(changed).toBeGreaterThan(0);
    });

    it('settles the last event once for the ' + job + ' even after an early exit', () => {
      let w = start(2);
      for (let round = 0; round < f.calendar.length; round++) {
        w = act(f, w, { ...begin, round, plan: { prep: 2, choice: 0, tactic: round % 3 } });
        while (w.live) w = act(f, save(w), next(w, 1));
        expect(w.events).toHaveLength(round + 1);
      }
      expect(w.history[0].events).toEqual(w.events);
      const renewed = act(f, w, { type: 'renew', index: 0 });
      expect(act(f, renewed, begin)).toBe(renewed);
      expect(save(renewed).history[0].events).toEqual(w.events);
    });
  }
});

describe('round boundaries', () => {
  const [, golf] = tour;
  const w = createWorld(golf, 'athlete', 'Alex', golf.roles[0], 0, 'round-lock');
  const first = act(golf, w, begin);

  it('locks out changes to preparation, staff and progression until settlement', () => {
    expect(first.live!.stages[0].next).toContain('Projected cut');
    expect(act(golf, first, begin)).toBe(first);
    expect(act(golf, first, { type: 'compete', plan })).toBe(first);
    expect(act(golf, first, { type: 'simulate', plan, until: 'season' })).toBe(first);
    expect(act(golf, first, { type: 'staff', index: 0 })).toBe(first);
    expect(act(golf, first, next(first, 3))).toBe(first);
    const poor = { ...w, resources: 0 };
    const expensive = { ...begin, plan: { ...plan, choice: 1 } };
    expect([begin, expensive].some(action => act(golf, poor, action) === poor)).toBe(true);
    const f = teamSports[0];
    const team = createWorld(f, 'manager', 'Alex', f.roles[0], 0, 'not-a-tour');
    expect(act(f, team, begin)).toBe(team);
  });

  it('rejects broken scorecards and permits saves that predate the round log', () => {
    const broken = JSON.parse(JSON.stringify(first));
    broken.live.stages[0].holes.pop();
    expect(readWorld(JSON.stringify(broken), golf, 'athlete')).toBeNull();
    const old = act(golf, w, { type: 'compete', plan });
    delete old.events[0].stages;
    expect(readWorld(JSON.stringify(old), golf, 'athlete')).toEqual(old);
  });

  it('reconciles every golf stroke and the 36-hole cut', () => {
    expect(golfPar.reduce((a, b) => a + b)).toBe(72);
    for (let i = 0; i < 25; i++) {
      const active = act(golf, { ...w, seed: 'card' + i }, begin);
      const event = act(golf, active, next(active, 1, true)).events[0];
      const cards = event.stages!;
      expect(cards.length).toBe(event.marks[0].startsWith('CUT') ? 2 : 4);
      expect(cards.flatMap(c => c.holes!).reduce((a, b) => a + b)).toBe(Number(event.stats[0].value));
      expect(cards[0].field).toHaveLength(12);
      expect(cards[1].field).toHaveLength(12);
    }
  });
});

it('charges double faults once and preserves clean service wins just below the serve threshold', () => {
  const player = { serve: 75, receive: 75, rally: 75, energy: 0, error: 0.025 };
  const court = { name: 'Test', surface: 'hard', speed: 0, heat: 0 };
  // Side zero loses serve at 30, then side one holds to love. Repeat six times.
  const sequence = [0, ...Array(6).fill([.05, .60, .05, .60, .05, .05, .2, .2, .2, .2]).flat()];
  const fallback = keyedRng('service-test');
  const result = playSingles([player, player], court, () => sequence.shift() ?? fallback(), 0);
  expect(result.sets).toEqual([[0, 6], [0, 6]]);
  expect(result.serves).toEqual([36, 24]);
  expect(result.faults).toEqual([24, 0]);
  expect(result.serviceWins).toEqual([12, 24]);
  expect(result.breaks).toEqual([0, 6]);
  expect(result.chances).toEqual([0, 6]);
});

it('keeps the tennis draw and athletics heat visible before preparation changes event ratings', () => {
  const [tennis, , athletics] = tour;
  for (const f of [tennis, athletics]) {
    const w = createWorld(f, 'manager', 'Alex', f.roles[0], 0, 'draw-preview');
    const prepared = w.field.map(p => p.id === 0 ? { ...p, drawRating: p.rating, rating: 99 } : p);
    const event = act(f, w, { type: 'compete', plan }).events[0];
    const opening = event.stages![0];
    if (f === tennis) {
      const draw = singlesDraw(w.field);
      expect(singlesDraw(prepared).map(e => e.seed)).toEqual(draw.map(e => e.seed));
      expect(opening.summary).toContain(draw[draw.findIndex(e => e.player.id === 0) ^ 1].player.name);
    } else {
      const heat = qualifyingField(w.field).find(e => e.player.id === 0)!.heat;
      expect(qualifyingField(prepared).find(e => e.player.id === 0)!.heat).toBe(heat);
      expect(opening.title).toBe('Heat ' + heat);
    }
  }
});

describe('MMA corner decisions', () => {
  for (const job of ['athlete', 'manager'] as const) {
    it('keeps the other bouts fixed when the ' + job + ' changes pace', () => {
      let changed = 0;
      let decisions = 0;
      let stoppages = 0;
      for (let seed = 0; seed < 60; seed++) {
        const w = createWorld(mma, job, 'Sam', mma.roles[seed % 3], 1, 'card-' + seed);
        const original = act(mma, w, { type: 'compete', plan });
        const active = act(mma, w, begin);
        if (!active.live) {
          expect(active.events[0].marks[0]).toContain('R1');
          expect(active).toEqual(original);
          continue;
        }
        expect(JSON.stringify(active.live)).not.toMatch(/10-9|9-10|Scorecards/);
        const restored = readWorld(JSON.stringify(active), mma, job)!;
        expect(act(mma, restored, next(restored, 2, true))).toEqual(original);
        const surge = act(mma, restored, next(restored, 0, true));
        const steady = act(mma, restored, next(restored, 1, true));
        expect(surge.field.slice(2)).toEqual(steady.field.slice(2));
        const event = surge.events[0];
        expect(event.stages![0]).toEqual(active.live.stages[0]);
        expect(event.stages![1].stats[0].value).toBe('19/100');
        if (event.stages!.length === 3) {
          expect(event.stages![2].stats[0].value).toBe('0/100');
          expect(event.stages![2].field.join(' ')).toContain('fell short');
        }
        if (event.marks[0] !== steady.events[0].marks[0]) changed++;
        if (event.marks[0].endsWith('Dec')) {
          decisions++;
          expect(event.highlights.filter(s => s.includes('of 3 for'))).toHaveLength(3);
          const scorecards = event.highlights.find(s => s.startsWith('Scorecards'))!;
          const cards = scorecards.match(/\d+-\d+/g)!;
          expect(cards).toHaveLength(3);
          const won = cards.filter(card => {
            const [a, b] = card.split('-').map(Number);
            expect(a + b).toBe(57);
            return a > b;
          });
          expect(won.length >= 2).toBe(event.marks[0].startsWith('W'));
        } else {
          stoppages++;
          expect(event.highlights.join(' ')).not.toContain('Scorecards');
          expect(event.marks[0]).toContain('R' + event.stages!.length);
        }
        expect(readWorld(JSON.stringify(surge), mma, job)).toEqual(surge);
      }
      expect(changed).toBeGreaterThan(0);
      expect(stoppages).toBeGreaterThan(0);
      expect(decisions).toBeGreaterThan(0);
    });
  }
});
