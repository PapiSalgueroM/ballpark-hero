import { NBA_SHARED_COMPETITION_RULES, validSimulationRound } from './simulationCompetitionRules';
import type { NbaSharedSeasonRecord } from './nbaSharedSeason';

export const NBA_SHARED_TRAINING_LIMIT = 6;

export interface NbaSharedTrainingEvent {
  kind: 'TrainingCompleted';
  version: 1;
  id: string;
  worldId: string;
  actor: { kind: 'athlete'; id: string };
  subject: { kind: 'athlete'; id: string };
  timestamp: { season: number; round: number };
  source: { adapter: 'nba-shared-season'; edition: string; commandId: string; action: 'train-athlete' };
  references: { club: string };
  payload: { overallBefore: number; overallAfter: number };
}

export function nbaSharedTrainingEvent(
  worldId: string, record: NbaSharedSeasonRecord, round: number, overallBefore: number,
): NbaSharedTrainingEvent {
  const season = record.league.season;
  const edition = `nba-${season}`;
  const athlete = { kind: 'athlete', id: `${worldId}:athlete:${record.athleteId}` } as const;
  const commandId = `${worldId}:${edition}:round-${round}:train-athlete`;
  return {
    kind: 'TrainingCompleted', version: 1, id: commandId, worldId,
    actor: athlete, subject: athlete, timestamp: { season, round },
    source: { adapter: 'nba-shared-season', edition, commandId, action: 'train-athlete' },
    references: { club: record.team }, payload: { overallBefore, overallAfter: overallBefore + 1 },
  };
}

export function validNbaSharedTrainingEvents(worldId: string, record: NbaSharedSeasonRecord): boolean {
  const events = record.trainingEvents;
  if (events === undefined) return true;
  const rehab = record.rehabSessions ?? [];
  if (!Array.isArray(events) || !events.length || events.length + rehab.length > NBA_SHARED_TRAINING_LIMIT) return false;
  let lastRound = 0;
  let lastRating: number | undefined;
  for (const event of events) {
    const round = event?.timestamp?.round;
    const before = event?.payload?.overallBefore;
    if (!validSimulationRound(NBA_SHARED_COMPETITION_RULES, record.league.season, 'regular', round)
      || round <= lastRound || round > record.league.round || rehab.some(session => session.round === round)
      || !Number.isSafeInteger(before) || before < 0 || before >= 99 || (lastRating !== undefined && before !== lastRating)
      || JSON.stringify(event) !== JSON.stringify(nbaSharedTrainingEvent(worldId, record, round, before))) return false;
    lastRound = round;
    lastRating = before + 1;
  }
  return lastRating === record.league.teams[record.team]?.players.find(player => player.id === record.athleteId)?.ovr;
}
