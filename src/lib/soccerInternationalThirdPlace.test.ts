import { afterEach, expect, it, vi } from 'vitest';
import { rngFrom } from './careerEngine';
import { advanceProSeason, FALLBACK_CLUBS, getCareerTotals, initCareer } from './soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from './soccerCareerSave';
import { confederationOf, simulateTournament, tournamentForYear, type PlayerForm, type SquadCall } from './soccerInternational';

const qualifying = {
  confederation: 'UEFA' as const, table: [], myPosition: 1, through: 1, qualified: true, automatic: true,
};
const form: PlayerForm = { overall: 96, position: 'ST', age: 24, lastRating: 7.5, lastGoals: 20, isCaptain: false };
const squad: SquadCall = {
  called: true, role: 'Starter', reason: '', myRank: 1, poolSize: 6, places: 6, myScore: 90, cutScore: 75,
};

afterEach(() => vi.restoreAllMocks());

it.each([
  ['France', 1994, true], ['France', 2026, true], ['France', 2028, false],
  ['Brazil', 1992, false], ['Brazil', 2024, true], ['Senegal', 2028, true],
  ['Japan', 2016, true], ['Japan', 2020, false], ['Japan', 2028, false],
  ['Mexico', 1996, true], ['Mexico', 2004, true], ['Mexico', 2016, true], ['Mexico', 2028, false],
  ['New Zealand', 2012, true], ['New Zealand', 2016, false], ['New Zealand', 2020, false], ['New Zealand', 2028, true],
] as const)('matches the %s competition for %i (third-place match: %s)', (nation, year, plays) => {
  vi.spyOn(Math, 'random').mockImplementation(rngFrom(23));
  const format = tournamentForYear(nation, year)!;
  const t = simulateTournament(nation, format, year, { ...qualifying, confederation: confederationOf(nation) }, null, null);
  const placement = t.bracket.filter(tie => tie.round === 'TP');
  expect(placement).toHaveLength(plays ? 1 : 0);
  expect(t.playerApps).toBe(0);
  expect(t.myResult).toBe('Not Selected');
  if (!plays) return;

  const [tie] = placement;
  const semifinalLosers = t.bracket.filter(({ round }) => round === 'SF')
    .map(({ winner, home, away }) => winner === home ? away : home);
  expect([tie.home, tie.away]).toEqual(semifinalLosers);
  expect([tie.home, tie.away]).toContain(tie.winner);
  expect([tie.home, tie.away]).not.toContain(t.champion);
  expect([tie.home, tie.away]).not.toContain(t.runnerUp);
  expect(tie.pens).toBe(tie.homeGoals === tie.awayGoals);
});

it.each([[9, 'Third place', false], [60, 'Fourth place', true]] as const)(
  'replays seed %i with a %s result and preserves the original finals and random draws',
  (seed, result, penalties) => {
    const nation = 'France', year = 2026;
    const format = tournamentForYear(nation, year)!;
    const random = vi.spyOn(Math, 'random').mockImplementation(rngFrom(seed));
    const played = simulateTournament(nation, format, year, qualifying, squad, form);
    const drawCount = random.mock.calls.length;
    random.mockClear();
    random.mockImplementation(rngFrom(seed));
    const original = simulateTournament(nation, format, year, qualifying, squad, form, []);

    expect(original.myResult).toBe('Semi-final');
    expect(played.myResult).toBe(result);
    expect(played.bracket.filter(tie => tie.round !== 'TP')).toEqual(original.bracket);
    expect(played.champion).toBe(original.champion);
    expect(played.runnerUp).toBe(original.runnerUp);
    expect(random.mock.calls.length).toBe(drawCount);
    const tie = played.bracket.find(row => row.round === 'TP')!;
    const extra = played.matches.at(-1)!;
    expect(tie.mine).toBe(true);
    expect(extra).toMatchObject({
      round: 'Third-place match', home: tie.home, away: tie.away,
      homeGoals: tie.homeGoals, awayGoals: tie.awayGoals, pens: penalties,
    });
    expect(played.matches.slice(0, -1)).toEqual(original.matches);
    expect(extra.playerGoals + extra.playerAssists).toBeLessThanOrEqual(extra.home === nation ? extra.homeGoals : extra.awayGoals);
    expect(played.playerApps).toBe(original.playerApps + 1);
    expect(played.playerGoals).toBe(original.playerGoals + extra.playerGoals);
    expect(played.playerAssists).toBe(original.playerAssists + extra.playerAssists);
  },
);

it('saves the career season, match and history without a World Cup title or win', () => {
  const nation = 'France', club = 'Real Madrid', overall = 94;
  const attributes = {
    pace: overall, shooting: overall, passing: overall, dribbling: overall,
    defending: overall, physical: overall, reflexes: overall,
  };
  const random = vi.spyOn(Math, 'random').mockImplementation(rngFrom(4209));
  const career = initCareer('Bronze Test', nation, 'ST', 'modern', attributes, overall,
    2025, FALLBACK_CLUBS, null, 99, null, null, club);
  Object.assign(career, {
    ...attributes, overall, currentClub: club, currentClubCountry: 'Spain', currentClubTier: 1,
    currentLeague: 'La Liga', phase: 'playing', age: 24, contractYearsLeft: 3, internationalCareer: true,
  });
  career.seasons = [{
    ...career.seasons[0], type: 'playing', year: 2025, age: 24, club, clubCountry: 'Spain', clubTier: 1,
    apps: 38, leagueApps: 34, goals: 16, assists: 8, ovr: overall, rating: 7.4,
  }];
  career.intStats.caps = 24;
  random.mockImplementation(rngFrom(2));
  const progressed = advanceProSeason(career, FALLBACK_CLUBS);
  const t = progressed.lastTournament!;
  const season = progressed.seasons.at(-1)!;
  expect(season).toMatchObject({ year: 2026, tournamentResult: 'Third place', worldCup: false });
  expect(progressed.intStats.caps - career.intStats.caps).toBe(season.intApps);
  expect(progressed.intStats.worldCupWins).toBe(0);
  expect(getCareerTotals([season]).worldCups).toBe(0);
  expect(t.matches.at(-1)?.round).toBe('Third-place match');
  expect(progressed.intlHistory!.at(-1)).toMatchObject({
    myResult: 'Third place', apps: t.playerApps, goals: t.playerGoals, assists: t.playerAssists,
  });
  const restored = parseSoccerCareerSave(serializeSoccerCareerSave(progressed, SOCCER_CAREER_SAVE_VERSION));
  expect(restored).toMatchObject({
    lastTournament: t, pendingTournament: t, intlHistory: progressed.intlHistory,
  });
});
