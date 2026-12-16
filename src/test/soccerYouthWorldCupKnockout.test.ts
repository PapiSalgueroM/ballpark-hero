import { describe, expect, it } from 'vitest';
import { YOUTH_WORLD_CUPS_2025, type YouthWorldCupGroupId } from '@/data/soccerYouthWorldCup2025';
import { drawYouthWorldCupKnockout2025 } from '@/lib/soccerYouthWorldCupKnockout';

// Seed order stands in for finished groups for both model controls. Real 2025 finishes are below.
const seededGroups = YOUTH_WORLD_CUPS_2025[0].groups;
const positions = seededGroups.map(({ id, teams }) => ({ group: id, teams }));
const references = [
  ['ABCD', 'CDAB'], ['ABCE', 'CABE'], ['ABCF', 'CABF'],
  ['ABDE', 'DABE'], ['ABDF', 'DABF'], ['ABEF', 'EABF'],
  ['ACDE', 'CDAE'], ['ACDF', 'CDAF'], ['ACEF', 'CAFE'],
  ['ADEF', 'DAFE'], ['BCDE', 'CDBE'], ['BCDF', 'CDBF'],
  ['BCEF', 'ECBF'], ['BDEF', 'EDBF'], ['CDEF', 'CDFE'],
] as const;

describe('Chile 2025 youth knockout', () => {
  it.each(references)('matches the regulation for best third places %s', (qualified, assigned) => {
    const draw = drawYouthWorldCupKnockout2025('u20-2025', positions, [...qualified].reverse() as YouthWorldCupGroupId[])!;
    expect(draw).toHaveLength(8);
    const thirdPlacesByGroup = seededGroups.map(({ id, teams }) => ({ id, team: teams[2] }));
    expect([44, 39, 42, 38].map(number => {
      const away = draw.find(match => match.number === number)!.away;
      return thirdPlacesByGroup.find(row => row.team === away)?.id;
    }).join('')).toBe(assigned);
    expect(new Set(draw.flatMap(match => [match.home, match.away])).size).toBe(16);
    expect(draw.every(match => seededGroups.find(group => group.teams.includes(match.home))?.id
      !== seededGroups.find(group => group.teams.includes(match.away))?.id)).toBe(true);
  });

  it('reproduces the published knockout pairings only from settled placements and supplied winners', () => {
    // The published 2025 standings and bracket are also recorded by RSSSF.
    // https://www.rsssf.org/tablesw/wyc2025.html
    const finished = [
      { group: 'A', teams: ['Japan', 'Chile', 'Egypt', 'New Zealand'] },
      { group: 'B', teams: ['Ukraine', 'Paraguay', 'South Korea', 'Panama'] },
      { group: 'C', teams: ['Morocco', 'Mexico', 'Spain', 'Brazil'] },
      { group: 'D', teams: ['Argentina', 'Italy', 'Australia', 'Cuba'] },
      { group: 'E', teams: ['USA', 'South Africa', 'France', 'New Caledonia'] },
      { group: 'F', teams: ['Colombia', 'Norway', 'Nigeria', 'Saudi Arabia'] },
    ] as const;
    const bestThird: YouthWorldCupGroupId[] = ['B', 'C', 'E', 'F'];
    const first = drawYouthWorldCupKnockout2025('u20-2025', finished, bestThird)!;
    expect(first.map(match => [match.number, match.date, match.home, match.away])).toEqual([
      [37, '2025-10-07', 'Chile', 'Mexico'],
      [38, '2025-10-08', 'Argentina', 'Nigeria'],
      [39, '2025-10-07', 'Ukraine', 'Spain'],
      [40, '2025-10-08', 'Colombia', 'South Africa'],
      [41, '2025-10-09', 'USA', 'Italy'],
      [42, '2025-10-09', 'Morocco', 'South Korea'],
      [43, '2025-10-08', 'Paraguay', 'Norway'],
      [44, '2025-10-08', 'Japan', 'France'],
    ]);
    expect(drawYouthWorldCupKnockout2025('u20-2025', finished, bestThird, { 37: 'Mexico' })).toEqual(first);
    expect(drawYouthWorldCupKnockout2025('u20-2025', finished, bestThird, { 37: 'Mexico', 38: 'Argentina' })?.at(-1))
      .toMatchObject({ number: 45, date: '2025-10-11', home: 'Mexico', away: 'Argentina' });
    const winners = {
      37: 'Mexico', 38: 'Argentina', 39: 'Spain', 40: 'Colombia',
      41: 'USA', 42: 'Morocco', 43: 'Norway', 44: 'France',
      45: 'Argentina', 46: 'Colombia', 47: 'Morocco', 48: 'France',
      49: 'Argentina', 50: 'Morocco',
    };
    const all = drawYouthWorldCupKnockout2025('u20-2025', finished, bestThird, winners)!;
    expect(all).toHaveLength(16);
    expect(all.slice(-4).map(match => [match.stage, match.date, match.home, match.away])).toEqual([
      ['semifinal', '2025-10-15', 'Argentina', 'Colombia'],
      ['semifinal', '2025-10-15', 'Morocco', 'France'],
      ['third-place', '2025-10-18', 'Colombia', 'France'],
      ['final', '2025-10-19', 'Argentina', 'Morocco'],
    ]);
  });

  it('holds incomplete, invalid, and cross-edition draws', () => {
    const bestThird = ['B', 'C', 'E', 'F'] as const;
    expect(drawYouthWorldCupKnockout2025('u17-2025', positions, bestThird)).toBeNull();
    expect(drawYouthWorldCupKnockout2025('u20-2025', positions.slice(1), bestThird)).toBeNull();
    expect(drawYouthWorldCupKnockout2025('u20-2025', positions, ['B', 'B', 'E', 'F'])).toBeNull();
    expect(drawYouthWorldCupKnockout2025('u20-2025', positions, ['B', 'C', 'E', 'L'])).toBeNull();
    const [first, ...rest] = positions;
    const bad = [{ ...first, teams: ['Japan', 'Chile', 'Egypt', 'Panama'] }, ...rest];
    expect(drawYouthWorldCupKnockout2025('u20-2025', bad, bestThird)).toBeNull();
    expect(drawYouthWorldCupKnockout2025('u20-2025', positions, bestThird, { 37: 'USA' })).toBeNull();
    expect(drawYouthWorldCupKnockout2025('u20-2025', positions, bestThird, { 52: 'Chile' })).toBeNull();
  });
});
