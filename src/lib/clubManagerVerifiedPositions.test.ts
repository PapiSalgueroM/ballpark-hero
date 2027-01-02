import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureEraRosters, engineRegistrations, fitPenalty,
  FORMATIONS, heldPositions, loadCareer, restoreEngineRegistrations, retrainRefusal,
  startCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const registrations = engineRegistrations();
const leftWing = FORMATIONS.find(formation => formation.name === '4-3-3')!.slots.find(slot => slot.label === 'LW')!;
const neymar = (career: CareerState) => career.squad.find(player => player.name === 'Neymar')!;

beforeAll(async () => {
  await ensureEraRosters('era2015');
  await ensureEraRosters('now');
});

afterEach(() => {
  restoreEngineRegistrations(registrations);
  vi.restoreAllMocks();
});

describe('Club Manager verified positions', () => {
  it('fits 2015 Barcelona Neymar at left wing without affecting the Santos snapshot', () => {
    const barcelona = neymar(startCareer('Barcelona', 'era2015'));
    const santos = neymar(startCareer('Santos', 'now'));

    expect(heldPositions(barcelona)).toEqual(['CAM', 'LW']);
    expect(fitPenalty(barcelona, leftWing)).toBe(0);
    expect(heldPositions(santos)).toEqual(['CAM']);
    expect(fitPenalty(santos, leftWing)).toBe(6);
  });

  it('restores verified eligibility for an older Barcelona save while retaining learned roles', () => {
    const career = startCareer('Barcelona', 'era2015');
    const player = neymar(career);
    const old = { ...player, verifiedPositions: undefined, secondaryPositions: ['CM', 'RW'] as const };
    const restored = loadCareer(JSON.stringify({
      ...career, squad: career.squad.map(row => row.id === old.id ? old : row),
    }))!;
    const updated = neymar(restored);

    expect(updated).toMatchObject({ id: old.id, position: 'CAM', secondaryPositions: ['CM', 'RW'] });
    expect(heldPositions(updated)).toEqual(['CAM', 'CM', 'RW', 'LW']);
    expect(retrainRefusal(updated, 'LW')).toBe('He already plays LW.');
    expect(retrainRefusal(updated, 'LM', 'LW')).toBe('Choose one of his two learned positions to replace when training finishes.');
    expect(retrainRefusal(updated, 'LM', 'CM')).toBeNull();
  });

  it('keeps the CAM origin key and one owner after a transfer and reload', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    const career = { ...startCareer('Chelsea', 'era2015'), budget: 1000, wageCap: 1000 };
    const target = buildMarket(career).find(player => player.name === 'Neymar')!;
    const signed = buyPlayer(career, target)!;
    const acquired = neymar(signed);
    expect(acquired.worldRosterKey).toBe(JSON.stringify(['era2015', 'Barcelona', 'Neymar', 'CAM', 1993, 0]));

    const restored = loadCareer(JSON.stringify({
      ...signed,
      squad: signed.squad.map(row => row.id === acquired.id ? { ...row, verifiedPositions: undefined } : row),
    }))!;
    expect(neymar(restored).worldRosterKey).toBe(acquired.worldRosterKey);
    expect(fitPenalty(neymar(restored), leftWing)).toBe(0);
    expect(worldRosterFor(restored, 'Barcelona').filter(player => player.n === 'Neymar')).toHaveLength(0);
    expect(worldRosterFor(restored, 'Chelsea').filter(player => player.n === 'Neymar')).toHaveLength(1);
  });
});
