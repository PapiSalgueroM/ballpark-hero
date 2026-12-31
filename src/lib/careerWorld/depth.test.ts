import { describe, expect, it } from 'vitest';
import { keyedRng } from '../keyedRng';
import { act, createWorld, eventContext, previewPlan, type World } from './engine';
import { afterGame, isCollege, matchGrade, prospects, rotate, SCOUT_FEE, selection } from './depth';
import { readWorld } from './storage';
import { offers } from './market';
import { teamSports } from './teamSports';

const plan = { prep: 2, choice: 0, tactic: 0 };
const finish = { type: 'simulate', plan, until: 'season' } as const;
for (const f of teamSports) describe(f.name + ' selection', () => {
  const role = f.roles[0];
  const create = (job: World['job'] = 'manager') => createWorld(f, job, 'Mika', role, 0, 'depth-test');
  const save = (w: World) => readWorld(JSON.stringify(w), f, w.job);

  it('upgrades earlier saves deterministically, with the original finances and results', () => {
    const w = act(f, create(), { type: 'compete', plan });
    const old = { ...w, depth: undefined };
    const restored = save(old)!;
    expect(restored).toEqual(save(old));
    expect(restored.events).toEqual(w.events);
    expect(restored.resources).toEqual(w.resources);
    expect(restored.depth!.units.map(u => u.role)).toEqual(f.roles);
    expect(save({ ...create('athlete'), depth: w.depth })).toBeNull();
    restored.depth!.units[0].players[0].fitness = -1;
    expect(save(restored)).toBeNull();
    w.depth!.reports = [10, 10];
    expect(save(w)).toBeNull();
  });

  it('checks the position, fee, scouting report and one-signing rule before replacing the reserve', () => {
    const w = create();
    const offer = prospects(w, role)[0];
    const scout = { type: 'squad', role, id: offer.player.id, task: 'scout' } as const;
    const sign = { ...scout, task: 'sign' } as const;
    expect(act(f, w, sign)).toBe(w);
    expect(act(f, w, { ...scout, role: f.roles[1] })).toBe(w);
    const poor = { ...w, resources: SCOUT_FEE - 1 };
    expect(act(f, poor, scout)).toBe(poor);
    const scouted = act(f, w, scout);
    expect(prospects(scouted, role)[0].known).toBe(true);
    expect(act(f, scouted, scout)).toBe(scouted);
    const short = { ...scouted, resources: offer.fee - 1 };
    expect(act(f, short, sign)).toBe(short);
    const signed = act(f, scouted, sign);
    expect(signed.resources).toBe(w.resources - offer.fee - SCOUT_FEE);
    expect(signed.depth!.units[0].players).toEqual([w.depth!.units[0].players[0], offer.player]);
    expect(act(f, signed, sign)).toBe(signed);
    expect(act(f, signed, { ...scout, id: scout.id + 1 })).toBe(signed);
    expect(save(signed)).toEqual(signed);
    const athlete = create('athlete');
    expect(act(f, athlete, scout)).toBe(athlete);
  });

  it('applies player quality, fatigue, recovery and capped development to actual event grades', () => {
    const w = create();
    const [starter, bench] = w.depth!.units[0].players;
    starter.fitness = 0;
    const start = { type: 'squad', task: 'start', role, id: bench.id } as const;
    expect(act(f, w, { ...start, role: f.roles[1] })).toBe(w);
    const next = act(f, w, start);
    expect(act(f, next, start)).toBe(next);
    const quote = previewPlan(next, plan)!;
    expect(quote.effective.rating).toBeGreaterThan(previewPlan(w, plan)!.effective.rating);
    const played = act(f, next, { type: 'compete', plan });
    expect(played.events[0].selection).toContain(bench.name);
    expect(played.events[0].rating).toBe(quote.effective.rating);
    const [rested, tired] = played.depth!.units[0].players;
    expect(rested.fitness).toBe(32);
    expect(tired.starts).toBe(1);
    expect(tired.fitness).toBe(86);
    expect(starter.fitness).toBe(0);
    const third = afterGame(afterGame(played.depth!)).units[0].players[1];
    expect(third.rating).toBe(bench.rating + 1);
    expect(matchGrade(third)).toBeLessThan(third.rating);
    const fresh = rotate(w.depth!);
    expect(fresh.units[0].starter).toBe(1);
    const batch = act(f, w, { ...finish, until: 'three' });
    expect(batch.events[0].selection).toContain(starter.name);
    expect(batch.events[1].selection).toContain(bench.name);
  });

  it('archives starters, renews the roster, and brings a different squad on a move', () => {
    const w = create();
    const [out, stays] = w.depth!.units[0].players;
    out.year = isCollege(w) ? 4 : 34;
    stays.year = isCollege(w) ? 1 : 19;
    const done = act(f, w, finish);
    expect(done.history[0].events[0].highlights.join(' ')).toContain(out.name);
    expect(act(f, done, { type: 'squad', task: 'scout', role, id: 10 })).toBe(done);
    const renew = { type: 'renew', index: 0 } as const;
    const next = act(f, done, renew);
    expect(next.depth!.units[0].players[0].name).not.toBe(out.name);
    expect(next.depth!.units[0].players[1]).toMatchObject({ name: stays.name, starts: 0, year: stays.year + 1, fitness: 100 });
    expect(save(next)).toEqual(next);
    const moved = act(f, done, { ...renew, destination: offers(done)[0].index });
    expect(moved.depth!.units[0].players[1].id).not.toBe(stays.id);
    expect(moved.history).toEqual(done.history);
    expect(save(moved)).toEqual(moved);
  });

  it('keeps every season playable after recruiting, rotating, graduating and changing teams', () => {
    let w = create();
    for (let season = 1; season <= 12; season++) {
      const position = f.roles[season % f.roles.length];
      const id = prospects(w, position)[season % 2].player.id;
      const base = { type: 'squad', role: position, id } as const;
      for (const task of ['scout', 'sign', 'start'] as const) {
        const next = act(f, w, { ...base, task });
        expect(next).not.toBe(w);
        w = save(next)!;
      }
      w = act(f, w, finish);
      expect(w.history).toHaveLength(season);
      expect(save(w)).toEqual(w);
      if (season === 12) break;
      const destination = season % 5 === 0 ? offers(w)[0].index : undefined;
      w = act(f, w, { type: 'renew', index: 0, destination });
      expect(w.depth!.signing).toBeNull();
      expect(w.depth!.reports).toEqual([]);
      expect(w.season).toBe(season + 1);
    }
  });

  it('explains the position battle and reduces match opportunities for reserves', () => {
    const w = create('athlete');
    const { target } = selection(w, 75, 50);
    expect(selection(w, target, 50).status).toBe('Starter');
    expect(selection(w, target - 5, 50).status).toBe('Rotation');
    expect(selection(w, target - 6, 50).status).toBe('Reserve');
    expect(selection(w, target - 6, 100).status).toBe('Starter');
    const played = act(f, w, { type: 'compete', plan });
    expect(played.events[0].selection).toBe(previewPlan(w, plan)!.battle!.note);
    const label = { cfb: 'Snaps played', cbb: 'Minutes', afl: 'Disposals', nrl: 'Runs' }[f.id];
    const usage = (opportunity: number) => Array.from({ length: 50 }, (_, i) => {
      const result = f.play({ ...eventContext(w), tactic: 0, opportunity, rng: keyedRng('usage' + i) });
      return Number(result.stats.find(stat => stat.label === label)!.value);
    }).reduce((a, b) => a + b);
    expect(usage(0.45)).toBeLessThan(usage(1) * 0.65);
  });
});
