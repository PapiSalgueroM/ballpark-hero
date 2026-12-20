import { describe, expect, it, vi } from 'vitest';
import { clubKeyOf } from '../data/clubRivalries';
import { globalCups } from './clubManagerGlobalCups';

const europe = ['Manchester City', 'Man City', 'Chelsea', 'PSG', 'Paris Saint-Germain', 'Real Madrid', 'Barcelona', 'Inter Milan',
  'Borussia Dortmund', 'Dortmund', 'Bayern Munich', 'Juventus', 'Liverpool', 'Porto', 'Benfica', 'Arsenal'];
const tier = (club: string) => club.length % 4 + 1;

describe('Club Manager global cups after 2025', () => {
  it('keeps the European champion out of four qualifiers and rotates the opening hosts', () => {
    expect(globalCups(2025, 'save', europe, tier)).toEqual({ annual: [] });
    expect(globalCups(2029, 'save', [], tier)).toEqual({ annual: [] });
    for (const year of [2026, 2027, 2028, 2030, 2031, 2032]) {
      const cup = globalCups(year, 'save', [europe[0]], tier);
      expect(cup.world).toBeUndefined();
      const [opening, second, americas, challenger, final] = cup.annual;
      expect(cup.annual).toHaveLength(5);
      expect(new Set(cup.annual.flatMap(match => [match.home, match.away])).size).toBe(6);
      expect(['Al Ahly', 'Mamelodi Sundowns', 'Pyramids', 'Wydad Casablanca', 'Esperance'])
        .toContain(year % 2 ? opening.home : second.home);
      expect(second.away).toBe(opening.winner);
      expect(challenger).toMatchObject({ home: americas.winner, away: second.winner });
      expect(final).toMatchObject({ home: europe[0], away: challenger.winner });
    }
  });

  it('uses 12 distinct European entrants in qualification order, including the champion only once', () => {
    expect(globalCups(2029, 'save', europe.slice(0, -2), tier).world).toBeUndefined();
    for (const year of [2029, 2033, 2037]) {
      const { annual, world } = globalCups(year, 'save', europe, tier);
      expect(world!.matches).toHaveLength(63);
      expect(world!.matches.at(-1)).toMatchObject({ stage: 'Final', winner: world!.champion });
      const groups = Object.values(world!.tables);
      const field = groups.flat().map(row => row.club);
      expect(new Set(field.map(clubKeyOf)).size).toBe(32);
      expect(field.filter(club => europe.includes(club))).toHaveLength(12);
      expect(field).not.toContain('Man City');
      expect(field).not.toContain('Paris Saint-Germain');
      expect(field).not.toContain('Dortmund');
      expect(field).not.toContain('Arsenal');
      for (const match of annual) expect(field).toEqual(expect.arrayContaining([match.home, match.away]));
      for (const group of groups) {
        expect(group).toHaveLength(4);
        expect([1, 2]).toContain(group.filter(row => europe.includes(row.club)).length);
        expect(group.every(row => row.played === 3)).toBe(true);
      }
    }
  });

  it('uses separate match priorities without changing qualification, annual results or the shared random stream', () => {
    const annual = vi.fn(tier);
    const world = vi.fn((club: string) => club === europe[0] ? 1 : 5);
    const shared = vi.spyOn(Math, 'random');
    try {
      const adjusted = globalCups(2029, 'save', europe, annual, world);
      expect(annual).toHaveBeenCalledTimes(10);
      expect(world).toHaveBeenCalledTimes(126);
      const baseline = globalCups(2029, 'save', europe, tier);
      expect(baseline.annual).toEqual(adjusted.annual);
      const fixtures = (cup: typeof baseline) => cup.world!.matches.slice(0, 48).map(m => [m.home, m.away]);
      expect(fixtures(baseline)).toEqual(fixtures(adjusted));
      expect(globalCups(2029, 'save', europe, tier, tier)).toEqual(baseline);
      expect(shared).not.toHaveBeenCalled();
    } finally {
      shared.mockRestore();
    }
  });
});
