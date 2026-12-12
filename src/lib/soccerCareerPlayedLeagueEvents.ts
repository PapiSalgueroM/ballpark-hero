import { advanceCareerPlayedLeague, type CareerState, type ClubData, type PlayedCareerAction } from './soccerCareerEngine';
import { clubKeyOf } from './soccerCareerLeagueWorld';
import { playedLeagueCompletedMatches, playedLeagueOwnResults } from './soccerCareerPlayedLeague';
import type { MatchCompletedEventV1 } from './simulationMatchArchive';

interface PlayedLeagueSubmission {
  edition: string;
  afterRound: number;
  action: PlayedCareerAction;
}

/** Commit the user's newly settled fixtures in the same snapshot as the played turn. */
export function advancePlayedLeagueWithArchive(
  career: CareerState, clubs: ClubData[], submission: PlayedLeagueSubmission, createWorldId: () => string,
): CareerState {
  const prior = career.pendingPlayedLeague?.ledger;
  const { edition, afterRound, action } = submission;
  if (!prior || prior.edition !== edition || prior.rounds.length !== afterRound) return career;
  const next = advanceCareerPlayedLeague(career, clubs, action);
  const settled = next.pendingPlayedLeague?.ledger;
  if (!settled || settled.edition !== edition || settled.rounds.length <= afterRound) return next;

  const rows = playedLeagueOwnResults(settled, afterRound);
  if (!rows.length) return next;
  const archive = career.playedMatchArchive;
  if (archive !== undefined && (!archive || typeof archive.worldId !== 'string' || !archive.worldId
    || !Array.isArray(archive.events) || archive.events.some(event => event?.kind !== 'MatchCompleted'
      || event.version !== 1 || event.worldId !== archive.worldId || typeof event.id !== 'string'
      || event.payload?.kind !== 'MatchCompleted' || event.payload.version !== 1
      || event.payload.edition?.worldId !== archive.worldId))) return next;
  const worldId = archive?.worldId ?? createWorldId();
  const matches = playedLeagueCompletedMatches({ league: settled.league, year: settled.year, worldId }, rows);
  const previous = archive?.events ?? [];
  const recorded = new Set(previous.map(event => event.id));
  const events: MatchCompletedEventV1[] = [];
  for (const match of matches.values()) {
    const scope = `${worldId}:${match.edition.competition}:${match.edition.startYear}:${edition}`;
    const id = `${scope}:match:${match.id}`;
    if (recorded.has(id)) continue;
    const commandId = `${scope}:after-${afterRound}:${action.kind}${'id' in action ? `:${action.id}` : ''}`;
    events.push({
      kind: 'MatchCompleted', version: 1, id, worldId,
      actor: { kind: 'athlete', id: `${worldId}:athlete` },
      subject: { kind: 'match', id: match.id },
      timestamp: { season: match.edition.startYear, round: match.round, ...(match.date ? { date: match.date } : {}) },
      source: { adapter: 'soccer-career-played-league', edition, commandId, action: action.kind },
      references: { homeClub: clubKeyOf(match.home), awayClub: clubKeyOf(match.away) },
      payload: match,
    });
  }
  return events.length ? { ...next, playedMatchArchive: { worldId, events: [...previous, ...events] } } : next;
}
