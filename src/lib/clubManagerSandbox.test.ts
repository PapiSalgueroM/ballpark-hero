import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMarket, loadCareer, oppRosterFor, oppStrengthVsMe, saveCareer, startCareer, type CareerState } from './clubManager';
import { keyedRng } from './keyedRng';
import { postsScore } from './clubManagerStart';
import { editSandbox, sandboxRoster } from './clubManagerSandbox';

// Opening transfers run before sandbox editing. Seed only the career creation
// so the Arsenal edits and the already-sold case each have a known owner.
function everton(seed: number) {
  const draw = vi.spyOn(Math, 'random').mockImplementation(keyedRng(`Everton sandbox ${seed}`));
  try { return startCareer('Everton'); } finally { draw.mockRestore(); }
}

describe('Club Manager sandbox', () => {
  let ranked: CareerState;
  let career: CareerState;
  beforeEach(() => {
    localStorage.clear();
    ranked = everton(0);
    career = editSandbox(ranked, { kind: 'enable' })!;
  });
  it('requires a permanent opt-in before the budget changes', () => {
    const add = { kind: 'budget', millions: 25 } as const;
    expect(editSandbox(ranked, add)).toBeNull();
    expect(postsScore(ranked)).toBe(true);
    expect(postsScore(career)).toBe(false);
    const richer = editSandbox(career, add)!;
    expect(richer.budget).toBe(ranked.budget + 25);
    expect(editSandbox(richer, { ...add, millions: NaN })).toBeNull();
    expect(editSandbox(richer, { kind: 'enable' })).toBeNull();
    saveCareer(richer);
    const loaded = loadCareer()!;
    expect(loaded.sandbox).toBe(true);
    expect(postsScore(loaded)).toBe(false);
    expect(loaded.budget).toBe(richer.budget);
    expect(ranked.sandbox).toBeUndefined();
  });
  it('creates a fictional rival player, changes their overall, then moves them into and out of the real squad', () => {
    const create = { kind: 'create', club: 'Arsenal', name: 'Rowan Testwell', nation: 'Scotland', position: 'ST', age: 19, overall: 72 } as const;
    const created = editSandbox(career, create)!;
    expect(oppRosterFor(created, 'Arsenal').find(p => p.n === create.name)).toMatchObject({ r: 72, g: true, nation: 'Scotland' });
    const selection = sandboxRoster(created, 'Arsenal').find(p => p.player.name === create.name)!;
    const changed = editSandbox(created, { kind: 'rate', club: 'Arsenal', id: selection.id, overall: 84 })!;
    expect(oppRosterFor(changed, 'Arsenal').find(p => p.n === create.name)?.r).toBe(84);
    expect(buildMarket(changed).find(p => p.name === create.name)?.rating).toBe(84);
    const signed = editSandbox(changed, { kind: 'move', club: 'Arsenal', id: selection.id, destination: 'Everton' })!;
    expect(signed.squad.filter(p => p.name === create.name)).toHaveLength(1);
    expect(oppRosterFor(signed, 'Arsenal').some(p => p.n === create.name)).toBe(false);
    const id = signed.squad.find(p => p.name === create.name)!.id;
    expect(signed.squad.find(p => p.id === id)?.nation).toBe('Scotland');
    const setNation = { kind: 'nation', club: 'Everton', id, nation: 'Japan' } as const;
    expect(editSandbox(signed, { ...setNation, nation: '__proto__' })).toBeNull();
    const revised = editSandbox(signed, setNation)!;
    expect(revised.squad.find(p => p.id === id)?.nation).toBe('Japan');
    const lowered = editSandbox(revised, { kind: 'rate', club: 'Everton', id, overall: 65 })!;
    expect(lowered.squad.find(p => p.id === id)?.rating).toBe(65);
    const moved = editSandbox(lowered, { kind: 'move', club: 'Everton', id, destination: 'Chelsea' })!;
    expect(moved.squad.some(p => p.name === create.name)).toBe(false);
    saveCareer(moved);
    const loaded = loadCareer()!;
    expect(oppRosterFor(loaded, 'Chelsea').filter(p => p.n === create.name)).toMatchObject([{ r: 65, g: true, nation: 'Japan' }]);
    expect(loaded.budget).toBe(career.budget);
  });
  it('moves an existing rival between two other clubs and creates a player directly in the managed club', () => {
    const before = sandboxRoster(career, 'Arsenal').find(p => p.player.name === 'Bukayo Saka')!;
    expect(editSandbox(career, { kind: 'nation', club: 'Arsenal', id: before.id, nation: 'Japan' })).toBeNull();
    const moved = editSandbox(career, { kind: 'move', club: 'Arsenal', id: before.id, destination: 'Chelsea' })!;
    expect(oppRosterFor(moved, 'Chelsea').filter(p => p.n === before.player.name)).toHaveLength(1);
    expect(oppRosterFor(moved, 'Arsenal').some(p => p.n === before.player.name)).toBe(false);
    const input = { kind: 'create', club: 'Everton', name: 'Robin Testwell', position: 'GK', age: 23, overall: 75 } as const;
    const next = editSandbox(moved, input)!;
    expect(next.squad.find(p => p.name === input.name)).toMatchObject({ rating: 75, position: 'GK', generated: true });
    expect(editSandbox(next, input)).toBeNull();
    expect(editSandbox(next, { ...input, name: 'Bukayo Saka' })).toBeNull();
    expect(editSandbox(next, { ...input, name: 'Pitch Testwell', overall: 100 })).toBeNull();
    expect(postsScore(next)).toBe(false);
  });
  it('keeps an opening transfer at its new club and rejects stale Arsenal edits', () => {
    const sold = editSandbox(everton(4), { kind: 'enable' })!;
    const name = 'Bukayo Saka';
    const id = sandboxRoster(career, 'Arsenal').find(row => row.player.name === name)!.id;
    expect(sold.transferLog).toContainEqual(expect.objectContaining({ name, from: 'Arsenal', to: 'Liverpool', week: 0 }));
    expect(editSandbox(sold, { kind: 'rate', club: 'Arsenal', id, overall: 40 })).toBeNull();
    saveCareer(sold);
    const loaded = loadCareer()!;
    expect(sandboxRoster(loaded, 'Arsenal').some(row => row.player.name === name)).toBe(false);
    expect(sandboxRoster(loaded, 'Liverpool').filter(row => row.player.name === name)).toHaveLength(1);
  });
  it('changes the strength used in matches and keeps the rival player selected across edits', () => {
    const club = 'Arsenal';
    const star = sandboxRoster(career, club).find(row => row.player.name === 'Bukayo Saka')!;
    const weakened = editSandbox(career, { kind: 'rate', club, id: star.id, overall: 40 })!;
    expect(oppStrengthVsMe(weakened, club)).toBeLessThan(oppStrengthVsMe(career, club));
    const improved = editSandbox(weakened, { kind: 'rate', club, id: star.id, overall: 99 })!;
    expect(oppStrengthVsMe(improved, club)).toBeGreaterThan(oppStrengthVsMe(career, club));
    expect(oppStrengthVsMe(improved, 'Chelsea')).toBe(oppStrengthVsMe(career, 'Chelsea'));
    saveCareer(improved);
    expect(oppStrengthVsMe(loadCareer()!, club)).toBe(oppStrengthVsMe(improved, club));
  });
});
