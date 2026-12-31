import type { useClubManager } from '@/hooks/useClubManager';
import { careerRoundPairs, leagueRounds, PYRAMIDS, REAL_LEAGUES, sortedWorldTable, summerForecastAssessment, summerForecastLeague } from './clubManager';
import { isHistoricEra } from './clubManagerEras';
import { eflIds, eflPlaces, englishBracket } from './clubManagerEfl';
import { tickingWeeksDone, tickingWeeksIn } from './worldNights';

type ReportState = Pick<ReturnType<typeof useClubManager>, 'phase' | 'career' | 'slots' | 'saveFailed' | 'saveMoved'>;

const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) ? value : null;

// Read only the completed games and the recorded draw. Never project a
// winner or send a club name, custom identity or a copy of either table.
function promotionStatus(career: NonNullable<ReportState['career']>, leagueId: string) {
  const efl = career.historicalEfl && eflPlaces(leagueId, career.season);
  const linked = efl || career.historicalEnglishPyramid === 1 && (leagueId === 'premier' + career.startYear || leagueId === 'championship' + career.startYear);
  if (isHistoricEra(career.eraId) && !linked) return undefined;
  const pair = efl ? { top: eflIds[efl.tier - 2], second: leagueId }
    : linked ? { top: 'premier' + career.startYear, second: 'championship' + career.startYear } : PYRAMIDS.find(row => row.top === leagueId || row.second === leagueId);
  if (!pair) return undefined;
  const partner = pair.top === leagueId ? pair.second : pair.top;
  const clubs = career.leagueOverrides?.[partner] ?? REAL_LEAGUES.find(row => row.id === partner)?.clubs;
  const table = career.world?.[partner]?.table;
  const expected = clubs && leagueRounds(clubs.length);
  const partnerTable = !table?.length ? 'missing'
    : !clubs || table.length !== clubs.length || new Set(table.map(row => row.club)).size !== clubs.length
      || table.some(row => !clubs.includes(row.club)) ? 'mismatch'
    : table.every(row => row.w + row.d + row.l === expected) ? 'complete' : 'unfinished';
  const format = pair.top === 'laliga' && career.spanishPlayoffRules ? 'segunda'
    : efl && efl.tier > 2 ? 'efl'
    : linked || (pair.top === 'premier' && career.championshipPlayoffRules) ? 'championship'
    : pair.top === 'bundesliga' && career.bundesligaPlayoffRules ? 'german'
    : pair.top === 'ligue1' && career.frenchPlayoffRules ? 'french' : 'direct';
  const final = format === 'segunda' ? career.spanishPlayoffs?.final
    : format === 'efl' ? englishBracket(career)?.ties.find(tie => tie.stage === 'final')
    : format === 'championship' ? career.championshipPlayoffs?.ties.find(tie => tie.stage === 'final')
    : format === 'german' ? career.bundesligaPlayoff?.tie
    : format === 'french' ? career.frenchPlayoffs?.barrage : undefined;
  const remaining = career.calendar.slice(career.week).filter(entry => entry.type === 'promotion').length;
  const outcome = !final?.winner ? undefined : final.winner === career.clubName ? 'won'
    : final.home === career.clubName || final.away === career.clubName ? 'lost' : 'other';
  return { tier: efl?.tier ?? (pair.top === leagueId ? 1 : 2), partnerTable, format, remaining, outcome };
}

export function clubManagerSeasonReport({ phase, career, slots, saveFailed, saveMoved }: ReportState) {
  const active = slots.find(slot => slot.active);
  const save = {
    writeWarning: saveFailed,
    moved: saveMoved,
    restoredCheckpoint: career?.restoredFromCheckpoint === true,
    slot: active?.damaged ? 'damaged' : career || active?.summary ? 'available' : active ? 'empty' : 'unknown',
  };
  if (!career) return { phase, save };

  const league = summerForecastLeague(career);
  const table = sortedWorldTable(career, league.id, career.table);
  const index = table.findIndex(row => row.club === career.clubName);
  const own = table[index];
  const drop = career.historicalItalianPyramid && league.id === 'seriea2010' ? 3
    : career.historicalEnglishPyramid === 1 && league.id === 'premier' + career.startYear ? 3
    : career.historicalEfl ? eflPlaces(league.id, career.season)?.drop ?? 0 : isHistoricEra(career.eraId) ? 0 : PYRAMIDS.find(pair => pair.top === league.id)?.count ?? 0;
  const cutoff = table.length - drop;
  const other = index < cutoff ? table[cutoff] : table[cutoff - 1];
  const pending = career.pendingSummary;
  const last = career.history?.at(-1);
  const review = pending ?? (last?.club === career.clubName ? last : null);
  const forecast = pending && own ? summerForecastAssessment(career, index + 1, league) : null;
  const nextLeague = forecast?.settled ? forecast.division.name
    : !pending && last?.season === career.season - 1 && last.club === career.clubName ? league.name : null;
  return {
    phase, save, competition: league.name, season: count(career.season),
    startYear: count(career.startYear), promotion: promotionStatus(career, league.id),
    week: Math.min(tickingWeeksDone(career.calendar, career.week) + 1, tickingWeeksIn(career.calendar)),
    leagueMatchesPlayed: own ? count(own.w + own.d + own.l) : null,
    leagueMatchesRemaining: career.calendar.slice(career.week).filter(entry => entry.type === 'league'
      && careerRoundPairs(career, entry.round, career.leagueClubs, league.id).some(pair => pair.includes(career.clubName))).length,
    rank: own ? index + 1 : null, points: count(own?.pts), goalDifference: own ? count(own.gf - own.ga) : null,
    automaticDropBoundary: drop > 0 && cutoff > 0 && own && other ? { lastOutsideDropRank: cutoff, pointsGap: count(own.pts - other.pts) } : null,
    review: review ? { season: count(review.season), rank: count(review.position), points: count(review.points),
      outcome: ['up', 'down', 'escape'].includes(review.fate ?? '') ? review.fate : null, nextLeague } : null,
  };
}
