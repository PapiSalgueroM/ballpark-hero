import type { ClubWorldCup2025Schedule } from '@/data/clubWorldCup2025Schedule';
import { parseIsoDate, shortDate } from '@/lib/calDate';

export function ClubWorldCupScheduleLine({ schedule }: { schedule?: ClubWorldCup2025Schedule }) {
  if (!schedule) return null;
  return <span className="block break-words text-xs text-muted-foreground">
    <time dateTime={schedule.date}>{shortDate(parseIsoDate(schedule.date))}</time> · {schedule.venue}
  </span>;
}
