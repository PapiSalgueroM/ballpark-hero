import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SerieBSurvivalReview } from '@/components/club-manager/SerieBSurvivalReview';
import { prima2011, serieBSurvival, thirdTierPromotion } from '@/lib/clubManagerItalianSurvival';

function standings(year: number, gap: number) {
  const n = year < 2018 ? 22 : year === 2018 ? 19 : 20;
  return Array.from({ length: n }, (_, i) => ({
    club: 'Club ' + (i + 1), pts: 38 + (n - 4 - i) * 2 + (i < n - 4 ? gap - 2 : 0),
  }));
}

describe('Serie B survival', () => {
  it.each(Array.from({ length: 15 }, (_, i) => 2011 + i))('uses the bottom five and four-point cutoff in %i', year => {
    const rows = standings(year, 4);
    const [a, b, ...bottom] = rows.slice(-5).map(r => r.club);
    const tied = serieBSurvival(year, rows, h => h === b ? [0, 0] : [2, 2])!;
    expect(tied.games.map(g => [g.home, g.away])).toEqual([[b, a], [a, b]]);
    // The lower side has two away goals. League position still decides it.
    expect([tied.stayed, tied.decision, tied.out]).toEqual([a, 'seed', [b, ...bottom]]);
    const upset = serieBSurvival(year, rows, h => h === b ? [3, 0] : [1, 1])!;
    expect([upset.stayed, upset.decision, upset.out]).toEqual([b, 'score', [a, ...bottom]]);
    const clear = serieBSurvival(year, standings(year, 5), () => { throw Error('unexpected match'); })!;
    expect([clear.games, clear.stayed, clear.out]).toEqual([[], a, [b, ...bottom]]);
  });

  it('uses the era rule on equal points and counts extra time once', () => {
    const old = serieBSurvival(2014, standings(2014, 0), (_, __, stage) => {
      expect(stage).toBe('regulation');
      return [0, 0];
    })!;
    expect(old.decision).toBe('seed');
    const newer = serieBSurvival(2015, standings(2015, 0), (_, __, stage) => {
      expect(stage).not.toBe('penalties');
      return stage === 'extra' ? [0, 1] : [1, 0];
    })!;
    expect(newer.stayed).toBe(newer.lower);
    const html = renderToStaticMarkup(<SerieBSurvivalReview result={newer} club={newer.upper} promoted={[]} />);
    expect(html).toContain('Aggregate · Club 18 1-2 Club 19');
    expect(html).toContain('Club 19 stay up after extra time.');
    expect(html).toContain('You’ve gone down with Club 18.');
  });

  it('keeps shootout goals out of the aggregate and lists the winner first', () => {
    for (const home of [true, false]) {
      const tie = serieBSurvival(2025, standings(2025, 0), (_, __, stage) =>
        stage === 'penalties' ? home ? [5, 4] : [4, 5] : [1, 1])!;
      const winner = home ? tie.upper : tie.lower;
      expect(tie.stayed).toBe(winner);
      const html = renderToStaticMarkup(<SerieBSurvivalReview result={tie} club={winner} promoted={[]} />);
      expect(html).toContain('Aggregate · Club 16 3-3 Club 17');
      expect(html).toContain(winner + ' stay up on penalties, 5-4.');
      expect(html).not.toContain('gone down');
    }
  });

  it('rejects an invalid year, size, duplicate or unordered table', () => {
    const rows = standings(2011, 1);
    const never = (): never => { throw Error('invalid draw'); };
    expect(serieBSurvival(2010, rows, never)).toBeNull();
    expect(serieBSurvival(2018, rows, never)).toBeNull();
    expect(serieBSurvival(2011, [rows[1], ...rows.slice(1)], never)).toBeNull();
    expect(serieBSurvival(2011, [...rows].reverse(), never)).toBeNull();
  });

  it('draws four distinct group winners independent of input order', () => {
    const field = [...prima2011, 'Frosinone', 'Portogruaro', 'Piacenza', 'Triestina'];
    const draw = (list: string[], seed = 913) => thirdTierPromotion(list, seed, 2011, {});
    const winners = draw(field)!;
    expect(winners).toHaveLength(4);
    expect(new Set(winners).size).toBe(4);
    expect(winners.every(c => field.includes(c))).toBe(true);
    expect(draw([...field].reverse())).toEqual(winners);
    expect(draw(field, 914)).not.toEqual(winners);
    expect(draw(field.slice(1))).toBeNull();
    expect(draw([field[1], ...field.slice(1)])).toBeNull();
  });
});
