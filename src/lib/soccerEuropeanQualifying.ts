import fourthData from '@/data/frenchFourthDraw.json';
import { frenchOrder } from '@/data/ligue1Seasons';
import { UCL_AWAY_GOALS } from './uclFormatHistory';
import { uclTieOutcome } from './uclTieRule';
import { keyedRng } from './keyedRng';
import { simulateShootout as penalties } from './soccerCareerCupMoments';
import { poissonGoals } from './soccerInternational';

export type PathCall = 'attack' | 'balance' | 'contain';
export interface LeaguePath {
  v: 1;
  /** A single tie for the German league place in 2005-06 to 2017-18. */
  german?: 1;
  /** The draw depends on the previous season's Spanish finish. */
  spanish?: 3 | 4;
  /** The three clubs entering directly when France's fourth place plays two ties. */
  frenchDirect?: string[];
  /** Historical third-place route in France from 2003 to 2017. */
  frenchThird?: 1;
  year: number;
  club: string;
  seed: number;
  // When a participant already holds a direct berth, a replacement enters its slot.
  exempt?: string;
  // Both the French third and a visitor can have a direct place.
  secondExempt?: string;
  calls: PathCall[];
}

type Slot = [club: string, nation: string, coefficient: number];
type Edition = {
  europa: string;
  entrants: Slot[];
  playoff: [number, number, number, number];
  reserve: Slot;
};

type FourthEdition = Pick<Edition, 'entrants' | 'playoff' | 'reserve'> & {
  days: string[];
  games: [day: number, home: number, away: number][];
  phase: Record<string, Record<string, string>>;
};

// Keep the two new draws separate from the historical Club Manager fields.
export const fourthDraws = fourthData as unknown as Readonly<Partial<Record<number, FourthEdition>>>;

// Ligue 1's third-place draw slot. Each pair follows the winner into
// the playoff, including when the French club lost in real life.
// The 2024 and 2025 dates already live with their fourth-place draws.
const frenchThirdDays: Readonly<Partial<Record<number, readonly string[]>>> = {
  2003: ['2003-08-13', '2003-08-27'],
  2004: ['2004-08-11', '2004-08-24'],
  2005: ['2005-08-09', '2005-08-23'],
  2006: ['2006-08-09', '2006-08-23'],
  2007: ['2007-08-15', '2007-08-28'],
  2008: ['2008-08-13', '2008-08-27'],
  2009: ['2009-08-19', '2009-08-25'],
  2010: ['2010-08-17', '2010-08-25'],
  2011: ['2011-08-16', '2011-08-24'],
  2012: ['2012-08-21', '2012-08-29'],
  2013: ['2013-07-30', '2013-08-06', '2013-08-20', '2013-08-28'],
  2014: ['2014-07-30', '2014-08-05', '2014-08-20', '2014-08-26'],
  2015: ['2015-07-28', '2015-08-04', '2015-08-19', '2015-08-25'],
  2016: ['2016-07-27', '2016-08-03', '2016-08-17', '2016-08-23'],
  2017: ['2017-07-26', '2017-08-02', '2017-08-16', '2017-08-22'],
  2021: ['2021-08-03', '2021-08-10', '2021-08-17', '2021-08-25'],
  2022: ['2022-08-02', '2022-08-09', '2022-08-16', '2022-08-24'],
  2023: ['2023-08-09', '2023-08-15', '2023-08-23', '2023-08-29'],
};

// Keep every Ligue 1 fixture. If a different club earns the berth, leave
// a free day either side of each leg, including the two August matchweeks
// which Toulouse skipped in 2007. Only the original entrant's dates are historical.
function alternateLegs(year: number, club?: string) {
  if (!club) return;
  if (year === 2005 && (club === 'Lille' || club === 'Toulouse')) return ['2005-08-09', '2005-08-16'];
  if (year === 2010 && (club === 'Monaco' || club === 'Montpellier')) return ['2010-08-19', '2010-08-25'];
  if (year !== 2007) return;
  if (club === 'PSG' || club === 'Lille') return ['2007-08-20', '2007-08-24'];
  if (club === 'Lorient' || club === 'Valenciennes') return ['2007-08-13', '2007-08-22'];
  if (club === 'Lyon') return ['2007-08-15', '2007-08-23'];
  if (club === 'Nice') return ['2007-08-14', '2007-08-27'];
  if (club === 'Nancy') return ['2007-08-14', '2007-08-28'];
  if (club === 'Metz') return ['2007-08-20', '2007-08-27'];
  if (club === 'Saint-Étienne') return ['2007-08-13', '2007-08-23'];
  if (['Bordeaux', 'Monaco', 'Sochaux', 'Strasbourg', 'Rennes', 'Marseille', 'Le Mans', 'Auxerre'].includes(club)) {
    return ['2007-08-13', '2007-08-27'];
  }
}

export function frenchQualifyingCalendar(year: number, club?: string) {
  const days = alternateLegs(year, club) ?? frenchThirdDays[year] ?? fourthDraws[year]?.days;
  if (days) return { days, leagueGames: year < 2023 ? 38 : 34 };
}

// A postponed league match can change the order for just two clubs.
// Only add dates when the whole saved run fits the club's own season.
export function frenchQualifyingSlots(year: number, dates: readonly (string | undefined)[], ties: number, club?: string) {
  const field = frenchQualifyingCalendar(year, club);
  if (!field || (ties !== 1 && ties !== 2) || 2 * ties > field.days.length || dates.length !== field.leagueGames) return;
  let previous = '';
  for (const date of dates) {
    if (!date || date <= previous) return;
    previous = date;
  }
  const days = field.days.slice(0, 2 * ties);
  if (days.some(day => dates.includes(day))) return;
  return days.map(qualifyingDay => ({
    qualifyingDay, frenchQualifyingAfter: dates.filter(date => date && date < qualifyingDay).length,
  }));
}

type DrawSlot = readonly [name: string, country: string, homeFirst: boolean, ...unknown[]];
// The French berth starts in the playoff from 2009 through 2012. Simulate only our route.
const earlyThirdDraws: Readonly<Partial<Record<number, [DrawSlot] | [DrawSlot, DrawSlot]>>> = {
  2003: [['Austria Wien', 'Austria', false]],
  2004: [['Gorica', 'Slovenia', false]],
  2005: [['Real Betis', 'Spain', false]],
  2006: [['Rabotnički', 'North Macedonia', true]],
  2007: [['Liverpool', 'England', true]],
  2008: [['Brann', 'Norway', false]],
  2009: [['Anderlecht', 'Belgium', true]],
  2010: [['Zenit Saint Petersburg', 'Russia', false]],
  2011: [['Rubin Kazan', 'Russia', true]],
  2012: [['Copenhagen', 'Denmark', false]],
  2013: [['Grasshoppers', 'Switzerland', true], ['Real Sociedad', 'Spain', true]],
  2014: [['Grasshoppers', 'Switzerland', false], ['Porto', 'Portugal', true]],
  2015: [['Young Boys', 'Switzerland', false], ['Valencia', 'Spain', false]],
  2016: [['Fenerbahçe', 'Turkey', false], ['Villarreal', 'Spain', false]],
  2017: [['Ajax', 'Netherlands', true], ['Napoli', 'Italy', false]],
};

export function singleFrenchTie(path: LeaguePath) {
  return path.frenchThird === 1 && earlyThirdDraws[path.year]?.length === 1;
}

// New starts opt into the earliest draw they can reach. Never change the
// entry decision or opponent list of an existing career.
// Editions 1 to 4 predate year-based identifiers. A start in 2003/04
// must still use the appropriate draw as it crosses into later seasons.
export function frenchDrawEdition(year: number): 1 | 2 | 3 | 4 | 2003 | 2005 | 2009 {
  if (year < 2005) return 2003;
  return year < 2009 ? 2005 : year < 2012 ? 2009 : year <= 2014 ? 4 : year <= 2017 ? 3 : year <= 2020 ? 2 : 1;
}

export function usesFrenchDraw(year: number, edition?: number) {
  if (!Number.isInteger(year) || year < 2003 || year > 2023) return false;
  if (edition === 2003) return true;
  if (edition === 2005) return year >= 2005;
  if (edition === 2009) return year >= 2009;
  return edition !== undefined && Number.isInteger(edition) && edition <= 4 && edition >= frenchDrawEdition(year);
}

export function openEarlyFrenchQualifier(year: number, club: string, key: string): LeaguePath {
  const seed = Math.floor(keyedRng(JSON.stringify(['french-third-1', year, club, key]))() * 0x100000000);
  return { v: 1, frenchThird: 1, year, club, seed, calls: [] };
}

export function openFrenchFourth(year: number, club: string, key: string, direct: string[], holder?: string): LeaguePath {
  const edition = fourthDraws[year]!;
  const exempt = holder && edition.entrants.some(([name]) => name === holder) ? holder : undefined;
  const seed = Math.floor(keyedRng(JSON.stringify(['french-fourth-1', year, club, key, direct, exempt]))() * 0x100000000);
  return { v: 1, year, club, seed, calls: [], frenchDirect: direct.slice(), ...(exempt && { exempt }) };
}

// League Path only. The Q3 pairs follow the published draws. An empty name is the
// simulated third French club. Coefficients are from the draw, never the final table.
// See docs/SOCCER-ACCEPTANCE.md for sources and the two-leg comparison.
const editions: Record<number, Edition> = {
  2018: {
    europa: 'Atlético Madrid',
    entrants: [
      ['Standard Liège','Belgium',12.5], ['Ajax','Netherlands',53.5],
      ['Benfica','Portugal',80], ['Fenerbahçe','Turkey',23.5],
      ['','France',59.5], ['Dynamo Kyiv','Ukraine',62],
      ['PAOK','Greece',29.5], ['Spartak Moscow','Russia',13.5],
    ],
    playoff: [1,3,0,2], reserve: ['Slavia Prague','Czechia',7.5],
  },
  2019: {
    europa: 'Chelsea',
    entrants: [
      ['İstanbul Başakşehir','Turkey',10.5], ['Olympiacos','Greece',44],
      ['Krasnodar','Russia',34.5], ['Porto','Portugal',93],
      ['Club Brugge','Belgium',39.5], ['Dynamo Kyiv','Ukraine',65],
      ['Basel','Switzerland',54.5], ['','France',61.5],
    ],
    playoff: [3,2,0,1], reserve: ['LASK','Austria',6.25],
  },
  2020: {
    europa: 'Sevilla',
    entrants: [
      ['PAOK','Greece',21], ['Benfica','Portugal',70],
      ['Dynamo Kyiv','Ukraine',55], ['AZ','Netherlands',18.5],
      ['Gent','Belgium',39.5], ['Rapid Wien','Austria',22],
      ['Krasnodar','Russia',35.5], ['','France',14],
    ],
    playoff: [3,0,2,1], reserve: ['Viktoria Plzeň','Czechia',34],
  },
  2021: {
    europa: 'Villarreal',
    entrants: [
      ['PSV','Netherlands',29], ['FC Midtjylland','Denmark',13.5],
      ['Spartak Moscow','Russia',18.5], ['Benfica','Portugal',58],
      ['Genk','Belgium',30], ['Shakhtar Donetsk','Ukraine',79],
      ['Sparta Prague','Czechia',17.5], ['','France',36],
    ],
    playoff: [3,2,1,0], reserve: ['Celtic','Scotland',34],
  },
  2022: {
    europa: 'Eintracht Frankfurt',
    entrants: [
      ['','France',26], ['PSV','Netherlands',33],
      ['Dynamo Kyiv','Ukraine',44], ['Sturm Graz','Austria',7.77],
      ['Union Saint-Gilloise','Belgium',6.12], ['Rangers','Scotland',50.25],
      ['Benfica','Portugal',61], ['FC Midtjylland','Denmark',19],
    ],
    playoff: [1,3,2,0], reserve: ['Fenerbahçe','Turkey',14.5],
  },
  2023: {
    europa: 'Sevilla',
    entrants: [
      ['Braga','Portugal',44], ['TSC','Serbia',6.475],
      ['Rangers','Scotland',54], ['Servette','Switzerland',6.335],
      ['Panathinaikos','Greece',5.045], ['','France',33],
      ['PSV','Netherlands',43], ['Sturm Graz','Austria',12.5],
    ],
    playoff: [1,3,0,2], reserve: ['Genk','Belgium',18],
  },
};

// Stand-ins from the same edition's second round for a second vacant slot.
// These are simulated selections. They do not override a historical result.
const alternatives: Record<number, Slot> = {
  2018: ['Basel','Switzerland',71], 2019: ['PSV','Netherlands',37],
  2020: ['Beşiktaş','Turkey',54], 2021: ['Rapid Wien','Austria',17],
  2022: ['AEK Larnaca','Cyprus',7.5], 2023: ['Dnipro-1','Ukraine',8],
};

export function leaguePathYear(year: number) {
  return Number.isInteger(year) && year >= 2018 && year <= 2023;
}

export function hasLeaguePath(year: number, access?: 1 | 2) {
  return leaguePathYear(year) && (access === 2 || (access === 1 && year >= 2021));
}

export function qualifyingLegs(year: number, round: number) {
  return year === 2020 && round === 0 ? 1 : 2;
}

export function awayGoalsInQualifying(year: number, round: number) {
  return qualifyingLegs(year, round) === 2 && year <= UCL_AWAY_GOALS.lastSeason;
}

export function historicalEuropaWinner(year: number): string | undefined {
  return leaguePathYear(year) ? editions[year].europa : undefined;
}

export function leaguePathVisitors(year: number): string[] {
  return leaguePathYear(year) ? editions[year].entrants.map(([name]) => name).filter(Boolean) : [];
}

// The European titleholder and a standby club from the Champions Path
// for each season may fall outside a much earlier save's opening pool.
const additionalAssociations = new Map([
  ['Villarreal', 'Spain'], ['Eintracht Frankfurt', 'Germany'], ['Sevilla', 'Spain'],
  ['Brøndby', 'Denmark'], ['Trabzonspor', 'Turkey'], ['AEK Athens', 'Greece'],
]);

const earlierAssociations = new Map([
  ['Atlético Madrid','Spain'], ['Chelsea','England'], ['Rosenborg','Norway'],
]);
export function qualifyingAssociation(club: string, access: 1 | 2 = 2): string | undefined {
  if (additionalAssociations.has(club)) return additionalAssociations.get(club);
  if (access === 2 && earlierAssociations.has(club)) return earlierAssociations.get(club);
  for (const [key, edition] of Object.entries(editions)) {
    const year = Number(key);
    if (!hasLeaguePath(year, access)) continue;
    const slots = [...edition.entrants, edition.reserve];
    if (access === 2) slots.push(alternatives[year]);
    const match = slots.find(([name]) => name && name === club);
    if (match) return match[1];
  }
}

export function openLeaguePath(year: number, club: string, key: string, holder?: string | null, direct = false): LeaguePath {
  const seed = Math.floor(keyedRng(JSON.stringify(['league-path',year,club,key]))() * 0x100000000);
  const visitor = holder && leaguePathVisitors(year).includes(holder) ? holder : undefined;
  const exempt = direct || holder === club ? club : visitor;
  return { v: 1, year, club, seed, ...(exempt ? { exempt } : {}),
    ...(direct && visitor ? { secondExempt: visitor } : {}), calls: [] };
}

// German entrants have one tie, always over two legs. The draw picks the
// actual opposing slot and venue order. Both slots start level in this model.
// Both legs took place in August. See scripts/qa/germanOpeningFields.py.
const germanDraws: Readonly<Record<number, [opponent: string, country: string, homeFirst: boolean, firstAugust: number, secondAugust: number]>> = {
  2005: ['Basel', 'Switzerland', false, 10, 24],
  2006: ['Osasuna', 'Spain', true, 9, 22],
  2007: ['Dinamo Zagreb', 'Croatia', true, 15, 29],
  2008: ['Atlético Madrid', 'Spain', true, 13, 27],
  2009: ['Timișoara', 'Romania', false, 18, 26],
  2010: ['Sampdoria', 'Italy', true, 18, 24],
  2011: ['FC Zürich', 'Switzerland', true, 17, 23],
  2012: ['Dynamo Kyiv', 'Ukraine', true, 21, 29],
  2013: ['PAOK', 'Greece', true, 21, 27],
  2014: ['Copenhagen', 'Denmark', false, 19, 27],
  2015: ['Lazio', 'Italy', false, 18, 26],
  2016: ['Young Boys', 'Switzerland', false, 16, 24],
  2017: ['Liverpool', 'England', true, 15, 23],
};

export function germanLegDay(year: number, leg: number) {
  const draw = germanDraws[year];
  if (draw && (leg === 1 || leg === 2)) return year + '-08-' + String(leg === 1 ? draw[3] : draw[4]).padStart(2, '0');
}

export function germanLegDate(path: LeaguePath, leg: number) {
  const day = path.german === 1 && germanLegDay(path.year, leg);
  if (day) return Number(day.slice(-2)) + ' Aug ' + path.year;
}

export function openGermanQualifier(year: number, club: string, edition: string): LeaguePath {
  const seed = Math.floor(keyedRng(JSON.stringify(['german-entry-1', year, club, edition]))() * 0x100000000);
  return { v: 1, german: 1, year, club, seed, calls: [] };
}

// The dates belong to the qualifying slot, including the return leg in
// Athens on 3 September 2007. See scripts/qa/spanishQualifyingDates.py.
const spanishDraws: Readonly<Record<string, [opponent: string, country: string, homeFirst: boolean, first: string, second: string]>> = {
  '2006-3': ['Red Bull Salzburg', 'Austria', false, '08-09', '08-22'],
  '2006-4': ['Hamburg', 'Germany', false, '08-09', '08-22'],
  '2007-3': ['AEK Athens', 'Greece', true, '08-15', '09-03'],
  '2007-4': ['Elfsborg', 'Sweden', true, '08-14', '08-29'],
  '2008-3': ['Wisła Kraków', 'Poland', true, '08-13', '08-26'],
  '2008-4': ['Schalke 04', 'Germany', false, '08-13', '08-27'],
  '2009-4': ['Panathinaikos', 'Greece', false, '08-19', '08-25'],
  '2010-4': ['Braga', 'Portugal', false, '08-18', '08-24'],
  '2011-4': ['Odense', 'Denmark', false, '08-17', '08-23'],
  '2012-4': ['Panathinaikos', 'Greece', true, '08-22', '08-28'],
  '2013-4': ['Lyon', 'France', false, '08-20', '08-28'],
  '2014-4': ['Napoli', 'Italy', false, '08-19', '08-27'],
  '2015-4': ['Monaco', 'France', true, '08-19', '08-25'],
  '2016-4': ['Monaco', 'France', true, '08-17', '08-23'],
  '2017-4': ['İstanbul Başakşehir', 'Turkey', false, '08-16', '08-22'],
};

export function qualifyingLegDay(path: LeaguePath, leg: number, round = 0) {
  if (path.frenchThird && (leg === 1 || leg === 2)) return frenchQualifyingCalendar(path.year, path.club)?.days[2 * round + leg - 1];
  if (path.frenchDirect && (leg === 1 || leg === 2)) return fourthDraws[path.year]?.days[2 * round + leg - 1];
  if (path.german === 1) return germanLegDay(path.year, leg);
  if (!path.spanish || (leg !== 1 && leg !== 2)) return;
  const draw = spanishDraws[`${path.year}-${path.spanish}`];
  if (draw) return path.year + '-' + draw[leg === 1 ? 3 : 4];
}

export function qualifyingDateLabel(day: string, club?: string) {
  const year = Number(day.slice(0, 4));
  if (alternateLegs(year, club)?.includes(day) && !frenchThirdDays[year]?.includes(day)) {
    return Number(day.slice(-2)) + ' Aug ' + year + ' (simulated move for Ligue 1)';
  }
  const month = day.slice(5, 7);
  return Number(day.slice(-2)) + (month === '07' ? ' Jul ' : month === '09' ? ' Sep ' : ' Aug ') + day.slice(0, 4);
}

export function qualifyingLegDate(path: LeaguePath, leg: number, round = 0) {
  const day = qualifyingLegDay(path, leg, round);
  if (day) return qualifyingDateLabel(day, path.frenchThird ? path.club : undefined);
}

export function openSpanishQualifier(year: number, club: string, edition: string, position: 3 | 4): LeaguePath {
  const seed = Math.floor(keyedRng(JSON.stringify(['spanish-entry-1', year, position, club, edition]))() * 0x100000000);
  return { v: 1, spanish: position, year, club, seed, calls: [] };
}

function oneTieDraw(path: LeaguePath) {
  return path.german === 1 ? germanDraws[path.year] : spanishDraws[`${path.year}-${path.spanish}`];
}

function fixedQualifier(path: LeaguePath, simulate: boolean, draws: DrawSlot[]): PathView {
  const view: PathView = { rounds: [], through: false, winners: [] };
  const mine: Slot = [path.club, path.frenchThird ? 'France' : path.spanish ? 'Spain' : 'Germany', 1];
  for (const [round, [name, country, homeFirst]] of draws.entries()) {
    const rival: Slot = [name, country, 1];
    const count = simulate ? 2 : Math.min(2, path.calls.length - 2 * round);
    const tie = pathTie(path, homeFirst ? mine : rival, homeFirst ? rival : mine, round, count);
    view.rounds.push([tie]);
    if (count < 2) {
      const index = homeFirst ? 0 : 1;
      view.next = { home: tie.teams[count], away: tie.teams[1 - count], leg: count + 1, round,
        lead: tie.aggregate[index] - tie.aggregate[1 - index] };
      return view;
    }
    if (tie.winner !== path.club || round === draws.length - 1) {
      view.winners = [tie.winner!];
      view.through = tie.winner === path.club;
      return view;
    }
  }
  return view;
}

export function validCall(value: unknown): value is PathCall {
  return value === 'attack' || value === 'balance' || value === 'contain';
}

export function validLeaguePath(input: LeaguePath | null | undefined, expected?: LeaguePath): input is LeaguePath {
  if (!input || input.v !== 1 || !Number.isInteger(input.year) || typeof input.club !== 'string'
    || !input.club.trim() || input.club.length > 100 || input.club.includes('|')
    || !Number.isSafeInteger(input.seed) || input.seed < 0 || input.seed >= 0x100000000
    || !Array.isArray(input.calls) || input.calls.length > 4 || !Array.from(input.calls).every(validCall)) return false;
  if (expected && (input.year !== expected.year || input.club !== expected.club || input.seed !== expected.seed
    || input.frenchThird !== expected.frenchThird
    || input.german !== expected.german || input.spanish !== expected.spanish
    || input.exempt !== expected.exempt || input.secondExempt !== expected.secondExempt)) return false;
  if (input.frenchThird !== undefined) {
    const draws = earlyThirdDraws[input.year];
    if (input.frenchThird !== 1 || !draws || input.calls.length > 2 * draws.length
      || !frenchOrder[input.year - 1].includes(input.club)
      || input.frenchDirect !== undefined || input.german !== undefined || input.spanish !== undefined
      || input.exempt !== undefined || input.secondExempt !== undefined) return false;
    return input.calls.length <= 2 || leaguePathView({ ...input, calls: input.calls.slice(0, 2) }).next?.round === 1;
  }
  if (input.frenchDirect !== undefined) {
    const edition = fourthDraws[input.year];
    if (!edition || input.german !== undefined || input.spanish !== undefined || input.secondExempt !== undefined
      || !Array.isArray(input.frenchDirect) || input.frenchDirect.length !== 3
      || new Set([input.club, ...input.frenchDirect]).size !== 4
      || ![input.club, ...input.frenchDirect].every(c => frenchOrder[input.year - 1].includes(c))
      || (input.exempt !== undefined && !edition.entrants.some(([name]) => name && name === input.exempt))
      || (expected && (!expected.frenchDirect || input.frenchDirect.some((name, i) => expected.frenchDirect![i] !== name)))) return false;
    return input.calls.length <= 2 || leaguePathView({ ...input, calls: input.calls.slice(0, 2) }).next?.round === 1;
  }
  if (expected?.frenchDirect) return false;
  if (input.spanish !== undefined && (input.german !== undefined || (input.spanish !== 3 && input.spanish !== 4))) return false;
  if (input.german === 1 || input.spanish !== undefined) {
    const draw = oneTieDraw(input);
    return !!draw && input.club !== draw[0] && input.calls.length <= 2
      && input.exempt === undefined && input.secondExempt === undefined;
  }
  if (input.german !== undefined || !leaguePathYear(input.year)) return false;
  if (input.exempt !== undefined && input.exempt !== input.club && !leaguePathVisitors(input.year).includes(input.exempt)) return false;
  if (input.exempt === input.club && input.calls.length) return false;
  if (input.secondExempt !== undefined && (input.exempt !== input.club || !leaguePathVisitors(input.year).includes(input.secondExempt))) return false;
  const legs = qualifyingLegs(input.year, 0);
  if (input.calls.length > legs + 2) return false;
  if (input.calls.length > legs) {
    const q3 = leaguePathView({ ...input, calls: input.calls.slice(0, legs) });
    if (q3.next?.round !== 1) return false;
  }
  return true;
}

type Score = [number, number];
export interface PathLeg {
  home: string;
  away: string;
  goals: Score;
  extra?: Score;
  shootout?: { score: Score; kicks: string };
  call?: PathCall;
}
export interface PathTie {
  teams: [string, string];
  legs: PathLeg[];
  aggregate: Score;
  winner?: string;
  byAwayGoals?: true;
}
export interface PathView {
  rounds: PathTie[][];
  next?: { home: string; away: string; leg: number; round: number; lead: number };
  through: boolean;
  winners: string[];
}

// The coefficient sets a modest prior for the slot. The simulated French side
// receives the rating of its slot, not a claim about its own real coefficient.
function pathTie(path: LeaguePath, first: Slot, second: Slot, round: number, count: number): PathTie {
  const tie: PathTie = { teams: [first[0], second[0]], legs: [], aggregate: [0, 0] };
  const i = tie.teams.indexOf(path.club);
  for (let leg = 0; leg < count; leg++) {
    const [home, away] = leg === 0 ? [first, second] : [second, first];
    const call = i < 0 ? undefined : path.calls[(round ? qualifyingLegs(path.year, 0) : 0) + leg] ?? 'balance';
    const random = keyedRng(JSON.stringify([path.seed, round, home[0], away[0]]));
    const delta = Math.max(-0.47, Math.min(0.47, 0.28 * Math.log(home[2] / away[2])));
    const lead = tie.aggregate[leg] - tie.aggregate[1 - leg];
    const approach = (mine: boolean, margin: number) => mine ? call
      : margin < 0 ? 'attack' : margin > 0 ? 'contain' : 'balance';
    const getRate = (team: PathCall | undefined, opponent: PathCall | undefined) =>
      (team === 'attack' ? 0.38 : team === 'contain' ? -0.36 : 0)
      + (opponent === 'attack' ? 0.29 : opponent === 'contain' ? -0.31 : 0);
    const a = approach(i === leg, lead), b = approach(i === 1 - leg, -lead);
    const rates = [1.47 + delta + getRate(a, b), 1.17 - delta + getRate(b, a)];
    const goals: Score = [poissonGoals(rates[0], random), poissonGoals(rates[1], random)];
    const game: PathLeg = { home: home[0], away: away[0], goals, ...(call ? { call } : {}) };
    tie.legs.push(game);
    tie.aggregate[leg] += goals[0];
    tie.aggregate[1 - leg] += goals[1];
    if (leg + 1 < qualifyingLegs(path.year, round)) continue;
    // The shared tiebreaker reads both legs from the first host's perspective.
    // Re-evaluate after extra time, when an away goal can still decide the tie.
    const result = () => {
      const firstGoals = tie.legs[0].goals;
      const leg1 = { homeGoals: firstGoals[0], awayGoals: firstGoals[1] };
      const leg2 = { homeGoals: tie.aggregate[0] - firstGoals[0], awayGoals: tie.aggregate[1] - firstGoals[1] };
      return uclTieOutcome({ leg1, leg2 }, awayGoalsInQualifying(path.year, round));
    };
    let outcome = result();
    if (!outcome.winner) {
      game.extra = [poissonGoals(rates[0] / 3, random), poissonGoals(rates[1] / 3, random)];
      tie.aggregate[leg] += game.extra[0];
      tie.aggregate[1 - leg] += game.extra[1];
      outcome = result();
    }
    if (!outcome.winner) {
      game.shootout = penalties(random);
      tie.winner = game.shootout.score[0] > game.shootout.score[1] ? game.home : game.away;
    } else {
      tie.winner = tie.teams[outcome.winner === 'home' ? 0 : 1];
      if (outcome.byAwayGoals) tie.byAwayGoals = true;
    }
  }
  return tie;
}

/** Rebuild solely from the compact decisions. No unplayed scores are written or shown.
 * Only the explicit season simulation plays outstanding legs with balanced tactics. */
export function leaguePathView(path: LeaguePath, simulate = false): PathView {
  const view: PathView = { rounds: [], through: false, winners: [] };
  if (!validLeaguePath(path)) return view;
  if (path.german === 1 || path.spanish) return fixedQualifier(path, simulate, [oneTieDraw(path)]);
  if (path.frenchThird) return fixedQualifier(path, simulate, earlyThirdDraws[path.year]!);
  const edition = path.frenchDirect ? fourthDraws[path.year]! : editions[path.year];
  const field: Slot[] = edition.entrants.map(([name, nation, coefficient]) => {
    if ((name || path.club) === path.exempt) return edition.reserve;
    if (name === path.secondExempt) return alternatives[path.year];
    return [name || path.club, nation, coefficient];
  });
  if (new Set(field.map(s => s[0])).size !== 8) return view;
  // In 2020 a direct French berth sent the Russian third straight to the playoff.
  const bye = path.year === 2020 && path.exempt === path.club ? field[6] : undefined;
  let slots = bye ? field.slice(0, 6) : field;
  for (let round = 0; round < 2; round++) {
    const ties: PathTie[] = [];
    const participatory = slots.some(([name]) => name === path.club);
    const legs = qualifyingLegs(path.year, round);
    const played = path.calls.length - (round ? qualifyingLegs(path.year, 0) : 0);
    const count = simulate || !participatory ? legs : Math.max(0, Math.min(legs, played));
    for (let i = 0; i < slots.length; i += 2) ties.push(pathTie(path, slots[i], slots[i+1], round, count));
    view.rounds.push(ties);
    if (count < legs) {
      const own = ties.find(t => t.teams.includes(path.club))!;
      const i = own.teams.indexOf(path.club);
      view.next = { home: own.teams[count], away: own.teams[1-count], leg: count + 1, round,
        lead: own.aggregate[i] - own.aggregate[1-i] };
      return view;
    }
    if (round === 0) slots = edition.playoff.map(index =>
      bye && index === 3 ? bye : field.find(([name]) => name === ties[index].winner)!);
    else view.winners = ties.map(t => t.winner!);
  }
  view.through = view.winners.includes(path.club);
  return view;
}

export function callLeaguePath(path: LeaguePath, index: number, call: PathCall): LeaguePath | null {
  if (!validLeaguePath(path) || index !== path.calls.length || !validCall(call) || !leaguePathView(path).next) return null;
  return { ...path, calls: [...path.calls, call] };
}
