/**
 * Round 467: the books. His words: "Finances: ticket and concession pricing
 * with fan and board reactions, sponsor offers (good and bad brands, local
 * or global, negotiable), a full projected finances screen: player wages,
 * staff wages, travel, transfer income, everything a club spends and earns."
 *
 * What was already here and is kept: Round 171's ticket policy, gate and
 * ground, Round 200's three sponsor shapes, Round 436's summer carry. This
 * module adds, on top of them and in one block on the save (`books`):
 *
 *   CONCESSIONS. Food and drink money per head, three prices, folded into
 *   gatePricePerFan so the gate identity simFinance holds (a home gate is
 *   exactly crowd times money a head, nothing else touches the kitty on a
 *   match day) keeps holding. The stadium facility lifts the per head figure.
 *
 *   THE GATE, and it is NOT the fan mood. One number, 0 to 100, opening on
 *   50, stored as `books.fanMood` because a save carries that key and
 *   renaming it would cost every mid season ledger on disk. Every week it
 *   moves 15 percent of the way to a target built from your prices, your
 *   sponsor and the last five results, and it reaches exactly 50 on standard
 *   prices, a clean sponsor and level form, which is where the crowd
 *   multiplier reads exactly 1. It is slow on purpose: a crowd does not turn
 *   up or stay away the day after a result. It feeds the home crowd (0.9x on
 *   the floor, 1.1x on the ceiling) and nothing else.
 *   THE FAN MOOD the player reads is Round 465's header meter and only that
 *   (src/lib/clubManagerMeters.ts). This round first shipped its own words
 *   for this number, and the two sat an inch apart on the hub saying
 *   different things, which is what the review of the batch found. Nothing
 *   here labels this number now, and nothing should.
 *
 *   THE BOARD reads money: premium prices buy a point of confidence when
 *   set, fair prices cost one, and a bad sponsor's cheque buys one.
 *
 *   SPONSORS. The three shapes stay, and every offer now carries a reach
 *   (local or global) and a hidden ceiling you can push at: each push asks
 *   six percent more, the brand walks when the ask passes its ceiling, and
 *   a walked brand stays walked for the season. A fourth offer comes from a
 *   bad brand (bookmakers, lenders, the like, every one invented and checked
 *   against real companies by simSponsors): it pays 1.35x the safe cheque,
 *   takes six off the fan meter for as long as the shirt carries it and
 *   eight off where the gate is heading, and the desk says so.
 *
 *   THE LEDGER. Player wages (the weekly bill the contracts desk already
 *   prices, charged per calendar week), staff wages (from the academy's
 *   coaching, recruitment and building levels, the scouts on the road and,
 *   since Round 471, the four men on the staff desk), staff fees (what
 *   hiring and paying off those four costs, which DOES leave the kitty),
 *   travel (per away trip, dearer for a bigger club and for Europe), the
 *   gate split into tickets and concessions, sponsor money as it lands, and
 *   transfers in and out from the season's deals. Wages and travel are the
 *   club's running costs and the screen says so: the engine has never taken
 *   them out of the transfer kitty (the board sets the kitty with them
 *   covered, and the wage ceiling is the board's patience, not a deduction),
 *   so the ledger reports them without inventing a second account.
 *
 *   THE PROJECTION. Actual to date plus the rest of the season at today's
 *   rates: the wage bill times the weeks left, the crowd the engine expects
 *   at your ground at today's prices (Round 618: the same stature, ticket,
 *   ground, mood and finance tree factors the gate draws from, never the
 *   gates banked so far, which are a noisier estimate of the same number)
 *   times the home games the
 *   fixture list is certain of, travel for the away trips it is certain of.
 *   Include a guaranteed tie while the opponent is still in a play-off.
 *   Later rounds that depend on future results are left out,
 *   which the screen says. scripts/simClubManagerFinances.mjs measures how
 *   far the projection at week N lands from the season's closed ledger.
 */
import type { CareerState, Competition, SponsorOffer } from '@/lib/clubManager';
import {
  CROWD_BANDS, CROWD_CAP, CUSTOM_CROWD_FLOOR,
  TICKET_TIERS, clubDefFor, eraClubDefFor, fixtureFor, gatePricePerFan, isHistoricEra,
  evalWorldComp, uclParticipant, uelParticipant,
  money, severanceBill, signSponsorWith, sponsorOffers, wageBill, WAGE_ROOM_STEP, boughtWageRoomOf,
} from '@/lib/clubManager';
import { facilityLevel, facilitiesOf, stadiumConcessionMult } from '@/lib/clubManagerFacilities';
import { seniorClubSpend, seniorProjectSpend } from '@/lib/clubManagerSecondClub';
import { seasonExchangeSpend } from '@/lib/clubManagerBuybacks';
import { seasonAppearanceFeeSpend } from '@/lib/clubManagerAppearanceFees';
import { seasonSellOnIncome } from '@/lib/clubManagerSellOns';
import { seasonTransferInstalmentSpend, transferInstalmentDesk } from '@/lib/clubManagerTransferInstalments';
/* Round 471: the four staff posts pay a wage every week and cost fees when
   you change them, so both belong in this ledger. */
import { staffOf, staffPayrollWeekly } from '@/lib/clubManagerStaff';
/* Round 618: the finance tree's edge on money a head, so the projected gate is
   the gate's own expectation to the pound. clubManagerXp imports only a type
   from the engine, so there is no cycle. */
import { gateEdge } from '@/lib/clubManagerXp';
import { fanMeter } from '@/lib/clubManagerMeters';
/* Round 1593: the weeks a season charges (a night is never one); worldNights.ts imports nothing from the engine. */
import { tickingWeeksLeft } from '@/lib/worldNights';
import { LEAGUE_PHASE_SHAPES, UCL_LEAGUE, type LeaguePhaseRow } from '@/lib/uclLeaguePhase';

export type ConcessionTier = 0 | 1 | 2;

export const CONCESSION_TIERS = [
  { label: 'Cheap food', emoji: '\u{1F35F}', priceMult: 0.7, blurb: 'Pies at cost. The fans love you for it.' },
  { label: 'Standard', emoji: '\u{1F964}', priceMult: 1.0, blurb: 'Ground prices. Nobody cheers, nobody moans.' },
  { label: 'Premium', emoji: '\u{1F37E}', priceMult: 1.4, blurb: 'Hospitality margins. The fans notice the bill.' },
] as const;

export const BOOKS_VERSION = 1;
export const FAN_MOOD_START = 50;

export interface ShirtSalesLedger {
  v: 1;
  weeks: number;
  openingPence: number;
  grossPence: number;
  costPence: number;
  paidPence: number;
}

export interface SeasonLedger {
  /** Calendar weeks charged so far. */
  weeks: number;
  homeGames: number;
  awayTrips: number;
  /** All in millions. */
  tickets: number;
  concessions: number;
  sponsor: number;
  playerWages: number;
  staffWages: number;
  travel: number;
  /** U21 fees actually paid since the club started recording them. */
  youthProgramme?: number;
  /** Academy improvements and scout trips paid from this season's budget. */
  academySpend?: number;
  /** Professional contract fees for academy graduates, in millions. */
  academySignings?: number;
  hearingCosts?: number;
  /** Absent on old saves; null means the retail record is unavailable. */
  shirts?: ShirtSalesLedger | null;
}

/** A closed season: the ledger plus the lines the engine already keeps elsewhere. */
export interface ClosedLedger extends SeasonLedger {
  transferIn: number;
  transferOut: number;
  facilities: number;
  /** Round 471: fees and severance on the staff desk. */
  staffFees: number;
  income: number;
  spend: number;
  result: number;
}

export interface ClubBooks {
  v: number;
  concessionTier: ConcessionTier;
  fanMood: number;
  season: SeasonLedger;
  lastSeason: ClosedLedger | null;
  /** Sponsor offer id to how many times you pushed it this season. */
  pushed: Record<string, number>;
  /** Sponsor offer ids that pulled their offer after one push too many. */
  walked: string[];
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const wageRoomSpend = (state: CareerState): number => round2(boughtWageRoomOf(state) / WAGE_ROOM_STEP.weekly * WAGE_ROOM_STEP.cost);
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const ERA_MONEY = 0.75;

function eraHistOf(state: Pick<CareerState, 'eraId'>): boolean {
  return !!state.eraId && isHistoricEra(state.eraId);
}

function careerTier(state: Pick<CareerState, 'clubName' | 'eraId'>): 1 | 2 | 3 | 4 {
  return (eraHistOf(state) ? eraClubDefFor(state.clubName, state.eraId) : clubDefFor(state.clubName)).tier;
}

const SHIRT_CASH_PENCE = 1_000_000;
const SHIRT_PENCE_PER_M = 100_000_000;

export function emptyShirtSales(openingPence = 0): ShirtSalesLedger {
  return { v: 1, weeks: 0, openingPence, grossPence: 0, costPence: 0, paidPence: 0 };
}

export function shirtPendingPence(ledger: ShirtSalesLedger): number {
  return ledger.openingPence + ledger.grossPence - ledger.costPence - ledger.paidPence;
}

/** Missing legacy retail starts at zero, without changing the saved books. */
export function readShirtSales(value: unknown): ShirtSalesLedger | null {
  if (value === undefined) return emptyShirtSales();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const ledger = value as ShirtSalesLedger;
  if (ledger.v !== 1 || !['weeks', 'openingPence', 'grossPence', 'costPence', 'paidPence']
    .every(key => Number.isSafeInteger(ledger[key as keyof ShirtSalesLedger]) && ledger[key as keyof ShirtSalesLedger] >= 0)) return null;
  const pending = shirtPendingPence(ledger);
  return ledger.openingPence < SHIRT_CASH_PENCE && ledger.costPence <= ledger.grossPence
    && Number.isSafeInteger(ledger.openingPence + ledger.grossPence)
    && ledger.paidPence % SHIRT_CASH_PENCE === 0 && Number.isSafeInteger(pending)
    && pending >= 0 && pending < SHIRT_CASH_PENCE ? ledger : null;
}

/** Fictional weekly shop rates, based on club stature and the displayed fan reading. */
export function shirtSalesForWeek(state: CareerState): { grossPence: number; costPence: number } {
  const units = Math.floor([1600, 600, 240, 80][careerTier(state) - 1] * (0.5 + fanMeter(state).shown / 100));
  const scale = eraHistOf(state) ? ERA_MONEY : 1;
  return { grossPence: Math.round(units * 5000 * scale), costPence: Math.round(units * 2000 * scale) };
}

/** Keep every penny; only whole cash batches leave the club's pending balance. */
export function settleShirtSales(ledger: ShirtSalesLedger, quote: { grossPence: number; costPence: number }, weeks = 1): { ledger: ShirtSalesLedger; cashPence: number } | null {
  if (!readShirtSales(ledger) || ![weeks, quote.grossPence, quote.costPence].every(n => Number.isSafeInteger(n) && n >= 0)
    || quote.costPence > quote.grossPence) return null;
  const next = { ...ledger, weeks: ledger.weeks + weeks, grossPence: ledger.grossPence + quote.grossPence * weeks, costPence: ledger.costPence + quote.costPence * weeks };
  const cashPence = Math.floor(shirtPendingPence(next) / SHIRT_CASH_PENCE) * SHIRT_CASH_PENCE;
  next.paidPence += cashPence;
  return readShirtSales(next) ? { ledger: next, cashPence } : null;
}

export function emptyLedger(openingPence = 0): SeasonLedger {
  return { weeks: 0, homeGames: 0, awayTrips: 0, tickets: 0, concessions: 0, sponsor: 0, playerWages: 0, staffWages: 0, travel: 0, shirts: emptyShirtSales(openingPence) };
}

const LEDGER_KEYS: (keyof SeasonLedger)[] = ['weeks', 'homeGames', 'awayTrips', 'tickets', 'concessions', 'sponsor', 'playerWages', 'staffWages', 'travel'];

function isLedger(l: unknown): l is SeasonLedger {
  if (!l || typeof l !== 'object' || Array.isArray(l)) return false;
  const o = l as Record<string, unknown>;
  return LEDGER_KEYS.every(k => typeof o[k] === 'number' && Number.isFinite(o[k] as number) && (o[k] as number) >= 0);
}

function isClosed(l: unknown): l is ClosedLedger {
  if (!isLedger(l)) return false;
  const o = l as unknown as Record<string, unknown>;
  return ['transferIn', 'transferOut', 'facilities', 'income', 'spend', 'result']
    .every(k => typeof o[k] === 'number' && Number.isFinite(o[k] as number));
}

/** True when the block on the save is exactly the shape this round writes. */
export function isValidBooks(b: unknown): b is ClubBooks {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return false;
  const o = b as Record<string, unknown>;
  return o.v === BOOKS_VERSION
    && (o.concessionTier === 0 || o.concessionTier === 1 || o.concessionTier === 2)
    && typeof o.fanMood === 'number' && Number.isFinite(o.fanMood) && o.fanMood >= 0 && o.fanMood <= 100
    && isLedger(o.season)
    && (o.lastSeason === null || isClosed(o.lastSeason))
    && !!o.pushed && typeof o.pushed === 'object' && !Array.isArray(o.pushed)
    && Object.values(o.pushed as Record<string, unknown>).every(n => Number.isInteger(n) && (n as number) >= 0)
    && Array.isArray(o.walked) && (o.walked as unknown[]).every(s => typeof s === 'string');
}

function defaultBooks(): ClubBooks {
  return { v: BOOKS_VERSION, concessionTier: 1, fanMood: FAN_MOOD_START, season: emptyLedger(), lastSeason: null, pushed: {}, walked: [] };
}

/** The books, repaired in place when missing or mangled. Fails closed on shape. */
export function ensureBooks(state: CareerState): ClubBooks {
  if (!isValidBooks(state.books)) state.books = defaultBooks();
  return state.books as ClubBooks;
}

/** The books for reading, never writing. */
export function booksOf(state: CareerState): ClubBooks {
  return isValidBooks(state.books) ? state.books : defaultBooks();
}

/** A private copy of the books to write into, so a caller never mutates the state it was handed. */
function cloneBooks(state: CareerState): ClubBooks {
  const b = booksOf(state);
  return { ...b, season: { ...b.season }, pushed: { ...b.pushed }, walked: [...b.walked], lastSeason: b.lastSeason ? { ...b.lastSeason } : null };
}

function hearingSpend(season: SeasonLedger): number {
  const amount = season.hearingCosts;
  return typeof amount === 'number' && Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function youthProgrammeSpend(season: SeasonLedger): number {
  const paid = season.youthProgramme;
  return typeof paid === 'number' && Number.isSafeInteger(paid) && paid > 0 ? paid : 0;
}

export function academySpend(season: SeasonLedger): number {
  const paid = season.academySpend;
  return typeof paid === 'number' && Number.isSafeInteger(paid) && paid > 0 ? paid : 0;
}

export function validAcademyFee(amount: unknown): amount is number {
  return typeof amount === 'number' && amount >= 0 && Number.isSafeInteger(Math.round(amount * 100)) && round2(amount) === amount;
}

export function signingSpend(season: SeasonLedger): number {
  return validAcademyFee(season.academySignings) ? season.academySignings : 0;
}

/** Record the charge on the same copy as the transfer budget. Free entry preserves the full balance. */
function payAcademyCost(state: CareerState, fee: number, line: 'youthProgramme' | 'academySpend' | 'academySignings'): CareerState | null {
  const valid = line === 'academySignings' ? validAcademyFee : Number.isSafeInteger;
  if (!valid(fee) || fee < 0 || !Number.isFinite(state.budget) || state.budget < fee) return null;
  if (fee === 0) return state;
  const books = cloneBooks(state);
  const previous = books.season[line] ?? 0;
  if (!valid(previous) || previous < 0) return null;
  const total = line === 'academySignings' ? round2(previous + fee) : previous + fee;
  if (!valid(total)) return null;
  books.season[line] = total;
  return { ...state, budget: round2(state.budget - fee), books };
}

export function payAcademySigning(state: CareerState, fee: number): CareerState | null {
  return payAcademyCost(state, fee, 'academySignings');
}

export function payYouthProgramme(state: CareerState, fee: number): CareerState | null {
  return payAcademyCost(state, fee, 'youthProgramme');
}

export function payAcademyExpense(state: CareerState, fee: number): CareerState | null {
  return payAcademyCost(state, fee, 'academySpend');
}

/* ---------- money a head ---------- */

/** Food and drink per fan in pounds: stature, your concession price, the stadium, and era money. */
export function concessionPerFan(state: CareerState): number {
  const base = [8, 6.5, 5.5, 4][careerTier(state) - 1] ?? 4;
  const tier = CONCESSION_TIERS[booksOf(state).concessionTier];
  return round2(base * tier.priceMult * stadiumConcessionMult(facilityLevel(state, 'stadium')) * (eraHistOf(state) ? ERA_MONEY : 1));
}

/** The ticket half of the money a head, which is what gatePricePerFan read before this round. */
export function ticketPerFan(state: CareerState): number {
  return round2(gatePricePerFan(state) - concessionPerFan(state));
}

/* ---------- the fans ---------- */

/** The home crowd's multiplier from mood: 0.9 on the floor, exactly 1 at 50, 1.1 on the ceiling. */
export function fanCrowdMult(state: CareerState): number {
  return 0.9 + 0.2 * (booksOf(state).fanMood / 100);
}

const TICKET_MOOD = [8, 0, -8];
const CONCESSION_MOOD = [5, 0, -6];
export const BAD_SPONSOR_MOOD = -8;

/**
 * Where the GATE is heading: prices, the shirt and the last five results.
 *
 * This number is not the fan mood the player reads. The mood is the header
 * meter (src/lib/clubManagerMeters.ts, fanMeter), it is derived fresh on
 * every render and it is the only thing anywhere that puts a word to how the
 * supporters feel. This one is slower and unlabelled: how full the ground is
 * running, drifting a sixth of the way toward the target every week, because
 * a crowd does not turn up or stay away the day after a result. It moves the
 * gate and nothing else. Do not print it, and do not write a function that
 * turns it into a word: the one that existed (fanMoodLabel, deleted here)
 * put a second, contradicting fan mood on the same screen as the meter, one
 * saying Turning while the other said Onside, which is what the review of
 * this round found.
 */
export function gateMoodTarget(state: CareerState): number {
  const books = booksOf(state);
  const ticket = TICKET_MOOD[state.finance?.ticketTier ?? 1] ?? 0;
  const food = CONCESSION_MOOD[books.concessionTier] ?? 0;
  const shirt = state.sponsor?.rep === 'bad' ? BAD_SPONSOR_MOOD : 0;
  const form = (state.form ?? []).reduce((s, f) => s + (f === 'W' ? 2 : f === 'L' ? -2 : 0), 0);
  return clamp(FAN_MOOD_START + ticket + food + shirt + form, 0, 100);
}

/** What the fans and the board make of a ticket price, for the screen. The
 *  fan numbers are the header meter's own terms (FAN_TICKET_TERMS), because
 *  that meter is the only fan mood on the game and the desk must not quote a
 *  different one. */
export function ticketReaction(tier: 0 | 1 | 2): { fans: string; board: string } {
  if (tier === 0) return { fans: 'Fans warm to it (+4 on the meter, and the ground fills up over the weeks).', board: 'The board docks a point of confidence the day you set it.' };
  if (tier === 2) return { fans: 'Fans cool on it (-5 on the meter, and the ground empties over the weeks).', board: 'The board adds a point of confidence the day you set it.' };
  return { fans: 'Fans are neutral.', board: 'The board are neutral.' };
}

export function concessionReaction(tier: ConcessionTier): { fans: string; board: string } {
  if (tier === 0) return { fans: 'Fans warm to it (+3 on the meter).', board: 'The board shrug.' };
  if (tier === 2) return { fans: 'Fans cool on it (-4 on the meter).', board: 'The board shrug.' };
  return { fans: 'Fans are neutral.', board: 'The board are neutral.' };
}

/** Change the ticket price with the reactions on top of Round 171's free switch. */
export function setTicketPolicy(career: CareerState, tier: 0 | 1 | 2): CareerState {
  const prev = career.finance?.ticketTier ?? 1;
  const state: CareerState = { ...career };
  const fin = career.finance ?? { ticketTier: 1 as const, groundUpgrades: 0, seasonGate: 0, lastGate: null };
  state.finance = { ...fin, ticketTier: tier };
  if (tier === prev) return state;
  const books = cloneBooks(state);
  books.fanMood = clamp(round1(books.fanMood + (tier === 0 ? 3 : tier === 2 ? -4 : 0)), 0, 100);
  state.books = books;
  /* The floor is 1, not 0, because since Round 465 ZERO IS THE SACK: the
     header meter reads this number and prints "Sacked" at zero, and the
     engine only ever sacks anybody at a final whistle. This desk shipped
     beside that round with the old floor of 0, so a manager on his last
     point who chose fair prices sat on 0 reading "Sacked" while still in a
     job and still playing. Every between-matches path that takes board
     confidence away floors at 1 for that reason (answerPress and
     respondApproach in clubManager.ts do the same); the ones that add can
     clamp where they like. */
  state.boardConfidence = clamp(state.boardConfidence + (tier === 0 ? -1 : tier === 2 ? 1 : 0), 1, 100);
  return state;
}

export function setConcessionTier(career: CareerState, tier: ConcessionTier): CareerState {
  const prev = booksOf(career).concessionTier;
  const state: CareerState = { ...career };
  const books = cloneBooks(state);
  books.concessionTier = tier;
  if (tier !== prev) books.fanMood = clamp(round1(books.fanMood + (tier === 0 ? 2 : tier === 2 ? -3 : 0)), 0, 100);
  state.books = books;
  return state;
}

/* ---------- the running costs ---------- */

/**
 * Staff wages a week in thousands: the academy's people, the scouts on the
 * road, and since Round 471 the four men on the staff desk, whose own wages
 * already carry the era's money so they are added after the scaling rather
 * than through it.
 */
export function staffWagesWeekly(state: CareerState): number {
  const a = state.academy;
  const coaching = a?.coaching ?? 8;
  const recruitment = a?.recruitment ?? 8;
  const building = a?.facilities ?? 8;
  const scouts = a?.scouts?.length ?? 0;
  const k = 20 + 3 * coaching + 2 * recruitment + 2 * building + 6 * scouts;
  return Math.round(k * (eraHistOf(state) ? ERA_MONEY : 1)) + staffPayrollWeekly(state);
}

function europeanTrip(competition: Competition): boolean {
  return competition === 'uclGroup' || competition === 'uclKo' || competition === 'uel';
}

/** One away trip in millions: dearer for a bigger club, dearer again for Europe. */
export function travelCost(state: CareerState, competition: Competition): number {
  const base = [0.12, 0.09, 0.06, 0.04][careerTier(state) - 1] ?? 0.04;
  /* Round 1593: a Europa League trip is a European one. */
  const europe = europeanTrip(competition) ? 2.5 : 1;
  return round3(base * europe * (eraHistOf(state) ? ERA_MONEY : 1));
}

/* ---------- the ledger, written from the engine's private copy ---------- */

/** Every calendar week: wages, staff, and the fans drifting to where the prices put them. */
export function tickBooks(state: CareerState): void {
  const books = ensureBooks(state);
  const s = books.season;
  s.weeks += 1;
  s.playerWages = round3(s.playerWages + wageBill(state) / 1000);
  s.staffWages = round3(s.staffWages + staffWagesWeekly(state) / 1000);
  const retail = readShirtSales(s.shirts);
  const sale = retail ? settleShirtSales(retail, shirtSalesForWeek(state)) : null;
  s.shirts = sale?.ledger ?? null;
  if (sale && sale.cashPence > 0) state.budget = round2(state.budget + sale.cashPence / SHIRT_PENCE_PER_M);
  const target = gateMoodTarget(state);
  books.fanMood = clamp(round1(books.fanMood + (target - books.fanMood) * 0.15), 0, 100);
}

/** A home gate just landed in the kitty: split it into tickets and food, on the crowd that paid it. */
export function noteHomeGate(state: CareerState, attendance: number, gate: number): void {
  const s = ensureBooks(state).season;
  const food = round2(Math.min(gate, (attendance * concessionPerFan(state)) / 1e6));
  s.homeGames += 1;
  s.concessions = round2(s.concessions + food);
  s.tickets = round2(s.tickets + (gate - food));
}

/** An away day: the coach, the flight, the hotel. */
export function noteAwayTrip(state: CareerState, competition: Competition): void {
  const s = ensureBooks(state).season;
  s.awayTrips += 1;
  s.travel = round3(s.travel + travelCost(state, competition));
}

/** Sponsor money that just landed in the kitty, at signing or at the summer. */
export function noteSponsorIncome(state: CareerState, amount: number): void {
  if (!(amount > 0)) return;
  const s = ensureBooks(state).season;
  s.sponsor = round2(s.sponsor + amount);
}

/* ---------- the projection ---------- */

export interface ProjectionLine {
  id: string;
  label: string;
  /** Millions to date. */
  actual: number;
  /** Millions projected to season end. */
  projected: number;
  /** True when the line moves the transfer kitty; false for the club's running costs. */
  kitty: boolean;
  unavailable?: boolean;
  projectionUnavailable?: boolean;
  note?: string;
}

export interface FinanceProjection {
  weeksPlayed: number;
  weeksLeft: number;
  homeGamesLeft: number;
  awayTripsLeft: number;
  income: ProjectionLine[];
  spend: ProjectionLine[];
  incomeActual: number;
  incomeProjected: number;
  spendActual: number;
  spendProjected: number;
  resultActual: number;
  resultProjected: number;
  /** The sponsor bonus that would pay at the summer if the season earns it. Not in any total. */
  possibleBonus: number;
  /** What the projection does not count, said plainly. */
  caveat: string;
}

type PossibleTie = { weight: number; drawEnough: boolean };

// With one league game left, count the results that would clinch at least
// one two-leg tie. Rivals playing each other cannot both take three points.
// Award every points tie to the rival. Never consult an unplayed score.
function lastNightOutlook(
  table: LeaguePhaseRow[], games: number, fixtures: { home: string; away: string }[],
  club: string, cutoff: number,
): { certain: true } | ({ certain: false } & PossibleTie) | null {
  const rows = new Map(table.map(row => [row.club, row]));
  const field = new Set(fixtures.flatMap(f => [f.home, f.away]));
  const mine = rows.get(club);
  if (!mine || rows.size !== table.length || field.size !== rows.size || fixtures.length * 2 !== rows.size ||
      table.some(row => !field.has(row.club) || row.w + row.d + row.l !== games - 1)) return null;

  const { winPoints: win, drawPoints: draw } = UCL_LEAGUE;
  const clinches = (points: number, opponentPoints: number) => {
    const target = mine.pts + points;
    let above = 0;
    for (const { home, away } of fixtures) {
      const h = rows.get(home)!.pts, a = rows.get(away)!.pts;
      if (home === club || away === club) {
        above += Number((home === club ? a : h) + opponentPoints >= target);
      } else {
        const rivals = (x: number, y: number) => Number(h + x >= target) + Number(a + y >= target);
        above += Math.max(rivals(win, 0), rivals(draw, draw), rivals(0, win));
      }
    }
    return above < cutoff;
  };
  if (clinches(0, win)) return { certain: true };
  if (!clinches(win, 0)) return null;
  // A conservative forecast, separate from guaranteed fixtures. Use the
  // competition's observed result mix, excluding any route that needs help.
  const drawEnough = clinches(draw, draw);
  const qualifying = table.reduce((n, row) => n + row.w + (drawEnough ? row.d : 0), 0);
  return { certain: false, drawEnough, weight: qualifying / (table.length * (games - 1)) };
}

/** The home games and away trips the fixture list is certain of from this week. */
export function certainFixturesLeft(state: CareerState): { home: number; away: number; euroAway: number } {
  const { home, away, euroAway } = fixtureOutlook(state);
  return { home, away, euroAway };
}

function fixtureOutlook(state: CareerState) {
  let home = 0, away = 0, euroAway = 0;
  let possibleTie: PossibleTie | undefined;
  /* fixtureFor answers null for a cup or knockout round that has not been
     drawn yet and for a competition the club is out of, so walking the
     calendar with it counts exactly the fixtures the club is certain of. */
  for (let i = state.week; i < state.calendar.length; i++) {
    const entry = state.calendar[i];
    if (entry.type === 'window') continue;
    const fx = fixtureFor(state, entry);
    if (!fx) continue;
    if (fx.home === true) home += 1;
    else if (fx.home === false) {
      away += 1;
      // A modern uclNight resolves to a league or knockout fixture. Match
      // the competition charged by noteAwayTrip when the game is played.
      if (europeanTrip(fx.competition)) euroAway += 1;
    }
  }
  // A club can clinch a two-leg tie before it knows the round or opponent.
  // Count one home and one away only if every possible route has both.
  for (const comp of ['ucl', 'uel'] as const) {
    if (!(comp === 'ucl' ? uclParticipant(state) : uelParticipant(state))) continue;
    const shape = LEAGUE_PHASE_SHAPES[comp];
    const result = evalWorldComp(state, comp);
    if (!result?.table || result.f !== 'l36' || result.table.length !== shape.clubs) continue;
    const place = result.table.findIndex(row => row.club === state.clubName);
    if (place < 0) continue;
    const pendingPair = (stage: 'R16' | 'PO') => {
      const legs = result.nights.flatMap((night, n) => night.stage === stage ? [n] : []);
      return legs.length === 2 && legs.every(n =>
        n >= result.nightsDone && !result.nights[n].fixtures.length && !state.worldComps?.[comp]?.mine?.[n] &&
        state.calendar.some((entry, i) => i >= state.week && entry.night?.k === comp && entry.night.n === n)
      );
    };
    if (result.nightsDone < shape.games) {
      // Assume every rival wins every remaining match and every tiebreak.
      const points = result.table[place].pts;
      const challengers = result.table.filter(row => row.club !== state.clubName &&
        row.pts + (shape.games - row.w - row.d - row.l) * UCL_LEAGUE.winPoints >= points);
      if (!pendingPair('PO') || !pendingPair('R16')) continue;
      if (challengers.length >= shape.playoffTo) {
        const last = result.nights[result.nightsDone];
        if (result.nightsDone !== shape.games - 1 || last?.stage !== 'md' ||
            !state.calendar.slice(state.week).some(entry => entry.night?.k === comp && entry.night.n === result.nightsDone)) continue;
        const outlook = lastNightOutlook(result.table, shape.games, last.fixtures, state.clubName, shape.playoffTo);
        if (!outlook) continue;
        if (outlook.certain === false) {
          possibleTie = outlook;
          continue;
        }
      }
    } else if (place >= shape.direct) continue; // The play-off draw is already in fixtureFor.
    if (!pendingPair('R16')) continue;
    home++;
    away++;
    euroAway++;
  }
  return { home, away, euroAway, possibleTie };
}

/** The mean of one attendance draw: a uniform pick from [lo, hi] scaled by m,
 *  with the ground's ceiling clipping the top of the band.
 *
 *  Why it is not the midpoint times m. The engine clips every DRAW at the
 *  ceiling (matchAttendance), and the mean of a clipped draw sits below the
 *  clipped mean, so a big club with cheap tickets and a warm crowd was
 *  projected about two percent of a gate too high by the old line. The
 *  arithmetic: the part of the band under the ceiling keeps its own average,
 *  the part over it is worth the ceiling and no more. */
function cappedDrawMean(lo: number, hi: number, m: number, cap: number): number {
  if (hi * m <= cap) return ((lo + hi) / 2) * m;
  if (lo * m >= cap) return cap;
  const edgeDraw = cap / m;
  const under = (edgeDraw - lo) / (hi - lo);
  return under * ((lo + edgeDraw) / 2) * m + (1 - under) * cap;
}

/** The crowd the engine expects at one home game: the mean of the draw
 *  matchAttendance makes, off the same bands (CROWD_BANDS), the same ticket,
 *  ground and mood factors and the same ceiling, so the desk holds no second
 *  copy of the crowd model. Round 618 reads it for every projection. */
export function expectedHomeCrowd(state: CareerState): number {
  const custom = state.customClub && state.clubName === state.customClub.name ? state.customClub : null;
  const ticket = TICKET_TIERS[state.finance?.ticketTier ?? 1].crowdMult;
  const fans = fanCrowdMult(state);
  if (custom && custom.capacity) {
    const cap = custom.capacity + (state.finance?.groundUpgrades ?? 0) * 6000;
    return Math.round(cappedDrawMean(Math.round(cap * CUSTOM_CROWD_FLOOR), cap, ticket * fans, cap));
  }
  const [lo, hi] = CROWD_BANDS[careerTier(state)] ?? CROWD_BANDS[4];
  const ground = 1 + 0.12 * (state.finance?.groundUpgrades ?? 0);
  return Math.round(cappedDrawMean(lo, hi, ticket * ground * fans, CROWD_CAP));
}

export function projectFinances(state: CareerState): FinanceProjection {
  const books = booksOf(state);
  const s = books.season;
  const weeksLeft = tickingWeeksLeft(state.calendar, state.week);
  const retail = readShirtSales(s.shirts);
  const retailWeeksLeft = state.calendar.slice(state.week).filter(entry => !entry.night).length;
  const quote = shirtSalesForWeek(state);
  const retailPaid = retail ? retail.paidPence / SHIRT_PENCE_PER_M : 0;
  const retailForecast = retail ? settleShirtSales(retail, quote, retailWeeksLeft) : null;
  const left = fixtureOutlook(state);
  const perFan = gatePricePerFan(state);
  const food = concessionPerFan(state);
  /* Round 618: one projected gate is the engine's own expectation, the crowd
     it draws around times the price a head times the finance tree's edge. It
     used to switch to the average of the gates banked once three were in,
     and that average is a noisier estimate of the same number: the spread of
     a single tier 4 gate is 23 percent of its mean, so three to seven of them
     put a passive club's projection 10 to 19 percent out (the Ajax trace of
     2026-09-15), and the balanced list of Round 617 sent most clubs onto the
     switch by week 5. The expectation also follows a ticket change, a ground
     upgrade or a mood swing at once, where the banked average kept mixing in
     gates taken under the old conditions. */
  const crowd = expectedHomeCrowd(state);
  const perHome = (crowd * perFan * gateEdge(state)) / 1e6;
  /* Round 618: the ledger banks the food at the food rate with no tree edge
     (noteHomeGate) and puts the whole edge into the ticket line, so the
     projection splits a future gate the same way: food at the food rate,
     tickets the rest. The totals never disagreed; the two rows now agree too. */
  const foodLeft = round2(((crowd * food) / 1e6) * left.home);
  const ticketsLeft = round2(perHome * left.home - foodLeft);
  /* Round 619 review: the squad's wages run every week left, but a settlement
     runs only for the weeks it still has, and one that ends in a fortnight is
     not a season's cost. Charging the whole bill for every week left put a
     5 week row on the Finances desk at eleven times what it could still cost. */
  const squadWeekly = wageBill(state) - severanceBill(state);
  const settlementsLeft = (state.severance ?? []).reduce((n, r) => n + r.weekly * Math.min(r.weeksLeft, weeksLeft), 0);
  const wagesLeft = round2((squadWeekly * weeksLeft + settlementsLeft) / 1000);
  const staffLeft = round2((staffWagesWeekly(state) / 1000) * weeksLeft);
  const travelLeft = round2(travelCost(state, 'league') * (left.away - left.euroAway) + travelCost(state, 'uclGroup') * left.euroAway);
  const signings = state.seasonSignings ?? [];
  const transferIn = round2(signings.filter(t => t.dir === 'out').reduce((n, t) => n + t.fee, 0));
  /* Round 507: a signing on fee leaves the same kitty as the transfer fee, so
     the books count both. It is a separate field because the fee column is what the
     selling club got and the news feed prints that number. */
  const transferOut = round2(signings.filter(t => t.dir === 'in').reduce((n, t) => n + t.fee + (t.bonus ?? 0), 0) + seasonExchangeSpend(state) + seasonAppearanceFeeSpend(state));
  const facilities = facilitiesOf(state).seasonSpend;
  /* Round 471: fees and severance on the staff desk. It leaves the kitty, so
     it has to appear here: money that goes and shows up nowhere is a lie the
     projection would tell every week. */
  const staffFees = round2(staffOf(state).seasonSpend);

  const income: ProjectionLine[] = [
    { id: 'tickets', label: 'Tickets', actual: round2(s.tickets), projected: round2(s.tickets + ticketsLeft), kitty: true, note: `${left.home} certain home game${left.home === 1 ? '' : 's'} left` },
    { id: 'concessions', label: 'Food and drink', actual: round2(s.concessions), projected: round2(s.concessions + foodLeft), kitty: true },
    { id: 'shirtSales', label: 'Shirt sales (net paid)', actual: retailPaid, projected: retailForecast ? retailForecast.ledger.paidPence / SHIRT_PENCE_PER_M : retailPaid, kitty: true, unavailable: !retail, projectionUnavailable: !!retail && !retailForecast, note: !retail ? 'record unavailable' : !retailForecast ? 'future estimate unavailable' : `estimate at today's demand, ${retailWeeksLeft} club weeks left` },
    { id: 'sponsor', label: 'Sponsor', actual: round2(s.sponsor), projected: round2(s.sponsor), kitty: true, note: state.sponsor ? 'guaranteed money, landed' : 'no deal' },
    { id: 'transferIn', label: 'Players sold', actual: transferIn, projected: transferIn, kitty: true, note: 'assumes no more deals' },
  ];
  const received = seasonSellOnIncome(state);
  if (received) income.push({ id: 'sellOnIncome', label: 'Sell-ons received', actual: received, projected: received,
    kitty: false, note: 'club income outside the transfer budget' });
  const spend: ProjectionLine[] = [
    { id: 'playerWages', label: 'Player wages', actual: round2(s.playerWages), projected: round2(s.playerWages + wagesLeft), kitty: false, note: `${money(wageBill(state) / 1000)} a week` },
    { id: 'staffWages', label: 'Staff wages', actual: round2(s.staffWages), projected: round2(s.staffWages + staffLeft), kitty: false, note: `${money(staffWagesWeekly(state) / 1000)} a week` },
    { id: 'travel', label: 'Travel', actual: round2(s.travel), projected: round2(s.travel + travelLeft), kitty: false, note: `${left.away} certain away trip${left.away === 1 ? '' : 's'} left` },
    { id: 'transferOut', label: 'Players bought', actual: transferOut, projected: transferOut, kitty: true, note: 'assumes no more deals' },
    { id: 'facilities', label: 'Facilities', actual: round2(facilities), projected: round2(facilities), kitty: true },
    { id: 'staffFees', label: 'Staff fees', actual: staffFees, projected: staffFees, kitty: true, note: 'hires and pay offs' },
  ];
  const chance = left.possibleTie;
  if (chance && chance.weight > 0) {
    // This money is never banked. The gate and trip have the same chance,
    // and disappear together once the last match settles qualification.
    const note = `Estimate only. We counted ${Math.round(100 * chance.weight)}% of the usual amount.`;
    income.push({ id: 'possibleGate', label: 'Possible European home game', actual: 0,
      projected: round2(perHome * chance.weight), kitty: true, note });
    spend.push({ id: 'possibleTrip', label: 'Possible European trip', actual: 0,
      projected: round2(travelCost(state, 'uclGroup') * chance.weight), kitty: false, note });
  }
  const instalmentSpend = seasonTransferInstalmentSpend(state);
  const instalmentsDue = round2(transferInstalmentDesk(state)
    .filter(row => row.status === 'due')
    .reduce((sum, row) => sum + row.amount - row.paid, 0));
  if (instalmentSpend > 0 || instalmentsDue > 0) spend.push({
    id: 'transferInstalments', label: 'Guaranteed transfer instalments', actual: instalmentSpend,
    projected: round2(instalmentSpend + instalmentsDue), kitty: true,
    note: instalmentsDue > 0 ? 'projection includes the full balance currently due' : 'paid from the transfer kitty',
  });
  const roomSpend = wageRoomSpend(state);
  const acquisition = seniorClubSpend(state);
  const project = seniorProjectSpend(state);
  const youth = youthProgrammeSpend(s);
  const academy = academySpend(s);
  const promotion = signingSpend(s);
  if (promotion) spend.push({ id: 'academySignings', label: 'Academy signing fees', actual: promotion, projected: promotion, kitty: true });
  if (academy) spend.push({ id: 'academy', label: 'Academy upgrades and scouting', actual: academy, projected: academy, kitty: true });
  const hearing = hearingSpend(s);
  if (hearing) spend.push({ id: 'hearing', label: 'Financial hearing', actual: hearing, projected: hearing, kitty: true });
  if (youth) spend.push({ id: 'youthProgramme', label: 'U21 programme', actual: youth, projected: youth, kitty: true });
  if (acquisition) spend.push({ id: 'secondClub', label: 'Second club purchase', actual: acquisition, projected: acquisition, kitty: true });
  if (project) spend.push({ id: 'secondClubProject', label: 'Second club project', actual: project, projected: project, kitty: true });
  if (roomSpend > 0) spend.push({ id: 'wageRoom', label: 'Extra wage room', actual: roomSpend, projected: roomSpend, kitty: true });
  const sum = (lines: ProjectionLine[], k: 'actual' | 'projected') => round2(lines.reduce((n, l) => n + l[k], 0));
  const incomeActual = sum(income, 'actual');
  const incomeProjected = sum(income, 'projected');
  const spendActual = sum(spend, 'actual');
  const spendProjected = sum(spend, 'projected');
  return {
    weeksPlayed: s.weeks,
    weeksLeft,
    homeGamesLeft: left.home,
    awayTripsLeft: left.away,
    income,
    spend,
    incomeActual,
    incomeProjected,
    spendActual,
    spendProjected,
    resultActual: round2(incomeActual - spendActual),
    resultProjected: round2(incomeProjected - spendProjected),
    possibleBonus: state.sponsor?.bonus ?? 0,
    caveat: chance && chance.weight > 0
      ? (chance.drawEnough
        ? 'A win or draw puts you through. We estimated one home game and one trip using how often teams have avoided defeat in this competition.'
        : 'A win puts you through. We estimated one home game and one trip using how often teams have won in this competition.')
        + ' Nothing is booked yet. Later rounds and future deals are left out.'
      : 'Counts confirmed games, including European ties where you’re waiting for an opponent. Later rounds and future deals are left out.',
  };
}

/** Close the season's books into one honest record. Pure. */
export function closeLedger(state: CareerState): ClosedLedger {
  const s = booksOf(state).season;
  const signings = state.seasonSignings ?? [];
  const transferIn = round2(signings.filter(t => t.dir === 'out').reduce((n, t) => n + t.fee, 0) + seasonSellOnIncome(state));
  /* Round 507: a signing on fee leaves the same kitty as the transfer fee, so
     the books count both. It is a separate field because the fee column is what the
     selling club got and the news feed prints that number. */
  const transferOut = round2(signings.filter(t => t.dir === 'in').reduce((n, t) => n + t.fee + (t.bonus ?? 0), 0) + seasonExchangeSpend(state) + seasonAppearanceFeeSpend(state) + seasonTransferInstalmentSpend(state));
  const facilities = round2(facilitiesOf(state).seasonSpend);
  const staffFees = round2(staffOf(state).seasonSpend);
  const retail = readShirtSales(s.shirts);
  const income = round2(s.tickets + s.concessions + s.sponsor + transferIn + (retail ? retail.paidPence / SHIRT_PENCE_PER_M : 0));
  const spend = round2(s.playerWages + s.staffWages + s.travel + transferOut + facilities + staffFees + wageRoomSpend(state) + seniorClubSpend(state)
    + seniorProjectSpend(state) + youthProgrammeSpend(s) + academySpend(s) + signingSpend(s) + hearingSpend(s));
  return { ...s, shirts: retail, transferIn, transferOut, facilities, staffFees, income, spend, result: round2(income - spend) };
}

/**
 * The summer. The books are the club's, like the ground and the sponsor:
 * stay and the season's ledger closes into lastSeason with the fans and
 * the prices carried; move and the new club opens fresh books. Must run
 * BEFORE the sponsor block in startNextSeason, so the new season's sponsor
 * money lands in the new season's ledger.
 */
export function rolloverBooks(state: CareerState, career: CareerState, moving: boolean): void {
  if (moving || !isValidBooks(career.books)) { state.books = undefined; return; }
  state.books = {
    ...career.books,
    season: emptyLedger(shirtPendingPence(readShirtSales(career.books.season.shirts) ?? emptyShirtSales())),
    lastSeason: closeLedger(career),
    pushed: {},
    walked: [],
  };
}

/* ---------- sponsors: reach, reputation, and the push ---------- */

export type SponsorReach = 'local' | 'global';
export type SponsorRep = 'good' | 'bad';

/* Invented, like SPONSOR_BRANDS in the engine. simSponsors reads this bank
   too and fails on any real company. The shapes are the ones a supporters'
   trust writes to the paper about: bookmakers, lenders, vapes, a crypto
   exchange.
   THE FIRST DRAFT OF THIS BANK NAMED SIX REAL COMPANIES, found by the review
   of this round on 2026-09-05 and every one of them checked on the web:
   Goldrush is a licensed South African casino and bookmaker, FastCash is a
   lender, Quickfire is a gambling software business Games Global bought from
   Microgaming, NightOwl is a drinks brand and an Australian shop chain,
   RedLine Coin is a crypto firm in Ohio, and Skyhigh is a security company.
   They collided because they were written the way a real bookmaker names
   itself: a marketing idiom, two everyday words pushed together (gold rush,
   quick fire, fast cash, night owl, red line, sky high). The good bank next
   door has never collided because its words are coined instead. So the rule
   for anything added here is the good bank's rule, and simSponsors holds it:
   a coined word plus the trade, never an idiom, and the name searched on the
   web before it ships. Every name below was searched on 2026-09-05 and
   returns no company in its trade. */
export const BAD_SPONSOR_BRANDS = [
  'Lucky Ninety Bets', 'Pellmoor Credit', 'Vapour Lane', 'Ashmill Coin Exchange',
  'Marlstone Casino', 'Ravensmoor Wagers', 'Cobblewick Energy Drinks',
];

export interface SponsorTableOffer extends SponsorOffer {
  reach: SponsorReach;
  rep: SponsorRep;
  /** Times you have pushed this offer this season. */
  pushed: number;
  /** Pushes the brand will take before it walks, 1 to 3. Not shown. */
  ceilingRounds: number;
  /** What the offer paid before any push, for the desk. */
  basePerSeason: number;
}

export const SPONSOR_PUSH_STEP = 0.06;
export const BAD_SPONSOR_MULT = 1.35;

function seedOf(key: string): number {
  let seed = 0;
  for (let i = 0; i < key.length; i++) seed = ((seed * 31) + key.charCodeAt(i)) >>> 0;
  return seed;
}

/**
 * The offers on the desk this season: the engine's three shapes with reach
 * and a hidden ceiling, plus the bad brand, each priced up by the pushes
 * you have made, minus any brand that walked. Deterministic per club and
 * season, so a reload cannot reroll it.
 */
export function sponsorTable(state: CareerState): SponsorTableOffer[] {
  const books = booksOf(state);
  const base = sponsorOffers(state);
  const seed = seedOf(`${state.clubName}|${state.season}|reach`);
  const tier = careerTier(state);
  const safe = base.find(o => o.shape === 'safe') ?? base[0];
  const bad: SponsorOffer = {
    id: 'bad',
    brand: BAD_SPONSOR_BRANDS[seed % BAD_SPONSOR_BRANDS.length],
    shape: 'safe',
    perSeason: round1(safe.perSeason * BAD_SPONSOR_MULT),
    bonus: 0,
    bonusFor: null,
    years: 2,
    pitch: 'The biggest cheque on the table, and the supporters will hate the shirt.',
  };
  const all = [...base, bad];
  return all
    .filter(o => !books.walked.includes(o.id))
    .map((o, i) => {
      const pushed = books.pushed[o.id] ?? 0;
      const reach: SponsorReach = o.id === 'bad' ? 'global'
        : o.shape === 'safe' ? 'global'
          : o.shape === 'performance' ? (tier <= 2 ? 'global' : 'local')
            : 'local';
      const ceilingRounds = 1 + ((seed >>> (i * 3)) % 3);
      return {
        ...o,
        reach,
        rep: o.id === 'bad' ? 'bad' : 'good',
        pushed,
        ceilingRounds,
        basePerSeason: o.perSeason,
        perSeason: round1(o.perSeason * Math.pow(1 + SPONSOR_PUSH_STEP, pushed)),
      };
    });
}

/** Ask the brand for six percent more. Past its ceiling it walks for the season. */
export function pushSponsor(career: CareerState, offerId: string): CareerState | null {
  if (career.sponsor) return null;
  const offer = sponsorTable(career).find(o => o.id === offerId);
  if (!offer) return null;
  const state: CareerState = { ...career };
  const books = cloneBooks(state);
  const pushed = offer.pushed + 1;
  if (pushed > offer.ceilingRounds) {
    books.walked = [...books.walked, offerId];
    delete books.pushed[offerId];
    state.aiHeadlines = [
      `\u{1F6AA} ${offer.brand} have pulled their offer. One ask too many.`,
      ...state.aiHeadlines,
    ].slice(0, 8);
  } else {
    books.pushed[offerId] = pushed;
    const next = round1(offer.basePerSeason * Math.pow(1 + SPONSOR_PUSH_STEP, pushed));
    state.aiHeadlines = [
      `\u{1F4B1} ${offer.brand} came up to ${money(next)} a season.`,
      ...state.aiHeadlines,
    ].slice(0, 8);
  }
  state.books = books;
  return state;
}

/** Sign the offer as it stands on the desk today, pushes and all. */
export function acceptSponsor(career: CareerState, offerId: string): CareerState | null {
  if (career.sponsor) return null;
  const offer = sponsorTable(career).find(o => o.id === offerId);
  if (!offer) return null;
  const signed = signSponsorWith(career, offer);
  const state: CareerState = { ...signed };
  if (state.sponsor) state.sponsor = { ...state.sponsor, rep: offer.rep, reach: offer.reach };
  const books = cloneBooks(state);
  books.season = { ...books.season, sponsor: round2(books.season.sponsor + offer.perSeason) };
  if (offer.rep === 'bad') {
    books.fanMood = clamp(round1(books.fanMood - 6), 0, 100);
    state.boardConfidence = clamp(state.boardConfidence + 1, 0, 100);
  }
  state.books = books;
  return state;
}
