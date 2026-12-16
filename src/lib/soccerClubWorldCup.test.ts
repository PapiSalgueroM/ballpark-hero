import { describe, expect, it, vi } from 'vitest';
import { CLUB_WORLD_CUP_2025_GROUPS, clubWorldCup2025Campaign, clubWorldCupAnnualStats, clubWorldCupSeasonStats, readClubWorldCup, simulateClubWorldCup2025 } from './soccerClubWorldCup';

describe('Soccer Career 2025 Club World Cup', () => {
  it('holds the verified 32 clubs and completes the correct 63-match bracket', () => {
    const entrants = Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat();
    expect(new Set(entrants).size).toBe(32);
    expect(CLUB_WORLD_CUP_2025_GROUPS.D).toEqual(['Flamengo', 'Esperance', 'Chelsea', 'LAFC']);
    expect(CLUB_WORLD_CUP_2025_GROUPS.C).toContain('Auckland City');
    expect(entrants).not.toContain('Auckland FC');
    const tournament = simulateClubWorldCup2025('career cup', () => 3);
    expect(tournament).toEqual(simulateClubWorldCup2025('career cup', () => 3));
    const { tables, matches, champion } = tournament;
    const stages = matches.map(match => match.stage);
    expect(stages.filter(stage => stage === 'Group')).toHaveLength(48);
    expect(stages.filter(stage => stage === 'Round of 16')).toHaveLength(8);
    expect(stages.filter(stage => stage === 'Quarterfinal')).toHaveLength(4);
    expect(stages.filter(stage => stage === 'Semifinal')).toHaveLength(2);
    const round16 = matches.filter(match => match.stage === 'Round of 16');
    expect(round16.map(match => [match.home, match.away])).toEqual([
      [tables.A[0].club, tables.B[1].club], [tables.C[0].club, tables.D[1].club],
      [tables.B[0].club, tables.A[1].club], [tables.D[0].club, tables.C[1].club],
      [tables.E[0].club, tables.F[1].club], [tables.G[0].club, tables.H[1].club],
      [tables.H[0].club, tables.G[1].club], [tables.F[0].club, tables.E[1].club],
    ]);
    expect(matches).toHaveLength(63);
    expect(matches.map(match => match.schedule.matchNumber)).toEqual(Array.from({ length: 63 }, (_, index) => index + 1));
    expect(new Set(matches.map(match => match.schedule.venue)).size).toBe(12);
    expect(matches[10].schedule).toEqual({ matchNumber: 11, date: '2025-06-17', venue: 'Inter&Co Stadium' });
    expect(matches[38].schedule).toEqual({ matchNumber: 39, date: '2025-06-24', venue: 'Camping World Stadium' });
    expect(matches[48].schedule).toEqual({ matchNumber: 49, date: '2025-06-28', venue: 'Lincoln Financial Field' });
    expect(matches[59].schedule).toEqual({ matchNumber: 60, date: '2025-07-05', venue: 'MetLife Stadium' });
    expect(matches.at(-1)).toMatchObject({ stage: 'Final', winner: champion,
      schedule: { matchNumber: 63, date: '2025-07-13', venue: 'MetLife Stadium' } });
    for (const table of Object.values(tables)) expect(table.map(row => row.played)).toEqual([3, 3, 3, 3]);
    for (const match of matches.filter(match => match.stage !== 'Group')) {
      expect([match.home, match.away]).toContain(match.winner);
      expect(Boolean(match.extraTime)).toBe(match.homeGoals === match.awayGoals);
      expect(Boolean(match.penalties)).toBe(match.homeGoals + (match.extraTime?.homeGoals ?? 0) === match.awayGoals + (match.extraTime?.awayGoals ?? 0));
    }
  });

  it('uses the published 48 group fixtures in match-number order and keeps seeded goals with their clubs', () => {
    const { tables, matches, champion } = simulateClubWorldCup2025('career cup', () => 3);
    const fixtures = matches.filter(match => match.stage === 'Group');
    expect(fixtures.map(({ group, home, away }) => `${group}: ${home} v ${away}`)).toEqual([
      'A: Al Ahly v Inter Miami', 'C: Bayern Munich v Auckland City', 'B: PSG v Atletico Madrid', 'A: Palmeiras v Porto',
      'B: Botafogo v Seattle Sounders', 'D: Chelsea v LAFC', 'C: Boca Juniors v Benfica', 'D: Flamengo v Esperance',
      'F: Fluminense v Dortmund', 'E: River Plate v Urawa Red Diamonds', 'F: Ulsan HD v Mamelodi Sundowns', 'E: Monterrey v Inter Milan',
      'G: Man City v Wydad Casablanca', 'H: Real Madrid v Al Hilal', 'H: Pachuca v Red Bull Salzburg', 'G: Al Ain v Juventus',
      'A: Palmeiras v Al Ahly', 'A: Inter Miami v Porto', 'B: Seattle Sounders v Atletico Madrid', 'B: PSG v Botafogo',
      'C: Benfica v Auckland City', 'D: Flamengo v Chelsea', 'D: LAFC v Esperance', 'C: Bayern Munich v Boca Juniors',
      'F: Mamelodi Sundowns v Dortmund', 'E: Inter Milan v Urawa Red Diamonds', 'F: Fluminense v Ulsan HD', 'E: River Plate v Monterrey',
      'G: Juventus v Wydad Casablanca', 'H: Real Madrid v Pachuca', 'H: Red Bull Salzburg v Al Hilal', 'G: Man City v Al Ain',
      'B: Seattle Sounders v PSG', 'B: Atletico Madrid v Botafogo', 'A: Inter Miami v Palmeiras', 'A: Porto v Al Ahly',
      'C: Auckland City v Boca Juniors', 'C: Benfica v Bayern Munich', 'D: LAFC v Flamengo', 'D: Esperance v Chelsea',
      'F: Dortmund v Ulsan HD', 'F: Mamelodi Sundowns v Fluminense', 'E: Inter Milan v River Plate', 'E: Urawa Red Diamonds v Monterrey',
      'G: Juventus v Man City', 'G: Wydad Casablanca v Al Ain', 'H: Al Hilal v Pachuca', 'H: Red Bull Salzburg v Real Madrid',
    ]);
    // Baseline for this seed before the fixtures were corrected.
    expect(fixtures[34]).toMatchObject({ home: 'Inter Miami', homeGoals: 2, away: 'Palmeiras', awayGoals: 1 });
    expect(fixtures[22]).toMatchObject({ home: 'LAFC', homeGoals: 1, away: 'Esperance', awayGoals: 2 });
    expect(tables.A.map(row => [row.club, row.points, row.gf, row.ga])).toEqual([
      ['Porto', 5, 5, 3], ['Inter Miami', 4, 3, 3], ['Palmeiras', 4, 5, 5], ['Al Ahly', 3, 4, 6],
    ]);
    expect(champion).toBe('Dortmund');
  });

  it('retains the original scores and match order in a previously recorded Soccer Career campaign', () => {
    const current = clubWorldCup2025Campaign('Inter Miami', 'career cup', () => 3, null, 0)!;
    const archived = { ...current, matches: [
      { stage: 'Group', group: 'A', home: 'Palmeiras', away: 'Inter Miami', homeGoals: 1, awayGoals: 2 },
      { stage: 'Group', group: 'A', home: 'Porto', away: 'Inter Miami', homeGoals: 0, awayGoals: 0 },
      { stage: 'Group', group: 'A', home: 'Al Ahly', away: 'Inter Miami', homeGoals: 2, awayGoals: 1 },
      ...current.matches.filter(match => match.stage !== 'Group').map(({ schedule: _schedule, ...match }) => match),
    ] } satisfies typeof current;
    const loaded = JSON.parse(JSON.stringify({ year: 2024, club: 'Inter Miami', clubWorldCup: archived }));
    expect(readClubWorldCup(loaded)).toEqual(archived);
    expect(readClubWorldCup(loaded)!.matches.every(match => !('schedule' in match))).toBe(true);
  });

  it('keeps the same neutral results independently of player availability and credits goals once', () => {
    const tier = () => 3;
    const seed = 'club campaign';
    const forma = { overall: 94, lastRating: 8, lastGoals: 30, position: 'ST', age: 26, isCaptain: false };
    const globalRandom = vi.spyOn(Math, 'random');
    try {
      const played = clubWorldCup2025Campaign('Chelsea', seed, tier, forma, 1)!;
      const absent = clubWorldCup2025Campaign('Chelsea', seed, tier, null, 1)!;
      expect(played.apps).toBe(played.matches.length);
      expect(absent.apps).toBe(0);
      expect(played.matches.map(({ player: _line, ...match }) => match)).toEqual(absent.matches);
      expect(played.goals).toBe(played.matches.reduce((sum, match) => sum + (match.player?.goals ?? 0), 0));
      for (const match of played.matches) {
        const goals = match.home === played.club ? match.homeGoals + (match.extraTime?.homeGoals ?? 0) : match.awayGoals + (match.extraTime?.awayGoals ?? 0);
        expect(match.player!.goals + match.player!.assists).toBeLessThanOrEqual(goals);
      }
      expect(clubWorldCup2025Campaign('Auckland FC', seed, tier, forma, 1)).toBeUndefined();
      const clubSeason = { apps: 40, goals: 30, assists: 8, cleanSheets: 0, rating: 7.5 };
      const closing = { year: 2024, club: 'Chelsea', ...clubWorldCupSeasonStats(clubSeason, played), clubWorldCup: { ...played, annualRating: clubSeason.rating } };
      expect(clubWorldCupAnnualStats(JSON.parse(JSON.stringify(closing)))).toEqual(clubSeason);
      expect(clubWorldCupAnnualStats({ ...closing, year: 2028 })).toBeNull();
      expect(clubWorldCupAnnualStats({ ...closing, clubWorldCup: { ...closing.clubWorldCup, goals: played.goals + 1 } })).toBeNull();
      expect(globalRandom).not.toHaveBeenCalled();
    } finally {
      globalRandom.mockRestore();
    }
  });
});
