import { describe, expect, it } from 'vitest';
import { formats } from './catalog';
import { act, createWorld, endOfSeason, type World } from './engine';
import type { Job, SportFormat } from './format';
import { move, offers } from './market';
import { readWorld } from './storage';

const jobs: readonly Job[] = ['athlete', 'manager'];
const cases = formats.flatMap(format => jobs.map(job => ({ format, id: format.id, job })));

function opening(format: SportFormat, job: Job): World {
  return createWorld(format, job, 'Avery Market', format.roles[0], 1, `market|${format.id}|${job}`);
}

function completed(format: SportFormat, job: Job): World {
  let world = opening(format, job);
  while (!endOfSeason(format, world)) {
    const next = act(format, world, { type: 'compete', plan: { tactic: 0, prep: 2, choice: 0 } });
    if (next === world) throw new Error('The season fixture could not progress');
    world = next;
  }
  return world;
}

describe('Career World offseason moves', () => {
  it.each(cases)('swaps the right roles in $id $job and keeps the result history', ({ format, job }) => {
    const world = completed(format, job);
    const original = JSON.stringify(world);
    const list = offers(world);
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list.map(offer => offer.team)).size).toBe(list.length);
    const offer = list[0];
    const target = world.field[offer.index];
    expect(offer.description).toContain(target.team);
    expect(offer.description).toMatch(/finished #\d/);
    expect(offer.description).toMatch(/Trust .*morale/);
    const moved = move(world, offer.index);
    expect(JSON.stringify(world)).toBe(original);
    expect(moved.field.map(row => row.id)).toEqual(world.field.map(row => row.id));
    expect(moved.field[0]).toMatchObject({
      id: 0, team: target.team, skills: world.field[0].skills, rating: world.field[0].rating,
    });
    expect(moved.field[offer.index].team).toBe(world.field[0].team);
    expect(moved).toMatchObject({
      name: world.name, xp: world.xp, levels: world.levels, events: world.events, history: world.history,
      resources: world.resources - offer.fee, trust: world.trust + offer.trustChange, morale: world.morale + offer.moraleChange,
    });
    expect(moved.resources).toBeGreaterThanOrEqual(0);
    expect(moved.ledger[0]).toContain(offer.team);
    expect(offers(moved)).toEqual([]);
    expect(move(moved, offer.index)).toBe(moved);
    expect(readWorld(JSON.stringify(moved), format, job)).toEqual(moved);

    const racing = format.id === 'f1' || format.id === 'nascar';
    const namedClub = world.field[0].name === world.field[0].team;
    if (job === 'manager' || namedClub) {
      expect(moved.field[0].name).toBe(target.name);
      expect(moved.field[offer.index].name).toBe(world.field[0].name);
    } else {
      expect(moved.field[0].name).toBe('Avery Market');
      expect(moved.field[offer.index].name).toBe(target.name);
    }
    if (racing) {
      expect(offer.index % 2).toBe(0);
      expect(offer.description).toContain(world.field[offer.index + 1].name);
      expect(moved.field[1]).toEqual({ ...world.field[offer.index + 1], id: 1 });
      expect(moved.field[offer.index + 1]).toEqual({ ...world.field[1], id: offer.index + 1 });
      for (let i = 0; i < moved.field.length; i += 2) {
        expect(moved.field[i].team).toBe(moved.field[i + 1].team);
      }
    }
  });

  it('offers different results-based terms and enforces funds and season boundaries', () => {
    const format = formats.find(item => item.id === 'cfb')!;
    const active = opening(format, 'athlete');
    expect(offers(active)).toEqual([]);
    expect(move(active, 1)).toBe(active);
    const ended = completed(format, 'athlete');
    const archive = ended.history[0];
    const prior = archive.standings.find(row => row.team === ended.field[0].team)!;
    const rivals = archive.standings.filter(row => row !== prior);
    const successful = { ...ended, trust: 95, morale: 96, history: [
      { ...archive, finish: 2, standings: [rivals[0], prior, ...rivals.slice(1)] },
    ] };
    const list = offers(successful);
    expect(list.map(offer => offer.fee)).toEqual([2600, 0, -1800]);
    const premium = list[0];
    expect(premium.index).toBe(successful.field.find(row => row.team === rivals[0].team)?.id);
    expect(premium).toMatchObject({ trustChange: 4, moraleChange: 4 });
    expect(premium.description).toContain('Pay a $2,600 relocation fee.');
    expect(list[2].description).toContain('Receive a $1,800 signing bonus.');

    const poor = { ...successful, resources: 0 };
    expect(offers(poor).every(offer => offer.fee <= 0)).toBe(true);
    expect(move(poor, premium.index)).toBe(poor);
    expect(move(successful, 0)).toBe(successful);
    expect(move(successful, 10000)).toBe(successful);
    expect(offers({ ...successful, retired: true })).toEqual([]);
    const lastYear = { ...successful, season: 4, history: [archive, archive, archive, { ...archive, season: 4 }] };
    expect(offers(lastYear)).toEqual([]);
    expect(move(lastYear, premium.index)).toBe(lastYear);
  });
});
