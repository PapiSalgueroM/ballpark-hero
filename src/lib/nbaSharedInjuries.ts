import type { NbaSharedSeasonRecord } from './nbaSharedSeason';
import { NBA_SHARED_COMPETITION_RULES, validSimulationRound } from './simulationCompetitionRules';

type InjuryContext = Pick<NbaSharedSeasonRecord, 'athleteId' | 'league' | 'team'>;

export interface NbaSharedInjuryEvent {
  kind: 'InjuryDiagnosed';
  version: 1;
  id: string;
  worldId: string;
  actor: { kind: 'simulation'; id: string };
  subject: { kind: 'athlete'; id: string };
  timestamp: { season: number; round: number };
  source: { adapter: 'nba-shared-season'; edition: string; commandId: string; action: 'diagnose-injury' };
  references: { club: string };
  payload: { initialRecoveryRounds: 1 | 2 | 3 };
}

export function nbaSharedInjuryEvent(
  worldId: string, record: InjuryContext, round: number, recoveryRounds: number,
): NbaSharedInjuryEvent | null {
  const season = record.league.season;
  if (!validSimulationRound(NBA_SHARED_COMPETITION_RULES, season, 'regular', round)
    || (recoveryRounds !== 1 && recoveryRounds !== 2 && recoveryRounds !== 3)) return null;
  const edition = `nba-${season}`;
  const commandId = `${worldId}:${edition}:round-${round}:diagnose-injury`;
  return {
    kind: 'InjuryDiagnosed', version: 1, id: commandId, worldId,
    actor: { kind: 'simulation', id: `${worldId}:simulation` },
    subject: { kind: 'athlete', id: `${worldId}:athlete:${record.athleteId}` },
    timestamp: { season, round },
    source: { adapter: 'nba-shared-season', edition, commandId, action: 'diagnose-injury' },
    references: { club: record.team }, payload: { initialRecoveryRounds: recoveryRounds },
  };
}

export function validNbaSharedInjuryEvents(worldId: string, record: InjuryContext, events: unknown): events is NbaSharedInjuryEvent[] | undefined {
  if (events === undefined) return true;
  if (!Array.isArray(events) || !events.length) return false;
  let previousRound = 0;
  for (const event of events) {
    const round = event?.timestamp?.round;
    const expected = nbaSharedInjuryEvent(worldId, record, round, event?.payload?.initialRecoveryRounds);
    if (!expected || round <= previousRound || round >= record.league.round || JSON.stringify(event) !== JSON.stringify(expected)) return false;
    previousRound = round;
  }
  return true;
}
