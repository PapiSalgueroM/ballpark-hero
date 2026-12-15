import { isoDate, shortDate } from '@/lib/calDate';
import { foRegularRoundWindow, type FoRegularCalendar } from '@/lib/foRegularCalendar';

export function FoRoundWindow({ calendar, round, label }: { calendar?: FoRegularCalendar; round: number; label: string }) {
  const window = calendar && foRegularRoundWindow(calendar, round);
  if (!window) return null;
  return (
    <div role="group" aria-label={label} className="text-muted-foreground">
      {label}{' '}
      <time dateTime={isoDate(window.start)}>{shortDate(window.start)}</time>
      {' to '}
      <time dateTime={isoDate(window.end)}>{shortDate(window.end)}</time>
    </div>
  );
}
