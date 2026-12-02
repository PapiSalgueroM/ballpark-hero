export const calendarKey = 'dukb-groundshare-calendar-v1';
export const numberOfDraws = 64;
export const calendarDays = 8;
export const repairCost = 30;
export const relocationCost = 80;
export const reserveTarget = 180;

export type Pitch = 'main' | 'practice';
export const pitchNames: Record<Pitch, string> = { main: 'Main pitch', practice: 'Practice pitch' };
export const pitchLimits: Record<Pitch, number> = { main: 8, practice: 4 };

const fixtureDays = [[1, 3, 5, 7], [1, 4, 6, 7], [2, 3, 5, 7], [1, 3, 6, 7]];
const wetDays = [[0, 3, 4], [1, 4, 6], [2, 3, 6], [0, 2, 5]];
const bookings = [
  { name: 'Schools cup', squads: 6, fee: 14 },
  { name: 'Youth league', squads: 4, fee: 12 },
  { name: 'Five-a-side festival', squads: 8, fee: 15 },
  { name: 'Walking football', squads: 5, fee: 10 },
  { name: 'Girls’ tournament', squads: 7, fee: 13 },
  { name: 'Saturday league', squads: 3, fee: 16 },
  { name: 'Community cup', squads: 6, fee: 11 },
];

export type CalendarMove = { job: 'rest' } | { job: 'repair'; pitch: Pitch } | { job: 'hire'; pitch: Pitch; request: number };
export interface CalendarRun { draw: number; moves: CalendarMove[] }

export function drawCalendar(draw: number) {
  const rain = wetDays[Math.floor(draw / 4) % 4];
  const fixtures = fixtureDays[draw % 4];
  const rotation = Math.floor(draw / 16);
  return Array.from({ length: calendarDays }, (_, day) => {
    const nextBooking = bookings[(day + rotation) % bookings.length];
    const request = day < bookings.length ? { ...nextBooking, id: day, expires: day + 1 } : null;
    return { day, wet: rain.includes(day), home: fixtures.includes(day), request };
  });
}

type Calendar = ReturnType<typeof drawCalendar>;
export interface CalendarState { main: number; practice: number; net: number; hosted: number; accepted: number[]; day: number }
export const openingCalendar: CalendarState = { main: 9, practice: 8, net: 0, hosted: 0, accepted: [], day: 0 };

export function availableRequests(calendar: Calendar, s: CalendarState) {
  return calendar.flatMap(({ request }) => request && request.id <= s.day && request.expires >= s.day && !s.accepted.includes(request.id) ? [request] : []);
}

export function calendarActions(calendar: Calendar, s: CalendarState): CalendarMove[] {
  const today = calendar[s.day];
  if (!today) return [];
  const out: CalendarMove[] = [{ job: 'rest' }];
  for (const pitch of ['main', 'practice'] as const) {
    if (s[pitch] < 10) out.push({ job: 'repair', pitch });
    if (s[pitch] < 4 || (pitch === 'main' && today.home)) continue;
    for (const request of availableRequests(calendar, s)) out.push({ job: 'hire', pitch, request: request.id });
  }
  return out;
}

export function calendarStep(calendar: Calendar, s: CalendarState, move: CalendarMove) {
  const today = calendar[s.day];
  if (!today) return null;
  const next = { ...s, day: s.day + 1 };
  let hired: null | { name: string; pitch: Pitch; squads: number; requested: number; income: number; wear: number } = null;
  let fee = 0;
  let repaired: null | { pitch: Pitch; restored: number } = null;
  if (move.job === 'hire') {
    const request = availableRequests(calendar, s).find(r => r.id === move.request);
    if (!request || s[move.pitch] < 4 || (move.pitch === 'main' && today.home)) return null;
    const squads = Math.min(request.squads, pitchLimits[move.pitch]);
    const wear = Math.ceil(squads / 2) + Number(today.wet);
    hired = { name: request.name, pitch: move.pitch, squads, requested: request.squads, income: squads * request.fee, wear };
    next.net += hired.income;
    next.accepted = [...s.accepted, request.id];
    next[move.pitch] = Math.max(0, s[move.pitch] - wear);
  } else if (move.job === 'repair') {
    if (s[move.pitch] === 10) return null;
    next[move.pitch] = Math.min(10, s[move.pitch] + 4);
    fee = repairCost;
    repaired = { pitch: move.pitch, restored: next[move.pitch] - s[move.pitch] };
  }
  const kickoff = next.main;
  const fixture = !today.home ? null : kickoff >= 6 ? 'home' : 'moved';
  if (fixture === 'home') {
    next.hosted++;
    next.main = Math.max(0, kickoff - 3 - Number(today.wet));
  }
  if (fixture === 'moved') fee += relocationCost;
  next.net -= fee;
  for (const pitch of ['main', 'practice'] as const) {
    const idle = (move.job === 'rest' || move.pitch !== pitch) && !(pitch === 'main' && fixture === 'home');
    if (idle) next[pitch] = Math.min(10, next[pitch] + 1);
  }
  const expired = availableRequests(calendar, s).filter(r => r.expires === s.day && !next.accepted.includes(r.id)).map(r => r.name);
  return { next, hired, repaired, fee, kickoff, fixture, expired };
}

export function settleCalendar(run: CalendarRun) {
  if (!Number.isInteger(run.draw) || run.draw < 0 || run.draw >= numberOfDraws || !Array.isArray(run.moves) || run.moves.length > calendarDays) return null;
  const calendar = drawCalendar(run.draw);
  let state = openingCalendar;
  const history: NonNullable<ReturnType<typeof calendarStep>>[] = [];
  for (const move of run.moves) {
    if (!move || !['rest', 'repair', 'hire'].includes(move.job) || (move.job !== 'rest' && move.pitch !== 'main' && move.pitch !== 'practice')) return null;
    const row = calendarStep(calendar, state, move);
    if (!row) return null;
    history.push(row);
    state = row.next;
  }
  return { calendar, state, history };
}

export function readCalendar(raw: string | null) {
  if (!raw) return null;
  try {
    const run: CalendarRun = JSON.parse(raw);
    const settled = run && settleCalendar(run);
    return settled ? { run, ...settled } : null;
  } catch { return null; }
}
