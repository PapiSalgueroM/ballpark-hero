import type { NbaGmPlayer } from './nbaFrontOffice';
import type { CareerState } from './soccerCareerEngine';

export interface SimulationAthleteProfile {
  name: string;
  age: number;
  position: string;
  overall: number;
  identity?: { worldId: string; actorId: string };
}

export function soccerCareerAthleteProfile(
  career: Pick<CareerState, 'playerName' | 'age' | 'position' | 'overall' | 'playedMatchArchive'>,
): SimulationAthleteProfile {
  const { playerName: name, age, position, overall, playedMatchArchive } = career;
  const worldId = playedMatchArchive?.worldId;
  return {
    name, age, position, overall,
    ...(typeof worldId === 'string' && worldId ? { identity: { worldId, actorId: `${worldId}:athlete` } } : {}),
  };
}

export function nbaSharedAthleteProfile(
  worldId: string, athlete: Pick<NbaGmPlayer, 'id' | 'name' | 'age' | 'pos' | 'ovr'>,
): SimulationAthleteProfile {
  const { id, name, age, pos: position, ovr: overall } = athlete;
  return { name, age, position, overall, identity: { worldId, actorId: `${worldId}:athlete:${id}` } };
}
