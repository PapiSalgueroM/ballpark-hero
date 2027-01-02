import type { SavedCompetitionMatch, SavedSeasonCompetition } from './soccerSeasonCompetitions';
import { frenchQualifyingCalendar, qualifyingDateLabel } from './soccerEuropeanQualifying';
import { pokalDateText, pokalRoundAfter } from './soccerCareerPokalCalendar';
import { readSeasonRatingPath, seasonOverallAtRound, type MatchDevelopmentOverall } from './careerSeasonRatings';

export { POKAL_AFTER_ROUNDS } from './soccerCareerPokalCalendar';

export interface CalendarCupGame {
  id: string;
  competition: 'domestic' | 'club' | 'qualifying' | 'shield' | 'german-supercup';
  name: string;
  matchIndex: number;
  dateLabel?: string;
  afterLeague: number;
  previous: string | null;
  match: SavedCompetitionMatch;
  development?: MatchDevelopmentOverall;
}
export const CUP_CALENDAR_NOTE = 'This simulation places saved opening matches before the league and later cup games between league games. Your save kept their opponents and results, not calendar dates. Early rounds without match details stay marked.';
const number = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const recordedMatch = (match: SavedCompetitionMatch) => !!match && typeof match.round === 'string' && match.round.trim().length > 0
  && (match.opponent === null || typeof match.opponent === 'string' && match.opponent.trim().length > 0)
  && (match.goalsFor === null || number(match.goalsFor)) && (match.goalsAgainst === null || number(match.goalsAgainst))
  && (match.home === undefined || typeof match.home === 'boolean') && (match.neutral === undefined || typeof match.neutral === 'boolean')
  && (match.playerGoals === undefined || number(match.playerGoals));

function frenchQualifyingFixtures(matches: SavedCompetitionMatch[], result: string, leagueGames: number, club?: string) {
  if (matches.length !== 2 && matches.length !== 4) return false;
  const start = matches[0].qualifyingDay;
  if (typeof start !== 'string') return false;
  const field = frenchQualifyingCalendar(Number(start.slice(0, 4)), club);
  if (!field || field.leagueGames !== leagueGames || matches.length > field.days.length
    || matches.at(-1)?.result !== result || (result !== 'Through' && result !== 'Out')) return false;
  if (field.days.length === 2) {
    const prefix = start < '2009' ? 'Third qualifying round, leg ' : 'Playoff, leg ';
    if (matches.some((m, i) => m.round !== prefix + (i + 1))) return false;
  } else if (matches.length === 2 ? result !== 'Out' : matches[1].result !== 'Through'
    || matches[0].opponent === matches[2].opponent) return false;
  return matches.every((match, i) => {
    const slot = match.frenchQualifyingAfter;
    if (match.qualifyingDay !== field.days[i] || !number(slot) || slot > leagueGames
      || (i > 0 && slot < matches[i - 1].frenchQualifyingAfter!)
      || match.spanishQualifyingAfter !== undefined || match.germanMatchday !== undefined
      || !match.opponent || !number(match.goalsFor) || !number(match.goalsAgainst)
      || typeof match.home !== 'boolean') return false;
    return i % 2 === 0 ? match.result === undefined
      : match.home !== matches[i - 1].home && match.opponent === matches[i - 1].opponent;
  });
}

/** Only saved games enter the calendar. A deciding loss ends that club's route. */
export function cupCalendar(competitions: readonly SavedSeasonCompetition[], leagueGames: number, ratingPath?: unknown): CalendarCupGame[] {
  if (!number(leagueGames) || leagueGames < 1) return [];
  const calendar: CalendarCupGame[] = [];
  let playoff: string | undefined;
  for (const competition of competitions) {
    // The 2025 Club World Cup follows the league season and has its own report.
    if (competition.id === 'club-world-cup' || !['domestic', 'club', 'qualifying', 'shield', 'german-supercup'].includes(competition.id)
      || !Array.isArray(competition.matches) || !competition.matches.every(recordedMatch)) continue;
    const qualifying = competition.id === 'qualifying';
    if (qualifying && competition.matches.some(m => m.frenchQualifyingAfter !== undefined)) {
      if (!frenchQualifyingFixtures(competition.matches, competition.result, leagueGames, competition.frenchPlayoffClub)) continue;
    } else if (qualifying) {
      const [first, second] = competition.matches;
      if (competition.matches.length !== 2 || !first.qualifyingDay || !second.qualifyingDay
        || first.qualifyingDay >= second.qualifyingDay) continue;
      const german = leagueGames === 34 && competition.matches.every(match => number(match.germanMatchday));
      const spanish = leagueGames === 38 && competition.matches.every(match =>
        number(match.spanishQualifyingAfter) && match.spanishQualifyingAfter <= leagueGames)
        && first.spanishQualifyingAfter! <= second.spanishQualifyingAfter!;
      if (!german && !spanish) continue;
    }
    if (competition.id === 'shield') {
      if (competition.matches.length !== 1 || competition.matches[0].neutral !== true) continue;
      calendar.push({ id: 'shield:0', competition: 'shield', name: competition.name, matchIndex: 0, afterLeague: 0, previous: null, match: { ...competition.matches[0] } });
      continue;
    }
    if (competition.id === 'german-supercup') {
      if (competition.matches.length !== 1 || competition.matches[0].home !== undefined || competition.matches[0].neutral !== undefined) continue;
      calendar.push({ id: 'german-supercup:0', competition: 'german-supercup', name: competition.name, matchIndex: 0, afterLeague: 0, previous: null, match: { ...competition.matches[0] } });
      continue;
    }
    // The saved German draw has six separate dates. These are simulated
    // league checkpoints, not claims about actual fixture dates.
    const pokal = competition.id === 'domestic' && competition.name === 'DFB-Pokal'
      && competition.matches[0]?.round === 'First round' && leagueGames === 34;
    let previous: string | null = null;
    let after = 0;
    const firstStageGames = competition.matches.filter(match => /game \d+/i.test(match.round)).length;
    for (let index = 0; index < competition.matches.length; index++) {
      const match = competition.matches[index];
      const window = competition.id === 'club' && (leagueGames === 27 || leagueGames === 28 || leagueGames === 34 || leagueGames === 38)
        ? match.frenchPhase ?? match.frenchKnockout : undefined;
      const opening = pokal && index === 0 ? match.pokalOpening : undefined;
      let position: number;
      if (pokal && index < 6) {
        position = pokalRoundAfter(index, competition.matches[0].pokalOpening, match.opponent);
      } else if ((competition.id === 'club' || qualifying) && leagueGames === 34 && number(match.germanMatchday)) {
        position = match.germanMatchday;
      } else if (window) {
        position = window.afterLeague;
      } else if (qualifying && number(match.frenchQualifyingAfter)) {
        position = match.frenchQualifyingAfter;
      } else if (qualifying && number(match.spanishQualifyingAfter)) {
        position = match.spanishQualifyingAfter;
      } else if (competition.id === 'domestic'
        && ((competition.name === 'Coppa Italia' && leagueGames === 38)
          || (competition.name === 'Coupe de France' && (leagueGames === 27 || leagueGames === 28 || leagueGames === 34 || leagueGames === 38)))
        && number(match.coppaAfterLeague) && match.coppaAfterLeague <= leagueGames) {
        position = match.coppaAfterLeague;
      } else if (competition.id === 'domestic') {
        const share = match.round === 'Quarter-final' ? 0.65 : match.round === 'Semi-final' ? 0.82 : match.round === 'Final' ? 0.95 : 0;
        position = share ? Math.round(leagueGames * share) : 5;
      } else {
        const game = match.round.match(/game (\d+)/i);
        const legTwo = /leg 2$/.test(match.round);
        const share = /^Play-off/.test(match.round) ? legTwo ? 0.63 : 0.60
          : /^Round of 16/.test(match.round) ? legTwo ? 0.70 : 0.66
            : /^Quarter-final/.test(match.round) ? legTwo ? 0.78 : 0.74
              : /^Semi-final/.test(match.round) ? legTwo ? 0.89 : 0.84
                : /^Final/.test(match.round) ? 0.98 : 0;
        position = share ? Math.round(leagueGames * share) : game ? 3 + Math.round(index * Math.max(0, Math.round(leagueGames * 0.56) - 3) / Math.max(1, firstStageGames - 1)) : 3 + index * 3;
      }
      after = Math.max(after, Math.min(leagueGames, Math.max(pokal || qualifying ? 0 : 1, position)));
      const id = `${competition.id}:${index}`;
      calendar.push({ id, competition: competition.id, name: competition.name, matchIndex: index, afterLeague: after, previous,
        ...(opening && { dateLabel: pokalDateText(opening) }),
        ...(match.germanDateLabel && { dateLabel: match.germanDateLabel }),
        ...(window?.label && { dateLabel: window.label }),
        ...(qualifying && match.qualifyingDay && { dateLabel: qualifyingDateLabel(match.qualifyingDay, competition.frenchPlayoffClub) }), match: { ...match } });
      if (qualifying && match.frenchQualifyingAfter !== undefined && index === competition.matches.length - 1
        && match.result === 'Through') playoff = id;
      previous = id;
      if (match.result === 'Out' || match.result === 'Knocked out') break;
    }
  }
  const opener = calendar.find(cup => cup.competition === 'club');
  if (playoff && opener) opener.previous = playoff;
  calendar.sort((a, b) => {
    if (a.afterLeague !== b.afterLeague) return a.afterLeague - b.afterLeague;
    if (a.competition === b.competition) return a.matchIndex - b.matchIndex;
    // Rearranged Ligue 1 games can put two European legs and a domestic
    // tie at the same checkpoint. Keep the actual dates in order.
    const frenchA = a.match.frenchCupDay ?? a.match.frenchKnockout?.start ?? a.match.frenchPhase?.start;
    const frenchB = b.match.frenchCupDay ?? b.match.frenchKnockout?.start ?? b.match.frenchPhase?.start;
    if (frenchA && frenchB && frenchA !== frenchB) return frenchA.localeCompare(frenchB);
    // Both finals can follow matchday 34, in either order.
    if (a.match.germanWindowDay && b.match.germanWindowDay && a.match.germanWindowDay !== b.match.germanWindowDay)
      return a.match.germanWindowDay.localeCompare(b.match.germanWindowDay);
    // The European semi-final precedes Berlin in April 2006. In May
    // 2007 both finals come after the league, Europe first again.
    if (a.match.germanDateLabel && b.match.germanDateLabel && (a.afterLeague === 31 || a.afterLeague === 34))
      return a.competition === 'club' ? -1 : 1;
    const left = a.match.qualifyingDay ?? a.match.pokalOpening?.date;
    const right = b.match.qualifyingDay ?? b.match.pokalOpening?.date;
    if (left && right) return left.localeCompare(right);
    if (a.competition === 'german-supercup' && right && right < '2018') return -1;
    if (b.competition === 'german-supercup' && left && left < '2018') return 1;
    if (a.competition === 'qualifying') return b.competition === 'german-supercup' ? 1 : -1;
    if (b.competition === 'qualifying') return a.competition === 'german-supercup' ? -1 : 1;
    return a.competition === 'domestic' ? -1 : 1;
  });
  const path = readSeasonRatingPath(ratingPath);
  if (!path) return calendar;

  // Keep the league checkpoints in place and spread cup games between their adjacent matchdays.
  const gamesBySlot = new Map<number, number>();
  for (const { afterLeague } of calendar) gamesBySlot.set(afterLeague, (gamesBySlot.get(afterLeague) ?? 0) + 1);
  let slot = -1;
  let playedInSlot = 0;
  for (const cup of calendar) {
    if (cup.afterLeague !== slot) {
      slot = cup.afterLeague;
      playedInSlot = 0;
    }
    const gap = 1 / (gamesBySlot.get(slot)! + 1);
    const previousRound = slot + playedInSlot * gap;
    const overall = seasonOverallAtRound(path, previousRound + gap, leagueGames);
    const change = slot === 0 && playedInSlot === 0 ? null : overall - seasonOverallAtRound(path, previousRound, leagueGames);
    cup.development = { overall, change };
    playedInSlot++;
  }
  return calendar;
}
/** A next-round opponent is shown only after the preceding saved game is revealed. */
export function visibleCupGames(calendar: readonly CalendarCupGame[], seen: ReadonlySet<string>): CalendarCupGame[] {
  return calendar.filter(game => game.previous === null || seen.has(game.previous));
}
export function nextCupGame(calendar: readonly CalendarCupGame[], leaguePlayed: number, seen: ReadonlySet<string>): CalendarCupGame | null {
  return visibleCupGames(calendar, seen).find(game => game.afterLeague <= leaguePlayed && !seen.has(game.id)) ?? null;
}
