import { expect, it } from 'vitest';
import { allReportDates, reportDateError, reportDatePreset, reportMinute, withinReportDates } from '@/lib/reportWindow';

const window = { from: '2026-12-02T09:58', until: '2026-12-16T09:58', by: 'created' } as const;
const row = (created_at: string, reopened_at?: string) => ({ created_at, reopened_at });

it('includes the opening second and excludes exactly the final minute boundary in New York', () => {
  expect(reportDatePreset(Date.parse('2026-12-16T14:58:29.123Z'), 'fortnight')).toEqual(window);
  expect(withinReportDates(row('2026-12-02T14:57:59.999Z'), window)).toBe(false);
  expect(withinReportDates(row('2026-12-02T14:58:00Z'), window)).toBe(true);
  expect(withinReportDates(row('2026-12-16T14:57:59.999Z'), window)).toBe(true);
  expect(withinReportDates(row('2026-12-16T14:58:00Z'), window)).toBe(false);
});

it('uses local calendar days across spring and fall and includes both copies of a repeated hour', () => {
  const spring = reportDatePreset(Date.parse('2026-03-08T15:01Z'), 'today');
  expect(spring).toEqual({ from: '2026-03-08T00:00', until: '2026-03-09T00:00', by: 'created' });
  expect(withinReportDates(row('2026-03-08T04:59Z'), spring)).toBe(false);
  expect(withinReportDates(row('2026-03-09T03:59Z'), spring)).toBe(true);
  expect(withinReportDates(row('2026-03-09T04:00Z'), spring)).toBe(false);
  expect(reportDatePreset(Date.parse('2026-03-09T12:03Z'), 'fortnight').from).toBe('2026-02-23T08:03');
  expect(reportDatePreset(Date.parse('2026-11-05T13:03Z'), 'fortnight').from).toBe('2026-10-22T08:03');
  const fall = { ...allReportDates, from: '2026-11-01T01:20', until: '2026-11-01T01:30' };
  for (const hour of ['05', '06']) expect(withinReportDates(row('2026-11-01T' + hour + ':25Z'), fall)).toBe(true);
  expect(reportMinute('2026-01-01T05:00:00Z')).toBe('2026-01-01T00:00');
});

it('separates earlier reopenings and never substitutes missing timestamps', () => {
  const older = { ...window, by: 'older' } as const;
  const reopened = { ...window, by: 'reopened' } as const;
  const during = '2026-12-03T00:00:00Z';
  const earlier = '2026-12-01T00:00:00Z';
  expect(withinReportDates(row(earlier, during), older)).toBe(true);
  expect(withinReportDates(row(during, during), older)).toBe(false);
  expect(withinReportDates(row(during, during), reopened)).toBe(true);
  expect(withinReportDates(row(earlier), reopened)).toBe(false);
  expect(withinReportDates(row('invalid'), allReportDates)).toBe(true);
  expect(withinReportDates(row('invalid'), window)).toBe(false);
  expect(withinReportDates(row(earlier, during), { ...older, from: '' })).toBe(false);
  expect(reportDateError({ ...window, until: window.from })).toMatch(/after/);
  expect(reportDateError({ ...older, from: '' })).toMatch(/start/);
});
