import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dailyUfcFighters, uniqueUfcFighters } from '@/data/ufcFighters';
import { keyedRng } from '@/lib/keyedRng';
import { divisionProgress, pickDivisionFighter, readDivisionRun, startDivisionRun } from '@/lib/ufcDivisionRun';

const additions = [
  ['Cory Sandhagen', 'Bantamweight'],
  ['Kai Kara-France', 'Flyweight'],
  ['Daniel Cormier', 'Heavyweight'],
] as const;

describe('UFC Guesser expansion', () => {
  it('retains the published Daily answers in their original order', () => {
    const names = dailyUfcFighters.map(fighter => fighter.name);
    expect(names).toHaveLength(90);
    expect(createHash('sha256').update(JSON.stringify(names)).digest('hex'))
      .toBe('dcc83cf611d058cac12513c0ab6dc257a2ffbab6f449aa11282ec087fb77d1b9');
    expect(uniqueUfcFighters.slice(93, 96).map(row => row.name)).toEqual(additions.map(([name]) => name));
  });

  it.each(additions)('keeps a saved division intact and accepts %s on a fresh draw', (name, division) => {
    const old = uniqueUfcFighters.slice(0, 93).filter(fighter => fighter.weightClass === division);
    const targets = old.slice(0, 3).map(row => row.name);
    const saved = { pool: old, targets, date: '2026-11-12', picks: targets.slice(0, 1), gaveUp: false };
    const restored = readDivisionRun(JSON.stringify(saved))!;
    expect(restored).toEqual(saved);
    expect(pickDivisionFighter(restored, name)).toBe(restored);
    let fresh = startDivisionRun(division, '2026-12-20', keyedRng(name))!;
    for (let i = 0; fresh.targets[0] !== name && i < 256; i++) {
      fresh = startDivisionRun(division, '2026-12-20', keyedRng(name + i))!;
    }
    expect(fresh.targets[0]).toBe(name);
    const next = pickDivisionFighter(fresh, name);
    expect(divisionProgress(next).solved).toBe(1);
    expect(readDivisionRun(JSON.stringify(next))).toEqual(next);
  });
});
