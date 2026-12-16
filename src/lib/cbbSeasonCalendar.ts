import { addDays, dayOfWeek, isoDate, parseIsoDate } from './calDate';
import { CBB_MARCH_ROUNDS, CBB_ROUNDS } from './cbbDynasty';

export interface CbbSeasonCalendar {
  version: 1;
  opening: string;
}

// Compressed model anchored to the November opening and March regular-season close.
// The ACC's 2026-27 Duke schedule opens Nov 2 and Nov 5 and closes Mar 6.
// https://admin.theacc.com/schedule.aspx?schedule=4772
export function createCbbSeasonCalendar(season: number): CbbSeasonCalendar | undefined {
  if (!Number.isSafeInteger(season) || season < 2026 || season > 9998) return undefined;
  const firstMonday = 1 + (8 - dayOfWeek(season, 11, 1)) % 7;
  return { version: 1, opening: isoDate({ y: season, m: 11, d: firstMonday }) };
}

export function isCbbSeasonCalendar(value: unknown, season: number): value is CbbSeasonCalendar {
  const expected = createCbbSeasonCalendar(season);
  if (!expected || !value || typeof value !== 'object') return false;
  const saved = value as Partial<CbbSeasonCalendar>;
  return saved.version === expected.version && saved.opening === expected.opening;
}

export function cbbCalendarRoundWindow(value: unknown, season: number, round: number) {
  if (!Number.isInteger(round) || round < 1 || round > CBB_ROUNDS || !isCbbSeasonCalendar(value, season)) return undefined;
  const final = round === CBB_ROUNDS;
  const from = addDays(parseIsoDate(value.opening), (round - 1) * 14 - (final ? 7 : 0));
  return { from: isoDate(from), through: isoDate(addDays(from, final ? 5 : 3)) };
}

export const CBB_POSTSEASON_STAGES = ['Conference finals', ...CBB_MARCH_ROUNDS.map(round => round.name)] as const;
type MarchStage = typeof CBB_POSTSEASON_STAGES[number];

export interface CbbPostseasonCalendar {
  version: 1;
  windows: { stage: MarchStage; from: string; through: string }[];
}

// The 2026-27 modeled postseason follows the weekend of the conference finals and
// the published national round windows. Later editions keep the same day gaps.
const MARCH_OFFSETS: Record<MarchStage, readonly [number, number]> = {
  'Conference finals': [7, 8],
  'Round of 32': [14, 15],
  'Sweet 16': [19, 20],
  'Elite Eight': [21, 22],
  'Final Four': [28, 28],
  'National Championship': [30, 30],
};

export function createCbbPostseasonCalendar(season: number): CbbPostseasonCalendar | undefined {
  const last = cbbCalendarRoundWindow(createCbbSeasonCalendar(season), season, CBB_ROUNDS);
  if (!last) return undefined;
  const close = parseIsoDate(last.through);
  const windows = CBB_POSTSEASON_STAGES.map(stage => {
    const [from, through] = MARCH_OFFSETS[stage];
    return { stage, from: isoDate(addDays(close, from)), through: isoDate(addDays(close, through)) };
  });
  return { version: 1, windows };
}

export function readCbbPostseasonCalendar(value: unknown, season: number): CbbPostseasonCalendar | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const saved = value as Partial<CbbPostseasonCalendar>;
  const expected = createCbbPostseasonCalendar(season);
  const windows = saved.windows;
  if (!expected || saved.version !== expected.version || !Array.isArray(windows)
    || windows.length !== expected.windows.length) return undefined;
  return expected.windows.every(({ stage, from, through }, i) => {
    const window = windows[i];
    return window?.stage === stage && window.from === from && window.through === through;
  }) ? expected : undefined;
}
