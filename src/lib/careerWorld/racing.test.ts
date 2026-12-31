import { describe, expect, it } from 'vitest';
import { keyedRng } from '../keyedRng';
import { act, createWorld, standings } from './engine';
import type { EventContext, Job, SportFormat } from './format';
import { racing } from './racing';
import { readWorld } from './storage';

const [gp, stock] = racing;

function setup(f: SportFormat, job: Job, round: number, seed: string) {
  const role = f.roles[0];
  const { field } = createWorld(f, job, 'Ann Gray', role, 1, seed);
  return (tactic: number): EventContext => ({ field, job, round, role, tactic, season: 1, rng: keyedRng(seed) });
}

const finish = (mark: string) => Number(mark.split('P')[1]);

describe.each(racing)('$name seasons', f => {
  it.each(['athlete', 'manager'] as const)('settles each %s weekend once and restores the same title race', job => {
    let w = createWorld(f, job, 'Taylor Green', f.roles[2], 2, 'career1');
    const initial = JSON.stringify(w);
    const stockCar = f.id === 'nascar';
    expect(f.field).toHaveLength(stockCar ? 36 : 22);
    expect(f.calendar).toHaveLength(stockCar ? 36 : 24);
    expect(new Set(f.calendar).size).toBe(f.calendar.length);
    expect(f.competition).toMatch(/fictional/i);
    expect(new Set(f.field.map(row => row.name)).size).toBe(f.field.length);
    for (let i = 0; i < f.field.length; i += 2) expect(f.field[i].team).toBe(f.field[i + 1].team);
    let chase: number[] = [];
    let replay = JSON.parse(initial);
    for (let round = 0; round < f.calendar.length; round++) {
      const before = w.field.reduce((n, p) => n + p.points, 0);
      const action = { type: 'compete', plan: { tactic: round % 3, prep: 2, choice: 0 } } as const;
      w = act(f, w, action);
      replay = act(f, replay, action);
      if (round === 15 || round === 25) replay = readWorld(JSON.stringify(replay), f, job)!;
      expect(replay).not.toBeNull();
      const event = w.events[round];
      expect(event.marks.map(finish).sort((a, b) => a - b)).toEqual(f.field.map((_, i) => i + 1));
      expect(event.performance).toBeGreaterThanOrEqual(0);
      expect(event.performance).toBeLessThanOrEqual(100);
      expect(event.highlights.join(' ')).not.toMatch(/NaN|undefined|\. \./);
      expect(w.field.every(row => row.starts === round + 1 && row.log.every(Number.isFinite))).toBe(true);
      expect(w.field.reduce((n, p) => n + p.wins, 0)).toBe(round + 1);
      const delta = w.field.reduce((n, p) => n + p.points, 0) - before;
      if (!stockCar) {
        expect(delta).toBe(101 + (f.calendar[round].includes('Sprint') ? 36 : 0));
      } else if (round === 25) {
        const top = standings(f, w).slice(0, 16);
        expect(top.map(p => p.points)).toEqual([
          2100, 2075, 2065, 2060, 2055, 2050, 2045, 2040, 2035, 2030, 2025, 2020, 2015, 2010, 2005, 2000,
        ]);
        expect(top.map(p => p.log[0])).toEqual(top.map((_, i) => i + 1));
        chase = top.map(p => p.id);
      } else {
        expect(delta).toBe(685 + (round === 12 ? 165 : 110));
        if (round > 25) {
          expect(standings(f, w).slice(0, 16).map(p => p.id).sort()).toEqual([...chase].sort());
          expect(w.field.filter(row => row.log[0])).toHaveLength(16);
        }
      }
    }
    expect(replay).toEqual(w);
    expect(w.history[0].winner).toBe(standings(f, w)[0].name);
    const renewed = act(f, w, { type: 'renew', index: 0 });
    expect(renewed.field.every(row => !row.points && !row.log.length && !row.starts && !row.wins)).toBe(true);
    expect(renewed.history[0].events).toEqual(w.events);
  });

  it('keeps the field immutable and resolves ties by race countback', () => {
    const options = setup(f, 'manager', 0, 'immutable');
    const initial = JSON.stringify(options(0).field);
    const first = f.play(options(0));
    expect(first).toEqual(f.play(options(0)));
    expect(JSON.stringify(options(0).field)).toBe(initial);
    const [a, b] = options(0).field;
    expect(f.compare({ ...a, log: [0, 0, 0, 4] }, { ...b, log: [0, 0, 1, 0] })).toBeGreaterThan(0);
    expect(f.compare({ ...a, wins: 1 }, { ...b, log: [0, 0, 3] })).toBeLessThan(0);
  });
});

it('rewards points at the Chase cut, without a free pass for an earlier win', () => {
  const ctx = setup(stock, 'athlete', 25, 'cut-line')(0);
  const field = ctx.field.map(p => ({ ...p, wins: Number(p.id === 0), points: p.id === 0 ? 0 : 400 }));
  const lines = stock.play({ ...ctx, field }).results;
  expect(lines[0].log![0]).toBe(0);
  expect(lines[0].points).toBeLessThanOrEqual(75);
  expect(lines.find(line => line.win)!.log![0]).toBeGreaterThan(0);
  const eligible = { ...field[1], log: [16], points: 2010 };
  expect(stock.compare(eligible, { ...field[0], points: 2200 })).toBeLessThan(0);
});

it('rewards a rain response and makes the second pit stop and double stack visible', () => {
  expect(gp.calendar.filter(name => name.includes('Sprint'))).toHaveLength(10);
  const rain = setup(gp, 'manager', 1, 'weather')(1);
  expect(gp.preview(rain)).toContain('showers');
  let queue = 0, rebox = 0, wetAdvantage = 0, dryAdvantage = 0;
  for (let seed = 0; seed < 80; seed++) {
    const wet = setup(gp, 'manager', 1, 'weather' + seed);
    const dry = setup(gp, 'athlete', 7, 'weather' + seed);
    const cover = gp.play(wet(1)), split = gp.play(wet(0));
    queue += Number(cover.highlights.join(' ').includes('queued'));
    rebox += Number(split.highlights.join(' ').includes('to hard, lap'));
    wetAdvantage += finish(split.results[0].mark) - finish(cover.results[0].mark);
    dryAdvantage += finish(gp.play(dry(2)).results[0].mark) - finish(gp.play(dry(0)).results[0].mark);
  }
  expect(queue).toBeGreaterThan(0);
  expect(rebox).toBeGreaterThan(0);
  expect(wetAdvantage).toBeGreaterThan(0);
  expect(dryAdvantage).toBeGreaterThan(0);
});

it('changes both stock cars when the owner teams them up and rewards fresh tyres on abrasive tracks', () => {
  let secondCar = 0, tow = 0, stagePoints = 0, wearAdvantage = 0, draftAdvantage = 0;
  for (let seed = 0; seed < 80; seed++) {
    const pack = setup(stock, 'manager', 0, 'tow' + seed);
    const oval = setup(stock, 'athlete', 5, 'wear' + seed);
    const paired = stock.play(pack(2)), split = stock.play(pack(1));
    const fresh = stock.play(oval(0)), old = stock.play(oval(2));
    secondCar += Number(paired.results[1].mark !== split.results[1].mark);
    tow += Number(paired.highlights.join(' ').includes('teammate tow'));
    draftAdvantage += finish(split.results[0].mark) - finish(paired.results[0].mark);
    wearAdvantage += finish(old.results[0].mark) - finish(fresh.results[0].mark);
    const stages = (stats: typeof fresh.stats) => Number(stats.find(s => s.label === 'Stage points')!.value);
    stagePoints += stages(fresh.stats) - stages(old.stats);
  }
  expect(secondCar).toBeGreaterThan(0);
  expect(tow).toBeGreaterThan(0);
  expect(stagePoints).toBeGreaterThan(0);
  expect(wearAdvantage).toBeGreaterThan(0);
  expect(draftAdvantage).toBeGreaterThan(0);
});

it('separates the Sprint and Grand Prix points scales and credits exactly one winner', () => {
  for (const round of [0, 1]) {
    const race = gp.play(setup(gp, 'athlete', round, 'classify')(2));
    const sprint = race.results.map(row => {
      const place = finish(row.mark);
      expect(row.win).toBe(place === 1);
      return row.points - ([25, 18, 15, 12, 10, 8, 6, 4, 2, 1][place - 1] ?? 0);
    });
    expect(sprint.filter(Boolean).sort()).toEqual(round === 0 ? [] : [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

it('retains stock car stage points earned before retirement and scores the final classification', () => {
  let retained = 0;
  for (let i = 0; i < 16; i++) {
    const race = stock.play(setup(stock, 'athlete', 0, 'bank' + i)(0));
    for (const line of race.results) {
      const place = finish(line.mark);
      const bonus = line.points - (place === 1 ? 55 : 37 - place);
      expect(bonus).toBeGreaterThanOrEqual(0);
      expect(bonus).toBeLessThanOrEqual(20);
      if (bonus && line.mark.startsWith('DNF')) retained++;
    }
  }
  expect(retained).toBeGreaterThan(0);
});
