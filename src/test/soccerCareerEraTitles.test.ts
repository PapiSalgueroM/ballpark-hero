import { describe, expect, it } from 'vitest';
import { getEraLeagueClubs } from '@/lib/careerEras';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import { ledgerLeague } from '@/lib/soccerCareerLeague';
import { eraTitleEligible, eraTitleWinner } from '@/lib/soccerCareerEraTitles';
import { parseSoccerCareerSave, serializeSoccerCareerSave, isSoccerCareerSave } from '@/lib/soccerCareerSave';
import { ensurePhone, worldSeasonTick } from '@/lib/soccerPhone';

const stats = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 };

function sample(year: number, seed: number, current: boolean, club = 'Arsenal', league = 'Premier League', won = false) {
  const career = initCareer('Alex', 'England', 'CM', '1990-94', stats, 70, 1990, FALLBACK_CLUBS, null, 88);
  career.currentClub = club;
  career.currentLeague = league;
  if (current) career.historicalLeagueFields = 1;
  career.phone = { ...ensurePhone(career), seed };
  const world = worldSeasonTick(career, {
    year, playerLeagueTitle: won, playerUcl: false, playerCupAssociation: 'England',
  });
  return { world, career, seed: career.phone!.seed };
}

describe('historical league champions', () => {
  it('only removes the independently identified out-of-division contenders, including the 1991 French relegation', () => {
    const missing: string[] = [];
    let topFlights = 0;
    for (let year = 1990; year <= 2025; year++) {
      for (const [league, contenders] of Object.entries(getEraLeagueClubs(year))) {
        if (!ledgerLeague(league, year)) continue;
        topFlights++;
        const eligible = contenders.filter(c => eraTitleEligible(c, league, year));
        expect(eligible.length).toBeGreaterThanOrEqual(2);
        for (const [i, club] of contenders.entries()) {
          const initial = eraTitleWinner(contenders, league, year, (i + 0.5) / contenders.length);
          if (eligible.includes(club)) expect(initial).toBe(club);
          else {
            missing.push(year + ' ' + club);
            // Partition each rejected interval exactly once across every eligible club.
            const redistributed = eligible.map((_, j) => eraTitleWinner(contenders, league, year, (i + (j + 0.5) / eligible.length) / contenders.length));
            expect(redistributed).toEqual(eligible);
          }
        }
      }
    }
    expect(topFlights).toBe(180);
    expect(missing.sort()).toEqual([
      '1990 Blackburn Rovers', '1990 Newcastle', '1990 Deportivo',
      '1991 Blackburn Rovers', '1991 Newcastle', '1991 Bordeaux', '1992 Newcastle',
      '1994 Marseille', '1995 Marseille', '1996 Kaiserslautern',
      '2000 Atletico Madrid', '2001 Atletico Madrid', '2004 Leeds United', '2006 Juventus',
      '2011 Monaco', '2012 Monaco', '2015 Leipzig',
    ].sort());
    expect(eraTitleEligible('Sampdoria', 'Serie A', 1990)).toBe(true);
    expect(eraTitleEligible('Bordeaux', 'Ligue 1', 1998)).toBe(true);
  });

  it('leaves the original Juventus result on old saves, keeps the cup and the same next draw in new ones', () => {
    const old = sample(2006, 1, false);
    const corrected = sample(2006, 1, true);
    expect(old.world.leagues['Serie A']).toBe('Juventus');
    expect(old.world.cups['Serie A']).toBe('Juventus');
    expect(old.seed).toBe(991464815);
    expect(corrected.world.leagues['Serie A']).not.toBe('Juventus');
    expect(corrected.world).toEqual({ ...old.world, leagues: { ...old.world.leagues, 'Serie A': corrected.world.leagues['Serie A'] } });
    expect(corrected.seed).toBe(old.seed);
    for (const { career, world } of [old, corrected]) {
      const raw = serializeSoccerCareerSave(career, 1);
      const loaded = parseSoccerCareerSave(raw) as typeof career;
      expect(isSoccerCareerSave(loaded)).toBe(true);
      expect(loaded?.phone?.world).toEqual(world);
      expect(loaded?.historicalLeagueFields).toBe(career.historicalLeagueFields);
      expect(serializeSoccerCareerSave(loaded!, 1)).toBe(raw);
    }
  });

  it('honours each player title and excludes the player on a loss, even after a division change', () => {
    for (const [year, club] of [[1990, 'Arsenal'], [1995, 'Blackburn Rovers'], [2007, 'Derby County']] as const) {
      for (const won of [true, false]) {
        const { world } = sample(year, 3, true, club, 'Championship', won);
        expect(world.leagues['Premier League'] === club).toBe(won);
      }
    }
  });

  it('does not award a 1995 MLS title or admit later expansion teams before their first season', () => {
    const before = sample(1995, 38, true);
    expect(before.world.leagues).not.toHaveProperty('MLS');
    expect(before.world.cups).not.toHaveProperty('MLS');
    expect(before.seed).toBe(sample(1995, 38, false).seed);
    for (const [club, start] of [['Chicago Fire', 1998], ['Houston Dynamo', 2006], ['Atlanta United', 2017]] as const) {
      expect(eraTitleEligible(club, 'MLS', start - 1)).toBe(false);
      expect(eraTitleEligible(club, 'MLS', start)).toBe(true);
    }
    expect(eraTitleEligible('LA Galaxy', 'MLS', 1996)).toBe(true);
  });

  it('does not touch any league draw or cup after the ledger ends', () => {
    for (const seed of [7, 311, 7431]) {
      const old = sample(2026, seed, false);
      const marked = sample(2026, seed, true);
      expect(marked.world).toEqual(old.world);
      expect(marked.seed).toBe(old.seed);
    }
  });
});
