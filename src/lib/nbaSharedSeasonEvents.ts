import { advanceNbaSharedPostseasonStage, advanceNbaSharedSeason, NBA_SHARED_ROUNDS, nbaSharedCompletedMatches, type NbaSharedSeason, type NbaSharedSeasonRecord } from './nbaSharedSeason';
import { planNbaSharedDateAdvance, type NbaSharedDateAdvanceV1 } from './nbaSharedCalendar';
import type { MatchCompletedEventV1, MatchCompletedV1 } from './simulationMatchArchive';
import { NBA_SHARED_COMPETITION_RULES } from './simulationCompetitionRules';
import { nbaSharedInjuryEvent, type NbaSharedInjuryEvent } from './nbaSharedInjuries';
import { nbaSharedPostseasonGameStage } from './nbaSharedPostseason';

export type NbaSharedTurnAction = 'play-round' | 'sim-regular-season' | 'play-postseason' | 'play-postseason-stage';
export const NBA_SHARED_BATCH_ROUNDS = 5;

export interface NbaSharedTurnCommand {
  worldId: string;
  season: number;
  round: number;
  action: NbaSharedTurnAction;
  role: 'career' | 'front-office';
  postseasonStage?: number;
}

function completedEvent(record: NbaSharedSeasonRecord, match: MatchCompletedV1, command: NbaSharedTurnCommand): MatchCompletedEventV1 {
  const { worldId, season, round, action, role } = command;
  const edition = `nba-${season}`;
  const scope = `${worldId}:${edition}`;
  const stage = action === 'play-postseason-stage' ? `:${command.postseasonStage}` : '';
  return {
    kind: 'MatchCompleted', version: 1, id: `${scope}:match:${match.id}`, worldId,
    actor: role === 'career'
      ? { kind: 'athlete', id: `${worldId}:athlete:${record.athleteId}` }
      : { kind: 'front-office', id: `${worldId}:front-office:${record.team}` },
    subject: { kind: 'match', id: match.id },
    timestamp: { season, round: match.round },
    source: { adapter: 'nba-shared-season', edition, rulesetVersion: NBA_SHARED_COMPETITION_RULES.version,
      commandId: `${scope}:round-${round}:${action}${stage}`, action },
    references: { homeClub: match.home, awayClub: match.away },
    payload: match,
  };
}

/** Called inside the revisioned save transaction after it confirms the expected record. */
export function advanceNbaSharedSeasonWithEvents(
  world: NbaSharedSeason, command: NbaSharedTurnCommand, regularRounds = NBA_SHARED_ROUNDS,
): NbaSharedSeason {
  const { worldId, season, round, action, role } = command;
  if (world.id !== worldId || world.league.season !== season || world.league.round !== round
    || (role !== 'career' && role !== 'front-office')) return world;
  if (action === 'play-postseason') {
    if (world.phase !== 'postseason' || world.stagedPostseason || command.postseasonStage !== undefined) return world;
  } else if (action === 'play-postseason-stage') {
    if (world.phase !== 'postseason' || !world.stagedPostseason || command.postseasonStage === undefined) return world;
  } else if (world.phase !== 'regular' || command.postseasonStage !== undefined
    || (action !== 'play-round' && action !== 'sim-regular-season')) return world;

  const diagnosed: NbaSharedInjuryEvent[] = [];
  const next = action === 'play-postseason-stage'
    ? advanceNbaSharedPostseasonStage(world, { stage: command.postseasonStage!, role })
    : advanceNbaSharedSeason(world, action === 'sim-regular-season' ? regularRounds : 1, (injuryRound, recoveryRounds) => {
      const event = nbaSharedInjuryEvent(worldId, world, injuryRound, recoveryRounds);
      if (event) diagnosed.push(event);
    });
  const settled = next.results.slice(world.results.length).filter(row => row.home === world.team || row.away === world.team);
  if (settled.length === 0) return next;
  const matches = nbaSharedCompletedMatches({ id: world.id, league: next.league, results: settled });
  return {
    ...next,
    ...(diagnosed.length ? { injuryEvents: [...(world.injuryEvents ?? []), ...diagnosed] } : {}),
    matchEvents: [...(world.matchEvents ?? []), ...[...matches.values()].map(match => completedEvent(world, match, command))],
  };
}

/** Settle one batch under the same target when resuming from either linked seat. */
export function advanceNbaSharedDateBatch(
  world: NbaSharedSeason, advance: NbaSharedDateAdvanceV1, role: NbaSharedTurnCommand['role'],
): NbaSharedSeason {
  const job = planNbaSharedDateAdvance(world, advance.throughDate);
  if (!job || job.id !== advance.id) return world;
  const next = advanceNbaSharedSeasonWithEvents(world, {
    worldId: job.worldId, season: job.season, round: world.league.round, action: 'sim-regular-season', role,
  }, Math.min(NBA_SHARED_BATCH_ROUNDS, job.throughRound - world.league.round + 1));
  if (next === world || next.dateAdvance || next.league.round > job.throughRound) return next;
  return { ...next, dateAdvance: job };
}

function commandRoundMatches(action: string, round: number, match: MatchCompletedV1): action is NbaSharedTurnAction {
  if (!Number.isInteger(round) || round < 1 || round > match.round) return false;
  if (match.stage === 'postseason') return (action === 'play-postseason' || action === 'play-postseason-stage') && round === match.round;
  return action === 'sim-regular-season' || (action === 'play-round' && round === match.round);
}

/** Validate against the authoritative saved scoreboard rather than the box or the event itself. */
export function validNbaSharedMatchEvents(worldId: string, record: NbaSharedSeasonRecord): boolean {
  const events = record.matchEvents;
  if (events === undefined) return true;
  if (!Array.isArray(events)) return false;
  const featured = record.results.filter(row => row.home === record.team || row.away === record.team);
  if (events.length > featured.length) return false;
  const suffix = featured.slice(featured.length - events.length);
  const matches = nbaSharedCompletedMatches({ id: worldId, league: record.league, results: suffix });
  const season = record.league.season;
  const commandPrefix = `${worldId}:nba-${season}:round-`;
  for (const [index, event] of events.entries()) {
    const match = matches.get(suffix[index].id);
    if (!match || event?.subject?.id !== match.id || !event.source || !event.payload
      || (event.actor?.kind !== 'athlete' && event.actor?.kind !== 'front-office')) return false;
    const { commandId, action } = event.source;
    if (typeof commandId !== 'string' || !commandId.startsWith(commandPrefix)) return false;
    const round = Number(commandId.slice(commandPrefix.length).split(':')[0]);
    if (!commandRoundMatches(action, round, match)) return false;
    const role = event.actor.kind === 'athlete' ? 'career' : 'front-office';
    const postseasonStage = action === 'play-postseason-stage' ? nbaSharedPostseasonGameStage(suffix[index].label) : undefined;
    if (action === 'play-postseason-stage' && (postseasonStage === undefined
      || record.stagedPostseason?.stages[postseasonStage - 1]?.role !== role)) return false;
    if (action === 'play-postseason' && record.stagedPostseason) return false;
    const expected = completedEvent(record, match, { worldId, season, round, action, role, postseasonStage });
    const { payload } = event;
    if (event.kind !== expected.kind || event.version !== expected.version || event.id !== expected.id || event.worldId !== worldId
      || event.actor.id !== expected.actor.id || event.subject.kind !== 'match'
      || event.timestamp?.season !== season || event.timestamp.round !== match.round || 'date' in event.timestamp
      || event.source.adapter !== expected.source.adapter || event.source.edition !== expected.source.edition || commandId !== expected.source.commandId
      || (event.source.rulesetVersion !== undefined && event.source.rulesetVersion !== expected.source.rulesetVersion)
      || event.references?.homeClub !== match.home || event.references.awayClub !== match.away
      || payload.kind !== match.kind || payload.version !== match.version || payload.id !== match.id
      || payload.stage !== match.stage || payload.round !== match.round || 'date' in payload
      || payload.edition?.sport !== 'basketball' || payload.edition.competition !== 'nba'
      || payload.edition.startYear !== season || payload.edition.worldId !== worldId
      || payload.home !== match.home || payload.away !== match.away
      || payload.homeScore !== match.homeScore || payload.awayScore !== match.awayScore) return false;
  }
  return true;
}
