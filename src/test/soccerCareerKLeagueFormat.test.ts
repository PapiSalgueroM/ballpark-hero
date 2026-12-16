import { afterEach, expect, it, vi } from 'vitest';
import { K_LEAGUE_2026 } from '@/data/kLeague2026';
import { leagueFormatFor } from '@/data/leagueFormat';
import { advanceManagerSeason, FALLBACK_CLUBS, initCareer, repairCareer, type CareerState } from '@/lib/soccerCareerEngine';
import { dugoutTableWords, keyedStream, leagueSizeFor, MANAGER_FIELD, oddFormatFor } from '@/lib/soccerCareerLeague';

const league = K_LEAGUE_2026.label;
const club = FALLBACK_CLUBS.find(row => row.name === 'Ulsan HD')!;
const abilities = { pace: 68, shooting: 68, passing: 68, dribbling: 68, defending: 68, physical: 68, reflexes: 68 };

afterEach(() => vi.restoreAllMocks());

function dugout(lastPlayingYear: number): CareerState {
  vi.spyOn(Math, 'random').mockImplementation(keyedStream('K League manager format'));
  const career = initCareer('K League manager audit', 'South Korea', 'CM', '2025', abilities, 68, 2025, FALLBACK_CLUBS, null, 85);
  return {
    ...career, retired: true, phase: 'manager_season', seasons: [{ ...career.seasons[0], year: lastPlayingYear }],
    managerState: {
      club: club.name, clubTier: club.tier, season: 0, trophies: 0, promotions: 0, seasonResults: [],
      league, nationalTeamOffer: false, managingNationalTeam: false,
    },
  };
}

it('draws a 12-club K League 1 dugout season without a plain league table', () => {
  expect(FALLBACK_CLUBS.filter(row => row.league === league).map(row => row.name).sort())
    .toEqual(K_LEAGUE_2026.clubs.map(row => row.name).sort());
  const save = advanceManagerSeason(dugout(2025), FALLBACK_CLUBS);
  const row = save.managerState!.seasonResults[0];
  expect(row).toMatchObject({ league, leagueSize: 12, knownRivals: 11 });
  expect(row.sizeVerified).toBeUndefined();
  expect(row.result).not.toMatch(/ of \d| points/);
  expect(dugoutTableWords(row)).toMatchObject({
    named: true, sizeUnknown: true, orderNote: 'The order only: the K League 1 splits into two groups late in the season, so no points here.',
  });
  expect(oddFormatFor(league, 2026)).toMatchObject({ clubs: 12, games: 33, after: 5, shape: 'split' });
  expect(oddFormatFor(league, 2045)).toEqual(oddFormatFor(league, 2026));
  expect(leagueSizeFor(league, 2026, true)).toBeNull();
  expect(leagueFormatFor(league, 2026)).toBeNull();
});

it('preserves an earlier table when the same save advances to the 2026 model', () => {
  const before = advanceManagerSeason(dugout(2024), FALLBACK_CLUBS);
  const earlier = before.managerState!.seasonResults[0];
  expect(oddFormatFor(league, 2025)).toBeNull();
  expect(earlier).toMatchObject({ leagueSize: MANAGER_FIELD, lineupUnknown: true, knownRivals: 0 });
  const bytes = JSON.stringify(earlier);
  const restored = repairCareer(JSON.parse(JSON.stringify(before)));
  expect(JSON.stringify(restored.managerState!.seasonResults[0])).toBe(bytes);
  const advance = advanceManagerSeason(restored, FALLBACK_CLUBS);
  expect(JSON.stringify(advance.managerState!.seasonResults[0])).toBe(bytes);
  expect(advance.managerState!.seasonResults[1]).toMatchObject({ league, leagueSize: 12, knownRivals: 11 });
});
