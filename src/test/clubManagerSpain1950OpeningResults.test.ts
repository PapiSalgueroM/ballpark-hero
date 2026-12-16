import { describe, expect, it } from 'vitest';
import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_OPENING_RESULTS } from '@/data/clubManagerSpain1950OpeningResults';

describe('1950-51 Spanish Primera División opening round archive', () => {
  it('matches the confirmed round and period-name teams in their correct home and away roles', () => {
    expect(SPAIN_1950_OPENING.date).toBe('1950-09-10');
    expect(SPAIN_1950_OPENING_RESULTS.map(({ home, away }) => ({ home, away })))
      .toEqual(SPAIN_1950_OPENING.fixtures);
  });

  it('keeps all eight published finals attached to the same fixtures', () => {
    const scores = SPAIN_1950_OPENING_RESULTS.map(({ home, away, homeGoals, awayGoals }) =>
      [home, away, homeGoals, awayGoals]);
    expect(scores).toEqual([
      ['CD Alcoyano', 'Real Santander', 3, 3],
      ['Atlético de Bilbao', 'Atlético de Madrid', 4, 0],
      ['CF Barcelona', 'Real Sociedad', 8, 2],
      ['Deportivo de La Coruña', 'Real Valladolid Deportivo', 0, 1],
      ['UD Lérida', 'Celta de Vigo', 2, 3],
      ['Real Madrid', 'RCD Español', 6, 2],
      ['Sevilla FC', 'Real Murcia', 5, 0],
      ['Valencia CF', 'CD Málaga', 3, 1],
    ]);
  });
});
