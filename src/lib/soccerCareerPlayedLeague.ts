import { CHAMPIONSHIP_FIXTURES_2026 } from '@/data/clubManagerChampionshipFixtures2026';
import { clubKeyOf } from '@/data/clubRivalries';
import { addDays, dayOfWeek, isoDate } from './calDate';
import { keyedRng } from './keyedRng';
import { roundRobinCalendar, tableOrder } from './leagueCore';
import { goalLambda, LAW, poissonDraw, premierLeagueGoalRates } from './leagueScoreLaw';
import { playedPremierCalendar } from './soccerCareerPlayedLeagueCalendar';
import { PLAYED_CHAMPIONSHIP_BOOK_V1, PLAYED_PREMIER_BOOK_V1, validBookManifest, type PlayedBookManifest, type PlayedLeagueBookView } from './soccerCareerPlayedLeagueBook';
import { readPlayedBookProjection } from './soccerCareerPlayedLeagueBookView';
import { indexCompletedMatches } from './simulationMatchArchive';
import { PLAYED_SOCCER_FORMAT as FORMAT, validSimulationSeasonYear } from './simulationCompetitionRules';
import { sumContestMinutes } from './simulationStatistics';
import { playedPremierMatchClock } from './soccerCareerPremierMatchClock';
import { premierClubEstimates, premierMatchRates, validPremierStrength, type PremierClubEstimate, type PremierStrength } from './soccerCareerPremierStrength';
import {
  canSkipPlayerPreparation, choosePreparedAppearance, isPlayerPreparationPolicy, playerPreparationRounds,
  PLAYED_LEAGUE_PREPARATION, PLAYED_LEAGUE_PREPARATION_V3,
  PLAYER_PREPARATION_ROUNDS, PLAYER_PREPARATION_TRUST_LIMIT,
  type PlayerPreparationChoice, type PlayerPreparationPolicy, type PlayerPreparationResult,
} from './soccerCareerMatchPreparation';

export type PlayedLeagueName = keyof typeof FORMAT;
export const PLAYED_CHAMPIONSHIP_2026 = 'played-championship-2026-27-v1';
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
  league: PlayedLeagueName;
  year: number;
  club: string;
  members: readonly PlayedLeagueMember[];
  seed: number;
  player: PlayedLeaguePlayer;
  scoring?: typeof PLAYED_PREMIER_SCORING_2026_V1 | typeof PLAYED_PREMIER_SCORING_2026_V2;
  championship?: typeof PLAYED_CHAMPIONSHIP_2026;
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
  choice: PlayerPreparationChoice | 'skip';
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
  version: PlayerPreparationPolicy;
  eligible: boolean[];
  rounds: PlayedLeaguePreparationReceipt[];
  current?: PlayedLeaguePreparationRound;
}

export interface PlayedLeaguePreparationView {
  phase: 'choose' | 'moment' | 'ready' | 'complete';
  round: number;
  roundLimit: number;
  canSkip: boolean;
  available: boolean;
  trust: number;
  previousMinutes: number;
  receipts: readonly PlayedLeaguePreparationReceipt[];
  current?: PlayedLeaguePreparationRound;
  last?: PlayedLeaguePreparationReceipt;
}

export interface PlayedLeague extends PlayedLeagueInput {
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
  id: string;
  round: number;
  home: string;
  away: string;
  homeGoals: number | null;
  awayGoals: number | null;
  date?: string;
  appearance?: PlayedLeagueAppearance | null;
  goals?: PlayedLeagueGoalEvent[];
  defense?: PlayedLeagueDefenseReceipt;
}

export interface PlayedLeagueStats { apps: number; starts: number; goals: number; assists: number; cleanSheets: number }

export interface PlayedLeagueView {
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
  minutesPlayed: number;
  ownPlace: number | null;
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
const roundCount = (league: PlayedLeague) => FORMAT[league.league].regularRounds;
const ownSlot = (league: PlayedLeague) => league.members.findIndex(member => member.club === league.club);
const shortKey = (key: string) => Math.floor(keyedRng(key)() * 0x100000000).toString(36);
const isScore = (value: unknown, max: number = LAW.cap): value is Score =>
  Array.isArray(value) && value.length === 2 && isInteger(value[0], 0, max) && isInteger(value[1], 0, max);
const sameScore = (a: Score, b: Score) => a[0] === b[0] && a[1] === b[1];
const sameAppearance = (a: PlayedLeagueAppearance | null, b: PlayedLeagueAppearance | null) =>
  a === null || b === null ? a === b : a.onAt === b.onAt && a.offAt === b.offAt;

const isPreparationChoice = (value: unknown): value is PlayerPreparationChoice => value === 'train' || value === 'recover';
const isPreparationEligibility = (value: unknown, policy: PlayerPreparationPolicy): value is boolean[] =>
  Array.isArray(value) && value.length === playerPreparationRounds(policy) && Array.from(value).every(entry => typeof entry === 'boolean');

interface PlayedChampionshipCalendar {
  schedule: typeof CHAMPIONSHIP_FIXTURES_2026.key;
  dates: readonly string[];
  pairs: readonly Pair[];
}

export function playedChampionshipCalendar(members: readonly { club: string }[], year: number): PlayedChampionshipCalendar | null {
  const published = CHAMPIONSHIP_FIXTURES_2026;
  if (year !== published.seasonStartYear || members.length !== published.clubs.length) return null;
  const slots = new Map(members.map(({ club }, index) => [clubKeyOf(club), index]));
  if (!published.clubs.every(club => slots.has(clubKeyOf(club)))) return null;

  // The published asset establishes opponent order only. Space the simulated rounds
  // across 39 Saturdays and seven midweeks for rest and fitness calculations.
  const august = { y: year, m: 8, d: 5 };
  const start = addDays(august, (6 - dayOfWeek(august.y, august.m, august.d) + 7) % 7);
  const dates = Array.from({ length: 39 }, (_, week) => {
    const saturday = isoDate(addDays(start, week * 7));
    return week >= 4 && week <= 34 && (week - 4) % 5 === 0
      ? [saturday, isoDate(addDays(start, week * 7 + 3))] : [saturday];
  }).flat();
  const pairs = published.rounds.flatMap(round => round.map(([home, away]): Pair => [
    slots.get(clubKeyOf(home))!, slots.get(clubKeyOf(away))!,
  ]));
  return { schedule: published.key, dates, pairs };
}

type BookCalendar = NonNullable<ReturnType<typeof playedPremierCalendar>> | PlayedChampionshipCalendar;
const bookCalendars = new WeakMap<PlayedLeagueInput['members'], { year: number; league: PlayedLeagueName; calendar: BookCalendar | null }>();

function bookCalendar(input: PlayedLeagueInput): BookCalendar | null {
  const held = bookCalendars.get(input.members);
  if (held?.year === input.year && held.league === input.league) return held.calendar;
  const calendar = input.league === 'Championship' ? playedChampionshipCalendar(input.members, input.year)
    : playedPremierCalendar(input.members, input.year);
  bookCalendars.set(input.members, { year: input.year, league: input.league, calendar });
  return calendar;
}

function calendarOf(league: PlayedLeague): readonly Pair[] {
  return ((league.book || league.championship) && bookCalendar(league)?.pairs) || roundRobinCalendar(league.members.length);
}

const supportsPreparation = (input: PlayedLeagueInput, policy: PlayerPreparationPolicy) =>
  input.league === 'Premier League' || (policy === PLAYED_LEAGUE_PREPARATION && input.championship === PLAYED_CHAMPIONSHIP_2026);

function isAppearance(value: unknown): value is PlayedLeagueAppearance | null {
  if (value === null) return true;
  if (!value || typeof value !== 'object') return false;
  const app = value as Partial<PlayedLeagueAppearance>;
  return isInteger(app.onAt, 1, 90) && isInteger(app.offAt, app.onAt + 1, 91);
}

function validInput(input: PlayedLeagueInput): boolean {
  const format = input && Object.prototype.hasOwnProperty.call(FORMAT, input.league) ? FORMAT[input.league] : undefined;
  if (!format || !validSimulationSeasonYear(format, input.year)
    || !isClubLabel(input.club) || !isInteger(input.seed, 0, 0xffffffff)
    || !Array.isArray(input.members) || input.members.length !== format.clubs) return false;
  if (input.scoring !== undefined && (input.league !== 'Premier League'
    || (input.scoring !== PLAYED_PREMIER_SCORING_2026_V1 && input.scoring !== PLAYED_PREMIER_SCORING_2026_V2))) return false;
  if (Array.from(input.members).some(member => !member || !isClubLabel(member.club) || typeof member.strength !== 'number'
    || !Number.isFinite(member.strength) || member.strength < 1 || member.strength > 100)) return false;
  const names = input.members.map(member => clubKeyOf(member.club));
  if (new Set(names).size !== names.length || !names.includes(clubKeyOf(input.club))) return false;
  if (input.championship !== undefined && (input.championship !== PLAYED_CHAMPIONSHIP_2026
    || input.league !== 'Championship' || !bookCalendar(input))) return false;
  if (input.book !== undefined) {
    if (!validBookManifest(input.book, input.members.length, input.year) || bookCalendar(input)?.schedule !== input.book.schedule) return false;
    if (input.championship === PLAYED_CHAMPIONSHIP_2026) {
      if (input.book.version !== PLAYED_CHAMPIONSHIP_BOOK_V1
        || !input.book.rosters.every((roster, index) => roster.club === input.members[index].club)) return false;
    } else if (input.league !== 'Premier League' || input.book.version !== PLAYED_PREMIER_BOOK_V1) return false;
  }
  if (input.strength !== undefined && (input.league !== 'Premier League' || input.scoring !== PLAYED_PREMIER_SCORING_2026_V2
    || !validPremierStrength(input.strength))) return false;
  const { player } = input;
  return !!player && isLabel(player.position) && isShare(player.goalShare) && isShare(player.assistShare)
    && Array.isArray(player.appearances) && player.appearances.length === format.regularRounds
    && Array.from(player.appearances).every(isAppearance);
}

function editionOf(input: PlayedLeagueInput): string {
  return 'played-league-1-' + shortKey(JSON.stringify([
    input.league, input.year, input.club, input.seed, input.members.map(m => [m.club, m.strength]),
    input.player.position, input.player.goalShare, input.player.assistShare,
    input.player.appearances.map(app => app && [app.onAt, app.offAt]),
    ...(input.scoring ? [input.scoring] : []),
    ...(input.championship ? [input.championship] : []),
  ]));
}

export function openPlayedLeague(input: PlayedLeagueInput, defendBreaks = false, eligible?: readonly boolean[],
  preparationPolicy: PlayerPreparationPolicy = PLAYED_LEAGUE_PREPARATION): PlayedLeague | null {
  if (!validInput(input)) return null;
  let preparation: PlayedLeaguePreparation | undefined;
  if (eligible !== undefined && (input.league === 'Premier League' || input.championship === PLAYED_CHAMPIONSHIP_2026)) {
    if (!isPlayerPreparationPolicy(preparationPolicy) || !supportsPreparation(input, preparationPolicy)
      || !isPreparationEligibility(eligible, preparationPolicy)) return null;
    preparation = { version: preparationPolicy, eligible: [...eligible], rounds: [] };
  }
  const opened: PlayedLeagueInput = {
    league: input.league, year: input.year, seed: input.seed,
    club: input.members.find(member => clubKeyOf(member.club) === clubKeyOf(input.club))!.club,
    members: input.members.map(({ club, strength }) => ({ club, strength })),
    player: { ...input.player, appearances: input.player.appearances.map(app => app && { onAt: app.onAt, offAt: app.offAt }) },
    ...(input.scoring ? { scoring: input.scoring } : {}),
    ...(input.championship ? { championship: input.championship } : {}),
    ...(input.book ? { book: structuredClone(input.book) } : {}),
    ...(input.strength ? { strength: structuredClone(input.strength) } : {}),
  };
  const edition = editionOf(opened);
  return { version: defendBreaks && KEEPS_SHEETS.has(opened.player.position) ? 2 : 1, edition, ...opened, rounds: [],
    ...(opened.book ? { bookSeal: shortKey(JSON.stringify(opened.book)) } : {}),
    ...(opened.strength ? { strengthSeal: shortKey(JSON.stringify([edition, opened.strength])) } : {}),
    ...(preparation ? { preparation } : {}) };
}

function roundAt(league: PlayedLeague, round: number, calendar = calendarOf(league)): Pair[] {
  const width = league.members.length / 2;
  return calendar.slice((round - 1) * width, round * width);
}

// Retained clubs' 2025/26 places are checked against RSSSF and ESPN in
// scripts/data/leagueSeasons/championship.json. The new clubs use separate
// fitted division priors. Neither input uses a result from the played season.
const priorChampionshipPlaces = new Map([
  ['millwall', 3], ['southampton', 4], ['middlesbrough', 5], ['wrexham', 7], ['derby county', 8],
  ['norwich city', 9], ['birmingham city', 10], ['swansea city', 11], ['bristol city', 12],
  ['sheffield united', 13], ['preston north end', 14], ['qpr', 15], ['watford', 16], ['stoke city', 17],
  ['portsmouth', 18], ['charlton athletic', 19], ['blackburn rovers', 20], ['west brom', 21],
]);
const fromLeagueOne = new Set(['bolton wanderers', 'cardiff city', 'lincoln city']);
const fromPremierLeague = new Set(['burnley', 'west ham', 'wolves']);

export function playedChampionshipStrength(club: string): number {
  const key = clubKeyOf(club);
  const place = priorChampionshipPlaces.get(key);
  if (place !== undefined) return 65 + (12.5 - place) * 0.95;
  if (fromLeagueOne.has(key)) return 61.2;
  if (fromPremierLeague.has(key)) return 68.8;
  return 65;
}

export function drawPlayedChampionshipScore(home: number, away: number, rng: () => number, neutral = false, span = 1): Score {
  const edge = (home - away) * LAW.perPoint;
  const homeRate = Math.max(LAW.min, Math.min(LAW.max, 1.23 + edge + (neutral ? 0 : LAW.home)));
  const awayRate = Math.max(LAW.min, Math.min(LAW.max, 1.23 - edge + (neutral ? 0 : LAW.away)));
  const homeGoals = poissonDraw(homeRate * span, rng);
  const awayGoals = poissonDraw(awayRate * span, rng);
  // Dixon-Coles low-score correction. The two draw outcomes equally share
  // the probability moved from 1-0 and 0-1, preserving the marginal rates.
  if (!neutral && span === 1 && homeGoals + awayGoals === 1 && rng() < 0.09 * (homeGoals === 0 ? homeRate : awayRate)) {
    const level = Number(rng() < 0.5);
    return [level, level];
  }
  return [homeGoals, awayGoals];
}

function drawScore(league: PlayedLeague, pair: Pair, rng: () => number, neutral = false, span = 1): Score {
  if (league.championship === PLAYED_CHAMPIONSHIP_2026) {
    return drawPlayedChampionshipScore(league.members[pair[0]].strength, league.members[pair[1]].strength, rng, neutral, span);
  }
  const edge = league.members[pair[0]].strength - league.members[pair[1]].strength;
  const homeBoost = neutral ? 0 : LAW.home;
  const awayBoost = neutral ? 0 : LAW.away;
  const [homeRate, awayRate] = league.strength ? premierMatchRates(league.strength, pair[0], pair[1], neutral) : league.scoring
    ? premierLeagueGoalRates(edge, homeBoost, awayBoost)
    : [goalLambda(edge, homeBoost), goalLambda(-edge, awayBoost)];
  return [poissonDraw(homeRate * span, rng), poissonDraw(awayRate * span, rng)];
}

function drawMatchClock(league: PlayedLeague, pair: Pair, round: number, index: number) {
  const key = `${league.edition}|week|${round}|${index}`;
  return playedPremierMatchClock(
    league.members[pair[0]].strength, league.members[pair[1]].strength,
    keyedRng(key), keyedRng(key + '|minutes'),
    league.strength ? premierMatchRates(league.strength, pair[0], pair[1]) : undefined,
  );
}

function drawRound(league: PlayedLeague, round: number, fixtures = roundAt(league, round)): PlayedLeagueRoundRecord {
  const mine = ownSlot(league);
  const ownIndex = fixtures.findIndex(pair => pair.includes(mine));
  const ownHome = fixtures[ownIndex][0] === mine;
  const appearance = league.player.appearances[round - 1];
  const rng = keyedRng(`${league.edition}|timeline|${round}`);
  const goalEvent = (minute: number, side: PlayedLeagueGoalEvent['side']): PlayedLeagueGoalEvent => {
    if ((side === 'home') === ownHome && appearance && minute >= appearance.onAt && minute < appearance.offAt) {
      if (league.player.position !== 'GK' && rng() < league.player.goalShare) return { minute, side, credit: 'player' };
      if (rng() < league.player.assistShare) return { minute, side, credit: 'assist' };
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

function drawPreparation(league: PlayedLeague, round: number, available: boolean, choice: PlayedLeaguePreparationRound['choice'],
  previous?: PlayedLeaguePreparationReceipt): PlayedLeaguePreparationRound {
  const appearance = league.player.appearances[round - 1];
  const baseline = appearance ? (appearance.onAt === 1 ? 'starter' : 'bench') : 'out';
  if (choice === 'skip') {
    return { round, choice, selection: { status: baseline, appearance,
      reason: !available ? 'unavailable' : appearance ? 'usual-role' : 'competition' } };
  }
  const key = `${league.edition}|preparation|${round}`;
  const selection = choosePreparedAppearance({
    round, available, position: league.player.position, baseline, choice,
    trust: previous?.trustAfter ?? 0, previousMinutes: previous?.minutes ?? 0,
    selectionDraw: keyedRng(key + '|selection')(), cameoDraw: keyedRng(key + '|cameo')(),
  }, league.preparation?.version);
  // A recorded early exit still applies after the coach changes the pre-match role.
  if (appearance && selection.appearance && appearance.offAt < selection.appearance.offAt) {
    selection.appearance = selection.appearance.onAt < appearance.offAt
      ? { onAt: selection.appearance.onAt, offAt: appearance.offAt } : null;
  }
  const played = selection.appearance;
  if (!played || round > PLAYER_PREPARATION_ROUNDS) return { round, choice, selection };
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
  if (brief.choice === 'skip') return original;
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
  const roundLimit = playerPreparationRounds(chapter.version);
  const complete = chapter.rounds.length === roundLimit;
  const round = complete ? roundLimit : chapter.rounds.length + 1;
  const current = chapter.current;
  let phase: PlayedLeaguePreparationView['phase'] = complete ? 'complete' : 'choose';
  if (current) phase = current.moment && !current.decision ? 'moment' : 'ready';
  return { phase, round, roundLimit, canSkip: canSkipPlayerPreparation(chapter.version, round),
    available: chapter.eligible[round - 1], trust: last?.trustAfter ?? 0, previousMinutes: last?.minutes ?? 0,
    receipts: chapter.rounds,
    ...(current ? { current } : {}), ...(last ? { last } : {}) };
}

function possibleMoment(league: PlayedLeague, round: number, row?: PlayedLeagueRoundRecord): PlayedLeagueMoment | null {
  if (round < roundCount(league) - 4 || league.player.position === 'GK') return null;
  row ??= drawMatchForMoment(league, round);
  if (!row.appearance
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
  const row = drawMatchForMoment(league, moment.round);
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

function latePreparation(league: PlayedLeague, round: number): PlayedLeaguePreparationRound | undefined {
  if (round <= PLAYER_PREPARATION_ROUNDS || !league.preparation) return;
  const { rounds, current } = league.preparation;
  return rounds[round - 1] ?? (current?.round === round ? current : undefined);
}

function drawMatchForMoment(league: PlayedLeague, round: number): PlayedLeagueRoundRecord {
  const preparation = latePreparation(league, round);
  return preparation ? drawPreparedRound(league, preparation) : drawRound(league, round);
}

function defensiveBreak(league: PlayedLeague, round: number, row?: PlayedLeagueRoundRecord) {
  if (league.version !== 2 || defenseWindow(league, round) >= 3) return null;
  row ??= drawMatchForMoment(league, round);
  if (!row.appearance) return null;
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
interface MatchResult { pair: Pair; score: Score }
interface TieGroup extends PlayedLeagueTiebreak { slots: number[] }

function blankLine(slot: number): TableLine { return { slot, pts: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0, awayGoals: 0 }; }

function addMatch(table: Map<number, TableLine>, { pair: [home, away], score: [h, a] }: MatchResult) {
  const host = table.get(home);
  const visitor = table.get(away);
  if (!host || !visitor) return;
  host.gf += h;
  host.ga += a;
  visitor.gf += a;
  visitor.ga += h;
  visitor.awayGoals += a;
  if (h === a) {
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

function rankLeague(league: PlayedLeague) {
  const calendar = calendarOf(league);
  const finished = league.rounds.length === roundCount(league);
  const format = FORMAT[league.league];
  const matches = league.rounds.flatMap((row, index) => roundAt(league, index + 1, calendar).map((pair, match) => ({ pair, score: row.scores[match] })));
  const table = new Map(league.members.map((_, slot) => [slot, blankLine(slot)]));
  for (const match of matches) addMatch(table, match);
  const groups = groupEquals([...table.values()].sort(tableOrder), tableOrder);
  const ties: TieGroup[] = [];
  const standings: PlayedLeagueStanding[] = [];
  const addRows = (separated: TableLine[], place: number) => {
    for (const line of separated) {
      standings.push({
        club: league.members[line.slot].club, place, played: line.w + line.d + line.l, wins: line.w, draws: line.d, losses: line.l,
        goalsFor: line.gf, goalsAgainst: line.ga, goalDifference: line.gf - line.ga, points: line.pts,
      });
    }
  };
  const cutoffs = league.championship === PLAYED_CHAMPIONSHIP_2026 ? [1, 2, 3, 4, 5, 6, 7, 8, 21] : format.cutoffs;
  const isMaterial = (offset: number, length: number) => cutoffs.some(cutoff => offset < cutoff && cutoff < offset + length);
  for (const group of groups) {
    const offset = standings.length;
    const relevant = isMaterial(offset, group.length);
    if (group.length < 2 || !finished || (!relevant && league.league === 'Premier League')) {
      addRows(group, offset + 1);
      continue;
    }
    const h2h = new Map(group.map(line => [line.slot, blankLine(line.slot)]));
    for (const match of matches) addMatch(h2h, match);
    const compare = (a: TableLine, b: TableLine) => {
      const first = h2h.get(a.slot)!;
      const second = h2h.get(b.slot)!;
      return league.league === 'Premier League' ? second.pts - first.pts || second.awayGoals - first.awayGoals
        : tableOrder(first, second) || b.w - a.w || b.awayGoals - a.awayGoals;
    };
    for (const stillLevel of groupEquals(group.sort(compare), compare)) {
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
  return { standings, ties };
}

function ownFixture(league: PlayedLeague, round: number, calendar?: readonly Pair[]) {
  const slot = ownSlot(league);
  const fixtures = roundAt(league, round, calendar);
  const index = fixtures.findIndex(pair => pair.includes(slot));
  return { index, home: fixtures[index][0] === slot };
}

function validRound(league: PlayedLeague, row: PlayedLeagueRoundRecord, round: number, calendar: readonly Pair[]): boolean {
  if (!row || !Array.isArray(row.scores) || row.scores.length !== league.members.length / 2
    || !Array.from(row.scores).every(score => isScore(score)) || !isAppearance(row.appearance) || !Array.isArray(row.goals)) return false;
  if (!league.preparation || round > playerPreparationRounds(league.preparation.version)) {
    if (!sameAppearance(row.appearance, league.player.appearances[round - 1])) return false;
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
  return sameScore(score, counted);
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
  const scoresMatch = league.preparation?.version === PLAYED_LEAGUE_PREPARATION_V3
    ? stored.scores.every((score, index) => sameScore(score, expected.row.scores[index]))
    : sameScore(stored.scores[own.index], expected.row.scores[own.index]);
  return receipt.outcome === expected.receipt.outcome && sameScore(receipt.finalScore, expected.receipt.finalScore)
    && scoresMatch && stored.goals.length === expected.row.goals.length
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
    if (window === lastWindow || (!league.player.appearances[round - 1] && !latePreparation(league, round))) continue;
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
  if (!held || held.round !== round || !held.selection) return null;
  const validChoice = held.choice === 'skip' && league.preparation
    ? canSkipPlayerPreparation(league.preparation.version, round) : isPreparationChoice(held.choice);
  if (!validChoice) return null;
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
  if (!chapter || !isPlayerPreparationPolicy(chapter.version) || !supportsPreparation(league, chapter.version)
    || !isPreparationEligibility(chapter.eligible, chapter.version) || !Array.isArray(chapter.rounds)
    || chapter.rounds.length !== Math.min(chapter.eligible.length, league.rounds.length)) return false;
  const nextRound = chapter.rounds.length + 1;
  const seasonPreparation = chapter.version === PLAYED_LEAGUE_PREPARATION_V3;
  if (seasonPreparation && chapter.eligible.some((available, index) => !available && league.player.appearances[index])) return false;
  if (nextRound <= chapter.eligible.length && league.pending
    && (nextRound <= PLAYER_PREPARATION_ROUNDS || (!seasonPreparation && league.pending.kind !== 'defense') || !chapter.current)) return false;

  let previous: PlayedLeaguePreparationReceipt | undefined;
  for (let index = 0; index < chapter.rounds.length; index++) {
    const held = chapter.rounds[index];
    const brief = replayPreparation(league, held, index + 1, chapter.eligible[index], previous);
    if (!brief || (brief.moment && !brief.decision)) return false;
    const drawn = preparationReceipt(brief, previous);
    if (held.minutes !== drawn.minutes || held.trustBefore !== drawn.trustBefore || held.trustAfter !== drawn.trustAfter) return false;
    const stored = league.rounds[index];
    previous = drawn;
    if (!sameAppearance(stored.appearance, drawn.selection.appearance)) return false;
    // The receipt validators replay any in-match decision against the prepared row.
    if ((seasonPreparation && league.receipt?.round === index + 1)
      || (index >= PLAYER_PREPARATION_ROUNDS && Array.isArray(league.defenseReceipts)
        && league.defenseReceipts.some(receipt => receipt?.round === index + 1))) continue;
    const expected = drawPreparedRound(league, brief, roundAt(league, index + 1, calendar));
    if (stored.goals.length !== expected.goals.length
      || !stored.scores.every((score, slot) => sameScore(score, expected.scores[slot]))
      || !stored.goals.every((goal, slot) => {
        const expectedGoal = expected.goals[slot];
        return goal.minute === expectedGoal.minute && goal.side === expectedGoal.side && goal.credit === expectedGoal.credit;
      })) return false;
  }
  return chapter.current === undefined || (nextRound <= chapter.eligible.length
    && replayPreparation(league, chapter.current, nextRound, chapter.eligible[nextRound - 1], previous) !== null);
}

export function readPlayedLeague(raw: unknown): PlayedLeague | null {
  if (!raw || typeof raw !== 'object') return null;
  const league = raw as PlayedLeague;
  if ((league.version !== 1 && league.version !== 2) || !validInput(league) || ownSlot(league) < 0 || league.edition !== editionOf(league)
    || !Array.isArray(league.rounds) || league.rounds.length > roundCount(league)) return null;
  if (league.bookSeal !== (league.book ? shortKey(JSON.stringify(league.book)) : undefined)) return null;
  if (league.strengthSeal !== (league.strength ? shortKey(JSON.stringify([league.edition, league.strength])) : undefined)) return null;
  const calendar = calendarOf(league);
  if (!Array.from(league.rounds).every((row, index) => validRound(league, row, index + 1, calendar))) return null;
  if (!validPreparation(league, calendar)) return null;
  if (league.pending !== undefined) {
    const { pending } = league;
    if (!pending || league.receipt !== undefined || pending.round !== league.rounds.length + 1 || pending.round > roundCount(league)
      || typeof pending.id !== 'string' || (pending.kind !== 'defense' && possibleMoment(league, pending.round)?.id !== pending.id)) return null;
  }
  if (!validDefensiveBreaks(league)) return null;
  if (league.receipt !== undefined && (!league.receipt || !validGoalReceipt(league, league.receipt, calendar))) return null;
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
  return league;
}

export function preparePlayedLeagueMatch(ledger: PlayedLeague, choice: PlayerPreparationChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  const chapter = league?.preparation;
  if (!league || !chapter || chapter.current || chapter.rounds.length >= chapter.eligible.length || !isPreparationChoice(choice)) return ledger;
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

function appendPlayedRound(league: PlayedLeague, row: PlayedLeagueRoundRecord, prepared?: PlayedLeaguePreparationRound): PlayedLeague {
  const settled = { ...league, rounds: [...league.rounds, row] };
  if (!prepared || !league.preparation) return settled;
  const { current: _current, ...chapter } = league.preparation;
  const receipt = preparationReceipt(prepared, chapter.rounds.at(-1));
  return { ...settled, preparation: { ...chapter, rounds: [...chapter.rounds, receipt] } };
}

export function advancePlayedLeague(ledger: PlayedLeague): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league || league.pending || league.rounds.length >= roundCount(league)) return ledger;
  const round = league.rounds.length + 1;
  const chapter = league.preparation;
  const prepared = chapter?.current ?? (chapter && canSkipPlayerPreparation(chapter.version, round)
    ? drawPreparation(league, round, chapter.eligible[round - 1], 'skip', chapter.rounds.at(-1)) : undefined);
  if (chapter && round <= chapter.eligible.length && (!prepared || (prepared.moment && !prepared.decision))) return ledger;
  const row = prepared ? drawPreparedRound(league, prepared) : drawRound(league, round);
  if (prepared && round <= PLAYER_PREPARATION_ROUNDS) return appendPlayedRound(league, row, prepared);
  const kickoff = chapter && !chapter.current && prepared ? { ...league, preparation: { ...chapter, current: prepared } } : league;
  if (league.version === 2 && !league.defenseReceipts?.some(receipt => defenseWindow(league, receipt.round) === defenseWindow(league, round))) {
    const attack = defensiveBreak(league, round, row);
    if (attack) return { ...kickoff, pending: { kind: 'defense', id: attack.moment.id, round } };
  }
  const moment = league.receipt ? null : possibleMoment(league, round, row);
  return moment ? { ...kickoff, pending: { id: moment.id, round } } : appendPlayedRound(league, row, prepared);
}

export function resolvePlayedLeagueGoal(ledger: PlayedLeague, id: string, choice: PlayedLeagueGoalChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league?.pending || league.pending.kind !== undefined || league.pending.id !== id || !isChoice(choice)) return ledger;
  const moment = possibleMoment(league, league.pending.round);
  if (!moment) return ledger;
  const { row, receipt } = resolveMoment(league, moment, choice);
  const { pending: _pending, ...settled } = league;
  return { ...appendPlayedRound(settled, row, latePreparation(league, moment.round)), receipt };
}

export function resolvePlayedLeagueDefense(ledger: PlayedLeague, id: string, choice: PlayedLeagueDefenseChoice): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (league?.pending?.kind !== 'defense' || league.pending.id !== id) return ledger;
  const attack = defensiveBreak(league, league.pending.round);
  const result = attack && resolveBreak(attack, choice);
  if (!result) return ledger;
  const { pending: _pending, ...settled } = league;
  return { ...appendPlayedRound(settled, result.row, latePreparation(league, league.pending.round)),
    defenseReceipts: [...(league.defenseReceipts ?? []), result.receipt] };
}

export function settlePlayedLeagueTiebreak(ledger: PlayedLeague, id: string): PlayedLeague {
  const league = readPlayedLeague(ledger);
  if (!league || league.rounds.length !== roundCount(league)) return ledger;
  const settled = league.tiebreaks ?? [];
  const next = rankLeague(league).ties[settled.length];
  if (!next || next.id !== id) return ledger;
  return { ...league, tiebreaks: [...settled, playNeutralTiebreak(league, next)] };
}

function fixturesOf(league: PlayedLeague) {
  const calendar = calendarOf(league);
  const dates = league.book || league.championship ? bookCalendar(league)?.dates : undefined;
  const mine = ownSlot(league);
  return Array.from({ length: roundCount(league) }, (_, index) => {
    const round = index + 1;
    const held = league.rounds[index];
    const defense = league.defenseReceipts?.find(receipt => receipt.round === round);
    const matches = roundAt(league, round, calendar).map(([home, away], match): PlayedLeagueFixture => ({
      id: `${league.edition}-week-${round}-${match}`, round, home: league.members[home].club, away: league.members[away].club,
      homeGoals: held?.scores[match][0] ?? null, awayGoals: held?.scores[match][1] ?? null,
      ...(dates ? { date: dates[index] } : {}),
      ...(held && (home === mine || away === mine) ? { appearance: held.appearance, goals: held.goals } : {}),
      ...(defense && (home === mine || away === mine) ? { defense } : {}),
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

export function playedLeagueCompletedMatches(
  view: Pick<PlayedLeagueView, 'league' | 'year'> & { worldId?: string }, matches: readonly PlayedLeagueFixture[],
  stage: 'regular' | 'postseason' = 'regular',
) {
  return indexCompletedMatches({
    sport: 'soccer', competition: FORMAT[view.league].competition, startYear: view.year,
    ...(view.worldId ? { worldId: view.worldId } : {}),
  }, matches.map(({ id, round, date, home, away, homeGoals, awayGoals }) => ({
    id, stage, round, home, away, homeScore: homeGoals, awayScore: awayGoals, ...(date !== undefined ? { date } : {}),
  })));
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

export function playedLeagueOwnResults(ledger: PlayedLeague, afterRound = 0): PlayedLeagueFixture[] {
  const league = readPlayedLeague(ledger);
  return league ? fixturesOf(league).slice(afterRound, league.rounds.length).map(({ matches }) =>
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

export function playedLeagueView(ledger: PlayedLeague): PlayedLeagueView | null {
  const league = readPlayedLeague(ledger);
  if (!league) return null;
  const { standings: table, ties } = rankLeague(league);
  const rounds = fixturesOf(league);
  const roundsPlayed = league.rounds.length;
  const minutesPlayed = sumContestMinutes(rounds.slice(0, roundsPlayed).flatMap(({ matches }) =>
    matches.flatMap(({ id, appearance }) => appearance ? [{ fixtureId: id, minutes: appearance.offAt - appearance.onAt }] : []),
  ));
  const totalRounds = roundCount(league);
  const { qualifiedPlaces, relegationPlaces, promotionPlaces } = FORMAT[league.league];
  const pending = league.pending && !league.pending.kind ? possibleMoment(league, league.pending.round) : null;
  const defensePending = league.pending?.kind === 'defense' ? defensiveBreak(league, league.pending.round)?.moment ?? null : null;
  const heldTiebreak = ties[league.tiebreaks?.length ?? 0];
  const tiebreak = heldTiebreak ? { id: heldTiebreak.id, clubs: heldTiebreak.clubs, firstPlace: heldTiebreak.firstPlace, lastPlace: heldTiebreak.lastPlace } : null;
  const tiebreakResults = league.tiebreaks?.flatMap(receipt => receipt.matches.map(({ clubs, score, penalties, winner }) => ({
    clubs: clubs.map(slot => league.members[slot].club) as [string, string], score, penalties, winner: league.members[winner].club,
  }))) ?? [];
  const preparation = preparationView(league);
  const book = projectMatchBook(league, rounds)?.view;
  const nextOwn = rounds[roundsPlayed]?.matches.find(match => match.home === league.club || match.away === league.club) ?? null;
  const estimates = league.strength ? premierClubEstimates(league.strength, league.members) : undefined;
  const opponent = estimates?.find(entry => entry.club === (nextOwn?.home === league.club ? nextOwn.away : nextOwn?.home));
  return {
    league: league.league, year: league.year, club: league.club, totalRounds, roundsPlayed,
    state: defensePending ? 'defense' : pending ? 'goal' : tiebreak ? 'tiebreak' : roundsPlayed === totalRounds ? 'finished' : 'playing',
    table, rounds, nextOwn,
    pending, defensePending, defenseReceipts: league.defenseReceipts ?? [], tiebreak, tiebreakResults, receipt: league.receipt ?? null, stats: leagueStats(league), minutesPlayed,
    ownPlace: roundsPlayed ? table.find(row => row.club === league.club)!.place : null,
    qualifiedPlaces, relegationPlaces, promotionPlaces,
    ...(preparation ? { preparation } : {}),
    ...(book ? { book } : {}),
    ...(estimates ? { clubEstimates: { own: estimates[ownSlot(league)], ...(opponent ? { opponent } : {}) } } : {}),
  };
}
