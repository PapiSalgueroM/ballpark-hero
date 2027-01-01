import type { CareerState, SeasonRecord, ClubData, ContractOffer } from './soccerCareerEngine';
import { agentWageMult } from './soccerCareerLife';
import { readTransferBrief } from './soccerCareerTransferBrief';
import { cupFirstAppearanceChoice, cupFirstRotationForSeason } from './soccerCareerCupRotation';
import { chooseLoyalty, quoteLoyalty, readLoyalty, closeLoyaltyForEmployer, loyaltyForfeitEuros } from './soccerCareerLoyalty';

const COACH_REPAIR_ORIGINAL = 26;
const COACH_REPAIR_TARGET = 18;
export const COACH_REPAIR_SELECTION_PERCENT = 8;

type CoachRepairReason = 'injury' | 'suspension' | 'missing-evidence' | 'interrupted' | 'club-changed' | 'retired';
type CoachRepairStatus = 'agreed' | 'repaired' | 'missed' | 'excused';

interface CoachPromiseRepair {
  version: 1;
  id: string;
  club: string;
  previousYear: number;
  reviewYear: number;
  originalTarget: typeof COACH_REPAIR_ORIGINAL;
  originalAppearances: number;
  revisedTarget: typeof COACH_REPAIR_TARGET;
  reviewAppearances: number | null;
  status: CoachRepairStatus;
  reason?: CoachRepairReason;
}

export interface CoachPromiseRepairView extends Omit<CoachPromiseRepair, 'status' | 'version'> {
  status: 'available' | CoachRepairStatus;
  waivesTransferGuarantee: boolean;
}

export type ProgrammeId = 'tactics' | 'position' | 'set_pieces' | 'promise' | 'negotiation' | 'bonuses' | 'adaptation' | 'fitness' | 'captain' | 'loan' | 'loyalty';
export interface SoccerProgrammeReceipt {
  year: number;
  club: string;
  choices: Partial<Record<ProgrammeId, string>>;
  status: 'completed' | 'interrupted';
  outcomes: Partial<Record<ProgrammeId, string>>;
  bonusEuros: number;
  penaltyGoals: number;
  freeKickGoals: number;
  secondaryPosition: string | null;
  promise: 'met' | 'broken' | 'excused' | null;
  coachRepair?: CoachPromiseRepair;
}
export interface SoccerProgrammeState {
  version: 1;
  plan?: { year: number; club: string; choices: Partial<Record<ProgrammeId, string>>; bonusEuros?: number };
  receipts: SoccerProgrammeReceipt[];
  coachRepair?: CoachPromiseRepair;
  secondaryTraining?: { club: string; from: string; target: string; year: number; seasons: number };
  secondaryPosition?: { club: string; primary: string; position: string };
  negotiated?: { year: number; club: string; mode: string; accepted: boolean }[];
  loanBuy?: { year: number; club: string; parent: string; ready: boolean; minimumLeagueApps?: 18 | 26 };
}
export interface ProgrammeEffects {
  appsMult: number; injuryDelta: number; goalMult: number; assistMult: number;
  cleanSheetMult: number; redCardMult: number; yellowCardMult: number;
}
export interface ProgrammeChoice {
  id: string; label: string; effect: string; tradeoff: string; eligible: boolean; reason?: string;
}
export interface ProgrammeView {
  id: ProgrammeId; title: string; description: string; context: string;
  choices: ProgrammeChoice[]; choice: string | null; outcome: string | null; canCancel: boolean;
}

const GROUPS = [['CB', 'LB', 'RB'], ['CDM', 'CM', 'CAM', 'LM', 'RM'], ['ST', 'CF', 'LW', 'RW']];
const IDS: ProgrammeId[] = ['tactics', 'position', 'set_pieces', 'promise', 'negotiation', 'bonuses', 'adaptation', 'fitness', 'captain', 'loan'];
const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const loanMinimum = (choice: string | undefined): 18 | 26 | undefined => choice === 'buy_18' ? 18 : choice === 'buy_26' ? 26 : undefined;
const leagueAppsKnown = (season: SeasonRecord) => count(season.apps) && count(season.leagueApps) && season.leagueApps <= season.apps;
const setPieceDuties = ['penalties', 'free_kicks', 'share_corners', 'lead_corners'];
const cornerDuty = (choice?: string) => choice === 'share_corners' || choice === 'lead_corners';
function passedCornerReview(season: SeasonRecord): boolean {
  return !season.injurySevere && leagueAppsKnown(season) && season.leagueApps! >= 12 && count(season.assists) && season.assists >= 4;
}
function earnedLeadCorners(career: CareerState, year: number): boolean {
  const last = career.seasons[career.seasons.length - 1];
  const record = last?.programme;
  return last?.year === year - 1 && last.club === career.currentClub && last.type === 'playing' && passedCornerReview(last)
    && record?.year === last.year && record.club === last.club && record.status === 'completed' && cornerDuty(record.choices?.set_pieces);
}
function validChoices(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const known: Partial<Record<ProgrammeId, string[]>> = { tactics: ['finisher', 'creator', 'cover'], set_pieces: setPieceDuties, promise: ['rotation', 'starter'], bonuses: ['appearances', 'goals', 'assists'], adaptation: ['settle', 'integrate'], fitness: ['managed', 'full'], captain: ['calm', 'rally'], loan: ['buy', 'buy_18', 'buy_26'] };
  return Object.entries(value).every(([id, choice]) => typeof choice === 'string' && IDS.includes(id as ProgrammeId) && (id === 'position' ? GROUPS.some(group => group.includes(choice)) : known[id as ProgrammeId]?.includes(choice)));
}

export function nextProgrammeYear(career: CareerState): number | null {
  const year = career.seasons[career.seasons.length - 1]?.year;
  return count(year) && year < Number.MAX_SAFE_INTEGER ? year + 1 : null;
}
function stateOf(career: CareerState): SoccerProgrammeState | null {
  const state = career.programme;
  if (state?.version !== 1 || !Array.isArray(state.receipts)) return null;
  if (!state.receipts.every(row => row && count(row.year) && text(row.club) && validChoices(row.choices) && row.outcomes && typeof row.outcomes === 'object' && !Array.isArray(row.outcomes) && Object.entries(row.outcomes).every(([id, value]) => IDS.includes(id as ProgrammeId) && typeof value === 'string') && ['completed', 'interrupted'].includes(row.status) && count(row.bonusEuros) && count(row.penaltyGoals) && count(row.freeKickGoals) && (row.secondaryPosition === null || text(row.secondaryPosition)) && (row.promise === null || ['met', 'broken', 'excused'].includes(row.promise)))) return null;
  if (state.negotiated !== undefined && (!Array.isArray(state.negotiated) || !state.negotiated.every(row => row && count(row.year) && text(row.club) && ['wage', 'shorter'].includes(row.mode) && typeof row.accepted === 'boolean'))) return null;
  if (state.plan && (!count(state.plan.year) || !text(state.plan.club) || !validChoices(state.plan.choices))) return null;
  if (state.secondaryTraining && (!text(state.secondaryTraining.club) || !text(state.secondaryTraining.from) || !text(state.secondaryTraining.target) || !count(state.secondaryTraining.year) || !count(state.secondaryTraining.seasons))) return null;
  if (state.secondaryPosition && (!text(state.secondaryPosition.club) || !text(state.secondaryPosition.primary) || !text(state.secondaryPosition.position))) return null;
  if (state.loanBuy && (!count(state.loanBuy.year) || !text(state.loanBuy.club) || !text(state.loanBuy.parent) || typeof state.loanBuy.ready !== 'boolean' || ('minimumLeagueApps' in state.loanBuy && state.loanBuy.minimumLeagueApps !== 18 && state.loanBuy.minimumLeagueApps !== 26))) return null;
  return state;
}
function planOf(career: CareerState) {
  const plan = stateOf(career)?.plan;
  return plan && plan.year === nextProgrammeYear(career) && plan.club === career.currentClub && plan.choices && typeof plan.choices === 'object' ? plan : null;
}
function repairId(club: string, previousYear: number) {
  return 'coach-repair:' + previousYear + ':' + club;
}

function readCoachRepair(raw: unknown): CoachPromiseRepair | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as CoachPromiseRepair;
  if (row.version !== 1 || !text(row.club) || !count(row.previousYear) || !count(row.reviewYear)
    || row.reviewYear !== row.previousYear + 1 || row.id !== repairId(row.club, row.previousYear)
    || row.originalTarget !== COACH_REPAIR_ORIGINAL || !count(row.originalAppearances) || row.originalAppearances >= COACH_REPAIR_ORIGINAL
    || row.revisedTarget !== COACH_REPAIR_TARGET || (row.reviewAppearances !== null && !count(row.reviewAppearances))
    || Object.keys(row).length !== (row.reason === undefined ? 10 : 11)) return null;
  if (row.status === 'agreed') return row.reason === undefined && row.reviewAppearances === null ? row : null;
  if (row.status === 'repaired') return row.reason === undefined && row.reviewAppearances !== null && row.reviewAppearances >= COACH_REPAIR_TARGET ? row : null;
  if (row.status === 'missed') return row.reason === undefined && row.reviewAppearances !== null && row.reviewAppearances < COACH_REPAIR_TARGET ? row : null;
  return row.status === 'excused' && row.reason !== undefined
    && ['injury', 'suspension', 'missing-evidence', 'interrupted', 'club-changed', 'retired'].includes(row.reason)
    && (row.reviewAppearances === null || row.reviewAppearances < COACH_REPAIR_TARGET) ? row : null;
}

function servedSuspension(season: SeasonRecord): boolean {
  return [season.suspensionMatches, season.leagueSuspensions].some(n => count(n) && n > 0);
}

function verifiedMissedStarterPromise(career: CareerState, club: string, year: number): SeasonRecord | null {
  const seasons = career.seasons.filter(row => row.year === year);
  const receipts = stateOf(career)?.receipts.filter(row => row.year === year && row.club === club);
  const season = seasons[0], receipt = receipts?.[0], report = season?.programme;
  if (seasons.length !== 1 || receipts?.length !== 1 || season.club !== club || season.type !== 'playing'
    || !leagueAppsKnown(season) || season.apps === 0 || season.leagueApps! >= COACH_REPAIR_ORIGINAL || season.injury || season.injurySevere
    || (season.suspensionMatches !== undefined && season.suspensionMatches !== 0)
    || (season.leagueSuspensions !== undefined && season.leagueSuspensions !== 0)
    || !receipt || receipt.status !== 'completed' || receipt.promise !== 'broken' || receipt.choices.promise !== 'starter' || receipt.coachRepair
    || report?.club !== club || report.year !== year || report.status !== 'completed' || report.promise !== 'broken'
    || report.choices?.promise !== 'starter' || report.coachRepair) return null;
  return season;
}

function availableCoachRepair(career: CareerState): CoachPromiseRepair | null {
  if (cupFirstRotationForSeason(career)) return null;
  const window = career.transferSituation;
  if (career.phase !== 'transfer_window' || career.retired || career.loan || !count(career.contractYearsLeft) || career.contractYearsLeft < 1
    || !window || (window.type !== 'no_interest' && !((window.type === 'one_offer' || window.type === 'dream_club')
      && window.offer && validOffer(window.offer)))) return null;
  if (career.transferBrief !== undefined) {
    const brief = readTransferBrief(career);
    if (!brief || brief.result) return null;
  }
  const year = nextProgrammeYear(career), state = stateOf(career), last = state?.receipts[state.receipts.length - 1];
  if (year === null || !state || !last || last.year !== year - 1 || last.club !== career.currentClub
    || last.promise !== 'broken' || last.choices.promise !== 'starter' || (state.plan && !planOf(career))) return null;
  if (state.coachRepair !== undefined) {
    const existing = readCoachRepair(state.coachRepair);
    if (!existing || existing.status === 'agreed' || existing.id === repairId(career.currentClub, year - 1)) return null;
  }
  const season = verifiedMissedStarterPromise(career, career.currentClub, year - 1);
  if (!season) return null;
  return { version: 1, id: repairId(career.currentClub, season.year), club: career.currentClub, previousYear: season.year,
    reviewYear: year, originalTarget: COACH_REPAIR_ORIGINAL, originalAppearances: season.leagueApps!,
    revisedTarget: COACH_REPAIR_TARGET, reviewAppearances: null, status: 'agreed' };
}

function verifiedCoachRepair(career: CareerState): CoachPromiseRepair | null {
  const row = readCoachRepair(stateOf(career)?.coachRepair);
  if (!row) return null;
  const original = verifiedMissedStarterPromise(career, row.club, row.previousYear);
  return original?.leagueApps === row.originalAppearances ? row : null;
}

function activeCoachRepair(career: CareerState, reviewYear = nextProgrammeYear(career)): CoachPromiseRepair | null {
  if (career.programme?.coachRepair?.status !== 'agreed' || career.retired || career.loan) return null;
  const row = verifiedCoachRepair(career), plan = career.programme.plan;
  return row?.status === 'agreed' && row.club === career.currentClub && row.reviewYear === reviewYear
    && plan?.club === row.club && plan.year === row.reviewYear && !plan.choices.promise ? row : null;
}

function judgeCoachRepair(row: CoachPromiseRepair, season: SeasonRecord, interrupted = false): CoachPromiseRepair {
  const recorded = leagueAppsKnown(season) ? season.leagueApps! : null;
  const review = { ...row, reviewAppearances: recorded };
  if (!interrupted && recorded !== null && recorded >= COACH_REPAIR_TARGET) return { ...review, status: 'repaired' };
  const reason = interrupted ? 'interrupted' : season.injury || season.injurySevere ? 'injury'
    : servedSuspension(season) ? 'suspension'
    : season.apps === 0 ? 'interrupted' : recorded === null ? 'missing-evidence' : null;
  return reason ? { ...review, status: 'excused', reason } : { ...review, status: 'missed' };
}

function coachRepairPromise(status: CoachRepairStatus): SoccerProgrammeReceipt['promise'] {
  return status === 'repaired' ? 'met' : status === 'missed' ? 'broken' : 'excused';
}

function verifiedCoachRepairOutcome(career: CareerState, row: CoachPromiseRepair): boolean {
  if (row.reason === 'retired') return row.reviewAppearances === null && career.retired;
  if (row.reason === 'club-changed') return row.reviewAppearances === null && (career.currentClub !== row.club
    || career.seasons.some(season => season.year >= row.reviewYear && season.club !== row.club
      && season.type === 'playing' && season.apps > 0));
  const seasons = career.seasons.filter(season => season.year === row.reviewYear);
  const season = seasons[0];
  const reports = stateOf(career)?.receipts.filter(receipt => receipt.year === row.reviewYear && receipt.club === row.club);
  const receipt = reports?.[0];
  const story = readCoachRepair(season?.programme?.coachRepair);
  const proof = readCoachRepair(receipt?.coachRepair);
  if (seasons.length !== 1 || reports?.length !== 1 || !story || !proof || story.id !== row.id || proof.id !== row.id
    || season.type !== 'playing' || !count(season.apps) || season.programme?.club !== row.club) return false;
  const interrupted = season.club !== row.club;
  if (interrupted && (!['BANNED', 'BANNED (PED)', 'PRISON', 'CONVICTED'].includes(season.club) || season.apps !== 0)) return false;
  const { reason: _reason, ...base } = row;
  const expected = judgeCoachRepair(base, season, interrupted);
  const promise = coachRepairPromise(expected.status);
  return receipt?.promise === promise && season.programme?.promise === promise
    && !receipt.choices.promise && !season.programme.choices?.promise
    && [row, story, proof].every(held => held.originalAppearances === row.originalAppearances
      && held.status === expected.status && held.reason === expected.reason && held.reviewAppearances === expected.reviewAppearances);
}

export function coachPromiseRepairView(career: CareerState): CoachPromiseRepairView | null {
  const offer = availableCoachRepair(career);
  if (offer) {
    const { version, status, ...view } = offer;
    return { ...view, status: 'available', waivesTransferGuarantee: false };
  }
  const row = verifiedCoachRepair(career);
  if (!row || (row.status === 'agreed' ? !activeCoachRepair(career) : !verifiedCoachRepairOutcome(career, row))) return null;
  const { version, ...view } = row;
  return { ...view, waivesTransferGuarantee: row.status === 'agreed' && career.phase === 'transfer_window' };
}

export function acceptCoachPromiseRepair(career: CareerState): CareerState {
  const offer = availableCoachRepair(career);
  if (!offer) return career;
  const state = stateOf(career)!;
  const old = planOf(career);
  const { promise, ...choices } = old?.choices ?? {};
  return { ...career, programme: { ...state, coachRepair: offer,
    plan: { ...old, year: offer.reviewYear, club: offer.club, choices } } };
}

export function closeCoachPromiseRepair(career: CareerState, reason: 'club-changed' | 'retired'): void {
  if (career.programme?.coachRepair?.status !== 'agreed') return;
  const row = verifiedCoachRepair(career);
  const existing = stateOf(career);
  if (!existing || row?.status !== 'agreed' || (reason === 'club-changed' ? row.club === career.currentClub : !career.retired)) return;
  const state: SoccerProgrammeState = { ...existing, coachRepair: { ...row, status: 'excused', reason } };
  if (state.plan?.year === row.reviewYear && state.plan.club === row.club && !Object.keys(state.plan.choices).length) delete state.plan;
  career.programme = state;
}

function settleCoachRepair(state: SoccerProgrammeState, career: CareerState, season: SeasonRecord, receipt: SoccerProgrammeReceipt, interrupted = false): boolean {
  const row = activeCoachRepair(career, season.year);
  if (!row) return false;
  const result = judgeCoachRepair(row, season, interrupted);
  state.coachRepair = result;
  receipt.coachRepair = result;
  receipt.promise = coachRepairPromise(result.status);
  receipt.outcomes.promise = result.status === 'excused'
    ? 'The revised promise ended without a penalty.'
    : (result.status === 'repaired' ? 'The revised promise was kept: ' : 'The revised promise was missed: ')
      + result.reviewAppearances + ' recorded league appearances, with 18 agreed.';
  if (result.status === 'repaired' && finite(career.morale)) career.morale = clamp(career.morale + 3, 0, 100);
  return true;
}

function detach(career: CareerState, state: SoccerProgrammeState): SoccerProgrammeState {
  const copy: SoccerProgrammeState = {
    ...state,
    receipts: state.receipts.map(row => ({ ...row, choices: { ...row.choices }, outcomes: { ...row.outcomes } })),
    ...(state.plan ? { plan: { ...state.plan, choices: { ...state.plan.choices } } } : {}),
    ...(state.secondaryTraining ? { secondaryTraining: { ...state.secondaryTraining } } : {}),
    ...(state.secondaryPosition ? { secondaryPosition: { ...state.secondaryPosition } } : {}),
    ...(state.negotiated ? { negotiated: state.negotiated.map(row => ({ ...row })) } : {}),
    ...(state.loanBuy ? { loanBuy: { ...state.loanBuy } } : {}),
  };
  career.programme = copy;
  return copy;
}
function latestSenior(career: CareerState) {
  return [...career.seasons].reverse().find(row => row.type === 'playing');
}
function compatible(primary: string, target: string): boolean {
  return target !== primary && GROUPS.some(group => group.includes(primary) && group.includes(target));
}
type ActualOffer = { offer: ContractOffer; replace: (state: CareerState, offer: ContractOffer) => void };
function actualOffers(career: CareerState): ActualOffer[] {
  const situation = career.transferSituation;
  if (situation && ['one_offer', 'dream_club', 'request_result'].includes(situation.type) && 'offer' in situation && situation.offer) {
    return [{ offer: situation.offer, replace: (state, offer) => { state.transferSituation = { ...situation, offer }; } }];
  }
  if (situation?.type === 'bidding_war') return (['offerA', 'offerB'] as const).map((key): ActualOffer => ({
    offer: situation[key], replace: (state, offer) => { state.transferSituation = { ...situation, [key]: offer }; },
  }));
  if ((situation?.type === 'contract_expiry' || situation?.type === 'frozen_out') && situation.offers.length) {
    return situation.offers.map((offer, index): ActualOffer => ({
      offer, replace: (state, next) => { state.transferSituation = { ...situation, offers: situation.offers.map((old, i) => i === index ? next : old) }; },
    }));
  }
  if (career.phase === 'contract_offer') return career.pendingOffers.map((offer, index): ActualOffer => ({
    offer, replace: (state, next) => { state.pendingOffers = career.pendingOffers.map((old, i) => i === index ? next : old); },
  }));
  return [];
}
function actualOffer(career: CareerState, target?: ContractOffer): ActualOffer | null {
  const entries = actualOffers(career);
  return target === undefined ? entries[0] ?? null : entries.find(entry => entry.offer === target) ?? null;
}
export function programmeNegotiationOffers(career: CareerState): ContractOffer[] {
  return actualOffers(career).map(entry => entry.offer).filter(validOffer);
}
function validOffer(offer: ContractOffer): boolean {
  return text(offer.club?.name) && finite(offer.wage) && offer.wage > 0 && count(offer.contractYears) && offer.contractYears >= 1 && !offer.isLoan;
}
function sameLoyaltyEmployer(career: CareerState, offer: ContractOffer): boolean {
  const pending = readLoyalty(career)?.pending;
  if (!pending || pending.club !== offer.club.name) return false;
  try {
    const token: unknown = JSON.parse(pending.offerToken), club = offer.club;
    return Array.isArray(token) && token.length === 12
      && [club.name, club.country, club.league, club.color, club.tier].every((value, i) => value === token[i]);
  } catch { return false; }
}
function primaryRoleReason(career: CareerState): string | null {
  const state = stateOf(career), learned = state?.secondaryPosition, training = state?.secondaryTraining;
  const last = career.seasons[career.seasons.length - 1];
  if (!state || !learned || !training || !last) return 'Complete two consecutive played training seasons here before adopting a learned role. Existing flexibility stays unchanged.';
  if (state.plan && !planOf(career)) return 'The saved plan belongs to another club or season. No role was changed.';
  if (learned.club !== career.currentClub || learned.primary !== career.position || !compatible(career.position, learned.position)
    || training.club !== career.currentClub || training.from !== career.position || training.target !== learned.position
    || training.seasons < 2 || training.year !== last.year || !count(last.year) || last.year < 1) {
    return 'The saved qualification does not match your current club, position and season. Existing flexibility stays unchanged.';
  }
  for (let i = 0; i < 2; i++) {
    const row = career.seasons[career.seasons.length - 1 - i];
    const receipts = state.receipts.filter(receipt => receipt.year === last.year - i && receipt.club === career.currentClub);
    const receipt = receipts[0];
    if (!row || row.year !== last.year - i || row.club !== career.currentClub || row.type !== 'playing' || !count(row.apps)
      || row.apps === 0 || row.injurySevere || receipts.length !== 1 || receipt.status !== 'completed'
      || receipt.choices.position !== learned.position || (i === 0 && receipt.secondaryPosition !== learned.position)) {
      return 'Two consecutive completed course records are needed. Your saved qualification and flexibility were kept.';
    }
  }
  return null;
}

function allowed(career: CareerState, id: ProgrammeId, choice: string, target?: ContractOffer): string | null {
  const year = nextProgrammeYear(career);
  if (career.programme !== undefined && !stateOf(career)) return 'The saved programme is invalid. No new choice was applied.';
  if (career.retired || !text(career.currentClub) || year === null) return 'A saved active club season is needed.';
  if (!IDS.includes(id)) return 'That programme is unavailable.';
  if (id === 'negotiation') {
    if (!['transfer_window', 'contract_offer'].includes(career.phase)) return 'Open the contract window first.';
    const found = actualOffer(career, target);
    if (!found || !validOffer(found.offer)) return 'A permanent contract offer is needed.';
    if (stateOf(career)?.negotiated?.some(row => row.year === year && row.club === found.offer.club.name)) return 'This club has already received your counteroffer this year.';
    if (choice === 'shorter' && found.offer.contractYears < 2) return 'This offer already lasts one year.';
    return ['wage', 'shorter'].includes(choice) ? null : 'Choose a listed contract proposal.';
  }
  if (career.phase !== 'playing') return 'Plan this before the next club season.';
  if (cupFirstAppearanceChoice(id, choice) && cupFirstRotationForSeason(career)) return 'Your cup-first plan already changes this season’s league opportunities.';
  if (id === 'promise' && activeCoachRepair(career)) return 'The revised playing-time promise is already agreed for this season.';
  const choices: Partial<Record<ProgrammeId, string[]>> = {
    tactics: ['finisher', 'creator', 'cover'], set_pieces: setPieceDuties, promise: ['rotation', 'starter'],
    bonuses: ['appearances', 'goals', 'assists'], adaptation: ['settle', 'integrate'], fitness: ['managed', 'full'], captain: ['calm', 'rally'], loan: ['buy', 'buy_18', 'buy_26'],
  };
  if (id === 'position' && choice === 'adopt') return primaryRoleReason(career);
  if (id === 'position') return compatible(career.position, choice) ? null : 'Choose another position in your current position group.';
  if (!choices[id]?.includes(choice)) return 'Choose a listed programme.';
  if (career.position === 'GK' && (id === 'set_pieces' || (id === 'tactics' && choice !== 'cover') || (id === 'bonuses' && choice !== 'appearances'))) return 'This duty is for an outfield player.';
  if (id === 'set_pieces' && choice === 'lead_corners' && !earnedLeadCorners(career, year)) return 'Last season at this club, you needed to share or lead corners and finish with 12 league appearances and 4 club assists.';
  if (id === 'bonuses' && (!finite(career.weeklyWage) || career.weeklyWage <= 0)) return 'A paid club contract is needed.';
  if (id === 'adaptation' && (!latestSenior(career) || latestSenior(career)?.club === career.currentClub)) return 'This is for your first season after changing clubs.';
  if (id === 'fitness' && !career.seriousInjuries?.some(row => count(row.year) && row.year === year - 1)) return 'A serious injury in the last saved year is needed.';
  if (id === 'captain' && (!career.isClubCaptain || career.captainClub !== career.currentClub)) return 'You need the current club armband.';
  if (id === 'loan' && (!career.loan || !text(career.loan.parentClub) || career.loan.parentClub === career.currentClub)) return 'You need an active loan at another club.';
  return null;
}

/** Reading a plan never creates one and never draws from the season engine. */
export function programmeEffects(career: CareerState): ProgrammeEffects {
  const effects: ProgrammeEffects = { appsMult: 1, injuryDelta: 0, goalMult: 1, assistMult: 1, cleanSheetMult: 1, redCardMult: 1, yellowCardMult: 1 };
  if (career.retired) return effects;
  const state = stateOf(career);
  const secondary = state?.secondaryPosition;
  if (secondary?.club === career.currentClub && secondary.primary === career.position && compatible(career.position, secondary.position)) effects.appsMult *= 1.03;
  const plan = planOf(career);
  if (!plan) return effects;
  const pick = plan.choices;
  if (pick.tactics === 'finisher' && career.position !== 'GK') { effects.goalMult *= 1.12; effects.assistMult *= 0.90; }
  if (pick.tactics === 'creator' && career.position !== 'GK') { effects.assistMult *= 1.12; effects.goalMult *= 0.90; }
  if (pick.tactics === 'cover') { effects.cleanSheetMult *= 1.08; effects.goalMult *= 0.90; }
  if (pick.position && compatible(career.position, pick.position)) { effects.appsMult *= 0.97; effects.goalMult *= 0.97; }
  if (career.position !== 'GK' && ['penalties', 'free_kicks'].includes(pick.set_pieces ?? '')) effects.goalMult *= 1.04;
  if (career.position !== 'GK' && cornerDuty(pick.set_pieces)) {
    const lead = pick.set_pieces === 'lead_corners';
    if (!lead || earnedLeadCorners(career, plan.year)) {
      effects.assistMult *= lead ? 1.15 : 1.06;
      effects.goalMult *= lead ? 0.92 : 0.97;
    }
  }
  if (activeCoachRepair(career)) effects.appsMult *= 1 + COACH_REPAIR_SELECTION_PERCENT / 100;
  else {
    if (pick.promise === 'rotation') effects.appsMult *= 1.04;
    if (pick.promise === 'starter') effects.appsMult *= 1.08;
  }
  if (pick.adaptation === 'settle' && latestSenior(career) && latestSenior(career)?.club !== career.currentClub) effects.appsMult *= 0.95;
  if (pick.adaptation === 'integrate' && latestSenior(career) && latestSenior(career)?.club !== career.currentClub) { effects.appsMult *= 1.04; effects.injuryDelta += 0.01; }
  const recentInjury = career.seriousInjuries?.some(row => row.year === plan.year - 1);
  if (pick.fitness === 'managed' && recentInjury) { effects.appsMult *= 0.90; effects.injuryDelta -= 0.03; }
  if (pick.fitness === 'full' && recentInjury) { effects.appsMult *= 1.04; effects.injuryDelta += 0.03; }
  if (career.isClubCaptain && career.captainClub === career.currentClub) {
    if (pick.captain === 'calm') { effects.yellowCardMult *= 0.80; effects.redCardMult *= 0.80; effects.appsMult *= 0.98; }
    if (pick.captain === 'rally') { effects.appsMult *= 1.04; effects.yellowCardMult *= 1.10; }
  }
  effects.appsMult = clamp(effects.appsMult, 0.80, 1.15);
  effects.goalMult = clamp(effects.goalMult, 0.80, 1.18);
  effects.assistMult = clamp(effects.assistMult, 0.80, 1.18);
  return effects;
}

export function chooseProgramme(prev: CareerState, id: ProgrammeId, choice: string, target?: ContractOffer): CareerState {
  if (id === 'loyalty') {
    const found = actualOffer(prev, target);
    if (!found || !validOffer(found.offer) || (choice !== 'cash' && choice !== 'loyalty')) return prev;
    const wage = Math.round(found.offer.wage * agentWageMult(prev.agentId));
    if (target !== undefined && choice === 'cash' && !sameLoyaltyEmployer(prev, found.offer)) return prev;
    return chooseLoyalty(prev, found.offer, wage, choice);
  }
  if (allowed(prev, id, choice, target)) return prev;
  const year = nextProgrammeYear(prev)!;
  const current = stateOf(prev);
  const programme: SoccerProgrammeState = current ? { ...current, receipts: [...current.receipts] } : { version: 1, receipts: [] };
  const state = { ...prev, programme };
  if (id === 'position' && choice === 'adopt') {
    state.position = current!.secondaryPosition!.position;
    delete programme.secondaryTraining;
    delete programme.secondaryPosition;
    if (programme.plan?.choices.position) {
      programme.plan = { ...programme.plan, choices: { ...programme.plan.choices } };
      delete programme.plan.choices.position;
      if (!Object.keys(programme.plan.choices).length && !activeCoachRepair(state)) delete programme.plan;
    }
    return state;
  }
  if (id === 'negotiation') {
    const found = actualOffer(prev, target)!;
    const rating = latestSenior(prev)?.rating;
    const accepted = choice === 'shorter' || (finite(rating) && rating >= 7.5 && rating <= 10) || (finite(prev.overall) && prev.overall >= 85 && prev.overall <= 99);
    if (accepted) {
      const offer = { ...found.offer, wage: Math.round(found.offer.wage * (choice === 'wage' ? 1.10 : 0.95)), contractYears: found.offer.contractYears - (choice === 'shorter' ? 1 : 0) };
      found.replace(state, offer);
    }
    programme.negotiated = [...(current?.negotiated ?? []), { year, club: found.offer.club.name, mode: choice, accepted }];
    return state;
  }
  const old = planOf(prev);
  if (old?.choices[id] === choice) return prev;
  programme.plan = { year, club: prev.currentClub, choices: { ...old?.choices, [id]: choice }, ...(old?.bonusEuros !== undefined ? { bonusEuros: old.bonusEuros } : {}) };
  if (id === 'bonuses') programme.plan.bonusEuros = Math.round(prev.weeklyWage * 4);
  if (id === 'loan') {
    const minimumLeagueApps = loanMinimum(choice);
    programme.loanBuy = { year, club: prev.currentClub, parent: prev.loan!.parentClub, ready: false,
      ...(minimumLeagueApps ? { minimumLeagueApps } : {}) };
  }
  return state;
}
export function cancelProgramme(prev: CareerState, id: ProgrammeId, target?: ContractOffer): CareerState {
  if (id === 'loyalty') return chooseProgramme(prev, id, 'cash', target);
  const old = planOf(prev);
  if (prev.phase !== 'playing' || !old || !old.choices[id]) return prev;
  const choices = { ...old.choices };
  delete choices[id];
  const programme = { ...stateOf(prev)!, plan: { ...old, choices } };
  if (id === 'bonuses') delete programme.plan.bonusEuros;
  if (id === 'loan') delete programme.loanBuy;
  return { ...prev, programme };
}

/** Called once before the next actual season; absent legacy state stays absent. */
export function prepareSoccerProgramme(career: CareerState): void {
  const existing = stateOf(career);
  if (!existing) return;
  const state = detach(career, existing);
  if (state.plan && !planOf(career)) delete state.plan;
  if (state.plan && cornerDuty(state.plan.choices.set_pieces) && (career.position === 'GK'
    || (state.plan.choices.set_pieces === 'lead_corners' && !earnedLeadCorners(career, state.plan.year)))) delete state.plan.choices.set_pieces;
  const year = nextProgrammeYear(career);
  if (state.secondaryTraining && (state.secondaryTraining.club !== career.currentClub || state.secondaryTraining.from !== career.position || state.secondaryTraining.year !== (year ?? 0) - 1)) delete state.secondaryTraining;
  if (state.secondaryPosition && (state.secondaryPosition.club !== career.currentClub || state.secondaryPosition.primary !== career.position)) delete state.secondaryPosition;
  if (state.loanBuy && (state.loanBuy.year !== year || state.loanBuy.club !== career.currentClub || state.loanBuy.parent !== career.loan?.parentClub)) delete state.loanBuy;
}

/** A zero-appearance year belongs to the held club plan, even when its row records a ban or prison. */
export function interruptSoccerProgramme(career: CareerState, season: SeasonRecord): void {
  const existing = stateOf(career);
  const plan = existing?.plan;
  if (!existing || !plan || career.retired || plan.club !== career.currentClub || plan.year !== season.year || season.type !== 'playing' || season.apps !== 0 || season.goals !== 0 || season.assists !== 0 || season.cleanSheets !== 0) return;
  if (season.club !== plan.club && !['BANNED', 'BANNED (PED)', 'PRISON', 'CONVICTED'].includes(season.club)) return;
  if (season.programme || existing.receipts.some(row => row.year === season.year && row.club === plan.club)) return;
  const state = detach(career, existing);
  const receipt: SoccerProgrammeReceipt = { year: season.year, club: plan.club, choices: { ...plan.choices }, status: 'interrupted', outcomes: {}, bonusEuros: 0, penaltyGoals: 0, freeKickGoals: 0, secondaryPosition: null, promise: null };
  for (const id of IDS) if (plan.choices[id]) receipt.outcomes[id] = 'The year was interrupted; no progress or bonus was earned.';
  if (plan.choices.promise) receipt.promise = 'excused';
  settleCoachRepair(state, career, season, receipt, true);
  season.programme = receipt;
  state.receipts = [...state.receipts, receipt];
  delete state.plan;
  delete state.secondaryTraining;
  delete state.loanBuy;
}
/** The receipt describes the already recorded row; it does not create stats. */
export function settleSoccerProgramme(career: CareerState, season: SeasonRecord): void {
  const existing = stateOf(career);
  const plan = existing?.plan;
  if (!existing || !plan || career.retired || plan.year !== season.year || plan.club !== season.club || season.club !== career.currentClub || season.type !== 'playing') return;
  if (existing.receipts.some(row => row.year === season.year && row.club === season.club)) return;
  if (!count(season.apps) || !count(season.goals) || !count(season.assists)) return;
  const state = detach(career, existing);
  const played = season.apps > 0 && !season.injurySevere;
  const receipt: SoccerProgrammeReceipt = { year: season.year, club: season.club, choices: { ...plan.choices }, status: played ? 'completed' : 'interrupted', outcomes: {}, bonusEuros: 0, penaltyGoals: 0, freeKickGoals: 0, secondaryPosition: null, promise: null };
  const pick = plan.choices;
  for (const id of IDS) if (pick[id]) receipt.outcomes[id] = played ? `${season.apps} recorded club appearances.` : 'The year was interrupted; no progress or bonus was earned.';
  if (played && pick.position && compatible(career.position, pick.position)) {
    const old = state.secondaryTraining;
    const seasons = old && old.club === season.club && old.from === career.position && old.target === pick.position && old.year === season.year - 1 && count(old.seasons) ? old.seasons + 1 : 1;
    state.secondaryTraining = { club: season.club, from: career.position, target: pick.position, year: season.year, seasons };
    if (seasons >= 2) {
      state.secondaryPosition = { club: season.club, primary: career.position, position: pick.position };
      receipt.secondaryPosition = pick.position;
      receipt.outcomes.position = `${pick.position} learned after two played training seasons. Future selection gets 3% more planned appearances at this club.`;
    } else receipt.outcomes.position = `${pick.position} training: 1 of 2 played seasons completed.`;
  } else if (pick.position || !played) delete state.secondaryTraining;
  if (played && pick.set_pieces === 'penalties') receipt.penaltyGoals = Math.floor(season.goals * 0.20);
  if (played && pick.set_pieces === 'free_kicks') receipt.freeKickGoals = Math.floor(season.goals * 0.15);
  if (cornerDuty(pick.set_pieces)) {
    const duty = pick.set_pieces === 'share_corners' ? 'Shared corners' : 'Lead corners';
    const apps = leagueAppsKnown(season) ? `${season.leagueApps} league appearances` : 'League appearances unavailable';
    const verdict = !played ? 'The season was interrupted. You can share corners again next year.'
      : passedCornerReview(season) ? 'You earned lead corner duty here next season.' : 'The target was missed. You can share corners again next season.';
    receipt.outcomes.set_pieces = `${duty}: ${apps}, ${season.assists} club assists. ${verdict}`;
  } else if (pick.set_pieces) receipt.outcomes.set_pieces = `${receipt.penaltyGoals} penalty goals and ${receipt.freeKickGoals} free kick goals, included in your ${season.goals} recorded goals. This is the simulation's season duty allocation.`;
  if (!settleCoachRepair(state, career, season, receipt) && (pick.promise === 'rotation' || pick.promise === 'starter')) {
    const target = pick.promise === 'starter' ? 26 : 18;
    const excuse = !played || !!season.injury || servedSuspension(season) || !count(season.leagueApps);
    receipt.promise = count(season.leagueApps) && season.leagueApps >= target ? 'met' : excuse ? 'excused' : 'broken';
    receipt.outcomes.promise = receipt.promise === 'met' ? `The ${target}-appearance promise was met: ${season.leagueApps} league appearances.` : receipt.promise === 'broken' ? `The ${target}-appearance promise was missed: ${season.leagueApps} league appearances. You can request a move in the transfer window.` : 'Availability or missing league data prevented a fair promise verdict.';
    if (finite(career.morale)) career.morale = clamp(career.morale + (receipt.promise === 'met' ? 3 : receipt.promise === 'broken' ? -5 : 0), 0, 100);
  }
  const bonusMet = season.apps > 0 && (pick.bonuses === 'appearances' ? count(season.leagueApps) && season.leagueApps >= 24 : pick.bonuses === 'goals' ? season.goals >= 15 : pick.bonuses === 'assists' ? season.assists >= 10 : false);
  if (bonusMet && count(plan.bonusEuros) && finite(career.netWorth) && finite(career.totalEarnings)) {
    receipt.bonusEuros = plan.bonusEuros;
    career.netWorth += receipt.bonusEuros / 1_000_000;
    career.totalEarnings += receipt.bonusEuros / 1_000_000;
  }
  if (pick.bonuses) receipt.outcomes.bonuses = receipt.bonusEuros > 0 ? `Your recorded target earned EUR ${receipt.bonusEuros.toLocaleString('en-US')}. Paid once.` : 'The recorded target was not met; no bonus was paid.';
  if (played && pick.adaptation === 'settle' && finite(career.morale)) { career.morale = clamp(career.morale + 5, 0, 100); receipt.outcomes.adaptation = 'The settling programme finished. Morale rose by 5.'; }
  const minimum = loanMinimum(pick.loan);
  if (state.loanBuy && (pick.loan === 'buy' || minimum !== undefined) && played && state.loanBuy.year === season.year && state.loanBuy.club === season.club && state.loanBuy.parent === career.loan?.parentClub) {
    if (pick.loan === 'buy') state.loanBuy.ready = true;
    else {
      const agreed = state.loanBuy.minimumLeagueApps === minimum;
      const known = leagueAppsKnown(season);
      state.loanBuy.ready = agreed && known && season.leagueApps! >= minimum!;
      receipt.outcomes.loan = !agreed ? 'The saved loan condition did not match this choice. No permanent deal was completed.'
        : !known ? `The ${minimum}-appearance loan review has unavailable league data. No permanent deal was completed; the parent-club return remains.`
        : state.loanBuy.ready ? `${minimum}-appearance loan condition met: ${season.leagueApps} league appearances. The permanent deal is checked at the loan review.`
        : `${minimum}-appearance loan condition not met: ${season.leagueApps} league appearances. The parent-club return remains.`;
    }
  } else if (pick.loan) delete state.loanBuy;
  season.programme = receipt;
  state.receipts = [...state.receipts, receipt];
  delete state.plan;
}

/** The player's current contract wage is retained; no player-funded transfer fee. */
export function completeProgrammeLoanBuy(career: CareerState, club: ClubData): boolean {
  const existing = stateOf(career);
  const buy = existing?.loanBuy;
  const last = career.seasons[career.seasons.length - 1];
  if (!existing || !buy?.ready || !career.loan || buy.parent !== career.loan.parentClub || buy.club !== career.currentClub || club.name !== career.currentClub || last?.year !== buy.year || last.club !== buy.club || last.type !== 'playing' || !count(last.apps) || last.apps === 0 || last.injurySevere) return false;
  const minimum = buy.minimumLeagueApps;
  const proof = existing.receipts.filter(row => row.year === buy.year && row.club === buy.club);
  const conditional = proof.some(row => loanMinimum(row.choices.loan) !== undefined) || loanMinimum(last.programme?.choices?.loan) !== undefined;
  if (minimum !== undefined || conditional) {
    const choice = minimum === 18 ? 'buy_18' : 'buy_26';
    if (minimum === undefined || proof.length !== 1 || proof[0].status !== 'completed'
      || proof[0].choices.loan !== choice || !last.programme || last.programme.choices?.loan !== choice
      || JSON.stringify(last.programme) !== JSON.stringify(proof[0])
      || !leagueAppsKnown(last) || last.leagueApps! < minimum) return false;
  }
  if (!text(club.country) || !text(club.league) || !text(club.color) || !count(club.tier) || club.tier < 1 || !finite(career.weeklyWage) || career.weeklyWage <= 0) return false;
  const state = detach(career, existing);
  career.loan = null;
  career.currentClubCountry = club.country;
  career.currentClubTier = club.tier;
  career.currentLeague = club.league;
  career.currentClubColor = club.color;
  career.contractYearsLeft = 2;
  Object.assign(career, closeLoyaltyForEmployer(career, club.name));
  delete state.loanBuy;
  const receipt = [...state.receipts].reverse().find(row => row.year === buy.year && row.club === buy.club);
  if (receipt) receipt.outcomes.loan = `The loan became a permanent two-year contract at ${club.name}, keeping EUR ${career.weeklyWage.toLocaleString('en-US')} a week.${minimum !== undefined ? ` Your ${minimum}-appearance condition was met with ${last.leagueApps} league appearances.` : ''}`;
  if (last.programme) last.programme.outcomes.loan = receipt?.outcomes.loan ?? 'The permanent contract was completed.';
  return true;
}
export function programmePromiseBroken(career: CareerState): boolean {
  const row = stateOf(career)?.receipts.slice(-1)[0];
  if (!row || row.club !== career.currentClub || row.year !== nextProgrammeYear(career)! - 1 || row.promise !== 'broken') return false;
  if (row.coachRepair !== undefined) {
    const repaired = verifiedCoachRepair(career);
    return repaired?.status === 'missed' && repaired.reviewYear === row.year && verifiedCoachRepairOutcome(career, repaired);
  }
  return career.phase !== 'transfer_window' || !activeCoachRepair(career);
}

const DEFINITIONS: { id: ProgrammeId; title: string; description: string; choices: [string, string, string, string][] }[] = [
  { id: 'tactics', title: 'Tactical role', description: 'Give your next season a football role with a real scoring tradeoff.', choices: [['finisher', 'Finisher', '12% more expected goals.', '10% fewer expected assists.'], ['creator', 'Creator', '12% more expected assists.', '10% fewer expected goals.'], ['cover', 'Defensive cover', '8% more expected clean sheets for a position that records them.', '10% fewer expected goals.']] },
  { id: 'position', title: 'Second position', description: 'Train a compatible second position over two consecutive played seasons here, then choose whether to adopt it as your primary role.', choices: [] },
  { id: 'set_pieces', title: 'Set piece duty', description: 'Take the shot yourself or deliver corners for your teammates.', choices: [
    ['penalties', 'Penalty duty', '4% more expected goals. 20% of actual goals are allocated to penalties, rounded down.', 'The duty does not add goals after simulation.'],
    ['free_kicks', 'Free kick duty', '4% more expected goals. 15% of actual goals are allocated to free kicks, rounded down.', 'The duty does not add goals after simulation.'],
    ['share_corners', 'Share corner duty', '6% more expected assists. Finish with 12 league appearances and 4 club assists to earn lead duty here next season.', 'Taking corners keeps you out of the box. Expected goals fall 3%.'],
    ['lead_corners', 'Take lead corner duty', '15% more expected assists. Meet the same targets again to keep the option next season.', 'Expected goals fall 8%. This replaces any other set piece duty.'],
  ] },
  { id: 'promise', title: 'Manager promise', description: 'Agree a league appearance target and hold the next recorded season to it.', choices: [['rotation', 'Regular rotation', '18 league appearances promised; 4% more planned appearances.', 'A fit shortfall costs 5 morale. Availability can excuse it.'], ['starter', 'Starting role', '26 league appearances promised; 8% more planned appearances.', 'A fit shortfall costs 5 morale. Availability can excuse it.']] },
  { id: 'negotiation', title: 'Contract counteroffer', description: 'Choose a permanent offer in your contract window to negotiate, once per club each year.', choices: [['wage', 'Ask for more pay', 'If accepted, the offered weekly wage rises 10%, with the same contract length.', 'The simulation accepts only with a last senior rating of at least 7.5 or overall of at least 85. A rejected ask uses your chance. Current pay changes only on signing.'], ['shorter', 'Shorter commitment', 'The offered contract loses one year.', 'The offered wage falls 5%. This pay-cut proposal is accepted; one-year offers cannot be shortened.']] },
  { id: 'bonuses', title: 'Performance bonus', description: 'Agree a bonus worth four current weekly wages, paid once on recorded results. An injury does not erase a target already earned.', choices: [['appearances', 'Appearance clause', 'Earn the quoted bonus with 24 recorded league appearances.', 'No target, no bonus.'], ['goals', 'Goal clause', 'Earn the quoted bonus with 15 recorded goals.', 'No target, no bonus.'], ['assists', 'Assist clause', 'Earn the quoted bonus with 10 recorded assists.', 'No target, no bonus.']] },
  { id: 'adaptation', title: 'New club adaptation', description: 'Choose how to handle your first season after a club change.', choices: [['settle', 'Settle in first', '5 morale after a played year.', '5% fewer planned appearances.'], ['integrate', 'Push for a place', '4% more planned appearances.', 'Injury chance rises by 1 percentage point.']] },
  { id: 'fitness', title: 'Return to fitness', description: 'Choose your next-season workload after a recorded serious injury.', choices: [['managed', 'Managed return', 'Injury chance falls by 3 percentage points.', '10% fewer planned appearances.'], ['full', 'Full workload', '4% more planned appearances.', 'Injury chance rises by 3 percentage points.']] },
  { id: 'captain', title: 'Captain duties', description: 'Turn the current club armband into a leadership approach.', choices: [['calm', 'Keep the team calm', '20% lower expected yellow and red card rates.', '2% fewer planned appearances.'], ['rally', 'Lead from the front', '4% more planned appearances.', '10% more expected yellow cards.']] },
  { id: 'loan', title: 'Loan option to stay', description: 'Choose an unconditional deal or require actual league appearances at this loan season review.', choices: [['buy', 'Make the move permanent', 'A two-year deal at the same weekly wage replaces the normal loan return.', 'The parent-club return is cancelled. An interrupted year cannot complete the deal.'], ['buy_18', 'Stay after 18 league appearances', 'Stay on a two-year deal at the same weekly wage only after at least 18 recorded league appearances this loan season.', 'Cup appearances do not count. A shortfall or unavailable proof keeps the existing parent-club return.'], ['buy_26', 'Stay after 26 league appearances', 'Stay on a two-year deal at the same weekly wage only after at least 26 recorded league appearances this loan season.', 'Cup appearances do not count. A shortfall or unavailable proof keeps the existing parent-club return.']] },
];
export function programmeOptions(career: CareerState, negotiationTarget?: ContractOffer): ProgrammeView[] {
  const plan = planOf(career);
  const latest = stateOf(career)?.receipts.slice(-1)[0];
  const year = nextProgrammeYear(career);
  const views: ProgrammeView[] = DEFINITIONS.map(definition => {
    const choices = definition.id === 'position' ? (GROUPS.find(group => group.includes(career.position)) ?? []).filter(position => position !== career.position).map(position => [position, `Train ${position}`, 'After two consecutive played training seasons, future planned appearances rise 3% at this club.', 'During training, planned appearances and expected goals fall 3%. Primary position stays unchanged.'] as [string, string, string, string]) : definition.choices;
    const learned = stateOf(career)?.secondaryPosition;
    if (definition.id === 'position' && learned) choices.push(['adopt', `Make ${learned.position} my primary position`,
      `Future seasons use the existing ${learned.position} goals, assists and training rules. Attributes and overall do not increase.`,
      'Consumes the current course and its 3% planned-appearance flexibility bonus. Recorded seasons and signed terms stay unchanged.']);
    const offeredClub = definition.id === 'negotiation' ? actualOffer(career, negotiationTarget)?.offer.club?.name : null;
    const negotiated = definition.id === 'negotiation' ? stateOf(career)?.negotiated?.slice().reverse().find(row => row.year === year && row.club === offeredClub) : null;
    const outcome = latest?.outcomes[definition.id];
    const negotiationOutcome = negotiated ? `${negotiated.year} offer at ${negotiated.club}: ${negotiated.accepted ? 'Counteroffer accepted. The displayed offer contains the new terms.' : 'Wage counteroffer rejected by the simulation rule. The original offer is unchanged.'}` : null;
    const context = `${year ?? 'Unknown year'} at ${offeredClub || career.currentClub || 'unknown club'}. Simulation choices; final injuries, bans and selection still apply.${definition.id === 'position' ? ` Current primary position: ${career.position}.` : ''}${definition.id === 'position' && !choices.length ? ' No compatible second position is available for this position.' : ''}`;
    return { id: definition.id, title: definition.title, description: definition.description, context, choices: choices.map(([id, label, effect, tradeoff]) => { const reason = allowed(career, definition.id, id, definition.id === 'negotiation' ? negotiationTarget : undefined); const loss = definition.id === 'loan' && career.loan ? loyaltyForfeitEuros(career, career.currentClub) : 0; return { id, label, effect, tradeoff: loss > 0 ? tradeoff + ' Any loyalty pay still unpaid at the permanent signing is forfeited; EUR ' + loss.toLocaleString('en-US') + ' is currently pending at the parent club.' : tradeoff, eligible: !reason, ...(reason ? { reason } : {}) }; }), choice: plan?.choices[definition.id] ?? (negotiated?.mode ?? null), outcome: negotiationOutcome ?? (outcome && latest ? `${latest.year} at ${latest.club}: ${outcome}` : null), canCancel: career.phase === 'playing' && !!plan?.choices[definition.id] };
  });
  const candidate = actualOffer(career, negotiationTarget);
  const found = candidate && validOffer(candidate.offer) ? candidate : null;
  const baseWage = found ? Math.round(found.offer.wage * agentWageMult(career.agentId)) : 0;
  const quote = found ? quoteLoyalty(career, found.offer, baseWage) : null;
  const ledger = readLoyalty(career), deal = ledger?.deals[ledger.deals.length - 1];
  const selected = quote && ledger?.pending?.key === quote.key;
  const canClear = !!found && !!ledger?.pending && (negotiationTarget === undefined || sameLoyaltyEmployer(career, found.offer));
  const reason = 'A current permanent offer of two to five years is needed, with no active loyalty deal at that employer.';
  views.push({
    id: 'loyalty', title: 'Loyalty contract', description: 'Compare current pay with a fixed payout for finishing this contract.',
    context: found ? `${negotiationTarget === undefined ? 'First' : 'Selected'} permanent offer: ${found.offer.club.name}, ${found.offer.contractYears} years. This choice applies to that offer; other offers keep their cash terms.`
      : 'Open a contract window to compare an actual offer. Existing loyalty records remain below.',
    choices: [
      { id: 'cash', label: 'Higher weekly pay', effect: found ? `Keep the quoted EUR ${baseWage.toLocaleString('en-US')} a week.` : 'Keep the existing cash terms.',
        tradeoff: 'No loyalty payout is attached to this choice.', eligible: canClear,
        ...(!found ? { reason: 'A current permanent offer is needed.' } : !canClear ? { reason: 'This offer already pays cash unless you pick the loyalty payout.' } : {}) },
      { id: 'loyalty', label: 'Loyalty payout', effect: quote ? `EUR ${quote.weeklyWage.toLocaleString('en-US')} a week and EUR ${quote.bonusEuros.toLocaleString('en-US')} after ${quote.years} recorded contract seasons.` : 'A lower weekly wage with a quoted payout at completion.',
        tradeoff: 'Weekly pay falls 10%. A permanent move, early expiry or retirement forfeits the unpaid payout. A loan keeps parent-club rights.',
        eligible: !!quote, ...(!quote ? { reason } : {}) },
    ],
    /* Release BS fix: cash is the default, never a stored choice, so with nothing picked nothing is recorded */
    choice: ledger?.pending ? (selected ? 'loyalty' : null) : deal?.status === 'active' && !found ? 'loyalty' : null,
    outcome: deal ? `${deal.club}: ${deal.status}, ${deal.completed} of ${deal.years} recorded seasons; EUR ${deal.status === 'paid' ? deal.paidEuros.toLocaleString('en-US') + ' paid' : deal.bonusEuros.toLocaleString('en-US') + (deal.status === 'forfeited' ? ' forfeited' : ' pending')}.` : null,
    canCancel: canClear,
  });
  return views;
}
