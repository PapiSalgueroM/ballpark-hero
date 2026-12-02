import type { CareerDraftEntry, PreDraftState } from './careerPreDraft';
import { formatNumber } from './formatNumber';
/**
 * NHL My Career engine (2026-08-05). Hockey sibling of nflMyCareer.ts:
 * a fictional prospect living a whole career inside the real 32-team
 * league. Season lines (G-A-P for skaters, W/SV% for goalies) driven by
 * rating, health and team quality; up to three offseason cards (Round 1038);
 * awards, Cups, aging, retirement, legacy verdict. The player is
 * fictional; the teams are real.
 */

import { NHL_TEAMS } from '@/data/conquestDataNhl';
import { NHL_PLAYOFF_FORMAT } from '@/data/usSeasonLedgerNhl';
import { isShootoutStance, playGoalieShootouts, type NhlShootoutResult } from '@/lib/nhlShootout';
import { earnedDrawTrust, NHL_DRAW_CAMP_EDGE, NHL_DRAW_ICE_COST, playDefensiveDraws, type NhlDefensiveDraws } from './nhlDefensiveDraws';
import { nhlCheckingForward, NHL_CHECKING_SERIES_POINTS, NHL_CHECKING_SCORING_COST, NHL_SHUTDOWN_BERTH_POINTS, NHL_SHUTDOWN_OFFENSIVE_COST, type ProgrammePreparation } from './usCareerProgramme';
import { bookedKill, earnedKillRole, isKillWinger, killRetentionSalary, playKillShifts, retainedKillRole, type KillLine } from './nhlPenaltyKill';
import { seasonSwing, swingNote, playoffDepthOf, playoffGames, clutchSwing, clutchNote } from './careerVariance';
import { nhlSeasonScore, wonAward } from './careerAwards';
import { US_ENGINE_SEASON, seasonLength, toSlate, fullSeasonOf } from './usSeasonShape';
import { draftRival, judgeRivalSeason, rivalSeasonStream, rivalSeasonDraws, rivalKindOf } from './careerRival';
import type { CareerRival, RivalSeasonPlay } from './careerRival';

import type { PlayerAppearance } from './soccerCareerAppearance';
import { getNhlLifeEventsA } from './nhlCareerLifeA';
import { getNhlLifeEventsB } from './nhlCareerLifeB';
import { getNhlLifeEventsC } from './nhlCareerLifeC';
import { getNhlCorruptionEvents } from './nhlCareerCorruption';
// Round 179: the shared free agency engine, one implementation for all four sports.
import { buildFaWindow } from './usCareerFreeAgency';
import type { FaWindow, FaPushArgs } from './usCareerFreeAgency';
import { buildExtension, type ExtensionTalk, type ExtPushArgs } from './usCareerExtension';
// Round 184: the shared press room, same one-engine pattern.
import { buildPressMoment, pressFactsFrom, applyPressChoice } from './usCareerPress';
import { pickDeckCard } from './careerEventDeck';
/* Round 470: the money app, the same engine Soccer Career's bank and market
   run on (careerMoney.ts), bound to hockey in nhlCareerMoney.ts. That file
   imports this one for the NhlCareerState type only, so there is no cycle at
   runtime: the tick is called through the function below, never at module
   scope. */
import type { MoneyState } from './careerMoney';
import { nhlMoneySeasonTick } from './nhlCareerMoney';
/* Round 525: the inbox and the rivalry events, the same lift Round 521 gave
   the NFL career. Both auxiliary files import this one for the
   NhlCareerState type only, so there is no cycle at runtime: both ticks are
   called through the functions below, never at module scope. */
import type { InboxMessage } from './careerInbox';
import { receiveNhlInboxTexts } from './nhlCareerInbox';
import type { RivalryEvent } from './careerRivalryEvents';
import { nhlRivalryTick, nhlRivalryChoiceTick } from './nhlCareerRivalryEvents';
import type { RivalryChoiceCard } from './careerRivalryChoices';
import { countOf, nhlMajorAward, nhlStatLine, nhlLineAsPrinted } from './usCareerStatLine';
import { raiseWithinPotential, ratingRaiseNote } from './careerHeadroom';
import { applyUsCareerAnnualBenefits } from './usCareerAnnualBenefits';
import { settleUsCareerShop, usCareerSeasonCool } from './usCareerAnnualBenefits';
import { bankUsCareerFee, usCareerSkillSummer } from './usCareerAnnualBenefits';
import { careerRecoveryRisk } from './usCareerRecovery';
import { hallCalibrationOf, legacyRead, type HallCalibration, type LegacyRead, type LegacyWeights } from './careerHallOfFame';
import { moraleForm } from './careerForm';
import { stageUsSeasonRating, type UsSeasonRating } from './usInSeasonRating';
/* Round 422: the share of gross pay that actually reaches the bank, after tax,
   agent and living. It was already the number this file used to turn career
   earnings into net worth; it is named here so the yearly banking and the
   old save rebuild (src/lib/usCareerBank.ts keeps the same 0.45) cannot drift apart from it. */
const TAKE_HOME = 0.45;


// Round 59: wings split into left and right, and the blue line splits into
// offensive and shutdown roles, so every seat on the bench is its own career.
export type NhlCareerPos = 'C' | 'LW' | 'RW' | 'D' | 'G';

/** Per position scoring shape, money and decline age. */
export const NHL_POS_PROFILE: Record<NhlCareerPos, { offense: number; salary: number; cliff: number }> = {
  C:  { offense: 1.0, salary: 1.15, cliff: 32 },
  LW: { offense: 0.95, salary: 1.0, cliff: 32 },
  RW: { offense: 0.98, salary: 1.05, cliff: 32 },
  D:  { offense: 0.55, salary: 1.1, cliff: 33 },
  G:  { offense: 0, salary: 0.95, cliff: 35 },
};

export interface NhlArchetype {
  id: string;
  label: string;
  desc: string;
  ovrBoost: number;
  potBoost: number;
  durability: number;
  scoringMult: number;
}

export const NHL_ARCHETYPES: Record<NhlCareerPos, NhlArchetype[]> = {
  C: [
    { id: 'generational', label: 'Generational Talent', desc: 'The hype since you were 14', ovrBoost: 4, potBoost: 5, durability: 0.9, scoringMult: 1.25 },
    { id: 'twoway', label: 'Two-Way Center', desc: 'Selke ceilings, coach in skates', ovrBoost: 1, potBoost: 4, durability: 1.0, scoringMult: 0.85 },
    { id: 'power', label: 'Power Center', desc: 'Net-front nightmare', ovrBoost: 2, potBoost: 4, durability: 0.85, scoringMult: 1.0 },
    { id: 'faceoff', label: 'Faceoff Artist', desc: 'Wins the draw, kills the penalty, plays to 40', ovrBoost: 1, potBoost: 4, durability: 1.0, scoringMult: 0.8 },
  ],
  LW: [
    { id: 'sniper', label: 'Sniper', desc: 'One-timer from the circle, lights out', ovrBoost: 3, potBoost: 4, durability: 0.9, scoringMult: 1.3 },
    { id: 'powerforward', label: 'Power Forward', desc: 'Through you, not around you', ovrBoost: 2, potBoost: 4, durability: 0.8, scoringMult: 1.05 },
    { id: 'agitator', label: 'The Agitator', desc: 'Lives in their heads rent free', ovrBoost: 1, potBoost: 4, durability: 0.9, scoringMult: 0.85 },
  ],
  RW: [
    { id: 'playmaker', label: 'Playmaking Winger', desc: 'Sees plays before they exist', ovrBoost: 1, potBoost: 5, durability: 0.95, scoringMult: 1.1 },
    { id: 'netfront', label: 'Net Front Presence', desc: 'Tips, rebounds, bruises, goals', ovrBoost: 2, potBoost: 4, durability: 0.85, scoringMult: 1.0 },
    { id: 'speedster', label: 'Speedster', desc: 'Fastest man on the ice, every night', ovrBoost: 3, potBoost: 4, durability: 0.9, scoringMult: 1.15 },
  ],
  D: [
    { id: 'offensive', label: 'Offensive Defenseman', desc: 'Norris numbers from the blue line', ovrBoost: 2, potBoost: 5, durability: 0.9, scoringMult: 0.75 },
    { id: 'shutdown', label: 'Shutdown Pair', desc: 'Stars hate your zip code', ovrBoost: 1, potBoost: 4, durability: 0.95, scoringMult: 0.4 },
    { id: 'complete', label: 'Complete Defenseman', desc: 'Thirty minutes a night', ovrBoost: 3, potBoost: 4, durability: 0.9, scoringMult: 0.6 },
    { id: 'puckmover', label: 'Puck Mover', desc: 'First pass out of the zone is always perfect', ovrBoost: 2, potBoost: 4, durability: 0.95, scoringMult: 0.7 },
  ],
  G: [
    { id: 'acrobat', label: 'The Acrobat', desc: 'Highlight saves nightly', ovrBoost: 2, potBoost: 4, durability: 0.9, scoringMult: 0 },
    { id: 'calm', label: 'The Statue', desc: 'Position, angles, boredom, wins', ovrBoost: 1, potBoost: 5, durability: 1.0, scoringMult: 0 },
    { id: 'athlete', label: 'The Athlete', desc: 'Six-four and moves like a cat', ovrBoost: 3, potBoost: 4, durability: 0.95, scoringMult: 0 },
    { id: 'workhorse_g', label: 'The Workhorse', desc: 'Sixty five starts, never tired, never rattled', ovrBoost: 1, potBoost: 4, durability: 1.0, scoringMult: 0 },
  ],
};

export interface NhlSeasonLine {
  seasonRating?: UsSeasonRating;
  year: number;
  team: string;
  age: number;
  ovr: number;
  games: number;
  /** Round 1226: the games his club's season held, saved only when that is not
   *  the engine's own season. Absent on every line saved before the engine
   *  read the season ledger, and such a line was played on the engine's own. */
  slate?: number;
  goals?: number; assists?: number; points?: number;
  wins?: number; svpct?: number;
  /** Planned starts on the actual slate before any injury, when the goalie shared the crease. */
  tandemStarts?: number;
  defensiveDraws?: NhlDefensiveDraws;
  penaltyKill?: KillLine;
  shootout?: NhlShootoutResult;
  /** Round 103: the run to the Cup, or the four games that ended it. */
  poGames?: number; poGoals?: number; poAssists?: number; poPoints?: number;
  /** Personal postseason starts for a goalie who entered the season as the backup. */
  poStarts?: number;
  poWins?: number; poSvpct?: number;
  poChecking?: { seriesEdge: number; pointsTraded: number };
  awards: string[];
  teamResult: string;
  salary: number;
}

export const NHL_CAREER_PLAYOFF_RESULTS: readonly string[] = [
  'Lost in Round 1', 'Lost in Round 2', 'Lost the Conference Final', 'Lost the Cup Final', 'WON THE STANLEY CUP',
];

export interface NhlCareerState {
  name: string;
  pos: NhlCareerPos;
  archetype: NhlArchetype;
  team: string;
  year: number;
  age: number;
  ovr: number;
  pot: number;
  morale: number;
  fanbase: number;
  health: number;
  salary: number;
  contractYears: number;
  seasons: NhlSeasonLine[];
  cups: number;
  harts: number;      // Hart / Vezina / Norris majors, position-appropriate
  allStars: number;
  connSmythes: number;
  retired: boolean;
  /** Zero records an undrafted camp signing. */
  draftPick: number;
  prospect?: PreDraftState;
  earnings: number;
  /** Round 59 life layer. All optional so pre-R59 saves keep loading. */
  netWorth?: number;
  dirtyMoney?: number;
  heat?: number;
  suspendedSeasons?: number;
  purchased?: string[];
  lifeFlags?: Record<string, number>;
  appearance?: PlayerAppearance | null;
  yearlyCosts?: number;
  /** Round 104: the player drafted alongside you, measured against you every season. */
  rival?: CareerRival;
  /** Round 173: which league the career lives in. Absent means today's. */
  eraId?: string;
  /** Round 183: the lineup. Absent (pre-183 saves, harness careers) means
      first choice, byte for byte unchanged. */
  role?: 'starter' | 'backup';
  goalieTandem?: { year: number; team: string };
  summerSalt?: string;
  retirement?: import('./careerRetirement').RetirementBlock;
  tradeRequest?: { year: number; from: string; to: string | null; requestedTeam?: string };
  /** Round 470: the savings account, the market and the statement, on the
      same engine as Soccer Career's. Absent on a pre-470 save and repaired
      lazily by ensureNhlMoney, so an old save opens on every screen with its
      market at par. */
  money?: MoneyState;
  /** Round 470: the last dozen headlines the season wrote, kept on the save
      so the News screen does not forget the career on reload. Absent on a
      pre-470 save. */
  headlines?: string[];
  /** Round 525: the inbox, on the same engine the flagship's phone runs
      (careerInbox.ts), bound to the NHL in nhlCareerInbox.ts. Absent on a
      pre-525 save and repaired lazily the way the money app's fields
      already are: an empty inbox and a karma of 50 read the same as a save
      that has never opened the app. */
  phoneInbox?: InboxMessage[];
  phoneUsedIds?: string[];
  karma?: number;
  /** Round 525: the rivalry events, on the same engine the flagship's
      eighteen beats run (careerRivalryEvents.ts), bound in
      nhlCareerRivalryEvents.ts. The SAME rival draftRival already drafts;
      no second rival concept. rivalryIntensity is flavor only, read by
      nothing outside the event table itself. */
  pendingRivalryEvent?: RivalryEvent | null;
  lastRivalryEventId?: number | null;
  rivalryIntensity?: number;
  /** Round 796: a rival choice waiting on an answer (careerRivalryChoices.ts,
      bound in nhlCareerRivalryEvents.ts), and every one this career has
      seen. Absent on a pre-796 save, which reads as nothing pending and
      nothing seen. */
  pendingRivalryChoice?: RivalryChoiceCard | null;
  rivalryChoicesSeen?: string[];
}

export interface NhlCareerEvent {
  id: string;
  title: string;
  body: string;
  options: { label: string; effect: string; apply: (c: NhlCareerState, rng: () => number) => string }[];
  /** Round 920: the table the summer step list will read, the same three
   *  fields the flagship's cards carry (soccerCareerEngine RandomEvent).
   *  Since Round 1038 the summer's cooldown ledger reads them (usCareerSummer.ts); the one card draw never does.
   *  category is the deck's own section; cooldown is seasons the card sits
   *  out after it fires (99 means once a career); cards sharing a story
   *  share one cooldown ledger entry. All optional. */
  category?: string;
  cooldown?: number;
  story?: string;
  /** Round 1038: the press room's card only; cooldowns never hold it out. */
  press?: 'big' | 'small';
  /** Round 1038: set on the corruption deck's cards; the summer deals them as card 1 only. */
  corruption?: boolean;
}

/* ---------- Round 173: era starts, his "add eras to every sport" ask ---------- */

/**
 * The 2006-07 league: 30 teams, verified against the 2006-07 season pages
 * on Wikipedia and Hockey Reference. The Thrashers still in Atlanta, the
 * Coyotes still in Phoenix, and no Vegas, Seattle, Winnipeg or Utah
 * franchises at all. Anaheim had already renamed to plain Ducks by 2006-07,
 * which is exactly why this season was picked over 2005-06. Era-only ids
 * (ATL, PHX) are unique against the modern list on purpose.
 */
export const NHL_TEAMS_2006: { id: string; city: string; name: string }[] = [
  { id: 'NJD', city: 'New Jersey', name: 'Devils' }, { id: 'PIT', city: 'Pittsburgh', name: 'Penguins' },
  { id: 'NYR', city: 'New York', name: 'Rangers' }, { id: 'NYI', city: 'New York', name: 'Islanders' },
  { id: 'PHI', city: 'Philadelphia', name: 'Flyers' }, { id: 'BUF', city: 'Buffalo', name: 'Sabres' },
  { id: 'OTT', city: 'Ottawa', name: 'Senators' }, { id: 'TOR', city: 'Toronto', name: 'Maple Leafs' },
  { id: 'MTL', city: 'Montreal', name: 'Canadiens' }, { id: 'BOS', city: 'Boston', name: 'Bruins' },
  { id: 'ATL', city: 'Atlanta', name: 'Thrashers' }, { id: 'TBL', city: 'Tampa Bay', name: 'Lightning' },
  { id: 'CAR', city: 'Carolina', name: 'Hurricanes' }, { id: 'FLA', city: 'Florida', name: 'Panthers' },
  { id: 'WSH', city: 'Washington', name: 'Capitals' }, { id: 'DET', city: 'Detroit', name: 'Red Wings' },
  { id: 'NSH', city: 'Nashville', name: 'Predators' }, { id: 'STL', city: 'St. Louis', name: 'Blues' },
  { id: 'CBJ', city: 'Columbus', name: 'Blue Jackets' }, { id: 'CHI', city: 'Chicago', name: 'Blackhawks' },
  { id: 'VAN', city: 'Vancouver', name: 'Canucks' }, { id: 'MIN', city: 'Minnesota', name: 'Wild' },
  { id: 'CGY', city: 'Calgary', name: 'Flames' }, { id: 'COL', city: 'Colorado', name: 'Avalanche' },
  { id: 'EDM', city: 'Edmonton', name: 'Oilers' }, { id: 'ANA', city: 'Anaheim', name: 'Ducks' },
  { id: 'SJS', city: 'San Jose', name: 'Sharks' }, { id: 'DAL', city: 'Dallas', name: 'Stars' },
  { id: 'LAK', city: 'Los Angeles', name: 'Kings' }, { id: 'PHX', city: 'Phoenix', name: 'Coyotes' },
];

export interface NhlEraDef {
  id: 'now' | 'y2006';
  label: string;
  startYear: number;
  blurb: string;
  /** Contract money scale against the modern game: the 2006-07 salary cap
   *  was 44 million against the announced 104 for 2026-27, which is about
   *  0.42. No cap number appears on screen. */
  moneyScale: number;
  teams: { id: string; city: string; name: string }[];
}

export const NHL_ERAS: NhlEraDef[] = [
  {
    id: 'now', label: '2026', startYear: 2026, moneyScale: 1,
    teams: [],
    blurb: 'The league as it is today. Full money, all 32 franchises.',
  },
  {
    id: 'y2006', label: '2006-07 throwback', startYear: 2006, moneyScale: 0.42, teams: NHL_TEAMS_2006,
    blurb: 'The 30 team league of 2006-07: the Thrashers in Atlanta, the Coyotes in Phoenix, no Vegas or Seattle yet. Contracts pay 2006 money.',
  },
];

export function nhlEraById(id?: string): NhlEraDef {
  return NHL_ERAS.find(e => e.id === id) ?? NHL_ERAS[0];
}

/** The team pool for an era. The modern era reads the live NHL_TEAMS list
 *  lazily (never at module scope, per the import-order lesson). */
export function nhlEraTeamIds(eraId?: string): string[] {
  const era = nhlEraById(eraId);
  if (era.id === 'now') return NHL_TEAMS.map(x => x.id);
  return era.teams.map(x => x.id);
}

export function nhlTeamLabelOf(id: string, eraId?: string): string {
  /* Round 173: era names first when asked, then the modern league, then the
     2006-07 list, so era-only ids always print a real name even from code
     that never learned about eras. */
  const era = nhlEraById(eraId);
  const inEra = era.teams.find(x => x.id === id);
  if (inEra) return `${inEra.city} ${inEra.name}`;
  const t = NHL_TEAMS.find(x => x.id === id);
  if (t) return `${t.city} ${t.name}`;
  const old = NHL_TEAMS_2006.find(x => x.id === id);
  return old ? `${old.city} ${old.name}` : id;
}

export function majorAwardName(pos: NhlCareerPos): string {
  return pos === 'G' ? 'Vezina' : pos === 'D' ? 'Norris' : 'Hart';
}

export function startNhlCareer(
  name: string, pos: NhlCareerPos, archetype: NhlArchetype, rng: () => number = Math.random,
  appearance?: PlayerAppearance | null, eraId?: string, entry?: CareerDraftEntry,
): NhlCareerState {
  /* Round 173: the era decides the year, the league you are drafted into
     and the money. Leaving it off is today's league, byte for byte. */
  const era = nhlEraById(eraId);
  const pool = nhlEraTeamIds(eraId);
  const base = entry?.ratingAfter ?? (66 + Math.floor(rng() * 8) + archetype.ovrBoost);
  const pot = entry?.pot ?? Math.min(99, base + 11 + Math.floor(rng() * 13) + archetype.potBoost);
  const stock = entry ? entry.pick ?? 0 : Math.max(1, Math.round(50 - (base - 64) * 4.5 + rng() * 24));
  const team = entry?.team ?? pool[Math.floor(rng() * pool.length)];
  const c: NhlCareerState = {
    name, pos, archetype, team,
    year: entry ? entry.draftYear + entry.devSeasons.length : era.startYear, age: entry?.ageAfter ?? (18 + Math.floor(rng() * 2)),
    ovr: base, pot,
    morale: 70, fanbase: stock > 0 && stock <= 10 ? 55 : 32, health: entry?.health ?? 100,
    salary: Math.max(0.3, Math.round((stock > 0 && stock <= 10 ? 3.5 : 0.9) * era.moneyScale * 10) / 10),
    contractYears: 3,
    seasons: [],
    cups: 0, harts: 0, allStars: 0, connSmythes: 0,
    retired: false,
    draftPick: stock,
    earnings: 0,
    // Round 59 life layer
    netWorth: 0.5,
    dirtyMoney: 0,
    heat: 0,
    suspendedSeasons: 0,
    purchased: [],
    lifeFlags: {},
    appearance: appearance ?? null,
    yearlyCosts: 0,
  };
  if (era.id !== 'now') c.eraId = era.id;
  // Round 104: draft the rival at the same moment the player is created.
  c.rival = draftRival(pos, c.ovr, c.pot, c.age, c.team, rng);
  if (entry) c.prospect = entry.prospect;
  return c;
}

export function nhlRollTeamQuality(prev: number | null, rng: () => number): number {
  if (prev == null) return 70 + Math.floor(rng() * 20);
  return Math.max(64, Math.min(95, Math.round(prev + (rng() * 12 - 6))));
}

/* ─── Round 183: the lineup ───
   The depth chart the NFL and NBA careers got in 182, in hockey's shape.
   The man ahead of you tracks the roster's quality, camps have hysteresis
   both ways, and the goalie nuance is real: a backup goalie is a genuine
   half-role (twenty-odd starts), and NO rookie netminder walks into a
   number one job on draft capital alone, top pick or not, because that is
   not how goalies are handled. An absent role (pre-183 saves, harness
   careers) means first choice, byte for byte. */

function nhlIncumbentOvr(teamQuality: number, rng: () => number): number {
  return Math.round(teamQuality - 7 + rng() * 8);
}

/** Draft-day lineup spot. Mutates c.role, returns the feed line. */
export function nhlAssignRole(c: NhlCareerState, teamQuality: number, rng: () => number = Math.random): string {
  const incumbent = nhlIncumbentOvr(teamQuality, rng);
  if (c.pos === 'G') {
    /* Goalies apprentice. Only outplaying the veteran opens the crease. */
    if (c.ovr >= incumbent + 2) { c.role = 'starter'; return '📋 The veteran lost the crease in camp. You are the number one.'; }
    c.role = 'backup';
    return '📋 You open as the backup goalie: twenty-odd starts and a clipboard cap.';
  }
  if (c.draftPick > 0 && c.draftPick <= 10) {
    c.role = 'starter';
    return '📋 Top ten picks step straight into the top of the lineup.';
  }
  if (c.ovr >= incumbent + 2) {
    c.role = 'starter';
    return '📋 You outplayed the veteran in camp. Big minutes from night one.';
  }
  c.role = 'backup';
  return '📋 You open down the lineup: fourth-line shifts while you earn trust.';
}

/** The offseason camp fight. Mutates c.role, returns a line or null. */
export function nhlCampBattle(c: NhlCareerState, teamQuality: number, rng: () => number = Math.random): string | null {
  if (!c.role) c.role = 'starter'; /* pre-183 save repair */
  const incumbent = nhlIncumbentOvr(teamQuality, rng);
  const previous = c.seasons.at(-1);
  const drawTrust = c.pos === 'C' && previous?.team === c.team && previous.year === c.year - 1 && earnedDrawTrust(previous.defensiveDraws);
  const campRating = c.ovr + (drawTrust ? NHL_DRAW_CAMP_EDGE : 0);
  if (c.role === 'starter') {
    if (campRating < incumbent - 5) {
      c.role = 'backup';
      c.morale = Math.max(20, c.morale - 10);
      return c.pos === 'G'
        ? '🪑 The crease belongs to the new man now. You are the backup again.'
        : '🪑 Bumped down the lineup. The new arrival took your minutes in camp.';
    }
    return null;
  }
  const p = Math.max(0.05, Math.min(0.9, 0.1 + (campRating - incumbent) * 0.07));
  if (campRating >= incumbent - 1 || rng() < p) {
    c.role = 'starter';
    c.morale = Math.min(100, c.morale + 10);
    if (drawTrust) return 'Your defensive-zone work counted in camp. You moved up from the fourth line.';
    return c.pos === 'G'
      ? '🚀 The crease is yours. Number one, opening night.'
      : '🚀 You won the camp battle. Top of the lineup, big minutes.';
  }
  return '🪑 Another camp down the lineup. The gap is closing.';
}

export function nhlMarketSalary(c: NhlCareerState): number {
  // Round 59: centres and defencemen get paid, wingers slightly less.
  // Round 173: era careers earn era money at the documented scale.
  const mult = (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).salary;
  const scale = nhlEraById(c.eraId).moneyScale;
  const base = Math.max(1, Math.round(((c.ovr - 66) * 0.62 - 1) * 10) / 10);
  return Math.max(0.4, Math.round(base * mult * scale * 10) / 10);
}

/** Round 1226: the season a skater or a goalie works through, out of a club
 *  season of `slate` games. A skater plays the schedule, so his games follow
 *  it at any length. A goalie's starts are the job's and not the schedule's,
 *  so they only give way when the season is too short to hold them. */
export function nhlWorkSlate(pos: string, slate: number): number {
  return pos === 'G' ? Math.min(slate, US_ENGINE_SEASON.nhl) : slate;
}

/* The season's workload on the engine's OWN season: 58 to 67 starts, or all
   but zero to three of the games. simNhlSeason carries it, and every count
   drawn from it, to the season the ledger says his club played that year. */
export function nhlTandemAvailable(c: NhlCareerState): boolean {
  return c.pos === 'G' && c.role !== 'backup' && !c.retired && (c.suspendedSeasons ?? 0) <= 0 && c.contractYears > 0;
}

export function nhlTandemActive(c: NhlCareerState): boolean {
  return nhlTandemAvailable(c) && c.goalieTandem?.year === c.year && c.goalieTandem.team === c.team;
}

export function setNhlTandem(c: NhlCareerState, enabled: boolean): NhlCareerState {
  if (!nhlTandemAvailable(c) || enabled === nhlTandemActive(c)) return c;
  if (enabled) return { ...c, goalieTandem: { year: c.year, team: c.team } };
  const next = { ...c };
  delete next.goalieTandem;
  return next;
}

const NHL_TANDEM_SHARE = 0.8;

function gamesFor(c: NhlCareerState, rng: () => number, tandem: boolean): { games: number; note: string | null; plannedStarts: number } {
  const risk = careerRecoveryRisk('nhl', c.purchased, (1 - c.archetype.durability) * 0.5 + (100 - c.health) / 250);
  const normal = nhlFullWorkload(c.pos, rng);
  const full = tandem ? Math.round(normal * NHL_TANDEM_SHARE) : normal;
  if (rng() < (tandem ? risk * NHL_TANDEM_SHARE : risk)) {
    const frac = 0.45 + rng() * 0.35;
    return { games: Math.max(20, Math.round(full * frac)), note: 'Injuries bit into the season.', plannedStarts: full };
  }
  return { games: full, note: null, plannedStarts: full };
}

export function simNhlSeason(
  c: NhlCareerState, teamQuality: number, rng: () => number, inSeasonRating = false, programme?: ProgrammePreparation | null,
): { line: NhlSeasonLine; notes: string[] } {
  const notes: string[] = [];
  /* Round 1226: how many games his club's season holds comes from the sourced
     ledger (src/data/usSeasonLedgerNhl.ts) by year and club, never from a
     number typed here: 84 from 2026-27, 48 in 2012-13, 56 in 2020-21, club by
     club in 2019-20. `work` is the part of it his position works through.

     THE SEASON IS DRAWN ON THE ENGINE'S OWN LENGTH, exactly as it always was
     (`fullGames`, `full`), and that draw is what the awards are judged on, so
     a short season hands out what the same season played in full would have.
     `cut` then carries each count to the season his club really played, and
     that is the line that is saved and shown. In a season of the engine's own
     length `cut` changes nothing and the two are one. Since Round 1313 the
     head to head is NOT read off the draw: it reads the two saved lines, his
     and the rival's, both on this season's length (the rival's All-Star pass
     still reads his line on the engine's own length, as the awards do). */
  const slate = seasonLength('nhl', c.year, c.team);
  const work = nhlWorkSlate(c.pos, slate);
  const cut = (n: number) => toSlate('nhl', n, work);
  const tandem = nhlTandemActive(c);
  const campRefusedTandem = c.pos === 'G' && c.role === 'backup' && c.goalieTandem?.year === c.year && c.goalieTandem.team === c.team;
  if (c.goalieTandem) delete c.goalieTandem;
  let { games: fullGames, note, plannedStarts } = gamesFor(c, rng, tandem);
  if (tandem) notes.push(`Shared crease: ${cut(plannedStarts)} planned starts.`);
  if (note) { notes.push(`🚑 ${note}`); c.health -= 7; }
  /* Round 183: the lineup decides the workload. A backup goalie gets the
     twenty-odd starts the role really carries; a skater down the lineup
     plays every night but on fourth-line ice time, so production scales
     instead of games. Absent role = first choice, byte for byte. */
  let iceShare = 1;
  if (c.role === 'backup') {
    if (c.pos === 'G') {
      fullGames = Math.max(12, Math.round(fullGames * 0.35));
      if (campRefusedTandem) notes.push('Camp put you in the backup role, so the shared crease plan did not apply.');
      notes.push(`🪑 The backup's crease: ${cut(fullGames)} starts behind the number one.`);
    } else {
      iceShare = 0.5 + rng() * 0.12;
      notes.push('🪑 Fourth-line minutes: every night, none of the power play.');
    }
  }
  const swing = seasonSwing(rng, c.age);
  const seasonRating = inSeasonRating ? stageUsSeasonRating('nhl', c, slate, nextNhlRating) : undefined;
  const seasonOverall = seasonRating?.average ?? c.ovr;
  const form = seasonOverall + moraleForm('nhl', c.morale) + (teamQuality - 78) / 9
    // Round 98: the season itself gets a say, so career years and lost
    // years both exist. Averages out to zero across a career.
    + swing;
  const strength = teamQuality + (seasonOverall - 76) * 0.4;
  const usualOdds = Math.max(0.05, Math.min(0.9, (strength - 66) / 28));
  let playoffOdds = usualOdds;
  let offensiveIceShare = iceShare;
  const plan = programme?.plan;
  const gamesPlayed = cut(fullGames);
  const penaltyKill = plan?.sport === 'nhl' && plan.tactics === 'penalty-kill' && plan.team === c.team && plan.year === c.year
    && isKillWinger(c.pos) && c.contractYears > 0 && !c.retired && !c.suspendedSeasons && bookedKill(c, plan.penaltyKill)
    ? playKillShifts(c, plan.penaltyKill, gamesPlayed, form) : undefined;
  if (penaltyKill) offensiveIceShare *= 1 - penaltyKill.shifts / (5 * gamesPlayed);
  const zoneDraws = c.pos === 'C' && programme?.plan.sport === 'nhl' && programme.plan.tactics === 'zone-draws';
  if (zoneDraws) offensiveIceShare *= 1 - NHL_DRAW_ICE_COST / 100;
  if (c.pos === 'D' && programme?.plan.sport === 'nhl' && programme.plan.tactics === 'defend') {
    const coverage = iceShare * fullGames / US_ENGINE_SEASON.nhl;
    playoffOdds = Math.min(0.9, usualOdds + NHL_SHUTDOWN_BERTH_POINTS / 100 * coverage);
    if (playoffOdds > usualOdds) {
      offensiveIceShare *= 1 - NHL_SHUTDOWN_OFFENSIVE_COST / 100;
      const edge = ((playoffOdds - usualOdds) * 100).toFixed(1);
      programme.nhlShutdownBerthGain = Number(edge);
      notes.push(`🛡️ Shutdown assignment added ${edge} percentage points to playoff qualification with less offensive ice time.`);
    } else {
      programme.idle = [...(programme.idle ?? []), 'tactics'];
      notes.push('🛡️ Shutdown assignment unused. Playoff qualification was already at the 90% cap.');
    }
  }
  /* `full` is the season on the engine's own length. Its `slate` is set here
     so the saved line keeps its keys in the order it always had. */
  const full: NhlSeasonLine = {
    year: c.year, team: c.team, age: c.age, ovr: c.ovr, games: fullGames,
    awards: [], teamResult: '', salary: c.salary,
  };
  if (slate !== US_ENGINE_SEASON.nhl) full.slate = slate;
  Object.assign(full, nhlStatLineFor({ form, pos: c.pos, scoringMult: c.archetype.scoringMult, games: fullGames, iceShare: offensiveIceShare }, rng));
  const line = nhlLineOnSlate(full, work);
  if (penaltyKill) {
    line.penaltyKill = penaltyKill;
    notes.push(`Penalty kill, ${penaltyKill.unit} unit. ${penaltyKill.clears} clears and ${penaltyKill.goalsAgainst} goals against in ${penaltyKill.shifts} shifts. ${earnedKillRole(line) ? 'You earned first-unit priority and a raise on your next offer from this club next season.' : 'Your next audition is for the second unit.'}`);
  }
  if (c.pos === 'G' && c.contractYears > 0 && !c.retired && !(c.suspendedSeasons ?? 0)
    && plan?.sport === 'nhl' && plan.year === c.year && plan.team === c.team && isShootoutStance(plan.tactics)
    && line.games >= 6 && line.wins !== undefined && line.wins <= line.games) {
    const shootout = playGoalieShootouts(c, plan.tactics, line.games, line.wins);
    line.shootout = shootout;
    const change = shootout.wins - shootout.usualWins;
    line.wins += change;
    if (line !== full && full.wins !== undefined) full.wins = Math.max(0, Math.min(fullGames, full.wins + Math.round(change * US_ENGINE_SEASON.nhl / work)));
    notes.push(`Shootouts: you won ${shootout.wins} of ${shootout.earlyShots + shootout.dekes}. Your usual depth would have won ${shootout.usualWins}.`);
  }
  if (zoneDraws && line.games > 0) {
    const draws = playDefensiveDraws(c, line.games, form);
    line.defensiveDraws = draws;
    const verdict = earnedDrawTrust(draws) ? 'You earned an edge at your next camp with this club.' : 'Your next camp keeps its usual evaluation.';
    notes.push(`Defensive-zone shifts: won ${draws.won} of ${draws.taken} faceoffs in your own end. ${verdict}`);
  }
  if (tandem) line.tandemStarts = cut(plannedStarts);
  if (seasonRating) line.seasonRating = seasonRating;
  // Round 123: computed up here rather than down with the rest of the awards
  // because the Conn Smythe is decided inside the playoff block below and it
  // needs the same number everything else is judged on.
  const statScore = nhlSeasonScore(c.pos, full);

  let result = 'Missed the playoffs';
  let poStage = -1;
  if (rng() < playoffOdds) {
    let stage = 0;
    const usualSeriesOdds = 0.42 + (strength - 78) / 85;
    const checking = programme?.plan.sport === 'nhl' && programme.plan.tactics === 'playoff-checking' && nhlCheckingForward(c.pos);
    const edge = checking ? Math.min(Math.max(0, (1 - usualSeriesOdds) * 100), NHL_CHECKING_SERIES_POINTS / (c.role === 'backup' ? 2 : 1)) : 0;
    if (edge > 0) line.poChecking = { seriesEdge: edge, pointsTraded: 0 };
    while (stage < 4 && rng() < usualSeriesOdds + edge / 100) stage++;
    poStage = stage;
    result = NHL_CAREER_PLAYOFF_RESULTS[stage];
    if (result === 'WON THE STANLEY CUP') {
      c.cups += 1;
      c.fanbase = Math.min(100, c.fanbase + 15);
      notes.push('🏆 THE CUP. Your day with it is coming.');
      // Round 123: winning the Cup already narrowed the field to your own
      // dressing room, so that is what you are drawn against. Patrick Roy is
      // the only man to win it three times.
      if (wonAward(rng, 'nhl', 'connSmythe', c.pos, statScore)) {
        line.awards.push('Conn Smythe'); c.connSmythes += 1; notes.push('🏆 CONN SMYTHE.');
      }
    }
  }
  line.teamResult = result;

  // Round 103: sixteen wins is its own season, so it gets its own line.
  const poDepth = playoffDepthOf(poStage >= 0, poStage);
  if (poDepth >= 0) {
    const poG = playoffGames(poDepth, rng, 'nhl');
    const clutch = clutchSwing(rng);
    const poForm = form + clutch - 1.2;   // playoff hockey is tighter
    line.poGames = poG;
    if (c.pos === 'G') {
      if (c.role === 'backup') line.poStarts = Math.floor(poG * line.games / slate);
      const starts = line.poStarts ?? poG;
      const roundWins = NHL_PLAYOFF_FORMAT.series[0][0];
      const rounds = NHL_PLAYOFF_FORMAT.series.length;
      // An eliminated team lost at least one full series and won fewer than the next round would require.
      const teamWinLimit = poDepth < rounds ? Math.min(roundWins * (poDepth + 1) - 1, poG - roundWins) : roundWins * rounds;
      // Consume the same save-percentage draw even if the backup didn't start.
      const svpct = Math.min(0.96, Math.max(0.86, Math.round((0.903 + (poForm - 64) * 0.0012 + rng() * 0.006) * 1000) / 1000));
      if (starts === 0) {
        notes.push(`📊 Playoffs: No starts in ${poG} team games.`);
      } else {
        line.poWins = Math.max(0, Math.min(starts, teamWinLimit, Math.round(starts * (0.45 + (poForm - 64) * 0.006))));
        line.poSvpct = svpct;
        const workload = line.poStarts === undefined ? `${poG} games` : `${starts} ${starts === 1 ? 'start' : 'starts'} in ${poG} team games`;
        const wins = line.poStarts !== undefined && line.poWins === 1 ? 'win' : 'wins';
        notes.push(`📊 Playoffs: ${workload}, ${line.poWins} ${wins}, ${svpct.toFixed(3)} SV%.`);
      }
    } else {
      const pg = poG / US_ENGINE_SEASON.nhl;
      const off = (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).offense;
      line.poGoals = Math.max(0, Math.round((4 + (poForm - 62) * 1.35) * c.archetype.scoringMult * off * pg + rng() * 2));
      line.poAssists = Math.max(0, Math.round((7 + (poForm - 62) * 1.5) * (c.pos === 'D' ? 1.15 : 1.05 - (c.archetype.scoringMult - 1) * 0.5) * pg + rng() * 3));
      if (line.poChecking) {
        const original = line.poGoals + line.poAssists;
        const attacks = 1 - NHL_CHECKING_SCORING_COST / 100;
        line.poGoals = Math.round(line.poGoals * attacks);
        line.poAssists = Math.round(line.poAssists * attacks);
        line.poChecking.pointsTraded = original - line.poGoals - line.poAssists;
        notes.push(`Checking line: +${line.poChecking.seriesEdge} percentage points in each series. ${countOf(line.poChecking.pointsTraded, 'point', 'points')} traded in this run.`);
      }
      line.poPoints = (line.poGoals ?? 0) + (line.poAssists ?? 0);
      notes.push(`📊 Playoffs: ${poG} games, ${line.poGoals}G ${line.poAssists}A ${line.poPoints}P.`);
    }
    const cn = line.poStarts === 0 ? null : clutchNote(clutch, poDepth, 'nhl', poForm);
    if (cn) notes.push(cn);
  }

  /* Round 123: the All-Star nod was a naked threshold and a MEDIAN career
     collected eight of them, with the best of 300 careers on twenty one.
     Gordie Howe holds the real record at twenty one selections, twelve first
     team and nine second, over twenty six seasons, and nobody else is close.
     Twelve players make it a year, six positions across two teams, so the
     draw is against the other men who play your position. The major was
     gated on an overall of 91 and fired twice in 300 careers. Wayne Gretzky
     won nine Harts, Bobby Orr eight Norrises, Jacques Plante seven Vezinas.
     See careerAwards.ts. */
  if (c.seasons.length === 0 && wonAward(rng, 'nhl', 'calder', c.pos, statScore)) {
    line.awards.push('Calder Trophy'); notes.push('🏆 Calder Trophy.');
  }
  if (wonAward(rng, 'nhl', 'nhlAllStar', c.pos, statScore)) {
    line.awards.push('All-Star'); c.allStars += 1; notes.push('⭐ All-Star.');
  }
  if (wonAward(rng, 'nhl', 'nhlMajor', c.pos, statScore)) {
    const award = majorAwardName(c.pos);
    line.awards.push(award); c.harts += 1; notes.push(`👑 THE ${award.toUpperCase()}.`);
  }

  // ── Round 59: the rest of the trophy case ──
  // The game had Calder, All-Star, one major and Conn Smythe only, so a
  // shutdown defenseman or a backup who took the job could play fifteen years
  // and win nothing. Every seat on the bench now has hardware to chase.
  //
  // Round 123: the stat gates stay, because a man who scored 30 is not in the
  // Rocket Richard conversation whatever else happened. What got replaced is
  // the coin flip after the gate, and this is where it was most obviously
  // wrong: the Rocket Richard and the Art Ross have exactly one winner each
  // per season and the old code gave them out on a 60 percent roll.
  // Round 1226: every gate reads the season on the engine's own length (`full`).
  const isSkater = c.pos !== 'G';
  const pts = (full.points ?? 0);
  if (isSkater && (full.goals ?? 0) >= 45 && fullGames >= 70 && wonAward(rng, 'nhl', 'rocketRichard', c.pos, statScore)) {
    line.awards.push('Rocket Richard'); notes.push('🚀 Rocket Richard, most goals in the league.');
  }
  if (isSkater && pts >= 100 && fullGames >= 70 && wonAward(rng, 'nhl', 'artRoss', c.pos, statScore)) {
    line.awards.push('Art Ross'); notes.push('🎩 Art Ross, league scoring title.');
  }
  if (c.pos === 'C' && fullGames >= 70 && wonAward(rng, 'nhl', 'selke', c.pos, statScore)) {
    line.awards.push('Selke Trophy'); notes.push('🛡️ Selke Trophy, best defensive forward.');
  }
  if (c.pos === 'G' && (full.svpct ?? 0) >= 0.925 && fullGames >= 50 && wonAward(rng, 'nhl', 'jennings', c.pos, statScore)) {
    line.awards.push('William Jennings'); notes.push('🧱 Jennings Trophy, fewest goals against.');
  }
  if (isSkater && fullGames >= 78 && c.health >= 80 && wonAward(rng, 'nhl', 'masterton', c.pos, statScore)) {
    line.awards.push('Masterton Nominee'); notes.push('🎖️ Masterton nomination for perseverance.');
  }
  // A real bounce off a lost season, not just a good year. The season before
  // is a saved line, so its games are read as the full season they stand for
  // (48 of 48 in 2012-13 was no lost year).
  const prevSeason = c.seasons[c.seasons.length - 1];
  const prevEq = prevSeason ? fullSeasonOf('nhl', prevSeason.games, nhlWorkSlate(c.pos, prevSeason.slate ?? US_ENGINE_SEASON.nhl)) : 0;
  if (prevSeason && prevEq <= 35 && fullGames >= 70 && wonAward(rng, 'nhl', 'nhlComeback', c.pos, statScore)) {
    line.awards.push('Comeback Player of the Year'); notes.push('🔁 Comeback Player of the Year.');
  }

  c.earnings += c.salary;
  // Round 98: tell the player when the season itself was the story.
  const sn = swingNote(swing, 'nhl');
  if (sn) notes.push(sn);
  // Round 104: the rival played his season too, on the same scale as mine,
  // so the head to head is an honest comparison rather than a vibe.
  // Round 1313: on the same LINE as mine. His season is made by the functions
  // that make mine (nhlRivalSeason), at his own position, carried to this
  // season's slate, and the head to head reads the two SAVED lines, his and
  // mine, through one function (nhlHeadToHeadScore). The awards and his
  // All-Star pass still read the draw on the engine's own length (`full`).
  if (c.rival && !c.rival.retired) {
    for (const n of judgeRivalSeason(c.rival, nhlHeadToHeadScore(c.pos, line), c.name, 'nhl', rng, nhlRivalSeason(c.year, { pos: c.pos, slate }))) notes.push(n);
  }
  /* Round 525: the rivalry beat, rolled right after the rival's own season,
     the same point in the loop the flagship and the NFL career roll their
     own. A fired beat waits as a pending card; the board applies it through
     dismissNhlRivalryEvent, never here, so the state this function hands
     back stays the pure season sim it always was. */
  const rivalryEvent = nhlRivalryTick(c, rng, line);
  if (rivalryEvent) c.pendingRivalryEvent = rivalryEvent;
  /* Round 796: a season the beat roll left empty can put a rival choice in
     front of you instead, answered on the board, never applied here. It
     rolls on its own seasonChoiceRng, never this season's stream. */
  else nhlRivalryChoiceTick(c);
  c.seasons.push(line);
  return { line, notes };
}

/* Round 1313: the regular season's stat block, the healthy workload and the carry to the season's real
   length, each cut out of simNhlSeason (and gamesFor) into a pure function with not one draw and not one
   saved byte moved, so the rival's season can be made by the same functions that make the player's. Each
   reads its input and `rng` and nothing else; nhlStatLineFor returns only the keys that position's block
   writes, in the order it writes them (the saved key order is part of byte equal, and simNhlSeason assigns
   them onto `full` where the block stood). A later round that needs one season's line reads these and does
   not cut the block a second time. */

/** What nhlStatLineFor reads: `scoringMult` is the archetype's (a goalie's line reads none), `games` the
 *  workload on the engine's own length, `iceShare` 1 for a first choice and less down the lineup. */
export interface NhlLineInput { form: number; pos: NhlCareerPos; scoringMult: number; games: number; iceShare: number }
/** The keys of a season line the stat block writes. */
export type NhlStatLine = Pick<NhlSeasonLine, 'wins' | 'svpct' | 'goals' | 'assists' | 'points'>;

/** One season's stat block on the engine's own length. Draws: a goalie 2, a skater 2. */
export function nhlStatLineFor(x: NhlLineInput, rng: () => number): NhlStatLine {
  const form = x.form;
  const fullGames = x.games;
  const iceShare = x.iceShare;
  const full: NhlStatLine = {};
  if (x.pos === 'G') {
    full.wins = Math.max(8, Math.round(fullGames * (0.3 + (form - 64) * 0.009) + rng() * 4));
    full.svpct = Math.min(0.938, Math.max(0.885, Math.round((0.898 + (form - 64) * 0.0011 + rng() * 0.006) * 1000) / 1000));
  } else {
    const g = fullGames / US_ENGINE_SEASON.nhl;
    const mult = x.scoringMult;
    // Round 97: NHL_POS_PROFILE carries an offense weight (D is 0.55) that
    // this line never used, so defencemen were finishing with a median of 20
    // goals, roughly what a first line winger scores. Assists deliberately
    // stay high for a defenceman, because that is how they actually produce.
    const off = (NHL_POS_PROFILE[x.pos] ?? NHL_POS_PROFILE.C).offense;
    full.goals = Math.min(72, Math.max(1, Math.round((4 + (form - 62) * 1.35) * mult * off * g * iceShare + rng() * 5)));
    full.assists = Math.min(90, Math.max(2, Math.round((7 + (form - 62) * 1.5) * (x.pos === 'D' ? 1.15 : 1.05 - (mult - 1) * 0.5) * g * iceShare + rng() * 7)));
    full.points = (full.goals ?? 0) + (full.assists ?? 0);
  }
  return full;
}

/** The healthy workload on the engine's own season, as gamesFor draws it: 58 to 67 starts, or all but zero to
 *  three of the games. Draws: 1. */
export function nhlFullWorkload(pos: string, rng: () => number): number {
  return pos === 'G' ? 58 + Math.floor(rng() * 10) : US_ENGINE_SEASON.nhl - 3 + Math.floor(rng() * 4);
}

/** The season line that is saved, out of the season on the engine's own length and the games his position
 *  works through that year (nhlWorkSlate). In a season of the engine's own length it is `full` ITSELF, the
 *  one object the season sim always kept. Draws nothing. */
export function nhlLineOnSlate(full: NhlSeasonLine, work: number): NhlSeasonLine {
  const cut = (n: number) => toSlate('nhl', n, work);
  const fullGames = full.games;
  /* The line that is saved: the same season at the length his club played.
     Goals and assists are each carried, and the points are their sum, so the
     saved line always adds up. Rates (the save percentage) do not move. */
  const line: NhlSeasonLine = work === US_ENGINE_SEASON.nhl ? full : { ...full, games: cut(fullGames) };
  if (line !== full) {
    if (full.wins !== undefined) line.wins = cut(full.wins);
    if (full.goals !== undefined && full.assists !== undefined) {
      line.goals = cut(full.goals);
      line.assists = cut(full.assists);
      line.points = line.goals + line.assists;
    }
  }
  return line;
}

/** Round 1313: who had the better year is the season score of exactly the parts a printed NHL line shows, the
 *  same function for both men (a goalie is read on wins and save percentage, a skater on his points). */
export function nhlHeadToHeadScore(pos: NhlCareerPos, line: NhlSeasonLine): number {
  return nhlSeasonScore(pos, nhlLineAsPrinted(line, pos));
}

/**
 * Round 1313: the NHL rival's season on the player's own line (the NFL's binding of Round 1227, in hockey's
 * terms). Two draws of the season's stream (the law, rivalSeasonDraws), everything else from his keyed stream.
 * His position is his own; a skater's kind (his scoring) is hashed off his name among his position's kinds, a
 * goalie's line reads none; a healthy workload on the engine's own season, drawn by the player's own function,
 * at full ice time; his line made by the player's own function and carried to THE PLAYER'S SLATE of that year
 * (the season sim hands it in); his All-Star pass by the expression that decides the player's, on the full
 * line; printed by the player's printer and scored by the one head to head function. Total: a position no
 * table holds falls back to the player's, then to C, the stat block's own fallback.
 */
export function nhlRivalSeason(year: number, mine: { pos: NhlCareerPos; slate: number }): RivalSeasonPlay {
  return (r, form, rng) => {
    const keyed = rivalSeasonStream('nhl-rival', r, year, rng, rivalSeasonDraws('nhl', r.pos));
    const pos = (r.pos in NHL_ARCHETYPES ? r.pos : mine.pos in NHL_ARCHETYPES ? mine.pos : 'C') as NhlCareerPos;
    const scoringMult = pos === 'G' ? 0 : rivalKindOf('nhl-rival-kind', r, NHL_ARCHETYPES[pos]).scoringMult;
    const games = nhlFullWorkload(pos, keyed);
    const full: NhlSeasonLine = {
      year, team: r.team, age: r.age, ovr: r.ovr, games, awards: [], teamResult: '', salary: 0,
      ...nhlStatLineFor({ form, pos, scoringMult, games, iceShare: 1 }, keyed),
    };
    const season = nhlLineOnSlate(full, nhlWorkSlate(pos, mine.slate));
    const allStar = wonAward(keyed, 'nhl', 'nhlAllStar', pos, nhlSeasonScore(pos, full));
    return { line: nhlStatLine(season, pos), score: nhlHeadToHeadScore(pos, season), year, allStar };
  };
}

function nextNhlRating(c: NhlCareerState, rng: () => number): number {
  // Round 59: progression slowed, with the fall starting at the age this
  // position actually falls off. Goalies last longest, as they do.
  if (c.age <= 25 && c.ovr < c.pot) {
    const drag = c.ovr >= 92 ? 0.25 : c.ovr >= 88 ? 0.5 : c.ovr >= 84 ? 0.75 : 1;
    const raw = 1 + Math.floor(rng() * 2);
    return Math.min(c.pot, c.ovr + Math.max(c.ovr >= 88 ? 0 : 1, Math.round(raw * drag)));
  } else if (c.age <= 28 && c.ovr < c.pot && rng() < 0.45) {
    return Math.min(c.pot, c.ovr + 1);
  } else if (c.age >= ((NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).cliff)) {
    const wear = (100 - c.health) / 40;
    return Math.max(60, Math.round(c.ovr - (1 + rng() * 2 + wear) * (c.age >= 37 ? 1.5 : 1)));
  }
  return c.ovr;
}

export function nhlProgress(c: NhlCareerState, rng: () => number, seasonRating?: UsSeasonRating): string[] {
  const notes: string[] = [];
  const before = c.ovr;
  const legacyRating = nextNhlRating(c, rng);
  c.ovr = seasonRating?.finish ?? legacyRating;
  if (c.ovr - before >= 4) notes.push(`📈 The leap: ${before} to ${c.ovr}.`);
  if (before - c.ovr >= 3) notes.push(`📉 The legs go first: ${before} to ${c.ovr}.`);
  if (c.age >= 31) c.health = Math.max(30, c.health - 3);
  c.age += 1;
  c.year += 1;
  c.contractYears -= 1;
  c.morale = Math.max(20, Math.min(100, c.morale + Math.round(rng() * 10 - 4)));
  /* Round 183: a year down the lineup wears on you and the crowd learns
     other names. */
  if (c.role === 'backup') {
    c.morale = Math.max(20, c.morale - 3);
    c.fanbase = Math.max(0, c.fanbase - 2);
  }
  // ── Round 59: the corruption meter resolves here ──
  const heat = c.heat ?? 0;
  if (heat > 0) {
    const dm = c.dirtyMoney ?? 0;
    const drift = dm > 0 ? Math.min(8, 2 + dm * 0.5) : -usCareerSeasonCool(c.purchased, 9);
    c.heat = Math.max(0, Math.min(100, heat + drift));
    if ((c.heat ?? 0) >= 90 && (c.suspendedSeasons ?? 0) === 0) {
      c.suspendedSeasons = 1;
      c.dirtyMoney = 0;
      c.fanbase = Math.max(0, c.fanbase - 30);
      c.morale = Math.max(0, c.morale - 25);
      notes.push('🚨 Suspended indefinitely by the league. Every dollar they could trace is gone.');
    } else if ((c.heat ?? 0) >= 65 && (c.heat ?? 0) - drift < 65) {
      notes.push('🕵️ The league office has opened a formal investigation.');
    }
  }
  /* Round 422: THE YEAR'S PAY IS BANKED HERE, and until this round it never was.
     Reported by the owner playing the game: "none of my money is going into my
     account, it just keeps going into the negatives even when I am making 30
     million dollars a year." Exactly right, and the line above was the whole
     story. It subtracted upkeep and added NOTHING, and the `?? earnings * 0.45`
     fallback only fires while netWorth is undefined, so after the first year it
     was a number that could only ever go down.
     The `if (upkeep > 0)` gate hid the other half of it: a player who buys
     nothing has no upkeep, so his net worth never moved off his signing bonus no
     matter what he earned. Both halves are gone; the pay lands every year.
     TAKE_HOME is the same 0.45 this file already used to turn career earnings
     into money actually banked, so no new number is invented here, it is just
     applied every year instead of once.
     The fallback deliberately uses earnings MINUS this year's salary, because
     the season sim adds the salary to earnings before this runs, and crediting
     both would pay a legacy save twice for the same season. */
  const upkeep = c.yearlyCosts ?? 0;
  const seasonPay = c.seasons.at(-1)?.salary ?? c.salary;
  const priorNet = c.netWorth ?? Math.round(Math.max(0, c.earnings - seasonPay) * TAKE_HOME * 10) / 10;
  c.netWorth = Math.round((priorNet + seasonPay * TAKE_HOME - upkeep) * 10) / 10;
  /* Round 1534: the shop pays what its cards print (src/lib/usCareerAnnualBenefits.ts), straight after the pay
     line so Cash is in tenths, and before the money app. Stakes draw on their own keyed stream, never this rng. */
  for (const line of settleUsCareerShop(c, NHL_SPEND_ITEMS)) notes.push(line);
  /* Round 470: the money app's season, after the pay and the upkeep have
     landed, the same place in the loop Soccer Career and the NFL career run
     it. Savings pays, every price moves, and a balance the upkeep has pushed
     under the floor is covered out of savings and then holdings before
     anything else sees it. Its own random stream, so nothing here shifts the
     season's rng. */
  for (const line of nhlMoneySeasonTick(c).events) notes.push(line);
  /* Round 525: the inbox. Silent on purpose, the same way the flagship's
     phone never announces a new text in the season feed: the unread badge
     on the Inbox box is the tell. Round 822: it delivers on the hockey
     calendar and draws from its own keyed stream, never this season's rng,
     and it is told whether the career goes on (the same nhlShouldRetire the
     board asks right after this returns), so a player who retires this
     summer is never sent a text about next season. */
  const support = applyUsCareerAnnualBenefits(c, 'nhl', c.age - 1, seasonRating?.support);
  if (support) notes.push(support);
  receiveNhlInboxTexts(c, !nhlShouldRetire(c));
  return notes;
}

/* Round 179: the real July 1. Replaces the old two-button 'contract' card in
   the event deck; the board now guarantees this screen before any season
   starts with no deal. */
export function buildNhlFaWindow(c: NhlCareerState, incumbentQuality: number, rng: () => number = Math.random): FaWindow {
  const window = buildFaWindow({
    sport: 'nhl',
    currentTeam: c.team,
    pool: nhlEraTeamIds(c.eraId).map(id => ({ id, label: nhlTeamLabelOf(id, c.eraId) })),
    market: nhlMarketSalary(c),
    discount: 0.88,
    minSalary: 0.4,
    ovr: c.ovr,
    age: c.age,
    accolades: c.allStars,
    cliffAge: (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).cliff,
    incumbentQuality,
    rng,
  });
  const incumbent = retainedKillRole(c) && window.offers.find(offer => offer.incumbent);
  if (incumbent) {
    incumbent.salary = killRetentionSalary(incumbent.salary);
    incumbent.pitch += ' Your penalty-kill results earned a raise on this offer.';
  }
  return window;
}

export function nhlFaPushArgs(c: NhlCareerState, rng: () => number = Math.random): FaPushArgs {
  return { ovr: c.ovr, age: c.age, accolades: c.allStars, cliffAge: (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).cliff, rng };
}

/* Round 207: the extension talk, the decision that comes BEFORE free
   agency. Same wrapper shape as the window above: this file owns the
   sport's numbers, usCareerExtension.ts owns the rules. */
export function buildNhlExtension(c: NhlCareerState, rng: () => number = Math.random): ExtensionTalk {
  const talk = buildExtension({
    sport: 'nhl',
    team: c.team,
    label: nhlTeamLabelOf(c.team, c.eraId),
    market: nhlMarketSalary(c),
    minSalary: 0.4,
    ovr: c.ovr,
    age: c.age,
    accolades: c.allStars,
    cliffAge: (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).cliff,
    rng,
  });
  if (talk.offer && retainedKillRole(c)) {
    talk.offer.salary = killRetentionSalary(talk.offer.salary);
    talk.offer.line += ' Your penalty-kill results earned a raise on this offer.';
  }
  return talk;
}

export function nhlExtPushArgs(c: NhlCareerState, rng: () => number = Math.random): ExtPushArgs {
  return { ovr: c.ovr, age: c.age, accolades: c.allStars, cliffAge: (NHL_POS_PROFILE[c.pos] ?? NHL_POS_PROFILE.C).cliff, rng };
}

/** Round 1038: the whole deck, built exactly as drawNhlEvent builds it, a big
 *  press moment included first (marked press 'big'). The summer deals from it. */
export function nhlEventDeck(c: NhlCareerState, rng: () => number): NhlCareerEvent[] {
  return buildNhlDeck(c, rng, false).deck;
}

/** One card, every draw what it always was. */
export function drawNhlEvent(c: NhlCareerState, rng: () => number): NhlCareerEvent {
  const { big, deck, corrupt, arcOpen } = buildNhlDeck(c, rng, true);
  if (big) return big;
  return pickDeckCard(deck, corrupt, arcOpen, rng);
}

function buildNhlDeck(c: NhlCareerState, rng: () => number, stopAtBig: boolean): { big: NhlCareerEvent | null; deck: NhlCareerEvent[]; corrupt: NhlCareerEvent[]; arcOpen: boolean } {
  const deck: NhlCareerEvent[] = [];
  /* Round 179: the 'contract' card left this deck for the free agency window. */

  /* Round 184: the press room reads the season. Big moments take the floor
     outright; the smaller questions join the deck. */
  const press = buildPressMoment('nhl', pressFactsFrom(c, nhlTeamLabelOf(c.team, c.eraId)), rng);
  let big: NhlCareerEvent | null = null;
  if (press) {
    const ev: NhlCareerEvent = {
      id: press.id, title: press.title, body: press.body, press: press.big ? 'big' : 'small',
      options: press.options.map(o => ({
        label: o.label, effect: o.effectLine,
        apply: (cc: NhlCareerState, r: () => number) => applyPressChoice(cc, o, r),
      })),
    };
    if (press.big) {
      big = ev;
      if (stopAtBig) return { big, deck, corrupt: [], arcOpen: false };
    }
    deck.push(ev);
  }

  deck.push({
    id: 'training',
    title: 'Summer plan',
    body: 'The lake house or the gym. Where does the summer go?',
    options: [
      { label: 'Skills coach', effect: c.age >= 31 ? 'Health +4, up to 100' : 'Rating +1 or +2, up to your ceiling', apply: (cc, r) => usCareerSkillSummer(cc, r, 31, 'Maintenance summer.') },
      { label: 'Strength block', effect: 'Durability', apply: (cc) => { cc.health = Math.min(100, cc.health + 10); return 'Health +10. Built for April through June.'; } },
      { label: 'The content summer', effect: 'Fame', apply: (cc) => { cc.fanbase = Math.min(100, cc.fanbase + 12); const fee = bankUsCareerFee(cc, 2, nhlEraById(cc.eraId).moneyScale); return `Golf videos and a doc crew. ${fee}M banked.`; } },
    ],
  });
  if (c.morale < 55) {
    deck.push({
      id: 'unhappy',
      title: 'It is not working here',
      body: 'The system, the minutes, the losing. Your agent is on the phone.',
      options: [
        { label: 'Request a trade', effect: 'Fresh sheet of ice', apply: (cc, r) => { /* Round 1104: never a trade to the club he is already at. */ const pool = nhlEraTeamIds(cc.eraId).filter(id => id !== cc.team); const nt = pool[Math.floor(r() * pool.length)]; cc.team = nt; cc.morale = 74; cc.fanbase = 38; return `Traded to ${nhlTeamLabelOf(nt, cc.eraId)}.`; } },
        { label: 'Say nothing, work', effect: 'Room respect', apply: (cc) => { cc.morale += 7; cc.fanbase += 4; return 'Heads down. The room respects it.'; } },
      ],
    });
  }
  deck.push({
    id: 'media',
    title: 'The spicy podcast',
    body: 'A player-run podcast wants your unfiltered thoughts on the league.',
    options: [
      { label: 'Chirp away', effect: 'Viral', apply: (cc) => { cc.fanbase = Math.min(100, cc.fanbase + 10); cc.morale -= 3; return 'The clips rip around the league group chats.'; } },
      { label: 'Keep it boring', effect: 'Respect', apply: (cc) => { cc.morale += 4; return 'Good clip, no headlines. Hockey answer.'; } },
    ],
  });
  // ── Round 59: 90 life events and the corruption deck join the draw ──
  deck.push(...getNhlLifeEventsA(c, rng));
  deck.push(...getNhlLifeEventsB(c, rng));
  deck.push(...getNhlLifeEventsC(c, rng)); /* Round 920: deck C, 36 cards, draws nothing from rng */
  const corrupt = getNhlCorruptionEvents(c, rng);
  /* Round 1038: marked, so the summer keeps the integrity arc to card 1. */
  for (const e of corrupt) e.corruption = true;
  deck.push(...corrupt);
  const arcOpen = Object.keys(c.lifeFlags ?? {}).some(k => ['bounty', 'cap', 'doctor', 'tips', 'juniorAgent', 'wash'].includes(k));
  return { big, deck, corrupt, arcOpen };
}

export function nhlShouldRetire(c: NhlCareerState): boolean {
  return c.ovr <= 63 || c.age >= (c.pos === 'G' ? 41 : 40) || c.seasons.length >= 22;
}

export interface NhlLegacy { score: number; verdict: string; hof: boolean; bullets: string[]; standout?: LegacyRead['standout'] }

export function nhlCareerTotals(c: NhlCareerState) {
  let goals = 0, assists = 0, points = 0, wins = 0, games = 0;
  for (const s of c.seasons) {
    goals += s.goals ?? 0; assists += s.assists ?? 0; points += s.points ?? 0; wins += s.wins ?? 0; games += s.games;
  }
  return { goals, assists, points, wins, games };
}

/* Round 1051: the legacy score reads a table per calibration through the one
   scorer (legacyRead, careerHallOfFame.ts). Calibration 1 is the Round 123
   formula below to the last bit; a career is read on the calibration it
   retired on (hallCalibrationOf). */
const NHL_LEGACY_V1: LegacyWeights = {
  awards: { cups: 85, harts: 160, connSmythes: 85, allStars: 45 },
  season: 7,
  positions: {
    G: { terms: [{ stat: 'wins', per: 6.5 }] },
    '*': { terms: [{ stat: 'points', per: 18 }] },
  },
};
/* Calibration 2 (Round 1051). It contains calibration 1 unchanged (the same
   awards, the same season weight, each position's old terms first and in
   order) and only adds, so no career scores lower on it. What it adds:
   a base where calibration 1 read nothing, and the standout: a career total
   near the top of this game's books for the position, in any family on the
   list, earns credit of its own (legacyRead; only the best family counts).
   Every from and to mark, the list itself (the half rule) and the measured
   base terms come from scripts/data/careerHallMarks.json, which
   scripts/genCareerHallMarks.mjs derives from measured careers; section 17 of
   scripts/simCareerHall.mjs fails if this table and that ledger disagree. */
const NHL_LEGACY_V2: LegacyWeights = {
  awards: { cups: 85, harts: 160, connSmythes: 85, allStars: 45 },
  season: 7,
  positions: {
    C: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 923, to: 1110, label: 'goals' },
        { stat: 'assists', from: 991, to: 1130, label: 'assists' },
        { stat: 'points', from: 1810, to: 2110, label: 'points' },
      ],
    },
    LW: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 872, to: 1040, label: 'goals' },
        { stat: 'assists', from: 940, to: 1100, label: 'assists' },
        { stat: 'points', from: 1730, to: 1970, label: 'points' },
      ],
    },
    RW: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 840, to: 979, label: 'goals' },
        { stat: 'assists', from: 935, to: 1060, label: 'assists' },
        { stat: 'points', from: 1760, to: 2020, label: 'points' },
      ],
    },
    D: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'assists', from: 1100, to: 1240, label: 'assists' },
        { stat: 'points', from: 1450, to: 1640, label: 'points' },
      ],
    },
    G: {
      terms: [{ stat: 'wins', per: 6.5 }],
      standout: [
        { stat: 'wins', from: 721, to: 794, label: 'wins' },
      ],
    },
    '*': { terms: [{ stat: 'points', per: 18 }] },
  },
};
/* Calibration 3 (Round 1301). Calibration 2 with the standout marks measured
   again on the season Round 1226 made the engine play (84 games from
   2026-27): nothing else differs, the awards, the season weight and every
   term are calibration 2's. A skater's career totals run about 84 over 82 of
   what the old marks were cut on, so against them about one career in eight
   stood out where the design says one in ten. A career that retired on
   calibration 2 keeps that table and the ballot it was told; a career that
   retires from Round 1301 on is read here. Every mark is the ledger's
   (scripts/data/careerHallMarks.json, the block of calibration 3), written by
   scripts/genCareerHallMarks.mjs; section 17 of scripts/simCareerHall.mjs
   fails if this table and that block disagree. */
const NHL_LEGACY_V3: LegacyWeights = {
  awards: { cups: 85, harts: 160, connSmythes: 85, allStars: 45 },
  season: 7,
  positions: {
    C: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 954, to: 1130, label: 'goals' },
        { stat: 'assists', from: 1010, to: 1160, label: 'assists' },
        { stat: 'points', from: 1860, to: 2130, label: 'points' },
      ],
    },
    LW: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 891, to: 1080, label: 'goals' },
        { stat: 'assists', from: 959, to: 1120, label: 'assists' },
        { stat: 'points', from: 1770, to: 2040, label: 'points' },
      ],
    },
    RW: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'goals', from: 858, to: 991, label: 'goals' },
        { stat: 'assists', from: 956, to: 1070, label: 'assists' },
        { stat: 'points', from: 1800, to: 2040, label: 'points' },
      ],
    },
    D: {
      terms: [{ stat: 'points', per: 18 }],
      standout: [
        { stat: 'assists', from: 1120, to: 1260, label: 'assists' },
        { stat: 'points', from: 1460, to: 1640, label: 'points' },
      ],
    },
    G: {
      terms: [{ stat: 'wins', per: 6.5 }],
      standout: [
        { stat: 'wins', from: 720, to: 792, label: 'wins' },
      ],
    },
    '*': { terms: [{ stat: 'points', per: 18 }] },
  },
};
export const NHL_LEGACY_WEIGHTS: Record<HallCalibration, LegacyWeights> = { 1: NHL_LEGACY_V1, 2: NHL_LEGACY_V2, 3: NHL_LEGACY_V3 };

export function nhlLegacyOf(c: NhlCareerState): NhlLegacy {
  const t = nhlCareerTotals(c);
  /* Round 123 recalibration. A median career used to collect eight All-Star
     selections, so allStars * 26 was 208 free points for being ordinary and
     69 percent of careers retired to the Hall of Fame. An All-Star nod is
     now worth 45 because you have to be one of forty four players in the
     league to get one, the major is worth 160 because Gretzky only managed
     nine of them in twenty seasons, and the points term came down because
     twenty one seasons of hockey adds up whoever you are.

     Measured over 1100 careers after: median score 307, Hall of Fame 16.5
     percent, Rushmore tier 2.5 percent, forced 90 ceiling career gets in 70
     percent of the time. The bottom tier moved from 170 to 230 for the same
     reason as baseball: at 170 nobody could reach it and the line was dead. */
  const read = legacyRead(NHL_LEGACY_WEIGHTS[hallCalibrationOf(c)], {
    pos: c.pos, seasons: c.seasons.length,
    awards: { cups: c.cups, harts: c.harts, connSmythes: c.connSmythes, allStars: c.allStars }, totals: { ...t },
  });
  const score = read.score;
  const hof = score >= 500;
  const verdict = score >= 900 ? 'Rushmore of the sport, the debate is over'
    : score >= 500 ? 'Hockey Hall of Famer'
    : score >= 330 ? 'Franchise icon, Hall of Very Good'
    : score >= 230 ? 'A long, honest NHL career'
    : 'A cup of coffee and a great story';
  /* Round 833: a defenceman's trophy count read "2 Norriss". */
  const award = nhlMajorAward(c.pos);
  const bullets = [
    `${c.seasons.length} seasons, ${c.cups} Cup${c.cups === 1 ? '' : 's'}, ${countOf(c.harts, award.one, award.many)}, ${c.connSmythes} Conn Smythe${c.connSmythes === 1 ? '' : 's'}, ${c.allStars} All-Star nods`,
    c.pos === 'G' ? `${formatNumber(t.wins)} wins in ${formatNumber(t.games)} games` : `${formatNumber(t.goals)} goals, ${formatNumber(t.assists)} assists, ${formatNumber(t.points)} points in ${formatNumber(t.games)} games`,
    `${Math.round(c.earnings)}M career earnings, ${c.draftPick > 0 ? `drafted pick ${c.draftPick}` : 'undrafted signing'}`,
  ];
  return read.standout ? { score, verdict, hof, bullets, standout: read.standout } : { score, verdict, hof, bullets };
}

/* ─── Round 59: the money ─── */
export type NhlSpendCategory = 'home' | 'ride' | 'invest' | 'body' | 'flex' | 'family' | 'shady';

export interface NhlSpendItem {
  id: string; name: string; emoji: string; category: NhlSpendCategory;
  cost: number; yearly?: number; desc: string; oneTime: boolean;
  minNetWorth?: number; minFanbase?: number; requiresDirty?: boolean; effect?: string;
}

export const NHL_SPEND_ITEMS: NhlSpendItem[] = [
  // Home
  { id: 'downtown_loft', name: 'Downtown Loft', emoji: '🏙️', category: 'home', cost: 1.5, desc: 'A real place instead of the rookie hotel, 1.5M', oneTime: true },
  { id: 'gated_house', name: 'House Behind A Gate', emoji: '🏡', category: 'home', cost: 4.5, desc: 'Where the fans cannot ring the doorbell, 4.5M', oneTime: true, minNetWorth: 4 },
  { id: 'summer_villa', name: 'Summer Villa', emoji: '🌴', category: 'home', cost: 8, yearly: 0.2, desc: 'Where the offseason actually happens, 8M', oneTime: true, minNetWorth: 9 },
  { id: 'compound', name: 'The Compound', emoji: '🏰', category: 'home', cost: 20, yearly: 0.5, desc: 'Full court, screening room, guest wing, 20M', oneTime: true, minNetWorth: 25 },
  { id: 'home_court', name: 'Private Rink And Gym', emoji: '🏒', category: 'home', cost: 5, yearly: 0.25, desc: 'Sheet of ice, shooting room, weights, cold tub, 5M', oneTime: true, minNetWorth: 6, effect: 'Health +6 every offseason' },
  { id: 'hometown_court', name: 'Rebuild Your Home Rink', emoji: '⛹️', category: 'home', cost: 2, desc: 'New boards, new glass, real dressing rooms, 2M', oneTime: true, minNetWorth: 3, effect: 'Fanbase +12' },
  // Ride
  { id: 'first_car', name: 'The Car You Always Wanted', emoji: '🚗', category: 'ride', cost: 0.15, desc: 'First real purchase. Everybody does it, 150k', oneTime: true },
  { id: 'sprinter', name: 'Custom Sprinter', emoji: '🚐', category: 'ride', cost: 0.5, desc: 'Reclining seats and four screens for road trips, 500k', oneTime: true },
  { id: 'exotic', name: 'Exotic Car', emoji: '🏎️', category: 'ride', cost: 0.6, desc: 'Photographed in the players lot constantly, 600k', oneTime: false },
  { id: 'hypercar_nhl', name: 'Hypercar', emoji: '🏁', category: 'ride', cost: 3.5, desc: 'Seven figures you will drive twice, 3.5M', oneTime: false, minNetWorth: 7 },
  { id: 'jet_share_nhl', name: 'Private Jet Share', emoji: '✈️', category: 'ride', cost: 6, yearly: 0.7, desc: 'Home for every off day, 6M', oneTime: true, minNetWorth: 12 },
  // Invest
  { id: 'restaurant_group', name: 'Restaurant Group', emoji: '🍽️', category: 'invest', cost: 1.2, desc: '35 percent chance it prints 3M, otherwise it limps', oneTime: false },
  { id: 'index_nhl', name: 'Boring Index Fund', emoji: '📈', category: 'invest', cost: 2, desc: 'Steady 7 percent. Your accountant weeps with joy', oneTime: false },
  { id: 'media_company', name: 'Media Company', emoji: '🎙️', category: 'invest', cost: 3, yearly: 0.15, desc: 'Podcasts, docs, and your own narrative, 3M', oneTime: true, minNetWorth: 5, effect: 'Fanbase +6 a year' },
  { id: 'youth_academy_nhl', name: 'Youth Academy', emoji: '🎓', category: 'invest', cost: 2.5, yearly: 0.1, desc: 'Where the next you comes from, 2.5M', oneTime: true, minNetWorth: 4, effect: 'Fanbase +8' },
  { id: 'crypto_nhl', name: 'Crypto Punt', emoji: '🪙', category: 'invest', cost: 1, desc: '20 percent chance of 5x, 80 percent chance of a lesson', oneTime: false },
  { id: 'wine_label', name: 'Wine Label', emoji: '🍷', category: 'invest', cost: 2, desc: 'Steady 10 percent and very good dinners', oneTime: true, minNetWorth: 4 },
  { id: 'team_stake', name: 'Minority Stake In A Franchise', emoji: '🏆', category: 'invest', cost: 40, desc: 'A real piece of a real team, 40M', oneTime: true, minNetWorth: 70, effect: 'Fanbase +10' },
  // Body
  { id: 'chef_nhl', name: 'Private Chef', emoji: '👨‍🍳', category: 'body', cost: 0, yearly: 0.15, desc: 'Every meal built for the whole season, 150k a year', oneTime: true, effect: 'Health +4 a year' },
  { id: 'recovery_nhl', name: 'Recovery Suite', emoji: '🧊', category: 'body', cost: 2, yearly: 0.12, desc: 'Cryo, compression, the whole circus, 2M. Injuries can still happen.', oneTime: true, minNetWorth: 3, effect: '25% lower simulated injury risk' },
  { id: 'shot_doctor', name: 'Private Skating Coach', emoji: '🎯', category: 'body', cost: 0, yearly: 0.2, desc: 'The guy who rebuilt three strides, 200k a year', oneTime: true, effect: 'Up to +1 rating during each season through age 25' },
  { id: 'sleep_nhl', name: 'Sleep Program', emoji: '😴', category: 'body', cost: 0.7, desc: 'Turns out most of it is sleep, 700k', oneTime: true, effect: 'Health +8' },
  { id: 'psych_nhl', name: 'Sports Psychologist', emoji: '🧠', category: 'body', cost: 0, yearly: 0.12, desc: 'The part nobody used to talk about, 120k a year', oneTime: true, effect: 'Morale +8 on hire' },
  { id: 'biomech_nhl', name: 'Biomechanics Team', emoji: '🔬', category: 'body', cost: 1.2, desc: 'They rebuilt your landing mechanics, 1.2M', oneTime: true, effect: 'Rating +2, up to your ceiling' },
  // Flex
  { id: 'chain_nhl', name: 'The Chain', emoji: '💎', category: 'flex', cost: 0.6, desc: 'Iced out, photographed in every tunnel, 600k', oneTime: false, minFanbase: 40 },
  { id: 'tunnel_fits', name: 'A Stylist And A Tunnel Budget', emoji: '🕶️', category: 'flex', cost: 0, yearly: 0.3, desc: 'The tunnel is a runway now, 300k a year', oneTime: true, minFanbase: 45, effect: 'Fanbase +5 a year' },
  { id: 'watch_nhl', name: 'Watch Collection', emoji: '⌚', category: 'flex', cost: 2, desc: 'Six figures on each wrist, 2M', oneTime: true, minNetWorth: 5 },
  { id: 'album', name: 'Fund Your Own Album', emoji: '🎤', category: 'flex', cost: 1, desc: 'You cannot rap. You are doing it anyway, 1M', oneTime: true, minFanbase: 55, effect: 'Fanbase +10 and endless jokes' },
  { id: 'signature_shoe', name: 'Signature Shoe Line', emoji: '👟', category: 'flex', cost: 2.5, desc: 'Your silhouette on a shoe, 2.5M', oneTime: true, minFanbase: 70, effect: 'Fanbase +12' },
  { id: 'court_mural', name: 'Mural On Your Old Rink', emoji: '🎨', category: 'flex', cost: 0.3, desc: 'Twenty feet of you where you learned, 300k', oneTime: true, minFanbase: 55 },
  { id: 'ring_copy_nhl', name: 'Second Ring, Bigger', emoji: '💍', category: 'flex', cost: 0.5, desc: 'A custom copy with more diamonds than the real one, 500k', oneTime: true, minNetWorth: 8 },
  // Family
  { id: 'mom_house_nhl', name: 'Buy Your Mother A House', emoji: '❤️', category: 'family', cost: 2, desc: 'The reason most people do any of this, 2M', oneTime: true, minNetWorth: 2.5, effect: 'Morale +15' },
  { id: 'siblings_nhl', name: 'Pay For Your Siblings College', emoji: '🎓', category: 'family', cost: 0.7, desc: 'All of them, all four years, 700k', oneTime: true, effect: 'Morale +10' },
  { id: 'family_office_nhl', name: 'Family Office', emoji: '🏦', category: 'family', cost: 0, yearly: 0.18, desc: 'Professionals so relatives stop asking you directly, 180k a year', oneTime: true, effect: 'Adds 2 percent to your cash every season' },
  { id: 'foundation_nhl', name: 'Start A Foundation', emoji: '🤝', category: 'family', cost: 3.5, yearly: 0.25, desc: 'Your name doing good in your city, 3.5M', oneTime: true, minNetWorth: 7, effect: 'Fanbase +10 a year' },
  { id: 'road_family', name: 'Fly Your Family To Every Road Game', emoji: '🛫', category: 'family', cost: 0, yearly: 0.2, desc: 'Somebody in the stands every night, 200k a year', oneTime: true, effect: 'Morale +6 a year' },
  { id: 'trust_nhl', name: 'Set Up Trusts For Your Kids', emoji: '🧸', category: 'family', cost: 6, desc: 'They will never have to do this, 6M', oneTime: true, minNetWorth: 14 },
  // Shady
  { id: 'hshady_laundromats', name: 'Laundromat Chain', emoji: '🧼', category: 'shady', cost: 1, desc: 'Remarkable revenue for the foot traffic, 1M', oneTime: true, requiresDirty: true, effect: 'Washes 2M of dirty money' },
  { id: 'hshady_barbers', name: 'Barbershop Chain', emoji: '💈', category: 'shady', cost: 0.8, desc: 'Nine chairs, three customers, endless cash, 800k', oneTime: true, requiresDirty: true, effect: 'Washes 1.5M of dirty money' },
  { id: 'hshady_club', name: 'The Nightclub', emoji: '🍾', category: 'shady', cost: 3, yearly: 0.25, desc: 'Bottle service and a flexible ledger, 3M', oneTime: true, requiresDirty: true, effect: 'Washes 4M, heat +3' },
  { id: 'hshady_lawyer', name: 'The Lawyer Who Never Loses', emoji: '⚖️', category: 'shady', cost: 0, yearly: 0.45, desc: 'On retainer, answers at 3am, 450k a year', oneTime: true, effect: 'Heat cools twice as fast' },
  { id: 'hshady_fixer', name: 'A Guy Who Handles Things', emoji: '🤐', category: 'shady', cost: 0, yearly: 0.3, desc: 'You do not ask how, 300k a year', oneTime: true, effect: 'Heat -8 immediately' },
  { id: 'hshady_offshore', name: 'Offshore Account', emoji: '🏝️', category: 'shady', cost: 0.5, desc: 'An island, a bank, a form nobody files, 500k', oneTime: true, requiresDirty: true, effect: 'Heat +6' },
  // Round 59 hockey specific
  { id: 'skate_sharpener', name: 'Your Own Skate Sharpener', emoji: '⛸️', category: 'body', cost: 0, yearly: 0.07, desc: 'Travels with you, one hollow, never wrong, 70k a year', oneTime: true, effect: 'Morale +4 a year' },
  { id: 'shooting_room', name: 'Home Shooting Room', emoji: '🥅', category: 'body', cost: 0.5, desc: 'Synthetic ice, radar, 500 pucks a night, 500k', oneTime: true, effect: 'Rating +1, up to your ceiling' },
  { id: 'billet_house', name: 'Buy Your Billet Family A House', emoji: '🏠', category: 'family', cost: 1.5, desc: 'They fed you for three years at sixteen, 1.5M', oneTime: true, minNetWorth: 2, effect: 'Morale +15' },
  { id: 'junior_stake', name: 'Buy Into Your Junior Club', emoji: '🏒', category: 'invest', cost: 3, desc: 'The barn you came up in, 3M', oneTime: true, minNetWorth: 5, effect: 'Fanbase +8' },
  { id: 'outdoor_rink', name: 'Build An Outdoor Rink In Your Town', emoji: '❄️', category: 'home', cost: 0.8, yearly: 0.05, desc: 'Free, lit, open until 11pm all winter, 800k', oneTime: true, minNetWorth: 1.5, effect: 'Fanbase +10' },
  { id: 'jersey_wall', name: 'The Jersey Wall', emoji: '👕', category: 'flex', cost: 0.4, desc: 'Every sweater you ever swapped, framed, 400k', oneTime: true, minFanbase: 45 },
  { id: 'lake_cabin', name: 'The Cabin', emoji: '🛶', category: 'home', cost: 2.5, yearly: 0.08, desc: 'No cell service, one dock, June through August, 2.5M', oneTime: true, minNetWorth: 3.5, effect: 'Morale +8' },
  { id: 'beer_league', name: 'Sponsor Every Beer League Team In Town', emoji: '🍺', category: 'family', cost: 0, yearly: 0.06, desc: 'Jerseys, ice time, one very good party, 60k a year', oneTime: true, effect: 'Fanbase +5 a year' },
  // Round 59 second wave
  { id: 'barber_chair', name: 'A Barber On Retainer', emoji: '💇', category: 'body', cost: 0, yearly: 0.06, desc: 'Flies to every road city. The line has to be right, 60k a year', oneTime: true, effect: 'Morale +4 a year' },
  { id: 'film_room', name: 'Personal Film Analyst', emoji: '🎞️', category: 'body', cost: 0, yearly: 0.14, desc: 'Cuts your shifts and goalie sequences by 6am, 140k a year', oneTime: true, effect: 'Up to +1 rating during each season' },
  { id: 'sneaker_vault', name: 'The Stick And Skate Vault', emoji: '👟', category: 'flex', cost: 0.9, desc: 'Climate controlled, 300 sticks, 900k', oneTime: true, minFanbase: 50 },
  { id: 'courtside_seats', name: 'Season Seats Behind The Bench For Your Block', emoji: '🎟️', category: 'family', cost: 0, yearly: 0.25, desc: 'Twelve seats behind the bench, every home game, 250k a year', oneTime: true, effect: 'Fanbase +6 a year' },
  { id: 'barbershop_legit', name: 'A Real Barbershop', emoji: '✂️', category: 'invest', cost: 0.4, desc: 'An actual business with actual customers, 400k', oneTime: true },
  { id: 'summer_camp', name: 'Free Youth Hockey Camp', emoji: '⛹️', category: 'family', cost: 1, yearly: 0.15, desc: 'Two weeks, 400 kids, no fee, 1M', oneTime: true, minNetWorth: 2, effect: 'Fanbase +8, morale +6' },
];

export function getNhlSpendItem(id: string): NhlSpendItem | undefined {
  return NHL_SPEND_ITEMS.find(i => i.id === id);
}

/** Buy an item. Returns the new state and a log line, or null when blocked. */
export function buyNhlItem(c: NhlCareerState, itemId: string): { state: NhlCareerState; log: string } | null {
  const item = getNhlSpendItem(itemId);
  if (!item) return null;
  const owned = c.purchased ?? [];
  if (item.oneTime && owned.includes(itemId)) return null;
  const net = c.netWorth ?? Math.round(c.earnings * 0.45 * 10) / 10;
  if (item.minNetWorth && net < item.minNetWorth) return null;
  if (item.minFanbase && c.fanbase < item.minFanbase) return null;
  if (item.requiresDirty && (c.dirtyMoney ?? 0) <= 0) return null;
  if (item.cost > net) return null;

  const s: NhlCareerState = { ...c, purchased: [...owned, itemId] };
  s.netWorth = Math.round((net - item.cost) * 10) / 10;
  if (item.yearly) s.yearlyCosts = Math.round(((s.yearlyCosts ?? 0) + item.yearly) * 100) / 100;

  let log = `Bought ${item.name}.`;
  switch (itemId) {
    case 'hometown_court': s.fanbase = Math.min(100, s.fanbase + 12); log = 'You rebuilt the courts you grew up on. The whole neighborhood came out for the reopening.'; break;
    case 'youth_academy_nhl': s.fanbase = Math.min(100, s.fanbase + 8); log = 'Your academy opened with 120 kids on day one.'; break;
    case 'team_stake': s.fanbase = Math.min(100, s.fanbase + 10); log = 'You own a piece of a franchise now. The other owners are still deciding how they feel about that.'; break;
    case 'sleep_nhl': s.health = Math.min(100, s.health + 8); log = 'Turns out it was mostly sleep the whole time. Health +8.'; break;
    case 'biomech_nhl': s.ovr = raiseWithinPotential(s.ovr, s.pot, 2); log = `They rebuilt how you land and everything got easier. ${ratingRaiseNote(c.ovr, s.ovr, 2)}`; break;
    case 'psych_nhl': s.morale = Math.min(100, s.morale + 8); log = 'Best hire you ever made and the one you almost skipped. Morale +8.'; break;
    case 'mom_house_nhl': s.morale = Math.min(100, s.morale + 15); log = 'You handed your mother the keys and she did not say a word for a full minute. Morale +15.'; break;
    case 'siblings_nhl': s.morale = Math.min(100, s.morale + 10); log = 'Every sibling, all four years, paid in full. Morale +10.'; break;
    case 'album': s.fanbase = Math.min(100, s.fanbase + 10); log = 'The album has four million streams and the locker room has never let it go. Fanbase +10.'; break;
    case 'signature_shoe': s.fanbase = Math.min(100, s.fanbase + 12); log = 'Your silhouette is on a shoe in every mall in the country. Fanbase +12.'; break;
    case 'foundation_nhl': s.fanbase = Math.min(100, s.fanbase + 10); log = 'The foundation launched with a block party and a scholarship fund. Fanbase +10.'; break;
    case 'hshady_laundromats': { const w = Math.min(2, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 2) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; log = 'Two million went in dirty and came out as a very busy laundromat chain.'; break; }
    case 'hshady_barbers': { const w = Math.min(1.5, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 1.5) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; log = 'Nine chairs, three customers, and a ledger that balances beautifully.'; break; }
    case 'hshady_club': { const w = Math.min(4, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 4) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; s.heat = Math.min(100, (s.heat ?? 0) + 3); log = 'The club opened. Four million cleaned and a line around the block.'; break; }
    case 'hshady_fixer': s.heat = Math.max(0, (s.heat ?? 0) - 8); log = 'You have a guy now. Heat -8, and you genuinely do not want to know how.'; break;
    case 'hshady_offshore': s.heat = Math.min(100, (s.heat ?? 0) + 6); log = 'The account is open. An island, a bank, and a form nobody will ever file. Heat +6.'; break;
    case 'shooting_room': s.ovr = raiseWithinPotential(s.ovr, s.pot, 1); log = `Five hundred pucks a night in your own basement. ${ratingRaiseNote(c.ovr, s.ovr, 1)}`; break;
    case 'billet_house': s.morale = Math.min(100, s.morale + 15); log = 'You handed the keys to the family that fed you at sixteen. Nobody in that kitchen said anything for a full minute. Morale +15.'; break;
    case 'junior_stake': s.fanbase = Math.min(100, s.fanbase + 8); log = 'You own a piece of the barn you came up in. Fanbase +8.'; break;
    case 'outdoor_rink': s.fanbase = Math.min(100, s.fanbase + 10); log = 'The outdoor rink opened in November. It has not been empty since. Fanbase +10.'; break;
    case 'lake_cabin': s.morale = Math.min(100, s.morale + 8); log = 'No cell service, one dock, June through August. Morale +8.'; break;
    case 'summer_camp': { const fans = Math.max(0, Math.min(100, s.fanbase + 8) - s.fanbase); const mood = Math.max(0, Math.min(100, s.morale + 6) - s.morale); s.fanbase += fans; s.morale += mood; log = `Two weeks, 400 kids, no fee. Fanbase +${fans}, morale +${mood}.`; break; }
    default: break;
  }
  return { state: s, log };
}

/* Round 1104: the bank repair that ran on load lived here, one copy in each of
   the four engines. It is one function now, repairBankOnLoad in
   src/lib/usCareerBank.ts, bound in this sport's binding. */
