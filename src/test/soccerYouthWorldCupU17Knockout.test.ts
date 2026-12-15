import { describe, expect, it } from 'vitest';
import { YOUTH_WORLD_CUPS_2025, type YouthWorldCupGroupId } from '@/data/soccerYouthWorldCup2025';
import { drawU17WorldCupKnockout2025 } from '@/lib/soccerYouthWorldCupU17Knockout';

const groupRows = YOUTH_WORLD_CUPS_2025[1].groups;
const teams = (positions: readonly (readonly [YouthWorldCupGroupId, string])[]) =>
  positions.map(([group, nation]) => ({ group, nation }));
// Published R32 seed ranks and opening draw, verified against the official pre-draw rules,
// tournament schedule and independent group and knockout match archive.
// https://www.fifa.com/en/tournaments/mens/u17worldcup/qatar-2025/articles/qualified-teams-round-of-32
// https://www.rsssf.org/tablesw/wc-u17-2025.html
const ranked = {
  editionId: 'u17-2025' as const,
  rankedWinners: teams([
    ['D', 'Argentina'], ['L', 'Austria'], ['A', 'Italy'], ['I', 'USA'], ['H', 'Brazil'], ['C', 'Senegal'],
    ['E', 'Venezuela'], ['F', 'Switzerland'], ['J', 'Ireland'], ['B', 'Japan'], ['G', 'Germany'], ['K', 'France'],
  ]),
  rankedRunnersUp: teams([
    ['H', 'Zambia'], ['C', 'Croatia'], ['F', 'South Korea'], ['B', 'Portugal'], ['D', 'Belgium'], ['E', 'England'],
    ['J', 'Uzbekistan'], ['L', 'Mali'], ['I', 'Burkina Faso'], ['G', 'Colombia'], ['A', 'South Africa'], ['K', 'Canada'],
  ]),
  rankedThirds: teams([
    ['G', 'North Korea'], ['E', 'Egypt'], ['K', 'Uganda'], ['J', 'Paraguay'],
    ['B', 'Morocco'], ['I', 'Czech Republic'], ['D', 'Tunisia'], ['F', 'Mexico'],
  ]),
};

describe('Qatar 2025 youth knockout', () => {
  it('reproduces the dated draw and both actual same-group swaps', () => {
    const fixtures = drawU17WorldCupKnockout2025(ranked)!;
    expect(fixtures.map(match => [match.number, match.date, match.home, match.away])).toEqual([
      [73, '2025-11-14', 'Argentina', 'Mexico'],
      [74, '2025-11-15', 'Austria', 'Tunisia'],
      [75, '2025-11-15', 'Italy', 'Czech Republic'],
      [76, '2025-11-14', 'USA', 'Morocco'],
      [77, '2025-11-14', 'Brazil', 'Paraguay'],
      [78, '2025-11-15', 'Senegal', 'Uganda'],
      [79, '2025-11-15', 'Venezuela', 'North Korea'],
      [80, '2025-11-14', 'Switzerland', 'Egypt'],
      [81, '2025-11-14', 'Ireland', 'Canada'],
      [82, '2025-11-15', 'Japan', 'South Africa'],
      [83, '2025-11-15', 'Germany', 'Burkina Faso'],
      [84, '2025-11-14', 'France', 'Colombia'],
      [85, '2025-11-14', 'Zambia', 'Mali'],
      [86, '2025-11-15', 'Croatia', 'Uzbekistan'],
      [87, '2025-11-15', 'South Korea', 'England'],
      [88, '2025-11-14', 'Portugal', 'Belgium'],
    ]);
    const groups = new Map(groupRows.flatMap(({ id, teams }) => teams.map(team => [team, id])));
    expect(fixtures.every(match => groups.get(match.home) !== groups.get(match.away))).toBe(true);
    expect(new Set(fixtures.flatMap(match => [match.home, match.away])).size).toBe(32);
  });

  it('uses accepted winners for progression and supplies both matches on the final day', () => {
    const winners = {
      73: 'Mexico', 74: 'Austria', 75: 'Italy', 76: 'Morocco',
      77: 'Brazil', 78: 'Uganda', 79: 'North Korea', 80: 'Switzerland',
      81: 'Ireland', 82: 'Japan', 83: 'Burkina Faso', 84: 'France',
      85: 'Mali', 86: 'Uzbekistan', 87: 'England', 88: 'Portugal',
      89: 'Portugal', 90: 'Austria', 91: 'Italy', 92: 'Morocco',
      93: 'Brazil', 94: 'Burkina Faso', 95: 'Japan', 96: 'Switzerland',
      97: 'Portugal', 98: 'Austria', 99: 'Italy', 100: 'Brazil',
      101: 'Portugal', 102: 'Austria',
    };
    expect(drawU17WorldCupKnockout2025(ranked, { 73: 'Mexico' })).toHaveLength(16);
    expect(drawU17WorldCupKnockout2025(ranked, { 73: 'Mexico', 88: 'Portugal' })?.at(-1))
      .toMatchObject({ number: 89, date: '2025-11-18', home: 'Mexico', away: 'Portugal' });
    const playoffs = drawU17WorldCupKnockout2025(ranked, winners)!;
    expect(playoffs).toHaveLength(32);
    expect(playoffs.slice(-4).map(match => [match.stage, match.date, match.home, match.away])).toEqual([
      ['semifinal', '2025-11-24', 'Portugal', 'Brazil'],
      ['semifinal', '2025-11-24', 'Austria', 'Italy'],
      ['third-place', '2025-11-27', 'Brazil', 'Italy'],
      ['final', '2025-11-27', 'Portugal', 'Austria'],
    ]);
  });

  it('refuses an incomplete seed pool, different edition, repeated nation or impossible winner', () => {
    expect(drawU17WorldCupKnockout2025({ ...ranked, editionId: 'u20-2025' })).toBeNull();
    expect(drawU17WorldCupKnockout2025({ ...ranked, rankedThirds: ranked.rankedThirds.slice(1) })).toBeNull();
    expect(drawU17WorldCupKnockout2025({ ...ranked, rankedThirds: [ranked.rankedWinners[0], ...ranked.rankedThirds.slice(1)] })).toBeNull();
    expect(drawU17WorldCupKnockout2025(ranked, { 73: 'France' })).toBeNull();
    expect(drawU17WorldCupKnockout2025(ranked, { 104: 'Portugal' })).toBeNull();
  });
});
