import { describe, expect, it, vi } from 'vitest';
import {
  advanceCareerPlayedLeague, advanceProSeason, applyRehabChoice, FALLBACK_CLUBS, initCareer,
  playedLeagueOffer, readCareerPlayedLeagueView, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_PROMOTION_2026, playedChampionshipPromotion } from '@/lib/soccerCareerChampionshipPromotion';
import { PLAYED_CHAMPIONSHIP_2026 } from '@/lib/soccerCareerPlayedLeague';

const clubs = FALLBACK_CLUBS;

function seeded<T>(seed: number, act: () => T): T {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return act(); }
  finally { random.mockRestore(); }
}

function seniorStart(club: string, playerName = 'Championship Rehab'): CareerState {
  const team = clubs.find(row => row.name === club)!;
  const rating = 87;
  const skills = { pace: rating, shooting: rating, passing: rating, dribbling: rating, defending: rating, physical: rating, reflexes: rating };
  const academy = seeded(12334, () => initCareer(playerName, 'England', 'GK', '2020s', skills, rating,
    2025, clubs, null, 95, null, null, club));
  return {
    ...academy, phase: 'playing', age: 21, currentClub: club, currentClubCountry: team.country,
    currentClubTier: team.tier, currentClubColor: team.color, currentLeague: team.league, contractYearsLeft: 3,
    playedChampionship: PLAYED_CHAMPIONSHIP_2026, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026,
  };
}

function playUntilSettled(career: CareerState): CareerState {
  let state = career;
  for (let step = 0; step < 60; step++) {
    const view = readPendingPlayedLeague(state)!;
    const match = view.championshipPlayoff?.nextOwn;
    const action = match ? { kind: 'championship-playoff', id: match.id, choice: 'balanced' } as const
      : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' } as const
        : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id } as const
          : view.state === 'finished' ? null : { kind: 'round' } as const;
    if (!action) return state;
    const advanced = advanceCareerPlayedLeague(state, clubs, action);
    expect(advanced).not.toBe(state);
    state = advanced;
  }
  throw new Error('season did not settle');
}

describe('injuries in the played Championship', () => {
  it('finishes the club’s calendar and promotion exactly once before serious rehab', () => {
    const start = seniorStart('Wolves');
    const severeSeed = Array.from({ length: 80 }, (_, index) => index + 1).find(seed =>
      seeded(seed, () => advanceProSeason(start, clubs)).phase === 'rehab_choice');
    expect(severeSeed).toBeDefined();
    const injured = seeded(severeSeed!, () => advanceProSeason(start, clubs, false, false, false, true));
    expect(injured.phase).toBe('played_league');
    const held = injured.pendingPlayedLeague!;
    expect(held.season.injurySevere).toBe(true);
    expect(held.ledger.player.appearances.filter(appearance => !appearance).length).toBeGreaterThanOrEqual(14);
    const decoded = JSON.parse(JSON.stringify(injured));
    expect(readPendingPlayedLeague(decoded)?.roundsPlayed).toBe(0);
    const completed = playUntilSettled(decoded);
    const final = readPendingPlayedLeague(completed)!;
    expect(final.table.every(row => row.played === 46)).toBe(true);
    expect(final.rounds.flatMap(day => day.matches)).toHaveLength(552);
    expect(final.championshipPlayoff?.fixtures).toHaveLength(7);
    const finished = seeded(972, () => advanceCareerPlayedLeague(completed, clubs, { kind: 'finish' }));
    expect(finished.phase).toBe('rehab_choice');
    expect(finished.pendingRehab).toMatchObject({ year: 2026, weeks: held.season.injuryWeeks });
    expect(finished.seasons).toHaveLength(start.seasons.length + 1);
    const row = finished.seasons.at(-1)!;
    expect(row).toMatchObject({ injurySevere: true, leagueSize: 24, leagueFinish: final.ownPlace, leagueTitle: final.ownPlace === 1,
      leagueApps: final.stats.apps, apps: held.baseline.otherApps + final.stats.apps + final.championshipPlayoff!.playerTotals.apps });
    expect(finished.leagueWorld!.year).toBe(2027);
    expect(finished.leagueWorld!.leagues['Premier League']).toEqual(expect.arrayContaining([
      ...final.championshipPlayoff!.receipt!.automatic, final.championshipPlayoff!.winner,
    ]));
    expect(readCareerPlayedLeagueView(row)?.championshipPlayoff).toEqual(final.championshipPlayoff);
    const recovered = applyRehabChoice(JSON.parse(JSON.stringify(finished)), 1, clubs);
    expect(recovered.seasons).toHaveLength(finished.seasons.length);
    expect(recovered.leagueWorld).toEqual(finished.leagueWorld);
    expect(readCareerPlayedLeagueView(recovered.seasons.at(-1)!)?.championshipPlayoff).toEqual(final.championshipPlayoff);
  });

  it('retains the existing Premier League serious-injury stop', () => {
    const start = seniorStart('Arsenal');
    expect(playedLeagueOffer(start, clubs)?.roundCount).toBe(38);
    const severeSeed = Array.from({ length: 80 }, (_, index) => index + 1).find(seed =>
      seeded(seed, () => advanceProSeason(start, clubs)).phase === 'rehab_choice');
    expect(severeSeed).toBeDefined();
    const injured = seeded(severeSeed!, () => advanceProSeason(start, clubs, false, false, false, true));
    expect(injured.phase).toBe('rehab_choice');
    expect(injured.pendingPlayedLeague).toBeUndefined();
    expect(injured.seasons.at(-1)!.playedLeague).toBeUndefined();
    expect(injured.seasons.at(-1)!.leagueFinish).toBeUndefined();
  });
});

it('credits keeper clean sheets for eligible minutes and adds extra time only while on the pitch', () => {
  const order = Array.from({ length: 24 }, (_, index) => `Club ${index + 1}`);
  const input = {
    order, year: 2026, seed: 19, club: 'Club 8', position: 'GK', goalShare: 0, assistShare: 0,
    recentAppearances: [{ onAt: 1, offAt: 91 }],
  };
  function firstOwnMatch(onAt: number, offAt: number, seed = input.seed) {
    const setup = { ...input, seed, recentAppearances: [{ onAt, offAt }] };
    const opener = playedChampionshipPromotion(setup, [])!.nextOwn!;
    return playedChampionshipPromotion(setup, [{ id: opener.id, choice: 'balanced' }])!.fixtures.find(match => match.away === 'Club 8')!;
  }

  expect(firstOwnMatch(1, 91)).toMatchObject({
    regulation: [0, 0], extraTime: [0, 0], penalties: [6, 5], player: { minutes: 120, cleanSheet: true },
  });
  expect(firstOwnMatch(1, 61).player).toMatchObject({ minutes: 60, cleanSheet: true });
  expect(firstOwnMatch(61, 91).player).toMatchObject({ minutes: 60, cleanSheet: true });
  expect(firstOwnMatch(62, 91).player).toMatchObject({ minutes: 59, cleanSheet: false });
  expect(firstOwnMatch(1, 61, 3)).toMatchObject({ regulation: [1, 0], player: { minutes: 60, cleanSheet: false } });
  expect(firstOwnMatch(31, 91, 3)).toMatchObject({ regulation: [1, 0], player: { minutes: 60, cleanSheet: true } });
});

it('rejects a resumed Championship season if its saved league world cannot settle those fixtures', () => {
  const start = seeded(1388345438, () => advanceProSeason(seniorStart('Wolves'), clubs, false, false, false, true));
  expect(start.phase).toBe('played_league');
  const world = start.leagueWorld!;
  expect(readPendingPlayedLeague(start)?.roundsPlayed).toBe(0);
  for (const leagueWorld of [
    undefined,
    { ...world, year: world.year + 1 },
    { ...world, championshipPromotionRules: undefined },
    { ...world, leagues: { ...world.leagues, Championship: [...world.leagues.Championship.slice(1), 'Outside the field'] } },
    { ...world, leagues: { ...world.leagues, 'Premier League': [] } },
    { ...world, leagues: { ...world.leagues, 'Premier League': [...world.leagues['Premier League'].slice(1), 'Wolves'] } },
  ]) {
    const damaged = { ...start, leagueWorld };
    expect(readPendingPlayedLeague(damaged)).toBeNull();
    expect(advanceCareerPlayedLeague(damaged, clubs, { kind: 'round' })).toBe(damaged);
  }
});
