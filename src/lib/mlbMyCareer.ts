import type { CareerDraftEntry, PreDraftState } from './careerPreDraft';
/**
 * MLB My Career engine (2026-08-05). Baseball sibling of nflMyCareer.ts:
 * a fictional prospect living a whole career inside the real 30-team
 * league, hitter or pitcher. Season lines (AVG/HR/RBI or W-L/ERA/K)
 * driven by rating, health and team quality; minor league grind before
 * the call-up; up to three offseason cards (Round 1038); awards, rings, aging,
 * retirement, legacy verdict. The player is fictional; the teams are real.
 */

import { MLB_TEAMS } from '@/data/conquestDataMlb';
import { seasonSwing, swingNote, playoffDepthOf, clutchSwing, clutchNote } from './careerVariance';
import { US_ENGINE_SEASON, seasonLength, toSlate, fullSeasonOf, postseasonRounds, postseasonRung, playoffRunGames } from './usSeasonShape';
import { mlbSeasonScore, wonAward } from './careerAwards';
import { mlbHitterTotals, mlbThousandths } from './mlbHitterTotals';
import { keyedRng } from './keyedRng';
import { settleUsCareerChampion } from './usCareerChampion';
import { draftRival, judgeRivalSeason, rivalSeasonStream, rivalSeasonDraws, rivalKindOf } from './careerRival';
import type { CareerRival, RivalSeasonPlay } from './careerRival';

import type { PlayerAppearance } from './soccerCareerAppearance';
import { getMlbLifeEventsA } from './mlbCareerLifeA';
import { getMlbLifeEventsB } from './mlbCareerLifeB';
import { getMlbLifeEventsC } from './mlbCareerLifeC';
import { getMlbCorruptionEvents } from './mlbCareerCorruption';
// Round 179: the shared free agency engine, one implementation for all four sports.
import { buildFaWindow } from './usCareerFreeAgency';
import type { FaWindow, FaPushArgs } from './usCareerFreeAgency';
import { buildExtension, type ExtensionTalk, type ExtPushArgs } from './usCareerExtension';
// Round 184: the shared press room, same one-engine pattern.
import { buildPressMoment, pressFactsFrom, applyPressChoice } from './usCareerPress';
import { pickDeckCard } from './careerEventDeck';
/* Round 470: the money app, the same engine Soccer Career's bank and market
   run on (careerMoney.ts), bound to baseball in mlbCareerMoney.ts. That file
   imports this one for the MlbCareerState type only, so there is no cycle at
   runtime: the tick is called through the function below, never at module
   scope. */
import type { MoneyState } from './careerMoney';
import { mlbMoneySeasonTick } from './mlbCareerMoney';
/* Round 525: the inbox and the rivalry events, the same lift Round 521 gave
   the NFL career. Both auxiliary files import this one for the
   MlbCareerState type only, so there is no cycle at runtime: both ticks are
   called through the functions below, never at module scope. */
import type { InboxMessage } from './careerInbox';
import { receiveMlbInboxTexts } from './mlbCareerInbox';
import type { RivalryEvent } from './careerRivalryEvents';
import { mlbRivalryTick, mlbRivalryChoiceTick } from './mlbCareerRivalryEvents';
import type { RivalryChoiceCard } from './careerRivalryChoices';
import { countOf, mlbCareerStatBullet, mlbMajorAward, mlbStatLine, mlbLineAsPrinted, type MlbCareerSums } from './usCareerStatLine';
import { raiseWithinPotential, ratingRaiseNote } from './careerHeadroom';
import { applyUsCareerAnnualBenefits } from './usCareerAnnualBenefits';
import { settleUsCareerShop, usCareerSeasonCool } from './usCareerAnnualBenefits';
import { bankUsCareerFee, usCareerSkillSummer } from './usCareerAnnualBenefits';
import { careerRecoveryRisk } from './usCareerRecovery';
import { hallCalibrationOf, legacyRead, type HallCalibration, type LegacyRead, type LegacyWeights } from './careerHallOfFame';
import { moraleForm } from './careerForm';
import { stageUsSeasonRating, type UsSeasonRating } from './usInSeasonRating';
import { MLB_EXTRA_RELIEF_HEALTH, MLB_SPOT_START_INJURY_POINTS, mlbSpotStartsAvailable, type ProgrammePreparation } from './usCareerProgramme';
import { pitchChangeups, type MlbChangeupLine } from './mlbChangeup';
/* Round 422: the share of gross pay that actually reaches the bank, after tax,
   agent and living. It was already the number this file used to turn career
   earnings into net worth; it is named here so the yearly banking and the
   old save rebuild (src/lib/usCareerBank.ts keeps the same 0.45) cannot drift apart from it. */
const TAKE_HOME = 0.45;


// Round 58: a real diamond instead of four sample positions. Relievers,
// catchers and corner bats all live different careers now.
export type MlbCareerPos = 'SP' | 'RP' | 'C' | '1B' | '2B' | '3B' | 'SS' | 'LF' | 'CF' | 'RF' | 'DH';

/** Pitchers get an innings line, everyone else gets a batting line. */
export const MLB_PITCHERS: MlbCareerPos[] = ['SP', 'RP'];

/** Positional power and speed shape, so a catcher and a DH do not hit alike. */
export const MLB_POS_PROFILE: Record<MlbCareerPos, { power: number; contact: number; speed: number; salary: number; cliff: number }> = {
  SP: { power: 0, contact: 0, speed: 0, salary: 1.35, cliff: 34 },
  RP: { power: 0, contact: 0, speed: 0, salary: 0.6, cliff: 35 },
  C:  { power: 0.85, contact: 0.95, speed: 0.3, salary: 0.95, cliff: 32 },
  '1B': { power: 1.25, contact: 1.0, speed: 0.4, salary: 1.0, cliff: 34 },
  '2B': { power: 0.8, contact: 1.08, speed: 1.1, salary: 0.9, cliff: 32 },
  '3B': { power: 1.15, contact: 1.0, speed: 0.6, salary: 1.05, cliff: 34 },
  SS: { power: 0.95, contact: 1.05, speed: 1.15, salary: 1.2, cliff: 33 },
  LF: { power: 1.1, contact: 1.0, speed: 0.9, salary: 0.95, cliff: 34 },
  CF: { power: 0.95, contact: 1.02, speed: 1.3, salary: 1.1, cliff: 33 },
  RF: { power: 1.15, contact: 1.0, speed: 0.85, salary: 1.0, cliff: 34 },
  DH: { power: 1.3, contact: 1.0, speed: 0.25, salary: 0.85, cliff: 37 },
};

export interface MlbArchetype {
  id: string;
  label: string;
  desc: string;
  ovrBoost: number;
  potBoost: number;
  durability: number;
}

export const MLB_ARCHETYPES: Record<MlbCareerPos, MlbArchetype[]> = {
  SP: [
    { id: 'flame', label: 'Flamethrower', desc: 'Triple digits, elbow prays nightly', ovrBoost: 3, potBoost: 4, durability: 0.72 },
    { id: 'crafty', label: 'Crafty Lefty', desc: 'Paints corners, ages forever', ovrBoost: 0, potBoost: 5, durability: 1.0 },
    { id: 'workhorse', label: 'Workhorse', desc: '200 innings, every year', ovrBoost: 2, potBoost: 3, durability: 0.9 },
  ],
  CF: [
    { id: 'fivetool', label: 'Five-Tool Freak', desc: 'Does everything, the face of the game', ovrBoost: 3, potBoost: 5, durability: 0.9 },
    { id: 'burner', label: 'Burner', desc: 'Eighty steals if you let him', ovrBoost: 1, potBoost: 4, durability: 0.9 },
    { id: 'wall', label: 'The Wall Climber', desc: 'Highlight-reel glove, growing bat', ovrBoost: 2, potBoost: 4, durability: 0.95 },
  ],
  SS: [
    { id: 'wizard', label: 'The Wizard', desc: 'Glove first, gold always', ovrBoost: 2, potBoost: 4, durability: 1.0 },
    { id: 'slugging', label: 'Slugging Shortstop', desc: 'The modern monster', ovrBoost: 3, potBoost: 4, durability: 0.9 },
    { id: 'sparkplug', label: 'Sparkplug', desc: 'Leadoff energy, dirt on the jersey', ovrBoost: 1, potBoost: 4, durability: 0.95 },
  ],
  '1B': [
    { id: 'masher', label: 'Masher', desc: '45 homers or bust', ovrBoost: 3, potBoost: 4, durability: 0.9 },
    { id: 'contact', label: 'Contact Machine', desc: 'A .320 season is normal', ovrBoost: 1, potBoost: 5, durability: 1.0 },
    { id: 'clutch', label: 'Captain Clutch', desc: 'October legend in the making', ovrBoost: 2, potBoost: 4, durability: 0.95 },
  ],
  // ── Round 58: seven new position rooms ──
  RP: [
    { id: 'closer', label: 'The Closer', desc: 'Ninth inning, gate opens, crowd stands', ovrBoost: 3, potBoost: 3, durability: 0.85 },
    { id: 'setup', label: 'Fireman', desc: 'Bases loaded in the seventh, every time', ovrBoost: 1, potBoost: 5, durability: 0.8 },
    { id: 'sidearm', label: 'Sidearm Specialist', desc: 'Unhittable to half the lineup, pitches forever', ovrBoost: 0, potBoost: 4, durability: 1.0 },
  ],
  C: [
    { id: 'framer', label: 'The Framer', desc: 'Steals 20 strikes a week nobody notices', ovrBoost: 2, potBoost: 4, durability: 0.85 },
    { id: 'bat_first', label: 'Bat First Catcher', desc: 'Hits like a corner guy, catches like a catcher', ovrBoost: 3, potBoost: 4, durability: 0.75 },
    { id: 'field_general', label: 'Field General', desc: 'Runs the pitching staff, ages into a manager', ovrBoost: 1, potBoost: 5, durability: 0.9 },
  ],
  '2B': [
    { id: 'turner', label: 'The Turner', desc: 'Best double play pivot alive', ovrBoost: 2, potBoost: 4, durability: 0.95 },
    { id: 'gap', label: 'Gap To Gap', desc: 'Forty doubles a year, every year', ovrBoost: 2, potBoost: 4, durability: 0.95 },
    { id: 'scrapper', label: 'Scrapper', desc: 'Fouls off nine pitches then singles', ovrBoost: 1, potBoost: 5, durability: 1.0 },
  ],
  '3B': [
    { id: 'hot_corner', label: 'Hot Corner Vacuum', desc: 'Nothing gets by, ever', ovrBoost: 2, potBoost: 4, durability: 0.9 },
    { id: 'thumper', label: 'Thumper', desc: 'Thirty five homers from the five hole', ovrBoost: 3, potBoost: 4, durability: 0.9 },
    { id: 'onbase', label: 'On Base Machine', desc: 'Walks more than he strikes out', ovrBoost: 1, potBoost: 5, durability: 0.95 },
  ],
  LF: [
    { id: 'slugger_lf', label: 'Left Field Slugger', desc: 'Bat carries the glove, and then some', ovrBoost: 3, potBoost: 4, durability: 0.9 },
    { id: 'leadoff', label: 'Leadoff Spark', desc: 'On base, then gone', ovrBoost: 1, potBoost: 4, durability: 0.95 },
    { id: 'grinder', label: 'Grinder', desc: 'Never has a bad at bat, never misses a game', ovrBoost: 2, potBoost: 4, durability: 1.0 },
  ],
  RF: [
    { id: 'cannon', label: 'The Cannon', desc: 'Nobody goes first to third on you. Ever', ovrBoost: 2, potBoost: 4, durability: 0.95 },
    { id: 'complete', label: 'Complete Hitter', desc: 'Average, power, plate discipline, all of it', ovrBoost: 3, potBoost: 5, durability: 0.9 },
    { id: 'wall_rf', label: 'Wall Banger', desc: 'Plays the corner like he built it', ovrBoost: 1, potBoost: 4, durability: 0.9 },
  ],
  DH: [
    { id: 'pure_masher', label: 'Pure Masher', desc: 'One job. Hits it a very long way', ovrBoost: 4, potBoost: 3, durability: 1.0 },
    { id: 'professional', label: 'Professional Hitter', desc: 'A .300 machine who never ages', ovrBoost: 2, potBoost: 4, durability: 1.0 },
    { id: 'veteran_bat', label: 'Veteran Bat', desc: 'Bad knees, incredible eye, October legend', ovrBoost: 1, potBoost: 4, durability: 1.0 },
  ],
};

export interface MlbSeasonLine {
  seasonRating?: UsSeasonRating;
  year: number;
  team: string;
  age: number;
  ovr: number;
  games: number;
  /** The regular-season injury roll fired before the player's role was applied. */
  injuryReported?: true;
  /** Round 1226: the games his club's season held, saved only when that is not
   *  the engine's own season. Absent on every line saved before the engine
   *  read the season ledger, and such a line was played on the engine's own. */
  slate?: number;
  // hitters
  contactApproach?: true;
  ab?: number;
  hits?: number;
  avg?: number; hr?: number; rbi?: number; sb?: number;
  // pitchers
  wins?: number; lossesP?: number; era?: number; so?: number;
  changeup?: MlbChangeupLine;
  // Round 58: relievers and richer hitting lines
  saves?: number; holds?: number; obp?: number; doubles?: number;
  bullpenRole?: MlbBullpenRole;
  /** Round 103: October, which is the only month anyone remembers. */
  poGames?: number; poLine?: string;
  poAppearances?: number; poStrikeouts?: number; poEra?: number; poExtraRelief?: true;
  awards: string[];
  teamResult: string;
  championTeam?: string;
  salary: number;
}

export type MlbBullpenRole = 'setup' | 'closer';
export type MlbBullpenChoice = 'usual' | MlbBullpenRole;
export const MLB_CLOSER_MIN_OVR = 80;

export interface MlbCareerState {
  name: string;
  pos: MlbCareerPos;
  archetype: MlbArchetype;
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
  seasons: MlbSeasonLine[];
  rings: number;
  mvpCys: number;      // MVPs for hitters, Cy Youngs for pitchers
  allStars: number;
  retired: boolean;
  /** Zero records an undrafted camp signing. */
  draftPick: number;
  prospect?: PreDraftState;
  earnings: number;
  /** Round 58 life layer. All optional so pre-R58 saves keep loading. */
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
  /** Round 183: the lineup card. Absent (pre-183 saves, harness careers)
      means everyday, byte for byte unchanged. Relievers are always
      'starter' here; their actual role is decided in the bullpen. */
  role?: 'starter' | 'backup';
  bullpenAssignment?: { year: number; team: string; role: MlbBullpenRole };
  contactPlan?: { year: number; team: string };
  /** Round 470: the savings account, the market and the statement, on the
      same engine as Soccer Career's. Absent on a pre-470 save and repaired
      lazily by ensureMlbMoney, so an old save opens on every screen with its
      market at par. */
  money?: MoneyState;
  /** Round 470: the last dozen headlines the season wrote, kept on the save
      so the News screen does not forget the career on reload. Absent on a
      pre-470 save. */
  headlines?: string[];
  /** Round 525: the inbox, on the same engine the flagship's phone and the
      NFL career run (careerInbox.ts), bound to baseball in
      mlbCareerInbox.ts. Absent on a pre-525 save and repaired lazily the
      way the money app's fields already are: an empty inbox and a karma of
      50 read the same as a save that has never opened the app. */
  phoneInbox?: InboxMessage[];
  phoneUsedIds?: string[];
  karma?: number;
  /** Round 525: the rivalry events, on the same engine the flagship's
      eighteen beats and the NFL's seventeen run (careerRivalryEvents.ts),
      bound in mlbCareerRivalryEvents.ts. The SAME rival draftRival already
      drafts; no second rival concept. rivalryIntensity is flavor only, read
      by nothing outside the event table itself. */
  pendingRivalryEvent?: RivalryEvent | null;
  lastRivalryEventId?: number | null;
  rivalryIntensity?: number;
  /** Round 796: a rival choice waiting on an answer (careerRivalryChoices.ts,
      bound in mlbCareerRivalryEvents.ts), and every one this career has
      seen. Absent on a pre-796 save, which reads as nothing pending and
      nothing seen. */
  pendingRivalryChoice?: RivalryChoiceCard | null;
  rivalryChoicesSeen?: string[];
}

export interface MlbCareerEvent {
  id: string;
  title: string;
  body: string;
  options: { label: string; effect: string; apply: (c: MlbCareerState, rng: () => number) => string }[];
  /** Round 919: the deck section a card sits under, the seasons it rests
      after it fires (99 means once a career), and a key shared by cards that
      tell one story. All optional. Since Round 1038 the summer's cooldown ledger
      reads them (usCareerSummer.ts); the one card draw never does. */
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
 * The 2004 league: 30 teams, verified against the 2004 season pages on
 * Wikipedia and Baseball Reference. The Expos' final summer in Montreal,
 * the Anaheim Angels (renamed Los Angeles the next January), the Florida
 * Marlins, the Tampa Bay Devil Rays, the Oakland Athletics, and no
 * Washington, Miami or Sacramento baseball at all. Cleveland carries its
 * 2004 name here because that is the name the record books, the almanacs
 * and mainstream historical coverage still print for those seasons; it is
 * a retired name, not the different and harder case the NFL's Washington
 * franchise presents, which this site writes around entirely. Era-only ids
 * (MON, ANA, FLA, TBD, OAK, CLV) are unique against the modern list on
 * purpose.
 */
export const MLB_TEAMS_2004: { id: string; city: string; name: string }[] = [
  { id: 'NYY', city: 'New York', name: 'Yankees' }, { id: 'BOS', city: 'Boston', name: 'Red Sox' },
  { id: 'BAL', city: 'Baltimore', name: 'Orioles' }, { id: 'TBD', city: 'Tampa Bay', name: 'Devil Rays' },
  { id: 'TOR', city: 'Toronto', name: 'Blue Jays' }, { id: 'MIN', city: 'Minnesota', name: 'Twins' },
  { id: 'CHW', city: 'Chicago', name: 'White Sox' }, { id: 'CLV', city: 'Cleveland', name: 'Indians' },
  { id: 'DET', city: 'Detroit', name: 'Tigers' }, { id: 'KCR', city: 'Kansas City', name: 'Royals' },
  { id: 'ANA', city: 'Anaheim', name: 'Angels' }, { id: 'OAK', city: 'Oakland', name: 'Athletics' },
  { id: 'TEX', city: 'Texas', name: 'Rangers' }, { id: 'SEA', city: 'Seattle', name: 'Mariners' },
  { id: 'ATL', city: 'Atlanta', name: 'Braves' }, { id: 'PHI', city: 'Philadelphia', name: 'Phillies' },
  { id: 'FLA', city: 'Florida', name: 'Marlins' }, { id: 'NYM', city: 'New York', name: 'Mets' },
  { id: 'MON', city: 'Montreal', name: 'Expos' }, { id: 'STL', city: 'St. Louis', name: 'Cardinals' },
  { id: 'HOU', city: 'Houston', name: 'Astros' }, { id: 'CHC', city: 'Chicago', name: 'Cubs' },
  { id: 'CIN', city: 'Cincinnati', name: 'Reds' }, { id: 'PIT', city: 'Pittsburgh', name: 'Pirates' },
  { id: 'MIL', city: 'Milwaukee', name: 'Brewers' }, { id: 'LAD', city: 'Los Angeles', name: 'Dodgers' },
  { id: 'SFG', city: 'San Francisco', name: 'Giants' }, { id: 'SDP', city: 'San Diego', name: 'Padres' },
  { id: 'COL', city: 'Colorado', name: 'Rockies' }, { id: 'ARI', city: 'Arizona', name: 'Diamondbacks' },
];

export interface MlbEraDef {
  id: 'now' | 'y2004';
  label: string;
  startYear: number;
  blurb: string;
  /** Contract money scale against the modern game. Baseball has no salary
   *  cap, so the scale comes from average player salary: about 2.31 million
   *  in 2004 by the players association's own table, against the AP study's
   *  record 5.34 million for 2026, which is about 0.43. Neither figure
   *  appears on screen. */
  moneyScale: number;
  teams: { id: string; city: string; name: string }[];
}

export const MLB_ERAS: MlbEraDef[] = [
  {
    id: 'now', label: '2026', startYear: 2026, moneyScale: 1,
    teams: [],
    blurb: 'The league as it is today. Full money, all 30 franchises.',
  },
  {
    id: 'y2004', label: '2004 throwback', startYear: 2004, moneyScale: 0.43, teams: MLB_TEAMS_2004,
    blurb: 'The 2004 league: the Expos in their last Montreal summer, the Devil Rays, the Florida Marlins, the Anaheim Angels. Contracts pay 2004 money.',
  },
];

export function mlbEraById(id?: string): MlbEraDef {
  return MLB_ERAS.find(e => e.id === id) ?? MLB_ERAS[0];
}

/** The team pool for an era. The modern era reads the live MLB_TEAMS list
 *  lazily (never at module scope, per the import-order lesson). */
export function mlbEraTeamIds(eraId?: string): string[] {
  const era = mlbEraById(eraId);
  if (era.id === 'now') return MLB_TEAMS.map(x => x.id);
  return era.teams.map(x => x.id);
}

export function mlbTeamLabelOf(id: string, eraId?: string): string {
  /* Round 173: era names first when asked, then the modern league, then the
     2004 list, so era-only ids always print a real name even from code
     that never learned about eras. */
  const era = mlbEraById(eraId);
  const inEra = era.teams.find(x => x.id === id);
  if (inEra) return `${inEra.city} ${inEra.name}`;
  const t = MLB_TEAMS.find(x => x.id === id);
  if (t) return `${t.city} ${t.name}`;
  const old = MLB_TEAMS_2004.find(x => x.id === id);
  return old ? `${old.city} ${old.name}` : id;
}

export function startMlbCareer(
  name: string, pos: MlbCareerPos, archetype: MlbArchetype, rng: () => number = Math.random,
  appearance?: PlayerAppearance | null, eraId?: string, entry?: CareerDraftEntry,
): MlbCareerState {
  /* Round 173: the era decides the year, the league you are drafted into
     and the money. Leaving it off is today's league, byte for byte. */
  const era = mlbEraById(eraId);
  const pool = mlbEraTeamIds(eraId);
  const base = entry?.ratingAfter ?? (64 + Math.floor(rng() * 8) + archetype.ovrBoost);
  const pot = entry?.pot ?? Math.min(99, base + 12 + Math.floor(rng() * 14) + archetype.potBoost);
  const stock = entry ? entry.pick ?? 0 : Math.max(1, Math.round(45 - (base - 62) * 4 + rng() * 25));
  const team = entry?.team ?? pool[Math.floor(rng() * pool.length)];
  const c: MlbCareerState = {
    name, pos, archetype, team,
    year: entry ? entry.draftYear + entry.devSeasons.length : era.startYear, age: entry?.ageAfter ?? (21),
    ovr: base, pot,
    morale: 70, fanbase: stock > 0 && stock <= 10 ? 50 : 30, health: entry?.health ?? 100,
    salary: Math.max(0.3, Math.round(0.8 * era.moneyScale * 10) / 10),
    contractYears: 6, // team control years, baseball-style
    seasons: [],
    rings: 0, mvpCys: 0, allStars: 0,
    retired: false,
    draftPick: stock,
    earnings: 0,
    // Round 58 life layer
    netWorth: 0.4,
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

export function mlbRollTeamQuality(prev: number | null, rng: () => number): number {
  if (prev == null) return 70 + Math.floor(rng() * 20);
  return Math.max(64, Math.min(95, Math.round(prev + (rng() * 12 - 6))));
}

/* ─── Round 183: the lineup card ───
   The depth chart the other careers got, in baseball's shape: position
   players are everyday men or bench bats, starting pitchers are in the
   rotation or stretched out for spot starts. RELIEVERS ARE EXEMPT on
   purpose: the bullpen uses its own closer and setup roles. An absent
   lineup role (pre-183 saves, harness careers) means everyday. */

function mlbIncumbentOvr(teamQuality: number, rng: () => number): number {
  return Math.round(teamQuality - 7 + rng() * 8);
}

/** Draft-day lineup card. Mutates c.role, returns the feed line. */
export function mlbAssignRole(c: MlbCareerState, teamQuality: number, rng: () => number = Math.random): string {
  if (c.pos === 'RP') { c.role = 'starter'; return '📋 The bullpen has its own ladder. Your arm decides the inning you get.'; }
  const incumbent = mlbIncumbentOvr(teamQuality, rng);
  if (c.draftPick > 0 && c.draftPick <= 10) {
    c.role = 'starter';
    return c.pos === 'SP'
      ? '📋 Top ten picks jump the queue. You break camp in the rotation.'
      : '📋 Top ten picks play. Your name is on the lineup card every day.';
  }
  if (c.ovr >= incumbent + 2) {
    c.role = 'starter';
    return '📋 You outhit the veteran all spring. The job is yours from Opening Day.';
  }
  c.role = 'backup';
  return c.pos === 'SP'
    ? '📋 You open stretched out in long relief: spot starts until the rotation opens up.'
    : '📋 You open on the bench: pinch hits and spot starts until you force the issue.';
}

/** The spring training fight. Mutates c.role, returns a line or null. */
export function mlbCampBattle(c: MlbCareerState, teamQuality: number, rng: () => number = Math.random): string | null {
  if (c.pos === 'RP') { c.role = 'starter'; return null; }
  if (!c.role) c.role = 'starter'; /* pre-183 save repair */
  const incumbent = mlbIncumbentOvr(teamQuality, rng);
  if (c.role === 'starter') {
    if (c.ovr < incumbent - 5) {
      c.role = 'backup';
      c.morale = Math.max(20, c.morale - 10);
      return '🪑 The new man took your spot in spring. Bench role until you win it back.';
    }
    return null;
  }
  const p = Math.max(0.05, Math.min(0.9, 0.1 + (c.ovr - incumbent) * 0.07));
  if (c.ovr >= incumbent - 1 || rng() < p) {
    c.role = 'starter';
    c.morale = Math.min(100, c.morale + 10);
    return c.pos === 'SP'
      ? '🚀 You pitched your way into the rotation. Every fifth day is yours.'
      : '🚀 You hit your way onto the lineup card. Everyday job, yours.';
  }
  return '🪑 Another spring on the bench. The gap is closing.';
}

export function mlbBullpenChoices(c: MlbCareerState): readonly MlbBullpenChoice[] {
  if (c.pos !== 'RP' || c.retired || (c.suspendedSeasons ?? 0) > 0 || c.contractYears <= 0
    || !c.seasons.some(season => season.games > 0)) return [];
  if (c.archetype.id === 'closer') return ['usual', 'setup'];
  return c.ovr >= MLB_CLOSER_MIN_OVR ? ['usual', 'closer'] : [];
}

export function mlbBullpenAssignment(c: MlbCareerState): MlbBullpenRole | null {
  const plan = c.bullpenAssignment;
  return plan?.year === c.year && plan.team === c.team && (plan.role === 'closer' || plan.role === 'setup')
    && mlbBullpenChoices(c).includes(plan.role) ? plan.role : null;
}

export function setMlbBullpenAssignment(c: MlbCareerState, role: MlbBullpenChoice): MlbCareerState {
  if (!mlbBullpenChoices(c).includes(role)) return c;
  if (role === 'usual') {
    if (!c.bullpenAssignment) return c;
    const next = { ...c };
    delete next.bullpenAssignment;
    return next;
  }
  if (mlbBullpenAssignment(c) === role) return c;
  return { ...c, bullpenAssignment: { year: c.year, team: c.team, role } };
}

export function mlbContactAvailable(c: MlbCareerState): boolean {
  return !MLB_PITCHERS.includes(c.pos) && c.role !== 'backup' && !c.retired && (c.suspendedSeasons ?? 0) <= 0
    && c.contractYears > 0 && c.seasons.some(season => season.games > 0);
}

export function mlbContactActive(c: MlbCareerState): boolean {
  return mlbContactAvailable(c) && c.contactPlan?.year === c.year && c.contactPlan.team === c.team;
}

export function setMlbContactPlan(c: MlbCareerState, enabled: boolean): MlbCareerState {
  if (!mlbContactAvailable(c) || enabled === mlbContactActive(c)) return c;
  if (enabled) return { ...c, contactPlan: { year: c.year, team: c.team } };
  const next = { ...c };
  delete next.contactPlan;
  return next;
}

function shortenMlbSwing(line: MlbSeasonLine, full: MlbSeasonLine, work: number): void {
  const avg = line.avg ?? 0;
  if (avg <= 0 || line.obp === undefined || line.hr === undefined || full.hr === undefined) return;
  const baseline = mlbHitterTotals(line.games, avg, line.hr + (line.doubles ?? 0), Math.round(line.games * 3.75));
  if (!baseline) return;
  const { ab, h } = baseline;
  const homeRuns = Math.min(line.hr, Math.round(5 * line.games / US_ENGINE_SEASON.mlb));
  const extra = Math.max(0, Math.min(homeRuns * 2, Math.floor(ab * 0.365) - h));
  const contactAverage = mlbThousandths((h + extra) / ab) / 1000;
  if (extra === 0 || contactAverage <= avg) return;
  const fewerHomeRuns = Math.min(homeRuns, Math.ceil(extra / 2));
  const fullFewer = Math.min(full.hr, Math.round(fewerHomeRuns * US_ENGINE_SEASON.mlb / work));
  Object.assign(line, {
    contactApproach: true,
    ab,
    hits: h + extra,
    hr: line.hr - fewerHomeRuns,
    avg: contactAverage,
    obp: mlbThousandths(line.obp + contactAverage - avg) / 1000,
  });
  line.rbi = Math.max(line.hr ?? 0, (line.rbi ?? 0) - fewerHomeRuns);
  if (line !== full) {
    Object.assign(full, { hr: full.hr - fullFewer, avg: line.avg, obp: line.obp });
    full.rbi = Math.max(full.hr ?? 0, (full.rbi ?? 0) - fullFewer);
  }
}

export function mlbMarketSalary(c: MlbCareerState): number {
  // Round 58: position matters. Aces and shortstops get paid, relievers and
  // designated hitters do not, which is exactly how the market works.
  // Round 173: era careers earn era money at the documented scale.
  const mult = (MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).salary;
  const scale = mlbEraById(c.eraId).moneyScale;
  return Math.max(scale < 1 ? 0.5 : 1, Math.round(((c.ovr - 64) * 1.5 - 6) * mult * scale * 10) / 10);
}

/** Round 1226: the season a hitter or a pitcher works through, out of a club
 *  season of `slate` games. A hitter plays the schedule, so his games follow
 *  it at any length. A pitcher's starts and appearances are the job's, so
 *  they only give way when the season is too short to hold them (2020). */
export function mlbWorkSlate(pos: string, slate: number): number {
  return pos === 'SP' || pos === 'RP' ? Math.min(slate, US_ENGINE_SEASON.mlb) : slate;
}

/** Round 1226: the fields of a season line that count things done, so they
 *  follow the season's length. Everything else on the line is a rate. */
const MLB_LINE_COUNTS = ['games', 'wins', 'lossesP', 'so', 'saves', 'holds', 'hr', 'rbi', 'sb', 'doubles'] as const;

/* The season's workload on the engine's OWN season: 32 starts, 62 to 71
   appearances, or all but zero to seven of the games. simMlbSeason carries
   it, and every count drawn from it, to the season the ledger says his club
   played that year. */
function gamesFor(c: MlbCareerState, rng: () => number, spotStarts: boolean): { games: number; note: string | null; preFatigueGames?: number; injuryReported?: true } {
  const isSp = c.pos === 'SP';
  // Round 58: relievers are their own thing. A closer appears in about 65
  // games, not 155. Getting this wrong once had a reliever striking out 490
  // batters in a season, which is roughly four times the real record.
  const isRp = c.pos === 'RP';
  const full = mlbFullWorkload(c.pos, rng);
  const floorGames = isSp ? 8 : isRp ? 20 : 45;
  const risk = careerRecoveryRisk('mlb', c.purchased, (1 - c.archetype.durability) * 0.55 + (100 - c.health) / 250);
  const injuryDraw = rng();
  if (injuryDraw < risk) {
    const frac = 0.35 + rng() * 0.4;
    return {
      games: Math.max(floorGames, Math.round(full * frac)),
      note: (isSp || isRp) && rng() < 0.4 ? 'The elbow. Season shortened, surgery whispers.' : 'Injured list stints ate the season.',
      injuryReported: true,
    };
  }
  if (spotStarts) {
    const extraRisk = careerRecoveryRisk('mlb', c.purchased, MLB_SPOT_START_INJURY_POINTS / 100);
    if (injuryDraw < risk + extraRisk) {
      // Use the added band of the same draw for severity. Ordinary injuries keep their existing draws.
      const fraction = 0.35 + (injuryDraw - risk) / extraRisk * 0.25;
      return { games: Math.max(floorGames, Math.round(full * fraction)), note: 'Arm fatigue cut the spot-start plan short.', preFatigueGames: full };
    }
  }
  return { games: full, note: null };
}

/** Round 1212: the engine's own words for a season's end, exported so the
 *  Season Center reads them by exact equality and never out of a sentence
 *  (the Round 103 rule). No draw moved: simMlbSeason reads these where it
 *  typed them before. */
export const MLB_MISSED_PLAYOFFS = 'Missed October';
/** The five results on today's ladder, a first exit to the title. */
export const MLB_PLAYOFF_LADDER = ['Lost the Wild Card series', 'Lost the Division Series', 'Lost the Championship Series', 'Lost the World Series', 'WON THE WORLD SERIES'] as const;
/** The first exit of a year whose wild card round was one game. */
export const MLB_WILD_CARD_GAME_EXIT = 'Lost the Wild Card Game';
/** The results a season of that year can end on, first exit to title: what
 *  October was that year comes from the sourced ledger through
 *  postseasonRounds (no wild card round from 2004 to 2011, so a first exit
 *  there is the Division Series; one game from 2012 to 2019 and in 2021). */
export function mlbPlayoffResults(year: number): string[] {
  const ladder: string[] = [...MLB_PLAYOFF_LADDER];
  const rounds = postseasonRounds('mlb', year);
  const stages = ladder.slice(ladder.length - 1 - rounds.length);
  if (stages.length === ladder.length && rounds[0].series?.[1] === 1) stages[0] = MLB_WILD_CARD_GAME_EXIT;
  return stages;
}

export function simMlbSeason(
  c: MlbCareerState, teamQuality: number, rng: () => number, inSeasonRating = false, programme?: ProgrammePreparation | null,
): { line: MlbSeasonLine; notes: string[] } {
  const notes: string[] = [];
  const contact = mlbContactActive(c);
  if (!contact && c.contactPlan?.year === c.year && c.contactPlan.team === c.team && c.role === 'backup') {
    notes.push('Camp put you on the bench, so the shorter-swing plan did not apply.');
  }
  if (c.contactPlan) delete c.contactPlan;
  /* Round 1226: how many games his club's season holds comes from the sourced
     ledger (src/data/usSeasonLedgerMlb.ts) by year and club, never from a
     number typed here: 60 in 2020, and 161, 163 or 58 for the clubs that did
     not play their schedule's length.

     THE SEASON IS DRAWN ON THE ENGINE'S OWN LENGTH, exactly as it always was
     (`fullGames`, `full`), and that draw is what the awards are judged on, so
     a short season hands out what the same season played in full would have.
     `cut` then carries each count to the season his club really played, and
     that is the line that is saved and shown. In a season of the engine's own
     length `cut` changes nothing and the two are one. Since Round 1313 the
     head to head is NOT read off the draw: it reads the two saved lines, his
     and the rival's, both on this season's length (the rival's All-Star pass
     still reads his line on the engine's own length, as the awards do). */
  const slate = seasonLength('mlb', c.year, c.team);
  const work = mlbWorkSlate(c.pos, slate);
  const cut = (n: number) => toSlate('mlb', n, work);
  const spotStartPlan = programme?.plan.tactics === 'spot-starts' ? programme : null;
  const useSpotStarts = spotStartPlan !== null && mlbSpotStartsAvailable(c);
  const { games, note, preFatigueGames, injuryReported } = gamesFor(c, rng, useSpotStarts);
  let fullGames = games;
  if (note) {
    notes.push(`🚑 ${note}`);
    // Restore removes the training adjustment after this season.
    c.health = Math.max(programme?.healthDelta ?? 0, c.health - 8);
  }
  if (spotStartPlan && c.role === 'starter') notes.push('Spot-start plan unused. You earned a regular rotation spot in camp.');
  /* Round 183: the lineup card decides the workload. A bench bat gets
     half the games, a long-relief arm gets spot starts, relievers are
     exempt (their hierarchy is the archetype). Absent role = everyday,
     byte for byte. */
  if (c.role === 'backup' && c.pos !== 'RP') {
    if (c.pos === 'SP') {
      const usualStarts = Math.max(6, Math.round((preFatigueGames ?? games) * 0.4));
      fullGames = usualStarts;
      if (spotStartPlan && useSpotStarts) {
        const plannedStarts = Math.max(6, Math.round(games * 0.56));
        const actual = cut(plannedStarts);
        const usual = cut(usualStarts);
        if (actual !== usual || preFatigueGames !== undefined) {
          fullGames = plannedStarts;
          spotStartPlan.mlbSpotStartOutcome = actual > usual ? 'completed' : 'missed';
          notes.push(`The spot-start plan ended with ${actual} starts. Usual spot duty would have given you ${usual}.`);
        } else {
          notes.push(`Spot-start plan unused. Either approach would have given you ${usual} starts.`);
        }
      } else {
        notes.push(`🪑 Long relief and spot duty: ${cut(fullGames)} starts when the phone rang.`);
      }
    } else {
      fullGames = Math.max(40, Math.round(fullGames * (0.45 + rng() * 0.1)));
      notes.push(`🪑 A bench season: ${cut(fullGames)} games of pinch hits and spot starts.`);
    }
  }
  const swing = seasonSwing(rng, c.age);
  const seasonRating = inSeasonRating ? stageUsSeasonRating('mlb', c, slate, nextMlbRating) : undefined;
  const seasonOverall = seasonRating?.average ?? c.ovr;
  const form = seasonOverall + moraleForm('mlb', c.morale) + (teamQuality - 78) / 10
    // Round 98: the season itself gets a say, so career years and lost
    // years both exist. Averages out to zero across a career.
    + swing;
  /* `full` is the season on the engine's own length. Its `slate` is set here
     so the saved line keeps its keys in the order it always had. */
  const full: MlbSeasonLine = {
    year: c.year, team: c.team, age: c.age, ovr: c.ovr, games: fullGames,
    awards: [], teamResult: '', salary: c.salary,
  };
  if (slate !== US_ENGINE_SEASON.mlb) full.slate = slate;
  const prof = MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF;
  const bullpenRole = mlbBullpenAssignment(c);
  if (c.bullpenAssignment) delete c.bullpenAssignment;
  const stats = drawMlbStatLine({ form, pos: c.pos, kind: bullpenRole ?? c.archetype.id, games: fullGames }, rng);
  const drawnSaves = stats.saves ?? 0;
  fitMlbPitchingDecisions(stats, fullGames);
  Object.assign(full, stats);
  if (bullpenRole) {
    full.bullpenRole = bullpenRole;
    notes.push(bullpenRole === 'closer' ? 'Bullpen role: closer, pitching for saves.' : 'Bullpen role: setup, pitching for holds.');
  }
  const line = mlbLineOnSlate(full, work);
  if (injuryReported) line.injuryReported = true;
  if (programme?.plan.tactics === 'two-strike-changeup' && programme.plan.sport === 'mlb'
    && programme.plan.year === c.year && programme.plan.team === c.team && c.contractYears > 0 && !c.retired && !(c.suspendedSeasons ?? 0)
    && MLB_PITCHERS.includes(c.pos) && line.games > 0 && line.so !== undefined) {
    const pitch = pitchChangeups(c, line.games, form);
    line.changeup = pitch;
    line.so += pitch.strikeouts;
    if (line !== full && full.so !== undefined) full.so += Math.round(pitch.strikeouts * US_ENGINE_SEASON.mlb / work);
    notes.push(`You called the two-strike changeup against ${pitch.faced} hitters, adding ${pitch.strikeouts} strikeouts and allowing ${pitch.walks} walks.`);
  }
  const usualBatting = contact ? { avg: full.avg, hr: full.hr } : null;
  if (contact) {
    shortenMlbSwing(line, full, work);
    notes.push(line.contactApproach ? 'Shorter swing: more hits and fewer home runs in the regular season.'
      : 'Shorter swing: your season line left no room for a power trade-off.');
  }
  if (seasonRating) line.seasonRating = seasonRating;

  const strength = teamQuality + (seasonOverall - 76) * 0.35;
  const playoffOdds = Math.max(0.05, Math.min(0.85, (strength - 68) / 30));
  let result: string = MLB_MISSED_PLAYOFFS;
  let poStage = -1;
  if (rng() < playoffOdds) {
    /* Round 1226: what October was that year comes from the sourced ledger
       (src/data/usSeasonLedgerMlb.ts), never from one ladder typed for every
       year. No wild card round from 2004 to 2011, so a first exit there is
       the Division Series; one game from 2012 to 2019 and in 2021; a series
       in 2020 and from 2022. The draw below is the one this engine always
       made, so the odds of a ring did not move: `stage` still counts 0 for a
       first exit and 4 for the title, and postseasonRung reads it on that
       year's ladder. */
    const stages = mlbPlayoffResults(c.year);
    let stage = 0;
    while (stage < 4 && rng() < 0.42 + (strength - 78) / 85) stage++;
    poStage = stage;
    result = stages[postseasonRung('mlb', c.year, stage)];
    if (result === 'WON THE WORLD SERIES') { c.rings += 1; c.fanbase = Math.min(100, c.fanbase + 14); notes.push('💍 A RING. The parade is downtown.'); }
  }
  line.teamResult = result;
  line.championTeam = settleUsCareerChampion('mlb', line, c, mlbEraTeamIds(c.eraId));

  // Round 103: October is a handful of games against the best pitching a
  // hitter sees all year, so this is a total for the run, not an average.
  const depth = playoffDepthOf(poStage >= 0, poStage);
  if (depth >= 0) {
    /* Round 1226: the games of the run are held to the rounds the ledger
       gives that year (a best of three, five, seven and seven from 2022, one
       game for the wild card of 2012 to 2019 and 2021). A count those rounds
       can hold is this engine's own, as it always was. */
    const poG = playoffRunGames('mlb', c.year, depth, rng);
    const clutch = clutchSwing(rng);
    const pf = form + clutch - 2;     // you face nothing but their best arms
    line.poGames = poG;
    if (c.pos === 'SP' || c.pos === 'RP') {
      let appearances = Math.max(1, Math.round(poG / 4));
      if (c.pos === 'RP') {
        const workload = Math.min(1, line.games / slate);
        const rounding = keyedRng(JSON.stringify(['mlb-playoff-relief', c.name, c.team, c.year]))();
        appearances = Math.floor(poG * workload + rounding);
        if (programme?.plan.tactics === 'extra-relief' && c.contractYears > 0 && appearances < poG
          && c.health - programme.healthDelta >= MLB_EXTRA_RELIEF_HEALTH) {
          appearances += 1;
          line.poExtraRelief = true;
          notes.push(`One extra playoff outing cost ${MLB_EXTRA_RELIEF_HEALTH} health.`);
        }
        line.poAppearances = appearances;
      }
      const era = Math.max(0.0, Math.round((5.2 - (pf - 62) * 0.08 + rng() * 0.9) * 100) / 100);
      const k = Math.max(0, Math.round(appearances * (c.pos === 'SP' ? 5.4 : 1.1) * (1 + (pf - 62) * 0.012)));
      if (c.pos === 'RP' && appearances > 0) {
        line.poStrikeouts = k;
        line.poEra = era;
      }
      line.poLine = appearances === 0 ? 'No pitching appearances'
        : `${appearances} appearance${appearances === 1 ? '' : 's'}, ${era.toFixed(2)} ERA, ${k} K`;
    } else {
      const ab = Math.max(1, poG * 4);
      const drawn = Math.min(0.5, Math.max(0.0, Math.round((0.216 + (pf - 62) * 0.0028 * prof.contact + rng() * 0.03) * 1000) / 1000));
      const hr = Math.max(0, Math.round((4 + (pf - 62) * 0.85) * prof.power * (poG / 160) + (rng() < 0.35 ? 1 : 0)));
      /* Round 1226: the average printed is his own hits over his own at bats,
         in the shape the season line prints one (.250, no leading zero). It
         used to be the number the hits were rounded from, so "4 for 16" could
         read .225. A home run is a hit, so he has at least as many hits. */
      const hits = Math.max(hr, Math.round(ab * drawn));
      const shown = hits / ab;
      line.poLine = `${hits} for ${ab} (.${String(Math.round(shown * 1000)).padStart(3, '0')}), ${hr} HR`;
    }
    notes.push(`📊 Postseason: ${poG} game${poG === 1 ? '' : 's'}, ${line.poLine}.`);
    const cn = line.poAppearances === 0 ? null : clutchNote(clutch, depth, 'mlb', pf);
    if (cn) notes.push(cn);
  }

  // Round 1226: the awards read the season on the engine's own length (`full`).
  const statScore = mlbSeasonScore(c.pos, full);
  /* Round 123: MVP and Cy Young were gated on an overall of 90 and fired zero
     times across 300 full careers, while All-Star was a naked threshold that
     a good hitter cleared every year of his life. Both are now a draw against
     the league. Sixty four players are All-Stars, thirty two per roster, per
     MLB.com's own roster rules. MVP and Cy Young are two a year, one per
     league. Barry Bonds holds the MVP record with seven and Roger Clemens the
     Cy Young record with seven. See careerAwards.ts. */
  if (c.seasons.length === 0 && wonAward(rng, 'mlb', 'mlbRoy', c.pos, statScore)) {
    line.awards.push('Rookie of the Year'); notes.push('🏆 Rookie of the Year.');
  }
  if (wonAward(rng, 'mlb', 'mlbAllStar', c.pos, statScore)) {
    line.awards.push('All-Star'); c.allStars += 1; notes.push('⭐ All-Star.');
  }
  const isPitcher = MLB_PITCHERS.includes(c.pos);
  if (wonAward(rng, 'mlb', isPitcher ? 'mlbCy' : 'mlbMvp', c.pos, statScore)) {
    const award = isPitcher ? 'Cy Young' : 'MVP';
    line.awards.push(award); c.mvpCys += 1; notes.push(`👑 ${award.toUpperCase()}.`);
  }

  // ── Round 58: the rest of the trophy case ──
  // The old code had Rookie of the Year, All-Star, MVP and Cy Young only, so a
  // glove first shortstop or a lights out closer could play fifteen years and
  // win nothing. Every position now has hardware to chase.
  //
  // Round 123: the stat gates stay, because they are about who is even in the
  // conversation. The coin flip after each one is what got replaced, and it
  // mattered most here: a batting title and a home run crown have exactly two
  // winners a season between thirty teams, and the old code handed them out on
  // a 60 percent roll to anybody who cleared a fixed line.
  if (!isPitcher && c.pos !== 'DH' && fullGames >= 130 && wonAward(rng, 'mlb', 'goldGlove', c.pos, statScore)) {
    line.awards.push('Gold Glove'); notes.push('🧤 Gold Glove.');
  }
  const usualHr = usualBatting?.hr ?? full.hr ?? 0;
  const usualAvg = usualBatting?.avg ?? full.avg ?? 0;
  /** Keep the original award draw in the season stream even if the new line
   *  loses its eligibility. A newly reached threshold gets its own ballot. */
  const contactAward = (eligible: boolean, usual: boolean, award: 'silverSlugger' | 'battingTitle' | 'hrCrown') => {
    if (!eligible && !usual) return false;
    const awardRng = usual ? rng : keyedRng(`mlb-contact:${c.name}:${c.team}:${c.year}:${award}`);
    return wonAward(awardRng, 'mlb', award, c.pos, statScore) && eligible;
  };
  if (!isPitcher && fullGames >= 130 && contactAward((full.hr ?? 0) >= 28, usualHr >= 28, 'silverSlugger')) {
    line.awards.push('Silver Slugger'); notes.push('🥈 Silver Slugger.');
  }
  if (!isPitcher && fullGames >= 130 && contactAward((full.avg ?? 0) >= 0.335, usualAvg >= 0.335, 'battingTitle')) {
    line.awards.push('Batting Title'); notes.push('🏅 Batting title.');
  }
  if (!isPitcher && fullGames >= 130 && contactAward((full.hr ?? 0) >= 45, usualHr >= 45, 'hrCrown')) {
    line.awards.push('Home Run Champion'); notes.push('💣 Led the league in home runs.');
  }
  if (c.pos === 'SP' && (full.era ?? 9) <= 2.6 && fullGames >= 28 && wonAward(rng, 'mlb', 'eraTitle', c.pos, statScore)) {
    line.awards.push('ERA Title'); notes.push('🎯 Led the league in ERA.');
  }
  // Short workloads can put the corrected total below the original ballot gate.
  if (c.pos === 'RP' && drawnSaves >= 38 && wonAward(rng, 'mlb', 'savesLeader', c.pos, statScore) && (full.saves ?? 0) >= 38) {
    line.awards.push('Saves Leader'); notes.push('🚪 Led the league in saves.');
  }
  // Comeback needs a real bounce off a lost season, not just a good year. The
  // season before is a saved line, so its games are read as the full season
  // they stand for (all 60 games of 2020 was no lost year).
  const prevSeason = c.seasons[c.seasons.length - 1];
  const prevEq = prevSeason ? fullSeasonOf('mlb', prevSeason.games, mlbWorkSlate(c.pos, prevSeason.slate ?? US_ENGINE_SEASON.mlb)) : 0;
  if (prevSeason && prevEq <= 70 && fullGames >= 130 && wonAward(rng, 'mlb', 'mlbComeback', c.pos, statScore)) {
    line.awards.push('Comeback Player of the Year'); notes.push('🔁 Comeback Player of the Year.');
  }

  c.earnings += c.salary;
  // Round 98: tell the player when the season itself was the story.
  const sn = swingNote(swing, 'mlb');
  if (sn) notes.push(sn);
  // Round 104: the rival played his season too, on the same scale as mine,
  // so the head to head is an honest comparison rather than a vibe.
  // Round 1313: on the same LINE as mine. His season is made by the functions
  // that make mine (mlbRivalSeason), at his own position, carried to this
  // season's slate, and the head to head reads the two SAVED lines, his and
  // mine, through one function (mlbHeadToHeadScore). The awards and his
  // All-Star pass still read the draw on the engine's own length (`full`).
  if (c.rival && !c.rival.retired) {
    for (const n of judgeRivalSeason(c.rival, mlbHeadToHeadScore(c.pos, line), c.name, 'mlb', rng, mlbRivalSeason(c.year, { pos: c.pos, kind: bullpenRole ?? c.archetype.id, slate }))) notes.push(n);
  }
  /* Round 525: the rivalry beat, rolled right after the rival's own season,
     the same point in the loop the flagship and the NFL career roll their
     own. A fired beat waits as a pending card; the board applies it through
     dismissMlbRivalryEvent, never here, so the state this function hands
     back stays the pure season sim it always was. */
  const rivalryEvent = mlbRivalryTick(c, rng, line);
  if (rivalryEvent) c.pendingRivalryEvent = rivalryEvent;
  /* Round 796: a season the beat roll left empty can put a rival choice in
     front of you instead, answered on the board, never applied here. It
     rolls on its own seasonChoiceRng, never this season's stream. */
  else mlbRivalryChoiceTick(c);
  c.seasons.push(line);
  return { line, notes };
}

/* Round 1313: the regular season's stat block, the healthy workload and the carry to the season's real
   length, each cut out of simMlbSeason (and gamesFor) into a pure function with not one draw and not one
   saved byte moved, so the rival's season can be made by the same functions that make the player's. Each
   reads its input and `rng` and nothing else; mlbStatLineFor returns only the keys that position's block
   writes, in the order it writes them (the saved key order is part of byte equal, and simMlbSeason assigns
   them onto `full` where the block stood). A later round that needs one season's line reads these and does
   not cut the block a second time. */

/** What mlbStatLineFor reads: `kind` is the archetype id (only 'closer' and the three fast hitters change a
 *  line), `games` the workload on the engine's own length. */
export interface MlbLineInput { form: number; pos: MlbCareerPos; kind: string; games: number }
/** The keys of a season line the stat block writes. */
export type MlbStatLine = Pick<MlbSeasonLine, 'era' | 'wins' | 'lossesP' | 'so' | 'saves' | 'holds' | 'avg' | 'hr' | 'rbi' | 'sb' | 'doubles' | 'obp'>;

/** One season's stat block on the engine's own length. Draws: a starter 4, a reliever 6, a hitter 6. */
export function mlbStatLineFor(x: MlbLineInput, rng: () => number): MlbStatLine {
  const line = drawMlbStatLine(x, rng);
  fitMlbPitchingDecisions(line, x.games);
  return line;
}

function drawMlbStatLine(x: MlbLineInput, rng: () => number): MlbStatLine {
  const form = x.form;
  const fullGames = x.games;
  const prof = MLB_POS_PROFILE[x.pos] ?? MLB_POS_PROFILE.LF;
  const full: MlbStatLine = {};
  if (x.pos === 'SP') {
    const gs = fullGames;
    full.era = Math.max(1.85, Math.round((5.6 - (form - 62) * 0.075 + rng() * 0.8) * 100) / 100);
    full.wins = Math.max(1, Math.round(gs * (0.25 + (form - 62) * 0.009) + rng() * 3));
    full.lossesP = Math.max(0, Math.round(gs * 0.42 - (full.wins ?? 0) * 0.55 + rng() * 3));
    full.so = Math.max(40, Math.round(gs * (3.4 + (form - 62) * 0.11) + rng() * 25));
  } else if (x.pos === 'RP') {
    // Round 58: relievers throw a quarter of the innings, so their line is
    // saves, holds and a much lower ERA, with wins near zero.
    const apps = fullGames; // already an appearance count, see gamesFor
    full.era = Math.max(1.05, Math.round((4.9 - (form - 62) * 0.085 + rng() * 0.9) * 100) / 100);
    // Round 97: this used to reach 149 strikeouts in a season, far past a
    // normal reliever's year (for scale, Josh Hader struck out 143 in 2018
    // and Brad Lidge 157 in 2004). A real reliever throws about 60 innings,
    // so the median lands near 70 and only the very best clear 120.
    full.so = Math.max(20, Math.round(apps * (0.62 + (form - 62) * 0.031) + rng() * 12));
    full.wins = Math.max(0, Math.round(rng() * 6));
    full.lossesP = Math.max(0, Math.round(rng() * 5));
    if (x.kind === 'closer') {
      full.saves = Math.min(58, Math.max(0, Math.round((14 + (form - 62) * 1.15 + rng() * 8) * (fullGames / 62))));
      full.holds = Math.round(rng() * 4);
    } else {
      full.saves = Math.round(rng() * 6);
      // Round 98: capped at 41, Joel Peralta's real single season record.
      full.holds = Math.min(41, Math.max(0, Math.round((10 + (form - 62) * 0.7 + rng() * 8) * (fullGames / 62))));
    }
  } else {
    const g = fullGames / 160;
    // Round 97: the median season came out at .295, which in real baseball
    // is top ten in the league. Shifted down so an average year looks
    // average and .300 means something again.
    full.avg = Math.min(0.365, Math.max(0.195, Math.round((0.216 + (form - 62) * 0.0028 * prof.contact + rng() * 0.022) * 1000) / 1000));
    // Round 97: power was running about ten home runs hot at every position
    // (the median designated hitter was a 35 homer man, which is an all star
    // season, not a normal one).
    full.hr = Math.min(58, Math.max(0, Math.round((4 + (form - 62) * 0.85) * prof.power * g + rng() * 6 * prof.power)));
    // Round 97: real hitters drive in roughly two runs per home run, not
    // two and a half. Judge hit 62 with 131 RBI, Ohtani 44 with 95. The old
    // ratio made every designated hitter a 116 RBI man.
    full.rbi = Math.max(10, Math.round(((full.hr ?? 0) * 1.9 + 28 + rng() * 20) * g));
    const fast = x.kind === 'burner' || x.kind === 'leadoff' || x.kind === 'sparkplug';
    full.sb = Math.max(0, Math.round((fast ? 24 + rng() * 30 : rng() * 10) * prof.speed * g));
    full.doubles = Math.max(0, Math.round((18 + (form - 62) * 0.55 + rng() * 12) * g));
    full.obp = Math.round(((full.avg ?? 0.24) + 0.055 + rng() * 0.05) * 1000) / 1000;
  }
  return full;
}

/** Trim excess decisions around the bullpen credits for that job.
 * A loss can share an appearance with a hold. Wins and saves need separate slots. */
function fitMlbPitchingDecisions(line: MlbStatLine, games: number): void {
  if (line.wins === undefined || line.lossesP === undefined) return;
  const saves = Math.min(line.saves ?? 0, games);
  const slots = games - saves;
  const holds = Math.min(line.holds ?? 0, slots);
  line.wins = Math.min(line.wins, slots - holds);
  line.lossesP = Math.min(line.lossesP, slots - line.wins);
  if (line.saves !== undefined) line.saves = saves;
  if (line.holds !== undefined) line.holds = holds;
}

/** The healthy workload on the engine's own season, as gamesFor draws it: 32 starts, 62 to 71 appearances,
 *  or all but zero to seven of the games. Draws: a starter none, a reliever 1, a hitter 1. */
export function mlbFullWorkload(pos: string, rng: () => number): number {
  const isSp = pos === 'SP';
  const isRp = pos === 'RP';
  return isSp ? 32 : isRp ? 62 + Math.floor(rng() * 10) : US_ENGINE_SEASON.mlb - 7 + Math.floor(rng() * 8);
}

/** The season line that is saved, out of the season on the engine's own length and the games his position
 *  works through that year (mlbWorkSlate). In a season of the engine's own length it is `full` ITSELF, the
 *  one object the season sim always kept. Draws nothing. */
export function mlbLineOnSlate(full: MlbSeasonLine, work: number): MlbSeasonLine {
  const cut = (n: number) => toSlate('mlb', n, work);
  /* Carry each count to the length his club played. Rates stay on the same
     scale, and independently rounded decisions get another capacity check. */
  const line: MlbSeasonLine = work === US_ENGINE_SEASON.mlb ? full : { ...full };
  if (line !== full) {
    for (const k of MLB_LINE_COUNTS) {
      const v = full[k];
      if (v !== undefined) line[k] = cut(v);
    }
    fitMlbPitchingDecisions(line, line.games);
  }
  return line;
}

/** Round 1313: who had the better year is the season score of exactly the parts a printed MLB line shows, the
 *  same function for both men (a starter's losses and a hitter's steals are not printed, so they are not read). */
export function mlbHeadToHeadScore(pos: MlbCareerPos, line: MlbSeasonLine): number {
  return mlbSeasonScore(pos, mlbLineAsPrinted(line, pos));
}

/**
 * Round 1313: the MLB rival's season on the player's own line (the NFL's binding of Round 1227, in baseball's
 * terms). Two draws of the season's stream (the law, rivalSeasonDraws), everything else from his keyed stream.
 * His position is his own; his kind is hashed off his name among his position's kinds where the line reads one,
 * EXCEPT a reliever's bullpen job, which is the player's (closer against closer); a healthy workload on the
 * engine's own season, drawn by the player's own function; his line made by the player's own function and
 * carried to THE PLAYER'S SLATE of that year (one season, one length: the season sim hands it in); his All-Star
 * pass by the expression that decides the player's, on the full line; printed by the player's printer and
 * scored by the one head to head function. Total: a position no table holds falls back to the player's, then
 * to LF, the stat block's own fallback, so a hand edited save still plays its season.
 */
export function mlbRivalSeason(year: number, mine: { pos: MlbCareerPos; kind: string; slate: number }): RivalSeasonPlay {
  return (r, form, rng) => {
    const keyed = rivalSeasonStream('mlb-rival', r, year, rng, rivalSeasonDraws('mlb', r.pos));
    const pos = (r.pos in MLB_ARCHETYPES ? r.pos : mine.pos in MLB_ARCHETYPES ? mine.pos : 'LF') as MlbCareerPos;
    const kind = pos === 'RP' ? mine.kind : pos === 'SP' ? '' : rivalKindOf('mlb-rival-kind', r, MLB_ARCHETYPES[pos]).id;
    const games = mlbFullWorkload(pos, keyed);
    const full: MlbSeasonLine = {
      year, team: r.team, age: r.age, ovr: r.ovr, games, awards: [], teamResult: '', salary: 0,
      ...mlbStatLineFor({ form, pos, kind, games }, keyed),
    };
    const season = mlbLineOnSlate(full, mlbWorkSlate(pos, mine.slate));
    const allStar = wonAward(keyed, 'mlb', 'mlbAllStar', pos, mlbSeasonScore(pos, full));
    return { line: mlbStatLine(season, pos), score: mlbHeadToHeadScore(pos, season), year, allStar };
  };
}

function nextMlbRating(c: MlbCareerState, rng: () => number): number {
  // Round 58: progression slowed, and the fall now starts at the age this
  // position actually falls apart. Catchers go early, designated hitters last.
  if (c.age <= 26 && c.ovr < c.pot) {
    const drag = c.ovr >= 92 ? 0.25 : c.ovr >= 88 ? 0.5 : c.ovr >= 84 ? 0.75 : 1;
    const raw = 1 + Math.floor(rng() * 2);
    return Math.min(c.pot, c.ovr + Math.max(c.ovr >= 88 ? 0 : 1, Math.round(raw * drag)));
  } else if (c.age <= 29 && c.ovr < c.pot && rng() < 0.45) {
    return Math.min(c.pot, c.ovr + 1);
  } else if (c.age >= ((MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).cliff)) {
    const wear = (100 - c.health) / 40;
    return Math.max(60, Math.round(c.ovr - (1 + rng() * 2 + wear) * (c.age >= 37 ? 1.5 : 1)));
  }
  return c.ovr;
}

export function mlbProgress(c: MlbCareerState, rng: () => number, seasonRating?: UsSeasonRating): string[] {
  const notes: string[] = [];
  const before = c.ovr;
  const legacyRating = nextMlbRating(c, rng);
  c.ovr = seasonRating?.finish ?? legacyRating;
  if (c.ovr - before >= 4) notes.push(`📈 The breakout: ${before} to ${c.ovr}.`);
  if (before - c.ovr >= 3) notes.push(`📉 The bat speed goes quietly: ${before} to ${c.ovr}.`);
  if (c.age >= 31) c.health = Math.max(30, c.health - 3);
  c.age += 1;
  c.year += 1;
  c.contractYears -= 1;
  c.morale = Math.max(20, Math.min(100, c.morale + Math.round(rng() * 10 - 4)));
  /* Round 183: a bench year wears on you and the crowd learns other names. */
  if (c.role === 'backup') {
    c.morale = Math.max(20, c.morale - 3);
    c.fanbase = Math.max(0, c.fanbase - 2);
  }

  // ── Round 58: the corruption meter resolves here ──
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
      notes.push('🚨 Suspended by the commissioner. Every dollar they could trace is gone.');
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
  for (const line of settleUsCareerShop(c, MLB_SPEND_ITEMS)) notes.push(line);
  /* Round 470: the money app's season, after the pay and the upkeep have
     landed, the same place in the loop Soccer Career and the NFL career run
     it. Savings pays, every price moves, and a balance the upkeep has pushed
     under the floor is covered out of savings and then holdings before
     anything else sees it. Its own random stream, so nothing here shifts the
     season's rng. */
  for (const line of mlbMoneySeasonTick(c).events) notes.push(line);
  /* Round 525: the inbox. Silent on purpose, the same way the flagship's
     phone and the NFL career never announce a new text in the season feed:
     the unread badge on the Inbox box is the tell. Round 822: it delivers on
     the baseball calendar and draws from its own keyed stream, never this
     season's rng, and it is told whether the career goes on (the same
     mlbShouldRetire the board asks right after this returns), so a player
     who retires this winter is never sent a text about next season. */
  const support = applyUsCareerAnnualBenefits(c, 'mlb', c.age - 1, seasonRating?.support);
  if (support) notes.push(support);
  receiveMlbInboxTexts(c, !mlbShouldRetire(c));
  return notes;
}

/* Round 179: the real hot stove. Replaces the old two-button 'contract' card
   in the event deck; the board now guarantees this screen before any season
   starts with no deal. */
export function buildMlbFaWindow(c: MlbCareerState, incumbentQuality: number, rng: () => number = Math.random): FaWindow {
  return buildFaWindow({
    sport: 'mlb',
    currentTeam: c.team,
    pool: mlbEraTeamIds(c.eraId).map(id => ({ id, label: mlbTeamLabelOf(id, c.eraId) })),
    market: mlbMarketSalary(c),
    discount: 0.85,
    minSalary: mlbEraById(c.eraId).moneyScale < 1 ? 0.5 : 1,
    ovr: c.ovr,
    age: c.age,
    accolades: c.allStars,
    cliffAge: (MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).cliff,
    incumbentQuality,
    rng,
  });
}

export function mlbFaPushArgs(c: MlbCareerState, rng: () => number = Math.random): FaPushArgs {
  return { ovr: c.ovr, age: c.age, accolades: c.allStars, cliffAge: (MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).cliff, rng };
}

/* Round 207: the extension talk, the decision that comes BEFORE free
   agency. Same wrapper shape as the window above: this file owns the
   sport's numbers, usCareerExtension.ts owns the rules. */
export function buildMlbExtension(c: MlbCareerState, rng: () => number = Math.random): ExtensionTalk {
  return buildExtension({
    sport: 'mlb',
    team: c.team,
    label: mlbTeamLabelOf(c.team, c.eraId),
    market: mlbMarketSalary(c),
    minSalary: mlbEraById(c.eraId).moneyScale < 1 ? 0.5 : 1,
    ovr: c.ovr,
    age: c.age,
    accolades: c.allStars,
    cliffAge: (MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).cliff,
    rng,
  });
}

export function mlbExtPushArgs(c: MlbCareerState, rng: () => number = Math.random): ExtPushArgs {
  return { ovr: c.ovr, age: c.age, accolades: c.allStars, cliffAge: (MLB_POS_PROFILE[c.pos] ?? MLB_POS_PROFILE.LF).cliff, rng };
}

/** Round 1038: the whole deck, built exactly as drawMlbEvent builds it, a big
 *  press moment included first (marked press 'big'). The summer deals from it. */
export function mlbEventDeck(c: MlbCareerState, rng: () => number): MlbCareerEvent[] {
  return buildMlbDeck(c, rng, false).deck;
}

/** One card, every draw what it always was. */
export function drawMlbEvent(c: MlbCareerState, rng: () => number): MlbCareerEvent {
  const { big, deck, corrupt, arcOpen } = buildMlbDeck(c, rng, true);
  if (big) return big;
  return pickDeckCard(deck, corrupt, arcOpen, rng);
}

function buildMlbDeck(c: MlbCareerState, rng: () => number, stopAtBig: boolean): { big: MlbCareerEvent | null; deck: MlbCareerEvent[]; corrupt: MlbCareerEvent[]; arcOpen: boolean } {
  const deck: MlbCareerEvent[] = [];
  /* Round 179: the 'contract' card left this deck for the free agency window. */

  /* Round 184: the press room reads the season. Big moments take the floor
     outright; the smaller questions join the deck. */
  const press = buildPressMoment('mlb', pressFactsFrom(c, mlbTeamLabelOf(c.team, c.eraId)), rng);
  let big: MlbCareerEvent | null = null;
  if (press) {
    const ev: MlbCareerEvent = {
      id: press.id, title: press.title, body: press.body, press: press.big ? 'big' : 'small',
      options: press.options.map(o => ({
        label: o.label, effect: o.effectLine,
        apply: (cc: MlbCareerState, r: () => number) => applyPressChoice(cc, o, r),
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
    title: 'Winter plan',
    body: 'The offseason is long. Where do the hours go?',
    options: [
      { label: c.pos === 'SP' ? 'New pitch lab' : 'Swing rebuild', effect: c.age >= 32 ? 'Health +4, up to 100' : 'Rating +1 or +2, up to your ceiling', apply: (cc, r) => usCareerSkillSummer(cc, r, 32, 'Veteran maintenance.') },
      { label: 'Arm care and mobility', effect: 'Durability', apply: (cc) => { cc.health = Math.min(100, cc.health + 10); return 'Health +10. Spring training in the best shape of your life.'; } },
      { label: 'The commercial circuit', effect: 'Fame and money', apply: (cc) => { cc.fanbase = Math.min(100, cc.fanbase + 12); const fee = bankUsCareerFee(cc, 3, mlbEraById(cc.eraId).moneyScale); return `National ads all winter. ${fee}M banked.`; } },
    ],
  });
  if (c.pos === 'SP' && c.health < 70) {
    deck.push({
      id: 'tj',
      title: 'The elbow decision',
      body: 'The MRI is not clean. Surgery now costs a season but saves the arm.',
      options: [
        { label: 'Get the surgery', effect: 'Miss time, save the arm', apply: (cc) => { cc.health = Math.min(100, cc.health + 30); cc.morale -= 5; return 'Surgery done. The rehab calendar goes on the wall.'; } },
        { label: 'Pitch through it', effect: 'Gamble', apply: (cc) => { cc.health -= 10; return 'You take the ball. Every start is a coin flip now.'; } },
      ],
    });
  }
  if (c.morale < 55) {
    deck.push({
      id: 'trade',
      title: 'Trade deadline rumors',
      body: 'The team is selling and your name leads every rumor column.',
      options: [
        { label: 'Ask out', effect: 'Contender bound', apply: (cc, r) => { const pool = mlbEraTeamIds(cc.eraId); const nt = pool[Math.floor(r() * pool.length)]; cc.team = nt; cc.morale = 74; cc.fanbase = 38; return `Dealt to ${mlbTeamLabelOf(nt, cc.eraId)} at the deadline.`; } },
        { label: 'Be the franchise guy', effect: 'Loyalty points', apply: (cc) => { cc.morale += 6; cc.fanbase += 6; return 'You stay and say the right things. The city loves it.'; } },
      ],
    });
  }
  // ── Round 58: 90 life events and the corruption deck join the draw ──
  deck.push(...getMlbLifeEventsA(c, rng));
  deck.push(...getMlbLifeEventsB(c, rng));
  deck.push(...getMlbLifeEventsC(c, rng)); /* Round 919: deck C, 36 cards, draws nothing from rng */
  const corrupt = getMlbCorruptionEvents(c, rng);
  /* Round 1038: marked, so the summer keeps the integrity arc to card 1. */
  for (const e of corrupt) e.corruption = true;
  deck.push(...corrupt);
  const arcOpen = Object.keys(c.lifeFlags ?? {}).some(k => ['signs', 'sticky', 'clinic', 'tips', 'academy', 'wash'].includes(k));
  return { big, deck, corrupt, arcOpen };
}

export function mlbShouldRetire(c: MlbCareerState): boolean {
  return c.ovr <= 62 || c.age >= 42 || c.seasons.length >= 21;
}

export interface MlbLegacy { score: number; verdict: string; hof: boolean; bullets: string[]; standout?: LegacyRead['standout'] }

export function mlbCareerTotals(c: MlbCareerState): MlbCareerSums & { games: number } {
  /* Round 833: saves and holds join the sums, so a reliever's career reads
     as one, a setup man's included. */
  let hr = 0, rbi = 0, sb = 0, wins = 0, so = 0, games = 0, saves = 0, holds = 0;
  for (const s of c.seasons) {
    hr += s.hr ?? 0; rbi += s.rbi ?? 0; sb += s.sb ?? 0; wins += s.wins ?? 0; so += s.so ?? 0; games += s.games;
    saves += s.saves ?? 0; holds += s.holds ?? 0;
  }
  return { hr, rbi, sb, wins, so, games, saves, holds };
}

/* Round 1051: the legacy score reads a table per calibration through the one
   scorer (legacyRead, careerHallOfFame.ts). Calibration 1 is the Round 123
   formula below to the last bit; a career is read on the calibration it
   retired on (hallCalibrationOf). */
const MLB_LEGACY_V1: LegacyWeights = {
  awards: { rings: 85, mvpCys: 220, allStars: 70 },
  season: 9,
  positions: {
    SP: { terms: [{ stat: 'wins', per: 2 }, { stat: 'so', per: 70 }] },
    // Every hitter, and on calibration 1 the reliever too.
    '*': { terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }] },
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
const MLB_LEGACY_V2: LegacyWeights = {
  awards: { rings: 85, mvpCys: 220, allStars: 70 },
  season: 9,
  positions: {
    SP: {
      terms: [{ stat: 'wins', per: 2 }, { stat: 'so', per: 70 }],
      standout: [
        { stat: 'wins', from: 294, to: 330, label: 'wins' },
        { stat: 'so', from: 3700, to: 4120, label: 'strikeouts' },
      ],
    },
    /* The reliever is read as calibration 1 read him. A base (saves, holds,
       strikeouts) and a saves standout were built and then taken out by the
       real anchors: a real career the writers dropped on its one ballot went
       in with either (scripts/data/careerHallAnchors.json, decisions). */
    RP: { terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }] },
    C: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 361, to: 435, label: 'home runs' },
        { stat: 'rbi', from: 1350, to: 1560, label: 'RBI' },
      ],
    },
    '1B': {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 602, to: 699, label: 'home runs' },
        { stat: 'rbi', from: 1880, to: 2070, label: 'RBI' },
      ],
    },
    '2B': {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'rbi', from: 1380, to: 1560, label: 'RBI' },
      ],
    },
    '3B': {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 549, to: 619, label: 'home runs' },
        { stat: 'rbi', from: 1760, to: 1950, label: 'RBI' },
      ],
    },
    SS: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 440, to: 503, label: 'home runs' },
        { stat: 'rbi', from: 1550, to: 1710, label: 'RBI' },
        { stat: 'sb', from: 812, to: 932, label: 'steals' },
      ],
    },
    LF: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 529, to: 607, label: 'home runs' },
        { stat: 'rbi', from: 1740, to: 1920, label: 'RBI' },
        // Half the push here: the real anchors again (a real career the writers dropped went in with the full one).
        { stat: 'sb', from: 654, to: 745, label: 'steals', top: 150 },
      ],
    },
    CF: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 434, to: 504, label: 'home runs' },
        { stat: 'rbi', from: 1540, to: 1720, label: 'RBI' },
        { stat: 'sb', from: 900, to: 1070, label: 'steals' },
      ],
    },
    RF: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 553, to: 626, label: 'home runs' },
        { stat: 'rbi', from: 1760, to: 1960, label: 'RBI' },
      ],
    },
    DH: {
      terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }],
      standout: [
        { stat: 'hr', from: 705, to: 786, label: 'home runs' },
        { stat: 'rbi', from: 2080, to: 2290, label: 'RBI' },
      ],
    },
    '*': { terms: [{ stat: 'hr', per: 4 }, { stat: 'rbi', per: 60 }] },
  },
};
/* Round 1301: calibration 3 moved the NHL marks only. Here 3 is the calibration 2 table itself, the same object. */
export const MLB_LEGACY_WEIGHTS: Record<HallCalibration, LegacyWeights> = { 1: MLB_LEGACY_V1, 2: MLB_LEGACY_V2, 3: MLB_LEGACY_V2 };

export function mlbLegacyOf(c: MlbCareerState): MlbLegacy {
  const t = mlbCareerTotals(c);
  /* Round 123 recalibration, and this one needed the most work because the
     counting stats were doing almost all of it. The engine gives a median
     career nineteen seasons, and a corner bat hitting 25 a year for nineteen
     years finishes on roughly 475 home runs. At the old weight of 0.85 that
     alone was 404 of the 500 needed for Cooperstown, so SEVENTY PERCENT of
     simulated careers were Hall of Famers before you counted anything else.
     Four hundred and seventy five home runs really is a Cooperstown number in
     the real world; the problem is that this engine hands it to the median
     player, and that is a stat inflation question for another round, not
     something the verdict should paper over. So the counting terms came down
     hard and the (now genuinely rare) hardware came up.

     Measured over 2420 careers after: median score 353, Hall of Fame 18.8
     percent, inner circle 1.3 percent. The bottom tier moved from 170 to 230
     because at 170 it had become unreachable: nobody who plays nineteen years
     scores under 170 and the line was dead. */
  const read = legacyRead(MLB_LEGACY_WEIGHTS[hallCalibrationOf(c)], {
    pos: c.pos, seasons: c.seasons.length,
    awards: { rings: c.rings, mvpCys: c.mvpCys, allStars: c.allStars }, totals: { ...t },
  });
  const score = read.score;
  const hof = score >= 500;
  const verdict = score >= 900 ? 'Cooperstown first ballot, inner circle'
    : score >= 500 ? 'Hall of Famer'
    : score >= 330 ? 'Franchise legend, Hall of Very Good'
    : score >= 230 ? 'A long, proud big-league career'
    : 'A September call-up story to tell forever';
  /* Round 833: a reliever retired on "0 home runs, 0 RBI, 0 steals" and his
     Cy Youngs were called MVPs. The bullet reads the position now; the score
     above is untouched (a bullpen term in it is a balance call). */
  const award = mlbMajorAward(c.pos);
  const bullets = [
    `${c.seasons.length} seasons, ${c.rings} ring${c.rings === 1 ? '' : 's'}, ${countOf(c.mvpCys, award.one, award.many)}, ${c.allStars} All-Star nods`,
    mlbCareerStatBullet(t, c.pos),
    `${Math.round(c.earnings)}M career earnings, ${c.draftPick > 0 ? `drafted pick ${c.draftPick}` : 'undrafted signing'}`,
  ];
  return read.standout ? { score, verdict, hof, bullets, standout: read.standout } : { score, verdict, hof, bullets };
}

/* ─── Round 58: the money ─── */
export type MlbSpendCategory = 'home' | 'ride' | 'invest' | 'body' | 'flex' | 'family' | 'shady';

export interface MlbSpendItem {
  id: string; name: string; emoji: string; category: MlbSpendCategory;
  cost: number; yearly?: number; desc: string; oneTime: boolean;
  minNetWorth?: number; minFanbase?: number; requiresDirty?: boolean; effect?: string;
}

export const MLB_SPEND_ITEMS: MlbSpendItem[] = [
  // Home
  { id: 'downtown_loft', name: 'Downtown Loft', emoji: '🏙️', category: 'home', cost: 1.5, desc: 'A real place instead of the rookie hotel, 1.5M', oneTime: true },
  { id: 'gated_house', name: 'House Behind A Gate', emoji: '🏡', category: 'home', cost: 4.5, desc: 'Where the fans cannot ring the doorbell, 4.5M', oneTime: true, minNetWorth: 4 },
  { id: 'summer_villa', name: 'Summer Villa', emoji: '🌴', category: 'home', cost: 8, yearly: 0.2, desc: 'Where the offseason actually happens, 8M', oneTime: true, minNetWorth: 9 },
  { id: 'compound', name: 'The Compound', emoji: '🏰', category: 'home', cost: 20, yearly: 0.5, desc: 'Full court, screening room, guest wing, 20M', oneTime: true, minNetWorth: 25 },
  { id: 'home_court', name: 'Private Cage And Gym', emoji: '⚾', category: 'home', cost: 5, yearly: 0.25, desc: 'Batting cage, mound, weight room, cold tub, 5M', oneTime: true, minNetWorth: 6, effect: 'Health +6 every offseason' },
  { id: 'hometown_court', name: 'Rebuild Your Little League Field', emoji: '⛹️', category: 'home', cost: 2, desc: 'New infield, new lights, real dugouts, 2M', oneTime: true, minNetWorth: 3, effect: 'Fanbase +12' },
  // Ride
  { id: 'first_car', name: 'The Car You Always Wanted', emoji: '🚗', category: 'ride', cost: 0.15, desc: 'First real purchase. Everybody does it, 150k', oneTime: true },
  { id: 'sprinter', name: 'Custom Sprinter', emoji: '🚐', category: 'ride', cost: 0.5, desc: 'Reclining seats and four screens for road trips, 500k', oneTime: true },
  { id: 'exotic', name: 'Exotic Car', emoji: '🏎️', category: 'ride', cost: 0.6, desc: 'Photographed in the players lot constantly, 600k', oneTime: false },
  { id: 'hypercar_mlb', name: 'Hypercar', emoji: '🏁', category: 'ride', cost: 3.5, desc: 'Seven figures you will drive twice, 3.5M', oneTime: false, minNetWorth: 7 },
  { id: 'jet_share_mlb', name: 'Private Jet Share', emoji: '✈️', category: 'ride', cost: 6, yearly: 0.7, desc: 'Home for every off day, 6M', oneTime: true, minNetWorth: 12 },
  // Invest
  { id: 'restaurant_group', name: 'Restaurant Group', emoji: '🍽️', category: 'invest', cost: 1.2, desc: '35 percent chance it prints 3M, otherwise it limps', oneTime: false },
  { id: 'index_mlb', name: 'Boring Index Fund', emoji: '📈', category: 'invest', cost: 2, desc: 'Steady 7 percent. Your accountant weeps with joy', oneTime: false },
  { id: 'media_company', name: 'Media Company', emoji: '🎙️', category: 'invest', cost: 3, yearly: 0.15, desc: 'Podcasts, docs, and your own narrative, 3M', oneTime: true, minNetWorth: 5, effect: 'Fanbase +6 a year' },
  { id: 'youth_academy_mlb', name: 'Youth Academy', emoji: '🎓', category: 'invest', cost: 2.5, yearly: 0.1, desc: 'Where the next you comes from, 2.5M', oneTime: true, minNetWorth: 4, effect: 'Fanbase +8' },
  { id: 'crypto_mlb', name: 'Crypto Punt', emoji: '🪙', category: 'invest', cost: 1, desc: '20 percent chance of 5x, 80 percent chance of a lesson', oneTime: false },
  { id: 'wine_label', name: 'Wine Label', emoji: '🍷', category: 'invest', cost: 2, desc: 'Steady 10 percent and very good dinners', oneTime: true, minNetWorth: 4 },
  { id: 'team_stake', name: 'Minority Stake In A Franchise', emoji: '🏆', category: 'invest', cost: 40, desc: 'A real piece of a real team, 40M', oneTime: true, minNetWorth: 70, effect: 'Fanbase +10' },
  // Body
  { id: 'chef_mlb', name: 'Private Chef', emoji: '👨‍🍳', category: 'body', cost: 0, yearly: 0.15, desc: 'Every meal built for a baseball season, 150k a year', oneTime: true, effect: 'Health +4 a year' },
  { id: 'recovery_mlb', name: 'Recovery Suite', emoji: '🧊', category: 'body', cost: 2, yearly: 0.12, desc: 'Cryo, compression, the whole circus, 2M. Injuries can still happen.', oneTime: true, minNetWorth: 3, effect: '25% lower simulated injury risk' },
  { id: 'shot_doctor', name: 'Private Hitting Coach', emoji: '🎯', category: 'body', cost: 0, yearly: 0.2, desc: 'The guy who rebuilt three batting titles, 200k a year', oneTime: true, effect: 'Up to +1 rating during each season through age 26' },
  { id: 'sleep_mlb', name: 'Sleep Program', emoji: '😴', category: 'body', cost: 0.7, desc: 'Turns out most of it is sleep, 700k', oneTime: true, effect: 'Health +8' },
  { id: 'psych_mlb', name: 'Sports Psychologist', emoji: '🧠', category: 'body', cost: 0, yearly: 0.12, desc: 'The part nobody used to talk about, 120k a year', oneTime: true, effect: 'Morale +8 on hire' },
  { id: 'biomech_mlb', name: 'Biomechanics Team', emoji: '🔬', category: 'body', cost: 1.2, desc: 'They rebuilt your landing mechanics, 1.2M', oneTime: true, effect: 'Rating +2, up to your ceiling' },
  // Flex
  { id: 'chain_mlb', name: 'The Chain', emoji: '💎', category: 'flex', cost: 0.6, desc: 'Iced out, photographed in every tunnel, 600k', oneTime: false, minFanbase: 40 },
  { id: 'tunnel_fits', name: 'A Stylist And A Tunnel Budget', emoji: '🕶️', category: 'flex', cost: 0, yearly: 0.3, desc: 'The tunnel is a runway now, 300k a year', oneTime: true, minFanbase: 45, effect: 'Fanbase +5 a year' },
  { id: 'watch_mlb', name: 'Watch Collection', emoji: '⌚', category: 'flex', cost: 2, desc: 'Six figures on each wrist, 2M', oneTime: true, minNetWorth: 5 },
  { id: 'album', name: 'Fund Your Own Album', emoji: '🎤', category: 'flex', cost: 1, desc: 'You cannot rap. You are doing it anyway, 1M', oneTime: true, minFanbase: 55, effect: 'Fanbase +10 and endless jokes' },
  { id: 'signature_shoe', name: 'Signature Shoe Line', emoji: '👟', category: 'flex', cost: 2.5, desc: 'Your silhouette on a shoe, 2.5M', oneTime: true, minFanbase: 70, effect: 'Fanbase +12' },
  { id: 'court_mural', name: 'Mural On Your Old Field', emoji: '🎨', category: 'flex', cost: 0.3, desc: 'Twenty feet of you where you learned, 300k', oneTime: true, minFanbase: 55 },
  { id: 'ring_copy_mlb', name: 'Second Ring, Bigger', emoji: '💍', category: 'flex', cost: 0.5, desc: 'A custom copy with more diamonds than the real one, 500k', oneTime: true, minNetWorth: 8 },
  // Family
  { id: 'mom_house_mlb', name: 'Buy Your Mother A House', emoji: '❤️', category: 'family', cost: 2, desc: 'The reason most people do any of this, 2M', oneTime: true, minNetWorth: 2.5, effect: 'Morale +15' },
  { id: 'siblings_mlb', name: 'Pay For Your Siblings College', emoji: '🎓', category: 'family', cost: 0.7, desc: 'All of them, all four years, 700k', oneTime: true, effect: 'Morale +10' },
  { id: 'family_office_mlb', name: 'Family Office', emoji: '🏦', category: 'family', cost: 0, yearly: 0.18, desc: 'Professionals so relatives stop asking you directly, 180k a year', oneTime: true, effect: 'Adds 2 percent to your cash every season' },
  { id: 'foundation_mlb', name: 'Start A Foundation', emoji: '🤝', category: 'family', cost: 3.5, yearly: 0.25, desc: 'Your name doing good in your city, 3.5M', oneTime: true, minNetWorth: 7, effect: 'Fanbase +10 a year' },
  { id: 'road_family', name: 'Fly Your Family To Every Road Game', emoji: '🛫', category: 'family', cost: 0, yearly: 0.2, desc: 'Somebody in the stands every night, 200k a year', oneTime: true, effect: 'Morale +6 a year' },
  { id: 'trust_mlb', name: 'Set Up Trusts For Your Kids', emoji: '🧸', category: 'family', cost: 6, desc: 'They will never have to do this, 6M', oneTime: true, minNetWorth: 14 },
  // Shady
  { id: 'mshady_laundromats', name: 'Laundromat Chain', emoji: '🧼', category: 'shady', cost: 1, desc: 'Remarkable revenue for the foot traffic, 1M', oneTime: true, requiresDirty: true, effect: 'Washes 2M of dirty money' },
  { id: 'mshady_barbers', name: 'Barbershop Chain', emoji: '💈', category: 'shady', cost: 0.8, desc: 'Nine chairs, three customers, endless cash, 800k', oneTime: true, requiresDirty: true, effect: 'Washes 1.5M of dirty money' },
  { id: 'mshady_club', name: 'The Nightclub', emoji: '🍾', category: 'shady', cost: 3, yearly: 0.25, desc: 'Bottle service and a flexible ledger, 3M', oneTime: true, requiresDirty: true, effect: 'Washes 4M, heat +3' },
  { id: 'mshady_lawyer', name: 'The Lawyer Who Never Loses', emoji: '⚖️', category: 'shady', cost: 0, yearly: 0.45, desc: 'On retainer, answers at 3am, 450k a year', oneTime: true, effect: 'Heat cools twice as fast' },
  { id: 'mshady_fixer', name: 'A Guy Who Handles Things', emoji: '🤐', category: 'shady', cost: 0, yearly: 0.3, desc: 'You do not ask how, 300k a year', oneTime: true, effect: 'Heat -8 immediately' },
  { id: 'mshady_offshore', name: 'Offshore Account', emoji: '🏝️', category: 'shady', cost: 0.5, desc: 'An island, a bank, a form nobody files, 500k', oneTime: true, requiresDirty: true, effect: 'Heat +6' },
  // Round 58 second wave
  { id: 'barber_chair', name: 'A Barber On Retainer', emoji: '💇', category: 'body', cost: 0, yearly: 0.06, desc: 'Flies to every road city. The line has to be right, 60k a year', oneTime: true, effect: 'Morale +4 a year' },
  { id: 'film_room', name: 'Personal Film Analyst', emoji: '🎞️', category: 'body', cost: 0, yearly: 0.14, desc: 'Cuts your plate appearances and pitching outings by 6am, 140k a year', oneTime: true, effect: 'Up to +1 rating during each season' },
  { id: 'sneaker_vault', name: 'The Cleat And Glove Vault', emoji: '👟', category: 'flex', cost: 0.9, desc: 'Climate controlled, 400 gloves, 900k', oneTime: true, minFanbase: 50 },
  { id: 'courtside_seats', name: 'Season Seats Behind The Dugout For Your Block', emoji: '🎟️', category: 'family', cost: 0, yearly: 0.25, desc: 'Twelve seats behind the dugout, every home game, 250k a year', oneTime: true, effect: 'Fanbase +6 a year' },
  { id: 'barbershop_legit', name: 'A Real Barbershop', emoji: '✂️', category: 'invest', cost: 0.4, desc: 'An actual business with actual customers, 400k', oneTime: true },
  { id: 'summer_camp', name: 'Free Youth Baseball Camp', emoji: '⛹️', category: 'family', cost: 1, yearly: 0.15, desc: 'Two weeks, 400 kids, no fee, 1M', oneTime: true, minNetWorth: 2, effect: 'Fanbase +8, morale +6' },
];

export function getMlbSpendItem(id: string): MlbSpendItem | undefined {
  return MLB_SPEND_ITEMS.find(i => i.id === id);
}

/** Buy an item. Returns the new state and a log line, or null when blocked. */
export function buyMlbItem(c: MlbCareerState, itemId: string): { state: MlbCareerState; log: string } | null {
  const item = getMlbSpendItem(itemId);
  if (!item) return null;
  const owned = c.purchased ?? [];
  if (item.oneTime && owned.includes(itemId)) return null;
  const net = c.netWorth ?? Math.round(c.earnings * 0.45 * 10) / 10;
  if (item.minNetWorth && net < item.minNetWorth) return null;
  if (item.minFanbase && c.fanbase < item.minFanbase) return null;
  if (item.requiresDirty && (c.dirtyMoney ?? 0) <= 0) return null;
  if (item.cost > net) return null;

  const s: MlbCareerState = { ...c, purchased: [...owned, itemId] };
  s.netWorth = Math.round((net - item.cost) * 10) / 10;
  if (item.yearly) s.yearlyCosts = Math.round(((s.yearlyCosts ?? 0) + item.yearly) * 100) / 100;

  let log = `Bought ${item.name}.`;
  switch (itemId) {
    case 'hometown_court': s.fanbase = Math.min(100, s.fanbase + 12); log = 'You rebuilt the courts you grew up on. The whole neighborhood came out for the reopening.'; break;
    case 'youth_academy_mlb': s.fanbase = Math.min(100, s.fanbase + 8); log = 'Your academy opened with 120 kids on day one.'; break;
    case 'team_stake': s.fanbase = Math.min(100, s.fanbase + 10); log = 'You own a piece of a franchise now. The other owners are still deciding how they feel about that.'; break;
    case 'sleep_mlb': s.health = Math.min(100, s.health + 8); log = 'Turns out it was mostly sleep the whole time. Health +8.'; break;
    case 'biomech_mlb': s.ovr = raiseWithinPotential(s.ovr, s.pot, 2); log = `They rebuilt how you land and everything got easier. ${ratingRaiseNote(c.ovr, s.ovr, 2)}`; break;
    case 'psych_mlb': s.morale = Math.min(100, s.morale + 8); log = 'Best hire you ever made and the one you almost skipped. Morale +8.'; break;
    case 'mom_house_mlb': s.morale = Math.min(100, s.morale + 15); log = 'You handed your mother the keys and she did not say a word for a full minute. Morale +15.'; break;
    case 'siblings_mlb': s.morale = Math.min(100, s.morale + 10); log = 'Every sibling, all four years, paid in full. Morale +10.'; break;
    case 'album': s.fanbase = Math.min(100, s.fanbase + 10); log = 'The album has four million streams and the locker room has never let it go. Fanbase +10.'; break;
    case 'signature_shoe': s.fanbase = Math.min(100, s.fanbase + 12); log = 'Your silhouette is on a shoe in every mall in the country. Fanbase +12.'; break;
    case 'foundation_mlb': s.fanbase = Math.min(100, s.fanbase + 10); log = 'The foundation launched with a block party and a scholarship fund. Fanbase +10.'; break;
    case 'mshady_laundromats': { const w = Math.min(2, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 2) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; log = 'Two million went in dirty and came out as a very busy laundromat chain.'; break; }
    case 'mshady_barbers': { const w = Math.min(1.5, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 1.5) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; log = 'Nine chairs, three customers, and a ledger that balances beautifully.'; break; }
    case 'mshady_club': { const w = Math.min(4, c.dirtyMoney ?? 0); s.dirtyMoney = Math.max(0, Math.round(((s.dirtyMoney ?? 0) - 4) * 10) / 10); s.netWorth = Math.round((s.netWorth + w) * 10) / 10; s.heat = Math.min(100, (s.heat ?? 0) + 3); log = 'The club opened. Four million cleaned and a line around the block.'; break; }
    case 'mshady_fixer': s.heat = Math.max(0, (s.heat ?? 0) - 8); log = 'You have a guy now. Heat -8, and you genuinely do not want to know how.'; break;
    case 'mshady_offshore': s.heat = Math.min(100, (s.heat ?? 0) + 6); log = 'The account is open. An island, a bank, and a form nobody will ever file. Heat +6.'; break;
    case 'summer_camp': { const fans = Math.max(0, Math.min(100, s.fanbase + 8) - s.fanbase); const mood = Math.max(0, Math.min(100, s.morale + 6) - s.morale); s.fanbase += fans; s.morale += mood; log = `Two weeks, 400 kids, no fee. Fanbase +${fans}, morale +${mood}.`; break; }
    default: break;
  }
  return { state: s, log };
}

/* Round 1104: the bank repair that ran on load lived here, one copy in each of
   the four engines. It is one function now, repairBankOnLoad in
   src/lib/usCareerBank.ts, bound in this sport's binding. */
