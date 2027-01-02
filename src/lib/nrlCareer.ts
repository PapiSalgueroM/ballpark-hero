import { isNrlOpeningYear, nrlSeasonPlan, NRL_2026_ORIGIN_STAND_DOWN_ROUNDS, NRL_LAST_YEAR, type NrlClub } from '@/data/nrlManagerSeasons';
import { clampi, hashLabel, rngFrom } from '@/lib/careerEngine';
import { uniqueName } from '@/lib/foNames';
import { isNrlCustomClub, type NrlCustomClub } from '@/lib/nrlClubIdentity';
import {
  appendNrlLeagueMatches, createNrlLeagueBook, validNrlActiveLeagueBook, validNrlArchivedLeagueBook,
  type NrlLeagueBook, type NrlLeaguePlayer,
} from '@/lib/nrlLeagueBook';
import {
  NRL_BOARD_PATHWAYS, NRL_BOARD_ROTATION, nrlBoardBenchmark, nrlBoardChallengeStatus, nrlBoardPathwaysEligible, nrlBoardPathwaysProgress, nrlBoardTarget,
  nrlPathwaysTerms, type NrlPathwaysBrief,
} from '@/lib/nrlBoardTarget';
import {
  archiveNrlPlayerSeasons, archiveNrlScoring, nrlSquadSeasonStats, validNrlPlayerSeasonArchive, validNrlScoringArchive,
  type NrlSeasonPlayerArchive, type NrlSeasonScoringTotal,
} from '@/lib/nrlPlayerScoring';
import {
  archiveNrlFinals, archiveNrlLadder, createNrlSeason, isNrlManagerState, isNrlSeasonProgress, nrlArchivedFinals, nrlArchivedLadder, nrlBench, nrlCounterPlan, nrlLadder, nrlMatchdaySelection,
  isNrlAttackPlan, isNrlKickingPlan, isNrlPhysioTreatment, isNrlSpecialistPlan, nrlByeTrainingPreview, nrlClubOriginAbsences, nrlClubOriginReturning, nrlIndividualRecoveryOptions, nrlInjuries, nrlLivePhasePreview, nrlMatchFitness, nrlMatchupEdges, nrlNextRound, nrlRegularReturnFixture, nrlRegularRounds, nrlRetrainingRoles, nrlSavedLineupPreview, NRL_BENCH_SIZE,
  nrlPlanAdjustments, nrlPlanMatchups, nrlReserveGradeEnd, nrlReserveGradeRemaining, nrlRoundFixtures, nrlUnavailable, NRL_FINALS_SPOTS, NRL_RESERVE_GRADE_ROUNDS, NRL_ROLES,
  NRL_ATTACK_PLANS, NRL_COACHING_BONUS, NRL_QUALIFIED_COACHING_BONUS, NRL_UTILITY_RATING_COST, reduceNrlSeason, repairMatchday, simulateNrlSeasonWithoutManager, validNrlLiveScore, validNrlRatingChanges,
  type NrlAction, type NrlAttackPlan, type NrlCoachRole, type NrlFinalsArchive, type NrlFixture, type NrlKickingPlan, type NrlLeagueLadderArchive, type NrlLivePlanChoice, type NrlManagerState, type NrlMatchResult,
  type NrlPhysioTreatment, type NrlPlayer, type NrlRole, type NrlSavedLineup, type NrlYear,
} from '@/lib/nrlManager';
import {
  archiveNrlOrigin, createNrlOriginSeries, isNrlOriginSeries, nrlOriginCallUpIds, nrlOriginComplete, nrlOriginEligibility, NRL_ORIGIN_WORKLOAD,
  playNrlOriginMatch, selectNrlOriginReserve, selectNrlOriginStarter,
  setNrlOriginTactic, validNrlOriginHistory, type NrlOriginHistory, type NrlOriginSeries, type NrlOriginSide,
} from '@/lib/nrlOrigin';
import {
  isNrlJudiciary, judiciaryNeedsResponse, nrlJudiciaryBannedBefore, nrlJudiciaryBans, nrlJudiciaryCase, nrlJudiciaryMatchesAfter,
  nrlJudiciaryPenalty, nrlNewJudiciaryCase,
  type NrlJudiciaryCase, type NrlJudiciaryCarry, type NrlJudiciaryDecision,
} from '@/lib/nrlJudiciary';
import { createNrlWorldCup, isNrlWorldCupNation, isNrlWorldCupRun, type NrlWorldCupNation, type NrlWorldCupRun } from '@/lib/nrlWorldCupSave';

const SQUAD_SIZE = 30;
export const NRL_SAVE_MAX_CHARS = 1_000_000;
export const NRL_POSITION_TRAINING_ROUNDS = 4;
export const NRL_PRIMARY_ROLE_STARTS = 8;
const MAX_CONTRACT_YEARS = 4;
const COUNTEROFFER_YEARS = 3;
const OPENING_CASH = 2_500_000;
const MARKET_PER_ROLE = 4;
export const NRL_SHORTLIST_LIMIT = 12;
export const NRL_RECRUITMENT_PLAN_LIMIT = 3;
const RETIREMENT_AGE = 36;
const MEDICAL_UPGRADE_COST = { 2: 800_000, 3: 2_600_000 } as const;
const NRL_PHYSIO_COST = 60_000;
export const NRL_RENEWAL_HOLD_FEE = 25_000;
const AWAY_RECOVERY_COST = 120_000;
const AWAY_RECOVERY_FITNESS = 8;
const RESERVE_COACH_COST = 90_000;
const ACADEMY_UPGRADE_COST = 600_000;
const ACADEMY_PARALLEL_COST = 60_000;
export const NRL_ACADEMY_CROSS_TRAINING_COST = 75_000;
const ACADEMY_CROSS_TRAINING_ROUNDS = 2;
const ACADEMY_UPGRADE_POTENTIAL = 3;
const CONCESSIONS_UPGRADE_COST = 250_000;
const CONCESSIONS_HOME_INCOME = 25_000;
const BOARD_RECRUITMENT_BONUS = 100_000;
export const NRL_SELECTION_PROMISE = { appearances: 4, matches: 6, discount: 5 } as const;
const ROUND_OPERATING_COST = 75_000;
const TRAVEL_COST = 45_000;
export const NRL_TICKET_GATE_CHANGES = {
  value: { regularNonWin: 18_000, regularWin: -22_000, homeFinal: -36_000 },
  standard: { regularNonWin: 0, regularWin: 0, homeFinal: 0 },
  premium: { regularNonWin: -24_000, regularWin: 18_000, homeFinal: 36_000 },
} as const;
const SUPPORTER_FORM_MATCHES = 4;
const SUPPORTER_FORM_STEP = 6_000;
const SUPPORTER_FORM_LIMIT = SUPPORTER_FORM_MATCHES * SUPPORTER_FORM_STEP;
const SUPPORTER_PRICE_ADJUSTMENT = { value: 6_000, standard: 0, premium: -6_000 } as const;
type NrlSupporterForm = 'W' | 'D' | 'L';

export const NRL_SPONSOR_OFFERS = {
  fixed: { upfront: 200_000, bonus: 0 },
  finals: { upfront: 110_000, bonus: 200_000 },
  twoSeason: { upfront: 160_000, bonus: 0, secondYear: 295_000 },
} as const;
export type NrlSponsorOffer = keyof typeof NRL_SPONSOR_OFFERS;

const COACH_SIGNING_FEE = 120_000;
const COACH_ROUND_WAGE = 18_000;
const COACH_COURSE_FEE = COACH_SIGNING_FEE / 2;
const COACH_REASSIGNMENT_FEE = 60_000;
const COACH_COURSE_ROUNDS = 4;
const COACH_ROLES = ['attack', 'defense', 'development'] as const;
export type NrlStaffRole = typeof COACH_ROLES[number];
export const NRL_DEVELOPMENT_ASSISTANT = { appearances: 8, players: 3, nextAge: 24 } as const;
export const NRL_YOUTH_FOCUS = { appearances: 4, reviewAt: 21, nextAge: 24 } as const;
export const NRL_SKILL_WORK_APPEARANCES = 3;
const COACH_FIRST = ['Alden', 'Emery', 'Jory', 'Merrick', 'Quill', 'Rowe'];
const COACH_LAST = [
  'Ashford', 'Bexley', 'Callow', 'Denholm', 'Evers', 'Fairburn', 'Gosling', 'Hargreaves', 'Ireton', 'Jarrett', 'Kingsley', 'Lockhart',
  'Bramwell', 'Chetwynd', 'Dacre', 'Emsley', 'Fenwick', 'Redfern',
];
// Earlier saves rebuild each assistant's identity from the original six surnames.
const ORIGINAL_COACH_LAST = COACH_LAST.slice(-6);
const FIRST = ['Arlo', 'Asa', 'Beau', 'Brodie', 'Callum', 'Coby', 'Dane', 'Eli', 'Eru', 'Finn', 'Hemi', 'Isaac', 'Jalen', 'Jesse', 'Keanu', 'Koa', 'Lachlan', 'Levi', 'Luca', 'Malachi', 'Mana', 'Niko', 'Oren', 'Peni', 'Remy', 'Riley', 'Sol', 'Tama', 'Tane', 'Teo', 'Toby', 'Zane'];
const LAST = ['Arden', 'Ashby', 'Avery', 'Bennett', 'Bishop', 'Cairns', 'Cato', 'Dawson', 'Ellery', 'Forde', 'Frost', 'Grier', 'Hanley', 'Hartley', 'Hewitt', 'Ives', 'Kerr', 'Lennox', 'Linton', 'Marlow', 'Merritt', 'Nairn', 'Palmer', 'Parr', 'Preece', 'Reeve', 'Rourke', 'Rowan', 'Shaw', 'Vale', 'Voss', 'Wilder'];

export interface NrlContract { clubId: string; startYear: number; endYear: number; salary: number; developedAllowanceYears?: number[] }
export interface NrlCareerPlayer extends NrlPlayer {
  age: number;
  potential: number;
  contract: NrlContract | null;
  futureContract: NrlContract | null;
}
type MedicalUpgradeLevel = keyof typeof MEDICAL_UPGRADE_COST;
export type NrlMedicalLevel = 1 | MedicalUpgradeLevel;
interface NrlMedicalUpgrade { level: MedicalUpgradeLevel; round: number }
interface NrlCoachHire { role: NrlStaffRole; round: number; paidRounds: number; retained?: true; qualified?: true }
interface NrlMutualRelease { playerId: string; playerName: string; annualSalary: number }
interface NrlAcademyCrossTraining { playerId: string; playerName: string; role: NrlRole; startedRound: number }
interface NrlRenewalHold { playerId: string; playerName: string; bookedRound: number; annualSalary: number; exercisedRound?: number }
interface NrlBoardRecruitment {
  role: NrlRole;
  signed?: { id: string; name: string; round: number; salary: number };
  paid?: true;
}
interface NrlBoardPathways { brief?: 'rotation'; earnedBy?: string[] }
export type NrlTicketTier = keyof typeof NRL_TICKET_GATE_CHANGES;
type ActiveTicketTier = Exclude<NrlTicketTier, 'standard'>;
export interface NrlCareerBook {
  fromRound: number;
  openingCash: number;
  centralFunding: number;
  gateReceipts: number;
  wagesPaid: number;
  operatingCosts: number;
  medicalUpgrades?: NrlMedicalUpgrade[];
  physio?: NrlPhysioTreatment;
  awayRecoveryRound?: number;
  reserveCoachRound?: number;
  academyUpgradeRound?: number;
  academyParallelRound?: number;
  academyCrossTraining?: NrlAcademyCrossTraining;
  concessionsUpgradeRound?: number;
  concessionReceipts?: number;
  coachHire?: NrlCoachHire;
  coachCourseRound?: number;
  coachReassignmentRound?: number;
  mutualRelease?: NrlMutualRelease;
  rivalTakeover?: { playerId: string; playerName: string; sellerId: string; annualSalary: number; endYear: number };
  renewalHold?: NrlRenewalHold;
  ticketTier?: ActiveTicketTier;
  ticketReview?: { round: number; tier: NrlTicketTier };
  supporterAttendance?: true;
  sponsor?: { offer: NrlSponsorOffer; bonusPaid?: true; continued?: true };
  pathways?: NrlBoardPathways;
  boardRecruitment?: NrlBoardRecruitment;
}
export interface NrlCareerFinance extends NrlCareerBook { cash: number; profit: number }
export type NrlDevelopmentFocus = 'balanced' | 'youth' | 'veterans';
type ActiveDevelopmentFocus = Exclude<NrlDevelopmentFocus, 'balanced'>;
interface NrlSeasonOutArchive { ladder: string[]; finals: NrlFinalsArchive; leagueLadder?: NrlLeagueLadderArchive }
interface NrlCoachingRecord { wins: number; draws: number; losses: number }
export interface NrlCaretakerDeparture extends NrlCoachingRecord {
  clubId: string;
  finance: NrlCareerFinance;
}
interface NrlCaretakerReceipt {
  round: number;
  former: NrlCaretakerDeparture;
  incoming: NrlCoachingRecord;
}
export interface NrlCareerHistoryRow {
  year: number;
  clubId: string;
  rank: number;
  wins: number;
  draws: number;
  losses: number;
  championId: string;
  finance: NrlCareerFinance | null;
  scoring?: NrlSeasonScoringTotal[];
  finals?: NrlFinalsArchive;
  leagueLadder?: NrlLeagueLadderArchive;
  playerSeasons?: NrlSeasonPlayerArchive;
  development?: { focus: ActiveDevelopmentFocus; affected: number };
  coachDevelopment?: string[];
  reserveGrade?: { playerId: string; playerName: string; rounds: number; ratingGain: 0 | 1; role?: NrlRole };
  appointment?: NrlOffseasonAppointment;
  rejoinedClubId?: string;
  seasonOut?: NrlSeasonOutArchive;
  summerApplication?: NrlSummerApplicationReceipt;
  leagueRecruitment?: NrlLeagueRecruitmentDeal[];
  freeAgentFill?: NrlFreeAgentSigning[];
  retainedPlayer?: NrlFreeAgentSigning;
  academyCarry?: { version: 1; player: NrlCareerPlayer };
  coachRetained?: true;
  judiciary?: { case: NrlJudiciaryCase; matchesAfter: number };
  judiciaryCarry?: NrlJudiciaryCarry;
  attendanceForm?: string;
  caretaker?: NrlCaretakerReceipt;
}
export type NrlAcademyPriority = 'ready' | 'ceiling';
export const NRL_ACADEMY_PRIORITIES = {
  ready: { label: 'Ready sooner', rating: 2, potential: -2 },
  ceiling: { label: 'Higher ceiling', rating: -2, potential: 2 },
} as const;
interface NrlAcademyAssignment {
  player: NrlCareerPlayer;
  startedRound: number;
  priority?: NrlAcademyPriority;
  released?: true;
}
export interface NrlAcademyReport {
  role: NrlRole;
  startedRound: number;
  status: 'scouting' | 'ready' | 'signed' | 'released';
  player: NrlCareerPlayer | null;
  priority?: NrlAcademyPriority;
  crossTraining?: { role: NrlRole; remaining: number };
  retained?: true;
}
interface NrlPositionCourse { playerId: string; role: NrlRole; startedRound: number; intensiveBye?: number; intensiveMatch?: number }
interface NrlContractApproach {
  playerId: string;
  listedRound: number;
  endYear: number;
  destinationId?: string;
  outcome?: 'accepted' | 'declined';
}

interface NrlSelectionPromise { playerId: string; startedRound: number; endedRound?: number; mode?: 'starts' }
interface NrlRatingReview {
  round: number;
  changes: [playerId: string, change: 1 | -1][];
  focus?: string[];
  assistant?: string[];
}

type NrlMatchPlanSlot = 'first' | 'rotation';
interface NrlSavedMatchPlan { attackPlan: NrlAttackPlan; kickingPlan: NrlKickingPlan }

export interface NrlCareerState {
  version: 2;
  importedFromFile?: true;
  openingYear: NrlYear;
  openingRoster?: 'matchday-2026' | 'perth-signings-2027';
  customClub?: NrlCustomClub;
  season: NrlManagerState;
  players: NrlCareerPlayer[];
  history: NrlCareerHistoryRow[];
  finance: NrlCareerBook;
  legacySeason: boolean;
  leagueBook?: NrlLeagueBook;
  latestLeagueBook?: NrlLeagueBook;
  leagueBookFromYear?: number;
  caretakerJobs?: true;
  coachNamePool?: 2;
  caretakerDeparture?: NrlCaretakerDeparture;
  boardChallenge?: true;
  retired?: true;
  outOfWork?: true;
  satOutSeason?: true;
  academy?: NrlAcademyAssignment[];
  developmentFocus?: ActiveDevelopmentFocus;
  youthFocusRequiresAppearances?: true;
  developmentPriorityId?: string;
  ratingReview?: NrlRatingReview;
  shortlist?: string[];
  savedLineup?: NrlSavedLineup;
  savedRotationLineup?: NrlSavedLineup;
  savedMatchPlans?: Partial<Record<NrlMatchPlanSlot, NrlSavedMatchPlan>>;
  scheduledRotation?: { fixture: NrlFixture; preset: NrlSavedLineup; returnLineup?: NrlSavedLineup };
  positionTraining?: NrlPositionCourse;
  origin?: NrlOriginSeries;
  originClubCalendar?: true;
  originClubRecovery?: true;
  originHistory?: NrlOriginHistory[];
  worldCup?: NrlWorldCupRun;
  offseasonApplication?: string;
  summerApplication?: NrlSummerApplication;
  leagueRecruitment?: true;
  coachRetention?: true;
  preferFreeAgents?: true;
  retentionPriorityId?: string;
  contractApproach?: NrlContractApproach;
  selectionPromise?: NrlSelectionPromise;
}
type HalvesHonour = readonly [year: 2024 | 2025, role: 'Halfback' | 'Five-eighth'];
type NrlOpeningMatchdayPlayer = readonly [id: number, name: string, age: number, role: NrlRole, recentDallyM?: HalvesHonour];
export type NrlOpeningMatchdayRoster = Readonly<Record<string, readonly NrlOpeningMatchdayPlayer[]>>;
type NrlOpeningRosterPlayer = readonly [id: number | string, name: string, age: number | undefined, role: NrlRole, recentDallyM?: HalvesHonour];
const PERTH_SIGNINGS_COUNT = 27;
export const isNrlNamedPlayer = (id: string): boolean => /^nrl-real-(?:\d+|perth-[a-z]+(?:-[a-z]+)*)$/.test(id);

type OriginMatchAction = { year: number; side: NrlOriginSide; game: number } & (
  | { type: 'selectOriginStarter'; role: NrlRole; playerId: string }
  | { type: 'selectOriginReserve'; slot: number; playerId: string }
  | { type: 'setOriginTactic'; tactic: NrlOriginSeries['tactic'] }
  | { type: 'playOriginMatch' }
);
export interface NrlPrimaryRoleChange {
  fromYear: number; clubId: string; playerId: string; fromRole: NrlRole; toRole: NrlRole;
}

export type NrlCareerAction = NrlAction
  | { type: 'acceptCaretakerJob'; year: number; round: number; clubId: string; destinationId: string }
  | { type: 'bookPhysio'; year: number; clubId: string; round: number; playerId: string }
  | { type: 'startOrigin'; year: number; side: NrlOriginSide; nominationId?: string; fullPool?: true; clubWorkload?: true }
  | OriginMatchAction
  | { type: 'restOriginPlayer'; year: number; clubId: string; round: number; playerId: string | null }
  | { type: 'startWorldCupAppointment'; nation: NrlWorldCupNation }
  | { type: 'playWorldCupAppointment'; previous: NrlWorldCupRun; next: NrlWorldCupRun }
  | { type: 'setAttackPlan'; attackPlan: NrlAttackPlan; year: number; clubId: string; round: number }
  | { type: 'offerContract'; playerId: string; salary: number; years: number }
  | { type: 'setDevelopedAllowance'; year: number; clubId: string; allowanceYear: number; playerId: string | null }
  | { type: 'bookRenewalHold'; year: number; clubId: string; round: number; playerId: string; annualSalary: number }
  | { type: 'exerciseRenewalHold'; year: number; clubId: string; round: number; playerId: string }
  | { type: 'makeSelectionPromise'; year: number; clubId: string; round: number; playerId: string; mode?: 'starts' }
  | { type: 'endSelectionPromise'; year: number; clubId: string; round: number; playerId: string; startedRound: number }
  | { type: 'acceptCounteroffer'; playerId: string; year: number; offeredSalary: number; contract: NrlContract }
  | { type: 'arrangeTakeover'; year: number; clubId: string; playerId: string; destinationId: string }
  | { type: 'swapContracts'; year: number; clubId: string; outgoingId: string; incomingId: string }
  | { type: 'takeOverRivalContract'; year: number; clubId: string; playerId: string; fee: number }
  | { type: 'inviteContractApproach'; year: number; clubId: string; round: number; playerId: string; permission: boolean }
  | { type: 'answerContractApproach'; year: number; clubId: string; listedRound: number; playerId: string; destinationId: string; decision: 'accept' | 'decline' }
  | { type: 'agreeMutualRelease'; year: number; clubId: string; playerId: string }
  | { type: 'saveLineup'; year: number; clubId: string; slot?: 'rotation' }
  | { type: 'applySavedLineup'; previewKey: string; slot?: 'rotation' }
  | { type: 'saveMatchPlan'; year: number; clubId: string; round: number; slot: NrlMatchPlanSlot }
  | { type: 'applySavedMatchPlan'; year: number; clubId: string; round: number; slot: NrlMatchPlanSlot; previewKey: string }
  | { type: 'scheduleRotation'; year: number; clubId: string; round: number; fixtureRound: number }
  | { type: 'cancelRotation'; year: number; clubId: string; round: number }
  | { type: 'startPositionTraining'; year: number; clubId: string; round: number; playerId: string; role: NrlRole }
  | { type: 'cancelPositionTraining'; year: number; clubId: string; playerId: string; role: NrlRole; startedRound: number }
  | { type: 'runIntensiveBye'; year: number; clubId: string; round: number; playerId: string; startedRound: number }
  | { type: 'setIntensivePositionTraining'; year: number; clubId: string; round: number; playerId: string; startedRound: number; enabled: boolean }
  | { type: 'setIndividualSkillWork'; year: number; clubId: string; round: number; playerId: string | null }
  | { type: 'startReserveGrade'; year: number; clubId: string; round: number; playerId: string; role?: NrlRole }
  | { type: 'recallReserveGrade' | 'bookReserveCoach'; year: number; clubId: string; round: number; playerId: string }
  | { type: 'setShortlist'; playerId: string; saved: boolean; year: number }
  | { type: 'scoutAcademy'; role: NrlRole; priority?: NrlAcademyPriority }
  | { type: 'scoutAcademyParallel'; year: number; clubId: string; round: number; role: NrlRole; priority?: NrlAcademyPriority }
  | { type: 'startAcademyCrossTraining'; year: number; clubId: string; round: number; playerId: string; role: NrlRole }
  | { type: 'promoteAcademy'; playerId: string }
  | { type: 'releaseAcademyProspect'; year: number; clubId: string; playerId: string }
  | { type: 'setDevelopmentFocus'; focus: NrlDevelopmentFocus }
  | { type: 'setDevelopmentPriority'; year: number; clubId: string; round: number; playerId: string | null }
  | ({ type: 'upgradeMedical'; level: MedicalUpgradeLevel } & Partial<{ year: number; clubId: string; round: number }>)
  | { type: 'upgradeAcademy'; year: number; clubId: string; round: number }
  | { type: 'upgradeConcessions'; year: number; clubId: string; round: number }
  | { type: 'bookAwayRecovery'; year: number; clubId: string; round: number }
  | { type: 'hireCoach'; role: NrlCoachRole; year: number; clubId?: string; round: number }
  | { type: 'hireCoach'; role: 'development'; year: number; clubId: string; round: number }
  | { type: 'setTicketTier'; tier: NrlTicketTier; year: number; round: number }
  | { type: 'reviewTicketTier'; tier: NrlTicketTier; year: number; clubId: string; round: number }
  | { type: 'setSupporterAttendance'; year: number; clubId: string; enabled: boolean }
  | { type: 'signSponsor'; offer: NrlSponsorOffer; year: number; clubId: string }
  | { type: 'acceptBoardPathways'; year: number; clubId: string; brief?: NrlPathwaysBrief }
  | { type: 'acceptBoardRecruitment'; year: number; clubId: string; role: NrlRole }
  | { type: 'startNextSeason'; move?: { fromYear: number; clubId: string }; freeAgents?: { fromYear: number; clubId: string };
      carryLineups?: { fromYear: number; clubId: string }; primaryRole?: NrlPrimaryRoleChange; freeAgentTarget?: NrlOffseasonFreeAgentTarget;
      academyCarry?: { fromYear: number; clubId: string; playerId: string } }
  | { type: 'applyForOffseasonJob'; year: number; clubId: string; destinationId: string }
  | { type: 'acceptOffseasonJob'; year: number; clubId: string; destinationId: string; bringAssistant?: true }
  | { type: 'leaveClub'; year: number; clubId: string }
  | { type: 'acceptVacancy'; year: number; clubId: string; destinationId: string; joinYear?: number }
  | { type: 'simulateSeasonOut'; year: number; clubId: string }
  | { type: 'applyForSummerJob'; year: number; clubId: string; round: number; destinationId: string }
  | { type: 'setOffseasonFreeAgents'; year: number; clubId: string; enabled: boolean }
  | { type: 'setRetentionPriority'; year: number; clubId: string; playerId: string | null }
  | { type: 'setLeagueRecruitment'; year: number; clubId: string; enabled: boolean }
  | { type: 'setCoachRetention'; year: number; clubId: string; enabled: boolean }
  | { type: 'reassignCoach'; year: number; clubId: string; round: number }
  | { type: 'startCoachCourse'; year: number; clubId: string; round: number }
  | { type: 'resolveJudiciary'; year: number; clubId: string; caseRound: number; decision: NrlJudiciaryDecision }
  | { type: 'retireCareer'; year: number; clubId: string };

export interface NrlCareerCap {
  year: number;
  cap: number;
  minimumSalary: number;
  committed: number;
  developedAllowance?: number;
  slots: number;
  openSlots: number;
  holds: number;
  available: number;
}

export interface NrlCareerMarketEntry {
  player: NrlCareerPlayer;
  askingSalary: number;
  promiseDiscount?: true;
  startYear: number;
  kind: 'renewal' | 'rival' | 'freeAgent';
}
export type NrlContractQuote = { ok: true; contract: NrlContract } | { ok: false; reason: string };

const rngFor = (seed: number, label: string) => rngFrom(hashLabel(`${seed}|${label}`));
const lastRound = (year: number) => nrlRegularRounds(year) + 4;
const intIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const byRating = (a: NrlCareerPlayer, b: NrlCareerPlayer) => b.rating - a.rating || a.id.localeCompare(b.id);
const activeDevelopmentFocus = (value: unknown): value is ActiveDevelopmentFocus => value === 'youth' || value === 'veterans';
const isCoachRole = (value: unknown): value is NrlStaffRole => COACH_ROLES.some(role => role === value);
const activeTicketTier = (value: unknown): value is ActiveTicketTier => value === 'value' || value === 'premium';
const isTicketTier = (value: unknown): value is NrlTicketTier => value === 'standard' || activeTicketTier(value);

function contractIn(player: NrlCareerPlayer, year: number): NrlContract | null {
  const current = player.contract;
  if (current && current.startYear <= year && year <= current.endYear) return current;
  const future = player.futureContract;
  return future && future.startYear <= year && year <= future.endYear ? future : null;
}

function squadAt(players: NrlCareerPlayer[], clubId: string, year: number): NrlCareerPlayer[] {
  return players.filter(player => contractIn(player, year)?.clubId === clubId);
}

function leaguePlayers(players: readonly NrlCareerPlayer[], year: number): NrlLeaguePlayer[] {
  return players.flatMap(player => {
    const contract = contractIn(player, year);
    const { id, name, role, rating, secondaryRole } = player;
    return contract ? [{ id, name, role, rating, secondaryRole, clubId: contract.clubId }] : [];
  });
}

export function nrlCareerSquad(state: NrlCareerState, year = state.season.year): NrlCareerPlayer[] {
  const { clubId, squad } = state.season;
  const signed = squadAt(state.players, clubId, year);
  if (year !== state.season.year) return signed;
  const players = new Map(signed.map(player => [player.id, player]));
  return squad.map(player => players.get(player.id)!);
}

export const DEVELOPED_PLAYER_ALLOWANCE = 300_000;

function developedAllowanceFor(contracts: readonly NrlContract[], year: number): number {
  return Math.min(DEVELOPED_PLAYER_ALLOWANCE, contracts.reduce((sum, contract) =>
    sum + (contract.developedAllowanceYears?.includes(year) ? contract.salary : 0), 0));
}

function capFor(players: NrlCareerPlayer[], clubId: string, year: number): NrlCareerCap {
  const { cap, minimumSalary } = nrlSeasonPlan(year);
  const contracts = players.map(player => contractIn(player, year)).filter((contract): contract is NrlContract => contract?.clubId === clubId);
  const committed = contracts.reduce((sum, contract) => sum + contract.salary, 0);
  const slots = contracts.length;
  const openSlots = Math.max(0, SQUAD_SIZE - slots);
  const holds = openSlots * minimumSalary;
  const developedAllowance = developedAllowanceFor(contracts, year);
  return { year, cap, minimumSalary, committed, slots, openSlots, holds, available: cap - committed - holds + developedAllowance,
    ...(developedAllowance && { developedAllowance }) };
}

export function nrlCareerCap(state: NrlCareerState, year = state.season.year): NrlCareerCap {
  return capFor(state.players, state.season.clubId, year);
}

export function nrlContractDepartureCapGain(state: NrlCareerState, playerId: string, year: number): number {
  const after = capFor(state.players.filter(player => player.id !== playerId), state.season.clubId, year);
  return after.available - nrlCareerCap(state, year).available;
}

function developedAtClub(state: NrlCareerState, playerId: string, clubId: string, year: number): boolean {
  return state.history.some(receipt => receipt?.clubId === clubId && receipt.year + 2 <= year
    && receipt.academyCarry?.player?.id === playerId);
}

export function nrlDevelopedAllowanceOptions(state: NrlCareerState) {
  const { season, legacySeason, outOfWork, retired } = state;
  if (legacySeason || outOfWork || retired || season.live || !season.kickerId || season.year === NRL_LAST_YEAR) return null;
  const allowanceYear = season.year + 1;
  const options = squadAt(state.players, season.clubId, allowanceYear).filter(player =>
    developedAtClub(state, player.id, season.clubId, allowanceYear)).map(player => {
    const contract = contractIn(player, allowanceYear)!;
    return { player, contract, allowance: Math.min(DEVELOPED_PLAYER_ALLOWANCE, contract.salary) };
  });
  const nominated = options.find(({ contract }) => contract.developedAllowanceYears?.includes(allowanceYear));
  return { allowanceYear, options, nominated };
}

function withAllowanceYears(contract: NrlContract, years: number[]): NrlContract {
  const { developedAllowanceYears: _oldYears, ...terms } = contract;
  return years.length ? { ...terms, developedAllowanceYears: years } : terms;
}

export function nrlDevelopedAllowanceQuote(state: NrlCareerState, playerId: string | null):
  { ok: true; players: NrlCareerPlayer[]; cap: NrlCareerCap } | { ok: false; reason: string } {
  const plan = nrlDevelopedAllowanceOptions(state);
  if (!plan) return { ok: false, reason: 'The developed player allowance is unavailable.' };
  const { allowanceYear, options, nominated } = plan;
  const selected = options.find(option => option.player.id === playerId);
  if (!selected && (playerId !== null || !nominated)) return { ok: false, reason: 'Choose a signed academy graduate.' };
  if (selected && selected === nominated) return { ok: false, reason: 'This nomination is already in place.' };
  const players = state.players.map(player => {
    const option = player === selected?.player ? selected : player === nominated?.player ? nominated : undefined;
    if (!option) return player;
    const { contract } = option;
    const years = (contract.developedAllowanceYears ?? []).filter(year => year !== allowanceYear);
    if (option === selected) years.push(allowanceYear);
    const revised = withAllowanceYears(contract, years.sort((a, b) => a - b));
    return contract === player.contract ? { ...player, contract: revised } : { ...player, futureContract: revised };
  });
  const cap = capFor(players, state.season.clubId, allowanceYear);
  return cap.available < 0 ? { ok: false, reason: `The signed ${allowanceYear} squad still needs this cap relief.` }
    : { ok: true, players, cap };
}

function makePlayer(id: string, role: NrlRole, rating: number, rng: () => number, taken: Set<string>, rookie = false): NrlCareerPlayer {
  return enrichPlayer({ id, role, rating, name: uniqueName(rng, FIRST, LAST, taken), fitness: 100 }, rng, rookie);
}

function enrichPlayer(player: NrlPlayer, rng: () => number, rookie = false, openingAge?: number): NrlCareerPlayer {
  const age = openingAge ?? (rookie ? 18 + Math.floor(rng() * 4) : 20 + Math.floor(rng() * 14));
  const potential = clampi(player.rating + rng() * (age <= 24 ? 12 : 4), player.rating, 98);
  return { ...player, age, potential, contract: null, futureContract: null };
}

function initialSquad(club: NrlClub, year: number, seed: number, taken: Set<string>, starting: NrlPlayer[] = [],
  openingTeam?: readonly NrlOpeningRosterPlayer[]): NrlCareerPlayer[] {
  const rng = rngFor(seed, `squad|${club.id}|${year}`);
  // An individual award supplies a floor on the game's scale, independent of the player's club.
  const strengths = openingTeam?.some(row => row[4]) && year === 2026
    ? nrlSeasonPlan(year).clubs.map(c => c.strength).sort((a, b) => a - b) : [];
  const honoursFloor = strengths[Math.floor(strengths.length * 0.75)] ?? 0;
  const players = openingTeam ? openingTeam.map(([id, name, age, role, recentDallyM], index) => {
    const honour = year === 2026 ? recentDallyM : undefined;
    const drawnRating = clampi(club.strength + (rng() - 0.5) * 14 - (year === 2026 && index >= NRL_ROLES.length ? 5 : 0), 40, 98);
    const rating = honour ? Math.max(drawnRating, honoursFloor) : drawnRating;
    const secondaryRole = honour && honour[1] !== role ? honour[1] : undefined;
    const playerId = typeof id === 'number' ? `nrl-real-${id}` : `nrl-real-perth-${id}`;
    return enrichPlayer({ id: playerId, name, role, rating, fitness: 100, ...(secondaryRole && { secondaryRole }) }, rng, false, age);
  }) : starting.map(player => enrichPlayer(player, rng));
  for (let index = players.length; index < SQUAD_SIZE; index++) {
    const role = openingTeam ? nextRole(players) : NRL_ROLES[index % NRL_ROLES.length];
    const rating = clampi(club.strength + (rng() - 0.5) * 14 - (index >= 13 ? 5 : 0), 40, 98);
    players.push(makePlayer(`nrl-${club.id}-${year}-${index}`, role, rating, rng, taken));
  }
  const { cap, minimumSalary } = nrlSeasonPlan(year);
  // Starter salaries are evenly spread above the larger known floor so existing deals stay legal in 2027.
  const floor = Math.max(minimumSalary, nrlSeasonPlan(2027).minimumSalary);
  const extra = Math.floor(cap * 0.94) - floor * SQUAD_SIZE;
  const weights = players.map(player => (player.rating - 36) ** 2);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  return players.map((player, index) => ({
    ...player,
    contract: {
      clubId: club.id, startYear: year,
      endYear: Math.min(NRL_LAST_YEAR, year + (index % 3)),
      salary: floor + Math.floor(extra * weights[index] / weightTotal),
    },
  }));
}

function newMarket(seed: number, year: number, taken: Set<string>): NrlCareerPlayer[] {
  const rng = rngFor(seed, `market|${year}`);
  return NRL_ROLES.flatMap((role, index) => Array.from({ length: 3 }, (_, prospect) => {
    const rating = clampi(49 + rng() * 23, 40, 98);
    return makePlayer(`nrl-market-${year}-${index}-${prospect}`, role, rating, rng, taken, prospect === 2);
  }));
}

function baseSalary(rating: number, year: number): number {
  const { minimumSalary } = nrlSeasonPlan(year);
  return minimumSalary + Math.round(Math.max(0, rating - 54) ** 2 * 340 / 5_000) * 5_000;
}

function marketStartYear(state: NrlCareerState, player: NrlCareerPlayer): number | null {
  if (player.futureContract || player.age >= RETIREMENT_AGE || state.season.year === NRL_LAST_YEAR) return null;
  const { contract } = player;
  const { clubId, year } = state.season;
  const own = contract?.clubId === clubId;
  if (contract && !own && contract.endYear !== year) return null;
  const startYear = (contract?.endYear ?? year) + 1;
  return startYear <= NRL_LAST_YEAR ? startYear : null;
}

function renewableExpiringDeal(season: NrlManagerState, player: NrlCareerPlayer) {
  return !isNrlNamedPlayer(player.id) && player.age + 1 < RETIREMENT_AGE
    && player.contract?.clubId === season.clubId && player.contract.endYear === season.year;
}

function enoughPromiseFixtures(season: NrlManagerState, start: number) {
  return nrlSeasonPlan(season.year).draw.slice(start - 1)
    .filter(fixtures => fixtures.some(pair => pair.includes(season.clubId))).length >= NRL_SELECTION_PROMISE.matches;
}

export function nrlSelectionPromiseCandidates(state: NrlCareerState, mode?: NrlSelectionPromise['mode']): NrlCareerPlayer[] {
  const { season, legacySeason, retired, selectionPromise } = state;
  if (legacySeason || retired || selectionPromise || !season.kickerId || season.live || season.phase !== 'regular'
    || season.year === NRL_LAST_YEAR || judiciaryNeedsResponse(season) || !enoughPromiseFixtures(season, season.round)) return [];
  const unavailable = nrlUnavailable(season);
  return nrlCareerSquad(state).filter(player => renewableExpiringDeal(season, player) && !player.futureContract && !unavailable.has(player.id)
    && (mode !== 'starts' || qualifiesForStartingPromise(season, player.id, season.round)));
}

function unavailableForPromise(season: NrlManagerState, playerId: string, round: number) {
  const spell = season.reserveGrade;
  if (spell?.playerId === playerId && spell.startedRound <= round
    && round < nrlReserveGradeEnd(spell)) return true;
  if (nrlInjuries(season, round).has(playerId) || nrlClubOriginAbsences(season, season.clubId, round).includes(playerId)) return true;
  return Boolean(season.judiciary && nrlJudiciaryBannedBefore(season, playerId, round));
}

function eligiblePromiseMatch(season: NrlManagerState, match: NrlMatchResult, playerId: string) {
  return !match.finalsRound && (match.homeId === season.clubId || match.awayId === season.clubId)
    && match.playerScoring !== undefined && !unavailableForPromise(season, playerId, match.round);
}

function qualifiesForStartingPromise(season: NrlManagerState, playerId: string, beforeRound: number) {
  const recent = season.results.filter(match => match.round < beforeRound && eligiblePromiseMatch(season, match, playerId)).slice(-6);
  return recent.length === 6 && recent.filter(match => match.playerScoring!.starters.includes(playerId)).length <= 2;
}

export function nrlSelectionPromiseTerms(mode?: NrlSelectionPromise['mode']) {
  return mode === 'starts' ? { ...NRL_SELECTION_PROMISE, discount: 7 } : NRL_SELECTION_PROMISE;
}

function selectionPromiseProgress(season: NrlManagerState, selectionPromise: NrlSelectionPromise) {
  const { playerId, startedRound, mode } = selectionPromise;
  const { appearances: target, matches: limit } = nrlSelectionPromiseTerms(mode);
  let appearances = 0;
  let eligible = 0;
  for (const match of season.results) {
    if (selectionPromise.endedRound !== undefined && match.round >= selectionPromise.endedRound) break;
    if (match.round < startedRound || !eligiblePromiseMatch(season, match, playerId)) continue;
    eligible++;
    if (match.playerScoring!.starters.includes(playerId) || (mode !== 'starts' && match.benchUsed?.includes(playerId))) appearances++;
    if (appearances === target || eligible === limit) break;
  }
  return { appearances, eligible };
}

export function nrlSelectionPromise({ season, selectionPromise }: NrlCareerState) {
  if (!selectionPromise) return null;
  const { appearances, eligible } = selectionPromiseProgress(season, selectionPromise);
  const terms = nrlSelectionPromiseTerms(selectionPromise.mode);
  const status = selectionPromise.endedRound !== undefined ? 'ended' : appearances === terms.appearances ? 'kept'
    : eligible === terms.matches || season.phase !== 'regular' ? 'missed' : 'pending';
  return { ...selectionPromise, appearances, eligible, status };
}

function salaryRequest(player: NrlCareerPlayer, startYear: number, own: boolean, promiseDiscount: number) {
  const asking = Math.max(baseSalary(player.rating, startYear), own ? Math.floor(player.contract!.salary * 0.94) : 0);
  return promiseDiscount ? Math.max(nrlSeasonPlan(startYear).minimumSalary, Math.ceil(asking * (100 - promiseDiscount) / 100)) : asking;
}

function marketEntry(state: NrlCareerState, player: NrlCareerPlayer): NrlCareerMarketEntry | null {
  if (state.finance.mutualRelease?.playerId === player.id) return null;
  const startYear = marketStartYear(state, player);
  if (startYear === null) return null;
  const { contract } = player;
  const own = contract?.clubId === state.season.clubId;
  const promise = own && state.selectionPromise?.playerId === player.id ? nrlSelectionPromise(state) : null;
  const promiseDiscount = promise?.status === 'kept' ? nrlSelectionPromiseTerms(promise.mode).discount : 0;
  const askingSalary = salaryRequest(player, startYear, own, promiseDiscount);
  return { player, startYear, askingSalary, kind: own ? 'renewal' : contract ? 'rival' : 'freeAgent',
    ...(promiseDiscount > 0 && { promiseDiscount: true as const }) };
}

export function nrlCareerMarket(state: NrlCareerState): NrlCareerMarketEntry[] {
  return state.players.slice().sort(byRating).flatMap(player => {
    const entry = marketEntry(state, player);
    return entry ? [entry] : [];
  });
}

export function nrlRivalSquad(state: NrlCareerState, clubId: string) {
  const { year } = state.season;
  if (clubId === state.season.clubId) return [];
  return squadAt(state.players, clubId, year).sort(byRating).map(player => ({
    player,
    contractEnd: contractIn(player, year)!.endYear,
    marketYear: marketEntry(state, player)?.startYear ?? null,
  }));
}

function isRecruitmentTarget(state: NrlCareerState, id: string): boolean {
  const player = state.players.find(candidate => candidate.id === id);
  const entry = player && marketEntry(state, player);
  return Boolean(entry && entry.kind !== 'renewal');
}

function withShortlist(state: NrlCareerState, ids: string[]): NrlCareerState {
  if (ids.length) return { ...state, shortlist: ids };
  if (!state.shortlist) return state;
  const { shortlist, ...next } = state;
  return next;
}

const missingRoles = (squad: NrlCareerPlayer[]) => NRL_ROLES.filter(role => !squad.some(player => player.role === role));

export function nrlContractOffer(state: NrlCareerState, playerId: string, salary: number, years: number): NrlContractQuote {
  const player = state.players.find(candidate => candidate.id === playerId);
  const entry = player ? marketEntry(state, player) : null;
  return entry ? checkContractOffer(state, entry, salary, years) : { ok: false, reason: 'This player is unavailable.' };
}

function playersWithContract(players: NrlCareerPlayer[], playerId: string, contract: NrlContract) {
  return players.map(player => player.id === playerId ? { ...player, futureContract: contract } : player);
}

export function nrlContractCapImpact(state: NrlCareerState, playerId: string, contract: NrlContract) {
  if (state.retired || state.season.live) return [];
  const players = playersWithContract(state.players, playerId, contract);
  return Array.from({ length: contract.endYear - contract.startYear + 1 }, (_, index) => {
    const year = contract.startYear + index;
    return { before: nrlCareerCap(state, year), after: capFor(players, state.season.clubId, year) };
  });
}

export function nrlContractTermLimit(startYear: number) {
  return Math.min(MAX_CONTRACT_YEARS, NRL_LAST_YEAR - startYear + 1);
}

export interface NrlRecruitmentPick { playerId: string; years: number }

export function nrlRecruitmentPlan(career: NrlCareerState, picks: readonly NrlRecruitmentPick[]) {
  let preview = career;
  const seen = new Set<string>();
  const nextYear = career.season.year + 1;
  let lastYear = nextYear;
  const offers = picks.slice(0, NRL_RECRUITMENT_PLAN_LIMIT).map(({ playerId, years }) => {
    const player = career.players.find(candidate => candidate.id === playerId);
    const entry = player && marketEntry(career, player);
    let quote: NrlContractQuote;
    if (!entry || (entry.kind !== 'renewal' && !career.shortlist?.includes(playerId))) {
      quote = { ok: false, reason: 'Choose an eligible renewal or shortlisted player.' };
    } else if (seen.has(playerId)) {
      quote = { ok: false, reason: 'Choose this player only once.' };
    } else {
      seen.add(playerId);
      quote = nrlContractOffer(preview, playerId, entry.askingSalary, years);
      if (intIn(years, 1, nrlContractTermLimit(entry.startYear))) {
        lastYear = Math.max(lastYear, entry.startYear + years - 1);
      }
      if (quote.ok) {
        const agreed = reduceNrlCareer(preview, { type: 'offerContract', playerId, salary: entry.askingSalary, years });
        if (agreed === preview) quote = { ok: false, reason: 'Contract offers are unavailable right now.' };
        else preview = agreed;
      }
    }
    return { playerId, quote };
  });
  const seasons = [];
  for (let year = nextYear; year <= Math.min(NRL_LAST_YEAR, lastYear); year++) {
    seasons.push({ before: nrlCareerCap(career, year), after: nrlCareerCap(preview, year) });
  }
  return { offers, seasons };
}

export function nrlContractCounteroffer(state: NrlCareerState, playerId: string, offeredSalary: number): NrlContractQuote {
  if (state.legacySeason) return { ok: false, reason: 'Counteroffers open next season for this imported career.' };
  const player = state.players.find(candidate => candidate.id === playerId);
  const entry = player ? marketEntry(state, player) : null;
  if (state.retired || state.season.live || !entry) return { ok: false, reason: 'This player is unavailable.' };
  if (entry.promiseDiscount) {
    return { ok: false, reason: 'This player’s asking salary already includes the selection promise discount.' };
  }
  const { minimumSalary } = nrlSeasonPlan(entry.startYear);
  if (!intIn(offeredSalary, minimumSalary, entry.askingSalary - 1)) {
    return { ok: false, reason: 'Enter a whole AUD amount below the asking salary and at least the league minimum.' };
  }
  if (entry.startYear + COUNTEROFFER_YEARS - 1 > NRL_LAST_YEAR) {
    return { ok: false, reason: 'There are fewer than three seasons left for this contract.' };
  }
  const salary = Math.max(offeredSalary, Math.ceil(entry.askingSalary * 95 / 100));
  return checkContractOffer(state, { ...entry, askingSalary: salary }, salary, COUNTEROFFER_YEARS);
}

function checkContractOffer(
  state: NrlCareerState, entry: Pick<NrlCareerMarketEntry, 'startYear' | 'askingSalary' | 'player'>, salary: number, years: number,
): NrlContractQuote {
  if (!intIn(years, 1, nrlContractTermLimit(entry.startYear))) {
    return { ok: false, reason: 'Choose a contract from one to four years.' };
  }
  if (!intIn(salary, entry.askingSalary, Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: 'Offer at least the asking salary in whole AUD.' };
  }
  const { clubId } = state.season;
  const contract = { clubId, startYear: entry.startYear, endYear: entry.startYear + years - 1, salary };
  const reason = contractCapacityRefusal(state.players, entry.player, contract);
  return reason ? { ok: false, reason } : { ok: true, contract };
}

function contractCapacityRefusal(players: NrlCareerPlayer[], player: NrlCareerPlayer, contract: NrlContract): string | null {
  const { clubId, salary, startYear, endYear } = contract;
  for (let year = startYear; year <= endYear; year++) {
    const cap = capFor(players, clubId, year);
    if (!cap.openSlots) return `The ${year} squad already has 30 contracts.`;
    if (salary > cap.available + cap.minimumSalary) return `This offer exceeds the ${year} salary cap.`;
    if (missingRoles([...squadAt(players, clubId, year), player]).length >= cap.openSlots) {
      return `Keep enough ${year} squad places to cover every starting position.`;
    }
  }
  return null;
}

export function nrlRenewalHoldOptions(state: NrlCareerState): NrlCareerMarketEntry[] {
  const { season, finance } = state;
  if (state.legacySeason || state.retired || state.outOfWork || !season.kickerId || season.live || season.phase !== 'regular'
    || season.year === NRL_LAST_YEAR || finance.renewalHold || facilityPurchaseRefusal(finance, lastRound(season.year), NRL_RENEWAL_HOLD_FEE)) return [];
  return nrlCareerSquad(state).flatMap(player => {
    if (!renewableExpiringDeal(season, player)) return [];
    const entry = marketEntry(state, player);
    return entry && checkContractOffer(state, entry, entry.askingSalary, 1).ok ? [entry] : [];
  });
}

export function nrlRenewalHoldQuote(state: NrlCareerState): NrlContractQuote {
  const { season, finance: { renewalHold } } = state;
  if (!renewalHold || renewalHold.exercisedRound !== undefined || state.retired || state.outOfWork || season.live)
    return { ok: false, reason: 'There is no available renewal hold.' };
  const player = state.players.find(row => row.id === renewalHold.playerId);
  if (!player || !renewableExpiringDeal(season, player)) return { ok: false, reason: 'This player is unavailable.' };
  if (player.futureContract) return { ok: false, reason: 'This player already has a new deal.' };
  const { annualSalary } = renewalHold;
  return checkContractOffer(state, { player, startYear: season.year + 1, askingSalary: annualSalary }, annualSalary, 1);
}

export function nrlTakeoverPlayers(state: NrlCareerState): NrlCareerPlayer[] {
  const { clubId, year, live } = state.season;
  if (state.legacySeason || state.retired || live || year === NRL_LAST_YEAR) return [];
  return state.players.filter(player =>
    player.contract?.clubId === clubId && player.contract.endYear > year && !player.futureContract);
}

export function nrlTakeoverOffers(state: NrlCareerState, playerId: string): NrlContract[] {
  return nrlTakeoverDiscovery(state, playerId).offers;
}

export function nrlTakeoverDiscovery(state: NrlCareerState, playerId: string, action: 'arranging a move' | 'inviting approaches' | 'accepting' = 'arranging a move'):
  { offers: NrlContract[]; reason: string | null } {
  const { clubId, year } = state.season;
  const player = nrlTakeoverPlayers(state).find(candidate => candidate.id === playerId);
  if (!player?.contract) return { offers: [], reason: null };
  const { salary, endYear } = player.contract;
  const reason = contractApproachCoverRefusal(state, player, endYear, action);
  if (reason) return { offers: [], reason };
  const startYear = year + 1;
  // Expansion clubs get their initial 30-player squad when they join the league.
  const offers = nrlSeasonPlan(year).clubs.flatMap(club => {
    if (club.id === clubId || squadAt(state.players, club.id, startYear).some(
      signed => signed.role === player.role && signed.rating >= player.rating,
    )) return [];
    const contract = { clubId: club.id, startYear, endYear, salary };
    return contractCapacityRefusal(state.players, player, contract) ? [] : [contract];
  });
  return { offers, reason: null };
}

const CONTRACT_APPROACH_ROUNDS = 2;
export const nrlContractApproachLastRound = (year: number) => nrlRegularRounds(year) - CONTRACT_APPROACH_ROUNDS;

function shortenedContract(contract: NrlContract, endYear: number): NrlContract {
  return withAllowanceYears({ ...contract, endYear }, (contract.developedAllowanceYears ?? []).filter(year => year <= endYear));
}

function transferredContract(contract: NrlContract, clubId: string, startYear: number): NrlContract {
  return { ...withAllowanceYears(contract, []), clubId, startYear };
}

function applyTakeover(state: NrlCareerState, playerId: string, futureContract: NrlContract) {
  const { year } = state.season;
  const current = state.developmentPriorityId === playerId ? clearDevelopmentPriority(state) : state;
  return { ...current, players: state.players.map(player => player.id === playerId
    ? { ...player, contract: shortenedContract(player.contract!, year), futureContract }
    : player) };
}

export function nrlContractSwapPlayers(state: NrlCareerState): NrlCareerPlayer[] {
  return state.season.phase === 'complete' && state.season.kickerId && !state.outOfWork
    ? nrlTakeoverPlayers(state).sort(byRating) : [];
}

export function nrlContractSwapOptions(state: NrlCareerState, outgoingId: string, incomingId?: string) {
  const { year, clubId } = state.season;
  const outgoing = nrlContractSwapPlayers(state).find(player => player.id === outgoingId);
  if (!outgoing?.contract) return [];
  const outgoingTerms = outgoing.contract;
  const startYear = year + 1;
  return state.players.slice().sort(byRating).flatMap(incoming => {
    const terms = incoming.contract;
    if ((incomingId !== undefined && incoming.id !== incomingId) || !terms || terms.clubId === clubId
      || terms.endYear < startYear || incoming.futureContract || incoming.rating > outgoing.rating
      || (incoming.rating === outgoing.rating && outgoingTerms.salary > terms.salary)) return [];
    const toRivalClub = transferredContract(outgoingTerms, terms.clubId, startYear);
    const toOwnClub = transferredContract(terms, clubId, startYear);
    const { players } = applyTakeover(applyTakeover(state, outgoing.id, toRivalClub), incoming.id, toOwnClub);
    const clubs = [[clubId, outgoing.role], [terms.clubId, incoming.role]] as const;
    for (let nextYear = startYear; nextYear <= Math.max(terms.endYear, outgoingTerms.endYear); nextYear++) {
      for (const [team, role] of clubs) {
        const signed = squadAt(players, team, nextYear);
        const cap = capFor(players, team, nextYear);
        if (cap.slots > SQUAD_SIZE || cap.available < 0 || missingRoles(signed).length > cap.openSlots
          || (nextYear === startYear && !signed.some(player => player.role === role))) return [];
      }
    }
    return [{ outgoing, incoming, toOwnClub, toRivalClub, capRoom: capFor(players, clubId, startYear).available }];
  });
}

export function nrlRivalTakeoverOpen({ season, legacySeason, retired, outOfWork }: NrlCareerState) {
  return season.phase === 'complete' && !!season.kickerId && season.year < NRL_LAST_YEAR
    && !legacySeason && !retired && !outOfWork;
}

function transferableRivalDeal(player: NrlCareerPlayer, clubId: string, year: number): NrlContract | null {
  const { contract, age, futureContract } = player;
  return contract && contract.clubId !== clubId && contract.endYear > year && !futureContract && age + 1 < RETIREMENT_AGE ? contract : null;
}

function rivalRetainsCover(players: NrlCareerPlayer[], target: NrlCareerPlayer, sellerId: string, nextYear: number) {
  return squadAt(players, sellerId, nextYear).some(player => player.id !== target.id && player.role === target.role
    && player.rating >= target.rating && player.age + 1 < RETIREMENT_AGE);
}

export function nrlRivalTakeoverCandidates(state: NrlCareerState, sellerId: string) {
  if (!nrlRivalTakeoverOpen(state) || state.finance.rivalTakeover) return [];
  const { clubId, year } = state.season;
  return state.players.filter(player => transferableRivalDeal(player, clubId, year)?.clubId === sellerId
    && rivalRetainsCover(state.players, player, sellerId, year + 1)).sort(byRating);
}

const rivalTakeoverFee = (annualSalary: number) => Math.ceil(annualSalary / 2);

export function nrlRivalTakeoverSpend({ rivalTakeover }: NrlCareerBook) {
  return rivalTakeover ? rivalTakeoverFee(rivalTakeover.annualSalary) : 0;
}

export function nrlRivalTakeoverQuote(state: NrlCareerState, playerId: string):
  { ok: true; fee: number; contract: NrlContract; capAfter: NrlCareerCap[] } | { ok: false; reason: string } {
  const { year, clubId } = state.season;
  if (!nrlRivalTakeoverOpen(state)) return { ok: false, reason: 'Contract takeovers open in the offseason.' };
  if (state.finance.rivalTakeover) return { ok: false, reason: 'You already took over a rival contract this offseason.' };
  const player = state.players.find(candidate => candidate.id === playerId);
  const terms = player && transferableRivalDeal(player, clubId, year);
  if (!terms || !player) return { ok: false, reason: 'This player is unavailable for a takeover.' };
  const startYear = year + 1;
  if (!rivalRetainsCover(state.players, player, terms.clubId, startYear))
    return { ok: false, reason: 'The rival needs an equally rated player signed at this position.' };
  const contract = transferredContract(terms, clubId, startYear);
  const reason = contractCapacityRefusal(state.players, player, contract);
  if (reason) return { ok: false, reason };
  const fee = rivalTakeoverFee(contract.salary);
  const cash = nrlCareerFinance(state).cash;
  if (cash < fee) return { ok: false, reason: 'The club cannot cover the acquisition fee.' };
  if (state.coachRetention && cash - fee < nrlCoachRetentionQuote(state).reservedWages)
    return { ok: false, reason: 'Club cash is reserved for the assistant’s next-season wages.' };
  const { players } = applyTakeover(state, player.id, contract);
  if (terms.developedAllowanceYears?.some(year => year >= startYear && capFor(players, terms.clubId, year).available < 0)) {
    return { ok: false, reason: 'The rival’s signed squad still needs this player’s cap relief.' };
  }
  const capAfter = Array.from({ length: contract.endYear - startYear + 1 }, (_, offset) => capFor(players, clubId, startYear + offset));
  return { ok: true, fee, contract, capAfter };
}

export function nrlContractApproachCandidates(state: NrlCareerState): NrlCareerPlayer[] {
  const { season } = state;
  return !state.contractApproach && season.phase === 'regular' && season.round <= nrlContractApproachLastRound(season.year)
    ? nrlTakeoverPlayers(state) : [];
}

function contractApproachCoverRefusal(state: NrlCareerState, player: NrlCareerPlayer, endYear: number, action: string): string | null {
  const { year, clubId } = state.season;
  const remaining = state.players.filter(candidate => candidate !== player);
  for (let next = year + 1; next <= endYear; next++) {
    const stillSigned = squadAt(remaining, clubId, next);
    const cap = capFor(remaining, clubId, next);
    if (cap.available < 0 || missingRoles(stillSigned).length > cap.openSlots) return `Keep enough ${next} cap room and squad places to fill every position.`;
    if (next === year + 1 && !stillSigned.some(teammate => teammate.role === player.role)) {
      return `Keep another ${player.role} signed for ${next} before ${action}.`;
    }
  }
  return null;
}

export function nrlContractApproachPreview(state: NrlCareerState, playerId: string) {
  const player = nrlContractApproachCandidates(state).find(candidate => candidate.id === playerId);
  if (!player?.contract) return null;
  const { reason, offers } = nrlTakeoverDiscovery(state, playerId, 'inviting approaches');
  const nextYear = state.season.year + 1;
  return {
    reason,
    potentialClubs: offers.length,
    nextYear,
    capGain: nrlContractDepartureCapGain(state, player.id, nextYear),
  };
}

function contractApproachOffers(state: NrlCareerState, listing: NrlContractApproach) {
  const player = state.players.find(candidate => candidate.id === listing.playerId);
  return player?.contract?.endYear === listing.endYear ? nrlTakeoverOffers(state, listing.playerId) : [];
}

export function nrlContractApproach(state: NrlCareerState) {
  const listing = state.contractApproach;
  if (!listing) return null;
  const { round, phase } = state.season;
  const { playerId, listedRound, destinationId, outcome } = listing;
  const deadline = listedRound + CONTRACT_APPROACH_ROUNDS;
  const status = outcome ?? (round === listedRound ? 'waiting'
    : !destinationId ? 'no-offer' : round > deadline || phase !== 'regular' ? 'expired' : 'offered');
  const player = state.players.find(candidate => candidate.id === playerId);
  let contract = status === 'accepted' ? player?.futureContract ?? null : null;
  let reason: string | null = null;
  if (status === 'offered') {
    reason = state.season.live ? 'Finish the live match before responding.'
      : !player || player.contract?.endYear !== listing.endYear ? 'The player’s remaining contract has already changed.' : null;
    if (!reason) {
      const move = nrlTakeoverDiscovery(state, playerId, 'accepting');
      contract = move.offers.find(offer => offer.clubId === destinationId) ?? null;
      if (!contract) reason = move.reason ?? 'The receiving club can no longer take over this contract.';
    }
  }
  return { ...listing, deadline, status, player, contract, reason };
}

function settleContractApproach(state: NrlCareerState, settledRound: number): NrlCareerState {
  const listing = state.contractApproach;
  if (!listing || settledRound !== listing.listedRound) return state;
  const offers = contractApproachOffers(state, listing);
  if (!offers.length) return state;
  const { year, clubId, seed } = state.season;
  const rng = rngFor(seed, `contract-approach|${year}|${clubId}|${listing.playerId}`);
  return { ...state, contractApproach: { ...listing, destinationId: offers[Math.floor(rng() * offers.length)].clubId } };
}

export function nrlMutualReleaseSpend(book: NrlCareerBook): number {
  return book.mutualRelease ? Math.ceil(book.mutualRelease.annualSalary / 2) : 0;
}

export function nrlMutualReleaseQuote(state: NrlCareerState, playerId: string):
  { ok: true; settlement: number; capGain: number } | { ok: false; reason: string } {
  const { year, clubId, phase } = state.season;
  const player = state.players.find(candidate => candidate.id === playerId);
  const contract = player?.contract;
  if (phase !== 'complete' || state.retired || state.legacySeason || !state.season.kickerId || year === NRL_LAST_YEAR) {
    return { ok: false, reason: 'Mutual releases are agreed in the offseason.' };
  }
  if (state.finance.mutualRelease) return { ok: false, reason: 'This club has already agreed a release this offseason.' };
  if (!player || contract?.clubId !== clubId || contract.endYear !== year + 1
    || player.futureContract || player.age + 1 >= RETIREMENT_AGE) return { ok: false, reason: 'The player needs one season left on his deal.' };
  if (!nrlCareerSquad(state, year + 1).some(teammate => teammate.id !== playerId && teammate.role === player.role)) {
    return { ok: false, reason: 'Keep another player signed at this position for next season.' };
  }
  const capAfter = capFor(state.players.filter(candidate => candidate !== player), clubId, year + 1);
  if (capAfter.available < 0) return { ok: false, reason: `The signed ${year + 1} squad still needs this player’s cap relief.` };
  const settlement = Math.ceil(contract.salary / 2);
  const cash = nrlCareerFinance(state).cash;
  if (cash < settlement) return { ok: false, reason: 'The club cannot cover this settlement.' };
  if (state.coachRetention && cash - settlement < nrlCoachRetentionQuote(state).reservedWages) {
    return { ok: false, reason: 'Club cash is reserved for the assistant’s next-season wages.' };
  }
  return { ok: true, settlement, capGain: capAfter.available - nrlCareerCap(state, year + 1).available };
}

const academyPrefix = ({ clubId, year }: Pick<NrlManagerState, 'clubId' | 'year'>) => `nrl-prospect-${clubId}-${year}-`;
const academyId = (season: Pick<NrlManagerState, 'clubId' | 'year'>, role: NrlRole) => `${academyPrefix(season)}${NRL_ROLES.indexOf(role)}`;
const reportReady = (season: NrlManagerState, assignment: NrlAcademyAssignment) =>
  season.phase === 'complete' || season.round > assignment.startedRound;

function academyFacilitiesActive(state: NrlCareerState, round = state.season.round): boolean {
  const purchased = state.finance.academyUpgradeRound;
  if (purchased !== undefined) return round > purchased;
  return state.history.some(receipt => historicalClubBook(receipt, state.season.clubId)?.academyUpgradeRound !== undefined);
}

function academyCrossTrainingRemaining(round: number, course: NrlAcademyCrossTraining) {
  return Math.max(0, course.startedRound + ACADEMY_CROSS_TRAINING_ROUNDS - round);
}

function trainedAcademyPlayer({ season: { round }, finance: { academyCrossTraining } }: NrlCareerState, player: NrlCareerPlayer) {
  return academyCrossTraining?.playerId === player.id && academyCrossTrainingRemaining(round, academyCrossTraining) === 0
    ? { ...player, secondaryRole: academyCrossTraining.role } : player;
}

function carriedAcademyPlayer({ season, history }: NrlCareerState) {
  const receipt = history.find(row => row.year === season.year - 1 && row.clubId === season.clubId)?.academyCarry;
  return receipt ? advancePlayer(receipt.player, season.year) : undefined;
}

export function nrlAcademyReports(state: NrlCareerState): NrlAcademyReport[] {
  const reports = (state.academy ?? []).map<NrlAcademyReport>(assignment => {
    const { player, startedRound, priority, released } = assignment;
    const ready = reportReady(state.season, assignment);
    const status = !ready ? 'scouting' : released ? 'released' : state.players.some(member => member.id === player.id) ? 'signed' : 'ready';
    const course = state.finance.academyCrossTraining;
    const crossTraining = course?.playerId === player.id
      ? { role: course.role, remaining: academyCrossTrainingRemaining(state.season.round, course) } : undefined;
    return { role: player.role, startedRound, status, player: ready ? trainedAcademyPlayer(state, player) : null,
      ...(priority && { priority }), ...(crossTraining && { crossTraining }) };
  });
  const retained = carriedAcademyPlayer(state);
  if (retained) {
    const status = state.players.some(player => player.id === retained.id) ? 'signed' : 'ready';
    return [{ role: retained.role, startedRound: 1, status, player: retained, retained: true }, ...reports];
  }
  return reports;
}

export function nrlAcademyCarryOptions(state: NrlCareerState): NrlCareerPlayer[] {
  if (!canStayForNextSeason(state) || state.season.year + 2 > NRL_LAST_YEAR) return [];
  return nrlAcademyReports(state).flatMap(report => report.status === 'ready' && report.player && !report.retained
    && !report.crossTraining?.remaining ? [report.player] : []);
}

export function nrlAcademyAvailableRoles(state: NrlCareerState): NrlRole[] {
  const { season } = state;
  const reports = state.academy ?? [];
  if (season.phase === 'complete' || season.year === NRL_LAST_YEAR || reports.some(report => !reportReady(season, report))) return [];
  const scouted = new Set(reports.map(report => report.player.role));
  return NRL_ROLES.filter(role => !scouted.has(role));
}

export function nrlAcademyParallelQuote(state: NrlCareerState) {
  const { season, finance, academy } = state;
  const roles = state.legacySeason || !season.kickerId || season.live || season.phase === 'complete'
    || season.year === NRL_LAST_YEAR || finance.academyParallelRound !== undefined
    || !academy?.some(report => !reportReady(season, report)) ? []
    : NRL_ROLES.filter(role => !academy.some(report => report.player.role === role));
  return { cost: ACADEMY_PARALLEL_COST, roles,
    reason: roles.length ? facilityPurchaseRefusal(finance, lastRound(season.year), ACADEMY_PARALLEL_COST) : null };
}

function academyProspect(season: NrlManagerState, role: NrlRole, names: Set<string>, upgraded: boolean,
  priority?: NrlAcademyPriority): NrlCareerPlayer {
  const id = academyId(season, role);
  const rng = rngFor(season.seed, id);
  const player = makePlayer(id, role, 49 + Math.floor(rng() * 18), rng, names, true);
  const bonus = upgraded ? ACADEMY_UPGRADE_POTENTIAL : 0;
  const potential = clampi(player.rating + 8 + rng() * 14 + bonus, player.rating, 90);
  if (!priority) return { ...player, potential };
  const offset = NRL_ACADEMY_PRIORITIES[priority];
  const rating = player.rating + offset.rating;
  return { ...player, rating, potential: clampi(potential + offset.potential, rating, 90) };
}

function scoutAcademy(state: NrlCareerState, role: NrlRole, priority?: NrlAcademyPriority): NrlCareerState {
  if (priority !== undefined && (state.legacySeason || (priority !== 'ready' && priority !== 'ceiling'))) return state;
  const { season } = state;
  const reports = state.academy ?? [];
  const names = new Set([...state.players.map(player => player.name), ...reports.map(report => report.player.name)]);
  const retained = carriedAcademyPlayer(state);
  if (retained) names.add(retained.name);
  const player = academyProspect(season, role, names, academyFacilitiesActive(state), priority);
  return { ...state, academy: [...reports, { startedRound: season.round, player, ...(priority && { priority }) }] };
}

export function nrlAcademyCrossTrainingQuote(state: NrlCareerState, playerId: string) {
  const { season, finance } = state;
  if (state.legacySeason || state.retired || state.outOfWork || !season.kickerId || season.live || season.phase !== 'regular'
    || season.year === NRL_LAST_YEAR || finance.academyCrossTraining
    || season.round + ACADEMY_CROSS_TRAINING_ROUNDS - 1 > nrlRegularRounds(season.year)) return null;
  const report = state.academy?.find(candidate => candidate.player.id === playerId);
  if (!report || report.released || !reportReady(season, report) || state.players.some(player => player.id === playerId)) return null;
  const roles = nrlRetrainingRoles(report.player.role);
  if (!roles.length) return null;
  const cost = NRL_ACADEMY_CROSS_TRAINING_COST;
  return { cost, roles, reason: facilityPurchaseRefusal(finance, lastRound(season.year), cost) };
}

export function nrlAcademyOffer(state: NrlCareerState, playerId: string): NrlContractQuote {
  const report = state.academy?.find(candidate => candidate.player.id === playerId);
  const retained = carriedAcademyPlayer(state);
  const player = report?.player ?? (retained?.id === playerId ? retained : undefined);
  if (!player || (report && (report.released || !reportReady(state.season, report))) || state.players.some(player => player.id === playerId)
    || state.season.year === NRL_LAST_YEAR) return { ok: false, reason: 'This prospect is unavailable.' };
  if (!report && state.players.some(member => member.name === player.name)) {
    return { ok: false, reason: 'A player with this name is already in the current player pool.' };
  }
  const course = state.finance.academyCrossTraining;
  if (course?.playerId === playerId && academyCrossTrainingRemaining(state.season.round, course) > 0) {
    return { ok: false, reason: 'Promotion opens when cross-training finishes.' };
  }
  const startYear = state.season.year + 1;
  const { minimumSalary } = nrlSeasonPlan(startYear);
  return checkContractOffer(state, { player, startYear, askingSalary: minimumSalary }, minimumSalary, 1);
}

export function nrlAcademyReleaseAvailable({ academy, legacySeason, retired, outOfWork, season }: NrlCareerState) {
  return Boolean(academy?.length && !legacySeason && !retired && !outOfWork && season.kickerId && season.phase === 'complete'
    && season.year < NRL_LAST_YEAR && !academy.some(report => report.released));
}

export function nrlRecruitmentBrief(state: NrlCareerState, role: NrlRole) {
  const year = state.season.year + 1;
  if (year > NRL_LAST_YEAR || state.retired) return null;
  const squad = nrlCareerSquad(state, year);
  const signed = squad.filter(player => player.role === role).sort(byRating);
  const cover = squad.filter(player => player.secondaryRole === role).sort(byRating);
  const prospect = nrlAcademyReports(state).find(report => report.role === role && report.status === 'ready')?.player;
  const academy = prospect ? { player: prospect, quote: nrlAcademyOffer(state, prospect.id) } : null;
  const targets = nrlCareerMarket(state)
    .filter(entry => entry.kind !== 'renewal' && entry.startYear === year && entry.player.role === role)
    .map(entry => ({ entry, quote: checkContractOffer(state, entry, entry.askingSalary, 1) }))
    .sort((a, b) => Number(b.quote.ok) - Number(a.quote.ok)).slice(0, 3);
  return { year, signed, cover, academy, targets };
}

export function nrlPositionTraining(state: NrlCareerState) {
  const course = state.positionTraining;
  if (!course) return null;
  const player = state.season.squad.find(candidate => candidate.id === course.playerId);
  return player ? { ...course, player, remaining: course.startedRound + NRL_POSITION_TRAINING_ROUNDS
    - state.season.round - Number((course.intensiveBye ?? course.intensiveMatch) !== undefined) } : null;
}

export function nrlIntensiveBye(state: NrlCareerState) {
  const { season } = state;
  const course = nrlPositionTraining(state);
  if (state.legacySeason || state.retired || state.outOfWork || season.live || !course
    || (course.intensiveBye ?? course.intensiveMatch) !== undefined || course.remaining < 2
    || season.phase !== 'regular' || nrlNextRound(season).clubStatus !== 'bye' || nrlUnavailable(season).has(course.playerId)
    || (judiciaryNeedsResponse(season) && season.judiciary?.case?.playerId === course.playerId)) return null;
  return { ...course, ...nrlByeTrainingPreview(course.player, season.preparation) };
}

export function nrlIntensiveMatch(state: NrlCareerState) {
  const { season } = state;
  const course = nrlPositionTraining(state);
  if (!course || state.legacySeason || state.retired || state.outOfWork || season.live || season.phase !== 'regular'
    || (course.intensiveBye ?? course.intensiveMatch) !== undefined || course.remaining < 2 || !nrlNextRound(season).clubMatch
    || nrlUnavailable(season).has(course.playerId) || season.individualRecoveryId === course.playerId
    || season.individualSkillWorkId === course.playerId
    || (judiciaryNeedsResponse(season) && season.judiciary?.case?.playerId === course.playerId)) return null;
  const recovery = nrlAwayRecoveryBonus(state);
  return { ...course, queued: season.intensivePositionTrainingId === course.playerId,
    normal: nrlMatchFitness({ ...season, intensivePositionTrainingId: undefined }, course.player, recovery),
    intensive: nrlMatchFitness({ ...season, intensivePositionTrainingId: course.playerId }, course.player, recovery) };
}

export function nrlPositionTrainingCandidates(state: NrlCareerState): NrlPlayer[] {
  const { season } = state;
  if (state.legacySeason || state.retired || state.positionTraining || !season.injuryTracking || !season.kickerId || season.live || season.phase !== 'regular'
    || season.round + NRL_POSITION_TRAINING_ROUNDS - 1 > nrlRegularRounds(season.year)) return [];
  const unavailable = nrlUnavailable(season);
  return season.squad.filter(player => !player.secondaryRole && !unavailable.has(player.id) && nrlRetrainingRoles(player.role).length > 0);
}

export function nrlReserveGradeCandidates(state: NrlCareerState): NrlCareerPlayer[] {
  const { season } = state;
  if (state.legacySeason || state.retired || season.reserveGrade || !season.injuryTracking || !season.kickerId || season.live
    || season.phase !== 'regular' || season.round + NRL_RESERVE_GRADE_ROUNDS - 1 > nrlRegularRounds(season.year)) return [];
  const selected = new Set([...Object.values(season.lineup), ...nrlBench(season)]);
  const unavailable = nrlUnavailable(season);
  return nrlCareerSquad(state).filter(player => intIn(player.age, 18, 23) && player.rating < player.potential
    && !selected.has(player.id) && !unavailable.has(player.id) && state.positionTraining?.playerId !== player.id);
}

function playerView(player: NrlCareerPlayer): NrlPlayer {
  const { id, name, role, rating, fitness, secondaryRole } = player;
  return { id, name, role, rating, fitness, ...(secondaryRole ? { secondaryRole } : {}) };
}

function bookFrom(openingCash: number, fromRound = 1): NrlCareerBook {
  return { fromRound, openingCash, centralFunding: 0, gateReceipts: 0, wagesPaid: 0, operatingCosts: 0 };
}

export function nrlMedicalSpend(book: NrlCareerBook): number {
  return book.medicalUpgrades?.reduce((total, upgrade) => total + MEDICAL_UPGRADE_COST[upgrade.level], 0) ?? 0;
}

export function nrlPhysioSpend(book: NrlCareerBook): number {
  return book.physio ? NRL_PHYSIO_COST : 0;
}

export function nrlAcademyFacilitySpend(book: NrlCareerBook): number {
  return book.academyUpgradeRound === undefined ? 0 : ACADEMY_UPGRADE_COST;
}

export function nrlAcademyParallelSpend(book: NrlCareerBook): number {
  return book.academyParallelRound === undefined ? 0 : ACADEMY_PARALLEL_COST;
}

export function nrlConcessionsSpend(book: NrlCareerBook): number {
  return book.concessionsUpgradeRound === undefined ? 0 : CONCESSIONS_UPGRADE_COST;
}

export function nrlCoachSpend(book: NrlCareerBook) {
  return book.coachHire ? { signingFee: book.coachHire.retained ? 0 : COACH_SIGNING_FEE, wages: book.coachHire.paidRounds * COACH_ROUND_WAGE }
    : { signingFee: 0, wages: 0 };
}

export function nrlCoachCourseSpend({ coachCourseRound }: NrlCareerBook): number {
  return coachCourseRound === undefined ? 0 : COACH_COURSE_FEE;
}

export function nrlCoachReassignmentSpend({ coachReassignmentRound }: NrlCareerBook): number {
  return coachReassignmentRound === undefined ? 0 : COACH_REASSIGNMENT_FEE;
}

function coachTermWages(firstRound: number, finalRound: number): number {
  return (finalRound - firstRound + 1) * COACH_ROUND_WAGE;
}

function coachWageReserve(book: NrlCareerBook, finalRound: number): number {
  return book.coachHire ? coachTermWages(book.coachHire.round, finalRound) - nrlCoachSpend(book).wages : 0;
}

export function nrlSponsorIncome({ sponsor }: NrlCareerBook): number {
  if (!sponsor) return 0;
  if (sponsor.offer === 'twoSeason' && sponsor.continued) return NRL_SPONSOR_OFFERS.twoSeason.secondYear;
  const { upfront, bonus } = NRL_SPONSOR_OFFERS[sponsor.offer];
  return upfront + (sponsor.bonusPaid ? bonus : 0);
}

export function nrlBoardPathwaysIncome({ pathways }: NrlCareerBook): number {
  return pathways?.earnedBy ? nrlPathwaysTerms(pathways.brief).bonus : 0;
}

export function nrlBoardRecruitmentIncome({ boardRecruitment }: NrlCareerBook): number {
  return boardRecruitment?.paid ? BOARD_RECRUITMENT_BONUS : 0;
}

export function nrlRenewalHoldSpend({ renewalHold }: NrlCareerBook) {
  return renewalHold ? NRL_RENEWAL_HOLD_FEE : 0;
}

export function nrlAcademyCrossTrainingSpend({ academyCrossTraining }: NrlCareerBook) {
  return academyCrossTraining ? NRL_ACADEMY_CROSS_TRAINING_COST : 0;
}

export function nrlCareerFinance(state: Pick<NrlCareerState, 'finance'>): NrlCareerFinance {
  const { openingCash, centralFunding, gateReceipts, wagesPaid, operatingCosts } = state.finance;
  const { signingFee, wages } = nrlCoachSpend(state.finance);
  const profit = centralFunding + gateReceipts + nrlSponsorIncome(state.finance) + nrlBoardPathwaysIncome(state.finance)
    + nrlBoardRecruitmentIncome(state.finance)
    + (state.finance.concessionReceipts ?? 0) - nrlConcessionsSpend(state.finance)
    - wagesPaid - operatingCosts - nrlMedicalSpend(state.finance) - nrlAcademyFacilitySpend(state.finance) - nrlAcademyParallelSpend(state.finance)
    - nrlMutualReleaseSpend(state.finance) - signingFee - wages - nrlCoachCourseSpend(state.finance)
    - nrlCoachReassignmentSpend(state.finance) - nrlPhysioSpend(state.finance)
    - nrlAwayRecoverySpend(state.finance) - nrlReserveCoachSpend(state.finance) - nrlRenewalHoldSpend(state.finance)
    - nrlAcademyCrossTrainingSpend(state.finance) - nrlRivalTakeoverSpend(state.finance);
  return { ...state.finance, cash: openingCash + profit, profit };
}

function coachHireRefusal(state: NrlCareerState, remainingWages: number): string | null {
  const { season, finance } = state;
  if (finance.coachHire) return 'The assistant is signed through the end of this season.';
  if (state.legacySeason) return 'Hiring opens after this imported season.';
  if (season.phase === 'complete') return 'Hiring opens when the next season starts.';
  if (season.live) return 'Finish the live match first.';
  if (season.phase === 'finals' && nrlNextRound(season).clubStatus === 'eliminated') return 'Your club has no matches left this season.';
  if (nrlCareerFinance(state).cash < COACH_SIGNING_FEE + remainingWages) return 'The club needs enough cash for the fee and remaining wages.';
  return null;
}

function canHireDevelopmentAssistant(year: number, clubId: string, round: number): boolean {
  return year < NRL_LAST_YEAR && nrlSeasonPlan(year).draw.slice(round - 1)
    .filter(fixtures => fixtures.some(fixture => fixture.includes(clubId))).length >= NRL_DEVELOPMENT_ASSISTANT.appearances;
}

export function nrlTacticalAssistant({ coachHire, coachReassignmentRound }: NrlCareerBook): NrlCoachRole | undefined {
  const role = coachHire?.role;
  if (!role || role === 'development') return undefined;
  return coachReassignmentRound === undefined ? role : role === 'attack' ? 'defense' : 'attack';
}

export function nrlCoachTactics(finance: NrlCareerBook) {
  return {
    coachRole: nrlTacticalAssistant(finance),
    coachBonus: finance.coachHire?.qualified && finance.coachReassignmentRound === undefined ? NRL_QUALIFIED_COACHING_BONUS : NRL_COACHING_BONUS,
  };
}

export function nrlCoachReassignmentQuote(state: NrlCareerState) {
  const { finance, season } = state;
  const original = finance.coachHire?.role;
  if (!original || original === 'development' || state.legacySeason || state.retired || !season.kickerId) return null;
  const role: NrlCoachRole = original === 'attack' ? 'defense' : 'attack';
  const reason = finance.coachReassignmentRound !== undefined ? 'The assistant has already changed focus this season.'
    : season.live ? 'Finish the live match first.'
    : season.phase !== 'regular' || !nrlNextRound(season).clubMatch ? 'Reassignment opens before a regular-season match.'
      : facilityPurchaseRefusal(finance, lastRound(season.year), COACH_REASSIGNMENT_FEE);
  return { role, fee: COACH_REASSIGNMENT_FEE, reason };
}

export function nrlCoachCourseQuote(state: NrlCareerState) {
  const { finance, season, legacySeason, retired } = state;
  const course = finance.coachCourseRound;
  const remaining = course === undefined ? COACH_COURSE_ROUNDS
    : Math.max(0, course + COACH_COURSE_ROUNDS - season.round);
  const reason = course !== undefined ? 'The assistant is already enrolled.'
    : retired || legacySeason || !season.kickerId || !nrlTacticalAssistant(finance) ? 'A hired tactical assistant can take this course.'
    : finance.coachHire?.retained || season.year >= NRL_LAST_YEAR ? 'This assistant cannot carry a new qualification into another season.'
    : season.live ? 'Finish the live match first.'
    : season.phase !== 'regular' || season.round + COACH_COURSE_ROUNDS - 1 > nrlRegularRounds(season.year)
      ? 'The course needs four regular-season rounds to finish.'
      : facilityPurchaseRefusal(finance, lastRound(season.year), COACH_COURSE_FEE);
  return { fee: COACH_COURSE_FEE, remaining, reason };
}

function nrlCoachCandidates(seed: number, year: number, clubId: string, pool: NrlCareerState['coachNamePool']) {
  const rng = rngFor(seed, `coach|${year}|${clubId}`);
  const usedNames = new Set<string>();
  const surnames = pool === 2 ? COACH_LAST : ORIGINAL_COACH_LAST;
  return COACH_ROLES.map(role => ({ role, name: uniqueName(rng, COACH_FIRST, surnames, usedNames) }));
}

export function nrlCoachRetentionQuote(state: NrlCareerState): { reason: string | null; reservedWages: number } {
  const { season, retired, legacySeason, finance } = state;
  const { year, clubId } = season;
  if (retired || legacySeason || season.phase !== 'complete' || year >= NRL_LAST_YEAR || !finance.coachHire) {
    return { reason: 'Assistant retention opens after the Grand Final for a club with an assistant.', reservedWages: 0 };
  }
  const reservedWages = coachTermWages(1, lastRound(year + 1));
  const reason = finance.coachHire.retained ? 'This assistant already extended for an extra season.'
    : nrlBoardChallengeStatus(state) === 'must-move' ? 'The board requires you to move clubs.'
    : finance.coachHire.role === 'development' && !canHireDevelopmentAssistant(year + 1, clubId, 1)
      ? 'There are no later seasons for the assistant’s development work.'
      : nrlCareerFinance(state).cash < reservedWages ? 'The club needs enough cash for next-season wages.' : null;
  return { reason, reservedWages };
}

export function nrlCoachQuote(state: NrlCareerState) {
  const { seed, year, clubId, round, phase } = state.season;
  const { coachHire } = state.finance;
  const candidates = nrlCoachCandidates(seed, year, clubId, state.coachNamePool);
  const previousClub = coachHire?.retained ? state.history.find(row => row.year === year - 1)?.clubId : undefined;
  const current = (coachHire?.retained ? nrlCoachCandidates(seed, year - 1, previousClub ?? clubId, state.coachNamePool) : candidates)
    .find(candidate => candidate.role === coachHire?.role) ?? null;
  const remainingWages = current ? coachWageReserve(state.finance, lastRound(year))
    : phase === 'complete' ? 0 : coachTermWages(round, lastRound(year));
  const developmentReason = !state.season.kickerId ? 'Development hiring opens after this imported season.'
    : canHireDevelopmentAssistant(year, clubId, round) ? null : 'The development assistant needs at least eight regular-season club matches left.';
  return { candidates, current, fee: COACH_SIGNING_FEE, wagePerRound: COACH_ROUND_WAGE, remainingWages,
    reason: coachHireRefusal(state, remainingWages), developmentReason };
}

function nrlMedicalLevel(state: NrlCareerState): NrlMedicalLevel {
  const current = state.finance.medicalUpgrades?.at(-1);
  if (current) return current.level;
  for (let index = state.history.length - 1; index >= 0; index--) {
    const receipt = state.history[index];
    const past = historicalClubBook(receipt, state.season.clubId)?.medicalUpgrades?.at(-1);
    if (past) return past.level;
  }
  return 1;
}

function facilityPurchaseRefusal(finance: NrlCareerBook, finalRound: number, cost: number): string | null {
  const cash = nrlCareerFinance({ finance }).cash;
  if (cash < cost) return 'The club needs more cash for this upgrade.';
  return cash - coachWageReserve(finance, finalRound) < cost ? 'Club cash is reserved for the assistant’s wages.' : null;
}

export function nrlAwayRecoverySpend({ awayRecoveryRound }: NrlCareerBook) {
  return awayRecoveryRound === undefined ? 0 : AWAY_RECOVERY_COST;
}

export function nrlReserveCoachSpend({ reserveCoachRound }: NrlCareerBook) {
  return reserveCoachRound === undefined ? 0 : RESERVE_COACH_COST;
}

export function nrlReserveCoachQuote(state: NrlCareerState) {
  const { finance, season } = state;
  const { reserveGrade: spell, year } = season;
  if (!spell || state.legacySeason || state.retired || season.live || season.phase !== 'regular'
    || nrlReserveGradeRemaining(season) < 2 || spell.acceleratedRound !== undefined) return null;
  const currentReturn = nrlReserveGradeEnd(spell);
  const fasterReturn = nrlReserveGradeEnd({ ...spell, acceleratedRound: season.round });
  return { cost: RESERVE_COACH_COST, currentReturn, fasterReturn, reason: facilityPurchaseRefusal(finance, lastRound(year), RESERVE_COACH_COST) };
}

export function nrlAwayRecoveryBonus({ finance, season }: Pick<NrlCareerState, 'finance' | 'season'>) {
  return finance.awayRecoveryRound === season.round ? AWAY_RECOVERY_FITNESS : 0;
}

function isAwayRound(year: number, clubId: string, round: number) {
  return Boolean(nrlSeasonPlan(year).draw[round - 1]?.some(([, away]) => away === clubId));
}

export function nrlAwayRecoveryQuote(state: NrlCareerState) {
  const { finance, season } = state;
  const { year, round, clubId } = season;
  if (state.legacySeason || state.retired || season.live || !season.kickerId
    || season.phase !== 'regular' || !isAwayRound(year, clubId, round)) return null;
  const starters = new Set(Object.values(season.lineup));
  const kickoff = season.squad.filter(player => starters.has(player.id)).map(player => ({
    normal: nrlMatchFitness(season, player), booked: nrlMatchFitness(season, player, AWAY_RECOVERY_FITNESS),
  }));
  const booked = finance.awayRecoveryRound === round;
  const reason = finance.awayRecoveryRound !== undefined ? 'The club has used its away recovery session this season.'
    : kickoff.every(player => player.normal === player.booked) ? 'Your starters are already fully fit for kickoff.'
      : facilityPurchaseRefusal(finance, lastRound(year), AWAY_RECOVERY_COST);
  const average = (key: 'normal' | 'booked') => Math.round(kickoff.reduce((sum, player) => sum + player[key], 0) / kickoff.length);
  return { booked, reason, cost: AWAY_RECOVERY_COST, normalFitness: average('normal'), bookedFitness: average('booked') };
}

export function nrlAcademyFacilityQuote(state: NrlCareerState) {
  const { season, finance } = state;
  const active = academyFacilitiesActive(state);
  const installed = active || finance.academyUpgradeRound !== undefined;
  const reason = installed ? 'The club has already paid for this upgrade.'
    : state.legacySeason || !season.kickerId ? 'Upgrades open after this imported season.'
    : season.year === NRL_LAST_YEAR ? 'There is no next season for new prospects.'
    : season.phase === 'complete' ? 'Start the next season to buy an upgrade.'
    : season.live ? 'Finish the live match first.'
    : facilityPurchaseRefusal(finance, lastRound(season.year), ACADEMY_UPGRADE_COST);
  return { installed, active, cost: ACADEMY_UPGRADE_COST, potentialBonus: ACADEMY_UPGRADE_POTENTIAL, reason };
}

export function nrlMedicalUpgradeQuote(state: NrlCareerState) {
  const level = nrlMedicalLevel(state);
  const nextLevel: MedicalUpgradeLevel | null = level === 1 ? 2 : level === 2 ? 3 : null;
  const cost = nextLevel === null ? null : MEDICAL_UPGRADE_COST[nextLevel];
  const reason = cost === null ? 'Both upgrades are installed.'
    : !state.season.injuryTracking ? 'Upgrades open when injury tracking starts next season.'
      : state.season.phase === 'complete' ? 'Start the next season to buy an upgrade.'
        : state.season.live ? 'Finish the live match first.'
          : facilityPurchaseRefusal(state.finance, lastRound(state.season.year), cost);
  return { level, nextLevel, cost, reason };
}

export function nrlPhysioQuote(state: NrlCareerState, playerId: string):
  { ok: true; treatment: NrlPhysioTreatment; before: number; after: number; cost: number } | { ok: false; reason: string } {
  const { season, finance } = state;
  if (state.retired || state.outOfWork || state.legacySeason || season.phase !== 'regular' || !season.injuryTracking
    || !season.kickerId || season.live || season.physio) return { ok: false, reason: 'The physio session is unavailable.' };
  let injured: NrlMatchResult | undefined;
  for (const match of season.results) {
    if (match.injury?.playerId === playerId) injured = match;
  }
  const before = nrlInjuries(season).get(playerId) ?? 0;
  if (!injured || before < 2) return { ok: false, reason: 'Choose a player with at least two rounds left to recover.' };
  const cost = NRL_PHYSIO_COST;
  if (nrlCareerFinance(state).cash < cost) return { ok: false, reason: 'The club needs more cash for the session.' };
  if (facilityPurchaseRefusal(finance, lastRound(season.year), cost)) {
    return { ok: false, reason: 'Club cash is reserved for the assistant’s wages.' };
  }
  return { ok: true, treatment: { playerId, injuryRound: injured.round, round: season.round }, before, after: before - 1, cost };
}

function addMedicalUpgrade(book: NrlCareerBook, upgrade: NrlMedicalUpgrade): NrlCareerBook {
  return { ...book, medicalUpgrades: [...(book.medicalUpgrades ?? []), upgrade] };
}

export function nrlCoachingRecord(season: NrlManagerState): NrlCoachingRecord {
  const record = { wins: 0, draws: 0, losses: 0 };
  for (const match of season.results) {
    if (match.round < (season.caretaker?.round ?? 1) || match.finalsRound
      || (match.homeId !== season.clubId && match.awayId !== season.clubId)) continue;
    const result = clubResult(match, season.clubId);
    if (result === 'W') record.wins++;
    else if (result === 'D') record.draws++;
    else record.losses++;
  }
  return record;
}

function seasonReceipt(state: NrlCareerState): NrlCareerHistoryRow {
  const { season } = state;
  const ladder = nrlLadder(season);
  const rank = ladder.findIndex(row => row.clubId === season.clubId) + 1;
  const { wins, draws, losses } = ladder[rank - 1];
  const finance = state.finance.fromRound > lastRound(season.year) ? null : nrlCareerFinance(state);
  const spell = season.reserveGrade;
  const trainee = spell && season.squad.find(player => player.id === spell.playerId);
  return {
    year: season.year, clubId: season.clubId, rank, wins, draws, losses, championId: season.championId!, finance,
    ...(season.caretaker && state.caretakerDeparture && {
      caretaker: { round: season.caretaker.round, former: state.caretakerDeparture, incoming: nrlCoachingRecord(season) },
    }),
    ...(season.kickerId ? { scoring: archiveNrlScoring(season) } : {}),
    ...(spell && trainee ? { reserveGrade: {
      playerId: trainee.id, playerName: trainee.name,
      rounds: nrlReserveGradeEnd(spell) - spell.startedRound,
      ratingGain: spell.recalledRound === undefined && !spell.role ? 1 : 0,
      ...(spell.recalledRound === undefined && spell.role && { role: spell.role }),
    } } : {}),
  };
}

type NrlCareerRecordYear = Pick<NrlCareerHistoryRow, 'year' | 'clubId' | 'rank' | 'wins' | 'draws' | 'losses' | 'championId' | 'caretaker'>;

export function nrlOpeningClubId({ history, season }: NrlCareerState): string {
  return history[0]?.caretaker?.former.clubId ?? history[0]?.clubId ?? season.caretaker?.clubId ?? season.clubId;
}

export function nrlCareerRecord(history: readonly NrlCareerRecordYear[]) {
  const first = history[0];
  if (!first) return null;
  const empty = { seasons: 0, wins: 0, draws: 0, losses: 0, premierships: 0 };
  const totals = { ...empty, finalsTrips: 0, minorPremierships: 0 };
  const clubs = new Map<string, { clubId: string; firstYear: number } & typeof empty>();
  let bestFinish = { rank: first.rank, year: first.year, clubId: first.clubId };

  for (const { year, clubId, rank, wins, draws, losses, championId, caretaker } of history) {
    const stints = [{ clubId, ...(caretaker?.incoming ?? { wins, draws, losses }) }];
    if (caretaker) stints.unshift(caretaker.former);
    totals.seasons++;
    for (const stint of stints) {
      const club = clubs.get(stint.clubId) ?? { ...empty, clubId: stint.clubId, firstYear: year };
      club.seasons++;
      club.firstYear = Math.min(club.firstYear, year);
      club.wins += stint.wins;
      club.draws += stint.draws;
      club.losses += stint.losses;
      totals.wins += stint.wins;
      totals.draws += stint.draws;
      totals.losses += stint.losses;
      clubs.set(stint.clubId, club);
    }
    const premiership = Number(championId === clubId);
    clubs.get(clubId)!.premierships += premiership;
    totals.premierships += premiership;
    totals.finalsTrips += Number(rank <= NRL_FINALS_SPOTS);
    totals.minorPremierships += Number(rank === 1);
    if (rank < bestFinish.rank || (rank === bestFinish.rank && year < bestFinish.year)) bestFinish = { rank, year, clubId };
  }
  const played = totals.wins + totals.draws + totals.losses;
  return {
    ...totals, bestFinish, winRate: Math.round(100 * totals.wins / played),
    clubs: [...clubs.values()].sort((a, b) => a.firstYear - b.firstYear),
  };
}

type NrlPastLadder = { year: number; managedClubId?: string } & (
  { rows: NonNullable<ReturnType<typeof nrlArchivedLadder>> } | { ranked: { clubId: string; rank: number }[] }
);

export function nrlPastLadders({ season, history }: NrlCareerState): NrlPastLadder[] {
  const past: NrlPastLadder[] = [];
  for (const receipt of history) {
    const { year, clubId: managedClubId, rank, seasonOut } = receipt;
    if (year >= season.year) break;
    const rows = nrlArchivedLadder(receipt.leagueLadder, year);
    if (rows) past.push({ year, managedClubId, rows });
    else {
      const ranked = (receipt.finals?.seeds ?? []).map((clubId, index) => ({ clubId, rank: index + 1 }));
      if (!ranked.some(row => row.clubId === managedClubId)) ranked.push({ clubId: managedClubId, rank });
      past.push({ year, managedClubId, ranked });
    }
    if (seasonOut) {
      const rows = nrlArchivedLadder(seasonOut.leagueLadder, year + 1);
      past.push(rows ? { year: year + 1, rows } : { year: year + 1,
        ranked: seasonOut.ladder.map((clubId, index) => ({ clubId, rank: index + 1 })) });
    }
  }
  return past.reverse();
}

function careerFrom(season: NrlManagerState, openingYear: NrlYear, legacySeason: boolean,
  openingRoster?: { kind: NonNullable<NrlCareerState['openingRoster']>; teams: Readonly<Record<string, readonly NrlOpeningRosterPlayer[]>> }): NrlCareerState {
  const { year, clubId, squad, seed } = season;
  const names = new Set(openingRoster ? Object.values(openingRoster.teams).flatMap(team => team.map(([, name]) => name))
    : squad.map(player => player.name));
  const players = nrlSeasonPlan(year).clubs.flatMap(club =>
    initialSquad(club, year, seed, names, club.id === clubId ? squad : [], openingRoster?.teams[club.id]));
  const fullSquad = players.filter(player => player.contract?.clubId === clubId).map(playerView);
  const matchday = openingRoster?.kind === 'matchday-2026' ? {
    ...season,
    lineup: Object.fromEntries(NRL_ROLES.map((role, index) => [role, fullSquad[index].id])) as NrlManagerState['lineup'],
    bench: fullSquad.slice(NRL_ROLES.length, NRL_ROLES.length + NRL_BENCH_SIZE).map(player => player.id),
  } : openingRoster ? repairMatchday({ ...season, squad: fullSquad }, true) : season;
  const finance = bookFrom(OPENING_CASH, season.phase === 'complete' ? season.round + 1 : season.round);
  const world = [...players, ...newMarket(seed, year, names)];
  const state: NrlCareerState = {
    version: 2, openingYear,
    ...(openingRoster ? { openingRoster: openingRoster.kind } : {}),
    season: {
      ...matchday, squad: fullSquad, bench: nrlBench({ ...matchday, squad: fullSquad }),
      ...(legacySeason ? {} : { injuryTracking: true as const, kickerId: matchday.lineup.Halfback }),
    },
    players: world, history: [], finance, legacySeason,
    ...(!legacySeason && { caretakerJobs: true as const, coachNamePool: 2 as const, leagueBook: createNrlLeagueBook(year, leaguePlayers(world, year)) }),
  };
  if (season.phase === 'complete') state.history.push(seasonReceipt(state));
  return state;
}

export function createNrlCareer(clubId: string, seed: number, openingYear: NrlYear = 2026, boardChallenge = false, judiciaryChallenge = false): NrlCareerState {
  const career = careerFrom(createNrlSeason(clubId, seed, openingYear), openingYear, false);
  if (judiciaryChallenge) career.season.judiciary = {};
  return boardChallenge ? { ...career, boardChallenge: true } : career;
}

export function createNrlCustomCareer(slotId: string, seed: number, year: NrlYear, identity: Omit<NrlCustomClub, 'slotId'>,
  boardChallenge = false, judiciaryChallenge = false): NrlCareerState | null {
  if (!isNrlOpeningYear(year) || !nrlSeasonPlan(year).clubs.some(club => club.id === slotId)) return null;
  const customClub = { name: identity.name.trim(), ground: identity.ground.trim(), colour: identity.colour, slotId };
  if (!isNrlCustomClub(customClub)) return null;
  return { ...createNrlCareer(slotId, seed, year, boardChallenge, judiciaryChallenge), customClub };
}

export function createNrlOpeningMatchdayCareer(clubId: string, seed: number, roster: NrlOpeningMatchdayRoster, boardChallenge = false): NrlCareerState {
  const career = careerFrom(createNrlSeason(clubId, seed, 2026), 2026, false, { kind: 'matchday-2026', teams: roster });
  return boardChallenge ? { ...career, boardChallenge: true } : career;
}

export async function loadNrlOpeningMatchdayCareer(clubId: string, seed: number, boardChallenge: boolean): Promise<NrlCareerState> {
  const { NRL_OPENING_MATCHDAY_2026 } = await import('@/data/nrlOpeningMatchday2026');
  return createNrlOpeningMatchdayCareer(clubId, seed, NRL_OPENING_MATCHDAY_2026, boardChallenge);
}

export async function loadNrlPerthSigningsCareer(seed: number, boardChallenge: boolean): Promise<NrlCareerState> {
  const { NRL_PERTH_SIGNINGS_2027 } = await import('@/data/nrlPerthSignings2027');
  const bears = NRL_PERTH_SIGNINGS_2027.map(([id, name, role]) => [id, name, undefined, role] as const);
  const career = careerFrom(createNrlSeason('bears', seed, 2027), 2027, false, { kind: 'perth-signings-2027', teams: { bears } });
  return boardChallenge ? { ...career, boardChallenge: true } : career;
}

function hasHomeGate(fixture: NrlFixture, clubId: string): boolean {
  return fixture.homeId === clubId && fixture.tieId !== 'GF';
}

function concessionsFromPastSeason({ history, season }: NrlCareerState): boolean {
  return history.some(row => row.year < season.year
    && historicalClubBook(row, season.clubId)?.concessionsUpgradeRound !== undefined);
}

function concessionsActive(finance: NrlCareerBook, round: number, inherited: boolean): boolean {
  return inherited || (finance.concessionsUpgradeRound !== undefined && finance.concessionsUpgradeRound < round);
}

function scheduledClubFixtures(season: NrlManagerState): NrlFixture[] {
  const { year, phase, round } = season;
  if (phase === 'complete') return [];
  const end = phase === 'regular' ? nrlRegularRounds(year) : round;
  const fixtures: NrlFixture[] = [];
  for (let next = round; next <= end; next++) {
    const { clubMatch } = nrlNextRound({ ...season, round: next });
    if (clubMatch) fixtures.push(clubMatch);
  }
  return fixtures;
}

export function nrlConcessionsQuote(state: NrlCareerState) {
  const { finance, season } = state;
  const inherited = concessionsFromPastSeason(state);
  const installed = inherited || finance.concessionsUpgradeRound !== undefined;
  const active = concessionsActive(finance, season.round, inherited);
  const income = state.history.reduce((sum, row) => row.year < season.year
    ? sum + (historicalClubBook(row, season.clubId)?.concessionReceipts ?? 0) : sum, finance.concessionReceipts ?? 0);
  const matchesToPayBack = Math.max(0, Math.ceil((CONCESSIONS_UPGRADE_COST - income) / CONCESSIONS_HOME_INCOME));
  const home = scheduledClubFixtures(season).filter(match => hasHomeGate(match, season.clubId)
    && (installed ? concessionsActive(finance, match.round, inherited) : match.round > season.round));
  const reason = installed ? 'This club already has the upgrade.'
    : state.retired ? 'The manager has retired.'
    : state.legacySeason || !season.kickerId ? 'Concessions open after this imported season.'
    : season.phase !== 'regular' ? 'Purchases open during the regular season.'
    : season.live ? 'Finish the live match first.'
    : facilityPurchaseRefusal(finance, lastRound(season.year), CONCESSIONS_UPGRADE_COST);
  return {
    installed, active, income, reason, cost: CONCESSIONS_UPGRADE_COST, perHomeMatch: CONCESSIONS_HOME_INCOME,
    matchesToPayBack, remainingHomeMatches: home.length, projectedIncome: home.length * CONCESSIONS_HOME_INCOME,
    paybackRound: matchesToPayBack ? home[matchesToPayBack - 1]?.round : undefined,
  };
}

function homeGateReceipt(fixture: NrlFixture, homeWin: boolean, tier: NrlTicketTier, form?: readonly NrlSupporterForm[]) {
  const changes = NRL_TICKET_GATE_CHANGES[tier];
  return 240_000 + (homeWin ? 30_000 : 0) + (fixture.finalsRound ? 120_000 : 0)
    + changes[fixture.finalsRound ? 'homeFinal' : homeWin ? 'regularWin' : 'regularNonWin']
    + (form ? supporterAdjustment(form, tier) : 0);
}

export const nrlTicketReviewRound = (year: number) => Math.floor(nrlRegularRounds(year) / 2) + 1;

export function nrlTicketTierAtRound({ ticketTier, ticketReview }: NrlCareerBook, round: number): NrlTicketTier {
  return ticketReview && ticketReview.round <= round ? ticketReview.tier : ticketTier ?? 'standard';
}

export function nrlCanReviewTickets({ season, finance, legacySeason, retired }: NrlCareerState) {
  return !legacySeason && !retired && !finance.ticketReview && !!season.kickerId && !season.live
    && season.phase === 'regular' && season.round === nrlTicketReviewRound(season.year);
}

function clubResult(match: Pick<NrlMatchResult, 'homeId' | 'homeScore' | 'awayScore'>, clubId: string): NrlSupporterForm {
  if (match.homeScore === match.awayScore) return 'D';
  return (match.homeScore > match.awayScore) === (match.homeId === clubId) ? 'W' : 'L';
}

function supporterAdjustment(form: readonly string[], tier: NrlTicketTier) {
  return SUPPORTER_PRICE_ADJUSTMENT[tier] + SUPPORTER_FORM_STEP * form.slice(-SUPPORTER_FORM_MATCHES)
    .reduce((sum, result) => sum + (result === 'W' ? 1 : result === 'L' ? -1 : 0), 0);
}

function recentSupporterForm({ results, clubId }: NrlManagerState, before: number) {
  return results.filter(match => match.round < before && (match.homeId === clubId || match.awayId === clubId))
    .slice(-SUPPORTER_FORM_MATCHES).map(match => clubResult(match, clubId));
}

export function nrlHomeGateReport({ finance, season }: Pick<NrlCareerState, 'finance' | 'season'>, match: NrlMatchResult) {
  const { round } = match;
  if (round < finance.fromRound || !hasHomeGate(match, season.clubId) || !season.results.includes(match)) return null;
  const tier = nrlTicketTierAtRound(finance, round);
  const form = finance.supporterAttendance ? recentSupporterForm(season, round) : undefined;
  const won = match.homeScore > match.awayScore;
  const amount = homeGateReceipt(match, won, tier, form);
  return { tier, amount, ...(finance.ticketReview && finance.ticketReview.round <= round && {
    priceChange: amount - homeGateReceipt(match, won, finance.ticketTier ?? 'standard', form),
  }) };
}

export function nrlSupporterAttendance({ season, finance, legacySeason, retired }: NrlCareerState) {
  const { clubId, round } = season;
  const tier = nrlTicketTierAtRound(finance, round);
  const form = recentSupporterForm(season, round + Number(season.phase === 'complete'));
  const nextHome = scheduledClubFixtures(season).find(match => hasHomeGate(match, clubId));
  const available = !legacySeason && !retired && Boolean(season.kickerId);
  return {
    form, adjustment: supporterAdjustment(form, tier), nextHome,
    available, enabled: Boolean(finance.supporterAttendance),
    locked: season.phase !== 'regular' || round !== 1 || Boolean(season.live),
    priceAdjustment: SUPPORTER_PRICE_ADJUSTMENT[tier], perResult: SUPPORTER_FORM_STEP,
  };
}

function payThroughRound(annual: number, round: number, ticks: number) {
  return Math.floor(annual * round / ticks);
}

export function nrlTicketPricingRefusal({ season, legacySeason }: Pick<NrlCareerState, 'season' | 'legacySeason'>): string | null {
  if (legacySeason) return 'Ticket pricing opens next season for this imported career.';
  if (season.phase !== 'regular' || season.results.some(fixture => hasHomeGate(fixture, season.clubId))) {
    return 'Opening ticket pricing is locked until next season.';
  }
  return season.live ? 'Ticket pricing is unavailable during a live match.' : null;
}

export function nrlSponsorRefusal({ season, finance, legacySeason }: NrlCareerState): string | null {
  if (finance.sponsor) return 'Your sponsor is signed for this season.';
  if (legacySeason) return 'Sponsor offers open next season for this imported career.';
  if (season.phase !== 'regular' || season.round !== 1 || season.live) {
    return 'Sponsor offers close when Round 1 starts.';
  }
  return null;
}

function isSponsorOffer(offer: unknown): offer is NrlSponsorOffer {
  return offer === 'fixed' || offer === 'finals' || offer === 'twoSeason';
}

export function nrlBoardPathwaysQuote({ season, players, finance, legacySeason }: NrlCareerState) {
  const accepted = finance.pathways !== undefined;
  const progress = accepted ? nrlBoardPathwaysProgress(season, players) : [];
  const unavailable = accepted ? 'The board objective is already agreed.'
    : legacySeason || !season.kickerId ? 'Board pathways opens after this imported season.'
    : season.phase !== 'regular' || season.round !== 1 || season.live ? 'The offer closes when Round 1 starts.'
    : null;
  const count = unavailable ? 0 : nrlBoardPathwaysEligible(season, players).length;
  const options = (['broader', 'rotation'] as const).flatMap(brief => {
    const terms = nrlPathwaysTerms(brief);
    return !unavailable && count >= terms.players ? [{ brief, ...terms }] : [];
  });
  const brief = finance.pathways?.brief ?? 'broader';
  const terms = nrlPathwaysTerms(brief);
  const reason = unavailable ?? (count < NRL_BOARD_ROTATION.players ? 'Your club needs at least two eligible players.'
    : count < NRL_BOARD_PATHWAYS.players ? 'Your club needs at least three eligible players for Broader pathway.' : null);
  return { accepted, progress, reason, brief, terms, options, bonus: terms.bonus };
}

function pathwaysSettlement(season: NrlManagerState, players: NrlCareerPlayer[], brief?: 'rotation'): NrlBoardPathways {
  const terms = nrlPathwaysTerms(brief);
  const earnedBy = nrlBoardPathwaysProgress(season, players).filter(row => row.apps >= terms.appearances)
    .map(row => row.id).sort().slice(0, terms.players);
  return { ...(brief && { brief }), ...(earnedBy.length === terms.players && { earnedBy }) };
}

function settlePathways(book: NrlCareerBook, season: NrlManagerState, round: number, players: NrlCareerPlayer[]): NrlCareerBook {
  if (!book.pathways || round !== nrlRegularRounds(season.year)) return book;
  return { ...book, pathways: pathwaysSettlement(season, players, book.pathways.brief) };
}

export function nrlBoardRecruitmentQuote(state: NrlCareerState) {
  const { season, finance } = state;
  const { year, clubId, phase, round, live } = season;
  const objective = finance.boardRecruitment;
  const closed = phase !== 'regular';
  const unavailable = state.legacySeason || !season.kickerId ? 'This objective opens after the imported season.'
    : year === NRL_LAST_YEAR ? 'There is no next season to recruit for.'
      : state.retired || round !== 1 || live || closed ? 'The offer closes when Round 1 starts.' : null;
  const nextYear = year + 1;
  const nextSquad = !objective && !unavailable ? nrlCareerSquad(state, nextYear) : [];
  const showTargets = !objective ? !unavailable : !closed && !objective.signed;
  const market = showTargets ? nrlCareerMarket(state).filter(entry => entry.kind !== 'renewal'
    && entry.startYear === nextYear && checkContractOffer(state, entry, entry.askingSalary, 1).ok) : [];
  const roles = !objective && !unavailable ? NRL_ROLES.map(role => ({
    role, count: nextSquad.filter(player => player.role === role).length,
  })).filter(({ role, count }) => count <= 1 && !nextSquad.some(player =>
    player.role === role && player.contract?.clubId !== clubId)).sort((a, b) => a.count - b.count) : [];
  const options = roles.map(entry => ({ ...entry, targets: market.filter(candidate => candidate.player.role === entry.role) }))
    .filter(entry => entry.targets.length >= 2);
  const role = objective?.role ?? options[0]?.role;
  return { role, options, targets: objective ? market.filter(entry => entry.player.role === role) : options[0]?.targets ?? [],
    objective, closed, bonus: BOARD_RECRUITMENT_BONUS,
    reason: objective ? 'The board objective is already agreed.' : unavailable ?? (role ? null : 'No position has two affordable external options.') };
}

function settleBoardRecruitment(book: NrlCareerBook, year: number, round: number): NrlCareerBook {
  const objective = book.boardRecruitment;
  return objective?.signed && round === nrlRegularRounds(year)
    ? { ...book, boardRecruitment: { ...objective, paid: true } } : book;
}

function tickBooks(finance: NrlCareerBook, season: NrlManagerState, round: number, results: NrlMatchResult[], cap: NrlCareerCap, inheritedConcessions: boolean): NrlCareerBook {
  const ticks = lastRound(season.year);
  const installment = (annual: number) => payThroughRound(annual, round, ticks) - payThroughRound(annual, round - 1, ticks);
  const fixture = results.find(result => result.homeId === season.clubId || result.awayId === season.clubId);
  const home = fixture && hasHomeGate(fixture, season.clubId);
  const tier = nrlTicketTierAtRound(finance, round);
  const gate = home ? homeGateReceipt(fixture, fixture.homeScore > fixture.awayScore, tier,
    finance.supporterAttendance ? recentSupporterForm(season, round) : undefined) : 0;
  const concessions = home && concessionsActive(finance, round, inheritedConcessions);
  const earnsSponsorBonus = finance.sponsor?.offer === 'finals' && round === nrlRegularRounds(season.year)
    && nrlLadder(season).slice(0, NRL_FINALS_SPOTS).some(row => row.clubId === season.clubId);
  return {
    ...finance,
    centralFunding: finance.centralFunding + installment(cap.cap),
    wagesPaid: finance.wagesPaid + installment(cap.committed),
    gateReceipts: finance.gateReceipts + gate,
    operatingCosts: finance.operatingCosts + ROUND_OPERATING_COST + (fixture && !home ? TRAVEL_COST : 0),
    ...(concessions ? { concessionReceipts: (finance.concessionReceipts ?? 0) + CONCESSIONS_HOME_INCOME } : {}),
    ...(finance.coachHire ? { coachHire: { ...finance.coachHire, paidRounds: finance.coachHire.paidRounds + 1 } } : {}),
    ...(earnsSponsorBonus ? { sponsor: { offer: 'finals', bonusPaid: true } } : {}),
  };
}

export function nrlFinanceForecast(state: NrlCareerState) {
  const { season, finance } = state;
  const { year, phase, round, clubId } = season;
  if (phase === 'complete') return null;
  const ticks = lastRound(year);
  const roundsLeft = ticks - round + 1;
  const inherited = concessionsFromPastSeason(state);
  let homeMatches = 0;
  let trips = 0;
  let gateLow = 0;
  let gateHigh = 0;
  let projectedConcessions = 0;
  for (const clubMatch of scheduledClubFixtures(season)) {
    if (hasHomeGate(clubMatch, clubId)) {
      homeMatches++;
      const tier = nrlTicketTierAtRound(finance, clubMatch.round);
      const win = homeGateReceipt(clubMatch, true, tier);
      const nonWin = homeGateReceipt(clubMatch, false, tier);
      gateLow += Math.min(win, nonWin);
      gateHigh += Math.max(win, nonWin);
      if (finance.supporterAttendance) {
        if (clubMatch.round === round) {
          const adjustment = supporterAdjustment(recentSupporterForm(season, round), tier);
          gateLow += adjustment;
          gateHigh += adjustment;
        } else {
          const price = SUPPORTER_PRICE_ADJUSTMENT[tier];
          gateLow += price - SUPPORTER_FORM_LIMIT;
          gateHigh += price + SUPPORTER_FORM_LIMIT;
        }
      }
      if (concessionsActive(finance, clubMatch.round, inherited)) projectedConcessions += CONCESSIONS_HOME_INCOME;
    } else trips++;
  }
  const cap = nrlCareerCap(state);
  const remaining = (annual: number) => annual - payThroughRound(annual, round - 1, ticks);
  const funding = remaining(cap.cap);
  const playerWages = remaining(cap.committed);
  const assistantWages = coachWageReserve(finance, ticks);
  const operatingCosts = roundsLeft * ROUND_OPERATING_COST + trips * TRAVEL_COST;
  const cashNow = nrlCareerFinance(state).cash;
  const cashBeforeGates = cashNow + funding - playerWages - assistantWages - operatingCosts;
  return { roundsLeft, homeMatches, trips, funding, playerWages, assistantWages, operatingCosts,
    cashNow, gateLow, gateHigh, projectedConcessions,
    closingLow: cashBeforeGates + gateLow + projectedConcessions, closingHigh: cashBeforeGates + gateHigh + projectedConcessions };
}

export function nrlTicketReviewQuotes(state: NrlCareerState) {
  if (!nrlCanReviewTickets(state)) return [];
  const { round } = state.season;
  const current = nrlTicketTierAtRound(state.finance, round);
  return (Object.keys(NRL_TICKET_GATE_CHANGES) as NrlTicketTier[]).filter(tier => tier !== current).map(tier => {
    const { gateLow, gateHigh, homeMatches } = nrlFinanceForecast({ ...state, finance: { ...state.finance, ticketReview: { round, tier } } })!;
    return { tier, gateLow, gateHigh, homeMatches };
  });
}

function opponentRatings(state: Pick<NrlCareerState, 'season' | 'players'>) {
  const { year, clubId, round, originStandDown } = state.season;
  const called = originStandDown?.find(row => row.round === round)?.clubs;
  const ratings = new Map<string, Map<NrlRole, number>>();
  const available = new Map<string, NrlCareerPlayer[]>();
  for (const player of state.players) {
    const contract = contractIn(player, year);
    if (!contract || contract.clubId === clubId || called?.[contract.clubId]?.includes(player.id)) continue;
    const roles = ratings.get(contract.clubId) ?? new Map<NrlRole, number>();
    roles.set(player.role, Math.max(roles.get(player.role) ?? 0, player.rating));
    ratings.set(contract.clubId, roles);
    if (called?.[contract.clubId]) {
      const roster = available.get(contract.clubId) ?? [];
      roster.push(player);
      available.set(contract.clubId, roster);
    }
  }
  for (const [rivalId, squad] of available) {
    const roles = ratings.get(rivalId)!;
    if (roles.size === NRL_ROLES.length) continue;
    const assigned = new Set<NrlRole>();
    const cover = squad.sort(byRating).filter(player => {
      if (assigned.has(player.role)) return true;
      assigned.add(player.role);
      return false;
    });
    for (const role of NRL_ROLES) {
      if (roles.has(role)) continue;
      const trained = cover.findIndex(player => player.secondaryRole === role);
      const [player] = cover.splice(Math.max(0, trained), 1);
      if (player) roles.set(role, player.rating - (trained < 0 ? NRL_UTILITY_RATING_COST : 0));
    }
  }
  return ratings;
}

function averagesByClub(ratings: ReturnType<typeof opponentRatings>) {
  return new Map([...ratings].map(([id, roles]) =>
    [id, [...roles.values()].reduce((sum, rating) => sum + rating, 0) / NRL_ROLES.length]));
}

function planRivalRatings(season: NrlManagerState, ratings: ReturnType<typeof opponentRatings>) {
  if (!season.kickerId || !season.bench || season.phase === 'complete') return undefined;
  const fixture = nrlNextRound(season).clubMatch;
  const rival = fixture && ratings.get(fixture.homeId === season.clubId ? fixture.awayId : fixture.homeId);
  return rival?.size === NRL_ROLES.length ? rival : undefined;
}

function careerMatchday(state: NrlCareerState, requestedPlan?: NrlAttackPlan) {
  // The imported season uses the original lineups and opponent ratings.
  if (state.legacySeason) return { matchday: { ...state.season, bench: undefined } };
  const ratings = opponentRatings(state);
  const opponentStrength = averagesByClub(ratings);
  const { attackPlan, live } = state.season;
  const usesPositionRatings = [attackPlan, live?.minute60?.attackPlan, live?.captainChallenge?.finish.attackPlan,
    live?.goldenPoint?.finish.attackPlan, requestedPlan]
    .some(isNrlSpecialistPlan);
  return {
    matchday: state.season,
    opponentStrength,
    ratings,
    planRatings: usesPositionRatings ? planRivalRatings(state.season, ratings) : undefined,
  };
}

export function nrlLiveAttackPlans(state: NrlCareerState): readonly NrlAttackPlan[] {
  const { season } = state;
  if (state.legacySeason || state.retired || !season.live || !season.kickerId || !season.bench) return [];
  return planRivalRatings(season, opponentRatings(state)) ? ['standard', ...NRL_ATTACK_PLANS] : ['standard', 'counter'];
}

export function nrlLivePlanPreview(state: NrlCareerState, choice: NrlLivePlanChoice) {
  if (state.legacySeason || state.retired || !state.season.live) return null;
  const ratings = opponentRatings(state);
  const planRival = planRivalRatings(state.season, ratings);
  if (!planRival) return null;
  return nrlLivePhasePreview(state.season, choice, averagesByClub(ratings), {
    ...nrlCoachTactics(state.finance), planRivalRatings: planRival, awayRecovery: nrlAwayRecoveryBonus(state),
  });
}

export function nrlAttackPlanPreview(state: NrlCareerState) {
  if (state.legacySeason || state.retired || state.season.live) return null;
  const rival = planRivalRatings(state.season, opponentRatings(state));
  return rival ? nrlPlanAdjustments(state.season, rival, nrlAwayRecoveryBonus(state)) : null;
}

export function nrlCounterPlanPreview({ season, legacySeason, retired }: NrlCareerState) {
  if (legacySeason || retired || season.live || !season.kickerId || !season.bench) return null;
  const { clubMatch } = nrlNextRound(season);
  return clubMatch ? nrlCounterPlan(season, clubMatch) : null;
}

export function nrlSavedMatchPlanPreview(state: NrlCareerState, slot: NrlMatchPlanSlot) {
  const selection = slot === 'first' ? state.savedLineup : state.savedRotationLineup;
  const settings = state.savedMatchPlans?.[slot];
  if (!selection || !settings || state.legacySeason || state.retired || state.outOfWork) return null;
  const { season } = state;
  const lineup = nrlSavedLineupPreview(season, selection);
  if (!lineup) return null;
  const { year, clubId, round } = season;
  const currentAttack = season.attackPlan ?? 'standard';
  const currentKicks = season.kickingPlan ?? 'mixed';
  const prepared = lineup.changed ? { ...state, season: lineup.next } : state;
  const attack = reduceNrlCareer(prepared, { type: 'setAttackPlan', year, clubId, round, attackPlan: settings.attackPlan });
  const next = reduceNrlCareer(attack, { type: 'setKickingPlan', year, clubId, round, plan: settings.kickingPlan });
  const available = (next.season.attackPlan ?? 'standard') === settings.attackPlan
    && (next.season.kickingPlan ?? 'mixed') === settings.kickingPlan;
  return {
    lineup, settings, next, available, changed: next !== state,
    key: JSON.stringify([slot, lineup.key, currentAttack, currentKicks, settings]),
  };
}

export interface NrlOppositionReport {
  opponentId: string;
  ladderRank: number | null;
  recent: { round: number; rivalId: string; scored: number; conceded: number; outcome: 'W' | 'D' | 'L' }[];
  meetings: { round: number; scored: number; conceded: number }[];
  attackEdge: number;
  defenseEdge: number;
  style?: ReturnType<typeof nrlCounterPlan>['style'];
  attackPlans?: ({ plan: NrlAttackPlan } & ReturnType<typeof nrlMatchupEdges>)[];
  matchups?: ReturnType<typeof nrlPlanMatchups>;
}

export function nrlOppositionReport(state: NrlCareerState): NrlOppositionReport | null {
  const { season } = state;
  if (season.live) return null;
  const { clubMatch } = nrlNextRound(season);
  if (!clubMatch) return null;
  const opponentId = clubMatch.homeId === season.clubId ? clubMatch.awayId : clubMatch.homeId;
  const ladder = nrlLadder(season);
  const index = ladder.findIndex(row => row.clubId === opponentId);
  const ladderRank = ladder[index]?.played ? index + 1 : null;
  const recent = season.results.filter(match => match.homeId === opponentId || match.awayId === opponentId)
    .slice(-3).reverse().map<NrlOppositionReport['recent'][number]>(match => {
      const home = match.homeId === opponentId;
      const scored = home ? match.homeScore : match.awayScore;
      const conceded = home ? match.awayScore : match.homeScore;
      return {
        round: match.round, rivalId: home ? match.awayId : match.homeId, scored, conceded,
        outcome: scored > conceded ? 'W' : scored < conceded ? 'L' : 'D',
      };
    });
  const { matchday, opponentStrength, planRatings, ratings } = careerMatchday(state);
  const meetings = season.results.filter(match =>
    (match.homeId === season.clubId && match.awayId === opponentId)
    || (match.awayId === season.clubId && match.homeId === opponentId)).reverse().map(match => ({
    round: match.round,
    scored: match.homeId === season.clubId ? match.homeScore : match.awayScore,
    conceded: match.homeId === season.clubId ? match.awayScore : match.homeScore,
  }));
  const style = nrlCounterPlanPreview(state)?.style;
  const coaches = nrlCoachTactics(state.finance);
  const awayRecovery = nrlAwayRecoveryBonus(state);
  let attackPlans: NrlOppositionReport['attackPlans'];
  let matchups: NrlOppositionReport['matchups'];
  if (style && ratings && !state.outOfWork) {
    const rival = planRatings ?? planRivalRatings(season, ratings);
    if (rival) matchups = nrlPlanMatchups(matchday, rival, awayRecovery);
    const plans: NrlAttackPlan[] = ['standard', ...NRL_ATTACK_PLANS.filter(plan => plan === 'counter' || rival)];
    attackPlans = plans.map(plan => ({
      plan,
      ...nrlMatchupEdges({ ...matchday, attackPlan: plan === 'standard' ? undefined : plan }, clubMatch, opponentStrength, {
        ...coaches, awayRecovery, planRivalRatings: plan === 'standard' || plan === 'counter' ? undefined : rival,
      }),
    }));
  }
  return {
    opponentId, ladderRank, recent, meetings, ...(style && { style }), ...(attackPlans && { attackPlans }),
    ...(matchups && { matchups }),
    ...nrlMatchupEdges(matchday, clubMatch, opponentStrength, { ...coaches, awayRecovery, planRivalRatings: planRatings }),
  };
}

export function nrlScheduledRotationOptions({ season, legacySeason, retired, savedRotationLineup, scheduledRotation }: NrlCareerState): NrlFixture[] {
  const { year, clubId, round } = season;
  if (legacySeason || retired || !savedRotationLineup || scheduledRotation || season.live || season.phase !== 'regular') return [];
  return nrlSeasonPlan(year).draw.slice(round).flatMap((fixtures, offset) => {
    const pair = fixtures.find(match => match.includes(clubId));
    return pair ? [{ round: round + offset + 1, homeId: pair[0], awayId: pair[1] }] : [];
  });
}

function sameRotationFixture(actual: NrlFixture | undefined, expected: NrlFixture) {
  return actual?.round === expected.round && actual.homeId === expected.homeId && actual.awayId === expected.awayId
    && actual.finalsRound === undefined;
}

function clearScheduledRotation(state: NrlCareerState): NrlCareerState {
  const { scheduledRotation, ...next } = state;
  if (!scheduledRotation) return state;
  const usual = scheduledRotation.returnLineup;
  if (!usual) return next;
  const { lineup, bench, kickerId } = usual;
  return { ...next, season: repairMatchday({ ...next.season, lineup, bench, kickerId }) };
}

function advanceScheduledRotation(state: NrlCareerState): NrlCareerState {
  const { scheduledRotation, season } = state;
  if (!scheduledRotation || season.round < scheduledRotation.fixture.round) return state;
  if (scheduledRotation.returnLineup || !sameRotationFixture(nrlNextRound(season).clubMatch, scheduledRotation.fixture))
    return clearScheduledRotation(state);
  const returnLineup = nrlMatchdaySelection(season);
  const preview = nrlSavedLineupPreview(season, scheduledRotation.preset);
  return returnLineup && preview
    ? { ...state, season: preview.next, scheduledRotation: { ...scheduledRotation, returnLineup } }
    : clearScheduledRotation(state);
}

function advanceOriginCalendar(state: NrlCareerState): NrlCareerState {
  const { season, originClubCalendar } = state;
  const { year, clubId, round } = season;
  if (!originClubCalendar || year !== 2026 || !NRL_2026_ORIGIN_STAND_DOWN_ROUNDS.includes(round)) return state;
  const unavailable = nrlUnavailable(season);
  const clubsPlaying = new Set(nrlSeasonPlan(year).draw[round - 1].flat());
  const eligible = state.players.filter(player => contractIn(player, year) && !unavailable.has(player.id));
  const byId = new Map(eligible.map(player => [player.id, player]));
  const available = new Map<string, number>();
  for (const player of eligible) {
    const owner = contractIn(player, year)!.clubId;
    available.set(owner, (available.get(owner) ?? 0) + 1);
  }
  const minimum = NRL_ROLES.length + NRL_BENCH_SIZE;
  const clubs: Record<string, string[]> = {};
  for (const id of nrlOriginCallUpIds(eligible)) {
    const owner = contractIn(byId.get(id)!, year)!.clubId;
    const selected = clubs[owner] ?? [];
    // Keep a legal club team sheet when the simulated fixture overlaps an Origin camp.
    if (clubsPlaying.has(owner) && (available.get(owner) ?? 0) - selected.length <= minimum) continue;
    selected.push(id);
    clubs[owner] = selected;
  }
  const next = { ...season, originStandDown: [...(season.originStandDown ?? []), { round, clubs }] };
  return { ...state, season: clubsPlaying.has(clubId) && clubs[clubId]?.length ? repairMatchday(next) : next };
}

function advanceCareer(state: NrlCareerState, action: Extract<NrlAction, {
  type: 'advance' | 'finishLive' | 'finishMinute60' | 'resolveCaptainChallenge' | 'settleGoldenPoint';
}>,
  intensiveByePlayerId?: string): NrlCareerState {
  const previous = state.season;
  if (judiciaryNeedsResponse(previous) && nrlNextRound(previous).clubMatch) return state;
  const requestedPlan = action.type === 'finishLive' || action.type === 'finishMinute60' ? action.attackPlan : undefined;
  const { matchday, opponentStrength, planRatings } = careerMatchday(state, requestedPlan);
  const played = reduceNrlSeason(matchday, action, opponentStrength, {
    medicalReduction: nrlMedicalLevel(state) - 1, ...nrlCoachTactics(state.finance), planRivalRatings: planRatings, intensiveByePlayerId,
    awayRecovery: nrlAwayRecoveryBonus(state),
  });
  if (played === matchday) return state;
  if (played.live) return { ...state, season: played };
  const newResults = played.results.slice(previous.results.length);
  const review = nrlNewJudiciaryCase(previous, newResults);
  const season = review ? { ...played, judiciary: { ...played.judiciary, case: review } }
    : state.legacySeason ? { ...played, bench: previous.bench } : played;
  const fitness = new Map(season.squad.map(player => [player.id, player.fitness]));
  const players = state.players.map(player => {
    const nextFitness = fitness.get(player.id);
    return nextFitness === undefined || nextFitness === player.fitness ? player : { ...player, fitness: nextFitness };
  });
  const book = tickBooks(state.finance, season, previous.round, newResults, nrlCareerCap(state), concessionsFromPastSeason(state));
  const finance = settleBoardRecruitment(settlePathways(book, season, previous.round, players), season.year, previous.round);
  const leagueBook = state.leagueBook && appendNrlLeagueMatches(state.leagueBook, previous,
    leaguePlayers(state.players, previous.year), newResults);
  let next: NrlCareerState = { ...state, season, players, finance, ...(leagueBook && { leagueBook }) };
  const { positionTraining } = state;
  if (positionTraining && newResults.some(match => match.intensivePositionTrainingId === positionTraining.playerId)) {
    next = { ...next, positionTraining: { ...positionTraining, intensiveMatch: previous.round } };
  }
  const course = nrlPositionTraining(next);
  if (course && course.remaining === 0) {
    const { positionTraining, ...trained } = next;
    const qualify = <Player extends NrlPlayer>(player: Player): Player =>
      player.id === course.playerId ? { ...player, secondaryRole: course.role } : player;
    next = { ...trained, players: players.map(qualify), season: { ...season, squad: season.squad.map(qualify) } };
  }
  if (previous.reserveGrade && nrlReserveGradeRemaining(previous) === 1) {
    const { playerId, role } = previous.reserveGrade;
    const develop = <Player extends NrlPlayer>(player: Player): Player => {
      if (player.id !== playerId) return player;
      return role ? { ...player, secondaryRole: role } : { ...player, rating: player.rating + 1 };
    };
    next = { ...next, players: next.players.map(develop), season: { ...next.season, squad: next.season.squad.map(develop) } };
  }
  if (previous.phase === 'regular' && !state.legacySeason) next = reviewRatings(next, previous.round, newResults);
  if (next.developmentPriorityId && !nrlDevelopmentPriorityOptions(next).some(row => row.id === next.developmentPriorityId)) {
    next = clearDevelopmentPriority(next);
  }
  next = settleContractApproach(next, previous.round);
  next = advanceOriginCalendar(advanceScheduledRotation(applyOriginReturnLoad(next, previous.round)));
  if (season.phase !== 'complete') return next;
  const receipt = seasonReceipt(next);
  const { summerApplication, ...finished } = next;
  if (!summerApplication) return { ...next, history: [...next.history, receipt] };
  const application = settleSummerApplication(next, summerApplication);
  return { ...finished, history: [...finished.history, { ...receipt, summerApplication: application }] };
}

function scheduledRatingStep(player: NrlCareerPlayer, year: number, seed: number, matches: number): 0 | 1 | -1 {
  const age = player.age + 1;
  if (age > 24 && age < 30) return 0;
  const growth = Math.floor(rngFor(seed, `growth|${year + 1}|${player.id}`)() * 3);
  const timing = hashLabel(`${seed}|${year}|rating-review|${player.id}`);
  // Spend the old annual growth budget in one-point steps over two match windows.
  const first = 6 + timing % 5;
  const second = 16 + timing % 5;
  if (!(growth === 2 && matches === first) && !(growth > 0 && matches === second)) return 0;
  const change = age <= 24 ? 1 : -1;
  return clampi(player.rating + change, 40, player.potential) === player.rating ? 0 : change;
}

function scheduledClubMatchCounts(year: number, round: number) {
  const appearances = new Map<string, number>();
  for (const fixtures of nrlSeasonPlan(year).draw.slice(0, round)) {
    for (const [home, away] of fixtures) {
      appearances.set(home, (appearances.get(home) ?? 0) + 1);
      appearances.set(away, (appearances.get(away) ?? 0) + 1);
    }
  }
  return appearances;
}

function youthFocusStats(season: NrlManagerState) {
  const { clubId } = season;
  const results = season.results.filter(match => !match.finalsRound && (match.homeId === clubId || match.awayId === clubId))
    .slice(0, NRL_YOUTH_FOCUS.reviewAt);
  return nrlSquadSeasonStats({ ...season, results }, 'regular');
}

function canEarnYouthFocus(player: NrlCareerPlayer, assistant: ReadonlySet<string>) {
  return player.age + 1 <= NRL_YOUTH_FOCUS.nextAge && player.rating < player.potential && !assistant.has(player.id);
}

export function nrlYouthFocusProgress(state: NrlCareerState) {
  if (!state.youthFocusRequiresAppearances) return null;
  const { season } = state;
  const { played, tracked, rows } = youthFocusStats(season);
  const remaining = NRL_YOUTH_FOCUS.reviewAt - played;
  const assistant = new Set(state.ratingReview?.assistant);
  const eligible = new Set(remaining ? nrlCareerSquad(state).filter(player =>
    contractIn(player, season.year + 1)?.clubId === season.clubId && canEarnYouthFocus(player, assistant)).map(player => player.id) : []);
  return { played, tracked, remaining, rows: rows.filter(row => eligible.has(row.id)).map(({ id, name, apps }) => ({ id, name, apps })) };
}

export function nrlIndividualSkillWorkProgress(season: NrlManagerState, playerId: string) {
  let appearances = 0;
  let earned = false;
  for (const match of season.results) {
    if (match.individualSkillWorkId !== playerId) continue;
    appearances++;
    if (match.individualSkillGain) earned = true;
  }
  return { appearances, earned };
}

export function nrlIndividualSkillWorkOptions(state: NrlCareerState): NrlCareerPlayer[] {
  const { season } = state;
  if (state.legacySeason || state.retired || state.outOfWork || season.phase !== 'regular') return [];
  const available = new Set(nrlIndividualRecoveryOptions(season).map(player => player.id));
  return state.players.filter(player => available.has(player.id) && player.rating < player.potential
    && !nrlIndividualSkillWorkProgress(season, player.id).earned);
}

function reviewRatings(state: NrlCareerState, round: number, results: NrlMatchResult[]): NrlCareerState {
  const { developmentFocus, ratingReview, season: { year, clubId, seed, reserveGrade } } = state;
  const played = new Set(results.flatMap(match => [match.homeId, match.awayId]));
  const appearances = scheduledClubMatchCounts(year, round);
  const ownMatch = played.has(clubId);
  const youthReview = developmentFocus === 'youth' && ownMatch && appearances.get(clubId) === NRL_YOUTH_FOCUS.reviewAt;
  const youthQualified = youthReview && state.youthFocusRequiresAppearances ? new Set(youthFocusStats(state.season).rows
    .filter(row => row.apps >= NRL_YOUTH_FOCUS.appearances).map(row => row.id)) : null;
  const focus = new Set(ratingReview?.focus);
  const assistant = new Set(ratingReview?.assistant);
  const rates = new Map<string, 1 | -1>();
  const own = new Set(state.season.squad.map(player => player.id));
  const reserved = reserveGrade && (!reserveGrade.role || round < nrlReserveGradeEnd(reserveGrade)) ? reserveGrade.playerId : undefined;
  for (const player of state.players) {
    const club = player.contract?.clubId;
    if (!club || !played.has(club) || player.id === reserved) continue;
    let step = scheduledRatingStep(player, year, seed, appearances.get(club) ?? 0);
    if (club === clubId && year < NRL_LAST_YEAR && contractIn(player, year + 1)?.clubId === clubId && !focus.has(player.id)) {
      if (developmentFocus === 'veterans' && step === -1) {
        step = 0;
        focus.add(player.id);
      } else if (youthReview && (!youthQualified || youthQualified.has(player.id)) && canEarnYouthFocus(player, assistant)) {
        step = 1;
        focus.add(player.id);
      }
    }
    if (step) rates.set(player.id, step);
  }
  if (ownMatch && developmentFocus !== 'youth' && assistant.size < NRL_DEVELOPMENT_ASSISTANT.players) {
    const progress = nrlDevelopmentAssistantProgress(state);
    const priority = state.developmentPriorityId && developmentPriorityCandidates(state, progress)
      .find(row => row.id === state.developmentPriorityId);
    const trainee = priority && state.players.find(player => player.id === priority.id);
    const canReserve = trainee && trainee.rating + (rates.get(trainee.id) ?? 0) < trainee.potential;
    if (priority && canReserve && priority.apps >= NRL_DEVELOPMENT_ASSISTANT.appearances
      && !rates.has(priority.id) && priority.id !== reserved) {
      assistant.add(priority.id);
      rates.set(priority.id, 1);
    }
    const limit = NRL_DEVELOPMENT_ASSISTANT.players - Number(Boolean(trainee && canReserve && !assistant.has(trainee.id)));
    for (const row of progress) {
      if (row.apps < NRL_DEVELOPMENT_ASSISTANT.appearances) break;
      if (assistant.size >= limit) break;
      if (rates.has(row.id) || assistant.has(row.id) || focus.has(row.id) || row.id === reserved) continue;
      assistant.add(row.id);
      rates.set(row.id, 1);
    }
  }
  const managedMatch = ownMatch ? results.find(match => match.playerScoring && (match.homeId === clubId || match.awayId === clubId)) : undefined;
  const skillId = managedMatch?.individualSkillWorkId;
  const trainee = skillId && state.players.find(player => player.id === skillId);
  // Let a scheduled rating change settle on its own. The earned point can follow on another worked appearance.
  const skillGain = trainee && !rates.has(trainee.id) && trainee.rating < trainee.potential
    && nrlIndividualSkillWorkProgress(state.season, trainee.id).appearances >= NRL_SKILL_WORK_APPEARANCES;
  if (skillGain) rates.set(trainee.id, 1);
  const changes = [...rates].filter(([id]) => own.has(id));
  // Leave the last visible changes available until another review has something to report.
  const ratingUpdate = ownMatch && (changes.length || focus.size !== (ratingReview?.focus?.length ?? 0))
    ? { ratingReview: { round, changes, ...(focus.size && { focus: [...focus] }), ...(assistant.size && { assistant: [...assistant] }) } }
    : {};
  if (!rates.size && !ratingUpdate.ratingReview && !managedMatch) return state;
  const update = <P extends NrlPlayer>(player: P): P => {
    const step = rates.get(player.id);
    return step ? { ...player, rating: player.rating + step } : player;
  };
  const recorded = managedMatch ? state.season.results.map(match =>
    match === managedMatch ? { ...match, ratingChanges: changes, ...(skillGain && { individualSkillGain: true as const }) } : match) : state.season.results;
  return { ...state, ...ratingUpdate, players: rates.size ? state.players.map(update) : state.players,
    season: { ...state.season, results: recorded, squad: rates.size ? state.season.squad.map(update) : state.season.squad } };
}

export function nrlDevelopmentAffected(state: NrlCareerState): number {
  return state.ratingReview?.focus?.length ?? 0;
}

export function nrlDevelopmentAssistantProgress(state: NrlCareerState) {
  const { season, finance: { coachHire } } = state;
  if (coachHire?.role !== 'development') return [];
  const { year, clubId } = season;
  const eligible = new Set(nrlCareerSquad(state).filter(player => player.age + 1 <= NRL_DEVELOPMENT_ASSISTANT.nextAge
    && (state.ratingReview?.assistant?.includes(player.id)
      || (year < NRL_LAST_YEAR && contractIn(player, year + 1)?.clubId === clubId && player.rating < player.potential))).map(player => player.id));
  const { rows } = nrlSquadSeasonStats({ ...season, results: season.results.filter(match => match.round >= coachHire.round) }, 'regular');
  return rows.filter(row => eligible.has(row.id)).sort((a, b) => b.apps - a.apps || a.id.localeCompare(b.id));
}

function clearDevelopmentPriority(state: NrlCareerState): NrlCareerState {
  const { developmentPriorityId: _priority, ...next } = state;
  return next;
}

function developmentPriorityCandidates({ season, ratingReview }: NrlCareerState, progress: ReturnType<typeof nrlDevelopmentAssistantProgress>) {
  const remaining = season.phase === 'regular' ? scheduledClubFixtures(season).length : 0;
  return progress.filter(row => row.apps + remaining >= NRL_DEVELOPMENT_ASSISTANT.appearances
    && !ratingReview?.assistant?.includes(row.id) && !ratingReview?.focus?.includes(row.id));
}

export function nrlDevelopmentPriorityOptions(state: NrlCareerState, progress = nrlDevelopmentAssistantProgress(state)) {
  const { season, ratingReview } = state;
  if (state.legacySeason || state.developmentFocus === 'youth' || season.phase !== 'regular'
    || !season.kickerId || (ratingReview?.assistant?.length ?? 0) >= NRL_DEVELOPMENT_ASSISTANT.players) return [];
  return developmentPriorityCandidates(state, progress);
}

function advancePlayer(player: NrlCareerPlayer, year: number): NrlCareerPlayer {
  const active = contractIn(player, year);
  const next = active === player.futureContract ? null : player.futureContract;
  return {
    ...player, age: player.age + 1,
    fitness: 100, contract: active, futureContract: next,
  };
}

function nextRole(squad: NrlCareerPlayer[]): NrlRole {
  const counts = new Map(NRL_ROLES.map(role => [role, 0]));
  for (const player of squad) counts.set(player.role, counts.get(player.role)! + 1);
  return NRL_ROLES.reduce((least, role) => counts.get(role)! < counts.get(least)! ? role : least);
}

function completeSquads(players: NrlCareerPlayer[], seed: number, managed: string, year: number, names: Set<string>,
  freeAgentFill?: { exclude?: string; signings: NrlFreeAgentSigning[] }): NrlCareerPlayer[] {
  const { clubs, cap, minimumSalary } = nrlSeasonPlan(year);
  const activeById = new Map(players.map(player => [player.id, player]));
  const freeAgents = players.filter(player => !player.contract && !player.futureContract).sort(byRating);
  const released = freeAgentFill?.exclude;
  for (const club of clubs) {
    const squad = players.filter(player => player.contract?.clubId === club.id);
    let wages = squad.reduce((sum, player) => sum + player.contract!.salary, 0);
    const allowance = developedAllowanceFor(squad.map(player => player.contract!), year);
    const rng = rngFor(seed, `academy|${year}|${club.id}`);
    while (squad.length < SQUAD_SIZE) {
      const role = nextRole(squad);
      const available = cap + allowance - wages - (SQUAD_SIZE - squad.length - 1) * minimumSalary;
      const isManaged = club.id === managed;
      const recruit = !isManaged || freeAgentFill ? freeAgents.find(player => player.role === role
        && (!isManaged || player.id !== released)
        && !activeById.get(player.id)!.contract && baseSalary(player.rating, year) <= available) : undefined;
      const player = recruit ?? makePlayer(`nrl-academy-${club.id}-${year}-${squad.length}`, role,
        clampi(club.strength - 13 + rng() * 8, 40, 98), rng, names, true);
      const salary = recruit ? baseSalary(player.rating, year) : minimumSalary;
      const signed = { ...player, contract: { clubId: club.id, startYear: year, endYear: year, salary } };
      if (recruit && isManaged) freeAgentFill?.signings.push({ playerId: player.id, playerName: player.name, role, annualSalary: salary });
      activeById.set(signed.id, signed);
      squad.push(signed);
      wages += salary;
    }
  }
  return [...activeById.values()];
}

export function nrlOffseasonClubs({ season, retired }: Pick<NrlCareerState, 'season' | 'retired'>): readonly NrlClub[] {
  if (retired || season.phase !== 'complete' || season.year === NRL_LAST_YEAR) return [];
  return nrlSeasonPlan(season.year + 1).clubs.filter(club => club.id !== season.clubId);
}

type NrlOffseasonOpportunity = { clubId: string; nextTarget: string } & (
  { reason: 'expansion' } | { reason: 'missed'; rank: number; missedBy: number }
);
type NrlOffseasonAppointment = Pick<NrlOffseasonOpportunity, 'clubId' | 'reason'>;
type NrlSummerJobChoice = { clubId: string; round: number };
type NrlSummerApplication = NrlSummerJobChoice & { replaced?: NrlSummerJobChoice };
type NrlSummerApplicationReceipt = NrlSummerApplication & { response: 'offered' | 'declined' | 'vacancy-closed' };
interface NrlLeagueRecruitmentDeal { playerId: string; playerName: string; clubId: string; annualSalary: number }
interface NrlFreeAgentSigning { playerId: string; playerName: string; role: NrlRole; annualSalary: number; endYear?: number }
export interface NrlOffseasonFreeAgentTarget { fromYear: number; clubId: string; playerId: string; years?: 1 | 2 }
export const NRL_SUMMER_FIRST_ROUND = 14;
export const nrlSummerLastRound = (year: number) => nrlRegularRounds(year) - 5;

export function nrlOffseasonOpportunities(state: NrlCareerState): NrlOffseasonOpportunity[] {
  const { season } = state;
  if (state.satOutSeason) return state.retired ? [] : seasonOutJobs(state, deriveSeasonOut(state));
  const clubs = nrlOffseasonClubs(state);
  if (!clubs.length) return [];
  const { year, results } = season;
  const { draw } = nrlSeasonPlan(year);
  let matchIndex = 0;
  const fullDraw = draw.every((round, index) => round.every(([homeId, awayId]) => {
    const result = results[matchIndex++];
    return result?.round === index + 1 && result.homeId === homeId && result.awayId === awayId;
  }));
  return nrlJobOpenings(year, state.history, clubs, season.championId, fullDraw ? nrlLadder(season).map(row => row.clubId) : []);
}

export function nrlCanLeaveClub(state: NrlCareerState, openings = nrlOffseasonOpportunities(state)): boolean {
  return !state.retired && !state.legacySeason && state.season.phase === 'complete'
    && Boolean(state.season.kickerId) && !judiciaryNeedsResponse(state.season)
    && openings.length > 0;
}

function nrlJobOpenings(year: number, history: readonly NrlCareerHistoryRow[], clubs: readonly NrlClub[], championId: string | null,
  ladder: readonly string[]): NrlOffseasonOpportunity[] {
  const current = nrlSeasonPlan(year).clubs;
  const available = new Set(clubs.map(club => club.id));
  const openings: NrlOffseasonOpportunity[] = clubs.filter(club => !current.some(known => known.id === club.id)).map(club => ({
    clubId: club.id, reason: 'expansion', nextTarget: nrlBoardBenchmark(year + 1, club.id)!.label,
  }));
  const misses = ladder.flatMap((clubId, index) => {
    if (!available.has(clubId) || clubId === championId) return [];
    const previousPlace = history.find(row => row.year === year - 1 && row.clubId === clubId)?.rank;
    const missedBy = index + 1 - nrlBoardBenchmark(year, clubId, previousPlace)!.targetRank;
    return missedBy > 0 ? [{ clubId, rank: index + 1, missedBy }] : [];
  });
  return [...openings, ...misses.sort((a, b) => b.missedBy - a.missedBy || a.rank - b.rank).slice(0, 2).map(row => ({
    ...row, reason: 'missed' as const, nextTarget: nrlBoardBenchmark(year + 1, row.clubId)!.label,
  }))];
}

function seasonOutJobs(state: NrlCareerState, { skipped, archive }: ReturnType<typeof deriveSeasonOut>) {
  return nrlJobOpenings(skipped.year, state.history, nrlSeasonPlan(skipped.year + 1).clubs, skipped.championId, archive.ladder);
}

export function nrlSeasonOut(state: NrlCareerState) {
  if (!state.satOutSeason) return null;
  const season = deriveSeasonOut(state);
  return { ...season.archive, year: season.skipped.year, championId: season.skipped.championId!,
    vacancies: state.retired ? [] : seasonOutJobs(state, season) };
}

export function nrlProjectedSummerOpenings({ season, history, retired, legacySeason }: NrlCareerState): NrlOffseasonOpportunity[] {
  if (retired || legacySeason || !season.kickerId || season.year === NRL_LAST_YEAR || season.phase !== 'regular'
    || season.round < NRL_SUMMER_FIRST_ROUND || season.round > nrlSummerLastRound(season.year)) return [];
  const clubs = nrlSeasonPlan(season.year + 1).clubs.filter(club => club.id !== season.clubId);
  return nrlJobOpenings(season.year, history, clubs, season.championId, nrlLadder(season).map(row => row.clubId));
}

export function nrlCaretakerOpenings(state: NrlCareerState): NrlOffseasonOpportunity[] {
  const { season, finance } = state;
  if (!state.caretakerJobs || state.retired || state.outOfWork || state.legacySeason
    || season.caretaker || season.live || state.summerApplication || nrlSelectionPromise(state)?.status === 'pending'
    || (state.contractApproach?.destinationId && !state.contractApproach.outcome)
    || nrlAcademyReports(state).some(report => report.status === 'scouting' || report.status === 'ready')
    || finance.renewalHold || finance.boardRecruitment || finance.pathways
    || judiciaryNeedsResponse(season) || nrlJudiciaryBans(season).size) return [];
  const clubsPlaying = new Set(nrlRoundFixtures(season).flatMap(fixture => [fixture.homeId, fixture.awayId]));
  return nrlProjectedSummerOpenings(state).filter(job => job.reason === 'missed' && clubsPlaying.has(job.clubId));
}

function acceptCaretakerJob(state: NrlCareerState, action: Extract<NrlCareerAction, { type: 'acceptCaretakerJob' }>): NrlCareerState {
  const { season, players } = state;
  if (action.year !== season.year || action.clubId !== season.clubId || action.round !== season.round
    || !nrlCaretakerOpenings(state).some(job => job.clubId === action.destinationId)) return state;
  const clubId = action.destinationId;
  const { results, caretaker: _previous, ...former } = season;
  const { version, seed, year, phase, round, domesticScoringModel, halftimeInjuryCover, originStandDown } = season;
  const next = repairMatchday({
    version, seed, year, phase, round, clubId, domesticScoringModel, halftimeInjuryCover, originStandDown,
    results, caretaker: former, squad: squadAt(players, clubId, year).map(playerView),
    lineup: season.lineup, tactic: 'balanced', preparation: null, championId: null, injuryTracking: true,
    kickerId: season.kickerId, ...(season.judiciary && { judiciary: {} }),
  }, true);
  return {
    version: state.version, openingYear: state.openingYear, openingRoster: state.openingRoster, customClub: state.customClub,
    ...(state.importedFromFile && { importedFromFile: true as const }),
    season: next, players, history: state.history, finance: returningClubBook(state.history, clubId, year, round), legacySeason: false,
    caretakerJobs: true, caretakerDeparture: { clubId: season.clubId, ...nrlCoachingRecord(season), finance: nrlCareerFinance(state) },
    coachNamePool: state.coachNamePool,
    boardChallenge: state.boardChallenge, origin: state.origin, originHistory: state.originHistory, worldCup: state.worldCup,
    originClubCalendar: state.originClubCalendar, originClubRecovery: state.originClubRecovery,
    ...(state.leagueBook && { leagueBook: state.leagueBook }),
    ...(state.latestLeagueBook && { latestLeagueBook: state.latestLeagueBook }),
    ...(state.leagueBookFromYear && { leagueBookFromYear: state.leagueBookFromYear }),
  };
}

export function nrlSummerApplicationOpenings(state: NrlCareerState): NrlOffseasonOpportunity[] {
  const pending = state.summerApplication;
  if (pending?.replaced) return [];
  const openings = nrlProjectedSummerOpenings(state);
  return pending && openings.some(job => job.clubId === pending.clubId) ? [] : openings;
}

export const NRL_FAST_FORWARD_ROUNDS = 4;
export type NrlFastForwardRequest = { year: number; clubId: string; round: number; through: number };
export type NrlFastForwardStop = 'injury' | 'lineup' | 'academy' | 'development' | 'applications' | 'finals' | 'judiciary'
  | 'contract-approach' | 'contract-deadline' | 'origin-stand-down' | 'origin-recovery';

export function runNrlFastForward(initial: NrlCareerState, request: NrlFastForwardRequest): {
  state: NrlCareerState; stop: NrlFastForwardStop | null;
} {
  const { year, clubId, round, phase, live } = initial.season;
  if (initial.retired || live || phase !== 'regular' || request.year !== year || request.clubId !== clubId
    || request.round !== round || !intIn(request.through, round + 1, Math.min(round + NRL_FAST_FORWARD_ROUNDS - 1, nrlRegularRounds(year)))) {
    return { state: initial, stop: null };
  }
  let state = initial;
  while (state.season.round <= request.through) {
    const { season } = state;
    if (judiciaryNeedsResponse(season)) return { state, stop: 'judiciary' };
    const listing = state.contractApproach;
    if (listing?.destinationId && !listing.outcome && season.round === listing.listedRound + CONTRACT_APPROACH_ROUNDS) {
      return { state, stop: 'contract-deadline' };
    }
    if ((season.round === nrlSummerLastRound(year) || (state !== initial && season.round === NRL_SUMMER_FIRST_ROUND))
      && nrlSummerApplicationOpenings(state).length) {
      return { state, stop: 'applications' };
    }
    if (nrlNextRound(season).clubMatch) {
      const unavailable = nrlUnavailable(season);
      const named = [...Object.values(season.lineup), ...nrlBench(season)];
      if (new Set(named).size !== NRL_ROLES.length + NRL_BENCH_SIZE || named.some(id => unavailable.has(id))) {
        return { state, stop: 'lineup' };
      }
    }
    const next = advanceCareer(state, { type: 'advance' });
    const standDown = next.season.originStandDown?.at(-1);
    if (standDown?.round === next.season.round && next.season.round !== season.round) {
      const fixture = nrlNextRound(next.season).clubMatch;
      if (fixture && (standDown.clubs[fixture.homeId] || standDown.clubs[fixture.awayId])) return { state: next, stop: 'origin-stand-down' };
    }
    if (next !== state && nrlOriginRestOptions(next).length) return { state: next, stop: 'origin-recovery' };
    if (judiciaryNeedsResponse(next.season)) return { state: next, stop: 'judiciary' };
    if (!state.contractApproach?.destinationId && next.contractApproach?.destinationId) return { state: next, stop: 'contract-approach' };
    if (next.season.results.slice(season.results.length).some(result => result.injury)) return { state: next, stop: 'injury' };
    if (state.academy?.some(report => !reportReady(season, report) && reportReady(next.season, report))) {
      return { state: next, stop: 'academy' };
    }
    if ((state.positionTraining && !next.positionTraining)
      || (state.finance.academyCrossTraining && academyCrossTrainingRemaining(season.round, state.finance.academyCrossTraining) === 1)
      || (nrlReserveGradeRemaining(season) === 1)
      || next.season.results.slice(season.results.length).some(result => result.individualSkillGain)
      || (state.finance.coachCourseRound !== undefined && nrlCoachCourseQuote(state).remaining === 1)) {
      return { state: next, stop: 'development' };
    }
    if (next.season.phase !== 'regular') return { state: next, stop: 'finals' };
    state = next;
  }
  return { state, stop: null };
}

function offseasonOffer(state: NrlCareerState, reason: NrlOffseasonOpportunity['reason']): boolean {
  return reason === 'expansion' || state.season.championId === state.season.clubId || nrlBoardTarget(state)?.result === 'met';
}

function settleSummerApplication(state: NrlCareerState, application: NrlSummerApplication): NrlSummerApplicationReceipt {
  const vacancy = nrlOffseasonOpportunities({ ...state, retired: undefined, satOutSeason: undefined }).find(job => job.clubId === application.clubId);
  return { ...application, response: vacancy ? offseasonOffer(state, vacancy.reason) ? 'offered' : 'declined' : 'vacancy-closed' };
}

export function nrlSummerApplication(state: NrlCareerState) {
  if (state.summerApplication) return { ...state.summerApplication, response: 'pending' as const };
  const receipt = state.history.at(-1);
  if (receipt?.year !== state.season.year || !receipt.summerApplication) return null;
  const application = receipt.summerApplication;
  const reason = nrlSeasonPlan(receipt.year).clubs.some(club => club.id === application.clubId) ? 'missed' as const : 'expansion' as const;
  return { ...application, reason };
}

function validSummerJobChoice(value: unknown, year: number, clubId: string): value is NrlSummerJobChoice {
  return year < NRL_LAST_YEAR && record(value)
    && intIn(value.round, NRL_SUMMER_FIRST_ROUND, nrlSummerLastRound(year))
    && value.clubId !== clubId && nrlSeasonPlan(year + 1).clubs.some(club => club.id === value.clubId);
}

function validSummerApplication(value: unknown, year: number, clubId: string): value is NrlSummerApplication {
  const replaced = record(value) ? value.replaced : undefined;
  return validSummerJobChoice(value, year, clubId) && (replaced === undefined || (
    validSummerJobChoice(replaced, year, clubId) && Object.keys(replaced).length === 2
    && replaced.round < value.round && replaced.clubId !== value.clubId
    && nrlSeasonPlan(year).clubs.some(club => club.id === replaced.clubId)));
}

function wasSummerOpening(state: NrlCareerState, { clubId, round }: NrlSummerJobChoice): boolean {
  const season: NrlManagerState = { ...state.season, round, phase: 'regular', championId: null,
    results: state.season.results.filter(match => match.round < round) };
  return nrlProjectedSummerOpenings({ ...state, season, retired: undefined }).some(job => job.clubId === clubId);
}

function validSummerApplicationPath(state: NrlCareerState, application: NrlSummerApplication): boolean {
  const { replaced, round } = application;
  return wasSummerOpening(state, application) && (!replaced || (
    wasSummerOpening(state, replaced) && !wasSummerOpening(state, { clubId: replaced.clubId, round })));
}

export function nrlOffseasonApplication(state: NrlCareerState) {
  const { offseasonApplication } = state;
  if (!offseasonApplication || state.legacySeason) return null;
  const opening = nrlOffseasonOpportunities(state).find(job => job.clubId === offseasonApplication);
  if (!opening) return null;
  const offered = offseasonOffer(state, opening.reason);
  return { ...opening, response: offered ? 'offered' as const : 'declined' as const };
}

function sponsorSecondYear({ year, finance }: Pick<NrlCareerHistoryRow, 'year' | 'finance'>): number | undefined {
  return finance?.sponsor?.offer === 'twoSeason' && !finance.sponsor.continued ? year + 1 : undefined;
}

function deferredSponsorCash(secondYear: number | undefined, openingYear: number): number {
  return secondYear !== undefined && secondYear < openingYear ? NRL_SPONSOR_OFFERS.twoSeason.secondYear : 0;
}

function historicalClubBook(receipt: NrlCareerHistoryRow, clubId: string): NrlCareerFinance | null | undefined {
  return receipt.clubId === clubId ? receipt.finance
    : receipt.caretaker?.former.clubId === clubId ? receipt.caretaker.former.finance : undefined;
}

function returningClubCash(history: readonly NrlCareerHistoryRow[], clubId: string, year: number): number {
  return history.reduce((cash, receipt) => {
    const finance = historicalClubBook(receipt, clubId);
    return finance ? finance.cash + deferredSponsorCash(sponsorSecondYear({ year: receipt.year, finance }), year) : cash;
  }, OPENING_CASH);
}

function returningClubBook(history: readonly NrlCareerHistoryRow[], clubId: string, year: number, round = 1): NrlCareerBook {
  const book = bookFrom(returningClubCash(history, clubId, year), round);
  const last = [...history].reverse().find(row => row.year < year && historicalClubBook(row, clubId));
  if (last && sponsorSecondYear({ year: last.year, finance: historicalClubBook(last, clubId) ?? null }) === year) {
    book.sponsor = { offer: 'twoSeason', continued: true };
  }
  return book;
}

export function nrlOfferAssistantQuote(state: NrlCareerState, destinationId: string) {
  const { season, finance, history } = state;
  if (state.retired || state.outOfWork || state.legacySeason || season.phase !== 'complete' || season.year === NRL_LAST_YEAR
    || !finance.coachHire || finance.coachHire.retained || finance.coachCourseRound === undefined) return null;
  const job = nrlOffseasonApplication(state) ?? nrlSummerApplication(state);
  if (job?.response !== 'offered' || job.clubId !== destinationId) return null;
  const current = nrlCoachQuote(state).current;
  if (!current || current.role === 'development') return null;
  const reservedWages = coachTermWages(1, lastRound(season.year + 1));
  const cash = returningClubCash(history, destinationId, season.year + 1);
  const reason = cash < reservedWages ? 'The new club needs enough cash to cover the season’s assistant wages.' : null;
  return { name: current.name, role: current.role, reservedWages, reason };
}

function offseasonSquads(state: NrlCareerState, allCpu = false, preferFreeAgents = false, nextClubId = state.season.clubId) {
  const { season } = state;
  const year = season.year + 1;
  const focusAffected = state.ratingReview?.focus?.length ?? 0;
  const coachDevelopment = state.finance.coachHire?.role === 'development'
    ? state.ratingReview?.assistant ?? [] : undefined;
  const release = state.academy?.find(report => report.released)?.player;
  const players = (release ? [...state.players, trainedAcademyPlayer(state, release)] : state.players).map(player => advancePlayer(player, year))
    .filter(player => player.contract || player.futureContract || player.age < RETIREMENT_AGE);
  const names = new Set(players.map(player => player.name));
  const priorClubs = new Set(nrlSeasonPlan(season.year).clubs.map(club => club.id));
  const expiring = state.players.filter(player => player.contract?.endYear === season.year
    && !player.futureContract && player.age + 1 < RETIREMENT_AGE).sort(byRating);
  const rivalRenewals = new Map<string, NrlContract>();
  for (const clubId of priorClubs) {
    if ((!allCpu && clubId === season.clubId) || clubId === nextClubId) continue;
    const signed = squadAt(players, clubId, year);
    for (const player of expiring) {
      if (player.contract?.clubId !== clubId || signed.some(row => row.role === player.role && row.rating >= player.rating)) continue;
      const contract = { clubId, startYear: year, endYear: year, salary: salaryRequest(player, year, true, 0) };
      if (contractCapacityRefusal(players, player, contract)) continue;
      rivalRenewals.set(player.id, contract);
      break;
    }
  }
  for (const club of nrlSeasonPlan(year).clubs) {
    if (!priorClubs.has(club.id)) players.push(...initialSquad(club, year, season.seed, names));
  }
  players.push(...newMarket(season.seed, year, names));
  const signings: NrlFreeAgentSigning[] = [];
  const fill = preferFreeAgents ? { exclude: state.finance.mutualRelease?.playerId, signings } : undefined;
  const renewed = players.map(player => {
    const contract = rivalRenewals.get(player.id);
    return contract ? { ...player, contract } : player;
  });
  const settled = completeSquads(renewed, season.seed, allCpu ? '' : season.clubId, year, names, fill);
  return { settled, focusAffected, coachDevelopment, signings, rivalRenewals };
}

function canStayForNextSeason(state: NrlCareerState): boolean {
  const { season, retired, legacySeason, outOfWork } = state;
  return !retired && !legacySeason && !outOfWork && Boolean(season.kickerId) && season.phase === 'complete'
    && season.year < NRL_LAST_YEAR && !judiciaryNeedsResponse(season) && nrlBoardChallengeStatus(state) !== 'must-move';
}

function incomingWithPrimaryRole(state: NrlCareerState, choice?: NrlPrimaryRoleChange): NrlCareerState {
  return choice ? { ...state, players: state.players.map(player => player.id === choice.playerId
    ? { ...player, role: choice.toRole, secondaryRole: choice.fromRole } : player) } : state;
}

export function nrlPrimaryRoleOptions(state: NrlCareerState) {
  if (!canStayForNextSeason(state)) return [];
  const { year, clubId, results } = state.season;
  const managed = results.filter(match => !match.finalsRound && match.playerScoring);
  const incoming = retentionPreparation(state);
  if (!incoming) return [];
  return nrlCareerSquad(state).flatMap(player => {
    const { contract, futureContract, role: fromRole, secondaryRole: toRole } = player;
    if (!contract || contract.endYear <= year || futureContract || !toRole || !nrlRetrainingRoles(toRole).includes(fromRole)) return [];
    const position = NRL_ROLES.indexOf(toRole);
    const starts = managed.filter(match => match.playerScoring!.starters[position] === player.id).length;
    if (starts < NRL_PRIMARY_ROLE_STARTS) return [];
    const choice = { fromYear: year, clubId, playerId: player.id, fromRole, toRole };
    const { players } = incomingWithPrimaryRole(incoming.state, choice);
    for (let contractYear = year + 1; contractYear <= contract.endYear; contractYear++) {
      const cap = capFor(players, clubId, contractYear);
      if (missingRoles(squadAt(players, clubId, contractYear)).length > cap.openSlots) return [];
    }
    return [{ player, starts, choice }];
  });
}

export function nrlRetentionPriority(state: NrlCareerState) {
  if (!canStayForNextSeason(state)) return null;
  const nextYear = state.season.year + 1;
  const options = nrlCareerSquad(state).slice().sort(byRating).flatMap(player => {
    if (player.contract?.endYear !== state.season.year || player.futureContract) return [];
    const entry = marketEntry(state, player);
    if (!entry || entry.kind !== 'renewal' || entry.startYear !== nextYear) return [];
    return [{ player, salary: entry.askingSalary, quote: checkContractOffer(state, entry, entry.askingSalary, 1) }];
  });
  const selected = options.find(row => row.player.id === state.retentionPriorityId);
  return { options, selected };
}

function retentionPreparation(state: NrlCareerState) {
  if (!state.retentionPriorityId) return { state, retained: undefined };
  const selected = nrlRetentionPriority(state)?.selected;
  if (!selected?.quote.ok) return null;
  const { player, quote: { contract } } = selected;
  const retained: NrlFreeAgentSigning = { playerId: player.id, playerName: player.name, role: player.role, annualSalary: contract.salary };
  return { state: { ...state, players: playersWithContract(state.players, player.id, contract) }, retained };
}

export function nrlOffseasonFreeAgentsAvailable(state: NrlCareerState): boolean {
  return canStayForNextSeason(state) && nrlCareerCap(state, state.season.year + 1).openSlots > 0;
}

export function nrlOffseasonLineupsAvailable(state: NrlCareerState): boolean {
  return Boolean(state.savedLineup || state.savedRotationLineup) && canStayForNextSeason(state);
}

export function nrlOffseasonFreeAgentPreview(state: NrlCareerState, primaryRole?: NrlPrimaryRoleChange, targetId?: string, years?: 1 | 2) {
  if (!nrlOffseasonFreeAgentsAvailable(state)) return null;
  const { year, clubId } = state.season;
  const incoming = retentionPreparation(state);
  if (!incoming) return null;
  const room = nrlCareerCap(incoming.state, year + 1);
  if (!room.openSlots) return { signings: [], academy: 0, available: room.available };
  const projected = incomingWithPrimaryRole(incoming.state, primaryRole);
  const { settled, signings } = offseasonSquads(projected, false, true);
  const target = targetId ? offseasonFreeAgentTargets(projected, settled, targetId)[0] : undefined;
  const contract = offseasonTargetContract(target, years);
  return { signings, academy: room.openSlots - signings.length - Number(Boolean(contract)),
    available: capFor(settled, clubId, year + 1).available - (contract ? contract.salary - room.minimumSalary : 0) };
}

function offseasonFreeAgentTargets(state: NrlCareerState, settled: NrlCareerPlayer[], playerId?: string) {
  const { clubId, year } = state.season;
  const startYear = year + 1;
  const squad = squadAt(settled, clubId, startYear);
  const academyPlaces = squad.filter(player => player.id.startsWith(`nrl-academy-${clubId}-${startYear}-`)).map(player => ({
    player, missingRole: missingRoles(squad.filter(row => row !== player))[0],
  }));
  if (!academyPlaces.length) return [];
  return settled.filter(player => !player.contract && !player.futureContract && (!playerId || player.id === playerId)
    && player.id !== state.finance.mutualRelease?.playerId).sort(byRating).flatMap(player => {
      const academy = academyPlaces.find(place => place.player.role === player.role)
        ?? academyPlaces.find(place => !place.missingRole);
      if (!academy) return [];
      const askingSalary = baseSalary(player.rating, startYear);
      const room = { ...state, players: settled.filter(row => row !== academy.player) };
      const quote = checkContractOffer(room, { player, startYear, askingSalary }, askingSalary, 1);
      if (quote.ok === false) return [];
      const endYear = startYear + 1;
      const salary = endYear > NRL_LAST_YEAR ? askingSalary : Math.max(askingSalary, nrlSeasonPlan(endYear).minimumSalary);
      const twoYear: NrlContractQuote = endYear > NRL_LAST_YEAR ? { ok: false, reason: 'The career ends before the second season.' }
        : checkContractOffer(room, { player, startYear, askingSalary }, salary, 2);
      const capped = twoYear.ok ? playersWithContract(room.players, player.id, twoYear.contract) : null;
      const twoYearCap = capped ? [capFor(capped, clubId, startYear), capFor(capped, clubId, endYear)] : undefined;
      return [{ player, contract: quote.contract, academyId: academy.player.id, twoYear, twoYearCap }];
    });
}

function offseasonTargetContract(target: ReturnType<typeof offseasonFreeAgentTargets>[number] | undefined, years?: 1 | 2) {
  if (!target) return undefined;
  return years === 2 ? target.twoYear.ok ? target.twoYear.contract : undefined : target.contract;
}

export function nrlOffseasonFreeAgentTargets(state: NrlCareerState, primaryRole?: NrlPrimaryRoleChange) {
  if (!nrlOffseasonFreeAgentsAvailable(state)) return [];
  const incoming = retentionPreparation(state);
  if (!incoming) return [];
  const projected = incomingWithPrimaryRole(incoming.state, primaryRole);
  const { settled } = offseasonSquads(projected, false, state.preferFreeAgents === true);
  return offseasonFreeAgentTargets(projected, settled);
}

function leagueRecruitmentAvailable({ season, retired, legacySeason }: NrlCareerState): boolean {
  return !retired && !legacySeason && Boolean(season.kickerId) && season.phase === 'complete' && season.year + 2 <= NRL_LAST_YEAR;
}

function leagueRecruitmentDeals(state: NrlCareerState, settled: NrlCareerPlayer[], nextClubId: string,
  rivalRenewals: ReadonlyMap<string, NrlContract>): NrlLeagueRecruitmentDeal[] {
  const { year, clubId } = state.season;
  const expiring = new Set(state.players.filter(player => player.contract?.endYear === year && !player.futureContract).map(player => player.id));
  return nrlSeasonPlan(year + 1).clubs.flatMap(club => {
    if (club.id === clubId || club.id === nextClubId) return [];
    const candidate = settled.filter(player => player.contract?.clubId === club.id && player.contract.startYear === year + 1
      && player.contract.endYear === year + 1 && expiring.has(player.id) && !rivalRenewals.has(player.id)).sort(byRating).find(player =>
        !contractCapacityRefusal(settled, player, { clubId: club.id, startYear: year + 2, endYear: year + 2, salary: player.contract!.salary }));
    return candidate ? [{ playerId: candidate.id, playerName: candidate.name, clubId: club.id, annualSalary: candidate.contract!.salary }] : [];
  });
}

export function nrlLeagueRecruitmentPreview(state: NrlCareerState, destinationId = state.season.clubId,
  preferFreeAgents = false, primaryRole?: NrlPrimaryRoleChange): NrlLeagueRecruitmentDeal[] | null {
  if (!leagueRecruitmentAvailable(state) || (destinationId !== state.season.clubId
    && !nrlOffseasonClubs(state).some(club => club.id === destinationId))) return null;
  const freeAgents = preferFreeAgents && destinationId === state.season.clubId && nrlOffseasonFreeAgentsAvailable(state);
  const incoming = destinationId === state.season.clubId ? retentionPreparation(state) : { state };
  if (!incoming) return [];
  const projected = incomingWithPrimaryRole(incoming.state, destinationId === state.season.clubId ? primaryRole : undefined);
  const { settled, rivalRenewals } = offseasonSquads(projected, false, freeAgents, destinationId);
  return leagueRecruitmentDeals(projected, settled, destinationId, rivalRenewals);
}

function offseasonWorld(state: NrlCareerState, nextClubId: string, allCpu = false, preferFreeAgents = false, selection?: NrlOffseasonFreeAgentTarget) {
  const { settled: projected, focusAffected, coachDevelopment, signings, rivalRenewals } = offseasonSquads(state, allCpu, preferFreeAgents, nextClubId);
  const target = selection ? offseasonFreeAgentTargets(state, projected, selection.playerId)[0] : undefined;
  const contract = offseasonTargetContract(target, selection?.years);
  const settled = target && contract ? projected.flatMap(player => player.id === target.academyId ? []
    : [player === target.player ? { ...player, contract } : player]) : projected;
  if (target && contract) {
    const { player } = target;
    signings.push({ playerId: player.id, playerName: player.name, role: player.role, annualSalary: contract.salary,
      ...(contract.endYear > contract.startYear && { endYear: contract.endYear }) });
  }
  const year = state.season.year + 1;
  const freeAgents = settled.filter(player => !player.contract && !player.futureContract).sort(byRating);
  const releasedId = state.finance.mutualRelease?.playerId;
  const graduateId = state.academy?.find(report => report.released)?.player.id;
  const pool = NRL_ROLES.flatMap(role => {
    const available = freeAgents.filter(player => player.role === role);
    const top = available.slice(0, MARKET_PER_ROLE);
    const released = releasedId && available.find(player => player.id === releasedId);
    const market = released && !top.includes(released) ? [...top.slice(0, MARKET_PER_ROLE - 1), released] : top;
    const graduate = graduateId && available.find(player => player.id === graduateId);
    return graduate && !market.includes(graduate) ? [...market, graduate] : market;
  });
  const deals = state.leagueRecruitment ? leagueRecruitmentDeals(state, settled, nextClubId, rivalRenewals) : null;
  const extensions = deals && new Set(deals.map(deal => deal.playerId));
  const contracted = settled.filter(player => player.contract || player.futureContract);
  const world = [...(extensions ? contracted.map(player => extensions.has(player.id)
    ? { ...player, contract: { ...player.contract!, endYear: year + 1 } } : player) : contracted), ...pool];
  return { world, focusAffected, coachDevelopment, deals, signings, targetSigned: Boolean(contract) };
}

function deriveSeasonOut(state: NrlCareerState, recordLeague = false) {
  const opening = offseasonWorld(state, '', true);
  const season = { ...state.season, clubId: '', year: state.season.year + 1 };
  const rosters = recordLeague && state.leagueBook ? new Map<number, NrlLeaguePlayer[]>() : null;
  let players = opening.world;
  const skipped = simulateNrlSeasonWithoutManager(season.year, season.seed, round => {
    rosters?.set(round, leaguePlayers(players, season.year));
    const strengths = averagesByClub(opponentRatings({ season, players }));
    const fixtures = nrlSeasonPlan(season.year).draw[round - 1];
    if (fixtures) {
      const played = new Set(fixtures.flat());
      const appearances = scheduledClubMatchCounts(season.year, round);
      players = players.map(player => {
        const club = player.contract?.clubId;
        const step = club && played.has(club) ? scheduledRatingStep(player, season.year, season.seed, appearances.get(club) ?? 0) : 0;
        return step ? { ...player, rating: player.rating + step } : player;
      });
    }
    return strengths;
  }, season.domesticScoringModel);
  const leagueLadder = archiveNrlLadder(skipped);
  const archive = { ladder: leagueLadder.map(([clubId]) => clubId), finals: archiveNrlFinals(skipped), leagueLadder };
  let leagueBook = rosters && createNrlLeagueBook(skipped.year, rosters.get(1)!);
  if (leagueBook && rosters) {
    const resultsByRound = new Map<number, NrlMatchResult[]>();
    for (const match of skipped.results) {
      const matches = resultsByRound.get(match.round) ?? [];
      matches.push(match);
      resultsByRound.set(match.round, matches);
    }
    for (const [round, matches] of resultsByRound) {
      leagueBook = appendNrlLeagueMatches(leagueBook, skipped, rosters.get(round)!, matches);
    }
  }
  return { opening, skipped, players, archive, leagueBook };
}

function rolloverCareer(state: NrlCareerState, move?: { fromYear: number; clubId: string },
  appointment?: NrlOffseasonAppointment & { bringAssistant?: true },
  seasonOut?: ReturnType<typeof deriveSeasonOut>, preferFreeAgents = false, primaryRole?: NrlPrimaryRoleChange,
  freeAgentTarget?: NrlOffseasonFreeAgentTarget, academyCarry?: NrlCareerPlayer): NrlCareerState {
  const { season } = state;
  if (season.phase !== 'complete' || season.year === NRL_LAST_YEAR || judiciaryNeedsResponse(season)) return state;
  if (!move && nrlBoardChallengeStatus(state) === 'must-move') return state;
  if (move && (move.fromYear !== season.year || (!seasonOut && !nrlOffseasonClubs(state).some(club => club.id === move.clubId)))) return state;
  const incoming = move ? { state, retained: undefined } : retentionPreparation(state);
  if (!incoming) return state;
  const { developmentFocus, youthFocusRequiresAppearances: _youthFocusRule, ratingReview: _oldRatingReview, shortlist, savedLineup, savedRotationLineup, savedMatchPlans, positionTraining, offseasonApplication, leagueRecruitment, coachRetention, contractApproach,
    selectionPromise, outOfWork, satOutSeason, caretakerDeparture: _departure, preferFreeAgents: _freeAgentChoice, retentionPriorityId: _priority, ...career } = state;
  const year = season.year + (seasonOut ? 2 : 1);
  const clubId = move?.clubId ?? season.clubId;
  const opening = seasonOut?.opening ?? offseasonWorld(incomingWithPrimaryRole(incoming.state, primaryRole), clubId, false, preferFreeAgents,
    freeAgentTarget);
  if (freeAgentTarget && !opening.targetSigned) return state;
  const { focusAffected, coachDevelopment, deals, signings } = opening;
  const { world } = seasonOut
    ? offseasonWorld({ ...state, season: seasonOut.skipped, players: seasonOut.players, finance: bookFrom(OPENING_CASH),
    developmentFocus: undefined, ratingReview: undefined, leagueRecruitment: undefined }, clubId, true)
    : opening;
  const squad = squadAt(world, clubId, year).sort(byRating);
  const lineup = { ...season.lineup };
  const byId = new Map(squad.map(player => [player.id, player]));
  const trained = move ? [] : NRL_ROLES.filter(role => byId.get(lineup[role])?.secondaryRole === role);
  const selected = new Set(trained.map(role => lineup[role]));
  const uncovered: NrlRole[] = [];
  for (const role of NRL_ROLES) {
    if (trained.includes(role)) continue;
    const incumbent = move ? undefined : byId.get(lineup[role]);
    const natural = incumbent?.role === role && !selected.has(incumbent.id) ? incumbent
      : squad.find(player => player.role === role && !selected.has(player.id));
    if (!natural) {
      uncovered.push(role);
      continue;
    }
    lineup[role] = natural.id;
    selected.add(natural.id);
  }
  for (const role of uncovered) {
    const cover = squad.find(player => player.secondaryRole === role && !selected.has(player.id))
      ?? squad.find(player => !selected.has(player.id))!;
    lineup[role] = cover.id;
    selected.add(cover.id);
  }
  const { reserveGrade, judiciary, captainId, viceCaptainId, backupKickerId, physio: _physio, caretaker: _caretaker, originStandDown: _originCamp, ...lastSeason } = season;
  const returningBackup = !move && backupKickerId && squad.some(player => player.id === backupKickerId) ? backupKickerId : undefined;
  const returningKicker = !move && [season.kickerId, returningBackup]
    .find(id => id !== undefined && Object.values(lineup).includes(id));
  const outstanding = !move && judiciary ? [...nrlJudiciaryBans(season)].find(([id]) => squad.some(player => player.id === id)) : undefined;
  const carried = outstanding && { playerId: outstanding[0], matches: outstanding[1] };
  const retainedCaptain = !move && captainId && squad.some(player => player.id === captainId);
  const nextSeason: NrlManagerState = {
    ...lastSeason, clubId, year, round: 1, phase: 'regular', championId: null,
    results: [], squad: squad.map(playerView), lineup, preparation: null, injuryTracking: true,
    ...(move ? { bench: undefined, tactic: 'balanced' } : {}),
    kickerId: returningKicker || lineup.Halfback,
    ...(returningBackup && { backupKickerId: returningBackup }),
    ...(judiciary && { judiciary: carried ? { carried } : {} }),
    ...(retainedCaptain && { captainId }),
    ...(retainedCaptain && viceCaptainId && squad.some(player => player.id === viceCaptainId) && { viceCaptainId }),
  };
  const playerSeasons = archiveNrlPlayerSeasons(season);
  const review = nrlJudiciaryCase(season);
  const coachHire = state.finance.coachHire && ((!move && coachRetention) || appointment?.bringAssistant)
    ? { role: state.finance.coachHire.role, round: 1, paidRounds: 0, retained: true as const,
      ...(state.finance.coachCourseRound !== undefined && { qualified: true as const }) } : undefined;
  const history = state.history.map(row => row.year === season.year ? {
    ...row, finals: archiveNrlFinals(season), leagueLadder: archiveNrlLadder(season),
    ...((state.finance.supporterAttendance || state.finance.ticketReview) && { attendanceForm: season.results.filter(match => !match.finalsRound
      && (match.homeId === season.clubId || match.awayId === season.clubId)).map(match => clubResult(match, season.clubId)).join('') }),
    ...(playerSeasons && { playerSeasons }),
    ...(developmentFocus ? { development: { focus: developmentFocus, affected: focusAffected } } : {}),
    ...(coachDevelopment ? { coachDevelopment } : {}),
    ...(appointment ? { appointment: { clubId: appointment.clubId, reason: appointment.reason } } : {}),
    ...(outOfWork && move ? { rejoinedClubId: clubId } : {}),
    ...(seasonOut && { seasonOut: seasonOut.archive }),
    ...(deals && { leagueRecruitment: deals }),
    ...(signings.length > 0 && { freeAgentFill: signings }),
    ...(incoming.retained && { retainedPlayer: incoming.retained }),
    ...(academyCarry && { academyCarry: { version: 1 as const, player: academyCarry } }),
    ...(coachHire && { coachRetained: true as const }),
    ...(review && { judiciary: { case: review, matchesAfter: nrlJudiciaryMatchesAfter(season, review.round) } }),
    ...(carried && { judiciaryCarry: carried }),
  } : row);
  const finance = returningClubBook(history, clubId, year);
  const next = {
    ...career, players: world, history, legacySeason: false, academy: undefined,
    finance: coachHire ? { ...finance, coachHire } : finance,
    season: carried ? repairMatchday(nextSeason) : { ...nextSeason, bench: nrlBench(nextSeason) },
    leagueBook: createNrlLeagueBook(year, leaguePlayers(world, year)),
    ...(state.leagueBook ? { latestLeagueBook: seasonOut?.leagueBook ?? state.leagueBook } : { leagueBookFromYear: year }),
  };
  return move || !shortlist ? next : withShortlist(next, shortlist.filter(id => isRecruitmentTarget(next, id)));
}

function carrySavedLineup(season: NrlManagerState, saved: NrlSavedLineup): NrlSavedLineup {
  const { lineup, bench, kickerId } = repairMatchday({ ...season, lineup: saved.lineup, bench: saved.bench, kickerId: saved.kickerId });
  return { year: season.year, lineup, bench: bench!, kickerId: kickerId! };
}

export function nrlOffseasonLineupPreview(state: NrlCareerState, primaryRole?: NrlPrimaryRoleChange, freeAgentTarget?: NrlOffseasonFreeAgentTarget) {
  const { year, clubId } = state.season;
  const next = reduceNrlCareer(state, { type: 'startNextSeason', carryLineups: { fromYear: year, clubId }, primaryRole, freeAgentTarget });
  if (next === state) return [];
  return (['savedLineup', 'savedRotationLineup'] as const).flatMap(slot => {
    const before = state[slot], after = next[slot];
    return before && after ? [{ slot,
      starters: NRL_ROLES.filter(role => before.lineup[role] !== after.lineup[role]).length,
      reserves: before.bench.filter(id => !after.bench.includes(id)).length,
      kickerChanged: before.kickerId !== after.kickerId,
    }] : [];
  });
}

const worldCupAppointmentSeed = (seed: number) => hashLabel(`nrl-world-cup-appointment-v1|${seed}`);

export function nrlWorldCupAppointmentAvailable({ retired, outOfWork, legacySeason, worldCup, season }: NrlCareerState): boolean {
  return !retired && !outOfWork && !legacySeason && !worldCup && season.year === 2026 && season.phase === 'complete';
}

export function nrlOriginRestOptions({ originClubRecovery, retired, season }: NrlCareerState): NrlPlayer[] {
  if (!originClubRecovery || retired || season.live || judiciaryNeedsResponse(season)) return [];
  const returning = nrlClubOriginReturning(season);
  if (!returning.length) return [];
  const unavailable = nrlUnavailable({ ...season, originRestId: undefined });
  const available = season.squad.filter(player => !unavailable.has(player.id));
  return available.length > NRL_ROLES.length + NRL_BENCH_SIZE
    ? available.filter(player => returning.includes(player.id)) : [];
}

function applyOriginFitness(state: NrlCareerState, actual: Map<string, number>): NrlCareerState {
  if (!actual.size) return state;
  const adjust = <Player extends NrlPlayer>(player: Player): Player => {
    const fitness = actual.get(player.id);
    return fitness === undefined ? player : { ...player, fitness };
  };
  return { ...state, players: state.players.map(adjust), season: { ...state.season, squad: state.season.squad.map(adjust) } };
}

function applyOriginReturnLoad(state: NrlCareerState, playedRound: number): NrlCareerState {
  const { originClubRecovery, season, origin } = state;
  if (!originClubRecovery || !season.originStandDown || season.round <= playedRound) return state;
  const game = season.originStandDown.findIndex(camp => camp.round === playedRound);
  const players = season.originStandDown[game]?.clubs[season.clubId];
  if (!players) return state;
  const coachedLoad = origin?.year === season.year ? origin.matches[game]?.clubLoad?.players : undefined;
  const alreadyLoaded = new Set(coachedLoad?.map(([id]) => id));
  return applyOriginFitness(state, new Map(season.squad.filter(player => players.includes(player.id) && !alreadyLoaded.has(player.id))
    .map(player => [player.id, Math.max(0, player.fitness - NRL_ORIGIN_WORKLOAD)])));
}

export function nrlOriginWorkloadAvailable({ retired, outOfWork, legacySeason, season }: NrlCareerState): boolean {
  return !retired && !outOfWork && !legacySeason && !season.live && Boolean(season.kickerId)
    && Boolean(nrlRegularReturnFixture(season, 0, 0));
}

export function nrlOriginClubWorkload(state: NrlCareerState) {
  const { origin, season } = state;
  if (!origin?.clubWorkload || origin.year !== season.year || nrlOriginComplete(origin) || !nrlOriginWorkloadAvailable(state)) return [];
  const starters = new Set(Object.values(origin.selection.starters));
  const absent = nrlClubOriginAbsences(season);
  const camp = state.originClubRecovery ? season.originStandDown?.[origin.matches.length] : undefined;
  const alreadyLoaded = camp && camp.round < season.round ? camp.clubs[season.clubId] : undefined;
  return nrlCareerSquad(state).filter(player => starters.has(player.id) && player.fitness > 0 && !absent.includes(player.id)
    && !alreadyLoaded?.includes(player.id)).map(({ id, name, fitness }) => ({
    id, name, before: fitness, after: Math.max(0, fitness - NRL_ORIGIN_WORKLOAD),
  }));
}

function settleOriginClubWorkload(state: NrlCareerState, origin: NrlOriginSeries): NrlCareerState {
  const workload = nrlOriginClubWorkload(state);
  const { season } = state;
  const fixture = workload.length ? nrlRegularReturnFixture(season, 0, 0) : undefined;
  if (!fixture) return { ...state, origin };
  const players: [string, number][] = workload.map(({ id, before }) => [id, before]);
  const matches = origin.matches.slice();
  matches[matches.length - 1] = { ...matches[matches.length - 1], clubLoad: { clubId: season.clubId, round: fixture.round, players } };
  return applyOriginFitness({ ...state, origin: { ...origin, matches } }, new Map(workload.map(({ id, after }) => [id, after])));
}

export function reduceNrlCareer(state: NrlCareerState, action: NrlCareerAction): NrlCareerState {
  if (state.retired || (state.season.live && action.type !== 'finishLive' && action.type !== 'reachMinute60'
    && action.type !== 'finishMinute60' && action.type !== 'resolveCaptainChallenge' && action.type !== 'settleGoldenPoint')) return state;
  if (state.outOfWork && action.type !== 'acceptVacancy' && action.type !== 'retireCareer' && action.type !== 'simulateSeasonOut') return state;
  switch (action.type) {
    case 'acceptCaretakerJob': return acceptCaretakerJob(state, action);
    case 'resolveJudiciary': {
      const { season } = state;
      const review = nrlJudiciaryCase(season);
      if (!review || review.decision || action.year !== season.year || action.clubId !== season.clubId || action.caseRound !== review.round
        || (action.decision !== 'plea' && action.decision !== 'contest')) return state;
      const decided = { ...review, decision: action.decision, decidedRound: season.round,
        ...(season.phase === 'complete' && { settledAfterMatch: true as const }) };
      const next = { ...season, judiciary: { ...season.judiciary, case: decided } };
      return { ...state, season: nrlJudiciaryPenalty(season, decided) ? repairMatchday(next) : next };
    }
    case 'startWorldCupAppointment': {
      if (!nrlWorldCupAppointmentAvailable(state) || !isNrlWorldCupNation(action.nation)) return state;
      return { ...state, worldCup: createNrlWorldCup(worldCupAppointmentSeed(state.season.seed), action.nation) };
    }
    case 'playWorldCupAppointment': {
      const { previous, next } = action;
      if (!state.worldCup || state.worldCup !== previous || !isNrlWorldCupRun(next)
        || next.version !== previous.version || next.seed !== previous.seed || next.nation !== previous.nation
        || next.tactics.length !== previous.tactics.length + 1
        || !previous.tactics.every((tactic, index) => {
          const before = previous.lineups?.[index + 1], after = next.lineups?.[index + 1];
          return tactic === next.tactics[index] && before?.swap === after?.swap
            && before?.target === after?.target && before?.firstReserve === after?.firstReserve;
        })) return state;
      return { ...state, worldCup: next };
    }
    case 'startOrigin': {
      const { origin, season } = state;
      if (action.year !== season.year || (action.fullPool !== undefined && action.fullPool !== true)
        || (action.clubWorkload !== undefined && (action.clubWorkload !== true || !nrlOriginWorkloadAvailable(state)))
        || (origin && (origin.year >= action.year || !nrlOriginComplete(origin)))) return state;
      const players = state.players.filter(player => contractIn(player, season.year));
      const { nominationId } = action;
      if (nominationId !== undefined && (nrlOriginEligibility(nominationId) !== action.side || !players.some(player =>
        player.id === nominationId && contractIn(player, season.year)?.clubId === season.clubId))) return state;
      const next = createNrlOriginSeries(players, season.year, action.side,
        nominationId === undefined ? undefined : { clubId: season.clubId, playerId: nominationId }, action.fullPool);
      if (!next) return state;
      const archived = origin && archiveNrlOrigin(origin);
      const series = action.clubWorkload ? { ...next, clubWorkload: true as const } : next;
      return archived ? { ...state, origin: series, originHistory: [...(state.originHistory ?? []), archived] } : { ...state, origin: series };
    }
    case 'selectOriginStarter':
    case 'selectOriginReserve':
    case 'setOriginTactic':
    case 'playOriginMatch': {
      const { origin } = state;
      if (!origin || action.year !== origin.year || action.side !== origin.side || action.game !== origin.matches.length + 1) return state;
      const next = action.type === 'selectOriginStarter' ? selectNrlOriginStarter(origin, action.role, action.playerId)
        : action.type === 'selectOriginReserve' ? selectNrlOriginReserve(origin, action.slot, action.playerId)
        : action.type === 'setOriginTactic' ? setNrlOriginTactic(origin, action.tactic)
        : playNrlOriginMatch(origin, state.season.seed, action.game);
      if (next === origin) return state;
      return action.type === 'playOriginMatch' ? settleOriginClubWorkload(state, next) : { ...state, origin: next };
    }
    case 'restOriginPlayer': {
      const { season } = state;
      const { year, clubId, round, playerId } = action;
      if (!state.originClubRecovery || year !== season.year || clubId !== season.clubId || round !== season.round
        || playerId === (season.originRestId ?? null)
        || (playerId !== null && !nrlOriginRestOptions(state).some(player => player.id === playerId))) return state;
      const matchday = { ...season };
      if (playerId === null) delete matchday.originRestId;
      else {
        matchday.originRestId = playerId;
        if (matchday.intensivePositionTrainingId === playerId) delete matchday.intensivePositionTrainingId;
      }
      return { ...state, season: repairMatchday(matchday) };
    }
    case 'setAttackPlan': {
      const { season } = state;
      if (action.year !== season.year || action.clubId !== season.clubId || action.round !== season.round) return state;
      if (action.attackPlan === 'standard') {
        if (!season.attackPlan) return state;
        const { attackPlan, ...standard } = season;
        return { ...state, season: standard };
      }
      if (action.attackPlan === season.attackPlan || !NRL_ATTACK_PLANS.includes(action.attackPlan) || state.legacySeason) return state;
      if (action.attackPlan === 'counter' ? !nrlCounterPlanPreview(state) : !planRivalRatings(season, opponentRatings(state))) return state;
      return { ...state, season: { ...season, attackPlan: action.attackPlan } };
    }
    case 'leaveClub': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || !nrlCanLeaveClub(state)) return state;
      const { coachRetention, offseasonApplication, preferFreeAgents, retentionPriorityId, ...career } = state;
      return { ...career, outOfWork: true };
    }
    case 'acceptVacancy': {
      const { year, clubId } = state.season;
      if (!state.outOfWork || action.year !== year || action.clubId !== clubId
        || (state.satOutSeason ? action.joinYear !== year + 2 : action.joinYear !== undefined)) return state;
      const seasonOut = state.satOutSeason ? deriveSeasonOut(state, true) : undefined;
      const vacancies = seasonOut ? seasonOutJobs(state, seasonOut) : nrlOffseasonOpportunities(state);
      return vacancies.some(job => job.clubId === action.destinationId)
        ? rolloverCareer(state, { fromYear: year, clubId: action.destinationId }, undefined, seasonOut) : state;
    }
    case 'simulateSeasonOut': {
      const { year, clubId } = state.season;
      if (!state.outOfWork || state.satOutSeason || year + 2 > NRL_LAST_YEAR || action.year !== year || action.clubId !== clubId) return state;
      return { ...state, satOutSeason: true };
    }
    case 'retireCareer': {
      const { phase, year, clubId } = state.season;
      if (phase !== 'complete' || action.year !== year || action.clubId !== clubId || judiciaryNeedsResponse(state.season)) return state;
      const { offseasonApplication, leagueRecruitment, coachRetention, contractApproach, preferFreeAgents, retentionPriorityId, ...career } = state;
      return { ...career, retired: true };
    }
    case 'setCoachRetention': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || typeof action.enabled !== 'boolean'
        || action.enabled === Boolean(state.coachRetention) || nrlCoachRetentionQuote(state).reason !== null) return state;
      if (action.enabled) return { ...state, coachRetention: true };
      const { coachRetention, ...career } = state;
      return career;
    }
    case 'startCoachCourse': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || nrlCoachCourseQuote(state).reason !== null) return state;
      return { ...state, finance: { ...state.finance, coachCourseRound: round } };
    }
    case 'reassignCoach': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || nrlCoachReassignmentQuote(state)?.reason !== null) return state;
      return { ...state, finance: { ...state.finance, coachReassignmentRound: round } };
    }
    case 'setOffseasonFreeAgents': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || typeof action.enabled !== 'boolean'
        || action.enabled === Boolean(state.preferFreeAgents) || !canStayForNextSeason(state)) return state;
      if (action.enabled) return nrlOffseasonFreeAgentsAvailable(state) ? { ...state, preferFreeAgents: true } : state;
      const { preferFreeAgents, ...career } = state;
      return career;
    }
    case 'setRetentionPriority': {
      const { year, clubId } = state.season;
      const { playerId } = action;
      if (action.year !== year || action.clubId !== clubId || !canStayForNextSeason(state)) return state;
      const { retentionPriorityId, ...career } = state;
      if (playerId === null) return retentionPriorityId === undefined ? state : career;
      if (playerId === retentionPriorityId || !nrlRetentionPriority(state)?.options.some(row => row.player.id === playerId && row.quote.ok)) return state;
      return { ...state, retentionPriorityId: playerId };
    }
    case 'setLeagueRecruitment': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || !leagueRecruitmentAvailable(state)
        || typeof action.enabled !== 'boolean' || action.enabled === Boolean(state.leagueRecruitment)) return state;
      if (action.enabled) return { ...state, leagueRecruitment: true };
      const { leagueRecruitment, ...career } = state;
      return career;
    }
    case 'applyForOffseasonJob': {
      const { season, legacySeason, offseasonApplication } = state;
      if (legacySeason || offseasonApplication || nrlSummerApplication(state) || action.year !== season.year || action.clubId !== season.clubId
        || !nrlOffseasonOpportunities(state).some(job => job.clubId === action.destinationId)) return state;
      return { ...state, offseasonApplication: action.destinationId };
    }
    case 'applyForSummerJob': {
      const { season } = state;
      if (action.year !== season.year || action.clubId !== season.clubId || action.round !== season.round
        || !nrlSummerApplicationOpenings(state).some(job => job.clubId === action.destinationId)) return state;
      const pending = state.summerApplication;
      return { ...state, summerApplication: { clubId: action.destinationId, round: action.round,
        ...(pending && { replaced: { clubId: pending.clubId, round: pending.round } }) } };
    }
    case 'acceptOffseasonJob': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId) return state;
      const job = nrlOffseasonApplication(state) ?? nrlSummerApplication(state);
      if (job?.response !== 'offered' || action.destinationId !== job.clubId) return state;
      const { bringAssistant } = action;
      if (bringAssistant !== undefined
        && (bringAssistant !== true || nrlOfferAssistantQuote(state, job.clubId)?.reason !== null)) return state;
      return rolloverCareer(state, { fromYear: year, clubId: job.clubId }, { clubId: job.clubId, reason: job.reason, bringAssistant });
    }
    case 'startNextSeason': {
      const requested = action.academyCarry;
      if (requested !== undefined && (!requested || action.move || requested.fromYear !== state.season.year
        || requested.clubId !== state.season.clubId)) return state;
      const academyCarry = requested && nrlAcademyCarryOptions(state).find(player => player.id === requested.playerId);
      if (requested && !academyCarry) return state;
      const primary = action.primaryRole;
      if (primary !== undefined && (!primary || action.move || !nrlPrimaryRoleOptions(state).some(({ choice }) =>
        primary.fromYear === choice.fromYear && primary.clubId === choice.clubId && primary.playerId === choice.playerId
        && primary.fromRole === choice.fromRole && primary.toRole === choice.toRole))) return state;
      const option = action.freeAgents;
      if (option !== undefined && (action.move || option?.fromYear !== state.season.year || option?.clubId !== state.season.clubId
        || !nrlOffseasonFreeAgentsAvailable(state))) return state;
      const target = action.freeAgentTarget;
      if (target !== undefined && (action.move || target?.fromYear !== state.season.year || target?.clubId !== state.season.clubId
        || typeof target?.playerId !== 'string' || !target.playerId || !nrlOffseasonFreeAgentsAvailable(state)
        || (target.years !== undefined && target.years !== 1 && target.years !== 2))) return state;
      const carry = action.carryLineups;
      if (carry !== undefined && (action.move || carry?.fromYear !== state.season.year || carry?.clubId !== state.season.clubId
        || !nrlOffseasonLineupsAvailable(state))) return state;
      const fill = option !== undefined || (!action.move && state.preferFreeAgents === true && nrlOffseasonFreeAgentsAvailable(state));
      const next = rolloverCareer(state, action.move, undefined, undefined, fill, primary, target, academyCarry);
      if (!carry || next === state) return next;
      return {
        ...next,
        ...(state.savedLineup && { savedLineup: carrySavedLineup(next.season, state.savedLineup) }),
        ...(state.savedRotationLineup && { savedRotationLineup: carrySavedLineup(next.season, state.savedRotationLineup) }),
        ...(state.savedMatchPlans && { savedMatchPlans: state.savedMatchPlans }),
      };
    }
    case 'upgradeMedical': {
      const { year, clubId, round, caretaker } = state.season;
      if ((caretaker || action.year !== undefined || action.clubId !== undefined || action.round !== undefined)
        && (action.year !== year || action.clubId !== clubId || action.round !== round)) return state;
      const { nextLevel, reason } = nrlMedicalUpgradeQuote(state);
      if (nextLevel === null || action.level !== nextLevel || reason !== null) return state;
      return { ...state, finance: addMedicalUpgrade(state.finance, { level: nextLevel, round: state.season.round }) };
    }
    case 'bookPhysio': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      const quote = nrlPhysioQuote(state, action.playerId);
      return quote.ok ? { ...state, season: { ...state.season, physio: quote.treatment },
        finance: { ...state.finance, physio: quote.treatment } } : state;
    }
    case 'upgradeAcademy': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round
        || nrlAcademyFacilityQuote(state).reason !== null) return state;
      return { ...state, finance: { ...state.finance, academyUpgradeRound: round } };
    }
    case 'upgradeConcessions': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || nrlConcessionsQuote(state).reason !== null) return state;
      return { ...state, finance: { ...state.finance, concessionsUpgradeRound: round } };
    }
    case 'bookAwayRecovery': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || nrlAwayRecoveryQuote(state)?.reason !== null) return state;
      return { ...state, finance: { ...state.finance, awayRecoveryRound: round } };
    }
    case 'hireCoach': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.round !== round || !isCoachRole(action.role)
        || ((state.season.caretaker || action.clubId !== undefined) && action.clubId !== clubId)
        || (action.role === 'development' && (action.clubId !== clubId || !state.season.kickerId || !canHireDevelopmentAssistant(year, clubId, round)))
        || coachHireRefusal(state, coachTermWages(round, lastRound(year))) !== null) return state;
      return { ...state, finance: { ...state.finance, coachHire: { role: action.role, round, paidRounds: 0 } } };
    }
    case 'setTicketTier': {
      const { year, round } = state.season;
      if (action.year !== year || action.round !== round || nrlTicketPricingRefusal(state) !== null) return state;
      const { ticketTier, ...finance } = state.finance;
      if (activeTicketTier(action.tier) && ticketTier !== action.tier) {
        return { ...state, finance: { ...state.finance, ticketTier: action.tier } };
      }
      return action.tier === 'standard' && ticketTier ? { ...state, finance } : state;
    }
    case 'reviewTicketTier': {
      const { year, clubId, round } = state.season;
      const { tier } = action;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || !nrlCanReviewTickets(state)
        || !isTicketTier(tier) || tier === nrlTicketTierAtRound(state.finance, round)) return state;
      return { ...state, finance: { ...state.finance, ticketReview: { round, tier } } };
    }
    case 'setSupporterAttendance': {
      const { year, clubId, round, phase } = state.season;
      if (action.year !== year || action.clubId !== clubId || round !== 1 || phase !== 'regular'
        || state.legacySeason || !state.season.kickerId || typeof action.enabled !== 'boolean') return state;
      const { supporterAttendance, ...standard } = state.finance;
      if (Boolean(supporterAttendance) === action.enabled) return state;
      return { ...state, finance: action.enabled ? { ...state.finance, supporterAttendance: true } : standard };
    }
    case 'signSponsor': {
      if (action.year !== state.season.year || action.clubId !== state.season.clubId
        || (action.offer === 'twoSeason' && (!state.season.kickerId || action.year === NRL_LAST_YEAR))
        || !isSponsorOffer(action.offer) || nrlSponsorRefusal(state) !== null) return state;
      return { ...state, finance: { ...state.finance, sponsor: { offer: action.offer } } };
    }
    case 'acceptBoardPathways': {
      const { year, clubId } = state.season;
      const brief = action.brief ?? 'broader';
      if (action.year !== year || action.clubId !== clubId || !nrlBoardPathwaysQuote(state).options.some(option => option.brief === brief)) return state;
      return { ...state, finance: { ...state.finance, pathways: brief === 'rotation' ? { brief } : {} } };
    }
    case 'acceptBoardRecruitment': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId) return state;
      if (!nrlBoardRecruitmentQuote(state).options.some(option => option.role === action.role)) return state;
      return { ...state, finance: { ...state.finance, boardRecruitment: { role: action.role } } };
    }
    case 'setDevelopmentFocus': {
      if (state.legacySeason || state.season.phase !== 'regular' || state.season.year === NRL_LAST_YEAR
        || state.ratingReview?.focus?.length || action.focus === state.developmentFocus) return state;
      const { developmentFocus, youthFocusRequiresAppearances: _youthFocusRule, ...balanced } = state;
      if (action.focus === 'youth') return {
        ...clearDevelopmentPriority(balanced), developmentFocus: 'youth', youthFocusRequiresAppearances: true,
      };
      if (action.focus === 'veterans') return { ...balanced, developmentFocus: 'veterans' };
      return action.focus === 'balanced' && developmentFocus ? balanced : state;
    }
    case 'setDevelopmentPriority': {
      const { year, clubId, round } = state.season;
      const { playerId } = action;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || playerId === state.developmentPriorityId) return state;
      if (playerId === null) return state.developmentPriorityId ? clearDevelopmentPriority(state) : state;
      return nrlDevelopmentPriorityOptions(state).some(row => row.id === playerId) ? { ...state, developmentPriorityId: playerId } : state;
    }
    case 'setShortlist': {
      const { playerId, saved, year } = action;
      const ids = state.shortlist ?? [];
      if (year !== state.season.year || ids.includes(playerId) === saved) return state;
      if (!saved) return withShortlist(state, ids.filter(id => id !== playerId));
      if (ids.length >= NRL_SHORTLIST_LIMIT || !isRecruitmentTarget(state, playerId)) return state;
      return withShortlist(state, [...ids, playerId]);
    }
    case 'startPositionTraining': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      const player = nrlPositionTrainingCandidates(state).find(candidate => candidate.id === action.playerId);
      if (!player || !nrlRetrainingRoles(player.role).includes(action.role)) return state;
      return { ...state, positionTraining: { playerId: player.id, role: action.role, startedRound: round } };
    }
    case 'cancelPositionTraining': {
      const { positionTraining, ...next } = state;
      const { season } = state;
      if (!positionTraining || season.phase !== 'regular' || action.year !== season.year || action.clubId !== season.clubId
        || action.playerId !== positionTraining.playerId || action.role !== positionTraining.role
        || action.startedRound !== positionTraining.startedRound || (season.live && season.intensivePositionTrainingId)) return state;
      if (season.intensivePositionTrainingId === undefined) return next;
      const { intensivePositionTrainingId: _cancelled, ...preparation } = season;
      return { ...next, season: preparation };
    }
    case 'runIntensiveBye': {
      const { season, positionTraining } = state;
      if (!positionTraining || action.year !== season.year || action.clubId !== season.clubId || action.round !== season.round
        || action.playerId !== positionTraining.playerId || action.startedRound !== positionTraining.startedRound || !nrlIntensiveBye(state)) return state;
      return advanceCareer({ ...state, positionTraining: { ...positionTraining, intensiveBye: season.round } },
        { type: 'advance' }, positionTraining.playerId);
    }
    case 'setIntensivePositionTraining': {
      const { season, positionTraining } = state;
      const { year, clubId, round, playerId, startedRound, enabled } = action;
      if (!positionTraining || year !== season.year || clubId !== season.clubId || round !== season.round || season.live
        || playerId !== positionTraining.playerId || startedRound !== positionTraining.startedRound || typeof enabled !== 'boolean') return state;
      const { intensivePositionTrainingId, ...preparation } = season;
      if (!enabled) return intensivePositionTrainingId === playerId ? { ...state, season: preparation } : state;
      return intensivePositionTrainingId === undefined && nrlIntensiveMatch(state)
        ? { ...state, season: { ...season, intensivePositionTrainingId: playerId } } : state;
    }
    case 'setIndividualSkillWork': {
      const { season } = state;
      const { year, clubId, round, playerId } = action;
      if (year !== season.year || clubId !== season.clubId || round !== season.round) return state;
      const { individualSkillWorkId, ...previous } = season;
      if (playerId === null) return individualSkillWorkId ? { ...state, season: previous } : state;
      if (playerId === individualSkillWorkId || !nrlIndividualSkillWorkOptions(state).some(player => player.id === playerId)) return state;
      const { individualRecoveryId: _recovery, ...practice } = previous;
      return { ...state, season: { ...practice, individualSkillWorkId: playerId } };
    }
    case 'startReserveGrade':
    case 'bookReserveCoach':
    case 'recallReserveGrade': {
      const { season } = state;
      const { year, clubId, round, reserveGrade } = season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      if (action.type === 'startReserveGrade') {
        const player = nrlReserveGradeCandidates(state).find(candidate => candidate.id === action.playerId);
        const { role } = action;
        if (!player || (role !== undefined && (player.secondaryRole || !nrlRetrainingRoles(player.role).includes(role)))) return state;
        const next = { ...season, reserveGrade: { playerId: player.id, startedRound: round, startingRating: player.rating, ...(role && { role }) } };
        return { ...state, season: season.individualRecoveryId === player.id || season.individualSkillWorkId === player.id ? repairMatchday(next) : next };
      }
      if (action.type === 'bookReserveCoach') {
        if (!reserveGrade || reserveGrade.playerId !== action.playerId || nrlReserveCoachQuote(state)?.reason !== null) return state;
        return { ...state, season: { ...season, reserveGrade: { ...reserveGrade, acceleratedRound: round } },
          finance: { ...state.finance, reserveCoachRound: round } };
      }
      if (!reserveGrade || reserveGrade.playerId !== action.playerId || !nrlReserveGradeRemaining(season)) return state;
      return { ...state, season: repairMatchday({ ...season, reserveGrade: { ...reserveGrade, recalledRound: round } }) };
    }
    case 'saveLineup': {
      const { season } = state;
      if (state.legacySeason || action.year !== season.year || action.clubId !== season.clubId) return state;
      const savedLineup = nrlMatchdaySelection(season);
      const field = action.slot === 'rotation' ? 'savedRotationLineup' : 'savedLineup';
      return savedLineup && JSON.stringify(savedLineup) !== JSON.stringify(state[field]) ? { ...state, [field]: savedLineup } : state;
    }
    case 'applySavedLineup': {
      const savedLineup = action.slot === 'rotation' ? state.savedRotationLineup : state.savedLineup;
      if (state.legacySeason || !savedLineup) return state;
      const preview = nrlSavedLineupPreview(state.season, savedLineup);
      return preview?.changed && preview.key === action.previewKey ? { ...state, season: preview.next } : state;
    }
    case 'saveMatchPlan':
    case 'applySavedMatchPlan': {
      const { season } = state;
      const { year, clubId, round, slot } = action;
      if (state.legacySeason || year !== season.year || clubId !== season.clubId || round !== season.round
        || (slot !== 'first' && slot !== 'rotation')) return state;
      if (action.type === 'applySavedMatchPlan') {
        const preview = nrlSavedMatchPlanPreview(state, slot);
        return preview?.available && preview.changed && preview.key === action.previewKey ? preview.next : state;
      }
      const selection = nrlMatchdaySelection(season);
      if (!selection) return state;
      const field = slot === 'first' ? 'savedLineup' : 'savedRotationLineup';
      const settings = { attackPlan: season.attackPlan ?? 'standard', kickingPlan: season.kickingPlan ?? 'mixed' } satisfies NrlSavedMatchPlan;
      const existing = state.savedMatchPlans?.[slot];
      if (existing?.attackPlan === settings.attackPlan && existing.kickingPlan === settings.kickingPlan
        && JSON.stringify(selection) === JSON.stringify(state[field])) return state;
      return { ...state, [field]: selection, savedMatchPlans: { ...state.savedMatchPlans, [slot]: settings } };
    }
    case 'scheduleRotation':
    case 'cancelRotation': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      if (action.type === 'cancelRotation') return clearScheduledRotation(state);
      const fixture = nrlScheduledRotationOptions(state).find(option => option.round === action.fixtureRound);
      const preset = state.savedRotationLineup;
      return fixture && preset ? { ...state, scheduledRotation: { fixture, preset } } : state;
    }
    case 'arrangeTakeover': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId) return state;
      const futureContract = nrlTakeoverOffers(state, action.playerId).find(offer => offer.clubId === action.destinationId);
      if (!futureContract) return state;
      return applyTakeover(state, action.playerId, futureContract);
    }
    case 'swapContracts': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId) return state;
      const pair = nrlContractSwapOptions(state, action.outgoingId, action.incomingId).find(row => row.incoming.id === action.incomingId);
      if (!pair) return state;
      return applyTakeover(applyTakeover(state, pair.outgoing.id, pair.toRivalClub), pair.incoming.id, pair.toOwnClub);
    }
    case 'takeOverRivalContract': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId) return state;
      const quote = nrlRivalTakeoverQuote(state, action.playerId);
      if (!quote.ok || quote.fee !== action.fee) return state;
      const source = state.players.find(player => player.id === action.playerId)!;
      const takeover = applyTakeover(state, source.id, quote.contract);
      const rivalTakeover = {
        playerId: source.id, playerName: source.name, sellerId: source.contract!.clubId,
        annualSalary: quote.contract.salary, endYear: quote.contract.endYear,
      };
      const finance = { ...state.finance, rivalTakeover };
      return { ...takeover, finance,
        history: state.history.map(row => row.year === year ? { ...row, finance: nrlCareerFinance({ finance }) } : row) };
    }
    case 'inviteContractApproach': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || action.permission !== true) return state;
      const player = nrlContractApproachCandidates(state).find(candidate => candidate.id === action.playerId);
      if (!player?.contract || contractApproachCoverRefusal(state, player, player.contract.endYear, 'inviting approaches')) return state;
      return { ...state, contractApproach: { playerId: player.id, listedRound: round, endYear: player.contract.endYear } };
    }
    case 'answerContractApproach': {
      const { year, clubId } = state.season;
      const reply = nrlContractApproach(state);
      if (action.year !== year || action.clubId !== clubId || !reply || reply.status !== 'offered'
        || action.playerId !== reply.playerId || action.listedRound !== reply.listedRound || action.destinationId !== reply.destinationId) return state;
      if (action.decision === 'decline') return { ...state, contractApproach: { ...state.contractApproach!, outcome: 'declined' } };
      if (action.decision !== 'accept' || !reply.contract) return state;
      return { ...applyTakeover(state, reply.playerId, reply.contract), contractApproach: { ...state.contractApproach!, outcome: 'accepted' } };
    }
    case 'agreeMutualRelease': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || !nrlMutualReleaseQuote(state, action.playerId).ok) return state;
      const player = state.players.find(candidate => candidate.id === action.playerId)!;
      const mutualRelease = { playerId: player.id, playerName: player.name, annualSalary: player.contract!.salary };
      const finance = { ...state.finance, mutualRelease };
      return { ...state, finance,
        players: state.players.map(candidate => candidate === player
          ? { ...player, contract: shortenedContract(player.contract!, year) } : candidate),
        history: state.history.map(row => row.year === year ? { ...row, finance: nrlCareerFinance({ finance }) } : row),
      };
    }
    case 'bookRenewalHold': {
      const { season } = state;
      if (action.year !== season.year || action.clubId !== season.clubId || action.round !== season.round) return state;
      const option = nrlRenewalHoldOptions(state).find(entry => entry.player.id === action.playerId);
      if (!option || option.askingSalary !== action.annualSalary) return state;
      const renewalHold = { playerId: option.player.id, playerName: option.player.name, bookedRound: season.round, annualSalary: option.askingSalary };
      return { ...state, finance: { ...state.finance, renewalHold } };
    }
    case 'exerciseRenewalHold': {
      const { season: { year, clubId, round }, finance: { renewalHold }, retentionPriorityId } = state;
      if (!renewalHold || renewalHold.playerId !== action.playerId || action.year !== year || action.clubId !== clubId || action.round !== round)
        return state;
      const quote = nrlRenewalHoldQuote(state);
      if (!quote.ok) return state;
      const finance = { ...state.finance, renewalHold: { ...renewalHold, exercisedRound: round } };
      const players = playersWithContract(state.players, renewalHold.playerId, quote.contract);
      const history = state.season.phase === 'complete' ? state.history.map(row =>
        row.year === year ? { ...row, finance: nrlCareerFinance({ finance }) } : row) : state.history;
      const { retentionPriorityId: _priority, ...career } = state;
      return { ...(retentionPriorityId === action.playerId ? career : state), finance, players, history };
    }
    case 'setDevelopedAllowance': {
      const { year, clubId } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.allowanceYear !== year + 1) return state;
      const quote = nrlDevelopedAllowanceQuote(state, action.playerId);
      return quote.ok ? { ...state, players: quote.players } : state;
    }
    case 'offerContract':
    case 'acceptCounteroffer': {
      const quote = action.type === 'offerContract'
        ? nrlContractOffer(state, action.playerId, action.salary, action.years)
        : nrlContractCounteroffer(state, action.playerId, action.offeredSalary);
      if (!quote.ok) return state;
      if (action.type === 'acceptCounteroffer' && (action.year !== state.season.year
        || action.contract.clubId !== quote.contract.clubId || action.contract.startYear !== quote.contract.startYear
        || action.contract.endYear !== quote.contract.endYear || action.contract.salary !== quote.contract.salary)) return state;
      const players = playersWithContract(state.players, action.playerId, quote.contract);
      const objective = state.finance.boardRecruitment;
      const { year, clubId, phase, round } = state.season;
      const player = objective && !objective.signed && phase === 'regular' && quote.contract.startYear === year + 1
        ? state.players.find(candidate => candidate.id === action.playerId && candidate.role === objective.role
          && candidate.contract?.clubId !== clubId && !candidate.id.startsWith(academyPrefix(state.season))) : undefined;
      const finance = player && objective ? {
        ...state.finance, boardRecruitment: { ...objective, signed: { id: player.id, name: player.name, round, salary: quote.contract.salary } },
      } : state.finance;
      const { retentionPriorityId, ...career } = state;
      const next = { ...(retentionPriorityId === action.playerId ? career : state), players, finance };
      return state.shortlist?.includes(action.playerId)
        ? withShortlist(next, state.shortlist.filter(id => id !== action.playerId))
        : next;
    }
    case 'makeSelectionPromise': {
      const { year, clubId, round } = state.season;
      const { mode, playerId } = action;
      if (action.year !== year || action.clubId !== clubId || action.round !== round || (mode !== undefined && mode !== 'starts')
        || !nrlSelectionPromiseCandidates(state, mode).some(player => player.id === playerId)) return state;
      return { ...state, selectionPromise: { playerId, startedRound: round, ...(mode && { mode }) } };
    }
    case 'endSelectionPromise': {
      const { season, selectionPromise } = state;
      const { year, clubId, round } = season;
      if (!selectionPromise || action.year !== year || action.clubId !== clubId || action.round !== round
        || action.playerId !== selectionPromise.playerId || action.startedRound !== selectionPromise.startedRound
        || nrlSelectionPromise(state)?.status !== 'pending') return state;
      return { ...state, selectionPromise: { ...selectionPromise, endedRound: round } };
    }
    case 'scoutAcademy':
      return nrlAcademyAvailableRoles(state).includes(action.role) ? scoutAcademy(state, action.role, action.priority) : state;
    case 'scoutAcademyParallel': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      const quote = nrlAcademyParallelQuote(state);
      if (quote.reason || !quote.roles.includes(action.role)) return state;
      const next = scoutAcademy(state, action.role, action.priority);
      return next === state ? state : { ...next, finance: { ...next.finance, academyParallelRound: round } };
    }
    case 'startAcademyCrossTraining': {
      const { year, clubId, round } = state.season;
      if (action.year !== year || action.clubId !== clubId || action.round !== round) return state;
      const quote = nrlAcademyCrossTrainingQuote(state, action.playerId);
      if (!quote || quote.reason || !quote.roles.includes(action.role)) return state;
      const player = state.academy!.find(report => report.player.id === action.playerId)!.player;
      const academyCrossTraining = { playerId: player.id, playerName: player.name, role: action.role, startedRound: round };
      return { ...state, finance: { ...state.finance, academyCrossTraining } };
    }
    case 'promoteAcademy': {
      const quote = nrlAcademyOffer(state, action.playerId);
      if (!quote.ok) return state;
      const report = state.academy?.find(candidate => candidate.player.id === action.playerId);
      const player = report ? trainedAcademyPlayer(state, report.player) : carriedAcademyPlayer(state)!;
      return { ...state, players: [...state.players, { ...player, futureContract: quote.contract }] };
    }
    case 'releaseAcademyProspect': {
      const { season, academy, players } = state;
      if (!academy || action.year !== season.year || action.clubId !== season.clubId || !nrlAcademyReleaseAvailable(state)) return state;
      const report = academy.find(entry => entry.player.id === action.playerId);
      if (!report || !reportReady(season, report) || players.some(player => player.id === action.playerId)) return state;
      return { ...state, academy: academy.map(entry => entry === report ? { ...entry, released: true } : entry) };
    }
    case 'advance':
    case 'finishLive':
    case 'finishMinute60':
    case 'resolveCaptainChallenge':
    case 'settleGoldenPoint':
      return advanceCareer(state, action);
    default: {
      if (action.type === 'startLive' && judiciaryNeedsResponse(state.season)) return state;
      const match = (action.type === 'startLive' || action.type === 'reachMinute60') && state.season.kickerId
        ? careerMatchday(state, action.type === 'reachMinute60' ? action.attackPlan : undefined) : null;
      const season = reduceNrlSeason(state.season, action, match?.opponentStrength, {
        medicalReduction: nrlMedicalLevel(state) - 1, ...nrlCoachTactics(state.finance),
        planRivalRatings: match?.planRatings, awayRecovery: nrlAwayRecoveryBonus(state),
      });
      return season === state.season ? state : { ...state, season };
    }
  }
}

function validContract(value: unknown): value is NrlContract {
  if (!record(value) || typeof value.clubId !== 'string' || !intIn(value.startYear, 2026, NRL_LAST_YEAR)
    || !intIn(value.endYear, value.startYear, Math.min(NRL_LAST_YEAR, value.startYear + MAX_CONTRACT_YEARS - 1))) return false;
  const { startYear, endYear, developedAllowanceYears } = value;
  const { minimumSalary, cap } = nrlSeasonPlan(endYear);
  return intIn(value.salary, minimumSalary, cap) && nrlSeasonPlan(startYear).clubs.some(club => club.id === value.clubId)
    && (developedAllowanceYears === undefined || (Array.isArray(developedAllowanceYears) && developedAllowanceYears.length > 0
      && developedAllowanceYears.every((year, index) => intIn(year, startYear, endYear)
        && (index === 0 || year > developedAllowanceYears[index - 1]))));
}

function validPlayer(value: unknown, year: number): value is NrlCareerPlayer {
  if (!record(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name
    || !NRL_ROLES.includes(value.role as NrlRole) || !intIn(value.rating, 40, 98)
    || !intIn(value.fitness, 0, 100) || !intIn(value.age, 18, 50) || !intIn(value.potential, value.rating, 98)
    || (value.secondaryRole !== undefined && !nrlRetrainingRoles(value.role as NrlRole).includes(value.secondaryRole as NrlRole))) return false;
  const { contract, futureContract } = value;
  if (contract !== null && (!validContract(contract) || contract.startYear > year || contract.endYear < year)) return false;
  if (futureContract === null) return true;
  if (!validContract(futureContract) || futureContract.startYear <= year || futureContract.startYear > year + MAX_CONTRACT_YEARS) return false;
  return contract === null ? futureContract.startYear === year + 1
    : validContract(contract) && futureContract.startYear === contract.endYear + 1;
}

function validAcademyCarry(value: unknown, year: number, clubId: string, course?: NrlAcademyCrossTraining): boolean {
  if (!record(value) || Object.keys(value).length !== 2 || value.version !== 1 || !validPlayer(value.player, year)) return false;
  const { player } = value;
  const trained = course?.playerId === player.id ? course : undefined;
  return player.id === academyId({ year, clubId }, player.role) && player.contract === null && player.futureContract === null
    && player.fitness === 100 && intIn(player.age, 18, 21) && intIn(player.rating, 47, 68)
    && intIn(player.potential, player.rating + 4, 90)
    && player.secondaryRole === trained?.role && (!trained || trained.playerName === player.name)
    && Object.keys(player).length === 9 + Number(player.secondaryRole !== undefined);
}

function validMedicalUpgrades(value: unknown, fromRound: number, roundLimit: number): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length < 1 || value.length > 2) return false;
  let previousRound = fromRound;
  for (const purchase of value) {
    if (!record(purchase) || (purchase.level !== 2 && purchase.level !== 3)
      || !intIn(purchase.round, previousRound, roundLimit)) return false;
    previousRound = purchase.round;
  }
  return true;
}

function validBook(value: unknown, roundLimit: number, caretakerRound?: number): value is NrlCareerBook {
  if (!record(value) || !intIn(value.fromRound, 1, roundLimit)
    || (caretakerRound !== undefined && value.fromRound !== caretakerRound)) return false;
  const tracksStaffAndFacilities = caretakerRound !== undefined || value.fromRound === 1;
  return intIn(value.openingCash, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
    && [value.centralFunding, value.gateReceipts, value.wagesPaid, value.operatingCosts]
      .every(amount => intIn(amount, 0, Number.MAX_SAFE_INTEGER))
    && validMedicalUpgrades(value.medicalUpgrades, value.fromRound, roundLimit)
    && (value.physio === undefined || (tracksStaffAndFacilities && isNrlPhysioTreatment(value.physio, roundLimit)
      && value.physio.injuryRound >= value.fromRound))
    && (value.awayRecoveryRound === undefined || (tracksStaffAndFacilities && intIn(value.awayRecoveryRound, value.fromRound, roundLimit)))
    && (value.reserveCoachRound === undefined || (tracksStaffAndFacilities && intIn(value.reserveCoachRound, value.fromRound, roundLimit)))
    && (value.mutualRelease === undefined || (record(value.mutualRelease) && Object.keys(value.mutualRelease).length === 3
      && typeof value.mutualRelease.playerId === 'string' && Boolean(value.mutualRelease.playerId)
      && typeof value.mutualRelease.playerName === 'string' && Boolean(value.mutualRelease.playerName)
      && intIn(value.mutualRelease.annualSalary, 1, Number.MAX_SAFE_INTEGER)))
    && (value.renewalHold === undefined || (tracksStaffAndFacilities && record(value.renewalHold)
      && Object.keys(value.renewalHold).length === 4 + Number(value.renewalHold.exercisedRound !== undefined)
      && typeof value.renewalHold.playerId === 'string' && Boolean(value.renewalHold.playerId)
      && typeof value.renewalHold.playerName === 'string' && Boolean(value.renewalHold.playerName)
      && intIn(value.renewalHold.bookedRound, value.fromRound, roundLimit)
      && intIn(value.renewalHold.annualSalary, 1, Number.MAX_SAFE_INTEGER)
      && (value.renewalHold.exercisedRound === undefined
        || intIn(value.renewalHold.exercisedRound, value.renewalHold.bookedRound, roundLimit))))
    && (value.rivalTakeover === undefined || (tracksStaffAndFacilities && record(value.rivalTakeover)
      && Object.keys(value.rivalTakeover).length === 5 && typeof value.rivalTakeover.playerId === 'string'
      && !!value.rivalTakeover.playerId && typeof value.rivalTakeover.playerName === 'string' && !!value.rivalTakeover.playerName
      && typeof value.rivalTakeover.sellerId === 'string'
      && intIn(value.rivalTakeover.annualSalary, 1, Number.MAX_SAFE_INTEGER)
      && intIn(value.rivalTakeover.endYear, 2027, NRL_LAST_YEAR)))
    && (value.academyUpgradeRound === undefined || (tracksStaffAndFacilities && intIn(value.academyUpgradeRound, value.fromRound, roundLimit)))
    && (value.academyParallelRound === undefined || (tracksStaffAndFacilities && intIn(value.academyParallelRound, value.fromRound, roundLimit)))
    && (value.academyCrossTraining === undefined || (tracksStaffAndFacilities && record(value.academyCrossTraining)
      && Object.keys(value.academyCrossTraining).length === 4
      && typeof value.academyCrossTraining.playerId === 'string' && Boolean(value.academyCrossTraining.playerId)
      && typeof value.academyCrossTraining.playerName === 'string' && Boolean(value.academyCrossTraining.playerName)
      && NRL_ROLES.includes(value.academyCrossTraining.role as NrlRole)
      && intIn(value.academyCrossTraining.startedRound, Math.max(2, value.fromRound), roundLimit)))
    && (value.concessionsUpgradeRound === undefined || (tracksStaffAndFacilities && intIn(value.concessionsUpgradeRound, value.fromRound, roundLimit)))
    && (value.concessionReceipts === undefined || (tracksStaffAndFacilities
      && intIn(value.concessionReceipts, CONCESSIONS_HOME_INCOME, (roundLimit - 1) * CONCESSIONS_HOME_INCOME)
      && value.concessionReceipts % CONCESSIONS_HOME_INCOME === 0))
    && (value.coachCourseRound === undefined || (tracksStaffAndFacilities && intIn(value.coachCourseRound, value.fromRound, roundLimit)))
    && (value.coachReassignmentRound === undefined || (tracksStaffAndFacilities && intIn(value.coachReassignmentRound, value.fromRound, roundLimit)))
    && (value.pathways === undefined || (value.fromRound === 1 && record(value.pathways)
      && (value.pathways.brief === undefined || value.pathways.brief === 'rotation')
      && Object.keys(value.pathways).length === Number(value.pathways.brief !== undefined) + Number(value.pathways.earnedBy !== undefined)
      && (value.pathways.earnedBy === undefined || (Array.isArray(value.pathways.earnedBy)
        && value.pathways.earnedBy.length === nrlPathwaysTerms(value.pathways.brief === 'rotation' ? 'rotation' : undefined).players
        && value.pathways.earnedBy.every((id, index, ids) => typeof id === 'string' && Boolean(id) && (!index || ids[index - 1] < id))))))
    && (value.boardRecruitment === undefined || (value.fromRound === 1 && validBoardRecruitment(value.boardRecruitment, roundLimit)))
    && (value.ticketTier === undefined || (value.fromRound === 1 && activeTicketTier(value.ticketTier)))
    && (value.ticketReview === undefined || (tracksStaffAndFacilities && record(value.ticketReview)
      && Object.keys(value.ticketReview).length === 2 && intIn(value.ticketReview.round, Math.max(2, value.fromRound), roundLimit)
      && isTicketTier(value.ticketReview.tier) && value.ticketReview.tier !== (value.ticketTier ?? 'standard')))
    && (value.supporterAttendance === undefined || (value.fromRound === 1 && value.supporterAttendance === true))
    && (value.sponsor === undefined || (record(value.sponsor)
      && (value.fromRound === 1 || (caretakerRound !== undefined && value.sponsor.continued === true))
      && isSponsorOffer(value.sponsor.offer)
      && Object.keys(value.sponsor).length === 1 + Number(value.sponsor.bonusPaid !== undefined) + Number(value.sponsor.continued !== undefined)
      && (value.sponsor.continued === undefined || (value.sponsor.offer === 'twoSeason' && value.sponsor.continued === true))
      && (value.sponsor.bonusPaid === undefined || (value.sponsor.offer === 'finals' && value.sponsor.bonusPaid === true))))
    && (value.coachHire === undefined || (record(value.coachHire) && isCoachRole(value.coachHire.role)
      && intIn(value.coachHire.round, value.fromRound, roundLimit)
      && (value.coachHire.retained === undefined || (value.coachHire.retained === true && value.coachHire.round === 1))
      && (value.coachHire.qualified === undefined || (value.coachHire.qualified === true && value.coachHire.retained === true
        && value.coachHire.role !== 'development'))
      && intIn(value.coachHire.paidRounds, 0, roundLimit - value.coachHire.round + 1)));
}

function validBoardRecruitment(value: unknown, roundLimit: number): value is NrlBoardRecruitment {
  if (!record(value) || !NRL_ROLES.includes(value.role as NrlRole)
    || Object.keys(value).length !== 1 + Number(value.signed !== undefined) + Number(value.paid !== undefined)
    || (value.paid !== undefined && (value.paid !== true || value.signed === undefined))) return false;
  const { signed } = value;
  return signed === undefined || (record(signed) && Object.keys(signed).length === 4
    && typeof signed.id === 'string' && Boolean(signed.id) && typeof signed.name === 'string' && Boolean(signed.name)
    && intIn(signed.round, 1, roundLimit) && intIn(signed.salary, 1, Number.MAX_SAFE_INTEGER));
}

function validCoachingRecord(value: Record<string, unknown>, matches: number): boolean {
  return intIn(value.wins, 0, matches) && intIn(value.draws, 0, matches) && intIn(value.losses, 0, matches)
    && value.wins + value.draws + value.losses === matches;
}

function validCaretakerDeparture(value: unknown, round: number, year: number, clubId: string): value is NrlCaretakerDeparture {
  if (!record(value) || value.clubId !== clubId || !record(value.finance) || !validBook(value.finance, round)
    || value.finance.fromRound !== 1 || value.finance.sponsor?.bonusPaid
    || (value.finance.coachHire && value.finance.coachHire.paidRounds !== round - value.finance.coachHire.round)) return false;
  const settled = nrlCareerFinance({ finance: value.finance });
  const games = nrlSeasonPlan(year).draw.slice(0, round - 1).filter(fixtures => fixtures.some(pair => pair.includes(clubId))).length;
  return value.finance.cash === settled.cash && value.finance.profit === settled.profit && validCoachingRecord(value, games);
}

function validCaretakerReceipt(value: unknown, year: number, clubId: string): value is NrlCaretakerReceipt {
  if (!record(value)) return false;
  const { round, former, incoming } = value;
  if (!intIn(round, NRL_SUMMER_FIRST_ROUND, nrlSummerLastRound(year))
    || !record(former) || typeof former.clubId !== 'string' || former.clubId === clubId
    || !nrlSeasonPlan(year).clubs.some(club => club.id === former.clubId)
    || !validCaretakerDeparture(former, round, year, former.clubId) || !record(incoming)) return false;
  const games = nrlSeasonPlan(year).draw.slice(round - 1).filter(fixtures => fixtures.some(pair => pair.includes(clubId))).length;
  return validCoachingRecord(incoming, games);
}

function validReceipt(value: unknown, year: number): value is NrlCareerHistoryRow {
  if (!record(value) || value.year !== year) return false;
  const { clubs } = nrlSeasonPlan(year);
  if (typeof value.clubId !== 'string' || !clubs.some(club => club.id === value.clubId)
    || !intIn(value.rank, 1, clubs.length) || !clubs.some(club => club.id === value.championId)
    || !intIn(value.wins, 0, 24) || !intIn(value.draws, 0, 24) || !intIn(value.losses, 0, 24)
    || value.wins + value.draws + value.losses !== 24
    || (value.scoring !== undefined && !validNrlScoringArchive(value.scoring))) return false;
  if (value.caretaker !== undefined && (!validCaretakerReceipt(value.caretaker, year, value.clubId)
    || value.finance === null || value.scoring === undefined)) return false;
  const caretakerRound = (value.caretaker as NrlCaretakerReceipt | undefined)?.round;
  const scoring = value.scoring as NrlSeasonScoringTotal[] | undefined;
  const judiciary = value.judiciary;
  if (judiciary !== undefined && (!record(judiciary) || Object.keys(judiciary).length !== 2
    || judiciary.case === undefined || !isNrlJudiciary({ case: judiciary.case })
    || !intIn(judiciary.matchesAfter, 0, 28))) return false;
  if (value.judiciaryCarry !== undefined && (judiciary === undefined || !isNrlJudiciary({ carried: value.judiciaryCarry }))) return false;
  if (value.reserveGrade !== undefined) {
    const spell = value.reserveGrade;
    const coached = record(value.finance) && value.finance.reserveCoachRound !== undefined;
    const duration = NRL_RESERVE_GRADE_ROUNDS - Number(coached);
    if (!record(spell) || Object.keys(spell).length !== (spell.role === undefined ? 4 : 5)
      || typeof spell.playerId !== 'string' || typeof spell.playerName !== 'string' || !intIn(spell.rounds, 0, duration)
      || (spell.role !== undefined && (!NRL_ROLES.includes(spell.role as NrlRole) || spell.rounds !== duration))
      || spell.ratingGain !== Number(spell.rounds === duration && spell.role === undefined)) return false;
  }
  if (value.development !== undefined && (!record(value.development) || !activeDevelopmentFocus(value.development.focus)
    || !intIn(value.development.affected, 0, SQUAD_SIZE))) return false;
  if (value.appointment !== undefined) {
    const job = value.appointment;
    if (!record(job) || Object.keys(job).length !== 2 || value.finance === null || value.scoring === undefined
      || year === NRL_LAST_YEAR || !nrlSeasonPlan(year + 1).clubs.some(club => club.id === job.clubId)
      || job.clubId === value.clubId || job.reason !== (clubs.some(club => club.id === job.clubId) ? 'missed' : 'expansion')) return false;
  }
  const seasonOut = value.seasonOut;
  if (seasonOut !== undefined) {
    if (!record(seasonOut) || Object.keys(seasonOut).length !== (seasonOut.leagueLadder === undefined ? 2 : 3) || typeof value.rejoinedClubId !== 'string'
      || year + 2 > NRL_LAST_YEAR || !Array.isArray(seasonOut.ladder)) return false;
    const awayClubs = nrlSeasonPlan(year + 1).clubs;
    const finals = nrlArchivedFinals(seasonOut.finals, year + 1);
    if (seasonOut.ladder.length !== awayClubs.length || new Set(seasonOut.ladder).size !== awayClubs.length
      || !seasonOut.ladder.every(id => awayClubs.some(club => club.id === id))
      || !finals?.seeds.every((id, index) => id === (seasonOut.ladder as string[])[index])) return false;
    if (seasonOut.leagueLadder !== undefined) {
      const rows = nrlArchivedLadder(seasonOut.leagueLadder, year + 1);
      if (!rows?.every(({ clubId }, index) => clubId === (seasonOut.ladder as string[])[index])) return false;
    }
  }
  if (value.rejoinedClubId !== undefined && (value.appointment !== undefined || value.finance === null || value.scoring === undefined
    || year === NRL_LAST_YEAR || (!seasonOut && (value.rejoinedClubId === value.clubId || value.rejoinedClubId === value.championId))
    || !nrlSeasonPlan(year + (seasonOut ? 2 : 1)).clubs.some(club => club.id === value.rejoinedClubId))) return false;
  if (value.summerApplication !== undefined) {
    const application = value.summerApplication;
    if (!validSummerApplication(application, year, value.clubId) || Object.keys(application).length !== (application.replaced ? 4 : 3)
      || value.finance === null || value.scoring === undefined
      || !['offered', 'declined', 'vacancy-closed'].includes((application as NrlSummerApplicationReceipt).response)) return false;
  }
  if (value.leagueRecruitment !== undefined) {
    const deals = value.leagueRecruitment;
    if (year + 2 > NRL_LAST_YEAR || !Array.isArray(deals) || value.finance === null || value.scoring === undefined) return false;
    const next = nrlSeasonPlan(year + 1);
    if (deals.length >= next.clubs.length || new Set(deals.map(deal => deal?.clubId)).size !== deals.length
      || new Set(deals.map(deal => deal?.playerId)).size !== deals.length
      || !deals.every(deal => record(deal) && Object.keys(deal).length === 4
        && typeof deal.playerId === 'string' && Boolean(deal.playerId) && typeof deal.playerName === 'string' && Boolean(deal.playerName)
        && deal.clubId !== value.clubId && next.clubs.some(club => club.id === deal.clubId)
        && intIn(deal.annualSalary, next.minimumSalary, next.cap))) return false;
  }
  if (value.freeAgentFill !== undefined) {
    const signings = value.freeAgentFill;
    if (year === NRL_LAST_YEAR || value.finance === null || value.scoring === undefined || value.seasonOut !== undefined
      || !Array.isArray(signings) || !intIn(signings.length, 1, SQUAD_SIZE)
      || new Set(signings.map(row => row?.playerId)).size !== signings.length) return false;
    const next = nrlSeasonPlan(year + 1);
    if (!signings.every((row, index) => record(row) && Object.keys(row).length === 4 + Number(row.endYear !== undefined)
      && typeof row.playerId === 'string' && Boolean(row.playerId) && typeof row.playerName === 'string' && Boolean(row.playerName)
      && NRL_ROLES.includes(row.role as NrlRole) && intIn(row.annualSalary, next.minimumSalary, next.cap)
      && (row.endYear === undefined || (index === signings.length - 1 && row.endYear === year + 2 && row.endYear <= NRL_LAST_YEAR
        && intIn(row.annualSalary, nrlSeasonPlan(row.endYear).minimumSalary, nrlSeasonPlan(row.endYear).cap))))) return false;
  }
  if (value.retainedPlayer !== undefined) {
    const player = value.retainedPlayer;
    if (year === NRL_LAST_YEAR || value.finance === null || !scoring || !record(player) || Object.keys(player).length !== 4
      || typeof player.playerId !== 'string' || !player.playerId || typeof player.playerName !== 'string' || !player.playerName
      || !NRL_ROLES.includes(player.role as NrlRole)) return false;
    const next = nrlSeasonPlan(year + 1);
    if (!intIn(player.annualSalary, next.minimumSalary, next.cap)
      || (value.freeAgentFill as NrlFreeAgentSigning[] | undefined)?.some(signing => signing.playerId === player.playerId)) return false;
  }
  if (value.finals !== undefined) {
    const finals = nrlArchivedFinals(value.finals, year);
    if (!finals || finals.championId !== value.championId
      || finals.seeds.findIndex(id => id === value.clubId) !== (value.rank <= NRL_FINALS_SPOTS ? value.rank - 1 : -1)) return false;
    if (value.leagueLadder !== undefined) {
      const rows = nrlArchivedLadder(value.leagueLadder, year);
      const own = rows?.[value.rank - 1];
      if (!own || own.clubId !== value.clubId || own.wins !== value.wins || own.draws !== value.draws || own.losses !== value.losses
        || !finals.seeds.every((id, index) => id === rows[index].clubId)) return false;
    }
    if (value.playerSeasons !== undefined) {
      const matches = finals.matches.filter(match => match.homeId === value.clubId || match.awayId === value.clubId);
      const points = matches.reduce((sum, match) => sum + (match.homeId === value.clubId ? match.homeScore : match.awayScore), 0);
      const stint = (value.caretaker as NrlCaretakerReceipt | undefined)?.incoming;
      const regularMatches = stint ? stint.wins + stint.draws + stint.losses : 24;
      if (!scoring || !validNrlPlayerSeasonArchive(value.playerSeasons, scoring, matches.length, points, regularMatches)) return false;
    }
  } else if (value.playerSeasons !== undefined) {
    return false;
  }
  if (value.leagueLadder !== undefined && value.finals === undefined) return false;
  if (value.finance === null) return value.coachDevelopment === undefined && value.attendanceForm === undefined && value.academyCarry === undefined;
  if (!record(value.finance) || !validBook(value.finance, lastRound(year), caretakerRound)) return false;
  const finance = nrlCareerFinance({ finance: value.finance });
  if (value.academyCarry !== undefined && (year + 2 > NRL_LAST_YEAR || !scoring || !value.finals
    || value.seasonOut || value.appointment || value.rejoinedClubId
    || !validAcademyCarry(value.academyCarry, year, value.clubId, finance.academyCrossTraining))) return false;
  if (finance.ticketReview && (!scoring || finance.ticketReview.round !== nrlTicketReviewRound(year))) return false;
  if (finance.physio && (!scoring || finance.physio.round > nrlRegularRounds(year))) return false;
  if (finance.awayRecoveryRound !== undefined && (!scoring || !isAwayRound(year, value.clubId, finance.awayRecoveryRound))) return false;
  if (finance.reserveCoachRound !== undefined && (!scoring || value.reserveGrade === undefined
    || finance.reserveCoachRound > nrlRegularRounds(year) - 1)) return false;
  if (value.attendanceForm !== undefined
    && ((!finance.supporterAttendance && !finance.ticketReview) || typeof value.attendanceForm !== 'string'
      || !/^[WDL]{24}$/.test(value.attendanceForm) || !value.finals)) return false;
  if (finance.supporterAttendance && value.scoring === undefined) return false;
  if (!validCoachCourse(finance, year, lastRound(year)) || (finance.coachCourseRound !== undefined && value.scoring === undefined)) return false;
  if (!validCoachReassignment(finance, year, value.clubId, lastRound(year))
    || (finance.coachReassignmentRound !== undefined && value.scoring === undefined)) return false;
  if (finance.coachHire?.role === 'development'
    && (value.scoring === undefined || !canHireDevelopmentAssistant(year, value.clubId, finance.coachHire.round))) return false;
  if (value.coachDevelopment !== undefined) {
    const ids = value.coachDevelopment;
    const seasons = value.playerSeasons as NrlSeasonPlayerArchive | undefined;
    if (finance.coachHire?.role !== 'development' || !seasons || !Array.isArray(ids)
      || ids.length > NRL_DEVELOPMENT_ASSISTANT.players || new Set(ids).size !== ids.length
      || ids.some(id => typeof id !== 'string' || !seasons.some(row => row[0] === id
        && row[3] + row[4] >= NRL_DEVELOPMENT_ASSISTANT.appearances))) return false;
  }
  if (finance.academyUpgradeRound !== undefined && (year === NRL_LAST_YEAR || value.scoring === undefined)) return false;
  if (finance.academyParallelRound !== undefined && (year === NRL_LAST_YEAR || value.scoring === undefined)) return false;
  const course = finance.academyCrossTraining;
  if (course) {
    const prefix = academyPrefix({ year, clubId: value.clubId });
    const primary = NRL_ROLES.find((_, index) => course.playerId === prefix + index);
    if (year === NRL_LAST_YEAR || value.scoring === undefined || !primary || !nrlRetrainingRoles(primary).includes(course.role)
      || course.startedRound + ACADEMY_CROSS_TRAINING_ROUNDS - 1 > nrlRegularRounds(year)) return false;
  }
  if (finance.mutualRelease && (year === NRL_LAST_YEAR || value.scoring === undefined || finance.cash < 0
    || !intIn(finance.mutualRelease.annualSalary, nrlSeasonPlan(year + 1).minimumSalary, nrlSeasonPlan(year + 1).cap))) return false;
  const takeover = finance.rivalTakeover;
  if (takeover && (takeover.endYear <= year || value.scoring === undefined || finance.cash < 0
    || takeover.sellerId === value.clubId || !nrlSeasonPlan(year).clubs.some(club => club.id === takeover.sellerId)
    || !intIn(takeover.annualSalary, nrlSeasonPlan(takeover.endYear).minimumSalary, nrlSeasonPlan(takeover.endYear).cap))) return false;
  if (finance.renewalHold && (year === NRL_LAST_YEAR || value.scoring === undefined
    || finance.renewalHold.bookedRound > nrlRegularRounds(year)
    || !intIn(finance.renewalHold.annualSalary, nrlSeasonPlan(year + 1).minimumSalary, nrlSeasonPlan(year + 1).cap))) return false;
  if (finance.pathways && value.scoring === undefined) return false;
  if (finance.boardRecruitment) {
    const { signed, paid } = finance.boardRecruitment;
    if (year === NRL_LAST_YEAR || value.scoring === undefined || Boolean(paid) !== Boolean(signed)) return false;
    const nextPlan = nrlSeasonPlan(year + 1);
    if (signed && (signed.round > nrlRegularRounds(year) || !intIn(signed.salary, nextPlan.minimumSalary, nextPlan.cap)
      || signed.id.startsWith(academyPrefix({ clubId: value.clubId, year }))
      || (value.playerSeasons as NrlSeasonPlayerArchive | undefined)?.some(row => row[0] === signed.id))) return false;
  }
  if (finance.pathways && value.finals !== undefined) {
    const playerSeasons = value.playerSeasons as NrlSeasonPlayerArchive | undefined;
    const terms = nrlPathwaysTerms(finance.pathways.brief);
    if (!playerSeasons || finance.pathways.earnedBy?.some(id => !playerSeasons.some(row =>
      row[0] === id && row[3] + row[4] >= terms.appearances))) return false;
  }
  if (finance.coachHire && ((finance.fromRound !== 1 && caretakerRound === undefined)
    || finance.coachHire.paidRounds !== lastRound(year) - finance.coachHire.round + 1)) return false;
  if (value.coachRetained !== undefined && (value.coachRetained !== true || year >= NRL_LAST_YEAR
    || !finance.coachHire || finance.coachHire.retained || (value.appointment
      ? finance.coachCourseRound === undefined : finance.cash < coachTermWages(1, lastRound(year + 1))))) return false;
  if (finance.sponsor?.offer === 'finals' && Boolean(finance.sponsor.bonusPaid) !== (value.rank <= NRL_FINALS_SPOTS)) return false;
  if (finance.sponsor?.offer === 'twoSeason' && (!scoring || (!finance.sponsor.continued && year === NRL_LAST_YEAR))) return false;
  return value.finance.cash === finance.cash && value.finance.profit === finance.profit;
}

function booksMatch(a: NrlCareerBook, b: NrlCareerBook): boolean {
  const first = a.medicalUpgrades ?? [];
  const second = b.medicalUpgrades ?? [];
  return a.fromRound === b.fromRound && a.openingCash === b.openingCash
    && a.centralFunding === b.centralFunding && a.gateReceipts === b.gateReceipts
    && a.wagesPaid === b.wagesPaid && a.operatingCosts === b.operatingCosts
    && a.physio?.playerId === b.physio?.playerId && a.physio?.injuryRound === b.physio?.injuryRound && a.physio?.round === b.physio?.round
    && a.awayRecoveryRound === b.awayRecoveryRound
    && a.reserveCoachRound === b.reserveCoachRound
    && a.academyUpgradeRound === b.academyUpgradeRound
    && a.academyParallelRound === b.academyParallelRound
    && a.academyCrossTraining?.playerId === b.academyCrossTraining?.playerId
    && a.academyCrossTraining?.playerName === b.academyCrossTraining?.playerName
    && a.academyCrossTraining?.role === b.academyCrossTraining?.role
    && a.academyCrossTraining?.startedRound === b.academyCrossTraining?.startedRound
    && a.concessionsUpgradeRound === b.concessionsUpgradeRound && a.concessionReceipts === b.concessionReceipts
    && a.coachHire?.role === b.coachHire?.role && a.coachHire?.round === b.coachHire?.round
    && a.coachHire?.paidRounds === b.coachHire?.paidRounds && a.coachHire?.retained === b.coachHire?.retained
    && a.coachHire?.qualified === b.coachHire?.qualified && a.coachCourseRound === b.coachCourseRound
    && a.coachReassignmentRound === b.coachReassignmentRound
    && a.mutualRelease?.playerId === b.mutualRelease?.playerId && a.mutualRelease?.playerName === b.mutualRelease?.playerName
    && a.mutualRelease?.annualSalary === b.mutualRelease?.annualSalary
    && a.rivalTakeover?.playerId === b.rivalTakeover?.playerId && a.rivalTakeover?.playerName === b.rivalTakeover?.playerName
    && a.rivalTakeover?.sellerId === b.rivalTakeover?.sellerId && a.rivalTakeover?.annualSalary === b.rivalTakeover?.annualSalary
    && a.rivalTakeover?.endYear === b.rivalTakeover?.endYear
    && a.renewalHold?.playerId === b.renewalHold?.playerId && a.renewalHold?.playerName === b.renewalHold?.playerName
    && a.renewalHold?.bookedRound === b.renewalHold?.bookedRound && a.renewalHold?.annualSalary === b.renewalHold?.annualSalary
    && a.renewalHold?.exercisedRound === b.renewalHold?.exercisedRound
    && a.ticketTier === b.ticketTier
    && a.ticketReview?.round === b.ticketReview?.round && a.ticketReview?.tier === b.ticketReview?.tier
    && a.supporterAttendance === b.supporterAttendance
    && a.sponsor?.offer === b.sponsor?.offer && a.sponsor?.bonusPaid === b.sponsor?.bonusPaid && a.sponsor?.continued === b.sponsor?.continued
    && JSON.stringify(a.pathways) === JSON.stringify(b.pathways)
    && a.boardRecruitment?.role === b.boardRecruitment?.role && a.boardRecruitment?.paid === b.boardRecruitment?.paid
    && a.boardRecruitment?.signed?.id === b.boardRecruitment?.signed?.id
    && a.boardRecruitment?.signed?.name === b.boardRecruitment?.signed?.name
    && a.boardRecruitment?.signed?.round === b.boardRecruitment?.signed?.round
    && a.boardRecruitment?.signed?.salary === b.boardRecruitment?.signed?.salary
    && first.length === second.length && first.every((purchase, index) =>
      purchase.round === second[index].round && purchase.level === second[index].level);
}

function validCoachCourse(book: NrlCareerBook, year: number, through: number): boolean {
  const { coachCourseRound, coachHire } = book;
  return coachCourseRound === undefined || (year < NRL_LAST_YEAR && Boolean(coachHire && !coachHire.retained
    && coachHire.role !== 'development' && coachCourseRound >= coachHire.round && coachCourseRound <= through
    && coachCourseRound + COACH_COURSE_ROUNDS - 1 <= nrlRegularRounds(year)));
}

function validCoachReassignment(book: NrlCareerBook, year: number, clubId: string, through: number): boolean {
  const { coachHire, coachReassignmentRound: round } = book;
  return round === undefined || Boolean(coachHire && coachHire.role !== 'development'
    && intIn(round, coachHire.round, Math.min(through, nrlRegularRounds(year)))
    && nrlSeasonPlan(year).draw[round - 1].some(fixture => fixture.includes(clubId)));
}

function validArchivedAttendance({ year, clubId, finance, attendanceForm, finals, wins, draws }: NrlCareerHistoryRow): boolean {
  if (!finance?.supporterAttendance && !finance?.ticketReview) return attendanceForm === undefined;
  if (!attendanceForm || !finals) return false;
  const regular = [...attendanceForm] as NrlSupporterForm[];
  const archived = nrlArchivedFinals(finals, year);
  if (!archived || regular.filter(result => result === 'W').length !== wins || regular.filter(result => result === 'D').length !== draws) return false;
  const form: NrlSupporterForm[] = [];
  let gate = 0;
  const append = (fixture: NrlFixture, result: NrlSupporterForm) => {
    if (fixture.round >= finance.fromRound && hasHomeGate(fixture, clubId)) {
      const tier = nrlTicketTierAtRound(finance, fixture.round);
      gate += homeGateReceipt(fixture, result === 'W', tier, finance.supporterAttendance ? form : undefined);
    }
    form.push(result);
  };
  const { draw } = nrlSeasonPlan(year);
  for (const [index, fixtures] of draw.entries()) {
    const found = fixtures.find(pair => pair.includes(clubId));
    if (found) {
      const [homeId, awayId] = found;
      append({ homeId, awayId, round: index + 1 }, regular[form.length]);
    }
  }
  for (const match of archived.matches) {
    if (match.homeId === clubId || match.awayId === clubId) append(match, clubResult(match, clubId));
  }
  return gate === finance.gateReceipts;
}

function validWorld(state: NrlCareerState): boolean {
  const { year, clubId, squad } = state.season;
  if (new Set(state.players.map(player => player.id)).size !== state.players.length) return false;
  if (new Set(state.players.map(player => player.name)).size !== state.players.length) return false;
  const nominations = new Set<string>();
  for (const player of state.players) {
    for (const contract of [player.contract, player.futureContract]) {
      if (!contract?.developedAllowanceYears) continue;
      for (const nominatedYear of contract.developedAllowanceYears) {
        const key = `${contract.clubId}:${nominatedYear}`;
        if (nominatedYear > year + 1 || nominations.has(key) || !developedAtClub(state, player.id, contract.clubId, nominatedYear)) return false;
        nominations.add(key);
      }
    }
  }
  const named = state.players.filter(player => isNrlNamedPlayer(player.id));
  if (!state.openingRoster && named.length > 0) return false;
  const activeClubs = new Set(nrlSeasonPlan(year).clubs.map(club => club.id));
  if (state.openingRoster === 'matchday-2026' && (named.some(player => player.id.startsWith('nrl-real-perth-'))
    || year === 2026 && (named.length !== activeClubs.size * (NRL_ROLES.length + NRL_BENCH_SIZE)
      || [...activeClubs].some(id => named.filter(player => player.contract?.clubId === id).length !== NRL_ROLES.length + NRL_BENCH_SIZE)))) return false;
  if (state.openingRoster === 'perth-signings-2027' && (named.length > PERTH_SIGNINGS_COUNT
    || year === 2027 && (nrlOpeningClubId(state) !== 'bears' || named.length !== PERTH_SIGNINGS_COUNT
      || named.some(player => player.contract?.clubId !== 'bears')))) return false;
  if (state.players.some(player => player.futureContract && !activeClubs.has(player.futureContract.clubId))) return false;
  const matchesWorld = (clubId: string, squad: NrlPlayer[], current: boolean) => {
    const own = new Map(squadAt(state.players, clubId, year).map(player => [player.id, player]));
    return squad.length === SQUAD_SIZE && squad.every(player => {
      const stored = own.get(player.id);
      return stored && player.role === stored.role && player.name === stored.name
        && (!current || (player.rating === stored.rating && player.fitness === stored.fitness && player.secondaryRole === stored.secondaryRole));
    });
  };
  const former = state.season.caretaker;
  // The world can update ratings after a departure. The handover keeps the squad as it was then.
  if (!matchesWorld(clubId, squad, true) || (former && !matchesWorld(former.clubId, former.squad, former.round === state.season.round))) return false;

  const lastContractYear = state.players.reduce((latest, player) =>
    Math.max(latest, player.futureContract?.endYear ?? player.contract?.endYear ?? year), year);
  for (let contractYear = year; contractYear <= lastContractYear; contractYear++) {
    for (const club of nrlSeasonPlan(contractYear).clubs) {
      const cap = capFor(state.players, club.id, contractYear);
      if (cap.slots > SQUAD_SIZE || cap.available < 0 || (contractYear === year && cap.slots !== SQUAD_SIZE)
        || missingRoles(squadAt(state.players, club.id, contractYear)).length > cap.openSlots) return false;
    }
  }
  return true;
}

function validLeagueBooks(state: NrlCareerState): boolean {
  const { season, leagueBook, latestLeagueBook, leagueBookFromYear, openingYear, history } = state;
  const { year } = season;
  if (leagueBook === undefined) return latestLeagueBook === undefined && leagueBookFromYear === undefined;
  if (state.legacySeason || !validNrlActiveLeagueBook(leagueBook, season, leaguePlayers(state.players, year))) return false;
  if (leagueBookFromYear !== undefined && (!intIn(leagueBookFromYear, openingYear + 1, year)
    || !history.some(row => row.year === leagueBookFromYear - 1 || (row.year === leagueBookFromYear - 2 && row.seasonOut)))) return false;
  if (year === (leagueBookFromYear ?? openingYear)) return latestLeagueBook === undefined;
  const skipped = history.find(row => row.year === year - 2)?.seasonOut;
  if (skipped) return validNrlArchivedLeagueBook(latestLeagueBook, year - 1, skipped.finals, skipped.leagueLadder, () => '');
  const previous = history.find(row => row.year === year - 1);
  return Boolean(previous && validNrlArchivedLeagueBook(latestLeagueBook, year - 1, previous.finals, previous.leagueLadder,
    ({ round }) => previous.caretaker && round < previous.caretaker.round ? previous.caretaker.former.clubId : previous.clubId));
}

function validCurrentRenewalHold(state: NrlCareerState, hold: NrlRenewalHold): boolean {
  const { season, selectionPromise } = state;
  const { bookedRound, playerId, playerName, annualSalary, exercisedRound } = hold;
  const player = state.players.find(row => row.id === playerId);
  if (state.legacySeason || !season.kickerId || season.year === NRL_LAST_YEAR || !player || player.name !== playerName
    || !renewableExpiringDeal(season, player) || bookedRound > Math.min(season.round, nrlRegularRounds(season.year))) return false;
  if (exercisedRound !== undefined) {
    const deal = player.futureContract;
    if (exercisedRound > season.round || deal?.clubId !== season.clubId
      || deal.startYear !== season.year + 1 || deal.endYear !== deal.startYear || deal.salary !== annualSalary) return false;
  }
  const moves = season.results.reduce((sum, match) => match.round < bookedRound ? sum
    : sum + (match.ratingChanges?.find(([id]) => id === playerId)?.[1] ?? 0), 0);
  const spell = season.reserveGrade;
  const reservePoint = spell?.playerId === playerId && !spell.role && spell.recalledRound === undefined
    && nrlReserveGradeEnd(spell) > bookedRound && nrlReserveGradeEnd(spell) <= season.round;
  const atBooking = { ...player, rating: player.rating - moves - Number(reservePoint) };
  const terms = nrlSelectionPromiseTerms(selectionPromise?.mode);
  const promised = selectionPromise?.playerId === playerId && selectionPromise.startedRound < bookedRound
    && selectionPromiseProgress({ ...season, results: season.results.filter(match => match.round < bookedRound) }, selectionPromise)
      .appearances === terms.appearances;
  return annualSalary === salaryRequest(atBooking, season.year + 1, true, promised ? terms.discount : 0);
}

function validCareerBooks(state: NrlCareerState): boolean {
  const { season, history, finance, legacySeason, openingYear } = state;
  const complete = season.phase === 'complete';
  const played = complete ? season.round : season.round - 1;
  const finalRound = lastRound(season.year);
  if (finance.fromRound > played + 1 || (finance.fromRound !== (season.caretaker?.round ?? 1) && !legacySeason)
    || (legacySeason && (finance.ticketTier !== undefined || finance.ticketReview !== undefined || finance.sponsor !== undefined
      || finance.concessionsUpgradeRound !== undefined || finance.concessionReceipts !== undefined || finance.boardRecruitment !== undefined
      || finance.supporterAttendance !== undefined || finance.awayRecoveryRound !== undefined))) return false;
  if (finance.ticketReview && (!season.kickerId || finance.ticketReview.round !== nrlTicketReviewRound(season.year)
    || finance.ticketReview.round > season.round)) return false;
  const coach = finance.coachHire;
  const release = finance.mutualRelease;
  const incoming = finance.rivalTakeover;
  const physio = finance.physio;
  const hold = finance.renewalHold;
  if (hold && !validCurrentRenewalHold(state, hold)) return false;
  if (finance.reserveCoachRound !== season.reserveGrade?.acceleratedRound) return false;
  if (finance.awayRecoveryRound !== undefined && (!season.kickerId || finance.awayRecoveryRound > season.round
    || !isAwayRound(season.year, season.clubId, finance.awayRecoveryRound))) return false;
  if ((legacySeason && physio) || physio?.playerId !== season.physio?.playerId
    || physio?.injuryRound !== season.physio?.injuryRound || physio?.round !== season.physio?.round) return false;
  if (!validCoachCourse(finance, season.year, season.round)
    || (finance.coachCourseRound !== undefined && (legacySeason || !season.kickerId))) return false;
  if (!validCoachReassignment(finance, season.year, season.clubId, season.round)
    || (finance.coachReassignmentRound !== undefined && (legacySeason || !season.kickerId))) return false;
  if (release) {
    const player = state.players.find(candidate => candidate.id === release.playerId);
    if (legacySeason || !complete || !season.kickerId || season.year === NRL_LAST_YEAR || !player
      || player.name !== release.playerName || player.contract?.clubId !== season.clubId || player.contract.endYear !== season.year
      || player.contract.salary !== release.annualSalary || player.futureContract || player.age + 1 >= RETIREMENT_AGE
      || !nrlCareerSquad(state, season.year + 1).some(teammate => teammate.role === player.role)) return false;
  }
  if (incoming) {
    const player = state.players.find(candidate => candidate.id === incoming.playerId);
    const future = player?.futureContract;
    if (legacySeason || !complete || !season.kickerId || !player || player.name !== incoming.playerName
      || player.age + 1 >= RETIREMENT_AGE || player.contract?.clubId !== incoming.sellerId
      || player.contract.endYear !== season.year || player.contract.salary !== incoming.annualSalary
      || future?.clubId !== season.clubId || future.startYear !== season.year + 1
      || future.endYear !== incoming.endYear || future.salary !== incoming.annualSalary) return false;
  }
  if (coach) {
    if (legacySeason) return false;
    if (coach.role === 'development' && (!season.kickerId || !canHireDevelopmentAssistant(season.year, season.clubId, coach.round))) return false;
    if (coach.round > nrlRegularRounds(season.year) && nrlNextRound({
      ...season, round: coach.round, phase: 'finals', results: season.results.filter(match => match.round < coach.round),
    }).clubStatus === 'eliminated') return false;
  }
  const firstBook = { cash: OPENING_CASH, medicalLevel: 1, academyInstalled: false, concessionsInstalled: false,
    sponsorSecondYear: undefined as number | undefined };
  const clubs = new Map<string, typeof firstBook>();
  let calendarYear = openingYear;
  for (const [index, receipt] of history.entries()) {
    const year = calendarYear++;
    if (year > season.year || !validReceipt(receipt, year) || (receipt.finance === null && index !== 0)
      || (receipt.caretaker && !state.caretakerJobs)) return false;
    const next = history[index + 1];
    const nextClub = next
      ? next.caretaker?.former.clubId ?? next.clubId
      : season.caretaker?.clubId ?? season.clubId;
    if (receipt.caretaker) {
      const { former } = receipt.caretaker;
      const previous = clubs.get(former.clubId) ?? firstBook;
      if (former.finance.openingCash !== previous.cash + deferredSponsorCash(previous.sponsorSecondYear, year)
        || Boolean(former.finance.sponsor?.continued) !== (previous.sponsorSecondYear === year)
        || (year < season.year && Boolean(former.finance.coachHire?.retained) !== Boolean(history[index - 1]?.coachRetained))
        || (former.finance.medicalUpgrades ?? []).some((purchase, index) => purchase.level !== previous.medicalLevel + index + 1)
        || (previous.academyInstalled && former.finance.academyUpgradeRound !== undefined)
        || (previous.concessionsInstalled && former.finance.concessionsUpgradeRound !== undefined)) return false;
      clubs.set(former.clubId, { cash: former.finance.cash, medicalLevel: former.finance.medicalUpgrades?.at(-1)?.level ?? previous.medicalLevel,
        academyInstalled: previous.academyInstalled || former.finance.academyUpgradeRound !== undefined,
        concessionsInstalled: previous.concessionsInstalled || former.finance.concessionsUpgradeRound !== undefined,
        sponsorSecondYear: sponsorSecondYear({ year, finance: former.finance }) });
    }
    if (receipt.seasonOut) {
      ++calendarYear;
      if (calendarYear > season.year) return false;
      const { ladder, finals } = receipt.seasonOut;
      const awayYear = year + 1;
      const champion = nrlArchivedFinals(finals, awayYear)!.championId;
      if (!nrlJobOpenings(awayYear, [receipt], nrlSeasonPlan(calendarYear).clubs, champion, ladder)
        .some(job => job.clubId === receipt.rejoinedClubId)) return false;
    }
    if (receipt.rejoinedClubId !== undefined && (year === season.year || receipt.coachRetained
      || receipt.rejoinedClubId !== nextClub)) return false;
    const previous = clubs.get(receipt.clubId) ?? firstBook;
    if (receipt.finance && receipt.finance.openingCash !== previous.cash + deferredSponsorCash(previous.sponsorSecondYear, year)) return false;
    if (Boolean(receipt.finance?.sponsor?.continued) !== (previous.sponsorSecondYear === year)) return false;
    if (receipt.coachRetained) {
      const nextFinance = next ? next.caretaker?.former.finance ?? next.finance
        : state.caretakerDeparture?.finance ?? finance;
      const nextCoach = nextFinance?.coachHire;
      if (year === season.year || !nextCoach?.retained || nextCoach.role !== receipt.finance?.coachHire?.role
        || Boolean(nextCoach.qualified) !== (receipt.finance?.coachCourseRound !== undefined)) return false;
      const otherClub = clubs.get(nextClub) ?? firstBook;
      if (nextClub !== receipt.clubId && (receipt.appointment?.clubId !== nextClub || !nextCoach.qualified
        || otherClub.cash + deferredSponsorCash(otherClub.sponsorSecondYear, year + 1) < coachTermWages(1, lastRound(year + 1)))) return false;
    }
    if (receipt.judiciary) {
      const { case: review, matchesAfter } = receipt.judiciary;
      const finals = receipt.finals && nrlArchivedFinals(receipt.finals, year);
      const rounds = nrlSeasonPlan(year).draw.flatMap((fixtures, index) => index + 1 >= (receipt.caretaker?.round ?? 1)
        && fixtures.some(pair => pair.includes(receipt.clubId)) ? [index + 1] : []);
      for (const match of finals?.matches ?? []) {
        if (match.homeId === receipt.clubId || match.awayId === receipt.clubId) rounds.push(match.round);
      }
      if (!season.judiciary || year === season.year || !review.decision || !rounds.includes(review.round)
        || !intIn(review.decidedRound, Math.min(review.round + 1, lastRound(year)),
          rounds.find(round => round > review.round) ?? lastRound(year))
        || (review.settledAfterMatch && review.decidedRound !== lastRound(year))
        || matchesAfter !== rounds.filter(round => round > review.round).length
        || !receipt.playerSeasons?.some(row => row[0] === review.playerId && row[3] + row[4] + row[5] + row[6] > 0)) return false;
      const carry = receipt.judiciaryCarry;
      const incoming = nextClub;
      if (carry && (receipt.seasonOut || incoming !== receipt.clubId || carry.playerId !== review.playerId
        || carry.matches !== nrlJudiciaryPenalty({ ...season, year, clubId: receipt.clubId }, review) - matchesAfter)) return false;
    }
    if (receipt.finance?.coachHire?.retained && (!history[index - 1]?.coachRetained || history[index - 1].year !== year - 1)) return false;
    if (receipt.leagueRecruitment) {
      const incoming = nextClub;
      if (year === season.year || (!receipt.seasonOut && receipt.leagueRecruitment.some(deal => deal.clubId === incoming))) return false;
      if (year === season.year - (receipt.seasonOut ? 2 : 1) && receipt.leagueRecruitment.some(deal => {
        const player = state.players.find(candidate => candidate.id === deal.playerId);
        const contract = player?.contract;
        return !player || player.name !== deal.playerName || contract?.clubId !== deal.clubId
          || contract.startYear !== year + 1 || contract.endYear !== year + 2 || contract.salary !== deal.annualSalary;
      })) return false;
    }
    if (receipt.freeAgentFill) {
      const incoming = nextClub;
      if (year === season.year || incoming !== receipt.clubId) return false;
      if (year === season.year - 1 && receipt.freeAgentFill.some(signing => {
        const player = state.players.find(candidate => candidate.id === signing.playerId);
        const contract = player?.contract;
        if (!player || player.name !== signing.playerName || player.role !== signing.role || contract?.clubId !== incoming
          || contract.startYear !== year + 1 || contract.salary !== signing.annualSalary) return true;
        if (contract.endYear === (signing.endYear ?? year + 1)) return false;
        const moved = player.futureContract;
        return signing.endYear !== year + 2 || contract.endYear !== year + 1
          || (state.finance.mutualRelease?.playerId !== player.id && (!moved || moved.clubId === incoming
            || moved.startYear !== signing.endYear || moved.endYear !== signing.endYear || moved.salary !== signing.annualSalary));
      })) return false;
    }
    if (receipt.retainedPlayer) {
      const incoming = nextClub;
      if (year === season.year || receipt.seasonOut || incoming !== receipt.clubId) return false;
      if (year === season.year - 1) {
        const retained = receipt.retainedPlayer;
        const player = state.players.find(candidate => candidate.id === retained.playerId);
        const contract = player?.contract;
        if (!player || player.name !== retained.playerName || player.role !== retained.role || contract?.clubId !== incoming
          || contract.startYear !== year + 1 || contract.endYear !== year + 1 || contract.salary !== retained.annualSalary) return false;
      }
    }
    if (receipt.academyCarry && (year === season.year || nextClub !== receipt.clubId)) return false;
    if (receipt.appointment || receipt.summerApplication) {
      const prior = history[index - 1];
      const previousPlace = prior?.year === year - 1 && prior.clubId === receipt.clubId ? prior.rank : undefined;
      const target = nrlBoardBenchmark(year, receipt.clubId, previousPlace);
      const met = receipt.championId === receipt.clubId || Boolean(target && receipt.rank <= target.targetRank);
      const application = receipt.summerApplication;
      if (application) {
        const expansion = !nrlSeasonPlan(year).clubs.some(club => club.id === application.clubId);
        if ((expansion && application.response !== 'offered')
          || (!expansion && application.response !== 'vacancy-closed' && (application.response === 'offered') !== met)) return false;
        if (year === season.year && (!validSummerApplicationPath(state, application)
          || settleSummerApplication(state, application).response !== application.response)) return false;
      }
      if (receipt.appointment) {
        const nextClubId = nextClub;
        if (year === season.year || receipt.appointment.clubId !== nextClubId
          || (receipt.appointment.reason === 'missed' && !met)
          || (application && (application.clubId !== nextClubId || application.response !== 'offered'))) return false;
      }
    }
    const academyPurchased = receipt.finance?.academyUpgradeRound !== undefined;
    if (academyPurchased && previous.academyInstalled) return false;
    const concessionRound = receipt.finance?.concessionsUpgradeRound;
    if (concessionRound !== undefined && (previous.concessionsInstalled || concessionRound > nrlRegularRounds(year)
      || receipt.scoring === undefined)) return false;
    if (year === season.year) {
      const expected = seasonReceipt(state);
      if (receipt.clubId !== expected.clubId || receipt.rank !== expected.rank || receipt.wins !== expected.wins
        || receipt.draws !== expected.draws || receipt.losses !== expected.losses || receipt.championId !== expected.championId
        || receipt.development !== undefined || receipt.coachDevelopment !== undefined || receipt.finals !== undefined || receipt.playerSeasons !== undefined
        || receipt.attendanceForm !== undefined
        || JSON.stringify(receipt.caretaker) !== JSON.stringify(expected.caretaker)
        || JSON.stringify(receipt.scoring) !== JSON.stringify(expected.scoring)
        || JSON.stringify(receipt.reserveGrade) !== JSON.stringify(expected.reserveGrade)
        || (receipt.finance === null) !== (expected.finance === null)
        || (receipt.finance && expected.finance && !booksMatch(receipt.finance, expected.finance))) return false;
    } else if (receipt.finance) {
      if (!validArchivedAttendance(receipt)) return false;
      const bought = receipt.finance.rivalTakeover;
      if (bought && year + 1 === season.year) {
        const player = state.players.find(candidate => candidate.id === bought.playerId);
        if (!player?.contract || player.name !== bought.playerName || player.contract.clubId !== receipt.clubId
          || player.contract.startYear !== season.year || player.contract.endYear > bought.endYear
          || player.contract.salary !== bought.annualSalary) return false;
      }
      const recruitment = receipt.finance.boardRecruitment;
      if (recruitment?.signed && year + 1 === season.year) {
        const signed = recruitment.signed;
        const player = state.players.find(candidate => candidate.id === signed.id);
        if (!player?.contract || player.name !== signed.name || player.role !== recruitment.role || player.contract.salary !== signed.salary
          || player.contract.clubId !== receipt.clubId || player.contract.startYear !== season.year) return false;
      }
      const activeAfter = previous.concessionsInstalled ? 0 : concessionRound;
      if (activeAfter !== undefined) {
        const finals = receipt.finals && nrlArchivedFinals(receipt.finals, year);
        if (!finals) return false;
        const regularMatches = nrlSeasonPlan(year).draw.filter((fixtures, index) =>
          index + 1 >= receipt.finance!.fromRound && index + 1 > activeAfter && fixtures.some(([home]) => home === receipt.clubId)).length;
        const finalsMatches = finals.matches.filter(match => hasHomeGate(match, receipt.clubId)).length;
        const expectedIncome = (regularMatches + finalsMatches) * CONCESSIONS_HOME_INCOME;
        if (expectedIncome !== (receipt.finance.concessionReceipts ?? 0)) return false;
      } else if (receipt.finance.concessionReceipts !== undefined) return false;
      if (receipt.finance.coachHire?.role === 'development'
        && (!receipt.playerSeasons || receipt.coachDevelopment === undefined)) return false;
      if (receipt.finance.pathways && !receipt.playerSeasons) return false;
      const upgrades = receipt.finance.medicalUpgrades ?? [];
      if (!upgrades.every((purchase, index) => purchase.level === previous.medicalLevel + index + 1)) return false;
      clubs.set(receipt.clubId, { cash: receipt.finance.cash, medicalLevel: upgrades.at(-1)?.level ?? previous.medicalLevel,
        academyInstalled: previous.academyInstalled || academyPurchased,
        concessionsInstalled: activeAfter !== undefined, sponsorSecondYear: sponsorSecondYear(receipt) });
    }
  }
  if (calendarYear !== season.year + Number(complete)) return false;
  const currentClub = clubs.get(season.clubId) ?? firstBook;
  const previous = history.find(row => row.year === season.year - 1);
  const review = previous?.judiciary?.case;
  const player = review && state.players.find(candidate => candidate.id === review.playerId);
  const openingSeason = season.caretaker ?? season;
  const carried = openingSeason.judiciary?.carried;
  const due = previous?.clubId === openingSeason.clubId && review && player?.contract?.clubId === openingSeason.clubId
    && player.contract.endYear >= season.year
    ? nrlJudiciaryPenalty({ ...openingSeason, year: previous.year }, review) - previous.judiciary!.matchesAfter : 0;
  if (due > 0 ? carried?.playerId !== review?.playerId || carried?.matches !== due : carried !== undefined) return false;
  if (JSON.stringify(carried) !== JSON.stringify(previous?.judiciaryCarry)) return false;
  if (coach?.retained && !previous?.coachRetained) return false;
  const continued = currentClub.sponsorSecondYear === season.year;
  if (Boolean(finance.sponsor?.continued) !== continued
    || (finance.sponsor?.offer === 'twoSeason' && (!season.kickerId || (!continued && season.year === NRL_LAST_YEAR)))) return false;
  let expected = bookFrom(currentClub.cash + deferredSponsorCash(currentClub.sponsorSecondYear, season.year), finance.fromRound);
  if (finance.ticketTier) expected.ticketTier = finance.ticketTier;
  if (finance.ticketReview) expected.ticketReview = finance.ticketReview;
  if (finance.supporterAttendance) expected.supporterAttendance = true;
  if (finance.sponsor) expected.sponsor = { offer: finance.sponsor.offer, ...(continued && { continued: true as const }) };
  if (finance.pathways) {
    const { brief } = finance.pathways;
    if (legacySeason || !season.kickerId
      || nrlBoardPathwaysEligible(season, state.players).length < nrlPathwaysTerms(brief).players) return false;
    expected.pathways = brief ? { brief } : {};
  }
  const recruitment = finance.boardRecruitment;
  if (recruitment) {
    if (!season.kickerId || season.year === NRL_LAST_YEAR) return false;
    const signed = recruitment.signed;
    if (signed) {
      const player = state.players.find(candidate => candidate.id === signed.id);
      if (!player || player.name !== signed.name || player.role !== recruitment.role || player.contract?.clubId === season.clubId
        || signed.id.startsWith(academyPrefix(season)) || player.futureContract?.clubId !== season.clubId
        || player.futureContract.startYear !== season.year + 1 || player.futureContract.salary !== signed.salary
        || signed.round > Math.min(season.round, nrlRegularRounds(season.year))) return false;
    }
    expected.boardRecruitment = { role: recruitment.role, ...(signed && { signed }) };
  }
  const cap = nrlCareerCap(state);
  const purchases = finance.medicalUpgrades ?? [];
  if (finance.academyUpgradeRound !== undefined && (legacySeason || !season.kickerId || currentClub.academyInstalled
    || season.year === NRL_LAST_YEAR)) return false;
  if (finance.concessionsUpgradeRound !== undefined && (!season.kickerId || currentClub.concessionsInstalled
    || finance.concessionsUpgradeRound > nrlRegularRounds(season.year))) return false;
  if ((!season.injuryTracking && purchases.length)
    || !purchases.every((purchase, index) => purchase.level === currentClub.medicalLevel + index + 1)) return false;
  let nextPurchase = 0;
  for (let round = finance.fromRound; round <= played + Number(!complete); round++) {
    // Same-round hires and purchases reserve the same total cash in either order.
    if (coach?.round === round) {
      if (nrlCareerFinance({ finance: expected }).cash < (coach.retained ? 0 : COACH_SIGNING_FEE) + coachTermWages(round, finalRound)) return false;
      expected = { ...expected, coachHire: { role: coach.role, round, paidRounds: 0, ...(coach.retained && { retained: true as const }),
        ...(coach.qualified && { qualified: true as const }) } };
    }
    while (purchases[nextPurchase]?.round === round) {
      const purchase = purchases[nextPurchase++];
      if (facilityPurchaseRefusal(expected, finalRound, MEDICAL_UPGRADE_COST[purchase.level])) return false;
      expected = addMedicalUpgrade(expected, purchase);
    }
    if (finance.academyUpgradeRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, ACADEMY_UPGRADE_COST)) return false;
      expected = { ...expected, academyUpgradeRound: round };
    }
    if (finance.academyParallelRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, ACADEMY_PARALLEL_COST)) return false;
      expected = { ...expected, academyParallelRound: round };
    }
    if (finance.academyCrossTraining?.startedRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, NRL_ACADEMY_CROSS_TRAINING_COST)) return false;
      expected = { ...expected, academyCrossTraining: finance.academyCrossTraining };
    }
    if (finance.coachCourseRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, COACH_COURSE_FEE)) return false;
      expected = { ...expected, coachCourseRound: round };
    }
    if (finance.coachReassignmentRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, COACH_REASSIGNMENT_FEE)) return false;
      expected = { ...expected, coachReassignmentRound: round };
    }
    if (finance.concessionsUpgradeRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, CONCESSIONS_UPGRADE_COST)) return false;
      expected = { ...expected, concessionsUpgradeRound: round };
    }
    if (physio?.round === round) {
      if (facilityPurchaseRefusal(expected, finalRound, NRL_PHYSIO_COST)) return false;
      expected = { ...expected, physio };
    }
    if (finance.awayRecoveryRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, AWAY_RECOVERY_COST)) return false;
      expected = { ...expected, awayRecoveryRound: round };
    }
    if (finance.reserveCoachRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, RESERVE_COACH_COST)) return false;
      expected = { ...expected, reserveCoachRound: round };
    }
    if (hold?.bookedRound === round) {
      if (facilityPurchaseRefusal(expected, finalRound, NRL_RENEWAL_HOLD_FEE)) return false;
      expected = { ...expected, renewalHold: hold };
    }
    if (round <= played) {
      expected = tickBooks(expected, season, round, season.results.filter(result => result.round === round), cap, currentClub.concessionsInstalled);
      expected = settlePathways(expected, season, round, state.players);
      expected = settleBoardRecruitment(expected, season.year, round);
    }
  }
  if (release) {
    if (nrlCareerFinance({ finance: expected }).cash < nrlMutualReleaseSpend(finance)) return false;
    expected = { ...expected, mutualRelease: release };
  }
  if (incoming) {
    if (nrlCareerFinance({ finance: expected }).cash < nrlRivalTakeoverSpend(finance)) return false;
    expected = { ...expected, rivalTakeover: incoming };
  }
  return nextPurchase === purchases.length && booksMatch(expected, finance);
}

function validAcademy(state: NrlCareerState): boolean {
  const { academy, players, season, finance: { academyParallelRound, academyCrossTraining } } = state;
  const retained = carriedAcademyPlayer(state);
  const promoted = retained && players.find(player => player.id === retained.id);
  if (retained && promoted) {
    const contract = promoted.futureContract, startYear = season.year + 1;
    if (promoted.name !== retained.name || promoted.role !== retained.role || promoted.secondaryRole !== retained.secondaryRole
      || promoted.rating !== retained.rating || promoted.age !== retained.age || promoted.potential !== retained.potential
      || promoted.fitness !== 100 || promoted.contract !== null || contract?.clubId !== season.clubId
      || contract.startYear !== startYear || contract.endYear !== startYear || contract.salary !== nrlSeasonPlan(startYear).minimumSalary) return false;
  }
  const prefix = academyPrefix(season);
  if (academy === undefined) return academyParallelRound === undefined && academyCrossTraining === undefined
    && !players.some(player => player.id.startsWith(prefix));
  if (season.year === NRL_LAST_YEAR || !Array.isArray(academy) || academy.length > NRL_ROLES.length) return false;
  const activePlayers = new Map(players.map(player => [player.id, player]));
  const activeNames = new Set(players.map(player => player.name));
  const scoutNames = new Set(players.filter(player => !player.id.startsWith(prefix)).map(player => player.name));
  if (retained) scoutNames.add(retained.name);
  const knownIds = new Set<string>();
  const names = new Set<string>();
  let lastAssignment = 0;
  let hasParallelReport = false;
  let hasCrossTraining = false;
  let hasRelease = false;
  for (const report of academy) {
    if (!record(report) || !intIn(report.startedRound, Math.max(1, lastAssignment), season.round) || !validPlayer(report.player, season.year)) return false;
    if (report.startedRound === lastAssignment) {
      if (hasParallelReport || report.startedRound !== academyParallelRound || state.legacySeason || !season.kickerId) return false;
      hasParallelReport = true;
    }
    const { player, priority } = report;
    if (player.id !== academyId(season, player.role) || knownIds.has(player.id) || names.has(player.name) || player.name === retained?.name
      || player.contract || player.futureContract || player.secondaryRole || player.fitness !== 100 || !intIn(player.age, 18, 21)) return false;
    const upgraded = academyFacilitiesActive(state, report.startedRound);
    if (priority === undefined) {
      if (!intIn(player.rating, 49, 66) || !intIn(player.potential, player.rating + 8 + (upgraded ? ACADEMY_UPGRADE_POTENTIAL : 0), 90)) return false;
    } else {
      if (state.legacySeason || (priority !== 'ready' && priority !== 'ceiling')) return false;
      const expected = academyProspect(season, player.role, scoutNames, upgraded, priority);
      if (expected.name !== player.name || expected.age !== player.age || expected.rating !== player.rating
        || expected.potential !== player.potential) return false;
    }
    scoutNames.add(player.name);
    lastAssignment = report.startedRound;
    knownIds.add(player.id);
    names.add(player.name);

    const signed = activePlayers.get(player.id);
    if (academyCrossTraining?.playerId === player.id) {
      const { playerName, role, startedRound } = academyCrossTraining;
      if (state.legacySeason || !season.kickerId || player.name !== playerName || !nrlRetrainingRoles(player.role).includes(role)
        || !intIn(startedRound, report.startedRound + 1, Math.min(season.round, nrlRegularRounds(season.year) - ACADEMY_CROSS_TRAINING_ROUNDS + 1))
        || (signed && academyCrossTrainingRemaining(season.round, academyCrossTraining) > 0)) return false;
      hasCrossTraining = true;
    }
    if (report.released !== undefined) {
      if (report.released !== true || hasRelease || signed || state.legacySeason || !season.kickerId || season.phase !== 'complete') return false;
      hasRelease = true;
    }
    if (!signed) {
      if (activeNames.has(player.name)) return false;
      continue;
    }
    const year = season.year + 1;
    const contract = signed.futureContract;
    if (!reportReady(season, report) || signed.name !== player.name || signed.role !== player.role
      || signed.secondaryRole !== trainedAcademyPlayer(state, player).secondaryRole
      || signed.rating !== player.rating || signed.potential !== player.potential || signed.age !== player.age
      || signed.fitness !== player.fitness || signed.contract || !contract || contract.clubId !== season.clubId
      || contract.startYear !== year || contract.endYear !== year || contract.salary !== nrlSeasonPlan(year).minimumSalary) return false;
  }
  return hasParallelReport === (academyParallelRound !== undefined)
    && hasCrossTraining === (academyCrossTraining !== undefined)
    && players.every(player => !player.id.startsWith(prefix) || knownIds.has(player.id));
}

function validShortlist(state: NrlCareerState): boolean {
  const { shortlist } = state;
  return shortlist === undefined || (Array.isArray(shortlist) && shortlist.length > 0 && shortlist.length <= NRL_SHORTLIST_LIMIT
    && new Set(shortlist).size === shortlist.length && shortlist.every(id => typeof id === 'string' && isRecruitmentTarget(state, id)));
}

function validSavedLineup(value: unknown, season: NrlManagerState): boolean {
  if (value === undefined) return true;
  if (!season.kickerId || !record(value) || value.year !== season.year || Object.keys(value).length !== 4) return false;
  const { lineup, bench, kickerId } = value;
  if (!record(lineup) || Object.keys(lineup).length !== NRL_ROLES.length || !Array.isArray(bench) || bench.length !== NRL_BENCH_SIZE) return false;
  const starters = NRL_ROLES.map(role => lineup[role]);
  const selected = [...starters, ...bench];
  const squad = new Set(season.squad.map(player => player.id));
  return starters.includes(kickerId) && new Set(selected).size === selected.length
    && selected.every(id => typeof id === 'string' && squad.has(id));
}

function validSavedMatchPlans(state: Record<string, unknown>): boolean {
  const value = state.savedMatchPlans;
  if (value === undefined) return true;
  if (state.legacySeason || !record(value)) return false;
  const plans = Object.entries(value);
  return plans.length > 0 && plans.every(([slot, plan]) =>
    ((slot === 'first' && state.savedLineup !== undefined) || (slot === 'rotation' && state.savedRotationLineup !== undefined))
      && record(plan) && Object.keys(plan).length === 2 && isNrlAttackPlan(plan.attackPlan) && isNrlKickingPlan(plan.kickingPlan));
}

function validScheduledRotation(value: unknown, season: NrlManagerState, legacy: boolean): boolean {
  if (value === undefined) return true;
  if (legacy || !season.kickerId || season.phase !== 'regular' || !record(value)
    || Object.keys(value).length !== 2 + Number(value.returnLineup !== undefined)
    || value.preset === undefined || !validSavedLineup(value.preset, season)) return false;
  const { fixture, returnLineup } = value;
  if (!record(fixture) || Object.keys(fixture).length !== 3 || !intIn(fixture.round, season.round, nrlRegularRounds(season.year))
    || typeof fixture.homeId !== 'string' || typeof fixture.awayId !== 'string' || fixture.homeId === fixture.awayId
    || (fixture.homeId !== season.clubId && fixture.awayId !== season.clubId)
    || ![fixture.homeId, fixture.awayId].every(id => nrlSeasonPlan(season.year).clubs.some(club => club.id === id))) return false;
  if (fixture.round > season.round) return returnLineup === undefined;
  return returnLineup !== undefined && validSavedLineup(returnLineup, season)
    && sameRotationFixture(nrlNextRound(season).clubMatch, { round: fixture.round, homeId: fixture.homeId, awayId: fixture.awayId });
}

function validPositionTraining(value: unknown, season: NrlManagerState, legacySeason: boolean): boolean {
  if (value === undefined) return season.intensivePositionTrainingId === undefined;
  if (legacySeason || !season.injuryTracking || !season.kickerId || season.phase !== 'regular' || !record(value)
    || Object.keys(value).length !== 3 + Number(value.intensiveBye !== undefined) + Number(value.intensiveMatch !== undefined)
    || !intIn(value.startedRound, Math.max(1, season.round - NRL_POSITION_TRAINING_ROUNDS + 1),
      Math.min(season.round, nrlRegularRounds(season.year) - NRL_POSITION_TRAINING_ROUNDS + 1))) return false;
  const player = season.squad.find(candidate => candidate.id === value.playerId);
  if (!player || player.secondaryRole || !nrlRetrainingRoles(player.role).includes(value.role as NrlRole)) return false;
  const bye = value.intensiveBye;
  const match = value.intensiveMatch;
  const queued = season.intensivePositionTrainingId;
  if (queued !== undefined && (queued !== player.id || bye !== undefined || match !== undefined
    || season.round > value.startedRound + NRL_POSITION_TRAINING_ROUNDS - 2
    || (judiciaryNeedsResponse(season) && season.judiciary?.case?.playerId === player.id))) return false;
  if (match !== undefined && (bye !== undefined || season.round >= value.startedRound + NRL_POSITION_TRAINING_ROUNDS - 1
    || !intIn(match, value.startedRound, Math.min(season.round - 1, value.startedRound + NRL_POSITION_TRAINING_ROUNDS - 2))
    || !season.results.some(row => row.round === match && row.intensivePositionTrainingId === player.id))) return false;
  if (bye !== undefined) {
    if (!intIn(bye, value.startedRound, Math.min(season.round - 1, value.startedRound + NRL_POSITION_TRAINING_ROUNDS - 2))
      || season.round >= value.startedRound + NRL_POSITION_TRAINING_ROUNDS - 1
      || nrlSeasonPlan(season.year).draw[bye - 1].some(match => match.includes(season.clubId))
      || nrlInjuries(season, bye).has(player.id)
      || (season.judiciary && nrlJudiciaryBannedBefore(season, player.id, bye))) return false;
    const review = season.judiciary?.case;
    if (review?.playerId === player.id && review.round < bye && (review.decidedRound === undefined || review.decidedRound > bye)) return false;
  }
  const priorResults = season.results.filter(result => result.round < (value.startedRound as number));
  return !nrlInjuries({ ...season, round: value.startedRound, results: priorResults }).has(player.id)
    && (!season.judiciary || !nrlJudiciaryBannedBefore(season, player.id, value.startedRound));
}

function validContractApproach(state: NrlCareerState): boolean {
  const value = state.contractApproach;
  if (value === undefined) return true;
  const { season: { year, clubId, round }, legacySeason, retired } = state;
  if (legacySeason || retired || year === NRL_LAST_YEAR || !record(value)
    || Object.keys(value).length !== 3 + Number(value.destinationId !== undefined) + Number(value.outcome !== undefined)
    || typeof value.playerId !== 'string'
    || !intIn(value.listedRound, 1, Math.min(round, nrlContractApproachLastRound(year)))
    || !intIn(value.endYear, year + 1, Math.min(NRL_LAST_YEAR, year + MAX_CONTRACT_YEARS - 1))) return false;
  const player = state.players.find(candidate => candidate.id === value.playerId);
  if (player?.contract?.clubId !== clubId) return false;
  if (value.destinationId !== undefined && (round <= value.listedRound || value.destinationId === clubId
    || !nrlSeasonPlan(year).clubs.some(club => club.id === value.destinationId))) return false;
  if (value.outcome !== undefined && (!value.destinationId || (value.outcome !== 'accepted' && value.outcome !== 'declined'))) return false;
  const { contract, futureContract } = player;
  if (value.outcome === 'accepted') return contract.endYear === year && futureContract?.clubId === value.destinationId
    && futureContract.startYear === year + 1 && futureContract.endYear === value.endYear && futureContract.salary === contract.salary;
  return contract.endYear === value.endYear || (contract.endYear === year
    && ((futureContract?.startYear === year + 1 && futureContract.endYear === value.endYear && futureContract.salary === contract.salary)
      || (value.endYear === year + 1 && state.finance.mutualRelease?.playerId === player.id)));
}

function validRatingReview(state: NrlCareerState): boolean {
  const { ratingReview: review, season, legacySeason, developmentFocus, finance } = state;
  if (review === undefined) return true;
  if (legacySeason || !record(review) || !intIn(review.round, 1, Math.min(season.round - 1, nrlRegularRounds(season.year)))
    || !season.results.some(match => match.round === review.round && (match.homeId === season.clubId || match.awayId === season.clubId))) return false;
  const owned = new Map(nrlCareerSquad(state).map(player => [player.id, player]));
  if (!validNrlRatingChanges(review.changes, owned)) return false;
  const saved = season.results.find(match => match.round === review.round && match.ratingChanges !== undefined);
  if (saved && JSON.stringify(saved.ratingChanges) !== JSON.stringify(review.changes)) return false;
  const validIds = (ids: unknown, max: number) => Array.isArray(ids) && ids.length > 0 && ids.length <= max
    && new Set(ids).size === ids.length && ids.every(id => typeof id === 'string' && owned.has(id));
  if (review.focus !== undefined && (!developmentFocus || !validIds(review.focus, SQUAD_SIZE)
    || !review.focus.every(id => developmentFocus === 'youth' ? owned.get(id)!.age + 1 <= NRL_YOUTH_FOCUS.nextAge : owned.get(id)!.age + 1 >= 30))) return false;
  if (state.youthFocusRequiresAppearances && review.focus) {
    const { played, rows } = youthFocusStats(season);
    const qualified = new Set(rows.filter(row => row.apps >= NRL_YOUTH_FOCUS.appearances).map(row => row.id));
    if (played !== NRL_YOUTH_FOCUS.reviewAt || !review.focus.every(id => qualified.has(id))) return false;
  }
  if (review.assistant === undefined) return true;
  if (finance.coachHire?.role !== 'development' || !validIds(review.assistant, NRL_DEVELOPMENT_ASSISTANT.players)) return false;
  const earned = new Set(nrlDevelopmentAssistantProgress(state).filter(row => row.apps >= NRL_DEVELOPMENT_ASSISTANT.appearances).map(row => row.id));
  return review.assistant.every(id => earned.has(id) && !review.focus?.includes(id));
}

function validIndividualSkillWork({ season, players }: NrlCareerState): boolean {
  const completed = new Map<string, number>();
  const earned = new Set<string>();
  for (const { individualSkillWorkId: id, individualSkillGain } of season.results) {
    if (!id) continue;
    if (!season.injuryTracking || earned.has(id)) return false;
    const appearances = (completed.get(id) ?? 0) + 1;
    completed.set(id, appearances);
    if (individualSkillGain) {
      if (appearances < NRL_SKILL_WORK_APPEARANCES) return false;
      earned.add(id);
    }
  }
  const id = season.individualSkillWorkId;
  return id === undefined || (!earned.has(id) && players.some(player => player.id === id && player.rating < player.potential));
}

export function isNrlCareerState(value: unknown): value is NrlCareerState {
  if (!record(value) || value.version !== 2 || !isNrlOpeningYear(value.openingYear)
    || (value.importedFromFile !== undefined && value.importedFromFile !== true)
    || !isNrlSeasonProgress(value.season) || value.season.year < value.openingYear
    || typeof value.legacySeason !== 'boolean'
    || (value.caretakerJobs !== undefined && (value.caretakerJobs !== true || value.legacySeason))
    || (value.coachNamePool !== undefined && (value.coachNamePool !== 2 || value.legacySeason))
    || Boolean(value.season.caretaker) !== Boolean(value.caretakerDeparture)
    || (value.season.caretaker && !value.caretakerJobs)
    || (value.openingRoster !== undefined && (value.legacySeason || value.openingRoster !== (value.openingYear === 2026 ? 'matchday-2026' : 'perth-signings-2027')))
    || (value.retired !== undefined && (value.retired !== true || value.season.phase !== 'complete'))
    || (value.boardChallenge !== undefined && (value.boardChallenge !== true || value.legacySeason))
    || (value.developmentFocus !== undefined && (!activeDevelopmentFocus(value.developmentFocus)
      || value.legacySeason || value.season.year === NRL_LAST_YEAR))
    || (value.youthFocusRequiresAppearances !== undefined && (value.youthFocusRequiresAppearances !== true || value.developmentFocus !== 'youth'))
    || (value.legacySeason && (value.season.year !== value.openingYear || value.season.kickerId || value.season.injuryTracking || value.season.results.some(match => match.benchUsed !== undefined)))
    || !validSavedLineup(value.savedLineup, value.season)
    || !validSavedLineup(value.savedRotationLineup, value.season)
    || !validSavedMatchPlans(value)
    || !validScheduledRotation(value.scheduledRotation, value.season, value.legacySeason)
    || !validPositionTraining(value.positionTraining, value.season, value.legacySeason)
    || !Array.isArray(value.players) || value.players.length > 650
    || !Array.isArray(value.history) || !validBook(value.finance, value.season.round + 1, value.season.caretaker?.round)) return false;
  const { year } = value.season;
  if (!value.players.every(player => validPlayer(player, year) && (!value.legacySeason || !player.secondaryRole))) return false;
  const state = value as unknown as NrlCareerState;
  if (value.customClub !== undefined && (!isNrlCustomClub(value.customClub) || state.legacySeason || state.openingRoster
    || !nrlSeasonPlan(state.openingYear).clubs.some(club => club.id === state.customClub!.slotId)
    || nrlOpeningClubId(state) !== state.customClub!.slotId)) return false;
  if (state.season.judiciary && (state.openingRoster || state.legacySeason || (state.retired && judiciaryNeedsResponse(state.season)))) return false;
  if (state.originClubCalendar !== undefined && (state.originClubCalendar !== true || state.legacySeason || state.openingYear !== 2026)) return false;
  if ((state.originClubRecovery !== undefined && (state.originClubRecovery !== true || !state.originClubCalendar))
    || (!state.originClubRecovery && (state.season.originRestId || state.season.results.some(match => match.originRestId)))) return false;
  const camps = state.season.originStandDown;
  const expectsCamps = state.originClubCalendar && year === 2026 && state.season.round >= NRL_2026_ORIGIN_STAND_DOWN_ROUNDS[0];
  if (Boolean(camps) !== Boolean(expectsCamps)) return false;
  if (camps) {
    const active = new Map(state.players.map(player => [player.id, contractIn(player, year)?.clubId]));
    if (camps.some(window => Object.entries(window.clubs).some(([clubId, ids]) =>
      ids.some(id => active.get(id) !== clubId || !nrlOriginEligibility(id))))) return false;
  }
  if (state.preferFreeAgents !== undefined && (state.preferFreeAgents !== true || !canStayForNextSeason(state))) return false;
  if (state.retentionPriorityId !== undefined && (typeof state.retentionPriorityId !== 'string'
    || !nrlRetentionPriority(state)?.selected)) return false;
  if (state.coachRetention !== undefined && (state.coachRetention !== true || nrlCoachRetentionQuote(state).reason !== null)) return false;
  if (state.leagueRecruitment !== undefined && (state.leagueRecruitment !== true || !leagueRecruitmentAvailable(state))) return false;
  if (state.origin !== undefined && (!isNrlOriginSeries(state.origin, state.season.seed)
    || state.origin.year < state.openingYear || state.origin.year > year
    || (!state.openingRoster && Object.values(state.origin.pools).some(pool => pool.some(player => isNrlNamedPlayer(player.id)))))) return false;
  if (state.origin?.year === year && state.origin.clubWorkload) {
    const { season } = state;
    const latestRound = nrlRegularReturnFixture(season, 0, 0)?.round ?? season.round;
    for (const { clubLoad } of state.origin.matches) {
      if (!clubLoad) continue;
      const former = season.caretaker?.clubId === clubLoad.clubId ? season.caretaker : undefined;
      if (former) {
        const lastFormerFixture = nrlRegularReturnFixture(former, 0, 0)?.round ?? former.round;
        if (clubLoad.round > lastFormerFixture || clubLoad.players.some(([id]) => !former.squad.some(player => player.id === id))) return false;
      } else if (clubLoad.clubId !== season.clubId || clubLoad.round > latestRound
        || clubLoad.round < (season.caretaker?.round ?? 1)
        || clubLoad.players.some(([id]) => !season.squad.some(player => player.id === id))) return false;
    }
  }
  if (value.originHistory !== undefined && (!state.origin || !validNrlOriginHistory(value.originHistory, state.openingYear, state.origin.year))) return false;
  const spell = state.season.reserveGrade;
  if (spell) {
    const player = state.players.find(candidate => candidate.id === spell.playerId);
    if (!player || !intIn(player.age, 18, 23) || spell.startingRating >= player.potential) return false;
    const training = state.positionTraining;
    const spellEnd = nrlReserveGradeEnd(spell);
    if (spell.role) {
      const movement = state.season.results.reduce((sum, match) => sum + (match.round >= spellEnd
        ? match.ratingChanges?.find(([id]) => id === spell.playerId)?.[1] ?? 0 : 0), 0);
      if (player.rating !== spell.startingRating + movement) return false;
    }
    if (training?.playerId === spell.playerId && training.startedRound < spellEnd
      && training.startedRound + NRL_POSITION_TRAINING_ROUNDS - Number((training.intensiveBye ?? training.intensiveMatch) !== undefined) > spell.startedRound) return false;
  }
  if (state.season.caretaker) {
    const former = state.season.caretaker;
    const departure = state.caretakerDeparture;
    if (!validCaretakerDeparture(departure, former.round, former.year, former.clubId)) return false;
    const origin = { ...former, results: state.season.results.filter(match => match.round < former.round) };
    const previous: NrlCareerState = { ...state, season: origin, history: state.history.filter(row => row.year < former.year), finance: departure.finance,
      caretakerDeparture: undefined, summerApplication: undefined, selectionPromise: undefined, contractApproach: undefined,
      academy: undefined, retired: undefined, outOfWork: undefined };
    const record = nrlCoachingRecord(origin);
    if (departure.wins !== record.wins || departure.draws !== record.draws || departure.losses !== record.losses
      || !nrlCaretakerOpenings(previous).some(job => job.clubId === state.season.clubId)
      || !validCareerBooks(previous)) return false;
  }
  if (!validWorld(state) || !validRatingReview(state) || !validIndividualSkillWork(state) || !validCareerBooks(state) || !validAcademy(state)
    || !validLeagueBooks(state)
    || (state.developmentPriorityId !== undefined && (typeof state.developmentPriorityId !== 'string'
      || !nrlDevelopmentPriorityOptions(state).some(row => row.id === state.developmentPriorityId)))
    || !validShortlist(state) || !validContractApproach(state)) return false;
  if (value.outOfWork !== undefined && (value.outOfWork !== true || state.coachRetention || state.offseasonApplication
    || !nrlCanLeaveClub({ ...state, retired: undefined, satOutSeason: undefined }))) return false;
  if (value.satOutSeason !== undefined && (value.satOutSeason !== true || !state.outOfWork || year + 2 > NRL_LAST_YEAR)) return false;
  if (value.selectionPromise !== undefined) {
    const { season, legacySeason } = state;
    if (legacySeason || !season.kickerId || season.year === NRL_LAST_YEAR || !record(value.selectionPromise)
      || Object.keys(value.selectionPromise).length !== 2 + Number(value.selectionPromise.endedRound !== undefined) + Number(value.selectionPromise.mode !== undefined)
      || (value.selectionPromise.mode !== undefined && value.selectionPromise.mode !== 'starts')
      || typeof value.selectionPromise.playerId !== 'string'
      || !intIn(value.selectionPromise.startedRound, 1, Math.min(season.round, nrlRegularRounds(season.year)))) return false;
    const { playerId, startedRound, mode } = value.selectionPromise;
    const player = state.players.find(candidate => candidate.id === playerId);
    // A reserve-grade assignment can follow a promise in the same round; it still excludes that match from the window.
    const openingAvailability = season.reserveGrade?.startedRound === startedRound ? { ...season, reserveGrade: undefined } : season;
    if (!player || !renewableExpiringDeal(season, player) || !enoughPromiseFixtures(season, startedRound)
      || unavailableForPromise(openingAvailability, playerId, startedRound)
      || (mode === 'starts' && !qualifiesForStartingPromise(season, playerId, startedRound))) return false;
    const endedRound = value.selectionPromise.endedRound;
    if (endedRound !== undefined) {
      if (!intIn(endedRound, startedRound, Math.min(season.round, nrlRegularRounds(season.year)))) return false;
      const progress = selectionPromiseProgress(season, { playerId, startedRound, endedRound, mode: mode === 'starts' ? mode : undefined });
      const terms = nrlSelectionPromiseTerms(mode === 'starts' ? mode : undefined);
      if (progress.appearances >= terms.appearances || progress.eligible >= terms.matches) return false;
    }
  }
  if (state.worldCup !== undefined && (!isNrlWorldCupRun(state.worldCup) || state.openingYear !== 2026 || state.legacySeason
    || state.worldCup.seed !== worldCupAppointmentSeed(state.season.seed)
    || (year === 2026 ? state.season.phase !== 'complete' : !state.history.some(receipt => receipt.year === 2026)))) return false;
  if (state.origin?.nomination) {
    const { year: originYear, nomination } = state.origin;
    if (originYear === year) {
      const { season } = state;
      const club = nomination.clubId === season.clubId ? season : season.caretaker;
      if (club?.clubId !== nomination.clubId || !club.squad.some(player => player.id === nomination.playerId)) return false;
    } else {
      const receipt = state.history.find(row => row.year === originYear);
      if (receipt?.clubId !== nomination.clubId && receipt?.caretaker?.former.clubId !== nomination.clubId) return false;
    }
  }
  if (value.summerApplication !== undefined && (state.legacySeason || state.retired || state.season.phase === 'complete'
    || !validSummerApplication(value.summerApplication, year, state.season.clubId)
    || Object.keys(value.summerApplication).length !== (value.summerApplication.replaced ? 3 : 2)
    || value.summerApplication.round > state.season.round || !validSummerApplicationPath(state, value.summerApplication))) return false;
  if (value.offseasonApplication !== undefined
    && (typeof value.offseasonApplication !== 'string' || nrlSummerApplication(state) || !nrlOffseasonApplication(state))) return false;
  if (!state.season.live && !state.season.attackPlan) return true;
  const { opponentStrength, planRatings } = careerMatchday(state);
  return (!state.season.attackPlan || (state.season.attackPlan === 'counter' ? !state.legacySeason : Boolean(planRatings)))
    && validNrlLiveScore(state.season, opponentStrength, {
      medicalReduction: nrlMedicalLevel(state) - 1, ...nrlCoachTactics(state.finance),
      planRivalRatings: planRatings, awayRecovery: nrlAwayRecoveryBonus(state),
    });
}

export function readNrlCareerSave(raw: string | null): NrlCareerState | null {
  if (!raw || raw.length > NRL_SAVE_MAX_CHARS) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (isNrlCareerState(value)) {
      return value.season.bench ? value : { ...value, season: { ...value.season, bench: nrlBench(value.season) } };
    }
    if (!isNrlManagerState(value) || !isNrlOpeningYear(value.year) || value.intensivePositionTrainingId !== undefined
      || value.individualSkillWorkId !== undefined || value.results.some(match => match.individualSkillWorkId)) return null;
    const imported = 'importedFromFile' in value ? value.importedFromFile : undefined;
    if (imported !== undefined && imported !== true) return null;
    const career = careerFrom(value, value.year, true);
    return imported ? { ...career, importedFromFile: true } : career;
  } catch {
    return null;
  }
}
