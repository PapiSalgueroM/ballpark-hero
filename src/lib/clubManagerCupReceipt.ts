import type { CareerState, MatchWeekReport, ResultLogEntry } from '@/lib/clubManager';
import { careerLeagueOf, entryInvolvesMe } from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { CLUB_MANAGER_COPA_DEL_REY_RULES as rules } from '@/lib/simulationCompetitionRules';
import { indexCompletedMatches, type MatchCompletedEventV1 } from '@/lib/simulationMatchArchive';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

export interface ClubManagerCupReceipt {
  version: 1;
  worldId: string;
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  winner: string;
  penalties?: true;
}

function isOpeningRound(entry: CareerState['calendar'][number] | undefined): boolean {
  return entry?.type === 'cup' && entry.cupRound === 'R16';
}

export function usesClubManagerCupReceipts(state: CareerState): state is CareerState & { worldId: string } {
  return state.startYear === rules.firstSeason && state.season === 1 && state.eraId === 'now'
    && !state.customClub && !state.handover && !state.midSeasonStart && !state.worldRatingRunIn
    && isSimulationWorldId(state.worldId) && careerLeagueOf(state).id === 'laliga';
}

export function clubManagerCupReceiptInRange(state: CareerState, throughWeek?: number): boolean {
  if (!usesClubManagerCupReceipts(state)) return false;
  const entries = state.calendar.slice(state.week, throughWeek);
  return throughWeek !== undefined ? entries.some(isOpeningRound)
    : isOpeningRound(entries.find(entry => entry.type === 'window' || entryInvolvesMe(state, entry)));
}

function agreesWithResult(result: ResultLogEntry, receipt: ClubManagerCupReceipt): boolean {
  return result.competition === 'cup' && result.opp === receipt.away && result.home === true
    && result.score === receipt.homeScore + '-' + receipt.awayScore
    && result.res === (receipt.winner === receipt.home ? 'W' : 'L');
}

/** A managed result is dated by its booked calendar, then retained through a rollover or club move. */
export function readClubManagerCupMatch(state: CareerState): MatchCompletedEventV1 | undefined {
  const receipt = state.managedCupReceipt;
  if (state.startYear !== rules.firstSeason || state.eraId !== 'now' || !isSimulationWorldId(state.worldId)
    || receipt?.version !== 1 || receipt.worldId !== state.worldId || typeof receipt.date !== 'string'
    || !receipt.date.startsWith(rules.firstSeason + '-') || typeof receipt.home !== 'string' || typeof receipt.away !== 'string'
    || (receipt.winner !== receipt.home && receipt.winner !== receipt.away)
    || (receipt.penalties !== undefined && receipt.penalties !== true)) return undefined;
  const { home, away, homeScore, awayScore, date, winner, penalties, worldId } = receipt;
  if (!penalties && winner !== (homeScore > awayScore ? home : away)) return undefined;

  if (usesClubManagerCupReceipts(state) && state.clubName === home) {
    const week = state.calendar.findIndex(isOpeningRound);
    const booked = entryDatesOf(state)[week];
    const ties = Array.isArray(state.cupBracket) ? state.cupBracket.filter(tie => tie?.mine && tie.round === 'R16') : [];
    if (week < 0 || week >= state.week || !booked || date !== isoDate(booked) || ties.length !== 1) return undefined;
    const [tie] = ties;
    if (state.cupDraw?.R16 !== away || tie.home !== home || tie.away !== away || tie.homeGoals !== homeScore
      || tie.awayGoals !== awayScore || tie.winner !== winner || (tie.pens === true) !== (penalties === true)) return undefined;
    if (!Array.isArray(state.resultLog)) return undefined;
    const rows = state.resultLog.filter(result => result?.week === week);
    if (rows.length === 0 ? (state.resultLog[0]?.week ?? -1) <= week
      : rows.length !== 1 || !agreesWithResult(rows[0], receipt)) return undefined;
  }

  const fixtureId = rules.version + ':r16:' + home + ':' + away;
  const edition = { sport: rules.sport, competition: rules.competition, startYear: rules.firstSeason, worldId };
  let payload;
  try {
    payload = indexCompletedMatches(edition, [{
      id: fixtureId, stage: 'postseason', round: 1, date, home, away, homeScore, awayScore,
      ...(penalties ? { decision: { method: 'penalties', winner } } : {}),
    }]).get(fixtureId);
  } catch { return undefined; }
  if (!payload) return undefined;
  return {
    kind: 'MatchCompleted', version: 1, id: worldId + ':match:' + fixtureId, worldId,
    actor: { kind: 'front-office', id: worldId + ':manager' },
    subject: { kind: 'match', id: fixtureId },
    timestamp: { season: rules.firstSeason, round: 1, date },
    source: {
      adapter: 'club-manager', edition: rules.version, rulesetVersion: rules.version,
      commandId: worldId + ':settle:' + fixtureId, action: 'settle-domestic-cup-fixture',
    },
    references: { homeClub: home, awayClub: away },
    payload,
  };
}

export function recordClubManagerCupMatch(state: CareerState, week: number, date: string, report: MatchWeekReport): MatchCompletedEventV1 | undefined {
  if (!usesClubManagerCupReceipts(state) || state.managedCupReceipt !== undefined || !isOpeningRound(state.calendar[week])
    || state.resultLog?.at(-1)?.week !== week || report.competition !== 'cup'
    || (report.decidedBy !== 'regular' && report.decidedBy !== 'pens') || report.home !== state.clubName) return undefined;
  const { home, away, homeGoals: homeScore, awayGoals: awayScore, decidedBy, won } = report;
  const penalties = decidedBy === 'pens';
  if (penalties && report.shootoutWon !== won) return undefined;
  const receipt: ClubManagerCupReceipt = {
    version: 1, worldId: state.worldId, date, home, away, homeScore, awayScore, winner: won ? home : away,
    ...(penalties ? { penalties: true } : {}),
  };
  const accepted = readClubManagerCupMatch({ ...state, managedCupReceipt: receipt });
  if (accepted) state.managedCupReceipt = receipt;
  return accepted;
}
