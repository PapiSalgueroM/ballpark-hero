import { describe, expect, it, vi } from 'vitest';
import { beginHistoricalMatch, playHistoricalPeriod, readHistoricalMatch, SPAIN_1950_MATCH } from '@/lib/clubManagerHistoricalMatch';

const seed = (index: number) => index.toString(16).padStart(32, '0');

describe('the September 1950 historical match', () => {
  it('plays two deterministic halves and never reapplies a half or changes the stored first half', () => {
    expect(SPAIN_1950_MATCH).toMatchObject({ date: '1950-09-10', home: 'Atlético de Bilbao', away: 'Atlético de Madrid' });
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Historical match used the career RNG'); });
    try {
      const opening = beginHistoricalMatch(seed(21), 'home');
      const halftime = playHistoricalPeriod(opening, 0, 'balanced')!;
      const fulltime = playHistoricalPeriod(halftime, 1, 'attack')!;
      expect(playHistoricalPeriod(halftime, 0, 'balanced')).toBeNull();
      expect(playHistoricalPeriod(fulltime, 2, 'balanced')).toBeNull();
      expect(fulltime.halves.slice(0, 1)).toEqual(halftime.halves);
      expect(playHistoricalPeriod(halftime, 1, 'attack')).toEqual(fulltime);
      expect(readHistoricalMatch(JSON.stringify(fulltime))).toEqual(fulltime);
      expect(readHistoricalMatch(JSON.stringify({ ...fulltime, fixtureId: 'unknown' }))).toBeNull();
      const changed = structuredClone(fulltime);
      changed.halves[0].home++;
      expect(readHistoricalMatch(JSON.stringify(changed))).toBeNull();
    } finally {
      random.mockRestore();
    }
  });

  it('changes scoring opportunities when either manager changes tactics at halftime', () => {
    for (const side of ['home', 'away'] as const) {
      const values = { attack: 0, balanced: 0, defend: 0 };
      for (let i = 1; i <= 96; i++) {
        const halftime = playHistoricalPeriod(beginHistoricalMatch(seed(i), side), 0, 'balanced')!;
        for (const tactic of ['attack', 'balanced', 'defend'] as const) {
          const result = playHistoricalPeriod(halftime, 1, tactic)!;
          expect(result.halves[0]).toEqual(halftime.halves[0]);
          values[tactic] += result.halves[1][side];
        }
      }
      expect(values.attack).toBeGreaterThan(values.balanced);
      expect(values.balanced).toBeGreaterThan(values.defend);
    }
  });
});
