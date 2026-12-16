import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import type { CareerState, ResultLogEntry } from '@/lib/clubManager';
import { usesPremierLeagueCalendar } from '@/lib/clubManagerCalendar';
import { realLeagueFixturePairs } from '@/lib/clubManagerFixtures';
import { isoDate } from '@/lib/calDate';
import { premierLeagueRoundDates } from '@/lib/premierLeagueCalendar';
import { PLAYED_SOCCER_FORMAT } from '@/lib/simulationCompetitionRules';
import { indexCompletedMatches, type MatchCompletedEventV1 } from '@/lib/simulationMatchArchive';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

type SavedMatch = readonly [round: number, club: string, date: string, homeScore: number, awayScore: number];

export interface ClubManagerLeagueArchive {
  version: 1;
  worldId: string;
  matches: readonly SavedMatch[];
}

const fixtures = PREMIER_FIXTURES_2026;
const rules = PLAYED_SOCCER_FORMAT['Premier League'];

export function usesClubManagerLeagueReceipts(state: CareerState): state is CareerState & { worldId: string } {
  return state.startYear === fixtures.seasonStartYear && state.season === 1
    && state.realLeagueFixtures === fixtures.key && isSimulationWorldId(state.worldId)
    && usesPremierLeagueCalendar(state);
}

function matchesResult(result: ResultLogEntry, opponent: string, home: boolean, homeScore: number, awayScore: number): boolean {
  const [mine, theirs] = home ? [homeScore, awayScore] : [awayScore, homeScore];
  return result.competition === 'league' && result.opp === opponent && result.home === home
    && result.score === `${mine}-${theirs}` && result.res === (mine > theirs ? 'W' : mine < theirs ? 'L' : 'D');
}

/** Recover the accepted events from the compact save. A past match without a receipt keeps its plain result. */
export function readClubManagerLeagueEvents(state: CareerState): readonly MatchCompletedEventV1[] {
  const archive = state.managedLeagueArchive;
  if (state.startYear !== fixtures.seasonStartYear || state.eraId !== 'now' || !isSimulationWorldId(state.worldId)
    || archive?.version !== 1 || archive.worldId !== state.worldId
    || !Array.isArray(archive.matches) || !archive.matches.length || archive.matches.length > rules.regularRounds) return [];

  const worldId = state.worldId;
  const dates = premierLeagueRoundDates(fixtures.seasonStartYear);
  const events: MatchCompletedEventV1[] = [];
  let previousRound = 0;
  for (const match of archive.matches) {
    if (!Array.isArray(match) || match.length !== 5) return [];
    const [round, club, date, homeScore, awayScore] = match;
    if (!Number.isSafeInteger(round) || round <= previousRound || round > rules.regularRounds
      || date !== isoDate(dates[round - 1]) || !Number.isSafeInteger(homeScore) || homeScore < 0
      || !Number.isSafeInteger(awayScore) || awayScore < 0) return [];
    const fixture = fixtures.rounds[round - 1].find(([home, away]) => club === home || club === away);
    if (!fixture) return [];
    const [home, away] = fixture;

    if (state.season === 1 && state.clubName === club) {
      const week = state.calendar.findIndex(entry => entry.type === 'league' && entry.round === round - 1);
      if (week < 0 || week >= state.week) return [];
      const log = Array.isArray(state.resultLog) ? state.resultLog.filter(result => result?.week === week) : [];
      const reviews = state.leagueRatingResults;
      const result = log.length === 1 ? log[0] : log.length === 0 && reviews?.season === 1 && reviews.club === club
        ? reviews.results?.[round - 1] : undefined;
      const score = state.pairResults?.[fixtures.leagueId]?.[home + '|' + away];
      if (!result || !matchesResult(result, club === home ? away : home, club === home, homeScore, awayScore)
        || score?.[0] !== homeScore || score?.[1] !== awayScore) return [];
    }

    const fixtureId = `${fixtures.key}:${round}:${home}:${away}`;
    const id = `${worldId}:match:${fixtureId}`;
    const edition = { sport: rules.sport, competition: rules.competition, startYear: fixtures.seasonStartYear, worldId };
    const payload = indexCompletedMatches(edition, [
      { id: fixtureId, stage: 'regular', round, date, home, away, homeScore, awayScore },
    ]).get(fixtureId)!;
    events.push({
      kind: 'MatchCompleted',
      version: 1,
      id,
      worldId,
      actor: { kind: 'front-office', id: `${worldId}:manager` },
      subject: { kind: 'match', id: fixtureId },
      timestamp: { season: edition.startYear, round, date },
      source: {
        adapter: 'club-manager', edition: fixtures.key, rulesetVersion: rules.version,
        commandId: `${worldId}:settle:${fixtureId}`, action: 'settle-league-fixture',
      },
      references: { homeClub: home, awayClub: away },
      payload,
    });
    previousRound = round;
  }
  return events;
}

export function recordClubManagerLeagueMatch(state: CareerState, week: number, date: string): MatchCompletedEventV1 | undefined {
  if (!usesClubManagerLeagueReceipts(state)) return undefined;
  const entry = state.calendar[week];
  const result = state.resultLog?.at(-1);
  if (entry?.type !== 'league' || result?.week !== week) return undefined;
  const fixture = realLeagueFixturePairs(state, fixtures.leagueId, state.leagueClubs, entry.round)
    ?.find(([home, away]) => state.clubName === home || state.clubName === away);
  const score = /^(\d+)-(\d+)$/.exec(result.score);
  if (!fixture || !score) return undefined;
  const [home, away] = fixture;
  const [mine, theirs] = [Number(score[1]), Number(score[2])];
  const [homeScore, awayScore] = state.clubName === home ? [mine, theirs] : [theirs, mine];
  const previous = state.managedLeagueArchive;
  const accepted = readClubManagerLeagueEvents(state);
  const round = entry.round + 1;
  if (previous !== undefined && (!previous?.matches?.length || accepted.length !== previous.matches.length
    || (accepted.at(-1)?.payload.round ?? 0) >= round)) return undefined;

  const matches: readonly SavedMatch[] = [...(previous?.matches ?? []), [round, state.clubName, date, homeScore, awayScore]];
  const archive = { version: 1, worldId: state.worldId, matches } as const;
  const settled = readClubManagerLeagueEvents({ ...state, managedLeagueArchive: archive });
  if (settled.length !== matches.length) return undefined;
  state.managedLeagueArchive = archive;
  return settled.at(-1);
}
