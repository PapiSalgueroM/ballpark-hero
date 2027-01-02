import { addDays, daysBetween, isoDate, MONTH_NAMES, parseIsoDate, type CalDate } from '@/lib/calDate';

export interface MajorInjury {
  kind: 'acl' | 'achilles';
  returnDate: string;
}

export interface MatchInjury {
  injuredOn: string;
  returnDate: string;
  /** Whole days of modeled absence following the match. */
  days: number;
}

export function readMatchInjury(value: MatchInjury | undefined): CalDate | null {
  if (!value || !Number.isInteger(value.days) || value.days < 1 || value.days > 365) return null;
  try {
    const onset = parseIsoDate(value.injuredOn);
    const expected = parseIsoDate(value.returnDate);
    return daysBetween(onset, expected) === value.days + 1 ? expected : null;
  } catch {
    return null;
  }
}

export function modelMatchInjury(date: CalDate, random: () => number, medicalMultiplier = 1, longAbsenceWeight = 1): { matchInjury: MatchInjury; majorInjury?: MajorInjury } {
  // FA match incidence by time-loss cohort, normalized over classified injuries (doi:10.1111/sms.70378, Table 5).
  // Keep the relative weights within each duration band. Only the chance
  // of drawing the long band changes. No extra rolls or shortened diagnoses.
  const severity = random() * (22.73 + 1.87 * longAbsenceWeight);
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const timeLoss = (low: number, high: number) => Math.max(low, Math.round(between(low, high) * medicalMultiplier));
  let days: number;
  let kind: MajorInjury['kind'] | undefined;
  if (severity < 6.14) days = timeLoss(1, 7);
  else if (severity < 16.19) days = timeLoss(8, 28);
  else if (severity < 22.73) days = timeLoss(29, 89);
  else if (random() < 0.075) {
    // A small subset of long absences retains the established named diagnoses and week ranges.
    kind = random() < 0.65 ? 'acl' : 'achilles';
    days = 7 * (kind === 'acl' ? between(28, 37) : between(33, 42));
  } else days = timeLoss(90, 190);
  const returnDate = isoDate(addDays(date, days + 1));
  return { matchInjury: { injuredOn: isoDate(date), returnDate, days }, ...(kind ? { majorInjury: { kind, returnDate } } : {}) };
}

export function matchInjuryLabel(value: MatchInjury | undefined, major?: MajorInjury): string | null {
  const date = readMatchInjury(value);
  if (!date || !value) return null;
  const span = `${value.days} modeled day${value.days === 1 ? '' : 's'} out`;
  const diagnosis = majorInjuryLabel(major);
  return diagnosis ? `${diagnosis} · ${span}` : `${span}, expected back ${date.d} ${MONTH_NAMES[date.m - 1].slice(0, 3)} ${date.y}`;
}

export function readMajorInjury(value: MajorInjury | undefined) {
  if (!value || (value.kind !== 'acl' && value.kind !== 'achilles')) return null;
  try {
    return parseIsoDate(value.returnDate);
  } catch {
    return null;
  }
}

export function majorInjuryLabel(value: MajorInjury | undefined): string | null {
  const date = readMajorInjury(value);
  if (!date || !value) return null;
  const kind = value.kind === 'acl' ? 'ACL tear' : 'Achilles rupture';
  return `${kind}, expected back ${date.d} ${MONTH_NAMES[date.m - 1].slice(0, 3)} ${date.y}`;
}
