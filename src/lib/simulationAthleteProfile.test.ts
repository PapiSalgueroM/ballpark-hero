import { afterEach, expect, it, vi } from 'vitest';
import { nbaSharedAthleteProfile, soccerCareerAthleteProfile } from './simulationAthleteProfile';

afterEach(() => vi.restoreAllMocks());

it('reads the saved athlete facts and optional identity without drawing entropy or modifying either record', () => {
  const soccer = { playerName: 'Avery Ellis', age: 34, position: 'CB', overall: 78 };
  const currentSoccer = { ...soccer, playedMatchArchive: { worldId: 'soccer-world', events: [] } };
  const nba = { id: 'BOS-athlete', name: 'Riley Mercer', age: 28, pos: 'F' as const, ovr: 93 };
  const before = JSON.stringify([soccer, currentSoccer, nba]);
  const random = vi.spyOn(Math, 'random');
  const entropy = vi.spyOn(crypto, 'getRandomValues');

  expect(soccerCareerAthleteProfile(soccer)).toStrictEqual({ name: 'Avery Ellis', age: 34, position: 'CB', overall: 78 });
  expect(soccerCareerAthleteProfile(currentSoccer)).toStrictEqual({
    name: 'Avery Ellis', age: 34, position: 'CB', overall: 78,
    identity: { worldId: 'soccer-world', actorId: 'soccer-world:athlete' },
  });
  expect(nbaSharedAthleteProfile('nba-world', nba)).toStrictEqual({
    name: 'Riley Mercer', age: 28, position: 'F', overall: 93,
    identity: { worldId: 'nba-world', actorId: 'nba-world:athlete:BOS-athlete' },
  });
  expect(random).not.toHaveBeenCalled();
  expect(entropy).not.toHaveBeenCalled();
  expect(JSON.stringify([soccer, currentSoccer, nba])).toBe(before);
});
