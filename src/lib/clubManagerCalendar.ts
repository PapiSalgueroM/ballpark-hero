/**
 * Round 466: the calendar you can click.
 *
 * His words (docs/TWEAKS-2026-08-28.md): "Calendar: click any day and sim to
 * it (keep the four fast forwards), bigger emojis, match days name the
 * opponent, transfer window open and close clearly marked."
 *
 * This module holds the PURE parts of the Club Manager calendar, so the
 * screen stays a function of the save and a harness can measure all of it
 * without a browser:
 *
 *  - the date maths (moved here from CalendarScreen, where Round 158 wrote
 *    it): Gregorian helpers with no Date object, the season kickoff, and the
 *    date of every calendar entry;
 *  - what a day holds: a match with its opponent, venue and competition, the
 *    day a transfer window opens, deadline day, a training day or a rest day;
 *  - where the two windows sit on the grid, derived from the engine's own
 *    rule (a window spans a fixed number of MY match weeks, see
 *    WINDOW_MATCH_WEEKS) and, once a window has run, from the results the
 *    save actually recorded;
 *  - the sim to a day rule, and the one loop that both a tap on a day and
 *    the four fast forwards go through. The loop calls the engine's own
 *    playNextEntry, entry by entry, and never re-implements a week of it.
 *
 * Nothing here mutates a save. Every function takes the state and returns a
 * new one or a plain description.
 */
import { rememberGraduates, exchangeAcademies } from './clubManagerAcademyVisits';
import {
  applyFrenchCalendar, playNextEntry, fixtureFor, entryInvolvesMe, uclNightCompetition, careerLeagueOf, leagueRulesOf, CUP_LABELS, UCL_LABELS,
  cupProgressRank, uclProgressRank, objectiveStatuses, openObjectives, seasonScoreLeaguePoints,
  /* Round 783: the mid season takeover an accepted application walks into. */
  startCareer, settleTransferDeadline, interimManagerName, refreshWorldRoster, worldSeedOf, livingWorldOf, customExitUclField, restoreCustomContracts, carryFoundingAcademy, SAVE_CAPS,
  carryLeagueGoldenBoot, completedChampionsLeagueScorerAward, completedDomesticScorerAward, completedEuropaScorerAward,
  managerJobAvailable, careerHasKLeagueWorld, careerScopedLeagueId, promotionAppointmentHeld, promotionEntryLabel,
  /* Round 1335: the old season rules' switch, read by both handovers. */
  legacySeason,
  /* Round 1502: the watched Champions League across a move, and where its nights sit. */
  lisbonCalendar, lisbonNight, carryWorldUcl, carryWorldComp, worldCompNights, groupHistoryAtMove, restoreGroupHistory,
  /* Round 1510: the domestic super cup across a move. */
  carryOneOffs, oneOffEntryLabel, oneOffPotential, oneOffSliceRow, oneOffNightPlaces,
  /* Round 1597: the free agent list across a move. */
  freeAgencyCarry, restoreRivalInjuries, worldRatingHandover, handOverManagerLoans, restoreLoanHealth, snapshotRatingDeparture, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
} from '@/lib/clubManager';
import type { WorldCompKey } from '@/lib/worldCompetition';
import type { PairLedger } from '@/lib/clubManager';
import { restoreAppointmentSlot } from './clubManagerEnglishSlot';
import { inheritCupRecords } from '@/lib/clubManagerGermanCredits';
import { atAppointment, carryEnglishSeason, carryOpeningSeasons, inheritGermanLeague, finishGermanAppointment } from '@/lib/clubManagerGermanAppointment';
import { readSaleApproach } from '@/lib/clubManagerBuyerFinder';
import { returnAfterJob } from '@/lib/clubManagerReturnToPlay';
import { settleAppearanceFees } from '@/lib/clubManagerAppearanceFees';
import { settleTransferInstalments } from '@/lib/clubManagerTransferInstalments';
import { closePlayingTimeAgreements } from '@/lib/clubManagerPlayingTimeAgreement';
import type { CareerState, CalendarEntry, Competition, FormResult, LeagueRatingChange, MatchWeekReport, PlayerMessage } from '@/lib/clubManager';
import { BOARD_FRESH, LEGACY_BOARD_START, LEGACY_NEW_JOB_BOARD } from '@/lib/clubManagerBoardVerdict';
import { applyNewJobDials } from '@/lib/clubManagerDifficulty';
import { carrySeniorClub } from '@/lib/clubManagerSecondClub';
import type { CmVarAsk } from '@/lib/clubManagerVar';
import { CM_BASE_YEAR, DEFAULT_ERA_ID, eraById, isHistoricEra } from '@/lib/clubManagerEras';
import { closeOnJoiningNow, jobHuntOf, leavingLine } from '@/lib/clubManagerJobHunt';
import { plainCopy, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { premierLeagueKickoff, premierLeagueRoundDates } from '@/lib/premierLeagueCalendar';
export { premierLeagueRoundDates } from '@/lib/premierLeagueCalendar';

/* ================================================================== */
/* Dates                                                              */
/* ================================================================== */

/* Round 946: the pure date helpers (CalDate, dayOfWeek, daysInMonth,
   addDays, dateKey, daysBetween, MONTH_NAMES, shortDate) live in
   src/lib/calDate.ts now, shared with the GM calendar. They are re-exported
   here unchanged, so every import from this module keeps working; the
   fixture scripts/data/calDateFixture946.json, recorded before the move,
   proves the calendar built on them did not move a day. */
import { addDays, dateKey, dayOfWeek, daysBetween, daysInMonth, shortDate } from '@/lib/calDate';
import type { CalDate } from '@/lib/calDate';
import { reconcileLoanPayroll } from '@/lib/clubManagerLoanExtension';
import { evalWorldUcl } from './clubManager';
import { asDay, editionHome, editionKey, editionCalendar } from './clubManagerEditionDates';
import { knockoutDay, laterEvening, italianEntryDates, datedWindows, deadlineIndex, spanishDates, openingDay } from './clubManagerItalianSchedule';
import { cupLegLabel } from '@/lib/clubManagerItalianCup';
import { italianCupDraws, coppaDraws } from '@/lib/soccerCareerCoppaCalendar';
import { nightDateAt, tickingWeeksDone, tickingWeeksIn } from '@/lib/worldNights';
export { addDays, dateKey, dayOfWeek, daysBetween, daysInMonth, MONTH_NAMES, shortDate } from '@/lib/calDate';
export type { CalDate } from '@/lib/calDate';

/** The next Saturday strictly after a date. */
function saturdayAfter(date: CalDate): CalDate {
  const next = addDays(date, 1);
  const dow = dayOfWeek(next.y, next.m, next.d);
  return addDays(next, (6 - dow + 7) % 7);
}

/** The season's opening Saturday: the second Saturday of August, world year. */
export function seasonKickoff(worldYear: number): CalDate {
  const firstDow = dayOfWeek(worldYear, 8, 1);
  const firstSaturday = 1 + ((6 - firstDow + 7) % 7);
  return { y: worldYear, m: 8, d: firstSaturday + 7 };
}

/** The date of a calendar entry: one Saturday per engine week. */
export function dateOfWeek(worldYear: number, weekIdx: number): CalDate {
  return addDays(seasonKickoff(worldYear), weekIdx * 7);
}

/**
 * Round 158, the honest mapping: league rounds and the window take the
 * Saturdays, cup and European entries slot into the midweek, exactly like a
 * real season. Dates stay strictly in entry order.
 *
 * Round 466: the January window lands in January. The engine's window entry
 * sits 47 percent of the way through the league rounds, which the plain
 * Saturday count put on 12 to 25 December for an 18 or 20 club league while
 * every headline and screen calls it the January window. The window now
 * takes the first Saturday of the new year if the count would have put it
 * earlier (a winter break of one to three weeks on the grid, the way the
 * Bundesliga and La Liga really pause), and a league long enough to reach
 * January on its own (the 24 club Championship) is left where it was. The
 * engine's week index is untouched: this is where the week is DRAWN.
 *
 * Round 1021: a season that really started late (see seasonPlanOf) passes
 * its plan, and only then does anything below change; with no plan every
 * date is the one this function always drew.
 */
export function dateOfEntries(worldYear: number, calendar: { type: string }[], plan?: SeasonPlan | null, premierLeague = false): CalDate[] {
  if (premierLeague) return drawPremierEntries(worldYear, calendar);
  if (calendar.some(e => e.type === 'uclNight')) {
    const base = calendar.filter(e => e.type !== 'uclNight');
    const dates = dateOfEntries(worldYear, base, plan);
    let i = 0;
    let last = addDays(dates[0], -7);
    return calendar.map(e => {
      if (e.type !== 'uclNight') last = dates[i++];
      else if (i === dates.length) last = addDays(last, 7);
      else if (base[i].type === 'uclGroup' || base[i].type === 'uclKo') last = addDays(dates[i], -1);
      else last = addDays(dates[i], -3);
      return last;
    });
  }
  if (plan) return lateEntryDates(worldYear, calendar, plan);
  return drawEntries(seasonKickoff(worldYear), worldYear, calendar, NO_MIDWEEK_ROUNDS);
}

const NO_MIDWEEK_ROUNDS: ReadonlySet<number> = new Set();

const PREMIER_EUROPE_MINIMUM_REST = 3;
const isPremierEuropeanNight = (type: string): boolean => type === 'uclNight' || type === 'uel';
const occupiesPremierMatchDay = (type: string): boolean => isPremierEuropeanNight(type)
  || type === 'league' || type === 'cup' || type === 'oneOff' || type === 'promotion';

/** Place other entries inside the room left by the shared league dates. */
function drawPremierEntries(worldYear: number, calendar: { type: string }[]): CalDate[] {
  const roundDates = premierLeagueRoundDates(worldYear);
  const leagueEntries = calendar.flatMap((entry, index) => entry.type === 'league' ? [index] : []);
  let round = 0;
  let previous: CalDate | undefined;
  return calendar.map(({ type }, index) => {
    const nextLeague = roundDates[round];
    if (type === 'league') {
      round += 1;
      previous = nextLeague;
    } else if (!previous) {
      // Leave the three days the opening one-off placer expects before kickoff.
      previous = addDays(nextLeague, -3 - (leagueEntries[round] ?? index) + index + 1);
    } else {
      const dow = dayOfWeek(previous.y, previous.m, previous.d);
      const midweek = ((type === 'uel' ? 4 : 3) - dow + 7) % 7 || 7;
      const preferred = type === 'window' ? 1 : type === 'promotion' ? 7 : midweek;
      const room = leagueEntries[round] === undefined ? preferred : Math.max(1,
        daysBetween(previous, nextLeague) - Math.max(leagueEntries[round] - index, isPremierEuropeanNight(type) ? PREMIER_EUROPE_MINIMUM_REST : 1));
      previous = addDays(previous, Math.min(preferred, room));
    }
    return previous;
  });
}

export interface NightCandidate {
  day: CalDate;
  reason: 'before' | 'after' | 'fixed';
  neighbour: CalDate;
  entry: string;
}

/** Seat each European night after its phase anchor, keeping other played matches and the window in place.
 *  The optional observer sees rejected dates only. Nothing about a draft date belongs in the save. */
export function placePremierEuropeanNights(
  calendar: readonly { type: string }[], anchors: readonly number[], type: 'uclNight' | 'uel',
  redate: (entries: { type: string }[]) => CalDate[],
  rejected?: (night: number, candidate: NightCandidate) => void,
): number[] {
  const entries = calendar.slice();
  const slots: number[] = [];
  let dates = redate(entries);
  let nextSlot = 1;
  for (const anchor of anchors) {
    const anchorIsPlaceholder = calendar[anchor]?.type === 'uclGroup' || calendar[anchor]?.type === 'uclKo';
    let slot = Math.min(entries.length, Math.max(nextSlot, anchor + slots.length + (anchorIsPlaceholder ? 0 : 1)));
    let acceptedDates: CalDate[] | undefined;
    for (; slot < entries.length; slot += 1) {
      const candidate = entries.slice();
      candidate.splice(slot, 0, { type });
      const drawn = redate(candidate);
      const target = drawn[slot];
      let left = slot - 1;
      while (left >= 0 && !occupiesPremierMatchDay(entries[left].type)) left -= 1;
      const right = entries.findIndex((entry, i) => i >= slot && occupiesPremierMatchDay(entry.type));
      if (left >= 0 && daysBetween(drawn[left], target) < PREMIER_EUROPE_MINIMUM_REST) {
        rejected?.(slots.length, { day: target, reason: 'after', neighbour: drawn[left], entry: entries[left].type });
        continue;
      }
      if (right >= 0 && daysBetween(target, drawn[right + 1]) < PREMIER_EUROPE_MINIMUM_REST) {
        rejected?.(slots.length, { day: target, reason: 'before', neighbour: drawn[right + 1], entry: entries[right].type });
        continue;
      }
      const moved = entries.findIndex((entry, i) => (occupiesPremierMatchDay(entry.type) || entry.type === 'window')
        && dateKey(dates[i]) !== dateKey(drawn[i < slot ? i : i + 1]));
      if (moved >= 0) {
        rejected?.(slots.length, { day: target, reason: 'fixed', neighbour: dates[moved], entry: entries[moved].type });
        continue;
      }
      acceptedDates = drawn;
      break;
    }
    entries.splice(slot, 0, { type });
    dates = acceptedDates ?? redate(entries);
    slots.push(slot - slots.length);
    nextSlot = slot + 1;
  }
  return slots;
}

/** The drawing rule above from a given opening Saturday, with the league
 *  rounds named in `midweek` played on the Wednesday after a Saturday. */
function drawEntries(kickoff: CalDate, worldYear: number, calendar: { type: string }[], midweek: ReadonlySet<number>): CalDate[] {
  const out: CalDate[] = [];
  let last = addDays(kickoff, -7);
  const newYear: CalDate = { y: worldYear + 1, m: 1, d: 1 };
  /* Round 1593: the date of the last Europa League night drawn, for a night that follows another at the end. */
  let lastUel: CalDate | null = null;
  for (const [i, entry] of calendar.entries()) {
    if (entry.type === 'uel') {
      /* Round 1593: a Europa League night is a Thursday. After a Saturday it is that week's Thursday; right after a
         midweek (a Champions League week the club does not play) the next day; after another Europa League night
         (the end of a short season) a week on. It never moves `last`, so every entry after it keeps its date. A
         calendar with no 'uel' entry never reaches this branch. */
      const wasSaturday = dayOfWeek(last.y, last.m, last.d) === 6;
      const next = i > 0 && calendar[i - 1].type === 'uel' && lastUel ? addDays(lastUel, 7) : addDays(last, wasSaturday ? 5 : 1);
      out.push(next);
      lastUel = next;
      continue;
    }
    if (entry.type === 'promotion') {
      // These are simulated dates, after every existing league or cup date.
      const previous = out.at(-1) ?? last;
      last = addDays(dateKey(previous) > dateKey(last) ? previous : last, 7);
      out.push(last);
      continue;
    }
    if ((entry.type === 'league' && !midweek.has(i)) || entry.type === 'window') {
      let next = saturdayAfter(last);
      if (entry.type === 'window' && dateKey(next) < dateKey(newYear)) {
        // The first Saturday on or after 1 January.
        next = saturdayAfter(addDays(newYear, -1));
      }
      out.push(next);
      last = next;
    } else {
      // Midweek: the Wednesday after a Saturday, or a week on from another midweek.
      const wasSaturday = dayOfWeek(last.y, last.m, last.d) === 6;
      const next = addDays(last, wasSaturday ? 4 : 7);
      out.push(next);
      last = next;
    }
  }
  return out;
}

/** The real world year a save's current season runs in. */
export function worldYearOf(state: Pick<CareerState, 'startYear' | 'season'>): number {
  return (state.startYear ?? CM_BASE_YEAR) + state.season - 1;
}

/* ---------- Round 1021: the season that started late ---------- */

/**
 * Every season here opens on the second Saturday of August (seasonKickoff).
 * 2020-21 did not: the pandemic pushed the end of 2019-20 into August, so
 * the big five opened between late August and mid September and the summer
 * window stayed open to 5 October. Each of those leagues carries its real
 * opening Saturday and deadline on its rules row (lateStart on the 2020 rows
 * of LEAGUE_RULES in clubManager.ts, with the sources), and a season keeps
 * those dates only in the world year they were played. So only an era2020
 * save's first season moves: its second (2021-22) opened in August as usual,
 * and no other era's league has the field.
 */

/** One save's late season: its league's opening Saturday and the real summer deadline. */
export interface SeasonPlan { kickoff: CalDate; summerClose: CalDate; septemberSupercup?: true; }

/** The plan for the save's current season, or null for a season that opened on time. */
export function seasonPlanOf(state: Pick<CareerState, 'startYear' | 'season' | 'eraId' | 'clubName' | 'customClub' | 'europeanKnockoutRules' | 'historicalGermanSeasons'>): SeasonPlan | null {
  const league = careerLeagueOf(state).id;
  const afterLisbon = state.europeanKnockoutRules === 1 && worldYearOf(state) === 2020 && (state.startYear ?? 2020) < 2020;
  const id = afterLisbon ? league.replace(/(2005|2010|2015)$/, '2020') : league;
  // The Bundesliga and 2. Bundesliga both opened on 18-21 September.
  // Keep the original clock on saves from before the linked competition.
  if (state.historicalGermanSeasons === 1 && worldYearOf(state) === 2020
    && (league === 'bundesliga' + state.startYear || league === 'zweite' + state.startYear)) {
    const plan = leagueRulesOf('bundesliga2020').lateStart;
    if (plan) return { ...plan, septemberSupercup: true };
  }
  const late = leagueRulesOf(id).lateStart;
  if (afterLisbon && late && id === 'ligue12020') {
    // The world advances as a whole. The real opener overlapped the Lisbon final,
    // so use the following Saturday when we have played through 23 August.
    return { kickoff: saturdayAfter({ y: 2020, m: 8, d: 23 }), summerClose: late.summerClose };
  }
  return late && late.kickoff.y === worldYearOf(state) ? { kickoff: late.kickoff, summerClose: late.summerClose } : null;
}

type CalendarCareer = Pick<CareerState, 'italianCupReturns' | 'editionDates' | 'historicalSpanishCalendar' | 'italianDates' | 'historicalItalianCalendar' | 'historicalGermanSeasons' | 'europeanKnockoutRules' | 'startYear' | 'season' | 'eraId' | 'clubName' | 'customClub' | 'premierLeagueRivalAvailability' | 'worldRatingRunIn'>;

export function usesPremierLeagueCalendar(state: CalendarCareer): boolean {
  return state.premierLeagueRivalAvailability === PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1
    && state.eraId === DEFAULT_ERA_ID && !state.customClub && !state.worldRatingRunIn
    && careerLeagueOf(state).id === 'premier';
}

/** Every entry's date for the save's current season, late start included. */
// The two 2019/20 Coppa slots have opposite return dates. Before the draw
// show the first day of each round. All league opponents remain simulated.
// The world competition placer also calls this with candidate night slots.
export function restartDates(
  state: Pick<CareerState, 'calendar' | 'cupBracket' | 'italianCupReturns' | 'europeanKnockoutRules'>,
  entries: readonly { type: string }[], dates: CalDate[],
) {
  if (state.italianCupReturns !== 1 || state.europeanKnockoutRules !== 1 ||
    !state.calendar.some(e => e.type === 'cup' && e.cupRound === 'SF' && e.cupLeg === 2)) return dates;
  const draw = (italianCupDraws[2019] ?? coppaDraws[2019])!;
  const slot = state.cupBracket?.find(t => t.round === 'SF' && t.mine)?.slot;
  const day = (value: string): CalDate => ({ y: 2020, m: Number(value.slice(0, 2)), d: Number(value.slice(2)) });
  const semi = slot === 0 || slot === 1 ? draw.semis[slot] : ['0212', '0612'];
  const restart = { y: 2020, m: 6, d: 20 };
  let league = 0, cup = 0, europe = 0;
  const result: CalDate[] = [];
  for (const [i, entry] of entries.entries()) {
    let date = dates[i];
    if (entry.type === 'cup') {
      cup++;
      if (cup === 3 || cup === 4) date = day(semi[cup - 3]);
      if (cup === 5) date = day(draw.final[0]);
    } else if (entry.type === 'league') {
      league++;
      if (league === 24) date = day('0208');
      if (league === 25) date = day('0222');
      if (league === 26) date = day('0307');
      if (league > 26) date = addDays(restart, Math.ceil((league - 27) * 3.5));
    } else if (league === 38 && entry.type === 'uclKo') {
      date = day(['0812', '0818', '0823'][europe++]);
    } else if (league >= 24 && (entry.type === 'uel' || entry.type === 'uclNight' || entry.type === 'night')) {
      date = addDays(result[i - 1], league === 38 ? 3 : 2);
    }
    result.push(date);
  }
  return result;
}

export function entryDatesOf(state: CalendarCareer & Pick<CareerState, 'calendar' | 'cupBracket' | 'uclBracket' | 'worldComps'>): CalDate[] {
  if (editionHome(state)) return state.calendar.map(e => asDay(editionKey(state, e)));
  if (spanishDates(state)) return italianEntryDates(state);
  if (state.italianDates && state.historicalItalianCalendar) {
    const watched = state.worldComps?.ucl && state.cupBracket?.some(t => t.round === 'F')
      ? evalWorldUcl(state as CareerState)?.ties : undefined;
    return italianEntryDates(state, state.cupBracket, state.uclBracket ?? watched);
  }
  const year = worldYearOf(state);
  const dates = dateOfEntries(year, state.calendar, seasonPlanOf(state), usesPremierLeagueCalendar(state));
  if (year !== 2019 || state.europeanKnockoutRules !== 1) return dates;
  if (state.italianCupReturns && state.calendar.some(e => e.type === 'cup' && e.cupLeg === 2)) {
    return restartDates(state, state.calendar, dates);
  }
  // The calendar has one slot per round. Use the first day of each Lisbon round.
  return dates.map((date, i) => {
    const e = state.calendar[i];
    if (e.type !== 'uclKo' || e.uclLeg !== undefined) return date;
    const d = e.uclRound === 'QF' ? 12 : e.uclRound === 'SF' ? 18 : e.uclRound === 'F' ? 23 : 0;
    return d ? { y: 2020, m: 8, d } : date;
  });
}

// Use the current season’s rulings through the review, even when a long
// playoff calendar extends into July.
export function championshipDay(state: Partial<Pick<CareerState, 'calendar' | 'week' | 'historicalEfl' | 'startYear' | 'season' | 'eflSummer'>>) {
  if (!state.historicalEfl || state.startYear !== 2020
    || (state.season !== 2 && !(state.season && state.season >= 3 && state.eflSummer))
    || !state.calendar?.length || state.week === undefined) return 0;
  const dates = dateOfEntries(2019 + state.season, state.calendar);
  const current = dates[Math.min(state.week, dates.length - 1)];
  return current ? Math.min(dateKey(current), (2020 + state.season) * 10000 + 630) : 0;
}

export interface FixtureAdjustment {
  fixture: CalendarDay;
  first: NightCandidate;
  minimumGap: number;
  reservedFor?: string;
}

/** Replay the actual Premier League placer without its European entries. A provisional
 *  date is only meaningful if the entire replay matches this career's saved slots.
 *  Display only fixtures already visible in the manager's own calendar. */
export function fixtureAdjustments(state: CareerState, days: SeasonDays): FixtureAdjustment[] {
  if (state.calendar.length !== days.entryDates.length) return [];
  if (state.historicalGermanSeasons === 1 && seasonPlanOf(state)?.septemberSupercup) {
    // Confirm the cup and the manager's own group game before explaining
    // the change. An empty European slot is never a personal fixture.
    const cup = state.worldComps?.dsc;
    const row = cup && cup.s === state.season && !cup.skip && cup.row === 'ger-2026' ? oneOffSliceRow(state, cup) : null;
    if (!row?.on || !cup?.clubs?.length) return [];
    const week = state.calendar.findIndex(e => e.type === 'uclGroup' && e.round === 0);
    const date = days.entryDates[week];
    if (!date || daysBetween(row.on, date) !== 7) return [];
    const fixture = days.entryDays.get(dateKey(date));
    if (fixture?.weekIdx !== week || fixture.kind !== 'match' || fixture.competition !== 'uclGroup'
      || fixture.potential || !fixture.opponent) return [];
    const slot = oneOffNightPlaces(state)?.[0];
    const night = slot?.entry ? days.entryDates[slot.at] : slot && nightDateAt(days.entryDates, slot.at);
    if (!night || dateKey(night) !== dateKey(row.on)) return [];
    return [{ fixture, first: { day: row.on, reason: 'fixed', neighbour: night, entry: 'oneOff' }, minimumGap: 0, reservedFor: row.name }];
  }
  if (!usesPremierLeagueCalendar(state)) return [];
  const calendar = state.calendar.filter(e => !isPremierEuropeanNight(e.type));
  if (calendar.length === state.calendar.length || calendar.filter(e => e.type === 'league').length !== 38) return [];
  const comp = state.calendar.some(e => e.type === 'uclNight') ? 'ucl' : 'uel';
  const type = comp === 'ucl' ? 'uclNight' : 'uel';
  const slice = state.worldComps?.[comp];
  if (slice?.me !== state.clubName || slice.s !== state.season || slice.f !== 'l36') return [];
  const places = worldCompNights({ ...state, calendar }, comp);
  if (!places || places.length !== state.calendar.length - calendar.length) return [];
  const rejected = new Map<number, NightCandidate>();
  const slots = placePremierEuropeanNights(calendar, places.map(p => p.at), type,
    entries => dateOfEntries(worldYearOf(state), entries, null, true),
    (n, attempt) => { if (!rejected.has(n)) rejected.set(n, attempt); });
  const adjustments: FixtureAdjustment[] = [];
  for (const [n, slot] of slots.entries()) {
    const week = slot + n;
    const entry = state.calendar[week];
    if (entry?.type !== type || entry.night?.k !== comp || entry.night.n !== n) return [];
    const date = days.entryDates[week];
    const first = rejected.get(n);
    if (!first || !date || dateKey(first.day) >= dateKey(date)) continue;
    const fixture = days.entryDays.get(dateKey(date));
    if (!fixture || fixture.weekIdx !== week || fixture.kind !== 'match' || fixture.potential || !fixture.opponent) continue;
    if (comp === 'ucl' ? fixture.competition !== uclNightCompetition(entry) : fixture.competition !== 'uel') continue;
    adjustments.push({ fixture, first, minimumGap: PREMIER_EUROPE_MINIMUM_REST });
  }
  return adjustments;
}

/**
 * Round 1502: the date of every night of the watched Champions League this
 * season, on the save's own calendar (the game's dates, never the real ones).
 * A night that is a calendar week of its own (a European midweek, an era's
 * knockout leg) takes that week's date; a league phase night that follows a
 * league round is the Wednesday after it (the round's date plus four, the
 * midweek rule above), and one past the last league round goes a week at a
 * time after the last round's Wednesday. Null when the save watches nothing.
 * Round 1509: keyed. The Europa League's nights are the Thursday of the same
 * weeks, so each is the day after the date this rule gives.
 */
export function worldCompNightDates(state: CareerState, comp: WorldCompKey): CalDate[] | null {
  const places = worldCompNights(state, comp);
  if (!places) return null;
  const dates = entryDatesOf(state);
  const league = state.calendar.flatMap((e, i) => (e.type === 'league' ? [dates[i]] : []));
  if (!league.length) return null;
  const thursday = comp === 'uel' ? 1 : 0;
  return places.map(p => {
    /* Round 1593 (the critic's correction 6a): a participant's own Europa League night is an entry already drawn
       on its Thursday, so it is that entry's date, never the day after. */
    if (p.entry && state.calendar[p.at]?.type === 'uel') return dates[p.at];
    if (p.entry) return thursday ? addDays(dates[p.at], thursday) : dates[p.at];
    const last = league.length - 1;
    return p.round <= last ? addDays(league[p.round], 4 + thursday) : addDays(league[last], 4 + thursday + 7 * (p.round - last));
  });
}
export function worldUclNightDates(state: CareerState): CalDate[] | null { return worldCompNightDates(state, 'ucl'); }

/** The opening day of the save's current season. */
export function kickoffOf(state: CalendarCareer): CalDate {
  if (state.editionDates && editionHome(state))
    return asDay(editionCalendar(state.editionDates.year, !!state.historicalSpanishCalendar).fixtures[0].date);
  if (state.italianDates && (state.historicalItalianCalendar || spanishDates(state))) return { y: 2010, m: 8, d: 28 };
  const year = worldYearOf(state);
  return usesPremierLeagueCalendar(state)
    ? premierLeagueKickoff(year)
    : seasonPlanOf(state)?.kickoff ?? seasonKickoff(year);
}

/**
 * A late season's dates. Drawn from the real opening Saturday, the January
 * window entry, which the engine puts after nearly half the league rounds,
 * would land weeks into January. The real leagues got through the autumn by
 * playing league rounds in midweek (football-data.co.uk's files: the big five
 * played 9 to 22 midweek league matches each in December 2020 alone), so the
 * same happens here: as many rounds as the window is late, the last ones
 * before it that qualify, move to the Wednesday between two Saturday rounds,
 * which brings the window back to the first Saturday of January. Each of
 * those rounds sits between two league rounds (or a league round and the
 * window), so it gains exactly one week and never meets a cup or European
 * night. The engine's mix of cup and European nights leaves few rounds that
 * qualify, so the last one before the window lands at the new year (30
 * December, or 6 January where the window is a week late) and the others
 * fall early: rounds 2 and 5 on 16 and 30
 * September for the Premier League and La Liga, 23 September and 7 October
 * for Serie A. That is earlier than the real squeeze, which came mostly in
 * December: in September 2020 football-data.co.uk has 6 such La Liga
 * matches, 4 Ligue 1 and 3 Serie A, and none at all in England or Germany
 * (Round 1021 review, recounted 2026-10-06), so the Premier League's two
 * September Wednesdays here have no real twin. Moving them later would
 * need a round that sits between two league rounds, and the engine's cup
 * and European nights leave none closer to December.
 * Where there are too few such rounds the window stays a week late:
 * Serie A and the Bundesliga, opening on 19 September, have one too few and
 * open January on the 9th (measured in scripts/simClubManagerCalendar.mjs).
 * The number of rounds is untouched; only the day they are drawn on.
 */
function lateEntryDates(worldYear: number, calendar: { type: string }[], plan: SeasonPlan): CalDate[] {
  const plain = drawEntries(plan.kickoff, worldYear, calendar, NO_MIDWEEK_ROUNDS);
  const windowIdx = calendar.findIndex(e => e.type === 'window');
  if (windowIdx < 0) return plain;
  const firstSaturday = saturdayAfter({ y: worldYear, m: 12, d: 31 });
  const late = Math.round(daysBetween(firstSaturday, plain[windowIdx]) / 7);
  if (late <= 0) return plain;
  const isLeague = (i: number) => calendar[i]?.type === 'league';
  const midweek = new Set<number>();
  for (let i = windowIdx - 1; i > 0 && midweek.size < late; i--) {
    // Round two stays on 23 September and round three on Saturday 26.
    // Moving round three to Wednesday would fill the Supercup slot again.
    if (plan.septemberSupercup && i === 2) continue;
    const between = isLeague(i - 1) && (isLeague(i + 1) || i + 1 === windowIdx);
    if (isLeague(i) && between && !midweek.has(i + 1)) midweek.add(i);
  }
  return drawEntries(plan.kickoff, worldYear, calendar, midweek);
}

/* ================================================================== */
/* Windows                                                            */
/* ================================================================== */

/**
 * How many of MY match weeks each window spans, mirroring the two literals
 * the engine writes into the save: startCareer and startNextSeason open the
 * summer with windowWeeksLeft 4, and playNextEntry opens January with 3.
 * The window shuts at the end of the last of those matches (playMyMatch
 * counts one down per match and closes the market at zero), so deadline
 * day on the grid is that match day. scripts/simClubManagerCalendar.mjs
 * reads a fresh save and a save at the window entry to hold these two
 * numbers to the engine's own.
 */
export const WINDOW_MATCH_WEEKS = { summer: 4, january: 3 } as const;

export function januaryMatchWeeks(state: CareerState): number {
  if (datedWindows(state)) {
    const start = state.calendar.findIndex(e => e.type === 'window' && !e.marketClose);
    const close = deadlineIndex(state, 'january');
    return start >= 0 ? state.calendar.slice(start + 1, close + 1).filter(e => !e.coppaDate).length : 0;
  }
  const limit = state.januaryWindow;
  return limit?.season === state.season && Number.isInteger(limit.matchWeeks)
    && limit.matchWeeks >= 0 && limit.matchWeeks < WINDOW_MATCH_WEEKS.january
    ? limit.matchWeeks : WINDOW_MATCH_WEEKS.january;
}

// A cup exit, bye or European night can give the hiring club fewer domestic
// matches at the same point in the year. Never refund the manager those weeks.
// Keep the shorter span for the calendar after the deadline and for later moves.
export function carryJanuaryDeadline(from: CareerState, to: CareerState) {
  // A dated calendar already replayed the destination up to the appointment.
  // Counting the former club's match weeks would move its fixed deadline.
  if (datedWindows(to)) return;
  const opening = from.calendar.findIndex(e => e.type === 'window' && !e.marketClose);
  const left = from.transferWindow === 'january' ? (from.windowWeeksLeft ?? 1)
    : opening >= 0 && from.week > opening ? 0 : januaryMatchWeeks(from);
  const next = to.calendar.findIndex(e => e.type === 'window' && !e.marketClose);
  if (next < 0 || !Number.isInteger(left) || left < 0 || left >= WINDOW_MATCH_WEEKS.january) return;
  const live = to.transferWindow === 'january';
  if (!live && to.week > next) return;
  const remaining = live ? (to.windowWeeksLeft ?? 1) : januaryMatchWeeks(to);
  if (remaining <= left) return;
  to.januaryWindow = { season: to.season, matchWeeks: januaryMatchWeeks(to) - remaining + left };
  if (!live) return;
  to.windowWeeksLeft = left;
  if (!left) settleTransferDeadline(to);
}

/**
 * Round 1021: a late season's summer window (see seasonPlanOf) is not four
 * matches long. It stays open to the real deadline, so on day one it spans
 * every match of mine drawn on or before that day: five to seven on a
 * September start, nine on Ligue 1's August one (Lille, measured). startCareer writes
 * this into windowWeeksLeft and keeps it on the save for the grid; null for
 * a season that opened on time, which keeps the engine's own four.
 */
export function lateSummerWindowWeeks(state: CareerState): number | null {
  const plan = seasonPlanOf(state);
  if (!plan) return null;
  const dates = entryDatesOf(state);
  const close = dateKey(plan.summerClose);
  return Math.max(1, myMatchWeeks(state).filter(w => dateKey(dates[w]) <= close).length);
}

/** How many of my matches this season's summer window spans. */
export function summerWindowWeeksOf(state: Pick<CareerState, 'season' | 'summerWindow'>): number {
  return state.summerWindow?.season === state.season ? state.summerWindow.matchWeeks : WINDOW_MATCH_WEEKS.summer;
}

export type WindowKind = 'summer' | 'january';

export interface WindowSpan {
  kind: WindowKind;
  /** Calendar index the window opens on: 0 for summer, the window entry for January. */
  openWeek: number;
  /** Calendar index of deadline day (my last match of the window), null when the season cannot reach it. */
  deadlineWeek: number | null;
  /** Whether the save is inside this window right now. */
  live: boolean;
}

/**
 * Match weeks that advance the transfer window, or all confirmed fixtures
 * when counting the match number a player sees on the calendar.
 */
export function myMatchWeeks(state: CareerState, includeNights = false, through = state.calendar.length - 1): number[] {
  const weeks = new Set<number>();
  for (const r of state.resultLog ?? []) {
    if (r.week >= state.week || r.week > through) continue;
    // A modern Champions League night logs the same competition as a legacy midweek round.
    const night = state.calendar[r.week]?.night || r.competition === 'oneOff' || r.competition === 'uel';
    if (includeNights || !night) weeks.add(r.week);
  }
  for (let w = state.week; w < state.calendar.length && w <= through; w++) {
    const entry = state.calendar[w];
    if (entry.type === 'window' || (!includeNights && entry.night)) continue;
    if (fixtureFor(state, entry)) weeks.add(w);
  }
  return [...weeks].sort((a, b) => a - b);
}

/** The n-th of my match weeks at or after `from`, or null. */
function nthMatchWeekFrom(matchWeeks: number[], from: number, n: number): number | null {
  const ahead = matchWeeks.filter(w => w >= from);
  return ahead.length >= n ? ahead[n - 1] : null;
}

/**
 * Where the two windows sit this season. A live window is read off the
 * save itself (windowWeeksLeft says how many of my matches remain, the
 * last of them is deadline day); a window that has run or is still ahead
 * is placed by the same rule on the match weeks the save knows about.
 */
export function windowSpans(state: CareerState): WindowSpan[] {
  if (datedWindows(state)) {
    return (['summer', 'january'] as const).map(kind => ({
      kind, live: state.transferWindow === kind,
      openWeek: kind === 'summer' ? 0 : state.calendar.findIndex(e => e.type === 'window' && !e.marketClose),
      deadlineWeek: deadlineIndex(state, kind),
    }));
  }
  const matchWeeks = myMatchWeeks(state);
  const windowEntry = state.calendar.findIndex(e => e.type === 'window');
  const spans: WindowSpan[] = [];
  const liveKind = state.transferWindow;
  const liveLeft = state.windowWeeksLeft ?? 0;

  const summerDeadline = liveKind === 'summer'
    ? nthMatchWeekFrom(matchWeeks, state.week, Math.max(1, liveLeft))
    : nthMatchWeekFrom(matchWeeks, 0, summerWindowWeeksOf(state));
  spans.push({ kind: 'summer', openWeek: 0, deadlineWeek: summerDeadline, live: liveKind === 'summer' });

  if (windowEntry >= 0 && januaryMatchWeeks(state) > 0) {
    const januaryDeadline = liveKind === 'january'
      ? nthMatchWeekFrom(matchWeeks, state.week, Math.max(1, liveLeft))
      : nthMatchWeekFrom(matchWeeks, windowEntry + 1, januaryMatchWeeks(state));
    spans.push({ kind: 'january', openWeek: windowEntry, deadlineWeek: januaryDeadline, live: liveKind === 'january' });
  }
  return spans;
}

/** 1st, 2nd, 3rd, 4th, 11th, 22nd. */
function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

/**
 * The calendar strip's line for a day inside an open window: deadline day,
 * and which confirmed match of mine that is. Extra competition nights
 * count towards the match number shown to the player.
 */
export function windowOpenLine(state: CareerState, span: WindowSpan, entryDates: CalDate[]): string {
  const name = span.kind === 'summer' ? 'summer' : 'January';
  const deadline = span.deadlineWeek;
  if (deadline === null) return `The ${name} window is open.`;
  if (datedWindows(state)) return `The ${name} window closes on ${shortDate(entryDates[deadline])}. You can still make deals that day.`;
  const from = span.kind === 'summer' ? 0 : span.openWeek + 1;
  const n = myMatchWeeks(state, true, deadline).filter(w => w >= from).length;
  return `The ${name} window is open. Deadline day is ${shortDate(entryDates[deadline])}, your ${ordinal(n)} match ${span.kind === 'january' ? 'after it opens' : 'of the season'}.`;
}

/* ================================================================== */
/* What a day holds                                                   */
/* ================================================================== */

export type DayKind = 'match' | 'window' | 'training' | 'rest' | 'cupResults';

export interface CalendarDay {
  date: CalDate;
  key: number;
  /** Calendar entry index for a match or window day, null for the days between. */
  weekIdx: number | null;
  kind: DayKind;
  /** Other cup ties. Only passed dates may include a score. */
  cupGames?: string[];
  competition?: Competition;
  /** "Premier League · Round 3", straight from the engine. */
  compLabel?: string;
  /** The opponent's name; null when the draw has not been made yet. */
  opponent?: string | null;
  home?: boolean | null;
  /** A cup or European round ahead that my club reaches only by winning the
   *  one before: drawn faded, "if you get there", never counted as a match
   *  a sim to that day will play. */
  potential?: boolean;
  /** Once played. */
  res?: FormResult;
  score?: string;
  ratingChanges?: LeagueRatingChange[];
  /** The window that opens on this day. */
  windowOpens?: WindowKind;
  /** The window this day is deadline day for. */
  deadline?: WindowKind;
  /** A window is open on this day (open day and deadline day included). */
  windowOpen: boolean;
  isToday: boolean;
  past: boolean;
}

export interface SeasonDays {
  worldYear: number;
  entryDates: CalDate[];
  /** The calendar's idea of today: the date of the next entry that is mine
   *  (a match or the window), skipping a midweek the world plays without
   *  me, so the outline sits on the next thing that happens to my club. */
  today: CalDate;
  seasonStart: CalDate;
  seasonEnd: CalDate;
  windows: WindowSpan[];
  /** Every match and window day, keyed by dateKey. */
  entryDays: Map<number, CalendarDay>;
}

/** The emoji a day kind wears on the grid. Bigger on screen than Round 158's. */
export function dayEmoji(day: CalendarDay): string {
  if (day.kind === 'cupResults') return '🏅';
  if (day.kind === 'window') return day.deadline ? '🔒' : '\u{1F513}';
  if (day.kind === 'match') {
    if (day.competition === 'cup') return '\u{1F3C5}';
    if (day.competition === 'uclGroup' || day.competition === 'uclKo') return '⭐';
    /* Round 1510: a super cup night. */
    if (day.competition === 'oneOff') return '🛡️';
    /* Round 1593: a Europa League night. */
    if (day.competition === 'uel') return '🟠';
    if (day.competition === 'promotion') return '🏆';
    return '⚽';
  }
  return '';
}

/**
 * A two or three letter tag for a club name, for the grid cell where the
 * full name cannot fit: one word takes its first three letters, two words
 * take the first letter of the first and two of the last (Manchester
 * United MUN, Manchester City MCI, Real Madrid RMA), three or more take
 * their initials (West Ham United WHU, Paris Saint-Germain PSG). Club
 * suffixes like FC and AFC are dropped first. The full name is one tap
 * away on the day strip and in the month list.
 */
export function clubTag(name: string): string {
  const words = name
    .replace(/^\d+\.?\s+/, '')
    .split(/[\s-]+/)
    .filter(w => w && !/^(fc|afc|cf|sc|ac|sv|ssc|us|as|rc|rcd|cd|ud|bk|if|fk|sk|club)$/i.test(w));
  const up = (s: string): string => s.toUpperCase();
  if (words.length === 0) return up(name.slice(0, 3));
  if (words.length === 1) return up(words[0].slice(0, 3));
  if (words.length === 2) return up(words[0][0] + words[1].slice(0, 2));
  return up(words.slice(0, 3).map(w => w[0]).join(''));
}

const ROUND_RANK: Record<'R16' | 'QF' | 'SF' | 'F', number> = { R16: 0, QF: 1, SF: 2, F: 3 };

/**
 * A knockout round ahead of the one my club is in, while it is still in the
 * competition: the engine does not count it as mine until the round before
 * is won (entryInvolvesMe), and the grid draws it as a maybe rather than
 * either inventing a fixture or leaving a blank where a final might be.
 */
export function potentialEntry(state: CareerState, entry: CalendarEntry): boolean {
  /* Round 1510: a four club super cup's final while my semi final is to come. */
  if (entry.type === 'oneOff') return oneOffPotential(state, entry);
  if (entry.type === 'cup' && entry.cupRound) {
    const cur = state.cupRound;
    return cur !== 'out' && cur !== 'won' && ROUND_RANK[entry.cupRound] > ROUND_RANK[cur];
  }
  if (entry.type === 'uclKo' && entry.uclRound) {
    if (!state.uclGroup) return false;
    const cur = state.uclKoRound;
    if (cur === 'out' || cur === 'won') return false;
    // Still in the groups: every knockout round is ahead.
    if (cur === null) return true;
    return ROUND_RANK[entry.uclRound] > ROUND_RANK[cur];
  }
  return false;
}

/** The competition label for an entry that involves me but has no fixture yet (a cup or European draw to come). */
function pendingLabel(state: CareerState, entry: CalendarEntry): string {
  /* Round 1510: a super cup night names its cup. */
  if (entry.type === 'oneOff') return oneOffEntryLabel(state, entry) ?? 'Super cup';
  /* Round 1593: a Europa League night whose match is not known yet. */
  if (entry.type === 'uclNight') return 'Champions League';
  if (entry.type === 'uel') return 'Europa League';
  if (entry.type === 'promotion') return promotionEntryLabel(state, entry.round);
  const league = careerLeagueOf(state);
  if (entry.type === 'cup' && entry.cupRound) return `${league.cupName} · ${CUP_LABELS[entry.cupRound]}${cupLegLabel(entry.cupLeg)}`;
  if (entry.type === 'uclKo' && entry.uclRound) return `Champions League · ${UCL_LABELS[entry.uclRound]}`;
  if (entry.type === 'uclGroup') return `Champions League · Group MD${entry.round + 1}`;
  return `${league.name} · Round ${entry.round + 1}`;
}

/**
 * Every match and window day of the season, resolved against the save:
 * played matches carry their result straight from the result log, matches
 * ahead carry the opponent the engine will actually put out (or "draw to
 * come" when the cup or Europe has not drawn yet), and an entry my club is
 * out of (a cup round after elimination, Europe when not in it) is not a
 * match day at all.
 */
export function seasonDays(state: CareerState): SeasonDays {
  const worldYear = worldYearOf(state);
  const entryDates = entryDatesOf(state);
  const seasonStart = kickoffOf(state);
  const seasonEnd = entryDates[entryDates.length - 1] ?? seasonStart;
  let todayIdx = Math.min(state.week, state.calendar.length - 1);
  for (let w = state.week; w < state.calendar.length; w++) {
    const entry = state.calendar[w];
    if (openingDay(state, entry) || (entry.type === 'window' ? januaryMatchWeeks(state) > 0 : fixtureFor(state, entry))) { todayIdx = w; break; }
  }
  const today = entryDates[todayIdx] ?? seasonStart;
  const todayKey = dateKey(today);
  const windows = windowSpans(state);
  const played = new Map((state.resultLog ?? []).map(result => [result.week, result]));
  const stamp = state.leagueRatingResults;
  const leagueRatings = stamp?.season === state.season && stamp.club === state.clubName ? stamp.results : undefined;

  const openDays = new Map<number, WindowKind>();
  const deadlineDays = new Map<number, WindowKind>();
  const openRanges: { from: number; to: number }[] = [];
  for (const w of windows) {
    const open = w.kind === 'summer' ? seasonStart : entryDates[w.openWeek];
    if (w.kind === 'january') openDays.set(dateKey(open), 'january');
    const close = w.deadlineWeek !== null ? entryDates[w.deadlineWeek] : null;
    if (close) deadlineDays.set(dateKey(close), w.kind);
    openRanges.push({ from: dateKey(open), to: close ? dateKey(close) : dateKey(open) });
  }
  const inWindow = (key: number): boolean => openRanges.some(r => key >= r.from && key <= r.to);

  const entryDays = new Map<number, CalendarDay>();
  state.calendar.forEach((entry, w) => {
    const date = entryDates[w];
    const key = dateKey(date);
    const isToday = key === todayKey;
    const past = w < state.week;
    if (entry.type === 'window') {
      if (!januaryMatchWeeks(state)) return;
      entryDays.set(key, { date, key, weekIdx: w, kind: 'window',
        ...(entry.marketClose ? { deadline: entry.marketClose } : { windowOpens: 'january' as const }),
        windowOpen: true, isToday, past });
      return;
    }
    const evening = openingDay(state, entry);
    if (evening && entry.type === 'cup') {
      const later = laterEvening(evening);
      const stage = later?.round ?? 'R16';
      const eliminated = state.cupRound === 'out' && !state.cupBracket?.some(t => t.mine && t.round === stage);
      if (entry.coppaDate || eliminated || (stage === 'R16' && !state.cupBracket?.some(t => t.mine && t.round === stage))) {
        const label = later ? CUP_LABELS[stage] + cupLegLabel(later.leg) : 'Last 16';
        entryDays.set(key, { date, key, weekIdx: w, kind: 'cupResults', compLabel: 'Coppa Italia · ' + label,
          windowOpen: inWindow(key), isToday, past });
        return;
      }
    }
    const competition = entry.type === 'uclNight' ? uclNightCompetition(entry) : entry.type;
    const saved = played.get(w);
    const review = past && entry.type === 'league' ? leagueRatings?.[entry.round] : undefined;
    const fixture = review && !saved ? fixtureFor(state, entry) : null;
    const confirmed = review?.week === w && review.competition === 'league'
      && typeof review.opp === 'string' && typeof review.comp === 'string' && typeof review.score === 'string' && /^\d+-\d+$/.test(review.score)
      && (review.res === 'W' || review.res === 'D' || review.res === 'L')
      && (review.home === null || typeof review.home === 'boolean')
      && Array.isArray(review.ratingChanges) && review.ratingChanges.every(move => move && typeof move.id === 'string' && typeof move.name === 'string'
        && Number.isInteger(move.before) && move.before >= 1 && move.before <= 99
        && Number.isInteger(move.after) && move.after >= 1 && move.after <= 99 && move.before !== move.after
        && (move.onLoan === undefined || move.onLoan === true))
      && (saved ? saved.opp === review.opp && saved.home === review.home && saved.score === review.score && saved.res === review.res
        : fixture?.opponent === review.opp && fixture.home === review.home);
    const p = saved ?? (confirmed ? review : undefined);
    if (p) {
      entryDays.set(key, {
        date, key, weekIdx: w, kind: 'match',
        competition: p.competition ?? competition,
        compLabel: p.comp, opponent: p.opp, home: p.home, res: p.res, score: p.score,
        ...(confirmed ? { ratingChanges: review.ratingChanges } : {}),
        deadline: deadlineDays.get(key), windowOpen: inWindow(key), isToday, past,
      });
      return;
    }
    if (past) return;
    if (!entryInvolvesMe(state, entry)) {
      if (!potentialEntry(state, entry)) return;
      entryDays.set(key, {
        date, key, weekIdx: w, kind: 'match', potential: true,
        competition, compLabel: pendingLabel(state, entry), opponent: null, home: null,
        deadline: deadlineDays.get(key), windowOpen: inWindow(key), isToday, past,
      });
      return;
    }
    const fx = fixtureFor(state, entry);
    entryDays.set(key, {
      date, key, weekIdx: w, kind: 'match',
      competition,
      compLabel: fx ? fx.compLabel : pendingLabel(state, entry),
      opponent: fx ? fx.opponent : null,
      home: fx ? fx.home : null,
      deadline: deadlineDays.get(key), windowOpen: inWindow(key), isToday, past,
    });
  });
  if (state.italianDates?.split && state.historicalItalianCalendar) {
    for (const day of entryDays.values()) {
      if (day.weekIdx === null) continue;
      const evening = openingDay(state, state.calendar[day.weekIdx]);
      if (!evening) continue;
      const later = laterEvening(evening);
      const leg = later?.leg;
      const others = state.cupBracket?.filter(t => t.round === (later?.round ?? 'R16')
        && !t.mine && knockoutDay(t.round, t.slot, leg) === evening);
      if (others?.length) day.cupGames = others.map(t => {
        // Leg scores are stored in the order of the first leg's hosts.
        const back = leg === 2;
        const [home, away] = back ? [t.away, t.home] : [t.home, t.away];
        const score = leg === 1 ? t.leg1 : back ? t.leg2 : t;
        if (!day.past || !score || score.homeGoals == null) return home + ' vs ' + away;
        const result = home + ' ' + (back ? score.awayGoals : score.homeGoals) + '-'
          + (back ? score.homeGoals : score.awayGoals) + ' ' + away;
        if (leg === 1) return result;
        if (back) {
          const how = t.pens ? ' on penalties' : t.byAwayGoals ? ' on away goals' : t.aet ? ' after extra time' : '';
          return result + ' · ' + t.awayGoals + '-' + t.homeGoals + ' on aggregate · ' + t.winner + ' through' + how;
        }
        return result + (t.pens ? ' · ' + t.winner + ' won on penalties' : t.aet ? ' · After extra time' : '');
      });
    }
  }
  // A deadline day is always drawn, even when the day's match has been
  // dropped from the map (a cup exit after the count was made), so the
  // window's close never vanishes from the grid.
  for (const [key, kind] of deadlineDays) {
    const day = entryDays.get(key);
    if (day) day.deadline = kind;
  }
  return { worldYear, entryDates, today, seasonStart, seasonEnd, windows, entryDays };
}

/** Training days per policy, as day-of-week numbers (1 Mon .. 5 Fri). */
export const TRAIN_DAYS: Record<'light' | 'normal' | 'double', number[]> = {
  light: [2, 4],
  normal: [1, 3, 4],
  double: [1, 2, 3, 4, 5],
};

/**
 * One month of the grid: leading blanks for the weekday the month starts
 * on, then every day, each one a match, a window day, a training day or a
 * rest day. Seven columns, at most six rows.
 */
export function monthGrid(days: SeasonDays, y: number, m: number, intensity: 'light' | 'normal' | 'double'): (CalendarDay | null)[] {
  const cells: (CalendarDay | null)[] = [];
  const lead = dayOfWeek(y, m, 1);
  for (let i = 0; i < lead; i++) cells.push(null);
  const todayKey = dateKey(days.today);
  const startKey = dateKey(days.seasonStart);
  const endKey = dateKey(days.seasonEnd);
  const openRanges = days.windows.map(w => {
    const open = w.kind === 'summer' ? days.seasonStart : days.entryDates[w.openWeek];
    const close = w.deadlineWeek !== null ? days.entryDates[w.deadlineWeek] : open;
    return { from: dateKey(open), to: dateKey(close) };
  });
  for (let d = 1; d <= daysInMonth(y, m); d++) {
    const date = { y, m, d };
    const key = dateKey(date);
    const entry = days.entryDays.get(key);
    if (entry) { cells.push(entry); continue; }
    const dow = dayOfWeek(y, m, d);
    const inSeason = key >= startKey && key <= endKey;
    cells.push({
      date, key, weekIdx: null,
      kind: inSeason && TRAIN_DAYS[intensity].includes(dow) ? 'training' : 'rest',
      windowOpen: openRanges.some(r => key >= r.from && key <= r.to),
      isToday: key === todayKey,
      past: key < todayKey,
    });
  }
  return cells;
}

/* ================================================================== */
/* Sim to a day                                                       */
/* ================================================================== */

/**
 * The calendar index the save sits on after simming to `date`: one past the
 * last entry dated on or before it. Null when the day is not ahead of the
 * save (a past day, or a day before the next entry, where there is nothing
 * to play). A tap on a match day plays that match; a tap on a quiet day
 * plays everything up to it and stops.
 */
export function targetWeekForDate(entryDates: CalDate[], week: number, date: CalDate): number | null {
  const k = dateKey(date);
  let target = 0;
  for (let i = 0; i < entryDates.length; i++) {
    if (dateKey(entryDates[i]) <= k) target = i + 1;
  }
  return target > week ? target : null;
}

export type SimHalt = 'window' | 'seasonOver' | 'sacked' | 'approach' | 'sale-reply' | 'position-state-invalid' | 'ucl-registration-cover' | null;

export interface SimRun {
  state: CareerState;
  /** The last match played in the run, so a fast forward has a payoff. */
  lastReport: MatchWeekReport | null;
  /** Why the run stopped short of the target, or null when it got there. */
  halt: SimHalt;
}

/**
 * The one loop. Plays the engine forward, one entry at a time through its
 * own playNextEntry, until the save's week reaches `targetWeek`, stopping
 * early for the things that need the manager: a transfer window opening,
 * the end of the season, the sack, or a club's approach landing (an offer
 * that quietly expires if it sits unanswered for five weeks). Every match in
 * the run is played in one shot from the current XI, as the fast forwards
 * always were, and since Round 1072 the quick sim coach makes the changes. A tap on a day and every fast forward button go through
 * here, so the two can never drift.
 */
export function simToWeek(career: CareerState, targetWeek: number, opts?: { varReviews?: CmVarAsk; previousResults?: PairLedger[string] }): SimRun {
  let state = career;
  let lastReport: MatchWeekReport | null = null;
  const target = Math.min(targetWeek, career.calendar.length);
  while (state.week < target) {
    // A long sim stops on deadline day. Advancing again closes the window.
    if (state.week > career.week && state.transferWindow && datedWindows(state) && state.week === deadlineIndex(state, state.transferWindow)) {
      return { state, lastReport, halt: 'window' };
    }
    const suitorBefore = state.approach?.club ?? null;
    const awaitingBuyer = readSaleApproach(state)?.result === 'pending';
    const res = playNextEntry(state, { skipHalftime: true, untilWeek: target, previousResults: opts?.previousResults, ...(opts?.varReviews ? { varReviews: opts.varReviews } : {}) });
    if (res.blocked === 'position-state-invalid' || res.blocked === 'ucl-registration-cover') return { state: res.state, lastReport, halt: res.blocked };
    state = res.state;
    if (res.kind === 'window') return { state, lastReport, halt: 'window' };
    if (res.kind === 'seasonOver') return { state, lastReport, halt: 'seasonOver' };
    if (res.kind === 'match' && res.report) lastReport = res.report;
    if (state.sacked) return { state, lastReport, halt: 'sacked' };
    if (state.approach && state.approach.club !== suitorBefore) return { state, lastReport, halt: 'approach' };
    // Stop once on a requested response, while there's time to act on it.
    // An ordinary weekly offer or a previously read reply never stops a run.
    const reply = awaitingBuyer && readSaleApproach(state);
    if (reply && reply.result !== 'pending' && reply.result !== 'cancelled') return { state, lastReport, halt: 'sale-reply' };
    if (res.kind === 'reached') break;
  }
  return { state, lastReport, halt: null };
}

/** A tap on a day: the date rule, then the loop. Null when the day has nothing to sim. */
export function simToDate(career: CareerState, date: CalDate): SimRun | null {
  const entryDates = entryDatesOf(career);
  const target = targetWeekForDate(entryDates, career.week, date);
  return target === null ? null : simToWeek(career, target);
}

/**
 * The index just past the n-th thing ahead that involves me (a match or the
 * window), for the older "n games" fast forward. The season's end when
 * fewer than n remain.
 */
export function weekAfterMatches(state: CareerState, n: number): number {
  let seen = 0;
  for (let w = state.week; w < state.calendar.length; w++) {
    const entry = state.calendar[w];
    if (entry.type === 'window' ? januaryMatchWeeks(state) > 0 : fixtureFor(state, entry)) {
      seen += 1;
      if (seen >= n) return w + 1;
    }
  }
  return state.calendar.length;
}

export interface FastForward {
  /** The day the button is a tap on. */
  date: CalDate;
  /** The week that tap sims to, by the same rule a tap uses. */
  week: number;
}

export interface FastForwards {
  nextMatch: FastForward | null;
  aboutAMonth: FastForward | null;
  toWindow: FastForward | null;
  restOfSeason: FastForward | null;
}

/**
 * The four fast forwards, each one expressed as a tap on a day so that the
 * button and the tap are the same thing: the next match day (or the window
 * entry when that comes first), the day four weeks from today, the day the
 * January window opens, and the last day of the season. Every target comes
 * from targetWeekForDate on that day; nothing here counts entries itself.
 */
export function fastForwardTargets(state: CareerState, days: SeasonDays): FastForwards {
  const { entryDates, today, seasonEnd } = days;
  const at = (date: CalDate): FastForward | null => {
    const week = targetWeekForDate(entryDates, state.week, date);
    return week === null ? null : { date, week };
  };
  let nextMatch: FastForward | null = null;
  for (let w = state.week; w < state.calendar.length; w++) {
    const entry = state.calendar[w];
    if (entry.type === 'window' ? januaryMatchWeeks(state) > 0 : fixtureFor(state, entry)) { nextMatch = at(entryDates[w]); break; }
  }
  const monthOn = addDays(today, 28);
  const aboutAMonth = at(dateKey(monthOn) > dateKey(seasonEnd) ? seasonEnd : monthOn);
  const windowIdx = state.calendar.findIndex((e, i) => i >= state.week && e.type === 'window' && !e.marketClose);
  const toWindow = windowIdx >= 0 && januaryMatchWeeks(state) > 0 ? at(entryDates[windowIdx]) : null;
  const restOfSeason = at(seasonEnd);
  return { nextMatch, aboutAMonth, toWindow, restOfSeason };
}

/**
 * Real Premier League window dates for the seasons the five eras start in,
 * two sources each, checked 2026-09-05. The grid never shows these: it
 * shows the engine's own deadline days (WINDOW_MATCH_WEEKS above). They
 * exist so scripts/simClubManagerCalendar.mjs can measure how far the
 * engine's derived days sit from the real ones and hold that gap.
 *
 *  2026-27: summer closed 23:00 BST Tuesday 1 September 2026 (premierleague.com,
 *           "Summer 2026 Transfer Deadline Day: Everything you need to know";
 *           Sky Sports, "Summer transfer window 2026 dates"); January opens
 *           Friday 1 January 2027 and closes 23:00 Monday 1 February 2027
 *           (Sports Mole, "When is the January 2027 transfer window?"; Sky
 *           Sports, same article as above).
 *  2015-16: summer closed 18:00 BST Tuesday 1 September 2015 (Wikipedia, List
 *           of English football transfers summer 2015; Bleacher Report,
 *           "Summer Transfer Window 2015: Full List of Deals Struck on
 *           Deadline Day"); January ran 1 January to Monday 1 February 2016
 *           (Wikipedia, winter 2015-16 list; Sports Illustrated, 1 February
 *           2016, "Imbula to Stoke headlines transfer deadline day").
 *  2010-11: summer closed 18:00 BST Tuesday 31 August 2010 (Wikipedia, summer
 *           2010 list; FourFourTwo, Van der Vaart's deadline day move, two
 *           hours before the window closed on 31 August 2010); January ran
 *           1 January to 23:00 Monday 31 January 2011 (Wikipedia, winter
 *           2010-11 list; Al Jazeera, 1 February 2011, "Torres and Carroll
 *           smash records", the record broken twice on the Monday).
 *  2005-06: summer closed Wednesday 31 August 2005 (Wikipedia, summer 2005
 *           list, whose final entries are Owen to Newcastle and Jenas to
 *           Tottenham on 31 August 2005; Sports Mole and soccermag date the
 *           Owen deal to 30 and 31 August 2005 as the window shut); January
 *           ran 1 January 2006 to 00:00 UTC on 1 February 2006 (Wikipedia,
 *           summer 2005 list's note on the re-opening; Bleacher Report, the
 *           January window's history, England's window 1 to 31 January).
 *  2020-21 (Round 1021, read 2026-10-05): summer closed 23:00 BST Monday 5
 *           October 2020 in England (premierleague.com news 1725887; BBC
 *           Sport 53417773; Sky Sports 11927589, cited at the 2020 rules
 *           rows; the other four leagues' same day is THIN, see there).
 *           January closed 23:00 GMT Monday 1 February 2021: THIN, one
 *           publisher, BBC Sport's deadline day reports 55897363 and
 *           55894098, both published 1 February 2021. (Round 1021 review,
 *           2026-10-06: Maxifoot's winter 2020-21 English table, first cited
 *           here as a second source, dates its deadline deals, Minamino,
 *           Willock and Maitland-Niles, 2 February, so it does not confirm
 *           the day and is not counted.) The OPENING day of that January
 *           window is not sourced at all: nothing read for this round dates
 *           it, so the row uses 1 January, the day every other row opens on,
 *           as a measuring point only. The fence it feeds is ten days wide,
 *           so a day either way cannot change a verdict, and the January
 *           window's own day is pinned by section 6 of the harness anyway.
 */
export const REAL_WINDOWS: Record<string, { summerClose: CalDate; januaryOpen: CalDate; januaryClose: CalDate }> = {
  now: { summerClose: { y: 2026, m: 9, d: 1 }, januaryOpen: { y: 2027, m: 1, d: 1 }, januaryClose: { y: 2027, m: 2, d: 1 } },
  era2015: { summerClose: { y: 2015, m: 9, d: 1 }, januaryOpen: { y: 2016, m: 1, d: 1 }, januaryClose: { y: 2016, m: 2, d: 1 } },
  era2010: { summerClose: { y: 2010, m: 8, d: 31 }, januaryOpen: { y: 2011, m: 1, d: 1 }, januaryClose: { y: 2011, m: 1, d: 31 } },
  era2005: { summerClose: { y: 2005, m: 8, d: 31 }, januaryOpen: { y: 2006, m: 1, d: 1 }, januaryClose: { y: 2006, m: 1, d: 31 } },
  era2020: { summerClose: { y: 2020, m: 10, d: 5 }, januaryOpen: { y: 2021, m: 1, d: 1 }, januaryClose: { y: 2021, m: 2, d: 1 } },
};

/* ---------- Round 549: taking a club over mid season ---------- */

/**
 * A player asked for this on 2026-09-11: "add live start points to manager
 * career: take over a club mid season for example leicester in 15/16 midway
 * thru".
 *
 * WHAT IT IS AND WHAT IT IS HONESTLY NOT. The season is played forward before
 * you get the keys, by the engine, through the real match engine rather than a
 * lighter model, so the table, the form, the injuries, the fitness, the money,
 * the cup run and the European campaign are all genuine consequences of
 * matches that were actually played. What it is NOT is history. Club Manager's
 * fixture list is a per save shuffle over a synthetic calendar, so the real
 * 2015-16 run of results cannot be reproduced here and this does not pretend
 * to: a simulated Leicester will usually be mid table, and the copy says the
 * run-in was simulated rather than implying you are looking at the real one.
 * Inventing the real table instead would be typing history the repo cannot
 * two-source verify, which is the thing the data rules exist to stop.
 *
 * THE RUN-IN IS THE PREVIOUS MANAGER'S, NOT YOURS. That framing is what the
 * player asked for ("take over"), and it settles every awkward question on its
 * own: the results are the club's, the league position is what you inherit,
 * and none of it is charged to your record. So the handover clears the things
 * that belong to whoever had the job before you, listed one by one below,
 * rather than handing you a career that has already been half lived.
 */
export const MIDSEASON_ENTRY = {
  autumn: { fraction: 0.28, label: 'Autumn', blurb: 'A few months in. Enough table to read, most of the season still to play.' },
  newYear: { fraction: 0.5, label: 'New year', blurb: 'Halfway, with the January window about to open.' },
  runIn: { fraction: 0.72, label: 'The run-in', blurb: 'The last stretch, with the table nearly settled and everything to hold on to.' },
} as const;

export type MidSeasonEntry = keyof typeof MIDSEASON_ENTRY;

/**
 * Play `career` forward under the previous manager and hand it over.
 *
 * Every halt simToWeek can return is somebody else's problem during the run-in:
 * a transfer window is business the old manager did, an approach from another
 * club was made to him, and a sacking is precisely why the job is open. So the
 * loop rides through all of them and the handover tidies up after. The guard
 * and the no-progress break are there because a loop that calls a simulator
 * until a number goes up is exactly the shape that hangs a page.
 */
export function startMidSeason(career: CareerState, entry: MidSeasonEntry): CareerState {
  const total = career.calendar.length;
  if (!total) return career;
  /* Never the very end: a takeover with nothing left to play is not a game. */
  const target = Math.max(1, Math.min(total - 3, Math.round(total * MIDSEASON_ENTRY[entry].fraction)));
  const s = inheritedRunIn(career, target);
  /* The handover. Everything cleared here belonged to the manager before you. */
  return {
    ...s,
    sacked: false,
    approach: null,
    pendingMove: null,
    wilderness: null,
    /* A new appointment gets a fresh mandate, not the opinion the board had
       formed of somebody else. Slightly warm, because they just hired you. */
    boardConfidence: legacySeason(career) ? LEGACY_NEW_JOB_BOARD : BOARD_FRESH,
    /* Your record starts now. The club's season is inherited; the manager's is
       not, so the progression is the day one one rather than a run of matches
       you did not pick a team for. */
    manager: career.manager,
    managerXp: career.managerXp,
    /* The inbox is the old manager's post. */
    inbox: career.inbox,
    decisions: undefined,
    /* Round 978: and so was the assistant's note on the last international
       break, so the break and any rest stay behind with it. */
    ...(s.intl ? { intl: { season: s.season, fired: [...s.intl.fired] } } : {}),
    midSeasonStart: entry,
    uclScorers: undefined,
    domesticCupScorers: undefined,
    leagueCoachBook: undefined,
    /* Round 1335: the card without what the last manager had already failed. */
    boardObjectives: legacySeason(career) ? s.boardObjectives : openObjectives(s),
    /* Round 633: what he had already banked, frozen here so the season score
       can subtract it. It is stamped rather than estimated later because an
       estimate computed from the player's own running totals rises as he
       LOSES, which pays a manager for defeats. These five numbers are read
       from the state he is handing over and never move again.
       Every call below is inside this function, never at module scope, so the
       clubManager cycle this file already lives with stays evaluation safe. */
    handover: handoverFrom(s),
  };
}

/**
 * The run-in under the previous manager, to `target`. Shared by the Round 549
 * takeover above and the Round 783 one below, so the two cannot drift apart.
 */
function playRunIn(career: CareerState, target: number, previousResults?: PairLedger[string]): CareerState {
  /* Round 965: the weeks before the handover are the previous manager's, so
     they run without ours: no background point working the gate or the
     academy, no homeland in the market. Both callers put our manager and his
     own XP block back at the handover. */
  /* Round 1335: and the run-in is the previous manager's season, so his board opens where every board did
     before the round (LEGACY_BOARD_START, 60), not at the new appointment's BOARD_FRESH: the number keeps
     every inherited season (its sackings, its press questions, its draws) what it was, and the handover
     below gives the new man his own opening. scripts/simCmBoardVerdict.mjs section takeover holds it. */
  let s: CareerState = career.manager
    ? { ...career, manager: undefined, managerXp: undefined, boardConfidence: LEGACY_BOARD_START }
    : { ...career, boardConfidence: LEGACY_BOARD_START };
  let guard = 0;
  while (s.week < target && guard < 400) {
    guard += 1;
    const before = s.week;
    const run = simToWeek(s, target, { previousResults });
    s = run.state;
    if (run.halt === 'seasonOver') break;
    if (s.week <= before) break;   /* no progress: stop rather than spin */
  }
  return s;
}

function inheritedRunIn(career: CareerState, target: number, previous?: CareerState, previousResults?: PairLedger[string]): CareerState {
  if (career.worldRatingSeason !== career.season || !career.inSeasonRatings) return playRunIn(career, target, previousResults);
  const played = playRunIn({ ...career, worldRatingRunIn: true }, target, previousResults);
  delete played.worldRatingRunIn;
  return worldRatingHandover(played, previous);
}

/* Round 1344 review (both reviews' second major; the other lane's PR295 found it too): what a seeded career carries
   across a mid season job move so a man another club bought this season is still not for sale after it (the brief's
   decision 3). The gone names alone hid him from buildMarket, but the screen lists him at his buyer and every door
   reads this season's deal line to that club (joinedHisClubThisSeason), and that line lived only in the departed
   career's log, so the doors opened. Carried: the departed career's gone names of this season's deals between two
   other clubs and those deal lines, first, then the run in's own lines (a seeded run in already plays this season's
   number: startCareer takes it from the departed career). The log keeps its cap. scripts/simCmWorldMoves.mjs
   section 3 holds it (control nocarry). */
function seededJoinCarry(career: CareerState, s: CareerState, moved: ReadonlySet<string>): Pick<CareerState, 'goneNames' | 'transferLog'> {
  const gone = career.goneNames.filter(name => moved.has(name));
  const carried = new Set(gone);
  const lines = (career.transferLog ?? []).filter(t => t.season === career.season && !t.loan && carried.has(t.name)
    && t.from !== career.clubName && t.to !== career.clubName);
  const goneNames = [...new Set([...s.goneNames, ...gone])];
  if (s.marketFit === true) return { goneNames, transferLog: s.transferLog };

  // Older careers rebuild this log on a job change. Retain purchases made
  // at the previous job while that club still holds the registration. Never
  // displace a carried AI deal or a move from the new manager's run-in.
  const space = SAVE_CAPS.transferLog - lines.length - (s.transferLog?.length ?? 0);
  if (space > 0) {
    const former = new Set(worldRosterView(s)?.records.filter(r =>
      r.status === 'owned' && r.owner === career.clubName && r.player.wage !== undefined).map(r => r.player.name));
    const purchases = (career.transferLog ?? []).filter(t => t.season === career.season && !t.loan
      && t.from !== t.to && t.to === career.clubName && former.has(t.name));
    lines.push(...purchases.slice(-space));
  }
  return {
    goneNames,
    transferLog: [...lines, ...(s.transferLog ?? [])].slice(-SAVE_CAPS.transferLog),
  };
}

/* ---------- Round 783: walking into the job you applied for, today ---------- */

/**
 * The club that said yes to your application, joined now. This is the Round
 * 549 takeover run from inside a career rather than from the picker: the new
 * club's season is opened in THIS save's world (same world year, same
 * pyramid, this season's European field, see SeasonWorld) and played forward
 * under the manager before you to the same point of the season you are
 * leaving, then everything that is yours as a manager is carried across and
 * everything that was the old club's stays behind.
 *
 * In linked historical leagues and the opening La Liga archive the new club inherits
 * the saved table, fixture order and cup. A conflicting record prevents
 * immediate acceptance. Other worlds still simulate the season to date
 * under the previous manager, as described on the Manager panel.
 *
 * Yours and carried: the season number and world year, the career record and
 * the clubs managed, the trophies and the history, the created manager, the
 * XP, the national team job, the start options, the head to head, the
 * retired list, the save's league memberships, the free agent list and the
 * men you released (Round 1597). The club's and left behind:
 * the squad, the money, the facilities, the staff, the books, the sponsor,
 * the academy, the promises, the created club itself. Null when nothing is
 * waiting on you or the club is not in this world.
 */
export function joinClubNow(career: CareerState): CareerState | null {
  // A mid-season appointment replays earlier fixtures. Keep the sealed promotion field until summer.
  if (promotionAppointmentHeld(career)) return null;
  const hunt = jobHuntOf(career);
  const open = hunt.open;
  if (!open || open.status !== 'accepted' || career.sacked) return null;
  const club = open.club;
  if (!managerJobAvailable(career, club)) return null;
  const from = career.clubName;
  const unreviewedLeagueGoldenBoot = carryLeagueGoldenBoot(career);
  const uclWinners = completedChampionsLeagueScorerAward(career);
  const pendingUclScorerAward = career.pendingUclScorerAward ?? (uclWinners?.length ? { club: from, winners: uclWinners } : undefined);
  const award = completedDomesticScorerAward(career);
  const pendingDomesticScorerAward = career.pendingDomesticScorerAward ?? (award ? { club: from, award } : undefined);
  const snapshot = refreshWorldRoster(rememberGraduates(snapshotRatingDeparture(career)));
  const restored = restoreAppointmentSlot(restoreCustomContracts(snapshot, career));
  const departed = carryFoundingAcademy(handOverManagerLoans(restored), career);
  const playing = atAppointment(career.customClub && (career.customClub.foundingEnglishLeague || career.customClub.foundingItalianLeague
    || career.historicalSpanishCalendar === 1 || career.historicalSpanishWorld === 1
    || career.historicalItalianCalendar === 1 || career.historicalItalianWorld === 1)
    ? departed : career, club);
  const eraId = career.eraId ?? DEFAULT_ERA_ID;
  const historic = isHistoricEra(eraId);
  const eraBase = historic ? eraById(eraId).startYear : CM_BASE_YEAR;
  const yearsOn = Math.max(0, (career.startYear ?? CM_BASE_YEAR) + career.season - 1 - eraBase);
  let fresh: CareerState;
  try {
    fresh = startCareer(club, eraId, undefined, career.manager, {
      yearsOn,
      kLeagueActive: careerHasKLeagueWorld(career),
      scopedLeagueId: careerScopedLeagueId(career),
      uclField: career.uclField ? customExitUclField(career, career.uclField) : null,
      championshipPlayoffRules: career.championshipPlayoffRules,
      bundesligaPlayoffRules: career.bundesligaPlayoffRules,
      frenchPlayoffRules: career.frenchPlayoffRules,
      spanishPlayoffRules: career.spanishPlayoffRules,
      keepLeagueOverrides: true,
      ...(worldRosterView(departed) || worldSeedOf(departed) !== undefined
        ? { rosterCareer: departed, worldSeed: worldSeedOf(departed) } : {}),
    });
  } catch {
    return null;
  }
  if (fresh.clubName !== club) return null;
  if (career.historicalFrenchCalendar === 1 && worldYearOf(career) === 2019) {
    fresh.season = career.season;
    fresh.historicalFrenchCalendar = 1;
    applyFrenchCalendar(fresh);
  }
  const groups = groupHistoryAtMove(career, club);
  if (career.europeanSeasonRules) {
    fresh.europeanSeasonRules = true;
    if (career.europeanVisitorScorers === 1) fresh.europeanVisitorScorers = 1;
    if (career.europeanKnockoutRules === 1) {
      fresh.europeanKnockoutRules = 1;
      if (lisbonNight(career, 'QF')) fresh.calendar = lisbonCalendar(fresh.calendar);
    }
    if (career.europeanAccess === 1 || career.europeanAccess === 2) {
      fresh.europeanAccess = career.europeanAccess;
      if (career.europeanPlayoff) fresh.europeanPlayoff = career.europeanPlayoff;
    }
    const draw = career.worldComps?.ucl;
    if (groups || (draw?.s === career.season && draw.f === 'l36')) {
      // The interim manager cannot play a second group stage over the existing draw.
      fresh.uclGroup = null;
      delete fresh.uclWorld;
    }
  }
  if (career.inSeasonRatings) fresh.inSeasonRatings = true;
  if (career.playerDestinations === 1) fresh.playerDestinations = 1;
  if (career.academyNameRules === 1) fresh.academyNameRules = 1;
  if (career.marketFitNext === career.season + 1) fresh.marketFitNext = career.marketFitNext;
  if (career.worldRatingSeason === career.season) fresh.worldRatingSeason = fresh.season;
  /* Round 1021 review: fresh is a season one save, so in the 2020-21 era it
     is dealt that season's late summer window whatever year the career is
     in. Every later season opened in August with the usual four matches,
     so a join in one of those gets four, the same as everywhere else. */
  if (fresh.summerWindow && worldYearOf(fresh) !== worldYearOf(career)) {
    fresh.windowWeeksLeft = WINDOW_MATCH_WEEKS.summer;
    delete fresh.summerWindow;
  }
  if (career.europeanKnockoutRules === 1 && worldYearOf(career) === 2020) {
    const weeks = lateSummerWindowWeeks({ ...fresh, startYear: career.startYear, season: career.season });
    if (weeks !== null) {
      fresh.windowWeeksLeft = weeks;
      fresh.summerWindow = { season: career.season, matchWeeks: weeks };
    }
  }
  /* The same point of the season, by share of the calendar: the two leagues
     need not be the same length. Never the very end, the Round 549 rule. */
  const total = fresh.calendar.length;
  /* Round 1593: the share of the weeks the old season has charged (a night is never one); fresh is a season one
     save, whose calendar holds no night (a super cup's first season is a stub, and so is the Europa League's). */
  const ticks = tickingWeeksIn(career.calendar);
  const frac = ticks ? tickingWeeksDone(career.calendar, career.week) / ticks : 0;
  let target = Math.max(1, Math.min(total - 3, Math.round(total * frac)));
  if (groups) {
    // A shorter league can put the same fraction of domestic games on the wrong side of a European night.
    const slots = fresh.calendar.flatMap((e, i) => e.type === 'uclGroup' || e.type === 'uclKo' ? [i] : []);
    const last = slots[groups.nights - 1] ?? -1, next = slots[groups.nights];
    if (next > last) target = Math.min(next, Math.max(last + 1, target));
  }
  const history = inheritGermanLeague(playing, fresh, target);
  if (history === null) return null;
  const s = reconcileLoanPayroll(inheritedRunIn(fresh, history?.target ?? target, career, history?.scores));
  if (history && !finishGermanAppointment(history, playing, s)) return null;
  if (career.historicalEnglishPyramid && !carryEnglishSeason(playing, s)) return null;
  if (!carryOpeningSeasons(playing, s)) return null;
  if (groups) restoreGroupHistory(s, groups);
  const interim = interimManagerName(from, career.season, career.week);
  const reaction: PlayerMessage = {
    id: `msg-${career.season}-${s.week}-join783`,
    playerName: `The ${from} board`,
    from: `The ${from} board`,
    playerId: '',
    kind: 'jobApplication',
    text: leavingLine(from, club, 'now', interim),
    options: [],
    week: s.week,
    resolved: 'The door shut behind you.',
  };
  const managers = { ...(s.managers ?? {}) };
  delete managers[club];
  /* Your old club is in your new league: its dugout is the interim's now.
     Anywhere else it has left the record, which only ever describes the
     league you are in (Round 310). */
  if (s.leagueClubs.includes(from)) managers[from] = { name: interim, since: career.season };
  const managed = new Set(career.careerStats.clubsManaged ?? [from]);
  managed.add(club);
  /* Round 1344: this season's deals between two other clubs in the departed career (the gone names below). */
  const movedElsewhere = new Set((career.transferLog ?? []).filter(t => t.season === career.season && !t.loan
    && t.from !== from && t.to !== from).map(t => t.name));
  const joined: CareerState = {
    ...s,
    sacked: false,
    approach: null,
    pendingMove: null,
    wilderness: null,
    live: undefined,
    teamTalk: null,
    pendingSummary: null,
    promisedStarts: [],
    /* A new appointment's mandate, the same opening the rollover gives a move. */
    boardConfidence: legacySeason(career) ? LEGACY_NEW_JOB_BOARD : BOARD_FRESH,
    season: career.season,
    ...(career.rivalAvailability ? { rivalAvailability: plainCopy(career.rivalAvailability) } : {}),
    /* Round 978: the new club's international block, played through the
       run-in in the fresh save's season one, carried onto this season's
       number so the breaks still to come are not lost with the move. The
       last break and any rest stay behind: their note was in the inbox
       this replaces, so nothing may ask a question nobody can answer. */
    ...(s.intl ? { intl: { season: career.season, fired: [...s.intl.fired] } } : {}),
    startYear: career.startYear,
    eraId: career.eraId,
    trophies: career.trophies,
    history: career.history,
    ...(unreviewedLeagueGoldenBoot ? { unreviewedLeagueGoldenBoot } : {}),
    uclScorers: s.uclGroup && groups ? s.uclScorers : undefined,
    pendingUclScorerAward,
    pendingUelScorerAward: completedEuropaScorerAward(career),
    ...(career.unreviewedUclScorerAwards ? { unreviewedUclScorerAwards: career.unreviewedUclScorerAwards } : {}),
    ...(career.unreviewedUelScorerAwards ? { unreviewedUelScorerAwards: career.unreviewedUelScorerAwards } : {}),
    domesticCupScorers: history ? s.domesticCupScorers : undefined,
    pendingDomesticScorerAward,
    ...(career.unreviewedDomesticScorerAwards ? { unreviewedDomesticScorerAwards: career.unreviewedDomesticScorerAwards } : {}),
    leagueCoachBook: undefined,
    careerStats: { ...career.careerStats, clubsManaged: [...managed] },
    ...(career.analystNotebook !== undefined ? {analystNotebook:plainCopy(career.analystNotebook)} : {}),
    ...(career.returnToPlay !== undefined ? {returnToPlay:returnAfterJob(career)} : {}),
    ...(career.appearanceFees !== undefined ? { appearanceFees:plainCopy(career.appearanceFees) } : {}),
    ...(career.transferInstalments !== undefined ? { transferInstalments:plainCopy(career.transferInstalments) } : {}),
    ...(career.sellBacks !== undefined ? {sellBacks: plainCopy(career.sellBacks)} : {}),
    ...(career.buybackOptions !== undefined ? { buybackOptions: plainCopy(career.buybackOptions) } : {}),
    ...(career.sellOnReceipts !== undefined ? { sellOnReceipts: plainCopy(career.sellOnReceipts) } : {}),
    ...(career.playingTimeAgreements !== undefined ? { playingTimeAgreements: closePlayingTimeAgreements(career, 'club-changed') } : {}),
    manager: career.manager,
    managerXp: career.managerXp,
    nationJob: career.nationJob,
    ...(career.nationApplication ? { nationApplication: career.nationApplication } : {}),
    ...(career.nationCampaign ? { nationCampaign: career.nationCampaign } : {}),
    ...(career.nationalCommitments ? { nationalCommitments: plainCopy(career.nationalCommitments) } : {}),
    ...(career.cupSeries ? { cupSeries: { ...plainCopy(career.cupSeries), plan: 'off' as const } } : {}),
    ...(career.clubWorldCup2025 ? { clubWorldCup2025: career.clubWorldCup2025 } : {}),
    ...(career.intercontinentalCup2025 ? { intercontinentalCup2025: career.intercontinentalCup2025 } : {}),
    // These exclusions belong to the save, even when a new club supplies the season state.
    ...(career.sandbox === true ? { sandbox: true } : {}),
    ...(career.importedFromFile === true ? { importedFromFile: true } : {}),
    ...(career.restoredFromCheckpoint === true ? { restoredFromCheckpoint: true } : {}),
    startOptions: career.startOptions,
    h2h: career.h2h,
    retiredNames: career.retiredNames,
    /* Round 1344, the lead's ruling (brief decision 3): the run in started from the departed career's ledger and
       wrote every deal it played (the new club's opening window and any January between other clubs, a sale through
       a release clause), so the joined career takes the run in's ledger whole. A career with no seed writes none,
       and keeps the departed one exactly as before. scripts/simCmWorldMoves.mjs section 3 holds it. */
    ...(s.worldRoster !== undefined ? { worldRoster: plainCopy(s.worldRoster) }
      : departed.worldRoster === undefined ? {} : { worldRoster: plainCopy(departed.worldRoster) }),
    ...(departed.worldSeed === undefined ? {} : { worldSeed: departed.worldSeed }),
    /* And in a seeded career a man another club bought earlier this season is not for sale after the move: the
       run in's gone names plus the departed career's names of this season's deals between two other clubs (the men
       I bought, sold or let go keep today's rule after a move), with the deal lines the refusal reads. Round 1508:
       and in a career with no seed adopted at an earlier summer (adoptLivingWorld), which plays the same world. */
    ...(!livingWorldOf(departed) ? {} : seededJoinCarry(career, s, movedElsewhere)),
    retiredLastSummer: career.retiredLastSummer,
    /* Round 1597 closing check: the free agent list (but the new club's own journeymen), the men I released and the
       once only list pass come along, as a summer move keeps them. */
    ...freeAgencyCarry(career, s),
    leagueOverrides: playing.leagueOverrides,
    managers,
    inbox: [reaction],
    decisions: undefined,
    aiHeadlines: [
      `🧳 You have left ${from} for ${club} with the season still running. ${interim} takes charge at ${from} until the summer.`,
      ...s.aiHeadlines,
    ].slice(0, 8),
    jobHunt: closeOnJoiningNow(hunt, from, interim, career.season, s.week),
    /* Round 1335: the card without what the last manager had already failed. */
    boardObjectives: legacySeason(career) ? s.boardObjectives : openObjectives(s),
    /* Round 633's rule: what the manager before you had banked, frozen here
       so the season score reads only the games you pick a team for. */
    handover: handoverFrom(s),
  };
  /* The created club lived exactly as long as you managed it (Round 154). */
  delete joined.customClub;
  delete joined.customValues;
  delete joined.founderWageRoom;
  /* Round 1502: the watched Champions League, decided on the joined season and year (carried with the nights
     already shown, opened where its field is fixed data, or taken off). */
  carryWorldUcl(career, joined, groups);
  if (history) inheritCupRecords(joined, !!groups);
  /* Round 1509: and the Europa League, by the same rule, its own nights shown kept (seen). */
  carryWorldComp(career, joined, 'uel');
  /* Round 1510: and the super cup, its nights shown and my own results kept; a 'joined' stub when my new club is an
     entrant of a night still ahead (the critic's corrections 6 to 8). */
  carryOneOffs(career, joined);
  /* Round 1501: the level's cheque and wage room on the new job (the identity on Normal). */
  carrySeniorClub(career, joined);
  restoreLoanHealth(joined, departed);
  restoreRivalInjuries(joined);
  const appointed = applyNewJobDials(joined);
  carryJanuaryDeadline(career, appointed);
  exchangeAcademies(career, appointed);
  // New appointments settle existing obligations of the hiring club in
  // the same order as summer and matchday receipts. Never charge the club left behind.
  if (appointed.exactTransferCosts === 1 && appointed.appearanceFees) {
    settleAppearanceFees(appointed, { season: appointed.season, week: appointed.week });
  }
  if (appointed.transferInstalments) settleTransferInstalments(appointed, {season:appointed.season, week:appointed.week});
  return appointed;
}

/**
 * Round 633: the previous manager's season, as the score reads it.
 * `objectiveStatuses` grades against the board's targets, so an objective he
 * had already banked does not pay you a second time. The ticks are stamped
 * by ID rather than counted: a tick can come back off later (the youth
 * objective is recomputed from the current squad, and four of the five board
 * asks read the squad the same way), and the score subtracts only the stamped
 * ticks still on the card at the whistle, so a tick you inherited and then
 * lost is neither paid to you nor docked from you.
 */
function handoverFrom(s: CareerState) {
  const row = s.table.find(r => r.club === s.clubName);
  return {
    pts: seasonScoreLeaguePoints(s, row),
    played: row ? row.w + row.d + row.l : 0,
    cupRank: cupProgressRank(s).rank,
    euroRank: uclProgressRank(s).rank,
    objectivesDone: objectiveStatuses(s).filter(o => o.status === 'done').map(o => o.objective.id),
    wonLeague: s.trophies.some(t => t.season === s.season && t.name === 'League Title'),
  };
}
