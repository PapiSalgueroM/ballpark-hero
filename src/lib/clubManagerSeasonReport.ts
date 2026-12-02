import type { useClubManager } from '@/hooks/useClubManager';
import { careerRoundPairs, PYRAMIDS, sortedWorldTable, summerForecastAssessment, summerForecastLeague } from './clubManager';
import { isHistoricEra } from './clubManagerEras';
import { tickingWeeksDone, tickingWeeksIn } from './worldNights';

type ReportState = Pick<ReturnType<typeof useClubManager>, 'phase' | 'career' | 'slots' | 'saveFailed' | 'saveMoved'>;

const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) ? value : null;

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
  const drop = isHistoricEra(career.eraId) ? 0 : PYRAMIDS.find(pair => pair.top === league.id)?.count ?? 0;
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
