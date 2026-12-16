import { afterEach, expect, it, vi } from 'vitest';
import { advanceNbaSharedSeason, createNbaSharedSeason } from './nbaSharedSeason';
import { formatSimulationTeamRecord, nbaSharedTeamProfile, soccerPlayedLeagueTeamProfile } from './simulationTeamProfile';

afterEach(() => vi.restoreAllMocks());

it('keeps the two sports\' saved references, season and distinct records without changing either source', () => {
  const soccer = {
    league: 'Championship' as const, year: 2026,
    table: [{
      club: 'Preston North End', place: 6, played: 3, wins: 1, draws: 1, losses: 1,
      goalsFor: 4, goalsAgainst: 4, goalDifference: 0, points: 4,
    }],
  };
  const nba = advanceNbaSharedSeason(createNbaSharedSeason({ name: 'Riley Mercer', team: 'OKC', position: 'G', seed: 1956 }), 1);
  const team = nba.league.teams.OKC;
  const before = JSON.stringify([soccer, nba]);
  const random = vi.spyOn(Math, 'random');
  const entropy = vi.spyOn(crypto, 'getRandomValues');

  const record = { played: 3, wins: 1, losses: 1, draws: 1 };
  expect(soccerPlayedLeagueTeamProfile(soccer, 'Preston North End')).toStrictEqual({
    name: 'Preston North End', competition: 'Championship', season: 2026, record,
  });
  expect(soccerPlayedLeagueTeamProfile(soccer, 'Preston North End', 'saved-soccer-world')).toStrictEqual({
    name: 'Preston North End', competition: 'Championship', season: 2026, record,
    identity: { worldId: 'saved-soccer-world', teamRef: 'Preston North End' },
  });
  expect(soccerPlayedLeagueTeamProfile(soccer, 'Preston')).toBeNull();
  expect(formatSimulationTeamRecord(record)).toBe('1 win, 1 draw, 1 loss');

  const teamName = vi.fn(() => 'Oklahoma City Thunder');
  const profile = nbaSharedTeamProfile(nba, 'OKC', teamName);
  expect(teamName).toHaveBeenCalledExactlyOnceWith('OKC');
  expect(profile).toStrictEqual({
    name: 'Oklahoma City Thunder', competition: 'NBA', season: nba.league.season,
    record: { played: 2, wins: team.wins, losses: team.losses },
    identity: { worldId: nba.id, teamRef: 'OKC' },
  });
  expect(nbaSharedTeamProfile(nba, 'Preston North End', teamName)).toBeNull();
  expect(nbaSharedTeamProfile(nba, '__proto__', teamName)).toBeNull();
  expect(formatSimulationTeamRecord(profile!.record)).not.toMatch(/draw/);
  expect(JSON.stringify([soccer, nba])).toBe(before);
  expect(random).not.toHaveBeenCalled();
  expect(entropy).not.toHaveBeenCalled();
});
