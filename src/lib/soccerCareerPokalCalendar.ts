import { groupPlanLabels } from './soccerCareerGroupPlan';
import { planForLeg } from './soccerCareerTiePlan';
import nextPhase from '../data/germanDraw2025.json';
import phaseArchive from '../data/germanDraw2024.json';
import finalGroups from '../data/germanCalendars2022.json';
import laterWindows from '../data/germanCupWindows2018.json';
import { bundesligaCalendar, europeanConflict, germanGroupDrawYear, germanMatchWindows, germanPhaseDraws, groupWindowText, laterPokalConflict, type GermanWindow } from './soccerBundesligaCalendar';
import { germanGroupBoard, liveGermanGroups } from './soccerCareerGermanGroups';
import { europeanDraw, type EuropeanRound, type Tie } from './soccerCareerGermanKnockout';
import type { PlayedLeague } from './soccerCareerPlayedLeague';
import type { GroupSnapshot } from './soccerCareerContinental';
import { GERMAN_CUP_OPENERS } from '../data/soccerGermanCup';

export interface PokalOpening {
  opponent: string;
  date: string;
  afterLeague: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  movedForQualifying?: true;
  movedForGroups?: true;
  cupWindows?: 1;
  /** Original league slot for team-specific postponements. */
  windowClub?: string;
  /** Requires both the new European calendar and a confirmed group place. */
  directGroups?: 1;
  /** The postponed Frankfurt v Karlsruhe game can leave one fewer matchday. */
  secondRoundAfter?: 4;
  /** Only the original pairing uses the postponed date. */
  delayedOpponent?: string;
  movedForSupercup?: true;
  /** New 36-team seasons keep the schedule with the saved draw. */
  leaguePhase?: 1;
}

// Local MM-DD dates, grouped by last pair number (one-based, inclusive).
// The two midweek ties come last. Verify every pair against the DFB lists.
interface OpeningWeek {
  days: readonly [number, string][];
  lateAfter: 1 | 4 | 5;
}
const weeks: Readonly<Record<number, OpeningWeek>> = {
  2022: { days: [[4, '07-29'], [15, '07-30'], [26, '07-31'], [30, '08-01'], [31, '08-30'], [32, '08-31']], lateAfter: 4 },
  2023: { days: [[4, '08-11'], [15, '08-12'], [26, '08-13'], [30, '08-14'], [31, '09-26'], [32, '09-27']], lateAfter: 5 },
  2024: { days: [[4, '08-16'], [15, '08-17'], [26, '08-18'], [30, '08-19'], [31, '08-27'], [32, '08-28']], lateAfter: 1 },
  2025: { days: [[4, '08-15'], [15, '08-16'], [26, '08-17'], [30, '08-18'], [31, '08-26'], [32, '08-27']], lateAfter: 1 },
};

export function pokalOpening(year: number, club: string, supercup: boolean, from: 2022 | 2024 = 2024, leaguePhase?: 1): PokalOpening | undefined {
  const week = weeks[year];
  if (!week || !Number.isInteger(year) || (year < 2024 && from !== 2022)) return;
  const pairs = GERMAN_CUP_OPENERS[year];
  const index = pairs.findIndex(pair => pair.includes(club));
  if (index < 0) return;
  const [home, away] = pairs[index];
  // A simulated double or cup winner can put a different side in the
  // Supercup. Reserve its weekend and use the Wednesday of the late ties.
  const move = supercup && index < 30;
  const day = week.days.find(([last]) => last > (move ? 31 : index))?.[1];
  if (!day) return;
  return {
    opponent: club === home ? away : home, date: year + '-' + day,
    afterLeague: move || index >= 30 ? week.lateAfter : 0,
    ...(move && { movedForSupercup: true as const }),
    ...(year >= 2024 && leaguePhase === 1 && { leaguePhase: 1 as const }),
  };
}

// A transferred player can have a different spelling of the same club.
// Substitute that exact saved name at its original slot, including when
// the bracket is packed back into 64 club indexes.
export function seasonPokalField(league: Pick<PlayedLeague, 'league' | 'year' | 'club' | 'members' | 'germanCalendar'>) {
  const field = GERMAN_CUP_OPENERS[league.year];
  const name = bundesligaCalendar(league)?.archivedClub;
  if (!name || name === league.club) return field;
  return field.map(([home, away]) => [
    home === name ? league.club : home, away === name ? league.club : away,
  ] as const);
}

export function playedPokalOpening(league: PlayedLeague, supercup: boolean, from?: 2022, leaguePhase?: 1): PokalOpening | undefined {
  const calendar = bundesligaCalendar(league);
  if (!calendar) return pokalOpening(league.year, league.club, supercup, from, leaguePhase);
  const pair = seasonPokalField(league).find(row => row.includes(league.club));
  if (!pair) return;
  if (league.year === 2022 || league.year === 2023 || germanPhaseDraws[league.year]) {
    const club = calendar.archivedClub;
    const draw = pokalOpening(league.year, club, supercup, from, leaguePhase);
    // A different Supercup winner gets the later Wednesday. Count this
    // club's fixtures, including any postponements, before the new date.
    if (!draw || (!draw.movedForSupercup && draw.date !== calendar.cup)
      || draw.afterLeague !== calendar.dates.filter(day => day < draw.date).length) return;
    return { ...draw, cupWindows: 1, windowClub: club,
      ...(league.germanGroupStatus === 'groups' && { directGroups: 1 }) };
  }
  const afterLeague = calendar.dates.filter(day => day < calendar.cup).length;
  // Schalke played six league games before the postponed 2020 opener.
  if (afterLeague !== 0 && afterLeague !== 2 && afterLeague !== 3
    && !(afterLeague === 6 && league.year === 2020 && calendar.archivedClub === 'Schalke 04')) return;
  const club = calendar.archivedClub;
  const early = league.year === 2008 && league.germanGroupStatus === 'out'
    && (club === 'Frankfurt' || club === 'Karlsruhe');
  const delayedOpponent = league.germanGroupStatus && (league.year === 2016 && club === 'Dortmund' ? 'Sportfreunde Lotte'
    : league.year === 2010 && club === 'Nurnberg' ? 'Kickers Offenbach'
    : league.year === 2010 && club === 'Kaiserslautern' ? 'TuS Koblenz' : undefined);
  return { opponent: pair[0] === league.club ? pair[1] : pair[0], date: calendar.cup, afterLeague,
    ...(early && { secondRoundAfter: 4 as const }),
    ...(delayedOpponent && { delayedOpponent }),
    ...(league.germanGroupStatus && { cupWindows: 1 }),
    ...(league.germanCalendar === 'bundesliga-pokal-v1' && { cupWindows: 1, windowClub: club }),
    ...(league.germanCalendar === 'bundesliga-pokal-v1' && league.germanGroupStatus === 'groups' && { directGroups: 1 }),
    ...(calendar.cup !== calendar.originalCup && (league.germanGroupStatus === 'groups' && league.year === 2020
      ? { movedForGroups: true as const } : { movedForQualifying: true as const })) };
}

// Undated saves retain the original order. For rounds spread over more than
// one week, use the first scheduled window for the simulated draw.
export const POKAL_AFTER_ROUNDS = [0, 9, 14, 21, 29, 34] as const;
const seasons: Readonly<Record<string, { cup: readonly number[]; europe: readonly number[] }>> = {
  '2022': { cup: [10, 18, 26, 30, 34], europe: [5, 6, 8, 9, 11, 12, 20, 23, 27, 28, 31, 32, 34] },
  '2023': { cup: [9, 13, 19, 27, 34], europe: [4, 6, 8, 10, 12, 14, 21, 24, 28, 29, 31, 32, 34] },
  '2024': { cup: [8, 12, 20, 27, 34], europe: [3, 5, 7, 9, 11, 13, 18, 19, 21, 22, 24, 25, 28, 29, 31, 32, 34] },
  '2025': { cup: [8, 12, 20, 30, 34], europe: [3, 5, 7, 9, 11, 13, 18, 19, 22, 23, 25, 26, 28, 29, 31, 32, 34] },
};

function schedule(opening: PokalOpening) {
  const year = opening.date.slice(0, 4);
  // A 2024 or 2025 date alone only opted the old save into opening day.
  if (year >= '2024' && opening.leaguePhase !== 1) return;
  return seasons[year];
}

// Only the first draw comes from history. Later ties use the window
// of the real round, even when no league game fell between cup ties.
const pokal2005 = [
  { after: 10, label: '25-26 Oct 2005' }, { after: 17, label: '20-21 Dec 2005' },
  { after: 17, label: '24-25 Jan 2006' }, { after: 29, label: '11-12 Apr 2006' },
  { after: 31, label: '29 Apr 2006' },
] as const;

const pokal2006 = [
  { after: 8, label: '24-25 Oct 2006' }, { after: 17, label: '19-20 Dec 2006' },
  { after: 23, label: '27-28 Feb 2007' }, { after: 29, label: '17-18 Apr 2007' },
  { after: 34, label: '26 May 2007' },
] as const;

const pokal2007 = [
  { after: 11, label: '30-31 Oct 2007' }, { after: 17, label: '29-30 Jan 2008' },
  { after: 21, label: '26-27 Feb 2008' }, { after: 24, label: '18-19 Mar 2008' },
  { after: 29, label: '19 Apr 2008' },
] as const;

type CupWindow = { after: number; label: string; day?: string };

function datedWindow(window: GermanWindow): CupWindow {
  const [year, month, day] = window.day.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const end = new Date(Date.UTC(year, month - 1, day + window.days - 1));
  const start = day + (end.getUTCMonth() === month - 1 ? '' : ' ' + months[month - 1]);
  const range = window.days === 1 ? start : start + '-' + end.getUTCDate();
  return { after: window.after, label: range + ' ' + months[end.getUTCMonth()] + ' ' + end.getUTCFullYear(), day: window.day };
}

type LaterWindow = GermanWindow & {
  round: number;
  pair?: string[];
  ifQualified?: Partial<Record<string, number>>;
  unavailable?: Partial<Record<string, string[]>>;
};
const cupEditions: Readonly<Partial<Record<number, LaterWindow[]>>> = {
  ...laterWindows, 2022: finalGroups[2022].domestic, 2023: finalGroups[2023].domestic,
  2024: phaseArchive.cup, 2025: nextPhase.cup,
};

function laterCupWindow(year: number, round: number, club: string, opponent?: string | null, qualified = false) {
  const rows = cupEditions[year];
  if (!rows) return;
  // Several rounds ran over multiple weeks. The week only changes
  // when the simulated draw produces the same two clubs in this round.
  const delayed = opponent && rows.find(row => row.round === round && row.pair?.includes(club)
    && row.pair.includes(opponent) && opponent !== club);
  const slot = delayed || rows.find(row => row.round === round && !row.pair);
  if (!slot) return;
  // Both semi-finalists need a free day before their next league match.
  const limited = slot.unavailable?.[club] || (opponent && slot.unavailable?.[opponent]);
  const window = datedWindow(limited ? { ...slot, days: 1 } : slot);
  window.after = (qualified ? slot.ifQualified?.[club] : undefined) ?? slot.exceptions?.[club] ?? slot.after;
  // Reaching the final guarantees the move for this club, even while
  // replaying its knockout path before the rest of the draw is public.
  const conflict = laterPokalConflict(year);
  if (conflict?.move === 'may' && round === 6 && conflict.clubs.includes(club)) window.after--;
  return window;
}

export function pokalWindow(index: number, opening?: PokalOpening, opponent?: string | null, europeanMove?: true): CupWindow | undefined {
  if (opening?.cupWindows !== 1) return;
  const year = Number(opening.date.slice(0, 4));
  if (opening.windowClub) {
    const window = laterCupWindow(year, index + 1, opening.windowClub, opponent, opening.directGroups === 1);
    const conflict = europeanMove && europeanConflict(year, opening.windowClub);
    if (window && conflict?.cupOpponent && conflict.cupOpponent === opponent && window.day === conflict.original) {
      const shifted = datedWindow({ day: conflict.replacement, days: 1, after: window.after });
      return { ...shifted, label: shifted.label + ' · Moved for the Champions League' };
    }
    return window;
  }
  const season = germanMatchWindows[year];
  if (season) {
    const delayedRound = opening.date.startsWith('2016-') ? 3 : 2;
    const slot = index === delayedRound && opening.delayedOpponent && opponent === opening.delayedOpponent
      ? season.delayed : season.cup?.[index - 1];
    if (!slot) return;
    const window = datedWindow(slot);
    if (index === 1 && opening.secondRoundAfter === 4) window.after = 4;
    return window;
  }
  if (opening.date.startsWith('2007-')) return pokal2007[index - 1];
  if (opening.date.startsWith('2006-')) return pokal2006[index - 1];
  if (opening.date.startsWith('2005-')) return pokal2005[index - 1];
}

export function pokalRoundAfter(index: number, opening?: PokalOpening, opponent?: string | null) {
  if (!opening) return POKAL_AFTER_ROUNDS[index];
  if (index === 0) return opening.afterLeague;
  return pokalWindow(index, opening, opponent)?.after ?? schedule(opening)?.cup[index - 1] ?? POKAL_AFTER_ROUNDS[index];
}

// Use the saved round label so a missing leg cannot move another game.
const knockouts = [
  'Round of 16, leg 1', 'Round of 16, leg 2', 'Quarter-final, leg 1', 'Quarter-final, leg 2',
  'Semi-final, leg 1', 'Semi-final, leg 2', 'Final',
];
const europe2005 = [
  { after: 22, label: '21-22 Feb 2006' }, { after: 24, label: '7-8 Mar 2006' },
  { after: 27, label: '28-29 Mar 2006' }, { after: 28, label: '4-5 Apr 2006' },
  { after: 30, label: '18-19 Apr 2006' }, { after: 31, label: '25-26 Apr 2006' },
  { after: 34, label: '17 May 2006' },
] as const;

const europe2006 = [
  { after: 22, label: '20-21 Feb 2007' }, { after: 24, label: '6-7 Mar 2007' },
  { after: 27, label: '3-4 Apr 2007' }, { after: 28, label: '10-11 Apr 2007' },
  { after: 30, label: '24-25 Apr 2007' }, { after: 31, label: '1-2 May 2007' },
  { after: 34, label: '23 May 2007' },
] as const;

const europe2007 = [
  { after: 20, label: '19-20 Feb 2008' }, { after: 22, label: '4-5 Mar 2008' },
  { after: 26, label: '1-2 Apr 2008' }, { after: 27, label: '8-9 Apr 2008' },
  { after: 29, label: '22-23 Apr 2008' }, { after: 30, label: '29-30 Apr 2008' },
  { after: 34, label: '21 May 2008' },
] as const;

const lisbon = [...knockouts.slice(0, 2), 'Quarter-final', 'Semi-final', 'Final'];

function leagueClash2005(tie: Tie) {
  return [tie.home, tie.away].some(team => team === 'Kaiserslautern' || team === 'Stuttgart');
}

// Both group winners host the second leg. In 2006 and 2008 Inter
// played a week later to leave San Siro to Milan.
function milanReturn(year: number, ties: readonly Tie[]) {
  const inter = ties.find(t => t.away === 'Inter Milan');
  const milan = ties.find(t => t.away === 'Milan');
  if (!inter || !milan) return;
  // In 2006 a German league clash already moves that visitor to 14 March.
  if (year === 2005) return leagueClash2005(milan) ? milan : inter;
  // Cottbus and Stuttgart already play on the later date in 2008.
  if (year === 2007) return [inter, milan].find(t => t.home !== 'Energie Cottbus' && t.home !== 'Stuttgart');
}

export function germanKnockoutWindow(opening: PokalOpening, round: string, club: string, europeanMove?: true,
  last16?: readonly Tie[], firstHost = club): CupWindow | undefined {
  if (opening.cupWindows !== 1) return;
  const seasonYear = Number(opening.date.slice(0, 4));
  if (seasonYear >= 2018 && opening.directGroups !== 1) return;
  const draw = germanPhaseDraws[seasonYear];
  if (draw && opening.leaguePhase === 1) {
    const stage = leagueRounds.indexOf(round);
    const slot = draw.knockout[stage - 8];
    return slot && datedWindow({ ...slot, after: draw.exceptions?.[stage]?.[club] ?? slot.after });
  }
  const index = (seasonYear === 2019 ? lisbon : knockouts).indexOf(round);
  if (index < 0) return;
  const season = germanMatchWindows[Number(opening.date.slice(0, 4))];
  if (season) {
    // A last-16 tie uses the same half of the draw for both legs.
    const slot = index < 2 && season.secondWeek?.includes(club) ? season.last16?.[index] : season.europe[index];
    if (!slot) return;
    const after = slot.exceptions?.[club] ?? slot.after;
    const day = season.only?.[slot.day]?.[club];
    // Bremen can use either night unless its delayed cup tie is also due.
    if (day && (europeanMove || !europeanConflict(seasonYear, club)?.cupOpponent)) {
      return datedWindow({ day, days: 1, after });
    }
    return datedWindow({ ...slot, after });
  }
  if (opening.date.startsWith('2007-')) {
    // Cottbus v Stuttgart was delayed to 11 March. Both sides have
    // played only 21 league games when the return leg takes place.
    if (index === 1) {
      const delayed = club === 'Energie Cottbus' || club === 'Stuttgart';
      if (last16 && milanReturn(seasonYear, last16)?.home === firstHost) {
        return { after: delayed ? 22 : 23, label: '11 Mar 2008', day: '2008-03-11' };
      }
      if (delayed) return { ...europe2007[index], after: 21 };
    }
    return europe2007[index];
  }
  if (opening.date.startsWith('2006-')) return europe2006[index];
  if (!opening.date.startsWith('2005-')) return;
  // The league game on 7 March keeps its real date. A team playing
  // that night takes the later window used by Inter and Ajax.
  if (index === 1) {
    const tie = last16?.find(t => t.home === firstHost || t.away === firstHost);
    if (tie ? leagueClash2005(tie) : !last16 && (club === 'Kaiserslautern' || club === 'Stuttgart')) {
      return { after: 25, label: '14 Mar 2006 · Moved for the league', ...(last16 && { day: '2006-03-14' }) };
    }
    if (tie && last16 && tie === milanReturn(seasonYear, last16)) {
      return { after: 25, label: '14 Mar 2006', day: '2006-03-14' };
    }
  }
  return europe2005[index];
}

const groupRounds = [...Array.from({ length: 6 }, (_, i) => 'Group stage, game ' + (i + 1)), ...knockouts];
const leagueRounds = [
  ...Array.from({ length: 8 }, (_, i) => 'League phase, game ' + (i + 1)),
  'Play-off, leg 1', 'Play-off, leg 2', ...knockouts,
];

export interface EuropeanMatchday {
  after: number;
  date: string;
  round: string;
  opponent: string;
  home?: boolean;
  score?: string;
  decision?: string;
}

// Key by the opening year, including the relocated finals in 2020 through 2022.
const finalGrounds: Partial<Record<number, string>> = {
  2005: 'Stade de France, Saint-Denis',
  2006: 'Olympic Stadium, Athens',
  2007: 'Luzhniki Stadium, Moscow',
  2008: 'Stadio Olimpico, Rome',
  2009: 'Santiago Bernabéu, Madrid',
  2010: 'Wembley Stadium, London',
  2011: 'Allianz Arena, Munich',
  2012: 'Wembley Stadium, London',
  2013: 'Estádio da Luz, Lisbon',
  2014: 'Olympiastadion, Berlin',
  2015: 'San Siro, Milan',
  2016: 'National Stadium of Wales, Cardiff',
  2017: 'NSC Olimpiyskiy, Kyiv',
  2018: 'Estadio Metropolitano, Madrid',
  2019: 'Estádio da Luz, Lisbon',
  2020: 'Estádio do Dragão, Porto',
  2021: 'Stade de France, Saint-Denis',
  2022: 'Atatürk Olympic Stadium, Istanbul',
  2023: 'Wembley Stadium, London',
  2024: 'Allianz Arena, Munich',
  2025: 'Puskás Aréna, Budapest',
};

function showGrounds(board: EuropeanRound[], year: number) {
  for (const stage of board) {
    if (stage.round === 'Final' && finalGrounds[year]) stage.venue = finalGrounds[year];
    else if (year === 2019 && stage.neutral) stage.venue = 'Lisbon';
  }
}

// Use the same club-specific windows as the fixture list. During the
// season even a completed Bundesliga table cannot settle the European final.
export function germanKnockoutBoard(league: PlayedLeague, opening: PokalOpening,
  run: import('./soccerCareerEngine').UCLResult, archivedClub: string, filed: boolean, pendingDay?: string, august = 0) {
  const year = germanGroupDrawYear(league);
  if (year && (year <= 2017 || opening.directGroups === 1) && opening.cupWindows === 1 && opening.date.startsWith(year + '-')) {
    const season = germanMatchWindows[year];
    let last16Index = 0;
    const board = germanGroupBoard(run, league, (round, tie, last16) => {
      const split = round === 'R16';
      // The August restart used one window per round after the last 16.
      const index = ['R16', 'QF', 'SF', 'Final'].indexOf(round);
      const single = year === 2019 && !split;
      const start = single ? index + 1 : 2 * index;
      // Before 2009 only a stadium or league clash needs dates per tie.
      if (year <= 2008) {
        const staggered = split && (!!milanReturn(year, last16) || year === 2005 && last16.some(leagueClash2005));
        const windows = knockouts.slice(start, start + 2).map(label =>
          germanKnockoutWindow(opening, label, archivedClub, undefined, last16, tie.home)!);
        const count = windows.filter(slot => filed || (round !== 'Final' && league.rounds.length >= slot.after
          && (!pendingDay || !slot.day || slot.day < pendingDay))).length;
        return { dates: windows.map(slot => slot.label), count, split: staggered };
      }
      const slots = split && last16Index++ >= 4 ? season.last16! : season.europe.slice(start, start + (single ? 1 : 2));
      // All ties are shown as of the player's calendar. Postponed games
      // can put two European dates between the same domestic fixtures.
      const count = slots.filter(slot => {
        if (filed) return true;
        // Finishing the league in June cannot reveal August scores, even
        // if the player went out in the group stage or in March.
        if (year === 2019 && slot.day >= '2020-08-01')
          return league.rounds.length === 34 && round !== 'Final' && august > index;
        const after = slot.exceptions?.[archivedClub] ?? slot.after;
        const day = season.only?.[slot.day]?.[archivedClub] ?? slot.day;
        return round !== 'Final' && league.rounds.length >= after && (!pendingDay || day < pendingDay);
      }).length;
      const withdrawn = tie.suspended && (filed || (league.rounds.length >= 24 && (!pendingDay || pendingDay > '2022-02-28')));
      return { dates: slots.map(slot => datedWindow(slot).label), count: withdrawn ? 2 : count, split };
    });
    if (board) showGrounds(board, year);
    return board;
  }
  if (opening.leaguePhase !== 1 || run.firstStage?.kind !== 'leaguePhase' || !germanPhaseDraws[league.year]) return;
  const dates: string[] = [];
  let through = 0;
  for (const round of leagueRounds.slice(8)) {
    const slot = germanKnockoutWindow(opening, round, archivedClub, league.germanEuropeanMove);
    if (!slot?.day) return;
    dates.push(slot.label);
    if (filed || (round !== 'Final' && league.rounds.length >= slot.after && (!pendingDay || slot.day < pendingDay))) through++;
  }
  const board = europeanDraw(run, league.club, league.seed, dates, through);
  showGrounds(board, league.year);
  return board.length ? board : undefined;
}

export interface EuropeanProgress {
  bracket?: EuropeanRound[];
  groupHistory?: EuropeanRound['groupHistory'];
  games: EuropeanMatchday[];
  group: GroupSnapshot;
  points: number;
  place?: number;
  out: boolean;
}

// Keep the final pending at the end of the league. In 2019-20 each
// August step releases one more knockout round after the domestic cup.
export function europeanProgress(league: PlayedLeague, opening: PokalOpening,
  run: import('./soccerCareerEngine').UCLResult, snapshot: GroupSnapshot, pendingDay?: string, august = 0): EuropeanProgress | undefined {
  const calendar = bundesligaCalendar(league);
  const group = run.firstStage?.stages[0];
  const phase = opening.leaguePhase === 1;
  const size = phase ? 8 : 6;
  if (!calendar?.groups || !group || group.games.length !== size || calendar.groups.length !== size) return;
  const played = league.rounds.length;
  const progress: EuropeanProgress = { games: [], points: 0, out: false, group: snapshot };
  for (const [index, fixture] of group.games.entries()) {
    const slot = calendar.groups[index];
    const game: EuropeanMatchday = { round: (phase ? 'League phase, game ' : 'Group game ') + (index + 1), date: groupWindowText(slot),
      after: slot.afterLeague, opponent: fixture.opponent, home: fixture.home };
    const plan = league.groupPlans?.find(p => p.game === index + 1);
    if (plan) game.decision = 'Your plan · ' + groupPlanLabels[plan.call];
    if (index < snapshot.through) {
      game.score = fixture.goalsFor + '-' + fixture.goalsAgainst;
      progress.points += fixture.goalsFor > fixture.goalsAgainst ? 3 : Number(fixture.goalsFor === fixture.goalsAgainst);
    }
    progress.games.push(game);
  }
  if (snapshot.through < size) {
    if (germanGroupDrawYear(league) && run.firstStage && snapshot.through > 0) {
      progress.groupHistory = liveGermanGroups(run.firstStage, league, snapshot.through);
    }
    return progress;
  }
  progress.place = group.position;
  if (phase || germanGroupDrawYear(league)) progress.bracket = germanKnockoutBoard(league, opening, run, calendar.archivedClub, false, pendingDay, august);
  progress.out = !run.firstStage?.through && !run.firstStage?.playoff;
  for (const match of run.matches) {
    // A first-week winner must wait for the second half of the draw.
    if (germanGroupDrawYear(league) && !progress.bracket?.some(r => r.round === match.round)) break;
    const index = match.round === 'Final' ? 6 : 2 * ['R16', 'QF', 'SF'].indexOf(match.round) + match.leg - 1;
    const single = league.year === 2019 && (match.round === 'QF' || match.round === 'SF');
    const round = match.round === 'PO' ? 'Play-off, leg ' + match.leg
      : single ? (match.round === 'QF' ? 'Quarter-final' : 'Semi-final') : knockouts[index];
    const slot = germanKnockoutWindow(opening, round, calendar.archivedClub, league.germanEuropeanMove,
      progress.bracket?.[0].ties, league.club);
    if (!slot) break;
    const game: EuropeanMatchday = { round, date: slot.label, after: slot.after, opponent: match.opponent,
      ...(match.round !== 'Final' && !single && { home: match.home }) };
    // A top-eight seed knows its play-off pairing, not the winner of a future match.
    if (match.round === 'R16' && match.leg === 1 && progress.bracket?.length === 1) {
      const feeder = progress.bracket[0].ties.find(tie => tie.nextSeed === league.club);
      if (feeder) game.opponent = 'Winner of ' + feeder.home + ' v ' + feeder.away;
    }
    progress.games.push(game);
    // The German season ends in June. Neither the August return legs
    // nor the Lisbon results can appear before the July domestic final.
    if (played < slot.after || match.round === 'Final' || (league.year === 2019 && slot.after === 34
      && august <= ['R16', 'QF', 'SF'].indexOf(match.round))
      || (pendingDay && slot.day && pendingDay <= slot.day)) break;
    game.score = match.goalsFor + '-' + match.goalsAgainst;
    const plan = planForLeg(league.tiePlans, match);
    if (plan) game.decision = 'Your plan · ' + groupPlanLabels[plan.call];
    if (match.returnCancelled && progress.bracket?.[0].ties.some(t => t.suspended === match.opponent)) {
      game.decision = 'Through · ' + match.opponent + ' suspended on 28 Feb. No return leg.';
    }
    if (match.decidedBy) {
      progress.out = !match.won;
      const reason = match.decidedBy === 'awayGoals' ? (match.afterExtraTime ? ' · Away goals after extra time' : ' · Away goals')
        : match.decidedBy === 'penalties' ? ' · Pens ' + match.pensFor + '-' + match.pensAgainst
        : match.afterExtraTime ? ' · Extra time' : '';
      game.decision = (game.decision ? game.decision + ' · ' : '') + (match.won ? 'Through' : 'Out') + (single ? '' : ' · Agg ' + match.aggFor + '-' + match.aggAgainst) + reason;
    }
  }
  return progress;
}

export function germanChampionsLeagueAfter(opening: PokalOpening, round: string) {
  const rounds = opening.leaguePhase === 1 ? leagueRounds : groupRounds;
  return schedule(opening)?.europe[rounds.indexOf(round)];
}

// Preserve the German calendar day even for a player west of UTC.
export function pokalDateText(opening: PokalOpening) {
  const [year, month, day] = opening.date.split('-');
  const name = ({ '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov' } as Record<string, string>)[month];
  return Number(day) + ' ' + name + ' ' + year
    + (opening.movedForQualifying ? ' · Moved for qualifying' : '')
    + (opening.movedForGroups ? ' · Moved for the Champions League' : '')
    + (opening.movedForSupercup ? ' · Moved for the Supercup' : '');
}
