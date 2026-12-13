import type { NbaGmPlayer } from './nbaFrontOffice';
import type { CareerState } from './soccerCareerEngine';
import { usCareerArchetypeForPosition, type UsCareerCore, type UsCareerCreate } from './usCareerSport';

export interface SimulationAthleteProfile {
  name: string;
  age: number;
  position: string;
  overall: number;
  playingStyle?: string;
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

export function classicUsCareerAthleteProfile(
  career: Pick<UsCareerCore, 'name' | 'age' | 'pos' | 'ovr'> & { archetype?: { id?: unknown } },
  create: Pick<UsCareerCreate, 'positions' | 'archetypes'>,
): SimulationAthleteProfile {
  const { name, age, pos: position, ovr: overall } = career;
  const style = usCareerArchetypeForPosition(create, position, career.archetype?.id);
  return { name, age, position, overall, ...(style ? { playingStyle: style.label } : {}) };
}

export function nbaSharedAthleteProfile(
  worldId: string, athlete: Pick<NbaGmPlayer, 'id' | 'name' | 'age' | 'pos' | 'ovr'>,
): SimulationAthleteProfile {
  const { id, name, age, pos: position, ovr: overall } = athlete;
  return { name, age, position, overall, identity: { worldId, actorId: `${worldId}:athlete:${id}` } };
}
