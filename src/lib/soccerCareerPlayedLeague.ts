import { dutyRecovery, returnAppearance, type DutyRecovery, type DutyTrip } from './soccerCareerDutyRecovery';
import { completedDiscipline, spanishCardPlan, spanishRulesKey, validSpanishRules, type SpanishCardRules } from './soccerCareerSpanishDiscipline';
import { italianCardPlan, italianOpening, italianRulesKey, validItalianRules, type ItalianCardRules } from './soccerCareerItalianDiscipline';
import { transferBanKey, validTransferBan, visibleDiscipline,
  type LeagueDiscipline, type PersonalDiscipline, type TransferredBan } from './soccerCareerPersonalDiscipline';
import { validTiePlans, type TieOffer, type TiePlan } from './soccerCareerTiePlan';
import { validGroupPlans, type GroupPlan } from './soccerCareerGroupPlan';
import { replaySurvival, type GermanPlayoffRun, type FrenchPlayoffRun, type SurvivalRun } from './soccerCareerSurvival';
import { frenchPlayIns, frenchPlayoffSeason, simulateFrenchPlayoff, type FrenchPlayoffVersion } from './soccerLigue1Playoff';
import { simulateGermanPlayoff } from './soccerBundesligaPlayoff';
import { bundesligaCalendar, germanGroupDrawYear, germanPhaseDraws, type BundesligaCalendar, type GermanGroupStatus, type GermanCupMoves, type GroupWindow } from './soccerBundesligaCalendar';
import { historicalBundesligaMembers } from './soccerCareerHistoricalBundesliga';
import { spanishHeadToHead } from './laLigaTiebreak';
import { frenchCalendar, frenchDeduction, matchesFrenchArchive, postponedFrenchGame } from './soccerCareerFrenchCalendar';
import { historicalLigue1Members } from './soccerCareerHistoricalLigue1';
import { shortSeasonFor, compareAverages, shortSeasonTiebreak } from './ligue1ShortSeason';
import { historicalSerieAMembers, italianCalendar, juventusRuling } from './soccerCareerHistoricalSerieA';
import { matchesSpanishArchive, spanishCalendar } from './soccerCareerSpanishCalendar';
import { historicalLaLigaMembers } from './soccerCareerHistoricalLaLiga';
import { historicalPremierMembers } from './soccerCareerHistoricalPremier';
import { clubKeyOf } from '@/data/clubRivalries';
import { keyedRng } from './keyedRng';
import { addFrenchCards, frenchDisciplineYear, frenchMatchCards, frenchCardTimeline, type FixtureCards, type TeamDiscipline } from './soccerCareerFrenchDiscipline';
import { roundRobinCalendar, tableOrder } from './leagueCore';
import { CHAMPIONSHIP_SCORING_V1, championshipRates } from './soccerCareerChampionshipStrength';
import { goalLambda, LAW, poissonDraw, premierLeagueGoalRates } from './leagueScoreLaw';
import { playedPremierCalendar } from './soccerCareerPlayedLeagueCalendar';
import { validBookManifest, type PlayedBookManifest, type PlayedLeagueBookView } from './soccerCareerPlayedLeagueBook';
import { readPlayedBookProjection } from './soccerCareerPlayedLeagueBookView';
import { PREMIER_CLOCK_V2, playedPremierMatchClock, premierClockBaseline } from './soccerCareerPremierMatchClock';
import {
  playLiveDuels, type EnglishShots, type SpanishShots, type GermanLeagueModel, frenchLeagueModel, type FrenchLeagueModel, italianLeagueModel, type ItalianLeagueModel, type LiveCall, type LiveMatch, type LiveMatchAction, type LivePlay, type LiveSession, type LiveStop,
} from './soccerCareerLiveMatch';
import { premierClubEstimates, premierMatchRates, validPremierStrength, type PremierClubEstimate, type PremierStrength } from './soccerCareerPremierStrength';
import {
  choosePreparedAppearance, PLAYED_LEAGUE_PREPARATION, PLAYER_PREPARATION_ROUNDS, PLAYER_PREPARATION_TRUST_LIMIT,
  type PlayerPreparationChoice, type PlayerPreparationResult,
} from './soccerCareerMatchPreparation';

import { isPlayedLeagueName, formatForSeason, playedMatchdays, type PlayedLeagueName } from './soccerCareerPlayedFormats';
export type { PlayedLeagueName } from './soccerCareerPlayedFormats';
export const PLAYED_PREMIER_SCORING_2026_V1 = 'played-premier-league-scoring-2026-v1';
export const PLAYED_PREMIER_SCORING_2026_V2 = 'played-premier-league-scoring-2026-v2';
export type PlayedLeagueGoalChoice = 'left' | 'centre' | 'right' | 'fast';
export type PlayedLeagueDefenseChoice = 'narrow-angle' | 'guard-cutback' | 'press-carrier' | 'cover-runner' | 'fast';
export type PlayedLeagueChoice = PlayedLeagueGoalChoice;
type Score = [number, number];
type Pair = [number, number];

export interface PlayedLeagueAppearance {
  /** Inclusive entry and exclusive exit. A full match is [1, 91). */
  onAt: number;
  offAt: number;
}

interface PlayedLeagueMember { club: string; strength: number }
interface PlayedLeaguePlayer {
  position: string;
  goalShare: number;
  assistShare: number;
  appearances: readonly (PlayedLeagueAppearance | null)[];
}

export interface PlayedLeagueInput {
  // Presentation only. Keep the score stream and fixture IDs unchanged.
  englishShots?: EnglishShots;
  spanishShots?: SpanishShots;
  spanishDiscipline?: SpanishCardRules;
  // This version controls scoring as well as the event feed.
  germanModel?: GermanLeagueModel;
  frenchModel?: FrenchLeagueModel;
  italianModel?: ItalianLeagueModel;
  italianCalendar?: 'serie-a-v1';
  italianDiscipline?: ItalianCardRules;
  transferredBan?: TransferredBan;
  spanishCalendar?: 'laliga-v1';
  frenchCalendar?: 'ligue-1-v1';
  frenchDiscipline?: 1;
  frenchPlayoff?: FrenchPlayoffVersion;
  germanCalendar?: BundesligaCalendar;
  germanGroupStatus?: GermanGroupStatus;
  germanGroups2023?: 1;
  germanGroupDraw?: 1;
  /** Determined during the season. Never change the edition seed. */
  germanCupMoves?: GermanCupMoves;
  germanEuropeanMove?: true;
  league: PlayedLeagueName;
  year: number;
  club: string;
  members: readonly PlayedLeagueMember[];
  seed: number;
  player: PlayedLeaguePlayer;
  premierClock?: typeof PREMIER_CLOCK_V2;
  championshipScoring?: typeof CHAMPIONSHIP_SCORING_V1;
  scoring?: typeof PLAYED_PREMIER_SCORING_2026_V1 | typeof PLAYED_PREMIER_SCORING_2026_V2;
  book?: PlayedBookManifest;
  strength?: PremierStrength;
}

export interface PlayedLeagueGoalEvent {
  minute: number;
  side: 'home' | 'away';
  credit?: 'player' | 'assist';
}

export interface PlayedLeagueRoundRecord {
  scores: Score[];
  appearance: PlayedLeagueAppearance | null;
  goals: PlayedLeagueGoalEvent[];
  liveCalls?: LiveCall[];
}

export interface PlayedLeagueMoment {
  id: string;
  round: number;
  minute: number;
  opponent: string;
  home: boolean;
  score: Score;
  keeperLean: 'left' | 'right';
}

export interface PlayedLeagueGoalReceipt extends PlayedLeagueMoment {
  choice: PlayedLeagueGoalChoice;
  outcome: 'goal' | 'saved' | 'skipped';
  finalScore: Score;
}

export interface PlayedLeagueDefenseMoment {
  id: string;
  round: number;
  minute: number;
  opponent: string;
  home: boolean;
  score: Score;
  role: 'keeper' | 'defender';
  situation: 'loose-touch' | 'free-runner' | 'recovering-cover' | 'open-channel';
}

export interface PlayedLeagueDefenseReceipt extends PlayedLeagueDefenseMoment {
  choice: PlayedLeagueDefenseChoice;
  outcome: 'stopped' | 'conceded' | 'skipped';
  finalScore: Score;
}

export interface PlayedLeagueTiebreak {
  id: string;
  clubs: string[];
  firstPlace: number;
  lastPlace: number;
}

interface NeutralMatch {
  clubs: Pair;
  score: Score;
  penalties?: Score;
  winner: number;
}

interface TiebreakReceipt {
  id: string;
  order: number[];
  matches: NeutralMatch[];
}

export type PlayedLeaguePreparationChoice = 'retain' | 'release' | 'turn' | 'track-runner' | 'close-carrier' | 'hold-shape' | 'offer-support' | 'clear-danger';
type PreparationRole = 'midfield' | 'fullback' | 'keeper' | 'support';
type PreparationSituation = 'pressure' | 'open-lane' | 'overlap' | 'isolated-carrier' | 'keeper-outlet' | 'keeper-press' | 'cover-space' | 'support-lane';

export interface PlayedLeaguePreparationMoment {
  id: string;
  round: number;
  minute: number;
  role: PreparationRole;
  situation: PreparationSituation;
  choices: readonly PlayedLeaguePreparationChoice[];
}

interface PreparationDecision {
  choice: PlayedLeaguePreparationChoice;
  outcome: 'positive' | 'negative';
}

export interface PlayedLeaguePreparationRound {
  round: number;
  choice: PlayerPreparationChoice;
  selection: PlayerPreparationResult;
  moment?: PlayedLeaguePreparationMoment;
  decision?: PreparationDecision;
}

export interface PlayedLeaguePreparationReceipt extends PlayedLeaguePreparationRound {
  minutes: number;
  trustBefore: number;
  trustAfter: number;
}

interface PlayedLeaguePreparation {
  version: typeof PLAYED_LEAGUE_PREPARATION;
  eligible: [boolean, boolean, boolean];
  rounds: PlayedLeaguePreparationReceipt[];
  current?: PlayedLeaguePreparationRound;
}

export interface PlayedLeaguePreparationView {
  phase: 'choose' | 'moment' | 'ready' | 'complete';
  round: number;
  available: boolean;
  trust: number;
  previousMinutes: number;
  receipts: readonly PlayedLeaguePreparationReceipt[];
  current?: PlayedLeaguePreparationRound;
  last?: PlayedLeaguePreparationReceipt;
}

export interface PlayedLeague extends PlayedLeagueInput {
  // Recorded only on the first club kickoff after a confirmed appearance.
  // Outside the edition seed so no change to the fixture or score draws.
  dutyReturns?: DutyRecovery[];
  dutySeal?: string;
  inPlay?: LiveSession;
  groupPlans?: GroupPlan[];
  groupPlanSeal?: string;
  tiePlans?: TiePlan[];
  tiePlanSeal?: string;
  frenchPlayoffSeal?: string;
  frenchDisciplineSeal?: string;
  spanishShotsSeal?: string;
  spanishDisciplineSeal?: string;
  germanModelSeal?: string;
  frenchModelSeal?: string;
  italianModelSeal?: string;
  italianDisciplineSeal?: string;
  transferBanSeal?: string;
  frenchSurvival?: FrenchPlayoffRun;
  frenchSurvivalSeal?: string;
  germanSurvival?: GermanPlayoffRun;
  germanSurvivalSeal?: string;
  version: 1 | 2;
  edition: string;
  rounds: PlayedLeagueRoundRecord[];
  pending?: { id: string; round: number; kind?: 'defense' };
  receipt?: PlayedLeagueGoalReceipt;
  defenseReceipts?: PlayedLeagueDefenseReceipt[];
  tiebreaks?: TiebreakReceipt[];
  preparation?: PlayedLeaguePreparation;
  bookSeal?: string;
  strengthSeal?: string;
}

export interface PlayedLeagueStanding {
  discipline?: TeamDiscipline;
  pointDeductionDate?: string;
  openingDeduction?: number;
  juventusRuling?: ReturnType<typeof juventusRuling>;
  club: string;
  place: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export interface PlayedLeagueFixture {
  personalDiscipline?: PersonalDiscipline;
  recovery?: DutyRecovery;
  cards?: FixtureCards;
  englishShots?: EnglishShots;
  spanishShots?: SpanishShots;
  germanModel?: GermanLeagueModel;
  frenchModel?: FrenchLeagueModel;
  italianModel?: ItalianLeagueModel;
  /** Before any player action. Home, away. Only projected for the player's fixtures. */
  forecastRates?: readonly [number, number];
  forecastClock?: 'premier-clock-v1' | typeof PREMIER_CLOCK_V2;
  forecastPreparation?: true;
  homeShare?: number;
  id: string;
  round: number;
  home: string;
  away: string;
  homeGoals: number | null;
  awayGoals: number | null;
  date?: string;
  sourceRound?: number;
  rescheduled?: true;
  movedForQualifying?: true;
  movedForGroups?: true;
  movedForPokal?: true;
  appearance?: PlayedLeagueAppearance | null;
  goals?: PlayedLeagueGoalEvent[];
  defense?: PlayedLeagueDefenseReceipt;
  plays?: LivePlay[];
}

export interface PlayedLeagueStats { apps: number; starts: number; goals: number; assists: number; cleanSheets: number }

export interface PlayedLeagueView {
  discipline?: LeagueDiscipline;
  duty?: import('./soccerCareerSeniorWindows').LeagueDuty;
  coppa?: ReturnType<typeof import('./soccerCareerCoppa').coppaBoard>;
  coppaMatch?: import('./soccerCareerCoppaMatch').CoppaView;
  coppaWaiting?: string;
  copa?: import('./soccerCareerCopaCalendar').CopaView;
  qualifier?: {
    path: import('./soccerEuropeanQualifying').LeaguePath;
    leg: number; day: string; afterLeague: number; due: boolean; review?: true; fixture: string;
  };
  groupWindows?: GroupWindow[];
  nextTiePlan?: TieOffer;
  augustRestart?: { fixture: string; stage: 1 | 2 | 3 };
  europeanFinal?: { game: import('./soccerCareerDomesticFinal').NeutralFinal; started: boolean; date: string; venue: string };
  nextGroupPlan?: { game: number; fixture: string; call?: GroupPlan['call'] };
  europeanProgress?: import('./soccerCareerPokalCalendar').EuropeanProgress;
  upcomingPokal?: import('./soccerCareerPokalCalendar').PokalOpening | { round: string; opponent: string; afterLeague: number; window?: string };
  live?: LiveMatch;
  position: string;
  league: PlayedLeagueName;
  year: number;
  club: string;
  roundsPlayed: number;
  totalRounds: number;
  state: 'playing' | 'goal' | 'defense' | 'tiebreak' | 'finished';
  table: PlayedLeagueStanding[];
  rounds: { round: number; matches: PlayedLeagueFixture[] }[];
  nextOwn: PlayedLeagueFixture | null;
  pending: PlayedLeagueMoment | null;
  defensePending: PlayedLeagueDefenseMoment | null;
  defenseReceipts: PlayedLeagueDefenseReceipt[];
  tiebreak: PlayedLeagueTiebreak | null;
  receipt: PlayedLeagueGoalReceipt | null;
  tiebreakResults: { clubs: [string, string]; score: Score; penalties?: Score; winner: string }[];
  stats: PlayedLeagueStats;
  ownPlace: number | null;
  germanPlayoff?: NonNullable<ReturnType<typeof simulateGermanPlayoff>>;
  frenchPlayoff?: NonNullable<ReturnType<typeof simulateFrenchPlayoff>>;
  frenchPlayIns?: ReturnType<typeof frenchPlayIns>;
  hasFrenchPlayoff?: true;
  frenchPlayoffMoved?: true;
  survival?: NonNullable<NonNullable<ReturnType<typeof replaySurvival>>['result']>;
  survivalOffer?: { fixture: string; opponent: string; cupDate?: string };
  betweenLegs?: { opponent: string; firstLeg: readonly [number, number]; returnDate: string; simulated: boolean };
  qualifiedPlaces: number;
  relegationPlaces: number;
  promotionPlaces: number;
  preparation?: PlayedLeaguePreparationView;
  book?: PlayedLeagueBookView;
  clubEstimates?: { own: PremierClubEstimate; opponent?: PremierClubEstimate };
}

const CHANCE_MINUTE = 82;
const KEEPS_SHEETS = new Set(['GK', 'CB', 'LB', 'RB']);
const isInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const isLabel = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 100;
const isClubLabel = (value: unknown): value is string => isLabel(value) && !Object.prototype.hasOwnProperty.call(Object.prototype, value);
const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;
const isChoice = (value: unknown): value is PlayedLeagueGoalChoice =>
  value === 'left' || value === 'centre' || value === 'right' || value === 'fast';
const roundCount = (league: PlayedLeagueInput) => playedMatchdays(league.league, league.year, league.club);
const shortened = (league: PlayedLeague) => league.league === 'Ligue 1' && league.year === 2019 ? shortSeasonFor(league.club) : undefined;
const ownSlot = (league: PlayedLeague) => league.members.findIndex(member => member.club === league.club);
const shortKey = (key: string) => Math.floor(keyedRng(key)() * 0x100000000).toString(36);
const isScore = (value: unknown, max: number = LAW.cap): value is Score =>
  Array.isArray(value) && value.length === 2 && isInteger(value[0], 0, max) && isInteger(value[1], 0, max);
const sameScore = (a: Score, b: Score) => a[0] === b[0] && a[1] === b[1];
const sameAppearance = (a: PlayedLeagueAppearance | null, b: PlayedLeagueAppearance | null) =>
  a === null || b === null ? a === b : a.onAt === b.onAt && a.offAt === b.offAt;

const isPreparationChoice = (value: unknown): value is PlayerPreparationChoice => value === 'train' || value === 'recover';
const isPreparationEligibility = (value: unknown): value is [boolean, boolean, boolean] =>
  Array.isArray(value) && value.length === PLAYER_PREPARATION_ROUNDS && Array.from(value).every(entry => typeof entry === 'boolean');

type PremierCalendar = NonNullable<ReturnType<typeof playedPremierCalendar>>;
const bookCalendars = new WeakMap<PlayedLeagueInput['members'], { year: number; calendar: PremierCalendar | null }>();

function bookCalendar(input: PlayedLeagueInput): PremierCalendar | null {
  const held = bookCalendars.get(input.members);
  if (held?.year === input.year) return held.calendar;
  const calendar = playedPremierCalendar(input.members, input.year);
  bookCalendars.set(input.members, { year: input.year, calendar });
  return calendar;
}

function calendarOf(league: PlayedLeague): readonly Pair[] {
  return (league.book && bookCalendar(league)?.pairs) || roundRobinCalendar(league.members.length);
}

function isAppearance(value: unknown): value is PlayedLeagueAppearance | null {
  if (value === null) return true;
  if (!value || typeof value !== 'object') return false;
  const app = value as Partial<PlayedLeagueAppearance>;
  return isInteger(app.onAt, 1, 90) && isInteger(app.offAt, app.onAt + 1, 91);
}

function validInput(input: PlayedLeagueInput): boolean {
  if (!input || !isPlayedLeagueName(input.league) || !isInteger(input.year,
    input.league === 'Ligue 1' && input.frenchCalendar === 'ligue-1-v1' ? 2003 : 2005, 2200)
    || !isClubLabel(input.club) || !isInteger(input.seed, 0, 0xffffffff)
    || !Array.isArray(input.members) || input.members.length !== formatForSeason(input.league, input.year).clubs) return false;
  if (input.italianModel !== undefined && (input.league !== 'Serie A' || input.italianModel !== italianLeagueModel(input.year))) return false;
  if (input.italianDiscipline !== undefined && (!validItalianRules(input.italianDiscipline, input.league, input.year)
    || (input.league === 'Serie A' && input.italianModel !== italianLeagueModel(input.year)))) return false;
  if (input.frenchModel !== undefined && (input.league !== 'Ligue 1' || input.frenchModel !== frenchLeagueModel(input.year))) return false;
  if (input.germanModel !== undefined && (input.league !== 'Bundesliga' || input.year < 2020 || input.germanModel !== 'bundesliga-1')) return false;
  if (input.spanishShots !== undefined && (input.league !== 'La Liga' || input.year < 2020 || input.spanishShots !== 'laliga-1')) return false;
  if (input.spanishDiscipline !== undefined && (!validSpanishRules(input.spanishDiscipline, input.league, input.year)
    || input.league === 'La Liga' && !input.spanishShots)) return false;
  if (input.englishShots !== undefined && (input.year < 2020 ||
    !(input.league === 'Premier League' && input.englishShots === 'premier-1'
      || input.league === 'Championship' && input.englishShots === 'championship-1'))) return false;
  if (input.premierClock !== undefined && (input.premierClock !== PREMIER_CLOCK_V2 || !input.strength)) return false;
  if (input.championshipScoring !== undefined && (input.championshipScoring !== CHAMPIONSHIP_SCORING_V1
    || input.league !== 'Championship' || input.year < 2026
    || Array.from(input.members).some(m => !m || !isInteger(m.strength, 42, 60)))) return false;
  if (input.scoring !== undefined && (input.league !== 'Premier League'
    || (input.scoring !== PLAYED_PREMIER_SCORING_2026_V1 && input.scoring !== PLAYED_PREMIER_SCORING_2026_V2))) return false;
  if (Array.from(input.members).some(member => !member || !isClubLabel(member.club) || typeof member.strength !== 'number'
    || !Number.isFinite(member.strength) || member.strength < 1 || member.strength > 100)) return false;
  const italian = input.league === 'Serie A' && input.year < 2026;
  if (italian ? input.italianCalendar !== 'serie-a-v1' : input.italianCalendar !== undefined) return false;
  if (input.frenchDiscipline !== undefined && (input.frenchDiscipline !== 1
    || !input.frenchCalendar || !frenchDisciplineYear(input.year))) return false;
  if (input.frenchPlayoff !== undefined && (!input.frenchCalendar
    || input.frenchPlayoff !== frenchPlayoffSeason(input.year)?.version)) return false;
  if (input.frenchCalendar !== undefined && (input.frenchCalendar !== 'ligue-1-v1' || input.league !== 'Ligue 1'
    || !matchesFrenchArchive(input.members, input.year) || !frenchCalendar(input.year, input.club))) return false;
  if (input.spanishCalendar !== undefined && (input.spanishCalendar !== 'laliga-v1' || input.league !== 'La Liga'
    || !matchesSpanishArchive(input.year, input.members) || !spanishCalendar(input.year, input.club))) return false;
  if ((input.germanGroups2023 !== undefined || input.germanGroupDraw !== undefined) && !germanGroupDrawYear(input)) return false;
  if ((input.germanCalendar !== undefined || input.germanGroupStatus !== undefined || input.germanCupMoves !== undefined || input.germanEuropeanMove !== undefined) && !bundesligaCalendar(input)) return false;
  if (input.year < 2026) {
    if (input.book !== undefined || input.strength !== undefined || input.scoring !== undefined) return false;
    const field = input.league === 'Premier League' ? historicalPremierMembers(input.year, input.club)
      : input.league === 'Bundesliga' ? historicalBundesligaMembers(input.year, input.club)
      : input.league === 'Ligue 1' ? historicalLigue1Members(input.year, input.club, input.frenchCalendar === 'ligue-1-v1' ? 'from2003' : false)
      : italian ? historicalSerieAMembers(input.year, input.club)
      : input.league === 'La Liga' ? historicalLaLigaMembers(input.year, input.club) : null;
    if (!field || !field.every((club, i) => input.members[i].club === club)) return false;
  }
  const names = input.members.map(member => clubKeyOf(member.club));
  if (new Set(names).size !== names.length || !names.includes(clubKeyOf(input.club))) return false;
  if (input.book !== undefined && (input.league !== 'Premier League' || !validBookManifest(input.book, input.members.length, input.year)
    || bookCalendar(input)?.schedule !== input.book.schedule)) return false;
  if (input.strength !== undefined && (input.league !== 'Premier League' || input.scoring !== PLAYED_PREMIER_SCORING_2026_V2
    || !validPremierStrength(input.strength))) return false;
  const { player } = input;
  if (input.transferredBan !== undefined && (!validTransferBan(input.transferredBan, input.league, input.year)
    || input.spanishDiscipline?.openingBan || input.italianDiscipline?.openingBan
    || player?.appearances?.[0] !== null)) return false;
  return !!player && isLabel(player.position) && isShare(player.goalShare) && isShare(player.assistShare)
    && Array.isArray(player.appearances) && player.appearances.length === roundCount(input)
    && Array.from(player.appearances).every(isAppearance);
}

function editionOf(input: PlayedLeagueInput): string {
  return 'played-league-1-' + shortKey(JSON.stringify([
    input.league, input.year, input.club, input.seed, input.members.map(m => [m.club, m.strength]),
    input.player.position, input.player.goalShare, input.player.assistShare,
    input.player.appearances.map(app => app && [app.onAt, app.offAt]),
    ...(input.championshipScoring ? [input.championshipScoring] : []),
    ...(input.scoring ? [input.scoring] : []),
    ...(input.italianCalendar ? [input.italianCalendar] : []),
    ...(input.spanishCalendar ? [input.spanishCalendar] : []),
    ...(input.frenchCalendar ? [input.frenchCalendar] : []),
    ...(input.germanCalendar ? [input.germanCalendar] : []),
    // A qualifier can change the December calendar without reseeding
    // league results and the cup bracket already played in August.
    ...(input.germanGroupStatus ? ['autumn-1', input.germanCalendar === 'bundesliga-qualifying-v1' ? 'path' : input.germanGroupStatus] : []),
  ]));
}

// Bind the clock to the saved rules, outside editionOf so a change in second-half
// pressure cannot reshuffle the schedule, first half or the player's availability.
function strengthSeal(edition: string, input: PlayedLeagueInput) {
  return input.strength ? shortKey(JSON.stringify([
    edition, input.strength, ...(input.premierClock ? [input.premierClock] : []),
  ])) : undefined;
}

export function openPlayedLeague(input: PlayedLeagueInput, defendBreaks = false, eligibleFirstThree?: readonly boolean[]): PlayedLeague | null {
  if (!validInput(input)) return null;
  let preparation: PlayedLeaguePreparation | undefined;
  if (input.year < 2026 && eligibleFirstThree !== undefined) return null;
  if (input.league === 'Premier League' && eligibleFirstThree !== undefined) {
    if (!isPreparationEligibility(eligibleFirstThree) || (input.transferredBan && eligibleFirstThree[0])) return null;
    preparation = { version: PLAYED_LEAGUE_PREPARATION, eligible: [...eligibleFirstThree], rounds: [] };
  }
  const opened: PlayedLeagueInput = {
    league: input.league, year: input.year, seed: input.seed,
    club: input.members.find(member => clubKeyOf(member.club) === clubKeyOf(input.club))!.club,
    members: input.members.map(({ club, strength }) => ({ club, strength })),
    player: { ...input.player, appearances: input.player.appearances.map(app => app && { onAt: app.onAt, offAt: app.offAt }) },
    ...(input.englishShots && { englishShots: input.englishShots }),
    ...(input.italianModel && { italianModel: input.italianModel }),
    ...(input.italianDiscipline && { italianDiscipline: { ...input.italianDiscipline } }),
    ...(input.transferredBan && { transferredBan: { ...input.transferredBan } }),
    ...(input.frenchModel && { frenchModel: input.frenchModel }),
    ...(input.germanModel && { germanModel: input.germanModel }),
    ...(input.spanishShots && { spanishShots: input.spanishShots }),
    ...(input.spanishDiscipline && { spanishDiscipline: { ...input.spanishDiscipline } }),
    ...(input.premierClock && { premierClock: input.premierClock }),
    ...(input.championshipScoring && { championshipScoring: input.championshipScoring }),
    ...(input.scoring ? { scoring: input.scoring } : {}),
    ...(input.italianCalendar && { italianCalendar: input.italianCalendar }),
    ...(input.spanishCalendar && { spanishCalendar: input.spanishCalendar }),
    ...(input.frenchCalendar && { frenchCalendar: input.frenchCalendar }),
    ...(input.frenchPlayoff && { frenchPlayoff: input.frenchPlayoff }),
    ...(input.frenchDiscipline && { frenchDiscipline: input.frenchDiscipline }),
    ...(input.germanCalendar ? { germanCalendar: input.germanCalendar } : {}),
    ...(input.germanCupMoves ? { germanCupMoves: input.germanCupMoves } : {}),
    ...(input.germanEuropeanMove && { germanEuropeanMove: true as const }),
    ...(input.germanGroupStatus ? { germanGroupStatus: input.germanGroupStatus } : {}),
    ...(input.germanGroups2023 && { germanGroups2023: input.germanGroups2023 }),
    ...(input.germanGroupDraw && { germanGroupDraw: input.germanGroupDraw }),
    ...(input.book ? { book: structuredClone(input.book) } : {}),
    ...(input.strength ? { strength: structuredClone(input.strength) } : {}),
  };
  const edition = editionOf(opened);
  return { version: defendBreaks && KEEPS_SHEETS.has(opened.player.position) ? 2 : 1, edition, ...opened, rounds: [],
    // Keep shot presentation outside editionOf. The edition also seeds the fixtures and goals.
    // Keep the fixture and cup draw streams identical. Bind the scoring model separately.
    ...(opened.italianModel && { italianModelSeal: shortKey(edition + '|' + opened.italianModel) }),
    ...(opened.italianDiscipline && { italianDisciplineSeal: shortKey(edition + '|' + italianRulesKey(opened.italianDiscipline)) }),
    ...(opened.transferredBan && { transferBanSeal: shortKey(edition + '|' + transferBanKey(opened.transferredBan)) }),
    ...(opened.frenchModel && { frenchModelSeal: shortKey(edition + '|' + opened.frenchModel) }),
    ...(opened.germanModel && { germanModelSeal: shortKey(edition + '|' + opened.germanModel) }),
    ...(opened.spanishShots && { spanishShotsSeal: shortKey(edition + '|' + opened.spanishShots) }),
    ...(opened.spanishDiscipline && { spanishDisciplineSeal: shortKey(edition + '|' + spanishRulesKey(opened.spanishDiscipline)) }),
    // Opt into the playoff without reseeding league matches or the cup draw.
    ...(opened.frenchDiscipline && { frenchDisciplineSeal: shortKey(edition + '|lfp-cards-1') }),
    ...(opened.frenchPlayoff && { frenchPlayoffSeal: shortKey(edition + opened.frenchPlayoff) }),
    ...(opened.book ? { bookSeal: shortKey(JSON.stringify(opened.book)) } : {}),
    ...(opened.strength ? { strengthSeal: strengthSeal(edition, opened) } : {}),
    ...(preparation ? { preparation } : {}) };
}

function roundAt(league: PlayedLeague, round: number, calendar?: readonly Pair[]): Pair[] {
  const short = shortened(league);
  if (short) return short[round - 1]?.map(game => game.pair) ?? [];
  if (league.italianCalendar) return italianCalendar(league.year, league.club)![round - 1].map(game => game.pair);
  if (league.spanishCalendar) return spanishCalendar(league.year, league.club)![round - 1].map(game => game.pair);
  if (league.frenchCalendar) return frenchCalendar(league.year, league.club)![round - 1].map(game => game.pair);
  if (league.germanCalendar) return bundesligaCalendar(league)!.matches[round - 1].map(game => game.pair);
  const width = league.members.length / 2;
  // Dated seasons already supplied their fixtures. Build a fallback only when needed.
  return (calendar ?? calendarOf(league)).slice((round - 1) * width, round * width);
}

export function playedLeagueRates(league: PlayedLeague, pair: Pair, neutral = false): [number, number] {
  const edge = league.members[pair[0]].strength - league.members[pair[1]].strength;
  if (league.italianModel) {
    const early = league.italianModel === 'serie-a-early-v1';
    const home = early ? 1.56 : 1.37;
    const away = early ? 1.39 : 1.17;
    const average = (home + away) / 2;
    return [goalLambda(edge, (neutral ? average : home) - LAW.base),
      goalLambda(-edge, (neutral ? average : away) - LAW.base)];
  }
  if (league.frenchModel) {
    // Full matches, 2020-22 and 2023-25. Keep the total rate on neutral ground.
    const smallerField = league.frenchModel === 'ligue1-18-v1';
    const home = smallerField ? 1.55 : 1.49;
    const away = smallerField ? 1.29 : 1.30;
    const average = (home + away) / 2;
    return [goalLambda(edge, (neutral ? average : home) - LAW.base),
      goalLambda(-edge, (neutral ? average : away) - LAW.base)];
  }
  if (league.germanModel) {
    // A full Bundesliga match averages about 1.75 home goals and 1.40 away.
    // Keep the same rating slope, cap and combined rate on neutral ground.
    const venue = neutral ? 0 : .175;
    return [goalLambda(edge, 1.575 + venue - LAW.base), goalLambda(-edge, 1.575 - venue - LAW.base)];
  }
  if (league.championshipScoring) return championshipRates(edge, neutral);
  const homeBoost = neutral ? 0 : LAW.home;
  const awayBoost = neutral ? 0 : LAW.away;
  return league.strength ? premierMatchRates(league.strength, pair[0], pair[1], neutral) : league.scoring
    ? premierLeagueGoalRates(edge, homeBoost, awayBoost)
    : [goalLambda(edge, homeBoost), goalLambda(-edge, awayBoost)];
}

function drawScore(league: PlayedLeague, pair: Pair, rng: () => number, neutral = false, span = 1): Score {
  const [homeRate, awayRate] = playedLeagueRates(league, pair, neutral);
  return [poissonDraw(homeRate * span, rng), poissonDraw(awayRate * span, rng)];
}

function drawMatchClock(league: PlayedLeague, pair: Pair, round: number, index: number) {
  const key = `${league.edition}|week|${round}|${index}`;
  return playedPremierMatchClock(
    league.members[pair[0]].strength, league.members[pair[1]].strength,
    keyedRng(key), keyedRng(key + '|minutes'),
    league.strength ? premierMatchRates(league.strength, pair[0], pair[1]) : undefined,
    league.premierClock,
  );
}

function dutySeal(edition: string, reports: DutyRecovery[]) {
  return shortKey(JSON.stringify(['national-return-1', edition, reports]));
}

export function recordDutyReturn(league: PlayedLeague, trip: DutyTrip): PlayedLeague {
  if (league.inPlay || league.pending || !trip || trip.round !== league.rounds.length + 1
    || league.dutyReturns?.some(row => row.round === trip.round)) return league;
  const report = dutyRecovery(league, trip);
  if (!report) return league;
  const dutyReturns = [...(league.dutyReturns ?? []), report];
  return { ...league, dutyReturns, dutySeal: dutySeal(league.edition, dutyReturns) };
}

function validDutyReturns(league: PlayedLeague) {
  const records = league.dutyReturns;
  if (records === undefined) return league.dutySeal === undefined;
  if (!Array.isArray(records) || !records.length || records.length > 2) return false;
  let previous = 0;
  for (const record of records) {
    const replay = dutyRecovery(league, record);
    if (!replay || record.round <= previous || record.round > league.rounds.length + 1
      || replay.minutes !== record.minutes || replay.planned !== record.planned
      || replay.clearDays !== record.clearDays || replay.trips !== record.trips) return false;
    previous = record.round;
  }
  return dutySeal(league.edition, records) === league.dutySeal;
}

export function leagueCardPlan(league: PlayedLeague) {
  return league.italianDiscipline ? italianCardPlan(league) : spanishCardPlan(league);
}

// Outside a league with its own card draw, report the transferred ban
// and return without inventing any other disciplinary record.
function transferReport(league: PlayedLeague, round: number): PersonalDiscipline | undefined {
  const ban = league.transferredBan;
  if (!ban || round > 2) return;
  return round === 1
    ? { cards: [], yellowsBefore: 0, suspended: ban.reason, transferredFrom: ban.origin }
    : { cards: [], yellowsBefore: 0, back: true };
}

export function leagueDiscipline(league: PlayedLeague) {
  if (!league.italianDiscipline) return completedDiscipline(league);
  return italianCardPlan(league)?.[league.rounds.length - 1]?.after ?? italianOpening(league.year);
}

function drawRound(league: PlayedLeague, round: number, fixtures = roundAt(league, round)): PlayedLeagueRoundRecord {
  const mine = ownSlot(league);
  const ownIndex = fixtures.findIndex(pair => pair.includes(mine));
  const ownHome = fixtures[ownIndex][0] === mine;
  const original = league.player.appearances[round - 1];
  const conduct = leagueCardPlan(league)?.[round - 1];
  const appearance = conduct ? conduct.appearance : returnAppearance(league, round);
  const rng = keyedRng(`${league.edition}|timeline|${round}`);
  const goalEvent = (minute: number, side: PlayedLeagueGoalEvent['side']): PlayedLeagueGoalEvent => {
    if ((side === 'home') === ownHome && original && minute >= original.onAt && minute < original.offAt) {
      // Keep the timeline draws even after a substitution. Only an on-pitch
      // player can take credit, and later goals keep their original minutes.
      const credit = league.player.position !== 'GK' && rng() < league.player.goalShare ? 'player'
        : rng() < league.player.assistShare ? 'assist' : undefined;
      if (credit && appearance && minute < appearance.offAt) return { minute, side, credit };
    }
    return { minute, side };
  };
  if (league.scoring === PLAYED_PREMIER_SCORING_2026_V2) {
    const matches = fixtures.map((pair, index) => drawMatchClock(league, pair, round, index));
    return {
      scores: matches.map(match => match.score), appearance: appearance && { ...appearance },
      goals: matches[ownIndex].goals.map(({ minute, side }) => goalEvent(minute, side)),
    };
  }
  const scores = fixtures.map((pair, index) => drawScore(league, pair, keyedRng(`${league.edition}|week|${round}|${index}`)));
  const goals: PlayedLeagueGoalEvent[] = [];
  const sides = ['home', 'away'] as const;
  for (const [index, side] of sides.entries()) {
    for (let i = 0; i < scores[ownIndex][index]; i++) {
      goals.push(goalEvent(1 + Math.floor(rng() * 90), side));
    }
  }
  return { scores, appearance: appearance && { ...appearance }, goals: goals.sort((a, b) => a.minute - b.minute) };
}


const PREPARATION_CUES: Record<PreparationRole, {
  situations: readonly [PreparationSituation, PreparationSituation];
  choices: readonly PlayedLeaguePreparationChoice[];
}> = {
  midfield: { situations: ['pressure', 'open-lane'], choices: ['retain', 'release', 'turn'] },
  fullback: { situations: ['overlap', 'isolated-carrier'], choices: ['track-runner', 'close-carrier'] },
  keeper: { situations: ['keeper-outlet', 'keeper-press'], choices: ['release', 'clear-danger'] },
  support: { situations: ['cover-space', 'support-lane'], choices: ['hold-shape', 'offer-support'] },
};

const POSITIVE_PREPARATION_CHOICES: Record<PreparationSituation, readonly PlayedLeaguePreparationChoice[]> = {
  pressure: ['retain', 'release'],
  'open-lane': ['turn'],
  overlap: ['track-runner'],
  'isolated-carrier': ['close-carrier'],
  'keeper-outlet': ['release'],
  'keeper-press': ['clear-danger'],
  'cover-space': ['hold-shape'],
  'support-lane': ['offer-support'],
};

function drawPreparation(league: PlayedLeague, round: number, available: boolean, choice: PlayerPreparationChoice,
  previous?: PlayedLeaguePreparationReceipt): PlayedLeaguePreparationRound {
  const appearance = league.player.appearances[round - 1];
  const baseline = appearance ? (appearance.onAt === 1 ? 'starter' : 'bench') : 'out';
  const key = `${league.edition}|preparation|${round}`;
  const selection = choosePreparedAppearance({
    round, available, position: league.player.position, baseline, choice,
    trust: previous?.trustAfter ?? 0, previousMinutes: previous?.minutes ?? 0,
    selectionDraw: keyedRng(key + '|selection')(), cameoDraw: keyedRng(key + '|cameo')(),
  });
  // A recorded early exit still applies after the coach changes the pre-match role.
  if (appearance && selection.appearance && appearance.offAt < selection.appearance.offAt) {
    selection.appearance = selection.appearance.onAt < appearance.offAt
      ? { onAt: selection.appearance.onAt, offAt: appearance.offAt } : null;
  }
  const played = selection.appearance;
  if (!played) return { round, choice, selection };
  const role = league.player.position === 'GK' ? 'keeper'
    : ['CM', 'CDM', 'CAM', 'AM'].includes(league.player.position) ? 'midfield'
    : ['LB', 'RB', 'LWB', 'RWB'].includes(league.player.position) ? 'fullback' : 'support';
  const { situations, choices } = PREPARATION_CUES[role];
  const random = keyedRng(key + '|role-cue');
  return {
    round, choice, selection,
    moment: {
      id: `${league.edition}-preparation-${round}-${choice}-${played.onAt}-${played.offAt}`,
      round, minute: played.onAt + Math.floor(random() * (played.offAt - played.onAt)),
      role, situation: situations[random() < 0.5 ? 0 : 1], choices: [...choices],
    },
  };
}

function preparationDecision(moment: PlayedLeaguePreparationMoment | undefined, choice: PlayedLeaguePreparationChoice): PreparationDecision | null {
  if (!moment?.choices.includes(choice)) return null;
  return { choice, outcome: POSITIVE_PREPARATION_CHOICES[moment.situation].includes(choice) ? 'positive' : 'negative' };
}

function preparationReceipt(current: PlayedLeaguePreparationRound, previous?: PlayedLeaguePreparationReceipt): PlayedLeaguePreparationReceipt {
  const { appearance } = current.selection;
  const trustBefore = previous?.trustAfter ?? 0;
  const swing = current.decision ? (current.decision.outcome === 'positive' ? 1 : -1) : 0;
  const trustAfter = Math.max(-PLAYER_PREPARATION_TRUST_LIMIT, Math.min(PLAYER_PREPARATION_TRUST_LIMIT, trustBefore + swing));
  return { ...current, minutes: appearance ? appearance.offAt - appearance.onAt : 0, trustBefore, trustAfter };
}

function drawPreparedRound(league: PlayedLeague, brief: PlayedLeaguePreparationRound, fixtures = roundAt(league, brief.round)): PlayedLeagueRoundRecord {
  const original = drawRound(league, brief.round, fixtures);
  const appearance = brief.selection.appearance;
  const mine = ownSlot(league);
  const ownHome = fixtures.find(pair => pair.includes(mine))?.[0] === mine;
  // Preserve the legacy score and event minutes. The changed minutes only govern the player's credit.
  const goals = original.goals.map(({ minute, side }, index): PlayedLeagueGoalEvent => {
    if ((side === 'home') !== ownHome || !appearance || minute < appearance.onAt || minute >= appearance.offAt) return { minute, side };
    const random = keyedRng(`${league.edition}|preparation-credit|${brief.round}|${index}`);
    if (league.player.position !== 'GK' && random() < league.player.goalShare) return { minute, side, credit: 'player' };
    return random() < league.player.assistShare ? { minute, side, credit: 'assist' } : { minute, side };
  });
  return { scores: original.scores, appearance: appearance && { ...appearance }, goals };
}

function preparationView(league: PlayedLeague): PlayedLeaguePreparationView | undefined {
  const chapter = league.preparation;
  if (!chapter) return undefined;
  const last = chapter.rounds.at(-1);
  const complete = chapter.rounds.length === PLAYER_PREPARATION_ROUNDS;
  const round = complete ? PLAYER_PREPARATION_ROUNDS : chapter.rounds.length + 1;
  const current = chapter.current;
  let phase: PlayedLeaguePreparationView['phase'] = complete ? 'complete' : 'choose';
  if (current) phase = current.moment && !current.decision ? 'moment' : 'ready';
  return { phase, round, available: chapter.eligible[round - 1], trust: last?.trustAfter ?? 0, previousMinutes: last?.minutes ?? 0,
    receipts: chapter.rounds,
    ...(current ? { current } : {}), ...(last ? { last } : {}) };
}

function possibleMoment(league: PlayedLeague, round: number, row = drawRound(league, round)): PlayedLeagueMoment | null {
  if (round < roundCount(league) - 4 || league.player.position === 'GK' || !row.appearance
    || row.appearance.onAt > CHANCE_MINUTE || row.appearance.offAt <= CHANCE_MINUTE || row.goals.some(g => g.minute >= CHANCE_MINUTE)) return null;
  const mine = ownSlot(league);
  const fixtures = roundAt(league, round);
  const index = fixtures.findIndex(pair => pair.includes(mine));
  const pair = fixtures[index];
  const home = pair[0] === mine;
  const [us, them] = home ? row.scores[index] : [row.scores[index][1], row.scores[index][0]];
  if (us > them || them - us > 1 || us >= LAW.cap) return null;
  const id = `${league.edition}-goal-${round}`;
  return {
    id, round, minute: CHANCE_MINUTE, opponent: league.members[home ? pair[1] : pair[0]].club, home, score: [us, them],
    keeperLean: keyedRng(id + '|tendency')() < 0.5 ? 'left' : 'right',
  };
}

function resolveMoment(league: PlayedLeague, moment: PlayedLeagueMoment, choice: PlayedLeagueGoalChoice) {
  const reaction = keyedRng(moment.id + '|keeper')();
  const dive = reaction < 0.60 ? moment.keeperLean
    : reaction < 0.78 ? 'centre' : moment.keeperLean === 'left' ? 'right' : 'left';
  const scored = choice !== 'fast' && keyedRng(moment.id + '|strike')() < (choice === dive ? 0.40 : choice === 'centre' ? 0.65 : 0.85);
  const row = drawRound(league, moment.round);
  if (scored) {
    const index = roundAt(league, moment.round).findIndex(pair => pair.includes(ownSlot(league)));
    row.scores[index][moment.home ? 0 : 1]++;
    row.goals.push({ minute: moment.minute, side: moment.home ? 'home' : 'away', credit: 'player' });
  }
  const receipt: PlayedLeagueGoalReceipt = {
    ...moment, choice, outcome: choice === 'fast' ? 'skipped' : scored ? 'goal' : 'saved',
    finalScore: [moment.score[0] + Number(scored), moment.score[1]],
  };
  return { row, receipt };
}

// Each third offers the first close, on-pitch concession after the hour.
// The closing five matchdays keep their existing late shooting chance.
function defenseWindow(league: PlayedLeague, round: number): number {
  return Math.floor((round - 1) * 3 / (roundCount(league) - 5));
}

function defensiveBreak(league: PlayedLeague, round: number, row = drawRound(league, round)) {
  if (league.version !== 2 || defenseWindow(league, round) >= 3 || !row.appearance) return null;
  const { index, home } = ownFixture(league, round);
  const fixture = roundAt(league, round)[index];
  const score: Score = [0, 0];
  for (const [goalIndex, goal] of row.goals.entries()) {
    const ours = (goal.side === 'home') === home;
    if (!ours && goal.minute >= 60 && goal.minute >= row.appearance.onAt && goal.minute < row.appearance.offAt
      && score[0] >= score[1] && score[0] <= score[1] + 1) {
      const id = `${league.edition}-break-${round}-${goalIndex}`;
      const situations = ['loose-touch', 'free-runner', 'recovering-cover', 'open-channel'] as const;
      const firstShape = Math.floor(keyedRng(league.edition + '|break-shapes')() * situations.length);
      const moment: PlayedLeagueDefenseMoment = {
        id, round, minute: goal.minute, opponent: league.members[fixture[home ? 1 : 0]].club, home, score,
        role: league.player.position === 'GK' ? 'keeper' : 'defender',
        situation: situations[(firstShape + defenseWindow(league, round)) % situations.length],
      };
      return { moment, goalIndex, matchIndex: index, row };
    }
    score[ours ? 0 : 1]++;
  }
  return null;
}

function resolveBreak(attack: NonNullable<ReturnType<typeof defensiveBreak>>, choice: PlayedLeagueDefenseChoice) {
  const { moment, row, goalIndex, matchIndex } = attack;
  const confront = moment.role === 'keeper' ? 'narrow-angle' : 'press-carrier';
  const protect = moment.role === 'keeper' ? 'guard-cutback' : 'cover-runner';
  if (choice !== confront && choice !== protect && choice !== 'fast') return null;
  const favored = moment.situation === 'loose-touch' || moment.situation === 'recovering-cover' ? confront : protect;
  const stopped = choice !== 'fast' && keyedRng(moment.id + '|intervention')() < (choice === favored ? 0.8 : 0.3);
  if (stopped) {
    row.scores[matchIndex][moment.home ? 1 : 0]--;
    row.goals.splice(goalIndex, 1);
  }
  const [h, a] = row.scores[matchIndex];
  const receipt: PlayedLeagueDefenseReceipt = { ...moment, choice, outcome: choice === 'fast' ? 'skipped' : stopped ? 'stopped' : 'conceded',
    finalScore: moment.home ? [h, a] : [a, h] };
  return { row, receipt };
}

interface TableLine { slot: number; pts: number; gf: number; ga: number; w: number; d: number; l: number; awayGoals: number }
interface MatchResult { pair: Pair; score: Score; awayAward?: boolean }
interface TieGroup extends PlayedLeagueTiebreak { slots: number[] }

function blankLine(slot: number): TableLine { return { slot, pts: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0, awayGoals: 0 }; }

function addMatch(table: Map<number, TableLine>, { pair: [home, away], score: [h, a], awayAward }: MatchResult) {
  const host = table.get(home);
  const visitor = table.get(away);
  if (!host || !visitor) return;
  host.gf += h;
  host.ga += a;
  visitor.gf += a;
  visitor.ga += h;
  visitor.awayGoals += a;
  if (h === a && !awayAward) {
    host.pts++;
    host.d++;
    visitor.pts++;
    visitor.d++;
  } else {
    const [winner, loser] = h > a ? [host, visitor] : [visitor, host];
    winner.pts += 3;
    winner.w++;
    loser.l++;
  }
}

function groupEquals<T>(sorted: T[], compare: (first: T, second: T) => number): T[][] {
  const groups: T[][] = [];
  for (const item of sorted) {
    const last = groups[groups.length - 1];
    if (last && compare(last[0], item) === 0) last.push(item);
    else groups.push([item]);
  }
  return groups;
}

function shootout(rng: () => number): Score {
  const score: Score = [0, 0];
  for (let kick = 0; kick < 10; kick++) {
    if (rng() < 0.75) score[kick % 2]++;
    const homeRemaining = 5 - Math.ceil((kick + 1) / 2);
    const awayRemaining = 5 - Math.floor((kick + 1) / 2);
    if (score[0] - score[1] > awayRemaining || score[1] - score[0] > homeRemaining) return score;
  }
  for (let pair = 0; score[0] === score[1]; pair++) {
    if (pair === 24) {
      score[rng() < 0.5 ? 0 : 1]++;
      break;
    }
    if (rng() < 0.75) score[0]++;
    if (rng() < 0.75) score[1]++;
  }
  return score;
}

function neutralMatch(league: PlayedLeague, id: string, pair: Pair): NeutralMatch {
  const rng = keyedRng(`${id}|${pair[0]}|${pair[1]}`);
  const score = drawScore(league, pair, rng, true);
  if (score[0] === score[1]) {
    const extra = drawScore(league, pair, rng, true, 1 / 3);
    score[0] += extra[0];
    score[1] += extra[1];
  }
  const penalties = score[0] === score[1] ? shootout(rng) : undefined;
  const decision = penalties ?? score;
  return { clubs: pair, score, ...(penalties ? { penalties } : {}), winner: pair[decision[0] > decision[1] ? 0 : 1] };
}

function playNeutralTiebreak(league: PlayedLeague, group: TieGroup): TiebreakReceipt {
  const rng = keyedRng(group.id + '|draw');
  const draw = group.slots.map(slot => ({ slot, seed: rng() })).sort((a, b) => a.seed - b.seed).map(({ slot }) => slot);
  const order = [draw[0]];
  const matches: NeutralMatch[] = [];
  // The neutral draw also supports a rare unresolved group of more than two clubs.
  for (const challenger of draw.slice(1)) {
    let position = 0;
    for (; position < order.length; position++) {
      const result = neutralMatch(league, group.id, [challenger, order[position]]);
      matches.push(result);
      if (result.winner === challenger) break;
    }
    order.splice(position, 0, challenger);
  }
  return { id: group.id, order, matches };
}

function spanishGroups(group: TableLine[], matches: MatchResult[]): TableLine[][] {
  const scores = new Map(matches.map(({ pair, score }) => [pair.join('|'), score]));
  return spanishHeadToHead(group, (home, away) => scores.get(home.slot + '|' + away.slot));
}

function rankLeague(league: PlayedLeague, award?: Pair) {
  const calendar = calendarOf(league);
  const finished = league.rounds.length === roundCount(league);
  const format = formatForSeason(league.league, league.year);
  const matches: MatchResult[] = league.rounds.flatMap((row, index) =>
    roundAt(league, index + 1, calendar).map((pair, match) => ({ pair, score: row.scores[match] })));
  if (award) {
    const game = matches.find(({ pair }) => pair[0] === award[0] && pair[1] === award[1]);
    if (game) game.awayAward = true;
  }
  const table = new Map(league.members.map((_, slot) => [slot, blankLine(slot)]));
  const discipline: TeamDiscipline[] | undefined = league.frenchDiscipline
    ? league.members.map(() => ({ yellow: 0, red: 0, points: 0 })) : undefined;
  const cards = discipline ? new Map<number, FixtureCards>() : undefined;
  for (const match of matches) {
    addMatch(table, match);
    if (cards && discipline && frenchDisciplineYear(league.year)) {
      const [home, away] = match.pair;
      const draw = frenchMatchCards(league.year, league.seed, home, away);
      cards.set(home * league.members.length + away, draw);
      addFrenchCards(discipline[home], draw.home);
      addFrenchCards(discipline[away], draw.away);
    }
  }
  // Use the last completed date, not the next kickoff or original matchday.
  // Move the points before ranking. Head-to-head records keep every result.
  const deductions = new Map<number, Pick<PlayedLeagueStanding, 'pointDeductionDate' | 'openingDeduction' | 'juventusRuling'>>();
  if (league.frenchCalendar) {
    const through = frenchCalendar(league.year, league.club)![league.rounds.length - 1]?.at(-1)?.date;
    for (const line of table.values()) {
      const ruling = frenchDeduction(league.year, league.members[line.slot].club, through);
      if (!ruling) continue;
      deductions.set(line.slot, { pointDeductionDate: ruling.date, ...(ruling.opening && { openingDeduction: ruling.points }) });
      line.pts -= ruling.points;
    }
  }
  if (league.italianModel && league.italianCalendar && league.year === 2022) {
    const through = italianCalendar(league.year, league.club)![league.rounds.length - 1]?.at(-1)?.date;
    const ruling = juventusRuling(league.year, through);
    if (ruling) {
      const slot = league.members.findIndex(member => member.club === 'Juventus');
      const line = table.get(slot);
      if (line) {
        line.pts -= ruling.points;
        deductions.set(slot, { juventusRuling: ruling });
      }
    }
  }
  // Only apply head-to-head rules after every return fixture has been played.
  // Until then keep the provisional table ordered on overall results.
  const points = (a: TableLine, b: TableLine) => b.pts - a.pts;
  const difference = (a: TableLine, b: TableLine) => b.gf - b.ga - (a.gf - a.ga);
  const short = finished && shortened(league);
  // 2009/10 uses the matching ranking order in the surrounding editions.
  // LFP articles 307 (2006/07, 2007/08, 2008/09 and 2010/11), 510 (2011/12 through 2015/16) and 504 ter (2016/17). Compare overall goals
  // before comparing goal difference in the remaining clubs' meetings.
  // Guingamp finished above Le Mans on goals scored in 2003/04 even
  // though Le Mans won their meetings. That season has no card feed.
  const oldFrance = league.frenchCalendar && (league.year === 2003 || frenchDisciplineYear(league.year));
  const firstPass: (a: TableLine, b: TableLine) => number = !finished || oldFrance ? tableOrder
    : short ? compareAverages
    : format.ranking === 'spanish' || format.ranking === 'italian' ? points
      : format.ranking === 'french' ? (a: TableLine, b: TableLine) => points(a, b) || difference(a, b)
        : tableOrder;
  const groups = groupEquals([...table.values()].sort(firstPass), firstPass);
  const ties: TieGroup[] = [];
  const standings: PlayedLeagueStanding[] = [];
  const addRows = (separated: TableLine[], place: number) => {
    for (const line of separated) {
      standings.push({
        club: league.members[line.slot].club, place, played: line.w + line.d + line.l, wins: line.w, draws: line.d, losses: line.l,
        goalsFor: line.gf, goalsAgainst: line.ga, goalDifference: line.gf - line.ga, points: line.pts,
        ...(discipline && { discipline: discipline[line.slot] }),
        ...deductions.get(line.slot),
      });
    }
  };
  const boundaries = league.frenchPlayoff ? [...format.cutoffs, frenchPlayoffSeason(league.year)!.place - 1] : format.cutoffs;
  const isMaterial = (offset: number, length: number) => boundaries.some(cutoff => offset < cutoff && cutoff < offset + length);
  for (const group of groups) {
    const offset = standings.length;
    const relevant = isMaterial(offset, group.length);
    if (group.length < 2 || !finished || (!relevant && league.league === 'Premier League')) {
      addRows(group, offset + 1);
      continue;
    }
    if (short) {
      const scores = new Map(matches.map(({ pair, score }) => [pair.join('|'), score]));
      const compare = shortSeasonTiebreak(group, (a, b) => scores.get(a.slot + '|' + b.slot));
      // The competition ended in March. No extra match takes place.
      for (const level of groupEquals(group.sort(compare), compare)) addRows(level, standings.length + 1);
      continue;
    }
    const h2h = new Map(group.map(line => [line.slot, blankLine(line.slot)]));
    for (const match of matches) addMatch(h2h, match);
    const compare = (a: TableLine, b: TableLine) => {
      const first = h2h.get(a.slot)!;
      const second = h2h.get(b.slot)!;
      const headToHead = points(first, second) || difference(first, second);
      if (format.ranking === 'spanish' || format.ranking === 'italian') return headToHead || tableOrder(a, b);
      if (league.league === 'Bundesliga' && league.year < 2026) {
        return difference(first, second) || second.awayGoals - first.awayGoals || b.awayGoals - a.awayGoals;
      }
      if (format.ranking === 'german') return headToHead || second.awayGoals - first.awayGoals || b.awayGoals - a.awayGoals;
      if (oldFrance) return difference(first, second);
      if (format.ranking === 'french') return headToHead || second.gf - first.gf
        || second.awayGoals - first.awayGoals || b.gf - a.gf || b.awayGoals - a.awayGoals;
      // Head-to-head points and then away goals first applied in 2019-20.
      if (league.league === 'Premier League' && league.year < 2019) return 0;
      return league.league === 'Premier League' ? second.pts - first.pts || second.awayGoals - first.awayGoals
        : tableOrder(first, second) || b.w - a.w || b.awayGoals - a.awayGoals;
    };
    const sorted = group.sort(compare);
    let unresolved = league.league === 'La Liga' && league.year < 2026
      ? spanishGroups(group, matches) : groupEquals(sorted, compare);
    // Only the clubs still level after the head-to-head comparison go
    // to fair play. Their cards count across the full league season.
    if (discipline) {
      const fewerCards = (a: TableLine, b: TableLine) => discipline[a.slot].points - discipline[b.slot].points;
      unresolved = unresolved.flatMap(level => {
        if (level.length < 2) return [level];
        const id = level[0].slot;
        for (const { slot } of level) discipline[slot].tiedGroup = id;
        return groupEquals(level.sort(fewerCards), fewerCards);
      });
    }
    // In Serie A points alone can trigger the title or survival playoff.
    // Mini-table order picks the two sides if several clubs are level.
    if (league.league === 'Serie A' && league.year >= 2022) {
      const survival = format.clubs - format.relegationPlaces;
      const boundary = offset === 0 ? 1 : survival - offset;
      if (boundary > 0 && boundary < sorted.length) {
        unresolved = [
          ...groupEquals(sorted.slice(0, boundary - 1), compare),
          sorted.slice(boundary - 1, boundary + 1),
          ...groupEquals(sorted.slice(boundary + 1), compare),
        ];
      }
    }
    for (const stillLevel of unresolved) {
      const start = standings.length;
      if (!isMaterial(start, stillLevel.length)) {
        addRows(stillLevel, start + 1);
        continue;
      }
      const slots = stillLevel.map(line => line.slot).sort((a, b) => a - b);
      const id = `${league.edition}-neutral-${start + 1}-${slots.join('-')}`;
      ties.push({ id, slots, clubs: slots.map(slot => league.members[slot].club), firstPlace: start + 1, lastPlace: start + slots.length });
      const decided = league.tiebreaks?.find(receipt => receipt.id === id);
      if (!decided) addRows(stillLevel, start + 1);
      else decided.order.forEach((slot, position) => addRows([table.get(slot)!], start + position + 1));
    }
  }
  return { standings, ties, cards };
}

function ownFixture(league: PlayedLeague, round: number, calendar?: readonly Pair[]) {
  const slot = ownSlot(league);
  const fixtures = roundAt(league, round, calendar);
  const index = fixtures.findIndex(pair => pair.includes(slot));
  return { index, home: fixtures[index][0] === slot };
}

function validRound(league: PlayedLeague, row: PlayedLeagueRoundRecord, round: number, calendar: readonly Pair[],
  conduct: ReturnType<typeof leagueCardPlan>): boolean {
  if (!row || !Array.isArray(row.scores) || row.scores.length !== roundAt(league, round, calendar).length
    || !Array.from(row.scores).every(score => isScore(score)) || !isAppearance(row.appearance) || !Array.isArray(row.goals)) return false;
  if (league.preparation === undefined || round > PLAYER_PREPARATION_ROUNDS) {
    if (!sameAppearance(row.appearance, conduct ? conduct[round - 1].appearance : returnAppearance(league, round))) return false;
  }
  const own = ownFixture(league, round, calendar);
  const score = row.scores[own.index];
  if (row.goals.length !== score[0] + score[1]) return false;
  const counted: Score = [0, 0];
  let priorMinute = 0;
  for (const event of row.goals) {
    if (!event || !isInteger(event.minute, Math.max(1, priorMinute), 90) || (event.side !== 'home' && event.side !== 'away')) return false;
    if (event.credit !== undefined) {
      if ((event.credit !== 'player' && event.credit !== 'assist') || (event.side === 'home') !== own.home
        || !row.appearance || event.minute < row.appearance.onAt || event.minute >= row.appearance.offAt
        || (event.credit === 'player' && league.player.position === 'GK')) return false;
    }
    priorMinute = event.minute;
    counted[event.side === 'home' ? 0 : 1]++;
  }
  if (!sameScore(score, counted)) return false;
  if (row.liveCalls !== undefined) {
    if (league.receipt?.round === round || (Array.isArray(league.defenseReceipts)
      && league.defenseReceipts.some(receipt => receipt?.round === round))) return false;
    if (!(league.preparation && round <= PLAYER_PREPARATION_ROUNDS)) {
      const base = drawRound(league, round, roundAt(league, round, calendar));
      if (!validLiveRound(league, row, base, round, own)) return false;
    }
  }
  return true;
}

// The same pre-match rates drive live play and the post-match report.
function initialHomeShare(league: PlayedLeague, pair: Pair) {
  const [home, away] = playedLeagueRates(league, pair);
  return Math.min(.66, Math.max(.34, .5 + (home - away) * .09));
}

function liveFixture(league: PlayedLeague, round: number, match: number) {
  return `${league.edition}-week-${round}-${match}`;
}

function validLiveRound(league: PlayedLeague, row: PlayedLeagueRoundRecord, base: PlayedLeagueRoundRecord,
  round: number, own: { index: number; home: boolean }): boolean {
  if (!Array.isArray(row.liveCalls) || !row.liveCalls.length) return false;
  const result = playLiveDuels(base, own, league.player.position, liveFixture(league, round, own.index), row.liveCalls);
  if (!result || result.stop) return false;
  const expected = result.row;
  return sameAppearance(row.appearance, expected.appearance)
    && row.scores.every((score, i) => sameScore(score, expected.scores[i]))
    && row.goals.length === expected.goals.length
    && row.goals.every((g, i) => g.minute === expected.goals[i].minute && g.side === expected.goals[i].side && g.credit === expected.goals[i].credit);
}

function validGoalReceipt(league: PlayedLeague, receipt: PlayedLeagueGoalReceipt, calendar: readonly Pair[]): boolean {
  if (!isInteger(receipt.round, 1, league.rounds.length) || !isChoice(receipt.choice)
    || !isScore(receipt.score) || !isScore(receipt.finalScore)) return false;
  const moment = possibleMoment(league, receipt.round);
  if (!moment || receipt.id !== moment.id || receipt.minute !== moment.minute || receipt.opponent !== moment.opponent
    || receipt.home !== moment.home || receipt.keeperLean !== moment.keeperLean || !sameScore(receipt.score, moment.score)) return false;
  const expected = resolveMoment(league, moment, receipt.choice);
  const stored = league.rounds[receipt.round - 1];
  const own = ownFixture(league, receipt.round, calendar);
  return receipt.outcome === expected.receipt.outcome && sameScore(receipt.finalScore, expected.receipt.finalScore)
    && sameScore(stored.scores[own.index], expected.row.scores[own.index]) && stored.goals.length === expected.row.goals.length
    && stored.goals.every((goal, index) => {
      const match = expected.row.goals[index];
      return goal.minute === match.minute && goal.side === match.side && goal.credit === match.credit;
    });
}

function validTiebreak(held: TiebreakReceipt, expected: TiebreakReceipt): boolean {
  return !!held && held.id === expected.id && Array.isArray(held.order) && held.order.length === expected.order.length
    && Array.from(held.order).every((slot, index) => slot === expected.order[index])
    && Array.isArray(held.matches) && held.matches.length === expected.matches.length
    && Array.from(held.matches).every((match, index) => {
      const result = expected.matches[index];
      return !!match && isScore(match.clubs, 23) && sameScore(match.clubs, result.clubs) && match.winner === result.winner
        && isScore(match.score, 2 * LAW.cap) && sameScore(match.score, result.score)
        && (result.penalties ? isScore(match.penalties, 30) && sameScore(match.penalties, result.penalties) : match.penalties === undefined);
    });
}

function validDefensiveBreaks(league: PlayedLeague): boolean {
  if (league.version === 1) return league.defenseReceipts === undefined && league.pending?.kind === undefined;
  const receipts = league.defenseReceipts === undefined ? [] : league.defenseReceipts;
  if (!KEEPS_SHEETS.has(league.player.position) || !Array.isArray(receipts) || receipts.length > 3) return false;
  let count = 0, lastWindow = -1;
  for (let round = 1; round <= Math.min(league.rounds.length, roundCount(league) - 5); round++) {
    if (league.preparation && round <= PLAYER_PREPARATION_ROUNDS) continue;
    const window = defenseWindow(league, round);
    if (window === lastWindow || !league.player.appearances[round - 1]) continue;
    const attack = defensiveBreak(league, round);
    if (!attack) continue;
    const saved = receipts[count++];
    if (!saved) return false;
    const result = resolveBreak(attack, saved.choice);
    if (!result) return false;
    const expected = result.receipt;
    const stored = league.rounds[round - 1];
    if (saved.id !== expected.id || saved.minute !== expected.minute || saved.round !== round
      || saved.home !== expected.home || saved.opponent !== expected.opponent || saved.role !== expected.role
      || saved.situation !== expected.situation || saved.outcome !== expected.outcome
      || !isScore(saved.score) || !sameScore(saved.score, expected.score)
      || !isScore(saved.finalScore) || !sameScore(saved.finalScore, expected.finalScore)
      || !stored.scores.every((score, index) => sameScore(score, result.row.scores[index]))
      || stored.goals.length !== result.row.goals.length || !stored.goals.every((goal, index) => {
        const drawn = result.row.goals[index];
        return goal.minute === drawn.minute && goal.side === drawn.side && goal.credit === drawn.credit;
      })) return false;
    lastWindow = window;
  }
  if (count !== receipts.length) return false;
  const pending = league.pending;
  if (pending?.kind === 'defense') return defenseWindow(league, pending.round) !== lastWindow
    && defensiveBreak(league, pending.round)?.moment.id === pending.id;
  return pending?.kind === undefined;
}


function samePreparationMoment(held: PlayedLeaguePreparationMoment | undefined, drawn: PlayedLeaguePreparationMoment | undefined): boolean {
  if (!held || !drawn) return held === drawn;
  return held.id === drawn.id && held.round === drawn.round && held.minute === drawn.minute
    && held.role === drawn.role && held.situation === drawn.situation && Array.isArray(held.choices)
    && held.choices.length === drawn.choices.length && Array.from(held.choices).every((choice, index) => choice === drawn.choices[index]);
}

function replayPreparation(league: PlayedLeague, held: PlayedLeaguePreparationRound, round: number,
  available: boolean, previous?: PlayedLeaguePreparationReceipt): PlayedLeaguePreparationRound | null {
  if (!held || held.round !== round || !isPreparationChoice(held.choice) || !held.selection) return null;
  const drawn = drawPreparation(league, round, available, held.choice, previous);
  const { selection } = held;
  if (selection.status !== drawn.selection.status || selection.reason !== drawn.selection.reason
    || !isAppearance(selection.appearance) || !sameAppearance(selection.appearance, drawn.selection.appearance)
    || !samePreparationMoment(held.moment, drawn.moment)) return null;
  if (held.decision === undefined) return drawn;
  if (!held.decision) return null;
  const decision = preparationDecision(drawn.moment, held.decision.choice);
  return decision && decision.outcome === held.decision.outcome ? { ...drawn, decision } : null;
}

function validPreparation(league: PlayedLeague, calendar: readonly Pair[]): boolean {
  const chapter = league.preparation;
  if (chapter === undefined) return true;
  if (!chapter || league.year < 2026 || league.league !== 'Premier League' || chapter.version !== PLAYED_LEAGUE_PREPARATION
    || !isPreparationEligibility(chapter.eligible) || (league.transferredBan && chapter.eligible[0]) || !Array.isArray(chapter.rounds)
    || chapter.rounds.length !== Math.min(PLAYER_PREPARATION_ROUNDS, league.rounds.length)) return false;
  const nextRound = chapter.rounds.length + 1;
  if (nextRound <= PLAYER_PREPARATION_ROUNDS && league.pending) return false;

  let previous: PlayedLeaguePreparationReceipt | undefined;
  for (let index = 0; index < chapter.rounds.length; index++) {
    const held = chapter.rounds[index];
    const brief = replayPreparation(league, held, index + 1, chapter.eligible[index], previous);
    if (!brief || (brief.moment && !brief.decision)) return false;
    const drawn = preparationReceipt(brief, previous);
    if (held.minutes !== drawn.minutes || held.trustBefore !== drawn.trustBefore || held.trustAfter !== drawn.trustAfter) return false;
    const stored = league.rounds[index];
    const expected = drawPreparedRound(league, brief, roundAt(league, index + 1, calendar));
    if (stored.liveCalls !== undefined) {
      if (!validLiveRound(league, stored, expected, index + 1, ownFixture(league, index + 1, calendar))) return false;
      previous = drawn;
      continue;
    }
    if (!sameAppearance(stored.appearance, expected.appearance) || stored.goals.length !== expected.goals.length
      || !stored.scores.every((score, slot) => sameScore(score, expected.scores[slot]))
      || !stored.goals.every((goal, slot) => {
        const expectedGoal = expected.goals[slot];
        return goal.minute === expectedGoal.minute && goal.side === expectedGoal.side && goal.credit === expectedGoal.credit;
      })) return false;
    previous = drawn;
  }
  return chapter.current === undefined || (nextRound <= PLAYER_PREPARATION_ROUNDS
    && replayPreparation(league, chapter.current, nextRound, chapter.eligible[nextRound - 1], previous) !== null);
}

export function survivalSeal(league: PlayedLeague, run: SurvivalRun): string {
  return shortKey(JSON.stringify(['survival-1', league.edition, league.rounds, league.tiebreaks, run]));
}

export function readPlayedLeague(raw: unknown): PlayedLeague | null {
  if (!raw || typeof raw !== 'object') return null;
  const league = raw as PlayedLeague;
  if ((league.version !== 1 && league.version !== 2) || !validInput(league) || ownSlot(league) < 0 || league.edition !== editionOf(league)
    || !Array.isArray(league.rounds) || league.rounds.length > roundCount(league)) return null;
  if (league.italianModelSeal !== (league.italianModel && shortKey(league.edition + '|' + league.italianModel))) return null;
  if (league.italianDisciplineSeal !== (league.italianDiscipline && shortKey(league.edition + '|' + italianRulesKey(league.italianDiscipline)))) return null;
  if (league.transferBanSeal !== (league.transferredBan && shortKey(league.edition + '|' + transferBanKey(league.transferredBan)))) return null;
  if (league.frenchModelSeal !== (league.frenchModel && shortKey(league.edition + '|' + league.frenchModel))) return null;
  if (league.germanModelSeal !== (league.germanModel && shortKey(league.edition + '|' + league.germanModel))) return null;
  if (league.spanishShotsSeal !== (league.spanishShots && shortKey(league.edition + '|' + league.spanishShots))) return null;
  if (league.spanishDisciplineSeal !== (league.spanishDiscipline && shortKey(league.edition + '|' + spanishRulesKey(league.spanishDiscipline)))) return null;
  if (league.frenchDisciplineSeal !== (league.frenchDiscipline && shortKey(league.edition + '|lfp-cards-1'))) return null;
  if (league.frenchPlayoffSeal !== (league.frenchPlayoff && shortKey(league.edition + league.frenchPlayoff))) return null;
  if (league.bookSeal !== (league.book ? shortKey(JSON.stringify(league.book)) : undefined)) return null;
  if (league.strengthSeal !== strengthSeal(league.edition, league) || !validDutyReturns(league)) return null;
  const calendar = calendarOf(league);
  const conduct = leagueCardPlan(league);
  if (!Array.from(league.rounds).every((row, index) => validRound(league, row, index + 1, calendar, conduct))) return null;
  if (!validPreparation(league, calendar)) return null;
  if (league.pending !== undefined) {
    const { pending } = league;
    if (!pending || league.receipt !== undefined || pending.round !== league.rounds.length + 1 || pending.round > roundCount(league)
      || typeof pending.id !== 'string' || (pending.kind !== 'defense' && possibleMoment(league, pending.round)?.id !== pending.id)) return null;
  }
  if (!validDefensiveBreaks(league)) return null;
  if (league.receipt !== undefined && (!league.receipt || !validGoalReceipt(league, league.receipt, calendar))) return null;
  if (league.inPlay !== undefined && !liveRound(league, league.inPlay)) return null;
  // A held late chance must be the first one earned, and no committed week may silently pass it.
  const recordedChanceRound = league.pending?.round ?? league.receipt?.round;
  const mustBeClearThrough = recordedChanceRound === undefined ? league.rounds.length : recordedChanceRound - 1;
  for (let round = roundCount(league) - 4; round <= mustBeClearThrough; round++) {
    if (possibleMoment(league, round)) return null;
  }
  if (league.tiebreaks !== undefined) {
    if (!Array.isArray(league.tiebreaks) || league.rounds.length !== roundCount(league)) return null;
    const { ties } = rankLeague({ ...league, tiebreaks: undefined });
    if (league.tiebreaks.length > ties.length || !Array.from(league.tiebreaks).every((match, index) =>
      validTiebreak(match, playNeutralTiebreak(league, ties[index])))) return null;
  }
  if (league.tiePlans !== undefined || league.tiePlanSeal !== undefined) {
    if (league.league !== 'Bundesliga' || league.germanGroupStatus !== 'groups'
      || league.germanCalendar !== 'bundesliga-pokal-v1' || !germanPhaseDraws[league.year] || !league.tiePlans
      || !validTiePlans(league.edition, league.tiePlans, league.tiePlanSeal)) return null;
  }
  if (league.groupPlans !== undefined || league.groupPlanSeal !== undefined) {
    const phase = league.league === 'Bundesliga' && league.germanGroupStatus === 'groups'
      && league.germanCalendar === 'bundesliga-pokal-v1' && !!germanPhaseDraws[league.year];
    if ((!phase && !germanGroupDrawYear(league)) || !league.groupPlans
      || !validGroupPlans(league.edition, league.groupPlans, league.groupPlanSeal, phase ? 8 : 6)) return null;
  }
  if (league.frenchSurvival === undefined && league.frenchSurvivalSeal !== undefined) return null;
  if (league.frenchSurvival !== undefined) {
    if (!league.frenchPlayoff || league.rounds.length !== roundCount(league)
      || league.frenchSurvivalSeal !== survivalSeal(league, league.frenchSurvival)) return null;
    const { standings, ties } = rankLeague(league);
    if (ties.length !== (league.tiebreaks?.length ?? 0) || standings[frenchPlayoffSeason(league.year)!.place - 1].club !== league.club
      || !replaySurvival(league, league.frenchSurvival)?.result) return null;
  }
  if (league.germanSurvival === undefined && league.germanSurvivalSeal !== undefined) return null;
  if (league.germanSurvival !== undefined) {
    if (league.germanSurvivalSeal !== survivalSeal(league, league.germanSurvival)) return null;
    if (league.league !== 'Bundesliga' || league.rounds.length !== roundCount(league)) return null;
    const { standings, ties } = rankLeague(league);
    if (ties.length !== (league.tiebreaks?.length ?? 0) || standings[15].club !== league.club
      || !replaySurvival(league, league.germanSurvival)?.result) return null;
  }
  return league;
}

export function preparePlayedLeagueMatch(ledger: PlayedLeague, choice: PlayerPreparationChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  const chapter = league?.preparation;
  if (!league || !chapter || chapter.current || chapter.rounds.length >= PLAYER_PREPARATION_ROUNDS || !isPreparationChoice(choice)) return ledger;
  const round = chapter.rounds.length + 1;
  const current = drawPreparation(league, round, chapter.eligible[round - 1], choice, chapter.rounds.at(-1));
  return { ...league, preparation: { ...chapter, current } };
}

export function resolvePlayedLeaguePreparation(ledger: PlayedLeague, id: string, choice: PlayedLeaguePreparationChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  const chapter = league?.preparation;
  const current = chapter?.current;
  if (!league || !chapter || !current?.moment || current.decision || current.moment.id !== id) return ledger;
  const decision = preparationDecision(current.moment, choice);
  return decision ? { ...league, preparation: { ...chapter, current: { ...current, decision } } } : ledger;
}

export function advancePlayedLeague(ledger: PlayedLeague): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league || league.inPlay) return ledger;
  return advanceReadyRound(league);
}

function advanceReadyRound(league: PlayedLeague): PlayedLeague {
  if (league.pending || league.rounds.length >= roundCount(league)) return league;
  const round = league.rounds.length + 1;
  if (league.preparation && round <= PLAYER_PREPARATION_ROUNDS) {
    const { current, ...chapter } = league.preparation;
    if (!current || (current.moment && !current.decision)) return league;
    const receipt = preparationReceipt(current, chapter.rounds.at(-1));
    return { ...league, rounds: [...league.rounds, drawPreparedRound(league, current)],
      preparation: { ...chapter, rounds: [...chapter.rounds, receipt] } };
  }
  const row = drawRound(league, round);
  if (league.version === 2 && !league.defenseReceipts?.some(receipt => defenseWindow(league, receipt.round) === defenseWindow(league, round))) {
    const attack = defensiveBreak(league, round, row);
    if (attack) return { ...league, pending: { kind: 'defense', id: attack.moment.id, round } };
  }
  const moment = league.receipt ? null : possibleMoment(league, round, row);
  return moment ? { ...league, pending: { id: moment.id, round } } : { ...league, rounds: [...league.rounds, row] };
}

export function resolvePlayedLeagueGoal(ledger: PlayedLeague, id: string, choice: PlayedLeagueGoalChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league?.pending || league.pending.kind !== undefined || league.pending.id !== id || !isChoice(choice)) return ledger;
  const moment = possibleMoment(league, league.pending.round);
  if (!moment) return ledger;
  const { row, receipt } = resolveMoment(league, moment, choice);
  const { pending: _pending, ...settled } = league;
  return { ...settled, rounds: [...league.rounds, row], receipt };
}

export function resolvePlayedLeagueDefense(ledger: PlayedLeague, id: string, choice: PlayedLeagueDefenseChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (league?.pending?.kind !== 'defense' || league.pending.id !== id) return ledger;
  const attack = defensiveBreak(league, league.pending.round);
  const result = attack && resolveBreak(attack, choice);
  if (!result) return ledger;
  const { pending: _pending, ...settled } = league;
  return { ...settled, rounds: [...league.rounds, result.row], defenseReceipts: [...(league.defenseReceipts ?? []), result.receipt] };
}

export function settlePlayedLeagueTiebreak(ledger: PlayedLeague, id: string): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league || league.rounds.length !== roundCount(league)) return ledger;
  const settled = league.tiebreaks ?? [];
  const next = rankLeague(league).ties[settled.length];
  if (!next || next.id !== id) return ledger;
  return { ...league, tiebreaks: [...settled, playNeutralTiebreak(league, next)] };
}

function keyPlay(goal?: PlayedLeagueGoalReceipt, defense?: PlayedLeagueDefenseReceipt): LivePlay[] {
  if (goal) return [{ minute: goal.minute, ...(goal.outcome === 'saved' && { attempt: 'save' as const, ownShot: true as const }), points: goal.outcome === 'saved' ? -2 : 0,
    label: goal.outcome === 'saved' ? 'The keeper saves your shot.' : goal.outcome === 'goal' ? 'You beat the keeper.' : 'You let play continue.' }];
  if (defense) return [{ minute: defense.minute, points: defense.outcome === 'stopped' ? 7 : defense.outcome === 'conceded' ? -2 : 0,
    label: defense.outcome === 'stopped' ? 'You stop the break.' : defense.outcome === 'conceded' ? 'The attacker beats you.' : 'You let play continue.' }];
  return [];
}

/** Project only this match, up to the next unanswered decision. The table and
 * other fixtures stay on the last committed week until the whistle. */
function liveRound(source: PlayedLeague, session: LiveSession): { view: LiveMatch; settled: PlayedLeague | null } | null {
  if (!session || !Array.isArray(session.calls) || session.calls.length > 2
    || source.pending || source.rounds.length >= roundCount(source)) return null;
  const { inPlay: _held, ...league } = source;
  const round = league.rounds.length + 1;
  const own = ownFixture(league, round);
  const fixture = liveFixture(league, round, own.index);
  if (fixture !== session.fixture) return null;
  const pair = roundAt(league, round)[own.index];
  const opponent = league.members[pair[own.home ? 1 : 0]].club;
  const next = advanceReadyRound(league);
  if (next === league) return null;
  const calls = session.calls;
  const position = league.player.position;
  let row: PlayedLeagueRoundRecord;
  let stop: LiveStop | null = null;
  let plays: LivePlay[] = [];
  let settled: PlayedLeague | null = null;
  if (next.pending) {
    // Preserve the existing earned chance and its receipt, including the
    // precise order of multiple goals in the minute before a defensive stop.
    if (calls.length > 1) return null;
    if (next.pending.kind === 'defense') {
      const attack = defensiveBreak(league, round);
      if (!attack) return null;
      if (!calls.length) {
        stop = { ...attack.moment, kind: 'break' };
        row = { ...attack.row, goals: attack.row.goals.slice(0, attack.goalIndex) };
      } else {
        const result = resolveBreak(attack, calls[0] as PlayedLeagueDefenseChoice);
        if (!result) return null;
        row = result.row;
        plays = keyPlay(undefined, result.receipt);
        settled = { ...league, rounds: [...league.rounds, row], defenseReceipts: [...(league.defenseReceipts ?? []), result.receipt] };
      }
    } else {
      const moment = possibleMoment(league, round);
      if (!moment) return null;
      if (!calls.length) {
        stop = { ...moment, kind: 'shot' };
        row = drawRound(league, round);
      } else {
        if (!isChoice(calls[0])) return null;
        const result = resolveMoment(league, moment, calls[0]);
        row = result.row;
        plays = keyPlay(result.receipt);
        settled = { ...league, rounds: [...league.rounds, row], receipt: result.receipt };
      }
    }
  } else {
    const result = playLiveDuels(next.rounds[round - 1], own, position, fixture, calls);
    if (!result) return null;
    ({ row, plays, stop } = result);
    if (!stop) {
      if (calls.length) row.liveCalls = [...calls];
      settled = { ...next, rounds: [...league.rounds, row] };
    }
  }
  const before = stop?.kind === 'duel' ? stop.minute : undefined;
  const goals = before === undefined ? row.goals : row.goals.filter(g => g.minute < before);
  // Use the exact same club slots as the standings. No calls or scores
  // enter the card draw, and nothing beyond an unanswered stop is exposed.
  const bookings = league.frenchDiscipline && frenchDisciplineYear(league.year)
    ? frenchCardTimeline(fixture, frenchMatchCards(league.year, league.seed, pair[0], pair[1]))
    : undefined;
  const record = leagueCardPlan(league)?.[round - 1].report ?? transferReport(league, round);
  // A choice in the same minute comes before a booking. Keep the player
  // eligible through the decision and reveal its aftermath on resume.
  const personal = record && visibleDiscipline(record, stop ? stop.minute - 1 : 90);
  // A duration shortened by a later red card is itself a spoiler.
  const appearance = stop && record?.cards.some(c => c.kind !== 'yellow' && c.minute >= stop.minute)
    ? league.player.appearances[round - 1] : row.appearance;
  return { settled, view: { fixture, round, opponent, homeShare: initialHomeShare(league, pair),
    ...(personal && { personalDiscipline: personal }),
    ...(bookings && { bookings: stop ? bookings.filter(card => card.minute <= stop.minute) : bookings }),
    ...(league.englishShots && { englishShots: league.englishShots }),
    ...(league.italianModel && { italianModel: league.italianModel }),
    ...(league.frenchModel && { frenchModel: league.frenchModel }),
    ...(league.germanModel && { germanModel: league.germanModel }),
    ...(league.spanishShots && { spanishShots: league.spanishShots }), home: own.home, position, appearance,
    startMinute: plays.at(-1)?.minute ?? 0, goals, plays, stop } };
}

export function playLeagueMinutes(ledger: PlayedLeague, action: LiveMatchAction): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league) return ledger;
  if (action.kind === 'kickoff') {
    if (league.inPlay) return ledger;
    const inPlay = { fixture: action.fixture, calls: [] };
    return liveRound(league, inPlay) ? { ...league, inPlay } : ledger;
  }
  const current = league.inPlay;
  const match = current && liveRound(league, current);
  if (!match || !current) return ledger;
  if (action.kind === 'whistle') return current.fixture === action.fixture && match.settled ? match.settled : ledger;
  if (!match.view.stop || match.view.stop.id !== action.id) return ledger;
  const inPlay = { ...current, calls: [...current.calls, action.choice] };
  return liveRound(league, inPlay) ? { ...league, inPlay } : ledger;
}

function fixtureForecast(league: PlayedLeague, pair: Pair, round: number) {
  if (!league.englishShots && !league.italianModel && !league.frenchModel && !league.germanModel && !league.spanishShots) return;
  const clock = league.scoring === PLAYED_PREMIER_SCORING_2026_V2;
  // Clock games without a captured squad use a smaller venue adjustment.
  const forecastRates = clock && !league.strength
    ? premierClockBaseline(league.members[pair[0]].strength - league.members[pair[1]].strength)
    : playedLeagueRates(league, pair);
  return {
    forecastRates,
    ...(clock && { forecastClock: league.premierClock ?? 'premier-clock-v1' as const }),
    ...(league.preparation && round <= PLAYER_PREPARATION_ROUNDS && { forecastPreparation: true as const }),
  };
}

function fixturesOf(league: PlayedLeague, cards?: ReadonlyMap<number, FixtureCards>) {
  const conduct = leagueCardPlan(league);
  const calendar = calendarOf(league);
  const short = shortened(league);
  const dates = league.book ? bookCalendar(league)?.dates : undefined;
  const german = league.germanCalendar && bundesligaCalendar(league);
  const dated = league.italianCalendar ? italianCalendar(league.year, league.club)
    : league.spanishCalendar ? spanishCalendar(league.year, league.club)
    : league.frenchCalendar && frenchCalendar(league.year, league.club);
  const mine = ownSlot(league);
  return Array.from({ length: roundCount(league) }, (_, index) => {
    const round = index + 1;
    const held = league.rounds[index];
    const record = conduct?.[index].report ?? transferReport(league, round);
    const personal = record && index <= league.rounds.length ? visibleDiscipline(record, held ? 90 : 0) : undefined;
    const defense = league.defenseReceipts?.find(receipt => receipt.round === round);
    let plays = keyPlay(league.receipt?.round === round ? league.receipt : undefined, defense);
    if (held?.liveCalls) {
      const pairings = roundAt(league, round, calendar);
      const own = ownFixture(league, round, calendar);
      const brief = league.preparation?.rounds[index];
      const base = brief ? drawPreparedRound(league, brief, pairings) : drawRound(league, round, pairings);
      plays = playLiveDuels(base, own, league.player.position, liveFixture(league, round, own.index), held.liveCalls)?.plays ?? [];
    }
    const matches = roundAt(league, round, calendar).map(([home, away], match): PlayedLeagueFixture => ({
      ...(cards && held && { cards: cards.get(home * league.members.length + away) }),
      ...(personal && (home === mine || away === mine) && { personalDiscipline: personal }),
      id: liveFixture(league, round, match), round, home: league.members[home].club, away: league.members[away].club,
      homeGoals: held?.scores[match][0] ?? null, awayGoals: held?.scores[match][1] ?? null,
      ...((home === mine || away === mine) && fixtureForecast(league, [home, away], round)),
      ...(dates ? { date: dates[index] } : {}),
      ...(dated && { date: dated[index][match].date, sourceRound: dated[index][match].sourceRound,
        ...(league.frenchCalendar && postponedFrenchGame(league.year, dated[index][match].date) && { rescheduled: true as const }) }),
      ...(german && { date: german.matches[index][match].date, sourceRound: german.matches[index][match].sourceRound,
        ...(german.matches[index][match].rescheduled && { rescheduled: true as const }),
        ...(german.matches[index][match].movedForQualifying && { movedForQualifying: true as const }),
        ...(german.matches[index][match].movedForPokal && { movedForPokal: true as const }),
        ...(german.matches[index][match].movedForGroups && { movedForGroups: true as const }) }),
      ...(short ? { date: short[index][match].date, sourceRound: short[index][match].sourceRound } : {}),
      ...(held && (home === mine || away === mine) ? { appearance: held.appearance, goals: held.goals,
        ...(league.dutyReturns && { recovery: league.dutyReturns.find(r => r.round === round) }),
        ...(league.englishShots && { englishShots: league.englishShots }),
        ...(league.italianModel && { italianModel: league.italianModel }),
        ...(league.frenchModel && { frenchModel: league.frenchModel }),
        ...(league.germanModel && { germanModel: league.germanModel }),
        ...(league.spanishShots && { spanishShots: league.spanishShots }),
        homeShare: initialHomeShare(league, [home, away]) } : {}),
      ...(defense && (home === mine || away === mine) ? { defense } : {}),
      ...(plays.length && (home === mine || away === mine) ? { plays } : {}),
    }));
    return { round, matches };
  });
}

function projectMatchBook(league: PlayedLeague, rounds: PlayedLeagueView['rounds']) {
  if (!league.book || league.scoring !== PLAYED_PREMIER_SCORING_2026_V2) return readPlayedBookProjection(league, rounds);
  const calendar = calendarOf(league);
  const roundWidth = league.members.length / 2;
  return readPlayedBookProjection(league, rounds, (round, index) => (
    drawMatchClock(league, calendar[(round - 1) * roundWidth + index], round, index).goals
  ));
}

function leagueStats(league: PlayedLeague): PlayedLeagueStats {
  const totals = { apps: 0, starts: 0, goals: 0, assists: 0, cleanSheets: 0 };
  const calendar = calendarOf(league);
  league.rounds.forEach((row, index) => {
    const { appearance } = row;
    if (!appearance) return;
    totals.apps++;
    if (appearance.onAt === 1) totals.starts++;
    if (KEEPS_SHEETS.has(league.player.position) && appearance.offAt - appearance.onAt >= 60) {
      const { home } = ownFixture(league, index + 1, calendar);
      const conceded = row.goals.some(goal => (goal.side === 'home') !== home
        && goal.minute >= appearance.onAt && goal.minute < appearance.offAt);
      if (!conceded) totals.cleanSheets++;
    }
    for (const goal of row.goals) {
      if (goal.credit === 'player') totals.goals++;
      if (goal.credit === 'assist') totals.assists++;
    }
  });
  return totals;
}

export function playedLeagueOwnResults(ledger: PlayedLeague): PlayedLeagueFixture[] {
  const league = readPlayedLeague(ledger);
  return league ? fixturesOf(league).slice(0, league.rounds.length).map(({ matches }) =>
    matches.find(match => match.home === league.club || match.away === league.club)!) : [];
}

export function playedLeagueBookInjuries(ledger: PlayedLeague) {
  const league = readPlayedLeague(ledger);
  return league?.book ? projectMatchBook(league, fixturesOf(league))?.close() ?? [] : [];
}

export function playedLeagueStandings(ledger: PlayedLeague): PlayedLeagueStanding[] {
  const league = readPlayedLeague(ledger);
  return league ? rankLeague(league).standings : [];
}

// Use only league appearances completed before the first European knockout tie.
export function winterLeagueStats(ledger: PlayedLeague) {
  return leagueStats({ ...ledger, rounds: ledger.rounds.slice(0, 20) });
}

export function playedLeagueStats(ledger: PlayedLeague): PlayedLeagueStats | null {
  const league = readPlayedLeague(ledger);
  return league ? leagueStats(league) : null;
}

export function playedLeagueFinalOrder(ledger: PlayedLeague): string[] | null {
  const league = readPlayedLeague(ledger);
  if (!league || league.rounds.length !== roundCount(league)) return null;
  const { standings, ties } = rankLeague(league);
  return ties.length === (league.tiebreaks?.length ?? 0) ? standings.map(row => row.club) : null;
}

// Historical score feeds can exceed the seven goals a simulated team can
// score. Only project a table over a fresh, validated schedule. These scores
// never become a save, a match log or credited player appearances.
export function replayFrenchTable(draw: PlayedLeague, results: readonly (readonly Score[])[], ruling?: 'Nantes-Toulouse' | 'Nantes-Bastia' | 'Bastia-Lyon') {
  const league = readPlayedLeague(draw);
  if (!league?.frenchCalendar || league.rounds.length || league.inPlay || league.pending || league.preparation
    || !Array.isArray(results) || results.length > roundCount(league)) return null;
  const calendar = calendarOf(league);
  const rounds: PlayedLeagueRoundRecord[] = [];
  for (const [i, scores] of results.entries()) {
    if (!Array.isArray(scores) || scores.length !== roundAt(league, i + 1, calendar).length
      || !Array.from(scores).every(score => isScore(score, 99))) return null;
    rounds.push({ scores: [...scores], appearance: null, goals: [] });
  }
  // Only the external historical replay can carry an administrative
  // result. A scoreless game in a career is always a draw.
  let award: Pair | undefined;
  if (ruling !== undefined) {
    const fixture = league.year === 2006 && ruling === 'Nantes-Toulouse' ? ['Nantes', 'Toulouse']
      : league.year === 2013 && ruling === 'Nantes-Bastia' ? ['Nantes', 'Bastia']
      : league.year === 2016 && ruling === 'Bastia-Lyon' ? ['Bastia', 'Lyon'] : null;
    if (!fixture) return null;
    for (const [i, row] of rounds.entries()) {
      const pairs = roundAt(league, i + 1, calendar);
      const at = pairs.findIndex(([h, a]) => league.members[h].club === fixture[0] && league.members[a].club === fixture[1]);
      if (at >= 0 && row.scores[at].every(goal => goal === 0)) award = pairs[at];
    }
    if (!award) return null;
  }
  // A historical scores file supplies no disciplinary decisions.
  return rankLeague({ ...league, rounds, frenchDiscipline: undefined }, award).standings;
}

export function playedLeagueView(ledger: PlayedLeague, frenchFinalists?: readonly string[]): PlayedLeagueView | null {
  const league = readPlayedLeague(ledger);
  if (!league) return null;
  const { standings: table, ties, cards } = rankLeague(league);
  const rounds = fixturesOf(league, cards);
  const roundsPlayed = league.rounds.length;
  const totalRounds = roundCount(league);
  const { qualifiedPlaces, relegationPlaces, promotionPlaces } = formatForSeason(league.league, league.year);
  const pending = league.pending && !league.pending.kind ? possibleMoment(league, league.pending.round) : null;
  const defensePending = league.pending?.kind === 'defense' ? defensiveBreak(league, league.pending.round)?.moment ?? null : null;
  const heldTiebreak = ties[league.tiebreaks?.length ?? 0];
  const run = league.germanSurvival ?? league.frenchSurvival;
  const survival = run && replaySurvival(league, run)?.result;
  const barrage = league.frenchPlayoff && roundsPlayed === totalRounds && !heldTiebreak
    ? survival?.tie ?? simulateFrenchPlayoff(league.year, table[frenchPlayoffSeason(league.year)!.place - 1].club, league.edition, league.frenchPlayoff) : null;
  const germanPlayoff = league.germanSurvival && survival ? survival.tie : league.league === 'Bundesliga' && league.year < 2026 && roundsPlayed === totalRounds && !heldTiebreak
    ? simulateGermanPlayoff(league.year, table[15].club, league.edition) : null;
  const tiebreak = heldTiebreak ? { id: heldTiebreak.id, clubs: heldTiebreak.clubs, firstPlace: heldTiebreak.firstPlace, lastPlace: heldTiebreak.lastPlace } : null;
  const tiebreakResults = league.tiebreaks?.flatMap(receipt => receipt.matches.map(({ clubs, score, penalties, winner }) => ({
    clubs: clubs.map(slot => league.members[slot].club) as [string, string], score, penalties, winner: league.members[winner].club,
  }))) ?? [];
  const preparation = preparationView(league);
  const book = projectMatchBook(league, rounds)?.view;
  const nextOwn = rounds[roundsPlayed]?.matches.find(match => match.home === league.club || match.away === league.club) ?? null;
  const discipline = leagueDiscipline(league);
  const estimates = league.strength ? premierClubEstimates(league.strength, league.members) : undefined;
  const opponent = estimates?.find(entry => entry.club === (nextOwn?.home === league.club ? nextOwn.away : nextOwn?.home));
  return {
    league: league.league, year: league.year, club: league.club, totalRounds, roundsPlayed,
    ...(discipline && { discipline }),
    position: league.player.position,
    ...(league.inPlay ? { live: liveRound(league, league.inPlay)!.view } : {}),
    state: defensePending ? 'defense' : pending ? 'goal' : tiebreak ? 'tiebreak' : roundsPlayed === totalRounds ? 'finished' : 'playing',
    table, rounds, nextOwn,
    ...(league.germanGroupStatus === 'groups' && { groupWindows: bundesligaCalendar(league)?.groups?.map(g => ({ ...g })) }),
    pending, defensePending, defenseReceipts: league.defenseReceipts ?? [], tiebreak, tiebreakResults, receipt: league.receipt ?? null, stats: leagueStats(league),
    ownPlace: roundsPlayed ? table.find(row => row.club === league.club)!.place : null,
    qualifiedPlaces, relegationPlaces, promotionPlaces,
    ...(germanPlayoff && { germanPlayoff }),
    ...(league.frenchPlayoff && { hasFrenchPlayoff: true as const }),
    ...(barrage && league.year === 2016 && frenchFinalists?.includes(barrage.second) && { frenchPlayoffMoved: true as const }),
    ...(barrage && { frenchPlayoff: barrage, frenchPlayIns: frenchPlayIns(league.edition, frenchPlayoffSeason(league.year)) }),
    ...(survival && { survival }),
    ...(preparation ? { preparation } : {}),
    ...(book ? { book } : {}),
    ...(estimates ? { clubEstimates: { own: estimates[ownSlot(league)], ...(opponent ? { opponent } : {}) } } : {}),
  };
}
