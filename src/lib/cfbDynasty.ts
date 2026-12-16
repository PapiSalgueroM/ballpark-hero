import { makeIdMinter, ensureLeagueEntityIds } from './entityIds';
import {
  buildRivalries, collegeSlate, enableProgramLayer, openProgramOffseason, recordProgramRound, rivalOf, seasonRivalries, sosTable,
  staffEdges, staffPayroll, strengthOfSchedule, windowFire, windowHire,
  type Coordinator, type ProgramSport, type ProgramStaff, type RivalKind, type RivalryResult, type Rivalry, type RivalrySeason,
  type SlateGame, type SlateSpec, type StaffRole, type StaffWindow,
} from './collegeProgram';
import { hash32, mulberry32 } from './leagueCore';
import { reviewCollegeRatings, type CollegeRatingReview, type CollegeRoundRating } from './collegeSeasonRating';
import { CFB_RIVALRY_SERIES } from '@/data/collegeRivalries';
/**
 * CFB Dynasty engine (2026-08-05). The college pillar of the sim suite.
 *
 * Real schools (a curated 40-program subset of the post-2024 realignment:
 * SEC and Big Ten at full flagship strength, ACC and Big 12 cores, and a
 * Group of Five bucket) with editorial prestige ratings. Every PLAYER is
 * fictional by design: rosters, recruits and transfers are generated names
 * with class years, so no real athlete's likeness is used anywhere.
 *
 * Season model: 12 rounds of one game each (4 cross-conference, then 8
 * conference games), conference championship games, then the real 12-team
 * College Football Playoff: the five conference champions auto-qualify,
 * seven at-larges fill the field, straight seeding by ranking (the 2025
 * format), byes for the top four, single elimination to the title.
 *
 * Round 1554, the real season (CfbState.format 1, from the first season that
 * starts after it ships; a season already under way keeps its old draw and
 * its old rivalry pairs to the end, cfbRivalries with its state):
 *   - the whole slate is set at kickoff and no regular season pair repeats
 *     (src/lib/collegeProgram.ts collegeSlate): weeks 1 to 4 out of
 *     conference, weeks 5 to 11 conference play with one non-conference date
 *     (two for a school whose in-league rival sits out a round of the odd
 *     sized ACC), week 12 rivalry week;
 *   - Notre Dame is an independent, as it really is: no conference, so no
 *     conference title game, and five ACC opponents a season, the average its
 *     ACC scheduling deal sets (ACC release 2014-10-21, theacc.com; WNDU
 *     2017-05-11 on the deal running 2026 to 2037; independence kept: NBC
 *     Sports 2014-05-22). Its real 2026 slate has six (fightingirish.com
 *     2026-01-23), so five is the average, not every year;
 *   - the 2026 Playoff: the four power conference champions get automatic
 *     spots, one more goes to the Group of Five, and Notre Dame is in if it
 *     ranks in the top 12 (fbschedules.com 2026-01-23, FootballScoop
 *     2026-08-06, Front Office Sports 2026-02-02). The sources differ on
 *     whether that fifth spot needs a conference title; the four Group of
 *     Five schools here are not one conference and play no title game, so the
 *     best ranked of them takes it, and the board says it in those words.
 *     There is no "G5 Championship" any more: no such game exists.
 *
 * Offseason: classes advance (FR to SR), seniors graduate, elite juniors
 * declare early, a 2-to-5-star recruiting board with scouting error and an
 * NIL budget that scales with prestige and success, plus a transfer portal.
 */

export type CfbPos = 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'DL' | 'LB' | 'DB' | 'K';
export type CfbClass = 'FR' | 'SO' | 'JR' | 'SR';

export interface CfbSchool {
  id: string;
  name: string;
  color: string;
  prestige: number; // 60-97 editorial
  /** Round 1554: 'IND' is Notre Dame, an independent. */
  conf: 'SEC' | 'B1G' | 'ACC' | 'B12' | 'G5' | 'IND';
}

/** Curated subset, post-2024 realignment memberships (Texas and Oklahoma in
 *  the SEC; USC, UCLA, Oregon and Washington in the Big Ten; Cal, Stanford
 *  and SMU in the ACC; Utah, Arizona and Colorado in the Big 12). */
export const CFB_SCHOOLS: CfbSchool[] = [
  // SEC (12)
  { id: 'ALA', name: 'Alabama', color: '#9E1B32', prestige: 95, conf: 'SEC' },
  { id: 'UGA', name: 'Georgia', color: '#BA0C2F', prestige: 96, conf: 'SEC' },
  { id: 'TEX', name: 'Texas', color: '#BF5700', prestige: 94, conf: 'SEC' },
  { id: 'OU', name: 'Oklahoma', color: '#841617', prestige: 88, conf: 'SEC' },
  { id: 'LSU', name: 'LSU', color: '#461D7C', prestige: 91, conf: 'SEC' },
  { id: 'TENN', name: 'Tennessee', color: '#FF8200', prestige: 89, conf: 'SEC' },
  { id: 'AUB', name: 'Auburn', color: '#0C2340', prestige: 84, conf: 'SEC' },
  { id: 'FLA', name: 'Florida', color: '#0021A5', prestige: 85, conf: 'SEC' },
  { id: 'A&M', name: 'Texas A&M', color: '#500000', prestige: 86, conf: 'SEC' },
  { id: 'MISS', name: 'Ole Miss', color: '#CE1126', prestige: 87, conf: 'SEC' },
  { id: 'MIZZ', name: 'Missouri', color: '#F1B82D', prestige: 82, conf: 'SEC' },
  { id: 'SCAR', name: 'South Carolina', color: '#73000A', prestige: 81, conf: 'SEC' },
  // Big Ten (12)
  { id: 'OSU', name: 'Ohio State', color: '#BB0000', prestige: 96, conf: 'B1G' },
  { id: 'MICH', name: 'Michigan', color: '#00274C', prestige: 92, conf: 'B1G' },
  { id: 'ORE', name: 'Oregon', color: '#154733', prestige: 93, conf: 'B1G' },
  { id: 'PSU', name: 'Penn State', color: '#041E42', prestige: 91, conf: 'B1G' },
  { id: 'USC', name: 'USC', color: '#990000', prestige: 87, conf: 'B1G' },
  { id: 'WASH', name: 'Washington', color: '#4B2E83', prestige: 84, conf: 'B1G' },
  { id: 'UCLA', name: 'UCLA', color: '#2D68C4', prestige: 78, conf: 'B1G' },
  { id: 'WISC', name: 'Wisconsin', color: '#C5050C', prestige: 81, conf: 'B1G' },
  { id: 'IOWA', name: 'Iowa', color: '#FFCD00', prestige: 82, conf: 'B1G' },
  { id: 'NEB', name: 'Nebraska', color: '#E41C38', prestige: 80, conf: 'B1G' },
  { id: 'IND', name: 'Indiana', color: '#990000', prestige: 79, conf: 'B1G' },
  { id: 'MSU', name: 'Michigan State', color: '#18453B', prestige: 77, conf: 'B1G' },
  // ACC (7, with Notre Dame listed among them)
  { id: 'CLEM', name: 'Clemson', color: '#F56600', prestige: 89, conf: 'ACC' },
  { id: 'FSU', name: 'Florida State', color: '#782F40', prestige: 85, conf: 'ACC' },
  { id: 'MIA', name: 'Miami', color: '#F47321', prestige: 86, conf: 'ACC' },
  /* Round 1554: Notre Dame is an independent in football (it played one
     season, 2020, as an ACC member, then went back). It keeps its place in this list on purpose: every engine
     loop walks this order, so moving it would reshuffle every older save. A
     season played before the round's format still counts it in the ACC
     (cfbConfOf). */
  { id: 'ND', name: 'Notre Dame', color: '#0C2340', prestige: 92, conf: 'IND' },
  { id: 'UNC', name: 'North Carolina', color: '#7BAFD4', prestige: 78, conf: 'ACC' },
  { id: 'LOU', name: 'Louisville', color: '#AD0000', prestige: 79, conf: 'ACC' },
  { id: 'SMU', name: 'SMU', color: '#0033A0', prestige: 80, conf: 'ACC' },
  { id: 'VT', name: 'Virginia Tech', color: '#630031', prestige: 76, conf: 'ACC' },
  // Big 12 (8)
  { id: 'UTAH', name: 'Utah', color: '#CC0000', prestige: 82, conf: 'B12' },
  { id: 'KSU', name: 'Kansas State', color: '#512888', prestige: 80, conf: 'B12' },
  { id: 'OKST', name: 'Oklahoma State', color: '#FF7300', prestige: 78, conf: 'B12' },
  { id: 'TCU', name: 'TCU', color: '#4D1979', prestige: 79, conf: 'B12' },
  { id: 'BAY', name: 'Baylor', color: '#154734', prestige: 77, conf: 'B12' },
  { id: 'ASU', name: 'Arizona State', color: '#8C1D40', prestige: 78, conf: 'B12' },
  { id: 'COL', name: 'Colorado', color: '#CFB87C', prestige: 79, conf: 'B12' },
  { id: 'ISU', name: 'Iowa State', color: '#C8102E', prestige: 76, conf: 'B12' },
  // Group of Five (4, compressed bucket)
  { id: 'BSU', name: 'Boise State', color: '#0033A0', prestige: 78, conf: 'G5' },
  { id: 'MEM', name: 'Memphis', color: '#003087', prestige: 72, conf: 'G5' },
  { id: 'TUL', name: 'Tulane', color: '#006747', prestige: 71, conf: 'G5' },
  { id: 'UNLV', name: 'UNLV', color: '#B10202', prestige: 69, conf: 'G5' },
];

export const CFB_SCHOOL_MAP = new Map(CFB_SCHOOLS.map(s => [s.id, s]));
/** Every group a school is listed under, in the order the board shows them. */
export const CFB_CONFS = ['SEC', 'B1G', 'ACC', 'B12', 'G5', 'IND'] as const;
/** Round 1554: the conferences that play a league schedule and a title game. */
export const CFB_LEAGUES = ['SEC', 'B1G', 'ACC', 'B12'] as const;
/** The groups a season before Round 1554's format played under, Notre Dame inside the ACC. */
const LEGACY_CONFS = ['SEC', 'B1G', 'ACC', 'B12', 'G5'] as const;
/** Round 1554: Notre Dame's ACC opponents a season, the average of its scheduling deal. */
export const ND_ACC_GAMES = 5;
/** Round 1554: an independent ranked this high is in the Playoff field (the 2026 rule). */
export const CFB_INDEPENDENT_CUT = 12;
export const CFB_ROUNDS = 12;
export const CONF_GAMES_START = 5; // rounds 5-12 are conference play

/** Round 728: the state each school is in, copied from src/data/colleges.ts
 *  (one row per school, each with its IPEDS unit id) and held against it by
 *  scripts/simCfbStaff.mjs, so rivalry week can pair in-state schools without
 *  this engine pulling the whole college quiz table into its chunk. SMU and
 *  Tulane are not in that table, so they have no state here and are never
 *  called an in-state game. */
export const CFB_SCHOOL_STATES: Record<string, string> = {
  ALA: 'Alabama', AUB: 'Alabama', UGA: 'Georgia', TEX: 'Texas', 'A&M': 'Texas', OU: 'Oklahoma',
  LSU: 'Louisiana', TENN: 'Tennessee', FLA: 'Florida', MISS: 'Mississippi', MIZZ: 'Missouri',
  SCAR: 'South Carolina', OSU: 'Ohio', MICH: 'Michigan', ORE: 'Oregon', PSU: 'Pennsylvania',
  USC: 'California', WASH: 'Washington', UCLA: 'California', WISC: 'Wisconsin', IOWA: 'Iowa',
  NEB: 'Nebraska', IND: 'Indiana', MSU: 'Michigan', CLEM: 'South Carolina', FSU: 'Florida',
  MIA: 'Florida', ND: 'Indiana', UNC: 'North Carolina', LOU: 'Kentucky', VT: 'Virginia',
  UTAH: 'Utah', KSU: 'Kansas', OKST: 'Oklahoma', TCU: 'Texas', BAY: 'Texas', ASU: 'Arizona',
  COL: 'Colorado', ISU: 'Iowa', BSU: 'Idaho', MEM: 'Tennessee', UNLV: 'Nevada',
};

/** Round 728: the last regular season week is rivalry week. */
export const CFB_RIVALRY_ROUND = 12;
/** A rivalry won by this many points or more swings the most. */
export const CFB_RIVAL_FULL_MARGIN = 21;
/** Points a game per point of coordinator edge, his unit against theirs. */
export const CFB_POINTS_PER_EDGE = 1.5;

let rivalryCache: Rivalry[] | null = null;
let oldRivalryCache: Rivalry[] | null = null;
/** Every school's rivalry week opponent. Built on first use rather than at
 *  module scope, the house rule for anything computed from an import.
 *  Round 1554: handed a season that started before the real format (an old
 *  save in the middle of one), the table that season started with. */
export function cfbRivalries(st?: RivalrySeason): Rivalry[] {
  return seasonRivalries(st, () => {
    /* Round 1554: the real series first (src/data/collegeRivalries.ts). */
    if (!rivalryCache) rivalryCache = buildRivalries(CFB_SCHOOLS, CFB_SCHOOL_STATES, CFB_RIVALRY_SERIES);
    return rivalryCache;
  }, () => {
    if (!oldRivalryCache) oldRivalryCache = buildRivalries(CFB_SCHOOLS, CFB_SCHOOL_STATES);
    return oldRivalryCache;
  });
}
export function cfbRivalOf(id: string, st?: RivalrySeason): { rival: string; kind: RivalKind; state?: string; name?: string } | null {
  return rivalOf(cfbRivalries(st), id);
}

/** Round 823: football's descriptor for the shared program glue. */
export const CFB_PROGRAM: ProgramSport = {
  schools: CFB_SCHOOLS,
  rivalFullMargin: CFB_RIVAL_FULL_MARGIN,
  rivalOf: cfbRivalOf,
  roleTitle: { OC: 'offensive coordinator', DC: 'defensive coordinator' },
  chairName: { OC: 'OC', DC: 'DC' },
};

export interface CfbPlayer {
  id: string;
  name: string;
  pos: CfbPos;
  cls: CfbClass;
  ovr: number;
  pot: number;
  stars: number; // recruiting pedigree 2-5
}

export interface CfbTeam {
  id: string;
  players: CfbPlayer[];
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  champion: boolean; // won its conference this season
  /* Round 728, all optional: a save from before it has none of them and
     plays exactly as it did (scripts/simCfbStaff.mjs holds that to a digest). */
  staff?: ProgramStaff;
  /** Strength points carried out of rivalry week into December, reset each offseason. */
  morale?: number;
  /** Everyone this team has played this season, conference title game included. */
  opps?: string[];
}

/** Round 728: my rivalry week result, kept until the offseason spends its
 *  recruiting swing. Round 823: the shape lives in the shared module now. */
export type CfbRivalryResult = RivalryResult;

/** Round 728: one line of my schedule. */
export type CfbSlateGame = SlateGame;

/** Round 728: the offseason hiring window, open for one season's offseason. */
export type CfbStaffWindow = StaffWindow;

export interface CfbState {
  worldId?: string;
  season: number;
  teams: Record<string, CfbTeam>;
  round: number; // 1..CFB_ROUNDS
  myTeam: string;
  nil: number; // my NIL budget for the next recruiting cycle
  natties: { season: number; team: string }[];
  myTitles: number;
  seasonsPlayed: number;
  heismanWinners: string[];
  completedSeasons?: import('./cfbSeasonArchive').CfbSeasonReceipt[];
  calendar?: import('./cfbSeasonCalendar').CfbSeasonCalendar;
  /** Round 728: present once the program layer (staff, rivalry week,
   *  strength of schedule) is on. Absent means the pre-728 game, untouched. */
  depth?: number;
  lastRivalry?: CfbRivalryResult | null;
  mySlate?: CfbSlateGame[];
  staffWindow?: CfbStaffWindow | null;
  /** Round 1554: 1 once a season has started under the real format (a fixed
   *  slate, Notre Dame independent, no Group of Five title game). Absent on
   *  every older save, which finishes the season it is in on the old draw
   *  and its old rivalry pairs (cfbRivalries handed the state). */
  format?: number;
  /** Round 1554: this season's whole schedule, built at kickoff. */
  slate?: CfbSlate | null;
  ratingReview?: CollegeRatingReview;
  ratingHistory?: CollegeRoundRating[];
}

/** Round 1554: a season's schedule. rounds[0] is week 1, each game home side first. */
export interface CfbSlate {
  season: number;
  rounds: [string, string][][];
  /** Present only if the slate builder ran out of tries and used the plain circle. */
  fallback?: boolean;
}

/* Round 568: this counter used to live at module scope, which restarts on
   every page load while the save does not, so a reload handed a new man an
   id a saved man already wore. See src/lib/entityIds.ts for the measurement
   and the rule. Call sites below are unchanged. */
const fid = makeIdMinter('c');

/** Round 568: repair a save written before the minter above. First holder
    keeps its id, every shadowed entity gets a fresh one, nobody is dropped.
    Loose lists (a draft class, a recruiting class, a portal) come from the
    same counter, so they are one id space with the rosters. */
export function ensureCfbIds(lg: CfbState, ...loose: (({ id: string }[]) | null | undefined)[]): number {
  return ensureLeagueEntityIds(fid, lg as never, ...loose);
}

const FIRST = ['Jaylen', 'Cade', 'Marcus', 'Deuce', 'Bryce', 'Trey', 'Xavier', 'Knox', 'Amari', 'Judd', 'Tyce', 'Rocco', 'Dax', 'Malachi', 'Beau', 'Kingston', 'Zeke', 'Landry', 'Colt', 'Rex'];
const LAST = ['Whitfield', 'Broussard', 'Callahan', 'Okafor', 'Ledoux', 'Maddox', 'Prather', 'Stallworth', 'Vann', 'Hollins', 'Beaumont', 'Rucker', 'Tatum', 'Winslow', 'Crowder', 'Delgado', 'Fontaine', 'Granger', 'Huxley', 'McCrae'];
export function cfbGenName(rng: () => number): string {
  return `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`;
}

const ROSTER_SHAPE: CfbPos[] = ['QB', 'RB', 'WR', 'WR', 'TE', 'OL', 'OL', 'DL', 'DL', 'LB', 'DB', 'DB'];
const CLASSES: CfbClass[] = ['FR', 'SO', 'JR', 'SR'];

function starsFor(prestige: number, rng: () => number): number {
  const roll = rng() * 100 + (prestige - 78);
  return roll > 92 ? 5 : roll > 70 ? 4 : roll > 35 ? 3 : 2;
}

export function initCfb(myTeam: string, rng: () => number = Math.random, opts: { depth?: boolean } = {}): CfbState {
  const st = initCfbLegacy(myTeam, rng);
  /* Round 728: every draw the pre-728 start made is made first and in the
     same order, so a legacy start is the same league it always was.
     Round 1554: switching the layer on builds the first season's slate. */
  if (opts.depth) cfbEnableDepth(st, rng);
  return st;
}

/**
 * Round 728: switch the program layer on. Every program gets an offensive
 * and a defensive coordinator at its own level, and the season log starts.
 * A new dynasty does this at the start; a save from before Round 728 does it
 * when its offseason closes, so the season it was in the middle of finishes
 * exactly as it would have.
 */
export function cfbEnableDepth(st: CfbState, rng: () => number): void {
  enableProgramLayer(st, CFB_PROGRAM, rng);
  /* Round 1554: the layer comes on at the turn of a season, so the slate can start with it. */
  ensureCfbSlate(st);
}

function initCfbLegacy(myTeam: string, rng: () => number): CfbState {
  const teams: Record<string, CfbTeam> = {};
  for (const s of CFB_SCHOOLS) {
    const players: CfbPlayer[] = ROSTER_SHAPE.map(pos => {
      const stars = starsFor(s.prestige, rng);
      const cls = CLASSES[Math.floor(rng() * 4)];
      const base = s.prestige - 14 + stars * 1.6 + (cls === 'FR' ? -2 : cls === 'SO' ? 0 : cls === 'JR' ? 2 : 3);
      const ovr = clampi(Math.round(base + rng() * 6 - 3), 55, 95);
      return { id: fid(), name: cfbGenName(rng), pos, cls, ovr, pot: clampi(ovr + (4 - CLASSES.indexOf(cls)) * 2 + Math.floor(rng() * 5), ovr, 99), stars };
    });
    teams[s.id] = { id: s.id, players, wins: 0, losses: 0, confWins: 0, confLosses: 0, champion: false };
  }
  return { season: 2026, teams, round: 1, myTeam, nil: nilBudgetFor(CFB_SCHOOL_MAP.get(myTeam)!.prestige, 0), natties: [], myTitles: 0, seasonsPlayed: 0, heismanWinners: [] };
}

function clampi(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)); }

/** Round 1554: the group a school counts in this season. A season played
 *  before the real format still has Notre Dame inside the ACC, the way it
 *  started. */
export function cfbConfOf(st: CfbState, id: string): string {
  const conf = CFB_SCHOOL_MAP.get(id)!.conf;
  return !st.format && conf === 'IND' ? 'ACC' : conf;
}

const LEAGUE_SET: ReadonlySet<string> = new Set(CFB_LEAGUES);

/** Round 1554: a conference game is two schools of one league. The Group of
 *  Five bucket is schools from different real conferences, and an
 *  independent has none, so neither plays a conference game here. */
export function cfbConferenceGame(st: CfbState, a: string, b: string): boolean {
  const ca = cfbConfOf(st, a);
  if (ca !== cfbConfOf(st, b)) return false;
  return !st.format || LEAGUE_SET.has(ca);
}

/** Round 1554: what the season's slate is built from. Rivalry week's home
 *  side alternates by season, the way a series does. */
export function cfbSlateSpec(st: CfbState): SlateSpec {
  return {
    ids: CFB_SCHOOLS.map(s => s.id),
    leagueOf: id => {
      const conf = CFB_SCHOOL_MAP.get(id)!.conf;
      return LEAGUE_SET.has(conf) ? conf : null;
    },
    rounds: CFB_ROUNDS,
    windowStart: CONF_GAMES_START,
    rivalryRound: CFB_RIVALRY_ROUND,
    rivals: cfbRivalries()
      .filter(r => st.teams[r.a] && st.teams[r.b])
      .map(r => (st.season % 2 === 0 ? [r.a, r.b] as const : [r.b, r.a] as const)),
    partner: { id: 'ND', league: 'ACC', games: ND_ACC_GAMES },
  };
}

/** A number the league's own rosters give, so two dynasties get different
 *  slates without the slate taking a single draw from the game's stream. */
function slateSeed(st: CfbState): number {
  const parts = [st.season];
  for (const s of CFB_SCHOOLS) {
    let x = 0;
    for (const p of st.teams[s.id]?.players ?? []) x = (Math.imul(x, 31) + p.ovr * 7 + p.pot + p.name.length) | 0;
    parts.push(x);
  }
  return hash32(...parts);
}

/**
 * Round 1554: build this season's slate if it is due. Only with the program
 * layer on and only before week 1 is played, so a season already under way
 * finishes exactly as it started and the slate starts with the next one.
 * Idempotent: a second call in the same season changes nothing. It draws from
 * its own seeded stream, never the game's.
 */
export function ensureCfbSlate(st: CfbState): void {
  if (!st.depth || st.round !== 1) return;
  if (st.slate && st.slate.season === st.season) return;
  st.format = 1;
  const built = collegeSlate(cfbSlateSpec(st), mulberry32(slateSeed(st)));
  st.slate = built.fallback
    ? { season: st.season, rounds: built.rounds, fallback: true }
    : { season: st.season, rounds: built.rounds };
}

/** Round 1554: the weeks of my schedule not yet played, for the Schedule tab. */
export function cfbFixtures(st: CfbState): { round: number; opp: string; home: boolean; conference: boolean; rivalry: boolean }[] {
  const slate = st.slate;
  if (!slate || slate.season !== st.season) return [];
  const played = new Set((st.mySlate ?? []).map(g => g.round));
  const out: { round: number; opp: string; home: boolean; conference: boolean; rivalry: boolean }[] = [];
  for (let r = 1; r <= CFB_ROUNDS; r += 1) {
    if (r < st.round || played.has(r)) continue;
    const g = (slate.rounds[r - 1] ?? []).find(([h, a]) => h === st.myTeam || a === st.myTeam);
    if (!g) continue;
    const home = g[0] === st.myTeam;
    const opp = home ? g[1] : g[0];
    out.push({ round: r, opp, home, conference: cfbConferenceGame(st, g[0], g[1]), rivalry: r === CFB_RIVALRY_ROUND && cfbRivalOf(st.myTeam)?.rival === opp });
  }
  return out;
}

export function cfbStrength(t: CfbTeam): number {
  const sorted = [...t.players].sort((a, b) => b.ovr - a.ovr);
  const top = sorted.slice(0, 8);
  const depth = sorted.slice(8, 12);
  const avg = (xs: CfbPlayer[], f: number) => (xs.length ? xs.reduce((s, p) => s + p.ovr, 0) / xs.length : f);
  const qb = t.players.filter(p => p.pos === 'QB').sort((a, b) => b.ovr - a.ovr)[0];
  /* Round 728: half of each coordinator's unit edge (each unit is about half
     the team) and the morale rivalry week carries into December. Both are
     absent on a pre-728 save, which therefore rates exactly as it did. */
  const staff = t.staff ? staffEdges(t.staff) : null;
  const staffPart = staff ? (staff.off + staff.def) / 2 : 0;
  return avg(top, 60) * 0.6 + avg(depth, 60) * 0.2 + (qb ? qb.ovr : 60) * 0.2 + staffPart + (t.morale ?? 0);
}

const OFFENSE: CfbPos[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'K'];

/** Round 728: each side of the ball, its players' average plus what its
 *  coordinator moves it by (never more than STAFF_UNIT_EDGE_MAX). */
export function cfbUnits(t: CfbTeam): { off: number; def: number; offEdge: number; defEdge: number } {
  const avg = (xs: CfbPlayer[]) => (xs.length ? xs.reduce((s, p) => s + p.ovr, 0) / xs.length : 60);
  const e = staffEdges(t.staff);
  return {
    off: avg(t.players.filter(p => OFFENSE.includes(p.pos))) + e.off,
    def: avg(t.players.filter(p => !OFFENSE.includes(p.pos))) + e.def,
    offEdge: e.off,
    defEdge: e.def,
  };
}

export function cfbWinProb(a: CfbTeam, b: CfbTeam, homeEdge = 0): number {
  const gap = cfbStrength(a) - cfbStrength(b) + homeEdge;
  return 1 / (1 + Math.pow(10, -gap / 9)); // college blowout variance: steeper than pro
}

export interface CfbGame { home: string; away: string; hs: number; as: number; winner: string; conference: boolean; rivalry?: boolean }

const CFB_SHUTOUT_RATE = 0.0175;

function scoreFor(win: boolean, roll: number): number {
  return win ? 24 + Math.floor(roll * 32) : 3 + Math.floor(roll * 25);
}

function scoreWithStaff(win: boolean, edge: number, rng: () => number): number {
  const roll = rng();
  // Keep the same shutout draws across staff ratings so the score cap still holds.
  if (!win && roll < CFB_SHUTOUT_RATE) return 0;
  return Math.max(2, Math.round(scoreFor(win, roll) + CFB_POINTS_PER_EDGE * edge));
}

/**
 * The score of a game whose winner is already decided. The pre-728 shape is
 * kept verbatim for a legacy save, draws and quirks included. With the
 * program layer on, each side's points move by CFB_POINTS_PER_EDGE for every
 * point its offensive coordinator's edge beats the other side's defensive
 * coordinator's, and the winner always has more points than the loser.
 *
 * When the shifted scores would leave the loser level or ahead, the LOSER
 * comes down to a field goal behind, never the winner up. Raising the winner
 * looked equivalent and is not: a better coordinator could then score fewer
 * points in a game he won (his side lands one point clear instead of being
 * lifted three clear), which simCfbStaff caught in 17 of 42,000 games.
 */
function resolveScores(st: CfbState, home: CfbTeam, away: CfbTeam, homeWins: boolean, rng: () => number): [number, number] {
  if (!st.depth) {
    let hs = scoreFor(homeWins, rng());
    const as = scoreFor(!homeWins, rng());
    if (hs === as) hs += 3;
    return [hs, as];
  }
  const h = staffEdges(home.staff);
  const a = staffEdges(away.staff);
  const hs = scoreWithStaff(homeWins, h.off - a.def, rng);
  const as = scoreWithStaff(!homeWins, a.off - h.def, rng);
  return homeWins ? [hs, Math.max(0, Math.min(as, hs - 3))] : [Math.max(0, Math.min(hs, as - 3)), as];
}

function playCfbGame(st: CfbState, homeId: string, awayId: string, rng: () => number, homeEdge = 0): { hs: number; as: number; winner: string } {
  const home = st.teams[homeId];
  const away = st.teams[awayId];
  const homeWins = rng() < cfbWinProb(home, away, homeEdge);
  const [hs, as] = resolveScores(st, home, away, homeWins, rng);
  return { hs, as, winner: homeWins ? homeId : awayId };
}

/** One round: every school plays one game. Rounds 1-4 cross-conference, 5-12
 *  in-conference, except that with the program layer on, week 12 is rivalry
 *  week and every school plays its rival whatever conference he is in. */
export function simCfbRound(st: CfbState, rng: () => number, inSeasonRatings = false): { games: CfbGame[]; myGame: CfbGame | null } {
  const conference = st.round >= CONF_GAMES_START;
  const games: CfbGame[] = [];
  const pool = [...CFB_SCHOOLS];
  const paired = new Set<string>();
  const play = (homeId: string, awayId: string, rivalry: boolean) => {
    paired.add(homeId); paired.add(awayId);
    const r = playCfbGame(st, homeId, awayId, rng);
    const isConf = cfbConferenceGame(st, homeId, awayId);
    const g: CfbGame = { home: homeId, away: awayId, hs: r.hs, as: r.as, winner: r.winner, conference: isConf };
    if (rivalry) g.rivalry = true;
    games.push(g);
    const w = st.teams[g.winner];
    const l = st.teams[g.winner === g.home ? g.away : g.home];
    w.wins += 1; l.losses += 1;
    if (isConf) { w.confWins += 1; l.confLosses += 1; }
  };
  /* Round 1554: a season that started under the real format plays its slate,
     set at kickoff. One already under way plays on with the draw below. */
  ensureCfbSlate(st);
  const slate = st.slate && st.slate.season === st.season ? st.slate : null;
  if (slate) {
    for (const [h, a] of slate.rounds[st.round - 1] ?? []) {
      if (!st.teams[h] || !st.teams[a] || paired.has(h) || paired.has(a)) continue;
      play(h, a, st.round === CFB_RIVALRY_ROUND && cfbRivalOf(h)?.rival === a);
    }
  }
  if (!slate && st.depth && st.round === CFB_RIVALRY_ROUND) {
    /* Home field alternates by season, the way a series does. */
    for (const r of cfbRivalries(st)) {
      if (!st.teams[r.a] || !st.teams[r.b]) continue;
      if (st.season % 2 === 0) play(r.a, r.b, true); else play(r.b, r.a, true);
    }
  }
  for (const s of pool) {
    if (paired.has(s.id)) continue;
    const candidates = pool.filter(o =>
      o.id !== s.id && !paired.has(o.id) && (conference ? cfbConfOf(st, o.id) === cfbConfOf(st, s.id) : cfbConfOf(st, o.id) !== cfbConfOf(st, s.id)));
    const opp = candidates.length
      ? candidates[Math.floor(rng() * candidates.length)]
      : pool.find(o => o.id !== s.id && !paired.has(o.id));
    if (!opp) continue;
    play(s.id, opp.id, false);
  }
  /* Round 728: the season log and the rivalry swing. Round 823: one copy in
     the shared module, which both dynasties call. */
  if (st.depth) recordProgramRound(st, games, CFB_PROGRAM);
  if (inSeasonRatings) reviewCollegeRatings(st, CFB_ROUNDS, { FR: [3, 6], SO: [2, 4], JR: [1, 3] });
  const myGame = games.find(g => g.home === st.myTeam || g.away === st.myTeam) ?? null;
  return { games, myGame };
}

/** Round 728: a team's strength of schedule, the average strength of the
 *  opponents it has actually played, or null before it has played anyone. */
export function cfbSos(st: CfbState, id: string): number | null {
  return strengthOfSchedule(st.teams[id]?.opps, oid => cfbStrength(st.teams[oid]));
}

/** Every team's strength of schedule and where it ranks, hardest first. */
export function cfbSosTable(st: CfbState): Map<string, { sos: number; rank: number }> {
  return sosTable(st, cfbStrength);
}

/** Poll ranking: wins first, then strength. Round 728: with the program
 *  layer on, a tie on record goes to the resume, who you played plus how good
 *  you look, half and half. The Playoff's at-large picks come off this list. */
export function cfbRankings(st: CfbState): CfbTeam[] {
  if (!st.depth) {
    return Object.values(st.teams).sort((a, b) =>
      b.wins - a.wins || a.losses - b.losses || cfbStrength(b) - cfbStrength(a));
  }
  const str = new Map(Object.values(st.teams).map(t => [t.id, cfbStrength(t)]));
  const resume = new Map(Object.values(st.teams).map(t => [
    t.id, (strengthOfSchedule(t.opps, oid => str.get(oid) ?? 60) ?? str.get(t.id)!) + str.get(t.id)!,
  ]));
  return Object.values(st.teams).sort((a, b) =>
    b.wins - a.wins || a.losses - b.losses || resume.get(b.id)! - resume.get(a.id)!);
}

export function confStandings(st: CfbState, conf: string): CfbTeam[] {
  const teams = Object.values(st.teams).filter(t => cfbConfOf(st, t.id) === conf);
  /* Round 1554: the Group of Five bucket and an independent play no
     conference games, so their table goes by the ranking, the order the
     fifth automatic spot and Notre Dame's top 12 rule read. */
  if (st.format && !LEAGUE_SET.has(conf)) {
    const order = new Map(cfbRankings(st).map((t, i) => [t.id, i]));
    return teams.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }
  if (!st.depth) {
    return teams.sort((a, b) => b.confWins - a.confWins || a.confLosses - b.confLosses || b.wins - a.wins || cfbStrength(b) - cfbStrength(a));
  }
  /* Round 728: rivalry week takes a league game off anyone whose rival is in
     another conference, so those programs play 7 conference games to
     everyone else's 8. Raw conference wins would hand the title game race to
     whoever played more of them, so with the program layer on the table
     goes by conference winning percentage first. */
  const pct = (t: CfbTeam) => (t.confWins + t.confLosses ? t.confWins / (t.confWins + t.confLosses) : 0);
  return teams.sort((a, b) => pct(b) - pct(a) || b.confWins - a.confWins || a.confLosses - b.confLosses || b.wins - a.wins || cfbStrength(b) - cfbStrength(a));
}

export interface CfbPlayoffGame {
  name: string; home: string; away: string; hs: number; as: number; winner: string;
  venue?: 'campus' | 'neutral';
}

export function cfbPlayoffSize(st: Pick<CfbState, 'format' | 'season'>): 12 | 24 {
  return st.format && st.season >= 2027 ? 24 : 12;
}

/** Four league winners and the top Group of Five team qualify in the modern format.
 *  Notre Dame's top-12 guarantee applies through 2026. The expanded field uses 19 at-large bids. */
export function runCfbPostseason(st: CfbState, rng: () => number): { ccgs: CfbPlayoffGame[]; bracket: CfbPlayoffGame[]; champion: string; field: string[]; fifth?: string } {
  const size = cfbPlayoffSize(st);
  const ccgs: CfbPlayoffGame[] = [];
  const champs: string[] = [];
  for (const conf of st.format ? CFB_LEAGUES : LEGACY_CONFS) {
    const table = confStandings(st, conf);
    const a = table[0], b = table[1];
    const { hs, as: as2, winner } = playCfbGame(st, a.id, b.id, rng);
    const aWins = winner === a.id;
    ccgs.push({ name: `${conf} Championship`, home: a.id, away: b.id, hs, as: as2, winner });
    st.teams[winner].wins += 1; st.teams[aWins ? b.id : a.id].losses += 1;
    st.teams[winner].champion = true;
    champs.push(winner);
    /* Round 728: the title game is on both resumes before the field is picked. */
    if (st.depth) { (a.opps ??= []).push(b.id); (b.opps ??= []).push(a.id); }
  }
  const ranked = cfbRankings(st).map(t => t.id);
  let fifth: string | undefined;
  if (st.format) {
    fifth = ranked.find(id => CFB_SCHOOL_MAP.get(id)!.conf === 'G5');
    if (fifth && !champs.includes(fifth)) champs.push(fifth);
    if (size === 12) {
      for (const id of ranked.slice(0, CFB_INDEPENDENT_CUT)) {
        if (CFB_SCHOOL_MAP.get(id)!.conf === 'IND' && !champs.includes(id)) champs.push(id);
      }
    }
  }
  const champSet = new Set(champs);
  const atLarge = ranked.filter(id => !champSet.has(id)).slice(0, size - champs.length);
  const field = ranked.filter(id => champSet.has(id) || atLarge.includes(id)).slice(0, size);

  if (size === 24) {
    const bracket: CfbPlayoffGame[] = [];
    const firstRound = [16, 9, 12, 13, 11, 14, 10, 15].map(host =>
      playPair('CFP First Round', field[host - 1], field[32 - host], st, rng, bracket, 'campus'));
    const secondRound = [1, 8, 5, 4, 6, 3, 7, 2].map((host, index) =>
      playPair('CFP Second Round', field[host - 1], firstRound[index], st, rng, bracket, 'campus'));
    const quarters = [0, 2, 4, 6].map(index =>
      playPair('CFP Quarterfinal', secondRound[index], secondRound[index + 1], st, rng, bracket, 'neutral'));
    const semis = [0, 2].map(index =>
      playPair('CFP Semifinal', quarters[index], quarters[index + 1], st, rng, bracket, 'neutral'));
    const champion = playPair('National Championship', semis[0], semis[1], st, rng, bracket, 'neutral');
    return { ccgs, bracket, champion, field, fifth };
  }
  const seed = (i: number) => st.teams[field[i]];

  const bracket: CfbPlayoffGame[] = [];
  const play = (name: string, hi: number, lo: string): string => {
    const home = seed(hi);
    const away = st.teams[lo];
    const { hs, as: as2, winner } = playCfbGame(st, home.id, away.id, rng);
    bracket.push({ name, home: home.id, away: away.id, hs, as: as2, winner });
    return winner;
  };
  // First round: 5v12 6v11 7v10 8v9 (1-4 byes)
  const r1 = [
    play('CFP First Round', 4, field[11]),
    play('CFP First Round', 5, field[10]),
    play('CFP First Round', 6, field[9]),
    play('CFP First Round', 7, field[8]),
  ];
  // Quarterfinals: 1 vs winner(8v9), 2 vs winner(7v10), 3 vs winner(6v11), 4 vs winner(5v12)
  const qf = [
    play('CFP Quarterfinal', 0, r1[3]),
    play('CFP Quarterfinal', 1, r1[2]),
    play('CFP Quarterfinal', 2, r1[1]),
    play('CFP Quarterfinal', 3, r1[0]),
  ];
  const sf1 = playPair('CFP Semifinal', qf[0], qf[3], st, rng, bracket);
  const sf2 = playPair('CFP Semifinal', qf[1], qf[2], st, rng, bracket);
  const champion = playPair('National Championship', sf1, sf2, st, rng, bracket);
  return fifth ? { ccgs, bracket, champion, field, fifth } : { ccgs, bracket, champion, field };
}

function playPair(name: string, aId: string, bId: string, st: CfbState, rng: () => number, out: CfbPlayoffGame[], venue?: CfbPlayoffGame['venue']): string {
  const { hs, as: as2, winner } = playCfbGame(st, aId, bId, rng, venue === 'campus' ? 1 : 0);
  out.push({ name, home: aId, away: bId, hs, as: as2, winner, ...(venue ? { venue } : {}) });
  return winner;
}

export interface HeismanFinalist { name: string; team: string; pos: CfbPos; score: number }

/** Heisman: offensive skill players on winning teams, best score wins. */
export function heismanRace(st: CfbState, rng: () => number): HeismanFinalist[] {
  const finalists: HeismanFinalist[] = [];
  const past = new Set(st.heismanWinners ?? []);
  for (const t of Object.values(st.teams)) {
    for (const p of t.players) {
      if (p.pos !== 'QB' && p.pos !== 'RB' && p.pos !== 'WR') continue;
      if (past.has(p.name)) continue; // one Heisman per fictional legend
      const score = p.ovr * 1.2 + t.wins * 2.4 + (p.pos === 'QB' ? 6 : 0) + rng() * 10;
      finalists.push({ name: p.name, team: t.id, pos: p.pos, score: Math.round(score * 10) / 10 });
    }
  }
  return finalists.sort((a, b) => b.score - a.score).slice(0, 4);
}

// ---- Recruiting + portal ----

export interface CfbRecruit { id: string; name: string; pos: CfbPos; stars: number; grade: number; trueOvr: number; nilAsk: number }

export function nilBudgetFor(prestige: number, winsLastSeason: number): number {
  return Math.round(40 + (prestige - 70) * 2.2 + winsLastSeason * 3);
}

export function cfbRecruitClass(rng: () => number, size = 18): CfbRecruit[] {
  const POS: CfbPos[] = ['QB', 'RB', 'WR', 'WR', 'TE', 'OL', 'OL', 'DL', 'DL', 'LB', 'DB', 'DB'];
  const out: CfbRecruit[] = [];
  for (let i = 0; i < size; i++) {
    const starRoll = rng() * 100;
    const stars = starRoll > 93 ? 5 : starRoll > 72 ? 4 : starRoll > 34 ? 3 : 2;
    const trueOvr = 54 + stars * 5 + Math.floor(rng() * 9);
    out.push({
      id: fid(), name: cfbGenName(rng), pos: POS[Math.floor(rng() * POS.length)],
      stars,
      grade: clampi(trueOvr + Math.floor(rng() * 9) - 4, 50, 92),
      trueOvr,
      nilAsk: stars * 9 + Math.floor(rng() * 8),
    });
  }
  return out.sort((a, b) => b.stars - a.stars || b.grade - a.grade);
}

export function cfbPortalPool(rng: () => number, size = 8): CfbRecruit[] {
  const POS: CfbPos[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB'];
  const out: CfbRecruit[] = [];
  for (let i = 0; i < size; i++) {
    const trueOvr = 70 + Math.floor(rng() * 16);
    out.push({
      id: fid(), name: cfbGenName(rng), pos: POS[i % POS.length],
      stars: trueOvr >= 82 ? 4 : 3,
      grade: trueOvr, // portal players have real tape: no scouting error
      trueOvr,
      nilAsk: Math.round((trueOvr - 62) * 1.4),
    });
  }
  return out.sort((a, b) => b.grade - a.grade);
}

export function signRecruit(st: CfbState, r: CfbRecruit, cls: CfbClass, rng: () => number): boolean {
  if (st.nil < r.nilAsk) return false;
  st.nil -= r.nilAsk;
  st.teams[st.myTeam].players.push({
    id: fid(), name: r.name, pos: r.pos, cls,
    ovr: r.trueOvr, pot: clampi(r.trueOvr + 5 + Math.floor(rng() * 8), r.trueOvr, 99),
    stars: r.stars,
  });
  return true;
}

/**
 * Round 728: the offseason opens. The program budget for the cycle is the
 * old NIL formula (prestige plus last season's wins) plus whatever rivalry
 * week swung it by. The coaching carousel turns (AI programs refill their
 * chairs; a chair of mine that empties stays empty for me to fill), the
 * staff are paid off the top, and what is left is the NIL pot for the
 * class. A legacy save just gets the old budget. Runs once per offseason:
 * a second call for the same season changes nothing.
 */
export function cfbOpenOffseason(st: CfbState, rng: () => number): string[] {
  const school = CFB_SCHOOL_MAP.get(st.myTeam)!;
  /* Round 823: the body moved to the shared module word for word. */
  return openProgramOffseason(st, rng, CFB_PROGRAM, nilBudgetFor(school.prestige, st.teams[st.myTeam].wins));
}

/** Round 728: hire off the offseason market, only while its window is open.
 *  The man already in that chair goes and his money comes back first. */
export function cfbHireCoordinator(st: CfbState, candidateId: string): boolean {
  return windowHire(st, candidateId);
}

/** Round 728: let a coordinator go while the window is open. His salary goes back into the pot. */
export function cfbFireCoordinator(st: CfbState, role: StaffRole): Coordinator | null {
  return windowFire(st, role);
}

/** Round 728: what the staff costs this season. */
export function cfbPayroll(st: CfbState): number {
  return staffPayroll(st.teams[st.myTeam]?.staff);
}

/** Offseason: classes advance, seniors graduate, elite juniors declare and AI reloads. */
export function cfbOffseason(st: CfbState, rng: () => number, inSeasonRatings = false): string[] {
  const notes: string[] = [];
  for (const t of Object.values(st.teams)) {
    const prestige = CFB_SCHOOL_MAP.get(t.id)!.prestige;
    const keep: CfbPlayer[] = [];
    for (const p of t.players) {
      if (p.cls === 'SR') {
        if (t.id === st.myTeam) notes.push(`🎓 ${p.name} (${p.pos}) graduates.`);
        continue;
      }
      if (p.cls === 'JR' && p.ovr >= 88 && rng() < 0.6) {
        if (t.id === st.myTeam) notes.push(`🏈 ${p.name} (${p.pos}, ${p.ovr}) declares for the draft.`);
        continue;
      }
      if (!inSeasonRatings) {
        const grow = p.cls === 'FR' ? 3 + Math.floor(rng() * 4) : p.cls === 'SO' ? 2 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 3);
        p.ovr = clampi(Math.min(p.pot, p.ovr + grow), 55, 99);
      }
      p.cls = p.cls === 'FR' ? 'SO' : p.cls === 'SO' ? 'JR' : 'SR';
      keep.push(p);
    }
    t.players = keep;
    /* AI reload: fill back to 12 with freshmen scaled to prestige.
       ROUND 426: TOP UP THE POSITIONS THE ROSTER IS MISSING. This used to read
       ROSTER_SHAPE[t.players.length % ROSTER_SHAPE.length], which indexes by how
       many players the team happens to have while filling. The skill positions
       are the FIRST five entries of ROSTER_SHAPE, so any team that kept five or
       more players could only ever draw index 5 and up: linemen and defenders.
       Seniors graduate and elite juniors declare every offseason, so quarterbacks,
       backs and receivers drained away season after season and were never
       replaced. By the fifth season no team on the board had a QB, RB or WR,
       heismanRace found nobody eligible and came back empty, and the [0] index in
       the board threw and bricked the save (part one of this round).
       Subtracting what the roster already has from a copy of ROSTER_SHAPE fills
       the actual holes instead. The rng draws are unchanged in count and order,
       so this only moves which position a freshman plays. */
    const need = [...ROSTER_SHAPE];
    for (const p of t.players) {
      const i = need.indexOf(p.pos);
      if (i !== -1) need.splice(i, 1);
    }
    while (t.players.length < 12) {
      const stars = starsFor(prestige, rng);
      const ovr = clampi(prestige - 16 + stars * 1.6 + Math.floor(rng() * 5), 55, 90);
      t.players.push({
        id: fid(), name: cfbGenName(rng),
        pos: need.shift() ?? ROSTER_SHAPE[t.players.length % ROSTER_SHAPE.length],
        cls: 'FR', ovr, pot: clampi(ovr + 6 + Math.floor(rng() * 7), ovr, 99), stars,
      });
    }
    t.wins = 0; t.losses = 0; t.confWins = 0; t.confLosses = 0; t.champion = false;
    /* Round 728: a new season's log, and rivalry week's morale is spent. */
    if (st.depth) { t.opps = []; t.morale = 0; }
  }
  if (st.depth) st.mySlate = [];
  st.season += 1;
  st.round = 1;
  delete st.ratingReview;
  delete st.ratingHistory;
  /* Round 1554: the new season's slate, set before its first kickoff. */
  ensureCfbSlate(st);
  return notes;
}
