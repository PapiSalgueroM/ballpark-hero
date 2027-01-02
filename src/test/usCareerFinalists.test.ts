import { describe, expect, it } from 'vitest';
import { usLeagueShape } from '@/data/usLeagueShape';
import { readUsCareerChampion } from '@/lib/usCareerChampion';
import type { UsCareerSeason } from '@/lib/usCareerSport';

describe('Championship eligibility before the schedule loads', () => {
  it.each(['nba', 'nfl'] as const)('agrees with the full %s schedule across teams and season cutoffs', sport => {
    const result = sport === 'nba' ? 'Lost the NBA Finals' : 'Lost the Super Bowl';
    const teams = usLeagueShape(sport, 'now', 2025)!.divisions.flatMap(d => d.teams);
    expect(new Set(teams).size).toBe(sport === 'nba' ? 30 : 32);
    for (const era of ['now', undefined, 'y2004']) {
      for (const year of [2024, 2025, 2039]) {
        const divisions = usLeagueShape(sport, era, year)?.divisions ?? [];
        const conferences = new Map(divisions.flatMap(d => d.teams.map(t => [t, d.conf] as const)));
        let comparisons = 0;
        for (const team of teams) {
          for (const championTeam of teams) {
            const season = { team, teamResult: result, year, championTeam } as UsCareerSeason;
            const eligible = conferences.has(team) && conferences.has(championTeam)
              && conferences.get(team) !== conferences.get(championTeam);
            const actual = readUsCareerChampion(season, sport, era, teams);
            if (actual !== (eligible ? championTeam : null)) throw new Error([sport, era, year, team, championTeam, actual].join(' '));
            comparisons++;
          }
        }
        expect(comparisons).toBe(teams.length ** 2);
      }
    }
  });
});
