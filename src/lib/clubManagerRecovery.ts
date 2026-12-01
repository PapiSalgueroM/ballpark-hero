import { daysBetween, daysInMonth, type CalDate } from '@/lib/calDate';

export const SHORT_TURNAROUND_MAX_DAYS = 4;

export interface ShortTurnaroundRecoveryReceipt {
  days: number;
  fromWeek: number;
  nextWeek: number;
  start: CalDate;
  finish: CalDate;
  fromOpponent: string;
  opponent: string;
  competition: string;
  lastAppliedWeek: number;
  active: boolean;
}

export type ShortTurnaroundRecoveryState = Omit<ShortTurnaroundRecoveryReceipt, 'active'>
  & { v: 1; club: string; season: number; stopped?: true };

function isRecoveryDate(date: CalDate | undefined): date is CalDate {
  return !!date && Number.isInteger(date.y) && date.y >= 1 && date.y <= 9999
    && Number.isInteger(date.m) && date.m >= 1 && date.m <= 12
    && Number.isInteger(date.d) && date.d >= 1 && date.d <= daysInMonth(date.y, date.m);
}

export function readShortTurnaroundRecovery(raw: unknown): ShortTurnaroundRecoveryState | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as ShortTurnaroundRecoveryState;
  const hasLabel = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 160;
  if (row.v !== 1 || !hasLabel(row.club) || !Number.isSafeInteger(row.season) || row.season < 1
    || !Number.isSafeInteger(row.fromWeek) || row.fromWeek < 0 || !Number.isSafeInteger(row.nextWeek)
    || !Number.isSafeInteger(row.lastAppliedWeek) || row.lastAppliedWeek < row.fromWeek || row.lastAppliedWeek >= row.nextWeek
    || !isRecoveryDate(row.start) || !isRecoveryDate(row.finish)
    || row.days < 1 || row.days > SHORT_TURNAROUND_MAX_DAYS || row.days !== daysBetween(row.start, row.finish)
    || !hasLabel(row.fromOpponent) || !hasLabel(row.opponent) || !hasLabel(row.competition)
    || (row.stopped !== undefined && row.stopped !== true)
    || Object.keys(row).length !== (row.stopped ? 13 : 12)) return null;
  return row;
}
