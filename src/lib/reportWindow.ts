export type ReportWindow = {
  from: string;
  until: string;
  by: 'created' | 'reopened' | 'older';
};

export const allReportDates: ReportWindow = { from: '', until: '', by: 'created' };

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
});

// Compare the reported New York wall time, independent of the staff
// member's system timezone. Both copies of a repeated fall hour qualify.
export function reportMinute(value: string | number | null | undefined) {
  if (value == null) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const fields = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}`;
}

export function reportDatePreset(now: number, period: 'today' | 'fortnight'): ReportWindow {
  const current = reportMinute(now);
  if (!current) return allReportDates;
  // Do calendar arithmetic on the wall-time fields. Subtracting 336 hours
  // from the instant instead would shift the cutoff across daylight saving.
  const shift = (days: number) => {
    const date = new Date(current + ':00Z');
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 16);
  };
  return period === 'today'
    ? { from: current.slice(0, 10) + 'T00:00', until: shift(1).slice(0, 10) + 'T00:00', by: 'created' }
    : { from: shift(-14), until: current, by: 'created' };
}

export function reportDateError(range: ReportWindow) {
  if (range.from && range.until && range.from >= range.until) return 'Choose an end after the start.';
  if (range.by === 'older' && !range.from) return 'Choose a start to identify earlier submissions.';
  return '';
}

export function hasReportDates(range: ReportWindow) {
  return !!(range.from || range.until || range.by !== 'created');
}

export function withinReportDates(row: { created_at: string; reopened_at?: string | null }, range: ReportWindow) {
  if (!hasReportDates(range)) return true;
  if (reportDateError(range)) return false;
  const stamp = reportMinute(range.by === 'created' ? row.created_at : row.reopened_at);
  if (!stamp || (range.from && stamp < range.from) || (range.until && stamp >= range.until)) return false;
  if (range.by !== 'older') return true;
  const submitted = reportMinute(row.created_at);
  return !!submitted && submitted < range.from;
}
