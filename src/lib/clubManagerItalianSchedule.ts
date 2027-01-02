import { editionCalendar, editionHome, editionKey, editionDeadline, type EditionLeague, type EditionYear } from './clubManagerEditionDates';
import type { CalendarEntry, CareerState, CupTie, CupRound } from './clubManager';
import type { CalDate } from './calDate';
import { spanishCalendar } from './clubManagerSpanishCalendar';
import { italianCalendar } from './clubManagerItalianCalendar';
import { italianCupDraws } from './soccerCareerCoppaCalendar';

// Legacy calendars settle a whole round at a time. Keep their dates and
// draw order separate from the day-by-day results in new careers.
// https://www.rsssf.org/tablesi/ital2011.html and italianCareerCalendar.json
const rounds = [
  828, 911, 918, 922, 925, 1002, 1016, 1023, 1030, 1106, 1110, 1113, 1120, 1127, 1204, 1211, 1218,
  106, 109, 116, 123, 130, 202, 205, 212, 219, 226, 305, 312, 319, 402, 409, 416, 423, 430, 507, 514, 522,
];
const draw = italianCupDraws[2010]!;
type Club = Pick<CareerState, 'clubName' | 'customClub'>;
type Scheduled = Club & CalendarFlags & Pick<CareerState, 'calendar'>;
type Finalist = { round: string; home: string; away: string };

// Italian registration periods, July 2010 and winter 2010/11 lists. See
// docs/SOCCER-ACCEPTANCE.md for dated registrations and source checks.
// The season starts inside the summer window. Neither close is a paid week.
export function italianWindows(s: Pick<CareerState, 'italianDates' | 'historicalItalianCalendar'>) {
  return s.italianDates?.windows === 1 && s.historicalItalianCalendar === 1;
}

export function italianMarketRemaining(s: CareerState, from: number) {
  const close = deadlineIndex(s, s.transferWindow);
  // Other clubs' cup dates don't consume a turn to answer a bid.
  return close < 0 ? 0 : s.calendar.slice(from, close + 1).filter(e => !e.coppaDate).length;
}

// Other last-16 dates publish only the scores due that evening.
export function coppaDay(slot: number) {
  return Number(draw.last16[slot]?.[2]);
}

export const coppaDays = [...new Set(draw.last16.map((_, i) => coppaDay(i)))].sort((a, b) => stamp(a) - stamp(b));

// Round and first-host slot determine the date. The second leg is in the
// other stadium, and in 2011 the two return fixtures were in reverse order.
export function knockoutDay(round: CupRound, slot: number, leg?: 1 | 2): number {
  if (round === 'R16') return coppaDay(slot);
  if (round === 'QF') return Number(draw.quarters[slot]?.[0]);
  if (round === 'SF') return Number(draw.semis[slot]?.[(leg ?? 1) - 1]);
  return Number(draw.final[0]);
}

type Evening = { day: number; round: 'QF' | 'SF'; leg?: 1 | 2 };
const quarterDays = [...new Set(draw.quarters.map((_, i) => knockoutDay('QF', i)))];
export const laterEvenings: Evening[] = [
  ...quarterDays.map(day => ({ day, round: 'QF' as const })),
  ...([1, 2] as const).flatMap(leg => draw.semis.map((_, i) =>
    ({ day: knockoutDay('SF', i, leg), round: 'SF' as const, leg }))),
].sort((a, b) => stamp(a.day) - stamp(b.day));

export function laterEvening(day: number) {
  return laterEvenings.find(e => e.day === day);
}

// Inter played Cesena on the same evening as two other clubs' last-16
// ties. Settle those cup games at full time without another calendar turn.
function sharedEvening(club: string, fixtures?: 1) {
  return fixtures && (club === 'Inter Milan' || club === 'Cesena') ? 119 : undefined;
}

function otherDates(opening: number, knockout?: 1, shared?: number) {
  const others = coppaDays.filter(d => d !== coppaDay(opening) && d !== shared);
  if (knockout) {
    for (const { day, round, leg } of laterEvenings) {
      if (knockoutDay(round, opening >> (round === 'QF' ? 1 : 2), leg) !== day) others.push(day);
    }
  }
  return others;
}

export function openingDay(s: Club & Pick<CareerState, 'italianDates' | 'historicalItalianCalendar'>, e: CalendarEntry) {
  if (!s.italianDates?.split || !s.historicalItalianCalendar) return;
  if (e.coppaDate) return e.coppaDate;
  const { opening, knockout } = s.italianDates;
  if (e.type === 'league' && e.round === 15) return sharedEvening(s.customClub?.replacedClub ?? s.clubName, s.italianDates.fixtures);
  if (e.cupRound === 'R16') return coppaDay(opening);
  if (knockout && (e.cupRound === 'QF' || e.cupRound === 'SF'))
    return knockoutDay(e.cupRound, opening >> (e.cupRound === 'QF' ? 1 : 2), e.cupLeg);
}

export function waitingOpponent(ties: CupTie[], club: string, round: CupRound = 'R16') {
  const won = ties.find(t => t.round === round && t.winner === club);
  return won ? ties.find(t => t.round === round && t.slot === (won.slot ^ 1))?.winner ?? undefined : undefined;
}

// The winner can advance before the rest of the draw is known. Never
// invent an opponent or a fixture while the other clubs still have to play.
export function waitingRound(ties: CupTie[], club: string, knockout?: 1) {
  const rounds: CupRound[] = knockout ? ['R16', 'QF', 'SF', 'F'] : ['R16', 'QF'];
  for (let i = 1; i < rounds.length; i++) {
    const previous = rounds[i - 1];
    if (ties.some(t => t.round === previous && t.winner === club) && !ties.some(t => t.round === rounds[i]))
      return { next: rounds[i], opponent: waitingOpponent(ties, club, previous) };
  }
}

// The background league has no daily entries. After each weekend,
// every preceding cup date is due, including the December tie.
export function dueAfterRound(rounds: number) {
  return rounds >= 21 ? 8 : rounds >= 20 ? 4 : rounds >= 17 ? 1 : 0;
}

// Each evening earns a ledger entry, while the round advances only once.
export function extraCoppaNights(ties: CupTie[], knockout?: 1) {
  const played = ties.filter(t => t.round === 'R16' && t.winner);
  let extra = new Set(played.map(t => coppaDay(t.slot))).size - Number(played.length === 8);
  if (knockout) {
    const quarters = ties.filter(t => t.round === 'QF' && t.winner);
    extra += new Set(quarters.map(t => knockoutDay('QF', t.slot))).size - Number(quarters.length === 4);
    const semis = ties.filter(t => t.round === 'SF');
    // cupLegsPlayed already counts one night as soon as a first leg is played.
    extra += Math.max(0, semis.filter(t => t.leg1).length - 1);
    extra += Number(semis.some(t => t.leg2));
  }
  return extra;
}

export function openingDatesPlayed(s: CareerState, bracket: CupTie[]) {
  const ties = bracket.filter(t => t.round === 'R16');
  if (ties.length !== 8) return false;
  if (s.italianDates?.knockout) {
    const home = s.historicalItalianCalendar && !s.sacked && !s.pendingSummary;
    const dates = new Set(home ? s.calendar.slice(0, s.week).map(e => openingDay(s, e)) : []);
    let pending = false;
    for (const { day, round, leg } of laterEvenings) {
      const fixtures = bracket.filter(t => t.round === round && knockoutDay(round, t.slot, leg) === day);
      const played = fixtures.filter(t => leg === 1 ? t.leg1 : t.winner).length;
      if (played && (pending || played !== fixtures.length)) return false;
      if (home && dates.has(day) !== !!played) return false;
      if (!played) pending = true;
    }
    if (home && s.calendar.slice(0, s.week).some(e => e.cupRound === 'F') !== bracket.some(t => t.round === 'F' && t.winner)) return false;
  }
  if (s.historicalItalianCalendar && !s.sacked && !s.pendingSummary) {
    const dates = new Set(s.calendar.slice(0, s.week).map(e => openingDay(s, e)));
    return ties.every(t => !!t.winner === dates.has(coppaDay(t.slot)));
  }
  // A club abroad can be between two legs of the same round. A future
  // score is invalid even when its goals and scorer credits reconcile.
  if ((spanishDates(s) || s.italianDates?.fixtures) && !s.sacked && !s.pendingSummary) {
    // A Spanish start has no appointment stamp. Before kickoff no result
    // is due. On later visits use the last completed date, even at halftime.
    const date = appointmentDate(s) ?? (s.week === 0 ? 0 : undefined);
    if (date === undefined || (s.italianDates?.resume && s.italianDates.resume.step > s.week)) return false;
    if (ties.some(t => !!t.winner !== (stamp(coppaDay(t.slot)) <= date))) return false;
    for (const { day, round, leg } of laterEvenings) {
      const played = bracket.some(t => t.round === round && knockoutDay(round, t.slot, leg) === day && (leg === 1 ? t.leg1 : t.winner));
      if (played !== (stamp(day) <= date)) return false;
    }
    const finalDue = !!s.italianDates?.foreignStart && date >= 20110601;
    return bracket.some(t => t.round === 'F' && t.winner) === finalDue;
  }
  const played = ties.filter(t => t.winner).length;
  const rounds = s.world?.seriea2010?.round;
  if (s.historicalItalianWorld && !s.sacked && !s.pendingSummary && (rounds == null ||
    played < dueAfterRound(rounds) || played > dueAfterRound(rounds + 1))) return false;
  // Never load a split pair or a result beyond an unplayed evening.
  const sorted = [...ties].sort((a, b) => stamp(coppaDay(a.slot)) - stamp(coppaDay(b.slot)));
  return sorted.every((t, i) => !!t.winner === (i < played)
    && (!i || coppaDay(t.slot) !== coppaDay(sorted[i - 1].slot) || !!t.winner === !!sorted[i - 1].winner));
}

function slotFor(club: string, fixtures?: 1): number {
  // Cesena did not enter the last 16. Reserve its idle slot on 13 January
  // so the postponed league match can occupy the 19th.
  if (fixtures && club === 'Cesena') return 0;
  const slot = draw.last16.findIndex(t => t[0] === club || t[1] === club);
  // Non-participants follow the Wednesday results in the final week.
  return slot < 0 ? 1 : slot;
}

export function firstTieAfter(slot: number): number {
  const day = Number(draw.last16[slot][2]);
  return day === 1214 ? 16 : day <= 113 ? 19 : 20;
}

function leagueDay(round: number, club: string) {
  // The January weekends span two dates. Keep each pair together and
  // leave room for both the Tuesday and Thursday cup games.
  if (round === 19 && ['Inter Milan', 'Bologna', 'Napoli', 'Fiorentina'].includes(club)) return 115;
  if (round === 20 && ['Palermo', 'Brescia', 'Parma', 'Catania', 'Chievo Verona', 'Genoa', 'Fiorentina', 'Lecce'].includes(club)) return 122;
  return rounds[round];
}

// Champions League dates only, never the scores or qualifiers.
// https://www.rsssf.org/ec/ec201011.html#c8f
function europeanDays(club: string) {
  const inter = club === 'Inter Milan';
  const milan = club === 'AC Milan';
  return {
    group: inter ? [914, 929, 1020, 1102, 1124, 1207] : [915, 928, 1019, 1103, 1123, 1208],
    R16: inter ? [223, 315] : milan ? [215, 309] : club === 'Roma' ? [216, 308] : [222, 316],
    QF: inter ? [405, 413] : [406, 412],
    SF: inter ? [426, 504] : [427, 503],
    F: [528],
  };
}

export function stamp(day: number): number {
  return day >= 800 ? 20100000 + day : 20110000 + day;
}

// Keep the original round for home/away identity and scorer credits.
// Sorting a separate list leaves legacy fixture order intact.
export type FixtureLeague = 'laliga2010' | 'seriea2010' | EditionLeague;
type Fixture = { round: number; home: string; away: string; date: number };
const fixtures: Partial<Record<FixtureLeague, Fixture[]>> = {};

export function datedLeague(s: Pick<CareerState, 'italianDates' | 'editionDates'>, id: string): id is FixtureLeague {
  if (s.editionDates) return id === 'laliga' + s.editionDates.year || id === 'seriea' + s.editionDates.year;
  return id === 'seriea2010' ? s.italianDates?.fixtures === 1
    : id === 'laliga2010' && s.italianDates?.spanishFixtures === 1;
}

function editionField(id: string) {
  return editionCalendar(Number(id.slice(-4)) as EditionYear, id.startsWith('laliga'));
}

export function datedFixtures(id: FixtureLeague) {
  if (id !== 'laliga2010' && id !== 'seriea2010') return editionField(id).fixtures;
  const calendar = id === 'laliga2010' ? spanishCalendar : italianCalendar;
  return fixtures[id] ??= calendar.matchdays(2010).flatMap((row, round) =>
    row.map(({ home, away, day }) => ({ round, home, away, date: stamp(day) })))
    .sort((a, b) => a.date - b.date);
}

export function gamesThrough(id: FixtureLeague, club: string, date: number) {
  return datedFixtures(id).filter(g => g.date <= date && (g.home === club || g.away === club)).length;
}

// Older calendars settle ten games at a time. Wait for the last regular
// fixture unless the hiring club has already played. Long postponements
// stay with their original weekend to avoid a second meeting.
function leagueDates(calendar: Pick<typeof spanishCalendar, 'matchdays'>) {
  const clubs = new Map<string, number[]>();
  const dates = calendar.matchdays(2010).map(row => {
    const first = Math.min(...row.map(g => stamp(g.day)));
    const kickoff = (d: number) => Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100);
    const regular = row.filter(g => kickoff(stamp(g.day)) - kickoff(first) <= 3 * 86400000);
    const last = Math.max(...regular.map(g => stamp(g.day)));
    for (const game of row) {
      const day = stamp(game.day) > last ? last % 10000 : game.day;
      for (const name of [game.home, game.away]) {
        if (!clubs.has(name)) clubs.set(name, []);
        clubs.get(name)!.push(day);
      }
    }
    return last;
  });
  return { clubs, dates };
}
let italy: ReturnType<typeof leagueDates> | undefined, spain: typeof italy;
function calendarDates(spanish: boolean) {
  return spanish ? spain ??= leagueDates(spanishCalendar) : italy ??= leagueDates(italianCalendar);
}

type CalendarFlags = Pick<CareerState, 'editionDates' | 'italianDates' | 'historicalItalianCalendar' | 'historicalSpanishCalendar'>;
export function spanishDates(s: CalendarFlags) {
  return s.italianDates?.linked === 1 && s.historicalSpanishCalendar === 1;
}
export function datedWindows(s: CalendarFlags) {
  return editionHome(s) || italianWindows(s) || spanishDates(s);
}

// The Spanish cup uses one simulated game per stage in this edition.
export const spanishCupDays = { R16: 105, QF: 119, SF: 202, F: 420 };

export function linkedLeague(s: CalendarFlags) {
  if (!s.italianDates?.linked) return;
  if (s.historicalItalianCalendar) return 'laliga2010';
  if (s.historicalSpanishCalendar) return 'seriea2010';
}

export function otherRounds(id: string, date: number) {
  if (/^(laliga|seriea)(2005|2015|2020)$/.test(id)) return editionField(id).finished.filter(d => d <= date).length;
  return calendarDates(id === 'laliga2010').dates.filter(d => d <= date).length;
}

export function clubRounds(id: string, club: string, date: number) {
  return calendarDates(id === 'laliga2010').clubs.get(club)?.filter(day => stamp(day) <= date).length;
}

function winterFixture(s: Scheduled) {
  // Racing and Valencia played on 31 January. The match closes the
  // market itself, so the grid can show both things on the same day.
  return spanishDates(s) ? calendarDates(true).clubs.get(s.customClub?.replacedClub ?? s.clubName)?.indexOf(131) ?? -1 : -1;
}

export function deadlineIndex(s: Scheduled, market: CareerState['transferWindow']) {
  if (!market) return -1;
  if (editionHome(s)) return editionDeadline(s, market);
  const fixture = market === 'january' ? winterFixture(s) : -1;
  return s.calendar.findIndex(e => e.marketClose === market || (e.type === 'league' && e.round === fixture));
}

export function linkedDate(s: Scheduled, week: number) {
  if (editionHome(s)) return s.calendar[week] ? editionKey(s, s.calendar[week]) : undefined;
  return linkedLeague(s) && week >= 0 ? schedule(s)[week] : undefined;
}

export function appointmentDate(s: Scheduled & Pick<CareerState, 'week'>) {
  const saved = s.editionDates?.resume ?? s.italianDates?.resume;
  if (saved?.step === s.week) return saved.date;
  return linkedDate(s, s.week - 1);
}

function exactLeagueDays(club: string) {
  const days: number[] = [];
  for (const game of datedFixtures('seriea2010')) {
    if (game.home === club || game.away === club) days[game.round] = game.date % 10000;
  }
  return days;
}

function schedule(s: Scheduled, delayed = false) {
  const club = s.customClub?.replacedClub ?? s.clubName;
  const slot = slotFor(club, s.italianDates?.fixtures);
  const opening = s.italianDates!.opening;
  const europe = europeanDays(club);
  const spanish = spanishDates(s);
  const exact = !spanish && s.italianDates?.fixtures;
  // Neither side of the delayed Bologna vs Chievo game was in Europe.
  // Put their unused group slot on the other group night, 7 December.
  if (exact && (club === 'Bologna' || club === 'Chievo Verona')) europe.group[5] = 1207;
  const actual = exact ? exactLeagueDays(club)
    : s.italianDates?.linked && calendarDates(spanish).clubs.get(club);
  const key = (e: CalendarEntry): number => {
    switch (e.type) {
      case 'league': return actual ? actual[e.round] : leagueDay(e.round, club);
      case 'window': return e.marketClose === 'summer' ? 831 : e.marketClose === 'january' ? 131 : italianWindows(s) ? 103 : 101;
      case 'uclGroup': return europe.group[e.round];
      case 'uclKo': return e.uclRound ? europe[e.uclRound]?.[(e.uclLeg ?? 1) - 1] : NaN;
      case 'cup': {
        if (spanish && e.cupRound) return spanishCupDays[e.cupRound];
        if (e.coppaDate) return e.coppaDate;
        switch (e.cupRound) {
          case 'R16': return Number(draw.last16[opening][2]);
          case 'QF': return Number(draw.quarters[slot >> 1][0]);
          case 'SF': return Number(draw.semis[slot >> 2][(e.cupLeg ?? 1) - 1]);
          case 'F': return delayed ? 601 : Number(draw.final[0]);
        }
      }
    }
    return NaN;
  };
  return s.calendar.map(e => stamp(key(e)));
}

export function validItalianDates(s: Scheduled): boolean {
  const plan = s.italianDates;
  if (plan === undefined) return true;
  if (plan?.foreignStart !== undefined && (plan.foreignStart !== 1 || plan.spanishFixtures !== 1)) return false;
  if (plan?.spanishFixtures !== undefined && (plan.spanishFixtures !== 1 || plan.fixtures !== 1)) return false;
  if (plan?.fixtures !== undefined && (plan.fixtures !== 1 || plan.linked !== 1)) return false;
  if (plan?.linked !== undefined && (plan.linked !== 1 || plan.knockout !== 1)) return false;
  if (plan?.knockout !== undefined && (plan.knockout !== 1 || plan.split !== 1)) return false;
  if (plan?.split !== undefined && (plan.split !== 1 || plan.windows !== 1)) return false;
  if (plan?.resume !== undefined && (!plan.resume || !plan.split || (s.historicalItalianCalendar && !plan.fixtures) || !Number.isInteger(plan.resume.step)
    || !Number.isInteger(plan.resume.date) || plan.resume.step < 0 || plan.resume.date < (plan.foreignStart ? 20100801 : 20100828) || plan.resume.date > 20110601)) return false;
  if (plan?.windows !== undefined && plan.windows !== 1) return false;
  if (plan?.closed !== undefined && (plan.windows !== 1 || s.historicalItalianCalendar
    || (plan.closed !== 'summer' && plan.closed !== 'january'))) return false;
  if (plan?.version !== 1 || !Number.isInteger(plan.opening) || !draw.last16[plan.opening]) return false;
  const closes = s.calendar.filter(e => e?.marketClose !== undefined);
  if (!datedWindows(s) && closes.length) return false;
  const extra = s.calendar.filter(e => e?.coppaDate !== undefined);
  if (spanishDates(s)) {
    const fixture = winterFixture(s) >= 0;
    if (extra.length || s.calendar.length !== 56 + closes.length || closes.length !== (fixture ? 1 : 2) || closes[0].marketClose !== 'summer'
      || (!fixture && closes[1].marketClose !== 'january') || s.calendar.some(e => !e || e.night || e.cupLeg || e.marketClose && e.type !== 'window')) return false;
    const days = schedule(s);
    return days.every((day, i) => Number.isFinite(day) && (!i || day > days[i - 1]));
  }
  if (!s.historicalItalianCalendar) return !extra.length;
  const club = s.customClub?.replacedClub ?? s.clubName;
  if (plan.split && plan.opening !== slotFor(club, plan.fixtures)) return false;
  const expected = plan.split ? otherDates(plan.opening, plan.knockout, sharedEvening(club, plan.fixtures)) : [];
  if (extra.length !== expected.length || extra.some((e, i) => e.type !== 'cup' || e.cupRound !== undefined
    || e.cupLeg !== undefined || e.coppaDate !== expected[i])) return false;
  if (italianWindows(s) && (closes.length !== 2 || closes[0].marketClose !== 'summer' || closes[1].marketClose !== 'january')) return false;
  if (s.calendar.length !== 57 + closes.length + extra.length || s.calendar.some(e => !e || e.night || (e.marketClose && e.type !== 'window') || !Number.isInteger(e.round)
    || (e.type !== 'league' && e.type !== 'uclGroup' && e.round !== 0)
    || (e.type === 'uclKo' && (e.uclRound === 'F' ? e.uclLeg !== undefined : ![1, 2].includes(e.uclLeg ?? 0)))
    || (e.type !== 'uclKo' && (e.uclLeg !== undefined || e.uclRound !== undefined))
    || (e.type !== 'cup' && (e.cupLeg !== undefined || e.cupRound !== undefined)))) return false;
  const days = schedule(s);
  return days.every((day, i) => Number.isFinite(day) && (!i || day > days[i - 1]));
}

// Loading an old calendar must never turn an unexpected close into an opener.
export function validItalianMarket(s: CareerState): boolean {
  if (!s.italianDates?.split && Array.isArray(s.calendar) && s.calendar.some(e => e?.coppaDate !== undefined)) return false;
  if (!datedWindows(s)) return !Array.isArray(s.calendar) || !s.calendar.some(e => e?.marketClose !== undefined);
  const summer = deadlineIndex(s, 'summer');
  const opens = s.calendar.findIndex(e => e.type === 'window' && !e.marketClose);
  const winter = deadlineIndex(s, 'january');
  if (summer < 0 || opens <= summer || winter <= opens) return false;
  const active = s.week <= summer ? 'summer' : s.week > opens && s.week <= winter ? 'january' : null;
  return s.transferWindow === active && s.windowWeeksLeft === (active ? italianMarketRemaining(s, s.week) : 0);
}

// Install before the first match or before the appointment replay. A
// handover must not put a settled stage in the future or erase an open tie.
export function orderItalianDates(s: CareerState, inherited?: CareerState['italianDates'], played = 0, nights = 0, windows = inherited?.windows, split = inherited?.split, knockout = inherited?.knockout, linked = inherited?.linked, fixtures = inherited?.fixtures) {
  const club = s.customClub?.replacedClub ?? s.clubName;
  const slot = slotFor(club, linked && knockout && split && windows ? fixtures : undefined);
  const after = firstTieAfter(slot);
  const opening = !split && inherited && (nights > 0 ? played < after : played > after) ? inherited.opening : slot;
  const plan = { version: 1 as const, opening, ...(inherited?.spanishFixtures ? { spanishFixtures: inherited.spanishFixtures } : {}),
    ...(inherited?.foreignStart ? { foreignStart: inherited.foreignStart } : {}),
    ...(windows === 1 ? { windows } : {}), ...(windows === 1 && split === 1 ? { split, ...(knockout === 1 ? { knockout, ...(linked === 1 ? { linked, ...(fixtures === 1 ? { fixtures } : {}) } : {}) } : {}) } : {}) };
  const entries = s.calendar.slice();
  if (windows === 1) entries.push(
    { type: 'window', round: 0, marketClose: 'summer' },
    { type: 'window', round: 0, marketClose: 'january' },
  );
  if (plan.split) {
    for (const day of otherDates(opening, plan.knockout, sharedEvening(club, plan.fixtures))) entries.push({ type: 'cup', round: 0, coppaDate: day });
  }
  const dates = schedule({ ...s, calendar: entries, italianDates: plan });
  const calendar = entries.map((entry, i) => ({ entry, date: dates[i] }))
    .sort((a, b) => a.date - b.date).map(row => row.entry);
  if (!validItalianDates({ ...s, calendar, italianDates: plan })) return false;
  s.italianDates = plan;
  s.calendar = calendar;
  if (windows === 1) {
    const left = italianMarketRemaining(s, 0);
    s.windowWeeksLeft = left;
    s.summerWindow = { season: s.season, matchWeeks: left };
  }
  return true;
}

export function orderSpanishDates(s: CareerState, previous?: CareerState['italianDates'], fixtures?: 1) {
  // A manager starting in Spain follows every Italian result in the
  // background. An appointment in Italy will select the new club's slot.
  const plan: NonNullable<CareerState['italianDates']> = previous ? { ...previous }
    : { version: 1, opening: slotFor(s.customClub?.replacedClub ?? s.clubName), windows: 1, split: 1, knockout: 1, linked: 1, ...(fixtures ? { fixtures } : {}) };
  const view = { ...s, italianDates: plan };
  const entries: CalendarEntry[] = [...s.calendar,
    { type: 'window', round: 0, marketClose: 'summer' },
  ];
  if (winterFixture(view) < 0) entries.push({ type: 'window', round: 0, marketClose: 'january' });
  const dates = schedule({ ...view, calendar: entries });
  const calendar = entries.map((entry, i) => ({ entry, date: dates[i] }))
    .sort((a, b) => a.date - b.date).map(row => row.entry);
  if (!validItalianDates({ ...view, calendar })) return false;
  s.italianDates = plan;
  s.calendar = calendar;
  s.windowWeeksLeft = italianMarketRemaining(s, 0);
  s.summerWindow = { season: s.season, matchWeeks: s.windowWeeksLeft };
  return true;
}

export function italianEntryDates(s: Scheduled, cup?: Finalist[], european?: Finalist[]): CalDate[] {
  const domestic = cup?.find(t => t.round === 'F');
  const final = european?.find(t => t.round === 'F');
  // The actual finalists were different. A simulated club reaching both
  // gets the following Wednesday instead of playing on consecutive days.
  const delay = !!domestic && !!final && [domestic.home, domestic.away].some(
    name => name === final.home || name === final.away);
  return schedule(s, delay).map(day => ({ y: Math.floor(day / 10000), m: Math.floor(day / 100) % 100, d: day % 100 }));
}
