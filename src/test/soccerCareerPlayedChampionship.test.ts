import { describe, expect, it, vi } from 'vitest';
import {
  advanceCareerPlayedLeague, advanceProSeason, calcAppearances, FALLBACK_CLUBS, initCareer, playedLeagueOffer, readPendingPlayedLeague,
} from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { CHAMPIONSHIP_FIXTURES_2026 } from '@/data/clubManagerChampionshipFixtures2026';

const clubs = FALLBACK_CLUBS;
const rating = 87;
const skills = { pace: rating, shooting: rating, passing: rating, dribbling: rating, defending: rating, physical: rating, reflexes: rating };
const version = 'played-championship-2026-27-v1' as const;

function seeded<T>(seed: number, act: () => T): T {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-08-01T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return act(); }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function seniorStart(club: string, year: number) {
  const team = clubs.find(row => row.name === club)!;
  const academy = seeded(12334, () => initCareer('Championship Proof', 'England', 'ST', '2020s', skills, rating,
    year - 1, clubs, null, 95, null, null, 'Wolves'));
  return {
    ...academy, phase: 'playing' as const, age: 21, currentClub: club, currentClubCountry: team.country,
    currentClubTier: team.tier, currentClubColor: team.color, currentLeague: team.league,
    playedChampionship: version, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026,
  };
}

describe('opening a played Championship Soccer Career', () => {
  it('offers the verified opening field and keeps the existing Premier League offer', () => {
    const wolves = seniorStart('Wolves', 2026);
    expect(playedLeagueOffer(wolves, clubs)).toEqual({ league: 'Championship', roundCount: 46 });
    expect(playedLeagueOffer(seniorStart('Arsenal', 2026), clubs)).toEqual({ league: 'Premier League', roundCount: 38 });
    expect(playedLeagueOffer(seniorStart('Wolves', 2025), clubs)).toBeNull();
    expect(playedLeagueOffer({ ...wolves, playedChampionship: undefined }, clubs)).toBeNull();
    expect(playedLeagueOffer({ ...wolves, championshipPromotionRules: undefined }, clubs)).toBeNull();
  });

  it('keeps the normal Fast season byte for byte when the new edition is available', () => {
    const wolves = seniorStart('Wolves', 2026);
    const legacy = seeded(74021, () => advanceProSeason({ ...wolves, playedChampionship: undefined }, clubs));
    const available = seeded(74021, () => advanceProSeason(wolves, clubs));
    expect(available.phase).not.toBe('played_league');
    expect(JSON.stringify({ ...available, playedChampionship: undefined })).toBe(JSON.stringify(legacy));
  });

  it('allows regular starters to exceed the 38-match Premier League ceiling', () => {
    const starter = seniorStart('Wolves', 2026);
    const counts = Array.from({ length: 32 }, (_, index) => ({
      short: seeded(3009 + index * 887, () => calcAppearances(87, 4, 21, starter).leagueApps),
      long: seeded(3009 + index * 887, () => calcAppearances(87, 4, 21, starter, undefined, 46).leagueApps),
    }));
    expect(counts.filter(count => count.long > 38).length).toBeGreaterThan(8);
    expect(counts.every(count => count.short <= 38 && count.long <= 46)).toBe(true);
  });

  it('opens the real fixture order and reloads the first match book', () => {
    const started = seeded(1388345438, () => advanceProSeason(seniorStart('Wolves', 2026), clubs, true, false, false, true));
    expect(started.phase).toBe('played_league');
    const view = readPendingPlayedLeague(started)!;
    expect(view).toMatchObject({ league: 'Championship', totalRounds: 46 });
    const fixtureNames = (row: typeof view.rounds[number]) => row.matches.map(fixture => [fixture.home, fixture.away]).sort();
    expect(fixtureNames(view.rounds[0])).toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds[0].map(pair => [...pair]).sort());
    expect(fixtureNames(view.rounds[45])).toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds[45].map(pair => [...pair]).sort());
    const appearances = started.pendingPlayedLeague!.ledger.player.appearances;
    expect(appearances).toHaveLength(46);
    expect(appearances.filter(Boolean)).toHaveLength(started.pendingPlayedLeague!.season.leagueApps!);
    const afterAdvance = advanceCareerPlayedLeague(started, clubs, { kind: 'round' });
    expect(readPendingPlayedLeague(afterAdvance)?.roundsPlayed).toBe(1);
    const { book, ...expected } = readPendingPlayedLeague(afterAdvance)!;
    const { book: restoredBook, ...restored } = readPendingPlayedLeague(JSON.parse(JSON.stringify(afterAdvance)))!;
    expect(restored).toEqual(expected);
    expect(restoredBook!.fixture(expected.rounds[0].matches[0].id)).toEqual(book!.fixture(expected.rounds[0].matches[0].id));
    expect(restoredBook!.leaders()).toEqual(book!.leaders());
  });
});
