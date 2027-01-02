import { keyedRng } from './keyedRng';
import { nationsLeagueMatchDays, nationsLeagueSchedule } from './soccerNationsLeagueDates';
import { isoDate } from './calDate';
import { readSeasonRatingPath, seasonOverallAtRound } from './careerSeasonRatings';
import type { SeniorWindow } from './soccerCareerSeniorWindows';
import type { SquadCall } from './soccerInternational';
import { shuffled } from './keyedShuffle';
import { internationalShareOfMatch, internationalShootout, nationStrength, playerMatchStats, simInternationalMatch, type IntlTableRow, type PlayerForm } from './soccerInternational';
import { pickSquad } from './soccerInternationalSquads';

// The 2026/27 draw is cross-checked against the published competition tables.
// https://www.uefa.com/uefanationsleague/news/02a2-1fe8e0405d9d-cc8f1ee7068b-1000--draw-for-the-league-phase-of-the-2026-27-uefa-nations-league/
// https://www.skysports.com/football/competitions/uefa-nations-league/table
// Country labels match the existing Soccer Career nationality keys.
export const NATIONS_LEAGUE_2026_GROUPS = {
  A1: ['France', 'Italy', 'Belgium', 'Turkey'],
  A2: ['Germany', 'Netherlands', 'Serbia', 'Greece'],
  A3: ['Spain', 'Croatia', 'England', 'Czech Republic'],
  A4: ['Portugal', 'Denmark', 'Norway', 'Wales'],
  B1: ['Scotland', 'Switzerland', 'Slovenia', 'North Macedonia'],
  B2: ['Hungary', 'Ukraine', 'Georgia', 'Northern Ireland'],
  B3: ['Israel', 'Austria', 'Ireland', 'Kosovo'],
  B4: ['Poland', 'Bosnia & Herzegovina', 'Romania', 'Sweden'],
  C1: ['Albania', 'Finland', 'Belarus', 'San Marino'],
  C2: ['Montenegro', 'Armenia', 'Cyprus', 'Latvia'],
  C3: ['Kazakhstan', 'Slovakia', 'Faroe Islands', 'Moldova'],
  C4: ['Iceland', 'Bulgaria', 'Estonia', 'Luxembourg'],
  D1: ['Gibraltar', 'Malta', 'Andorra'],
  D2: ['Lithuania', 'Azerbaijan', 'Liechtenstein'],
} as const;

type Group = keyof typeof NATIONS_LEAGUE_2026_GROUPS;
type League = 'A' | 'B' | 'C' | 'D';
type RankedLeagues = Record<League, readonly string[]>;
type PlayOff = { home: string; away: string; winner: string };
type GroupMatch = { group: Group; home: string; away: string; homeGoals: number; awayGoals: number };
type GroupRow = IntlTableRow & { awayGoals: number; awayWins: number };
const GROUP_KEYS = Object.keys(NATIONS_LEAGUE_2026_GROUPS) as Group[];

// Annex C access list, with the March playoff results resolved in the September regulations.
// https://documents.uefa.com/r/Regulations-of-the-UEFA-Nations-League-2026/27/Annex-C-2026/27-Final-UEFA-Nations-League-Access-List-and-Overall-Rankings-Online
const ACCESS_ORDER = new Map([
  'Portugal', 'Spain', 'France', 'Germany', 'Italy', 'Netherlands', 'Denmark', 'Croatia',
  'Serbia', 'Belgium', 'England', 'Norway', 'Wales', 'Czech Republic', 'Greece', 'Turkey',
  'Scotland', 'Hungary', 'Poland', 'Israel', 'Switzerland', 'Bosnia & Herzegovina', 'Austria', 'Ukraine',
  'Slovenia', 'Georgia', 'Ireland', 'Romania', 'Sweden', 'North Macedonia', 'Northern Ireland', 'Kosovo',
  'Iceland', 'Albania', 'Montenegro', 'Kazakhstan', 'Finland', 'Slovakia', 'Bulgaria', 'Armenia',
  'Belarus', 'Faroe Islands', 'Cyprus', 'Estonia', 'Latvia', 'Luxembourg', 'Moldova', 'San Marino',
  'Azerbaijan', 'Lithuania', 'Gibraltar', 'Malta', 'Liechtenstein', 'Andorra',
].map((nation, index) => [nation, index]));

/** Each drawn group plays home and away within its league phase. */
export function nationsLeague2026Fixtures() {
  const fixtures: { group: Group; home: string; away: string }[] = [];
  for (const group of GROUP_KEYS) {
    const nations: readonly string[] = NATIONS_LEAGUE_2026_GROUPS[group];
    for (const home of nations) {
      for (const away of nations) {
        if (home !== away) fixtures.push({ group, home, away });
      }
    }
  }
  return fixtures;
}

function tableFor(nations: readonly string[], matches: readonly GroupMatch[]) {
  const rows = new Map(nations.map(nation => [nation, {
    nation, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, awayGoals: 0, awayWins: 0,
  }]));
  for (const { home, away, homeGoals, awayGoals } of matches) {
    const h = rows.get(home);
    const a = rows.get(away);
    if (!h || !a) continue;
    h.played++;
    a.played++;
    h.gf += homeGoals;
    h.ga += awayGoals;
    a.gf += awayGoals;
    a.ga += homeGoals;
    a.awayGoals += awayGoals;
    if (homeGoals > awayGoals) {
      h.won++;
      h.points += 3;
      a.lost++;
    } else if (awayGoals > homeGoals) {
      a.won++;
      a.awayWins++;
      a.points += 3;
      h.lost++;
    } else {
      h.drawn++;
      a.drawn++;
      h.points++;
      a.points++;
    }
  }
  return rows;
}

const goalDifference = (a: GroupRow, b: GroupRow) => (b.gf - b.ga) - (a.gf - a.ga);
const miniOrder = (a: GroupRow, b: GroupRow) => b.points - a.points || goalDifference(a, b) || b.gf - a.gf;
const groupFallback = (a: GroupRow, b: GroupRow) => goalDifference(a, b) || b.gf - a.gf
  || b.awayGoals - a.awayGoals || b.won - a.won || b.awayWins - a.awayWins
  || ACCESS_ORDER.get(a.nation)! - ACCESS_ORDER.get(b.nation)!;

// UEFA article 15 reapplies the head-to-head criteria to any smaller tied subset.
// After scored match criteria, the simulation uses the official access list. It omits disciplinary points.
// https://documents.uefa.com/r/Regulations-of-the-UEFA-Nations-League-2026/27/Article-15-Equality-of-points-league-phase-Online
function orderTied(rows: GroupRow[], matches: readonly GroupMatch[]): GroupRow[] {
  if (rows.length < 2) return rows;
  const mini = tableFor(rows.map(row => row.nation), matches);
  const compare = (a: GroupRow, b: GroupRow) => miniOrder(mini.get(a.nation)!, mini.get(b.nation)!);
  const sorted = [...rows].sort(compare);
  const bands: GroupRow[][] = [];
  for (const row of sorted) {
    const last = bands.at(-1);
    if (last && compare(row, last[0]) === 0) last.push(row);
    else bands.push([row]);
  }
  return bands.length === 1 ? sorted.sort(groupFallback) : bands.flatMap(band => orderTied(band, matches));
}

export function nationsLeague2026GroupTables(matches: readonly GroupMatch[]) {
  return leagueTables(NATIONS_LEAGUE_2026_GROUPS, matches);
}

function leagueTables<G extends Group>(groups: Record<G, readonly string[]>, matches: readonly GroupMatch[]) {
  return Object.fromEntries((Object.keys(groups) as G[]).map(group => {
    const games = matches.filter(match => match.group === group);
    const rows = [...tableFor(groups[group], games).values()].sort((a, b) => b.points - a.points);
    const byPoints = new Map<number, GroupRow[]>();
    for (const row of rows) {
      const level = byPoints.get(row.points);
      if (level) level.push(row);
      else byPoints.set(row.points, [row]);
    }
    return [group, [...byPoints.values()].flatMap(level => orderTied(level, games))];
  })) as Record<G, GroupRow[]>;
}

export function simulateNationsLeague2026Groups(seed: string) {
  const matches = nationsLeague2026Fixtures().map(fixture => {
    const random = keyedRng(`nations-league|2026|${seed}|${fixture.home}|${fixture.away}`);
    return { ...fixture, ...matchScore(fixture.home, fixture.away, random, false) };
  });
  return { matches, tables: nationsLeague2026GroupTables(matches) };
}

type Goals = { homeGoals: number; awayGoals: number };
type KnockoutMatch = Goals & { home: string; away: string; extraTime?: Goals; penalties?: string };
type TwoLegTie = PlayOff & { legs: [KnockoutMatch, KnockoutMatch] };
type SingleLegTie = KnockoutMatch & { winner: string };

function matchScore(home: string, away: string, random: () => number, neutral: boolean, minutes = 90): Goals {
  const { a, b } = simInternationalMatch(nationStrength(home), nationStrength(away), false,
    neutral ? 0 : 0.20, neutral ? 0 : -0.08, random, minutes);
  return { homeGoals: a, awayGoals: b };
}

// Article 18 settles ties on the combined score. Third place skips extra time.
// https://documents.uefa.com/r/Regulations-of-the-UEFA-Nations-League-2026/27/Article-18-Extra-time-and-penalty-shoot-outs-Online
function settleMatch(match: KnockoutMatch, firstLegMargin: number, random: () => number, neutral: boolean, extraTime = true) {
  let margin = firstLegMargin + match.homeGoals - match.awayGoals;
  if (margin === 0 && extraTime) {
    match.extraTime = matchScore(match.home, match.away, random, neutral, 30);
    margin = match.extraTime.homeGoals - match.extraTime.awayGoals;
  }
  if (margin !== 0) return margin > 0 ? match.home : match.away;
  match.penalties = internationalShootout(nationStrength(match.home), nationStrength(match.away), random) ? match.home : match.away;
  return match.penalties;
}

function twoLegs(home: string, away: string, random: () => number): TwoLegTie {
  const first = { home, away, ...matchScore(home, away, random, false) };
  const second = { home: away, away: home, ...matchScore(away, home, random, false) };
  const winner = settleMatch(second, first.awayGoals - first.homeGoals, random, false);
  return { home, away, winner, legs: [first, second] };
}

function singleLeg(home: string, away: string, random: () => number, extraTime = true): SingleLegTie {
  const match = { home, away, ...matchScore(home, away, random, true) };
  const winner = settleMatch(match, 0, random, true, extraTime);
  return { ...match, winner };
}

function rankLeague(tables: GroupRow[][]): string[] {
  return Array.from({ length: tables[0].length }, (_, place) => tables.map(rows => rows[place])
    .sort((a, b) => b.points - a.points || groupFallback(a, b)).map(row => row.nation)).flat();
}

const loser = (match: PlayOff) => match.winner === match.home ? match.away : match.home;

function quarterfinalDraw(winners: readonly string[], runnersUp: string[], tables: Partial<Record<Group, GroupRow[]>>, random: () => number) {
  const groupOf = new Map(Object.entries(tables).flatMap(([group, rows]) => rows.map(row => [row.nation, group] as const)));
  const draw = (teams: string[], chosen: string[]): string[] | undefined => {
    if (!teams.length) return chosen;
    for (const nation of shuffled(teams, random)) {
      if (groupOf.get(nation) === groupOf.get(winners[chosen.length])) continue;
      const rest = draw(teams.filter(other => other !== nation), [...chosen, nation]);
      if (rest) return rest;
    }
  };
  return draw(runnersUp, [])!.map((runner, i) => twoLegs(runner, winners[i], random));
}

function finalFourFrom(quarterfinals: readonly TwoLegTie[], random: () => number) {
  const [one, two, three, four] = shuffled(quarterfinals.map(tie => tie.winner), random);
  const semifinals = [singleLeg(one, two, random), singleLeg(three, four, random)];
  const final = singleLeg(semifinals[0].winner, semifinals[1].winner, random);
  const thirdPlace = singleLeg(loser(semifinals[0]), loser(semifinals[1]), random, false);
  return { semifinals, final, thirdPlace };
}

function leaguePlayoffs(higher: readonly string[], lower: readonly string[], random: () => number) {
  return shuffled(lower, random).map((nation, i) => twoLegs(nation, higher[i], random));
}

// Articles 16 and 17 give the higher seed the second leg at home.
export function simulateNationsLeague2026(seed: string) {
  const { matches, tables } = simulateNationsLeague2026Groups(seed);
  const rankings: RankedLeagues = {
    A: rankLeague([tables.A1, tables.A2, tables.A3, tables.A4]),
    B: rankLeague([tables.B1, tables.B2, tables.B3, tables.B4]),
    C: rankLeague([tables.C1, tables.C2, tables.C3, tables.C4]),
    D: rankLeague([tables.D1, tables.D2]),
  };
  const random = keyedRng(`nations-league|2026|${seed}|knockout`);
  const quarterfinals = quarterfinalDraw(rankings.A.slice(0, 4), rankings.A.slice(4, 8), tables, random);
  const ab = leaguePlayoffs(rankings.A.slice(10, 14), rankings.B.slice(4, 8), random);
  const bc = leaguePlayoffs(rankings.B.slice(12), rankings.C.slice(4, 8), random);
  const finals = finalFourFrom(quarterfinals, random);
  const { final, thirdPlace } = finals;

  const leagues = nationsLeague2026NextLeagues(rankings, ab, bc)!;
  const interimOrder = [...rankings.A, ...rankings.B, ...rankings.C, ...rankings.D];
  const interim = (nation: string) => interimOrder.indexOf(nation);
  const finalFour = [final.winner, loser(final), thirdPlace.winner, loser(thirdPlace)];
  const nextLeagues = {
    A: [...finalFour, ...leagues.A.filter(nation => !finalFour.includes(nation)).sort((a, b) => interim(a) - interim(b))],
    B: [...leagues.B.slice(0, 6).sort((a, b) => interim(a) - interim(b)), ...leagues.B.slice(6, 10),
      ...leagues.B.slice(10).sort((a, b) => interim(a) - interim(b))],
    C: [...leagues.C.slice(0, 4).sort((a, b) => interim(a) - interim(b)), ...leagues.C.slice(4)],
  };
  return { matches, tables, rankings, quarterfinals, ab, bc, ...finals, nextLeagues };
}

type FutureLeague = Exclude<League, 'D'>;
type FutureGroup = `${FutureLeague}${1 | 2 | 3}`;
type FutureLeagues = Record<FutureLeague, readonly string[]>;

export type NationsLeagueMatch = KnockoutMatch & {
  stage: 'Group' | 'Quarterfinal' | 'Promotion playoff' | 'Semifinal' | 'Third place' | 'Final';
  venue: 'Home' | 'Away' | 'Neutral';
  leg?: 1 | 2;
  player?: ReturnType<typeof playerMatchStats>;
  playerOverall?: number;
  duty?: 'bench' | 'declined' | 'league' | 'cup' | 'omitted';
};

export interface NationsLeagueInvitation {
  start: string;
  end: string;
  overall: number;
  role: SquadCall['role'];
  rank?: number;
  places?: number;
  declined: boolean;
  conflicts: Record<string, 'league' | 'cup'>;
}

// One draw per release period. The live offer and season review share the
// same dated selection. Playing, declining and reloading cannot reroll it.
export function nationsLeagueInvitations(seed: string, nation: string, form: PlayerForm, debutFloor: number | undefined,
  path: unknown, rounds: number, windows: readonly SeniorWindow[], cupDates: readonly string[], declined: readonly string[]) {
  const ratings = readSeasonRatingPath(path);
  if (!ratings || !windows.length || !Number.isSafeInteger(rounds) || rounds < 1) return [];
  const schedule = nationsLeagueSchedule(windows[0].start.y, nation);
  const invitations: NationsLeagueInvitation[] = [];
  for (const window of windows) {
    const start = isoDate(window.start), end = isoDate(window.end);
    const games = schedule.filter(g => g.day >= start && g.day <= end);
    if (!games.length) continue;
    const overall = seasonOverallAtRound(ratings, window.before.round + 1, rounds);
    const call = debutFloor !== undefined && overall < debutFloor ? null
      : pickSquad(nation, { ...form, overall }, window.start.y, keyedRng(`nations-league-call|${seed}|${nation}|${start}`));
    const role = call?.called ? call.role : null;
    const conflicts: NationsLeagueInvitation['conflicts'] = {};
    for (const { day } of games) {
      if (window.clashes.some(m => isoDate(m.date) === day)) conflicts[day] = 'league';
      else if (cupDates.includes(day)) conflicts[day] = 'cup';
    }
    invitations.push({ start, end, role, overall, declined: !!role && declined.includes(start), conflicts,
      ...(call && { rank: call.myRank, places: call.places }) });
  }
  return invitations;
}

function groupSelection(seed: string, nation: string, day: string, call: NationsLeagueInvitation) {
  const draw = keyedRng(`nations-league-day|${seed}|${nation}|${day}`);
  const plays = !!call.role && (call.role !== 'Squad player' || draw() < 0.5);
  const duty: NationsLeagueMatch['duty'] = !call.role ? 'omitted' : call.declined ? 'declined'
    : call.conflicts[day] ?? (plays ? undefined : 'bench');
  return { duty, draw, unavailable: plays && !!duty };
}

// Resolve only the just-finished window. Leave future scores and selections
// hidden and book the caps once, at the season review.
export function nationsLeagueBreakApps(seed: string, nation: string, year: number, call: NationsLeagueInvitation) {
  return nationsLeagueSchedule(year, nation)
    .filter(g => g.day >= call.start && g.day <= call.end && !groupSelection(seed, nation, g.day, call).duty)
    .map(g => g.day);
}

export interface NationsLeagueDevelopment {
  path: readonly [opening: number, early: number, middle: number, late: number, closing: number];
  debutFloor?: number;
  invitations?: NationsLeagueInvitation[];
}

export interface NationsLeagueCampaign {
  year: number;
  nation: string;
  group: Group;
  table: IntlTableRow[];
  result: 'Winner' | 'Runner-up' | 'Third place' | 'Fourth place' | 'Quarterfinal' | 'Group stage';
  champion: string;
  nextLeague: FutureLeague;
  matches: NationsLeagueMatch[];
  apps: number;
  goals: number;
  assists: number;
  rating: number;
  selected: boolean;
  /** Declined or clashing games cannot turn into extra generic caps. */
  unavailableApps?: number;
}

export function readNationsLeagueCampaign(row: { year: number; nationsLeague?: NationsLeagueCampaign }) {
  const campaign = row.nationsLeague;
  if (campaign?.year !== row.year || !ACCESS_ORDER.has(campaign.nation) || !ACCESS_ORDER.has(campaign.champion)
    || !Array.isArray(campaign.table) || !Array.isArray(campaign.matches)) return;
  if (!campaign.table.some(team => team?.nation === campaign.nation)
    || campaign.table.some(team => !team || !ACCESS_ORDER.has(team.nation))
    || campaign.matches.some(match => !match || !ACCESS_ORDER.has(match.home) || !ACCESS_ORDER.has(match.away)
      || (match.home !== campaign.nation && match.away !== campaign.nation)
      || (match.player && !Number.isFinite(match.player.rating)))) return;
  return campaign;
}

// Selection is recorded for the whole edition. A match without a
// player line alone cannot tell us whether the player made the squad.
export function unusedNationsLeagueCall(campaign: NationsLeagueCampaign): boolean {
  return campaign.selected === true && campaign.apps === 0 && campaign.goals === 0 && campaign.assists === 0
    && campaign.rating === 0 && campaign.matches.length > 0 && campaign.matches.every(match => !match.player);
}

export function wonNationsLeague(row: { year: number; nationsLeague?: NationsLeagueCampaign }) {
  const campaign = readNationsLeagueCampaign(row);
  return campaign?.result === 'Winner' && campaign.champion === campaign.nation
    && campaign.matches.some(match => match.player) && campaign.matches.some(match => match.stage === 'Final');
}

// UEFA's 2028/29 format uses three pots per tier. See slides four and five.
// https://editorial.uefa.com/resources/02a5-20ab6d2f8514-897923904829-1000/ntc_review._compilation_of_slides_for_media.pdf
export function simulateNationsLeague2028(seed: string, year = 2028, previous = simulateNationsLeague2026(seed).nextLeagues as FutureLeagues) {
  const drawRandom = keyedRng(`nations-league|${year}|${seed}|pots`);
  const groups = {} as Record<FutureGroup, string[]>;
  const matches: GroupMatch[] = [];
  for (const league of ['A', 'B', 'C'] as const) {
    const pots = [0, 6, 12].map(start => shuffled(previous[league].slice(start, start + 6), drawRandom));
    for (const number of [1, 2, 3] as const) {
      const group = `${league}${number}` as const;
      const index = (number - 1) * 2;
      const nations = pots.flatMap(pot => pot.slice(index, index + 2));
      groups[group] = nations;
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          if (i === j) continue;
          const samePot = Math.floor(i / 2) === Math.floor(j / 2);
          // Across pots, matching pot slots host in one direction and crossed slots host in the other.
          const hosts = ((i + j) % 2 === 0) === (i < j);
          if (!samePot && !hosts) continue;
          const home = nations[i], away = nations[j];
          const random = keyedRng(`nations-league|${year}|${seed}|${home}|${away}`);
          matches.push({ group, home, away, ...matchScore(home, away, random, false) });
        }
      }
    }
  }
  const tables = leagueTables(groups, matches);
  const rankings = {
    A: rankLeague([tables.A1, tables.A2, tables.A3]),
    B: rankLeague([tables.B1, tables.B2, tables.B3]),
    C: rankLeague([tables.C1, tables.C2, tables.C3]),
  };
  const random = keyedRng(`nations-league|${year}|${seed}|knockout`);
  // Keep different groups apart and host the return leg at the higher seed in the simulated draw.
  const quarterfinals = quarterfinalDraw(rankings.A.slice(0, 4), rankings.A.slice(4, 8), tables, random);
  const ab = leaguePlayoffs(rankings.A.slice(9, 15), rankings.B.slice(3, 9), random);
  const bc = leaguePlayoffs(rankings.B.slice(9, 15), rankings.C.slice(3, 9), random);
  const finals = finalFourFrom(quarterfinals, random);
  const { final, thirdPlace } = finals;
  const finalFour = [final.winner, loser(final), thirdPlace.winner, loser(thirdPlace)];
  const nextLeagues = {
    A: [...finalFour, ...rankings.A.slice(0, 9).filter(nation => !finalFour.includes(nation)), ...ab.map(tie => tie.winner), ...rankings.B.slice(0, 3)],
    B: [...rankings.A.slice(15), ...ab.map(loser), ...bc.map(tie => tie.winner), ...rankings.C.slice(0, 3)],
    C: [...rankings.B.slice(15), ...bc.map(loser), ...rankings.C.slice(9)],
  };
  return { matches, tables, rankings, quarterfinals, ab, bc, ...finals, nextLeagues };
}

function editionFor(year: number, seed: string) {
  const firstEdition = simulateNationsLeague2026(seed);
  if (year === 2026) return firstEdition;
  let nextLeagues = firstEdition.nextLeagues;
  for (let edition = 2028; edition <= year; edition += 2) {
    const result = simulateNationsLeague2028(seed, edition, nextLeagues);
    if (edition === year) return result;
    nextLeagues = result.nextLeagues;
  }
  return firstEdition;
}

/** World results draw independently of player selection, so the same save has one qualification path. */
export function nationsLeagueCampaign(year: number, seed: string, nation: string, form: PlayerForm | null,
  development?: NationsLeagueDevelopment): NationsLeagueCampaign | undefined {
  if (year < 2026 || year % 2 || !ACCESS_ORDER.has(nation)) return;
  const edition = editionFor(year, seed);
  const group = (Object.keys(edition.tables) as Group[]).find(key => {
    const groups: Partial<Record<Group, GroupRow[]>> = edition.tables;
    return groups[key]?.some(row => row.nation === nation);
  })!;
  const groups: Partial<Record<Group, GroupRow[]>> = edition.tables;
  const table = groups[group]!.map(({ awayGoals: _awayGoals, awayWins: _awayWins, ...row }) => row);
  const involved = (fixture: { home: string; away: string }) => fixture.home === nation || fixture.away === nation;
  const knockout = (ties: TwoLegTie[], stage: 'Quarterfinal' | 'Promotion playoff') => ties.filter(involved).flatMap(tie =>
    tie.legs.map((match, i) => ({ ...match, stage, leg: (i + 1) as 1 | 2 })));
  const regular: (KnockoutMatch & { stage: NationsLeagueMatch['stage']; leg?: 1 | 2 })[] = [
    ...edition.matches.filter(involved).map(({ group: _group, ...match }) => ({ ...match, stage: 'Group' as const })),
    ...knockout(edition.quarterfinals, 'Quarterfinal'),
    ...knockout([...edition.ab, ...edition.bc], 'Promotion playoff'),
  ];
  const finals = [
    ...edition.semifinals.map(match => ({ match, stage: 'Semifinal' as const })),
    { match: edition.thirdPlace, stage: 'Third place' as const },
    { match: edition.final, stage: 'Final' as const },
  ];
  const matches: NationsLeagueMatch[] = regular.map(match => ({ ...match, venue: match.home === nation ? 'Home' : 'Away' }));
  for (const { match, stage } of finals) {
    if (involved(match)) matches.push({ ...match, stage, venue: 'Neutral' });
  }
  const random = keyedRng(`nations-league|${year}|${seed}|${nation}|player`);
  const invitations = development?.invitations;
  const dates = new Map<NationsLeagueMatch, { day: string; call: NationsLeagueInvitation }>();
  if (year === 2026 && invitations?.length) {
    const ordered = nationsLeagueMatchDays({ year, nation, group, matches });
    for (const { match, day } of ordered) {
      if (!day) continue;
      const call = invitations.find(i => day >= i.start && day <= i.end);
      if (call) dates.set(match, { day, call });
    }
    if (dates.size === matches.filter(m => m.stage === 'Group').length) {
      matches.splice(0, matches.length, ...ordered.map(m => m.match));
    } else dates.clear();
  }
  let unavailableApps = 0;
  const groupWindow = Math.ceil(matches.filter(match => match.stage === 'Group').length / 2);
  const squadAtOverall = new Map<number, ReturnType<typeof pickSquad>>();
  let selected = false;
  let apps = 0, goals = 0, assists = 0, ratings = 0;
  for (const [index, match] of matches.entries()) {
    if (!form) break;
    const checkpoint = match.stage === 'Group' ? (index < groupWindow ? 1 : 2) : match.leg ? 3 : 4;
    const dated = dates.get(match);
    const overall = dated?.call.overall ?? development?.path[checkpoint] ?? form.overall;
    const matchForm = overall === form.overall ? form : { ...form, overall };
    let role: SquadCall['role'];
    let draw = random;
    if (dated) {
      role = dated.call.role;
      const selection = groupSelection(seed, nation, dated.day, dated.call);
      if (!selection.duty || selection.duty === 'bench') selected = true;
      if (selection.duty) {
        match.duty = selection.duty;
        if (selection.unavailable) unavailableApps++;
        continue;
      }
      draw = selection.draw;
    } else {
      if (development?.debutFloor !== undefined && overall < development.debutFloor) continue;
      let squad = squadAtOverall.get(overall);
      if (!squad) {
        squad = pickSquad(nation, matchForm, year, random);
        squadAtOverall.set(overall, squad);
      }
      if (!squad.called) continue;
      selected = true;
      role = squad.role;
      if (role === 'Squad player' && random() >= 0.5) continue;
    }
    const home = match.home === nation;
    const teamGoals = home ? match.homeGoals + (match.extraTime?.homeGoals ?? 0) : match.awayGoals + (match.extraTime?.awayGoals ?? 0);
    match.player = playerMatchStats(matchForm, teamGoals, draw, true, internationalShareOfMatch(matchForm, role));
    if (development) match.playerOverall = overall;
    apps++;
    goals += match.player.goals;
    assists += match.player.assists;
    ratings += match.player.rating;
  }
  const result = involved(edition.final) ? edition.final.winner === nation ? 'Winner' : 'Runner-up'
    : involved(edition.thirdPlace) ? edition.thirdPlace.winner === nation ? 'Third place' : 'Fourth place'
    : edition.quarterfinals.some(involved) ? 'Quarterfinal' : 'Group stage';
  const nextLeague = (['A', 'B', 'C'] as const).find(league => edition.nextLeagues[league].includes(nation))!;
  return { year, nation, group, table, result, champion: edition.final.winner, nextLeague, matches,
    selected, apps, goals, assists, ...(unavailableApps && { unavailableApps }), rating: apps ? Math.round(ratings * 10 / apps) / 10 : 0 };
}

/** Article 19 of the September 2026 regulations governs the move from four to three leagues.
 *  https://documents.uefa.com/r/Regulations-of-the-UEFA-Nations-League-2026/27/Article-19-Individual-league-interim-overall-and-final-overall-rankings-Online
 *  https://www.figc.it/en/figc/news/nations-league-2026-27-set-for-changes-the-two-best-third-placed-teams-remain-in-league-a-with-only-the-two-worst-fourth-placed-sides-relegated-automatically-nd7l449n
 */
export function nationsLeague2026NextLeagues({ A, B, C, D }: RankedLeagues, ab: readonly PlayOff[], bc: readonly PlayOff[]) {
  const resolve = (higher: readonly string[], lower: readonly string[], ties: readonly PlayOff[]) => {
    if (ties.length !== higher.length || higher.length !== lower.length) return null;
    const seen = new Set<string>();
    for (const { home, away, winner } of ties) {
      const pairingFits = higher.includes(home) && lower.includes(away) || higher.includes(away) && lower.includes(home);
      if (!pairingFits || seen.has(home) || seen.has(away) || (winner !== home && winner !== away)) return null;
      seen.add(home);
      seen.add(away);
    }
    return {
      winners: ties.map(tie => tie.winner),
      losers: ties.map(tie => tie.winner === tie.home ? tie.away : tie.home),
    };
  };
  const rankings = { A, B, C, D };
  for (const league of ['A', 'B', 'C', 'D'] as const) {
    const teams: readonly string[] = Object.entries(NATIONS_LEAGUE_2026_GROUPS)
      .filter(([group]) => group.startsWith(league)).flatMap(([, group]) => [...group]);
    const ranking = rankings[league];
    if (ranking.length !== teams.length || new Set(ranking).size !== teams.length
      || ranking.some(nation => !teams.includes(nation))) return null;
  }
  const abResult = resolve(A.slice(10, 14), B.slice(4, 8), ab);
  const bcResult = resolve(B.slice(12), C.slice(4, 8), bc);
  if (!abResult || !bcResult) return null;
  return {
    A: [...A.slice(0, 10), ...B.slice(0, 4), ...abResult.winners],
    B: [...A.slice(14), ...abResult.losers, ...B.slice(8, 12), ...C.slice(0, 4), ...bcResult.winners],
    C: [...bcResult.losers, ...C.slice(8), ...D],
  };
}
