import type { CalendarEntry, CareerState, CupRound, CupTie } from './clubManager';
import { italianCalendar } from './clubManagerItalianCalendar';
import { spanishCalendar } from './clubManagerSpanishCalendar';
import { coppaDraws, italianCupDraws } from './soccerCareerCoppaCalendar';

export type EditionYear = 2005 | 2015 | 2020;
export type EditionLeague = `${'laliga' | 'seriea'}${EditionYear}`;
export type EditionDates = { version: 1; year: EditionYear; resume?: { step: number; date: number } };
type Clubs = Pick<CareerState, 'editionDates' | 'historicalItalianCalendar' | 'historicalSpanishCalendar'>;
type Schedule = Clubs & Pick<CareerState, 'clubName' | 'customClub' | 'calendar'>;
type Night = { round: CupRound; leg?: 1 | 2; date: number };

export function editionLeagues(year: EditionYear): [EditionLeague, EditionLeague] {
  return [`laliga${year}`, `seriea${year}`];
}

export function editionHome(s: Clubs) {
  return !!s.editionDates && (s.historicalSpanishCalendar === 1 || s.historicalItalianCalendar === 1);
}

export function seasonDate(year: number, day: number) {
  return (day < 800 ? year + 1 : year) * 10000 + day;
}

export function asDay(date: number) {
  return { y: Math.floor(date / 10000), m: Math.floor(date / 100) % 100, d: date % 100 };
}

const stages: CupRound[] = ['R16', 'QF', 'SF', 'F'];
// The manager's Spanish cup simulates one game per stage. Use the end
// of the stage, not the date of the first tie, for its single result.
const spanishDays = {
  2005: [118, 201, 315, 412],
  2015: [114, 128, 211, 522],
  2020: [128, 204, 304, 417],
};
// Reserve midweeks for the existing simulated European draw. A postponed
// league fixture always keeps its archived day, opponent and original round.
const europeanDays = {
  2005: [914, 928, 1019, 1102, 1123, 1207, 222, 308, 329, 405, 419, 426, 517],
  2015: [916, 930, 1021, 1104, 1125, 1209, 224, 316, 406, 413, 427, 504, 528],
  2020: [1021, 1028, 1104, 1125, 1202, 1209, 224, 317, 407, 414, 428, 505, 529],
};

function build(year: EditionYear, spain: boolean) {
  const stamp = (n: number) => seasonDate(year, n);
  const rounds = (spain ? spanishCalendar : italianCalendar).matchdays(year);
  const clubs = new Map<string, number[]>();
  const fixtures = rounds.flatMap((row, round) => row.map(({ home, away, day }) => {
    const date = stamp(day);
    for (const name of [home, away]) {
      if (!clubs.has(name)) clubs.set(name, []);
      clubs.get(name)![round] = date;
    }
    return { home, away, round, date };
  })).sort((a, b) => a.date - b.date);
  const finished = rounds.map(row => Math.max(...row.map(g => stamp(g.day))));
  const windows = { summer: stamp(year === 2020 ? 1005 : 831), open: stamp(101), january: stamp(year === 2005 ? 131 : 201) };
  const reserved = new Set([...fixtures.map(g => g.date), ...Object.values(windows)]);
  function free(date: number) {
    const { y, m, d } = asDay(date);
    for (let offset = 0; offset < 14; offset++) {
      const next = new Date(Date.UTC(y, m - 1, d + offset));
      const key = next.getUTCFullYear() * 10000 + (next.getUTCMonth() + 1) * 100 + next.getUTCDate();
      if (reserved.has(key)) continue;
      reserved.add(key);
      return key;
    }
    throw new Error('No free match date');
  }
  const nights: Night[] = [];
  if (spain) {
    stages.forEach((round, i) => nights.push({ round, date: free(stamp(spanishDays[year][i])) }));
  } else {
    // Every simulated tie of a stage plays together. Use the archive's
    // last date for each leg and preserve the two-legged 2005 final.
    const draw = (year === 2005 ? coppaDraws : italianCupDraws)[year]!;
    const ties = [draw.last16.map(row => row.slice(2)), draw.quarters, draw.semis, [draw.final]];
    ties.forEach((rows, i) => {
      for (let leg = 0; leg < rows[0].length; leg++) {
        const date = free(Math.max(...rows.map(row => stamp(Number(row[leg])))));
        nights.push({ round: stages[i], leg: rows[0].length === 1 ? undefined : leg ? 2 : 1, date });
      }
    });
  }
  const europe = europeanDays[year].map(day => free(stamp(day)));
  return { clubs, fixtures, finished, windows, nights, europe };
}

const calendars = new Map<string, ReturnType<typeof build>>();
export function editionCalendar(year: EditionYear, spain: boolean) {
  const key = year + (spain ? 'es' : 'it');
  if (!calendars.has(key)) calendars.set(key, build(year, spain));
  return calendars.get(key)!;
}

export function editionKey(s: Schedule, entry: CalendarEntry): number {
  const field = editionCalendar(s.editionDates!.year, !!s.historicalSpanishCalendar);
  switch (entry.type) {
    case 'league': return field.clubs.get(s.customClub?.replacedClub ?? s.clubName)?.[entry.round] ?? NaN;
    case 'window': return field.windows[entry.marketClose ?? 'open'];
    case 'cup': return field.nights.find(n => n.round === entry.cupRound && n.leg === entry.cupLeg)?.date ?? NaN;
    case 'uclGroup': return field.europe[entry.round];
    case 'uclKo': return field.europe[6 + 2 * stages.indexOf(entry.uclRound!) + (entry.uclLeg ?? 1) - 1];
    default: return NaN;
  }
}

export function editionDeadline(s: Schedule, market: 'summer' | 'january') {
  const date = editionCalendar(s.editionDates!.year, !!s.historicalSpanishCalendar).windows[market];
  return s.calendar.findIndex(e => editionKey(s, e) === date);
}

export function validEditionOrder(s: Schedule) {
  const keys = s.calendar.map(e => editionKey(s, e));
  const field = editionCalendar(s.editionDates!.year, !!s.historicalSpanishCalendar);
  const own = field.clubs.get(s.customClub?.replacedClub ?? s.clubName);
  if (!own || keys.some((day, i) => !Number.isInteger(day) || i > 0 && day <= keys[i - 1])) return false;
  const expected = new Set([...own, ...field.europe, ...field.nights.map(t => t.date), ...Object.values(field.windows)]);
  return keys.length === expected.size && keys.every(k => expected.has(k))
    && s.calendar.filter(e => e.type === 'league').length === 38;
}

export function orderEdition(s: CareerState, year: EditionYear) {
  // Build separately so a missing club or an unsupported draw leaves the
  // existing calendar and both transfer windows intact.
  const plan: EditionDates = { version: 1, year };
  const candidate = { ...s, editionDates: plan, calendar: [...s.calendar] };
  const span = editionCalendar(year, !!s.historicalSpanishCalendar);
  for (const marketClose of ['summer', 'january'] as const) {
    // A match on the deadline closes the window at the final whistle.
    if (editionDeadline(candidate, marketClose) === -1) candidate.calendar.push({ type: 'window', round: 0, marketClose });
  }
  candidate.calendar.sort((a, b) => editionKey(candidate, a) - editionKey(candidate, b));
  if (!validEditionOrder(candidate)) return false;
  s.editionDates = plan;
  s.calendar = candidate.calendar;
  const left = s.calendar.filter(e => editionKey(s, e) <= span.windows.summer).length;
  s.summerWindow = { season: s.season, matchWeeks: left };
  s.windowWeeksLeft = left;
  return true;
}

export function editionCupFits(year: EditionYear, spain: boolean, date: number, bracket?: CupTie[]) {
  if (!bracket) return false;
  return editionCalendar(year, spain).nights.every(n => {
    const ties = bracket.filter(t => t.round === n.round);
    const due = n.date <= date;
    return (!due || ties.length > 0) && ties.every(t => !!(n.leg === 1 ? t.leg1 : t.winner) === due);
  });
}
