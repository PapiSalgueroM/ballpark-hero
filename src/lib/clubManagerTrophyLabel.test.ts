import { describe, expect, it } from 'vitest';
import { cabinetTrophyLabel, LEAGUE_TITLE_NAME, trophyLabel, type SeasonRecord } from '@/lib/clubManager';

const champions: SeasonRecord[] = [
  { season: 1, club: 'Liverpool', position: 1, points: 87, leagueId: 'premier', trophies: [LEAGUE_TITLE_NAME, 'FA Cup'] },
  { season: 2, club: 'Real Madrid', position: 1, points: 89, leagueId: 'laliga', trophies: [LEAGUE_TITLE_NAME] },
  { season: 3, club: 'Liverpool', position: 1, points: 86, trophies: [LEAGUE_TITLE_NAME] },
];

describe('Club Manager trophy labels', () => {
  it('names each league the cabinet title was earned in, including after changing clubs', () => {
    const labels = champions.map(({ season }) => cabinetTrophyLabel(champions, { name: LEAGUE_TITLE_NAME, season }));
    expect(labels).toEqual(['Premier League Title', 'La Liga Title', 'League Title']);
    expect(champions[0].trophies).toEqual(['League Title', 'FA Cup']);
  });

  it('resolves a historic competition and leaves other trophies and unknown leagues alone', () => {
    expect(trophyLabel(LEAGUE_TITLE_NAME, 'premier2020')).toBe('Premier League Title');
    expect(trophyLabel(LEAGUE_TITLE_NAME, 'unknown')).toBe('League Title');
    expect(trophyLabel('FA Cup', 'premier')).toBe('FA Cup');
    expect(cabinetTrophyLabel(champions, { name: LEAGUE_TITLE_NAME, season: 4 })).toBe('League Title');
  });
});
