import phase from '@/data/germanDraw2024.json';
import nextPhase from '@/data/germanDraw2025.json';
import directGroups from '@/data/germanEurope2018.json';
import finalGroups from '@/data/germanCalendars2022.json';
import groupArchive from '@/data/bundesligaFixtures2022.json';
import windowsArchive from '@/data/germanMatchWindows.json';
import archive from '@/data/bundesligaFixtures.json';
import laterArchive from '@/data/bundesligaFixtures2018.json';
import type { PlayedLeagueInput } from './soccerCareerPlayedLeague';

// 2023-24 shipped with its own save marker. Keep that exact edition
// separate so enabling another season cannot change a replay.
export function germanGroupDrawYear(input?: Pick<PlayedLeagueInput,
  'year' | 'league' | 'germanGroupStatus' | 'germanGroups2023' | 'germanGroupDraw'>) {
  if (input?.league !== 'Bundesliga' || input.germanGroupStatus !== 'groups') return;
  if (input.year === 2023 && input.germanGroups2023 === 1 && input.germanGroupDraw === undefined) return 2023;
  if (Number.isInteger(input.year) && input.year >= 2005 && input.year <= 2022 && input.germanGroupDraw === 1 && input.germanGroups2023 === undefined) return input.year;
}

// The round numbers survive postponement. The player's 34 matchdays are
// cutoffs, so a score cannot enter the table before its fixture date.
interface Fixture {
  pair: [number, number];
  sourceRound: number;
  rescheduled?: true;
  date: string;
  movedForQualifying?: true;
  movedForGroups?: true;
  movedForPokal?: true;
}
interface Season {
  clubs: string[];
  cup: string[];
  rounds: [string, number, number][][];
}
interface Schedule {
  matches: Fixture[][];
  dates: string[];
  cup: string;
  originalCup: string;
  archivedClub: string;
  groups?: GroupWindow[];
}
// JSON imports widen tuples to arrays. The generator checks each row
// and the archive audit rebuilds every original round from these slots.
const seasons = { ...archive, ...laterArchive, ...groupArchive, 2024: phase.league, 2025: nextPhase.league } as unknown as Record<number, Season>;
export interface GermanWindow { day: string; days: number; after: number; exceptions?: Record<string, number> }
export interface LeaguePhaseDraw {
  clubs: string[];
  rounds: number[][][];
  alternate: string;
  dates: Record<string, string[]>;
  knockout: GermanWindow[];
  exceptions?: Partial<Record<string, number>>[];
}

export const germanPhaseDraws: Readonly<Partial<Record<number, LeaguePhaseDraw>>> = {
  2024: { ...phase, alternate: 'Stuttgart' },
  2025: nextPhase,
};

// An alternate qualifier inherits a single real draw, including every venue.
export function phaseSlot(draw: LeaguePhaseDraw, club: string) {
  return Object.prototype.hasOwnProperty.call(draw.dates, club) ? club : draw.alternate;
}

interface SeasonWindows {
  groups: string[][];
  clubs: Record<string, string>;
  cup?: GermanWindow[];
  europe: GermanWindow[];
  last16?: GermanWindow[];
  secondWeek?: string[];
  /** First day of a window to the clubs with just one playable night. */
  only?: Record<string, Record<string, string>>;
  delayed?: GermanWindow;
}
export const germanMatchWindows: Readonly<Partial<Record<number, SeasonWindows>>> = { ...windowsArchive, ...directGroups, ...finalGroups };

export type BundesligaCalendar = 'bundesliga-v1' | 'bundesliga-qualifying-v1' | 'bundesliga-pokal-v1';
export function hasBundesligaCalendar(year: number, through?: 2021, finalGroupYears?: 1, phase2024?: 1, phase2025?: 1) {
  if (year === 2025) return phase2025 === 1;
  if (year === 2024) return phase2024 === 1;
  if (year === 2022 || year === 2023) return finalGroupYears === 1;
  return Number.isInteger(year) && year >= 2005 && year <= (through === 2021 ? 2021 : 2017);
}

// The 2005 to 2007 group windows were checked against kicker and RSSSF.
// The dates follow the club's slot. Opponents and scores are simulated.
const groups2005 = [
  ['09-13', '09-14'], ['09-27', '09-28'], ['10-18', '10-19'],
  ['11-01', '11-02'], ['11-22', '11-23'], ['12-06', '12-07'],
] as const;
const groups2006 = [
  ['09-12', '09-13'], ['09-26', '09-27'], ['10-17', '10-18'],
  ['10-31', '11-01'], ['11-21', '11-22'], ['12-05', '12-06'],
] as const;
const groups2007 = [
  ['09-18', '09-19'], ['10-02', '10-03'], ['10-23', '10-24'],
  ['11-06', '11-07'], ['11-27', '11-28'], ['12-11', '12-12'],
] as const;
export type GermanCupMoves = 'march' | 'april' | 'both' | 'may';

// A simulated draw can put either club on consecutive days. Keep the
// archived date until the previous cup round has actually been settled.
export function laterPokalConflict(year: number) {
  if (year === 2018) return { stage: 4, previousEnd: '2019-04-03', clubs: ['Wolfsburg', 'Frankfurt'],
    move: 'april' as const, original: '2019-04-22', replacement: '2019-04-20' };
  if (year === 2020) return { stage: 5, previousEnd: '2021-05-01', clubs: ['Schalke 04', 'Hertha Berlin'],
    move: 'may' as const, original: '2021-05-12', replacement: '2021-05-18' };
}

export type GermanGroupStatus = 'groups' | 'out' | 'qualifying';
export type GroupWindow = { game: number; day: string; afterLeague: number; simulated: boolean };

function groupWindows(year: number, club: string, dates: string[]): GroupWindow[] {
  const draw = germanPhaseDraws[year];
  if (draw) {
    const slot = phaseSlot(draw, club);
    return draw.dates[slot].map((day, i) => ({
      day, game: i + 1, afterLeague: dates.filter(d => d < day).length, simulated: slot !== club,
    }));
  }
  const season = germanMatchWindows[year];
  const windows = season?.groups ?? (year === 2007 ? groups2007 : year === 2006 ? groups2006 : groups2005);
  const earlyOpener = year === 2007 ? ['Schalke 04', 'Werder Bremen']
    : year === 2006 ? ['Bayern Munich', 'Werder Bremen'] : ['Schalke 04'];
  const lateOpener = year === 2007 ? ['Stuttgart']
    : year === 2006 ? ['Hamburg'] : ['Bayern Munich', 'Werder Bremen'];
  const slots = season ? season.clubs[club]
    : earlyOpener.includes(club) ? '011010' : lateOpener.includes(club) ? '100101' : undefined;
  return windows.map(([first, second], index) => {
    // An alternate entrant gets a simulated date in the same window.
    // Give it the earlier day unless it played on the preceding Sunday.
    const days = season ? [first, second] : [first, second].map(day => year + '-' + day);
    const late = slots ? slots[index] === '1'
      : dates.some(d => Date.parse(days[0]) - Date.parse(d) === 2 * 86400000);
    const day = season?.only?.[first]?.[club] ?? days[late ? 1 : 0];
    return { day, game: index + 1, afterLeague: dates.filter(d => d < day).length, simulated: !slots };
  });
}

export function groupWindowText(game: GroupWindow) {
  const date = new Date(game.day);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getUTCMonth()];
  return date.getUTCDate() + ' ' + month + ' ' + date.getUTCFullYear() + (game.simulated ? ' · Simulated date' : '');
}

// Only the player's European campaign is simulated. A team becomes
// eligible for the move once the previous round has actually finished.
type EuropeanConflict = {
  after: number;
  round: 'SF' | 'QF';
  original: string;
  replacement: string;
  previousLeg?: string;
  cupOpponent?: string;
};

export function europeanConflict(year: number, club: string): EuropeanConflict | undefined {
  if (year === 2020 && club === 'Werder Bremen') {
    return { after: 25, round: 'QF', previousLeg: '2021-03-16', cupOpponent: 'Jahn Regensburg',
      original: '2021-04-07', replacement: '2021-04-08' };
  }
  if (year === 2020 && club === 'Hertha Berlin') {
    return { after: 28, round: 'SF', previousLeg: '2021-04-13',
      original: '2021-05-06', replacement: '2021-05-07' };
  }
  if (year === 2021 && (club === 'Augsburg' || club === 'Mainz')) {
    return { after: club === 'Mainz' ? 24 : 25, round: 'QF', previousLeg: '2022-03-08',
      original: '2022-04-06', replacement: '2022-04-07' };
  }
  if (year === 2015 && (club === 'Werder Bremen' || club === 'Stuttgart')) {
    return { after: 29, round: 'SF', original: '2016-05-02', replacement: '2016-04-30' };
  }
  if (year === 2017 && (club === 'Leipzig' || club === 'Leverkusen')) {
    return { after: 25, round: 'QF', original: '2018-04-09', replacement: '2018-04-07' };
  }
}

function build(year: number, mine: number, qualifying: boolean, groups: boolean, moves?: GermanCupMoves, europe?: true): Schedule {
  const { clubs, cup, rounds } = seasons[year];
  const conflict = europe && europeanConflict(year, clubs[mine]);
  const cupConflict = moves && laterPokalConflict(year);
  const games: Fixture[] = [];
  const dates: string[] = [];
  rounds.forEach((round, index) => {
    for (const [day, home, away] of round) {
      const own = home === mine || away === mine;
      // Freiburg v Bayern was brought forward to the day of Schalke's
      // return leg. In an alternate draw restore this single fixture
      // to the round-four weekend for both sides.
      const move = qualifying && own && day === '2013-08-27';
      // The last league phase round is simultaneous on 28 January.
      // Only move the qualifying club's game. The other postponed game
      // stays in January and the two clubs in this one still meet once.
      const januaryClash = day === '2026-01-27' && nextPhase.conditionalMoves.some(
        ([h, a]) => clubs[home] === h && clubs[away] === a);
      // Frankfurt v Karlsruhe was postponed to group game three in 2008.
      // Use the original Saturday only if one of them qualifies.
      const groupDate = conflict?.original === day && !conflict.cupOpponent && own ? conflict.replacement
        : groups && own && (day === '2005-12-06' ? '2005-12-14'
        : day === '2008-10-22' ? '2008-09-13' : januaryClash ? '2026-03-04' : undefined);
      // Use the original round's Saturday only after a confirmed cup clash.
      const march = day === '2008-03-20' && (moves === 'march' || moves === 'both');
      const april = day === '2008-04-20' && (moves === 'april' || moves === 'both');
      const semi = moves === 'april' && (day === '2014-04-17' ? '2014-04-19' : day === '2018-04-16' ? '2018-04-14' : undefined);
      const shifted = cupConflict?.original === day && cupConflict.clubs[0] === clubs[home]
        && cupConflict.clubs[1] === clubs[away];
      const date = shifted ? cupConflict.replacement
        : march ? '2008-03-22' : april ? '2008-04-12' : semi ? semi
        : groupDate || (move ? '2013-08-31' : day);
      games.push({ pair: [home, away], sourceRound: index + 1, date,
        ...((day === '2024-01-24' || day === '2024-02-07' || day === '2026-03-04'
          || (januaryClash && !groupDate)) && { rescheduled: true }),
        ...((march || april || semi || shifted) && { movedForPokal: true }),
        ...(move && { movedForQualifying: true }), ...(groupDate && { movedForGroups: true }) });
      if (own) dates.push(date);
    }
  });
  dates.sort();
  games.sort((a, b) => a.date.localeCompare(b.date));
  let cursor = 0;
  const matches = dates.map(date => {
    const start = cursor;
    while (cursor < games.length && games[cursor].date <= date) cursor++;
    return games.slice(start, cursor);
  });
  if (dates.length !== 34 || games.length !== 306 || cursor !== games.length || !clubs[mine]) {
    throw new Error('Incomplete Bundesliga fixtures for ' + year);
  }
  // Five possible entrants have Monday cup games a day before a Tuesday
  // qualifier. Use the Saturday of that same cup weekend in these saves.
  const originalCup = cup[mine];
  const saturday: Record<string, string> = {
    '2012-08-20': '2012-08-18', '2014-08-18': '2014-08-16', '2017-08-14': '2017-08-12',
  };
  // The delayed cup game can stay on 3 November unless Schalke has
  // entered the group stage. Keep one clear day before the 4th.
  const opener = groups && year === 2020 && clubs[mine] === 'Schalke 04' ? '2020-11-02'
    : qualifying ? saturday[originalCup] ?? originalCup : originalCup;
  return { matches, dates, ...(groups && { groups: groupWindows(year, clubs[mine], dates) }),
    archivedClub: clubs[mine], originalCup, cup: opener };
}

// Use sorted member slots, including the slot whose saved club name
// uses an alias. Never share scores or other player state between saves.
const cache = new Map<string, Schedule>();
export function bundesligaCalendar(input: Pick<PlayedLeagueInput, 'year' | 'league' | 'members' | 'club' | 'germanCalendar' | 'germanGroupStatus' | 'germanCupMoves' | 'germanEuropeanMove'>) {
  const { germanCalendar, germanGroupStatus, germanCupMoves: moves, germanEuropeanMove: europe, year, members } = input;
  const later = germanCalendar === 'bundesliga-pokal-v1';
  // These editions shipped with the group and cup calendars together.
  if (year >= 2022 && (!later || !germanGroupStatus)) return;
  if (later && (year < 2018 || (moves !== undefined && moves !== laterPokalConflict(year)?.move))) return;
  if (!later && moves !== undefined && (!germanGroupStatus || germanGroupStatus === 'qualifying'
    || !(year === 2007 && (moves === 'march' || moves === 'april' || moves === 'both')
      || (year === 2013 || year === 2017) && moves === 'april'))) return;
  if (year >= 2018 && !later && germanGroupStatus !== undefined) return;
  if (germanGroupStatus !== undefined && ((year !== 2005 && year !== 2006 && year !== 2007 && !germanPhaseDraws[year] && !germanMatchWindows[year]) || (germanGroupStatus !== 'groups' && germanGroupStatus !== 'out'
    && !(germanGroupStatus === 'qualifying' && germanCalendar === 'bundesliga-qualifying-v1')))) return;
  if (input.league !== 'Bundesliga' || !hasBundesligaCalendar(year, 2021, 1, 1, 1)
    || (year >= 2018 && germanCalendar === 'bundesliga-qualifying-v1')
    || (!later && germanCalendar !== 'bundesliga-v1' && germanCalendar !== 'bundesliga-qualifying-v1')) return;
  if (!Array.isArray(members) || members.length !== 18) return;
  const mine = members.findIndex(member => member?.club === input.club);
  if (mine < 0 || mine >= 18) return;
  const groups = germanGroupStatus === 'groups';
  if (europe !== undefined && (europe !== true || !groups || !europeanConflict(year, seasons[year].clubs[mine]))) return;
  const id = year + '/' + mine + '/' + germanCalendar + '/' + groups + '/' + (moves ?? '') + '/' + !!europe;
  let schedule = cache.get(id);
  if (!schedule) {
    schedule = build(year, mine, germanCalendar === 'bundesliga-qualifying-v1', groups, moves, europe);
    cache.set(id, schedule);
  }
  return schedule;
}
