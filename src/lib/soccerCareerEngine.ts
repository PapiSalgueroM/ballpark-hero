import { archiveLastCup, type ArchivedCup } from './soccerCareerCupArchive';
import { isoDate } from './calDate';
import { dutyRecovery, returnRounds } from './soccerCareerDutyRecovery';
import { nationsLeagueSchedule } from './soccerNationsLeagueDates';
import { leagueDutyWindows, schedulePremierDuty, type LeagueDuty } from './soccerCareerSeniorWindows';
import { skillOverall } from "./soccerCareerOverall";
// Soccer Career Simulation Engine v2, Youth Academy + Pro System

import { recordSoccerHistoricalArrivals, type SoccerHistoricalArrivals } from './soccerHistoricalArrivals';
import { K_LEAGUE_2026, kLeagueMember } from '@/data/kLeague2026';
import { rollCareerChance, type CareerChanceWheelReceipt } from '@/lib/careerChanceWheel';
import { CAPTAIN_MIN_AGE, CAPTAIN_MIN_RATING } from '@/lib/captaincy';
import type { SoccerAgentReview } from './soccerAgentReview';
import { serveClubSuspension } from '@/lib/soccerDiscipline';
import { cancelReducedRole, queueReducedRole, reducedRoleSwing, settleReducedRole, type ReducedRolePlan, type ReducedRoleResult } from './soccerCareerRole';
import { personalGoalMilestoneNews } from './soccerCareerMilestone';
import { soccerExtensionQuote, soccerTransferTerms, soccerWageDemand } from '@/lib/soccerCareerContracts';
import { programmeEffects, prepareSoccerProgramme, settleSoccerProgramme, interruptSoccerProgramme, completeProgrammeLoanBuy, programmePromiseBroken, closeCoachPromiseRepair } from './soccerCareerProgramme';
import { canAcceptLoyaltyOffer, loyaltySigningWage, commitLoyaltySigning, settleLoyaltySeason, closeLoyaltyForRetirement, closeLoyaltyForExpiry, clearLoyaltyChoice, repairLoyalty, loyaltyUncutWage, followLoyaltyWage, endLoyaltyCut, type SoccerLoyaltyState } from './soccerCareerLoyalty';
import type { SoccerProgrammeState, SoccerProgrammeReceipt } from './soccerCareerProgramme';
import { announceSoccerFarewell, farewellSeasonComplete, readSoccerFarewell, type SoccerFarewellPlan } from './soccerCareerFarewell';
import { clearTransferBrief, previewTransferBrief, readTransferBrief, storeTransferBriefResult, transferBriefCandidates, type SoccerTransferBrief, type TransferBriefPreview, type TransferBriefMinimum } from './soccerCareerTransferBrief';
import { bundesligaCalendar, europeanConflict, germanGroupDrawYear, hasBundesligaCalendar } from './soccerBundesligaCalendar';
import { frenchKnockoutOpponent, suspendedInMarch } from './soccerFrenchSuspension';
import { frenchGroupDraw } from './soccerCareerFrenchGroups';
import { germanEuropeanDraw } from './soccerCareerGermanDraw';
import { nextTiePlan, tiePlanScore, tiePlanSeal } from './soccerCareerTiePlan';
import { groupPlanSeal, planGroupScore } from './soccerCareerGroupPlan';
import { germanGroupPath } from './soccerCareerGermanGroups';
import { frenchPhaseDraw, playDrawnPhase, playGermanPhase } from './soccerCareerGermanPhase';
import { playedPokalOpening, europeanProgress, germanKnockoutWindow } from './soccerCareerPokalCalendar';
import { drawPokal, pokalSession, samePokalFacts } from './soccerCareerPokal';
import type { PokalAction, PokalProgress } from './soccerCareerPokalMatch';
import { projectPokalPlayer, type PokalPlayer } from './soccerCareerPokalPlayer';
import { currentGermanQualification, historicalSupercup } from './soccerCareerHistoricalSupercup';
import { historicalBundesligaMembers, historicalBundesligaStrength } from './soccerCareerHistoricalBundesliga';
import { historicalSerieAMembers, historicalSerieAStrength, italianIntake, italianAcademyLeague, italianAcademyPool } from './soccerCareerHistoricalSerieA';
import { historicalLigue1Members, historicalLigue1Strength, frenchAcademyLeague, frenchIntake, frenchAcademyPool } from './soccerCareerHistoricalLigue1';
import { copaChampion, copaGameFor, copaOpeningDays, copaStrength, drawCopaField, hasCopaField, type CopaEdition } from './soccerCareerCopaField';
import { isFrenchCupSeason } from './soccerCareerCoupeCalendar';
import { updateCoppa, type CoppaAction, type CoppaProgress } from './soccerCareerCoppaMatch';
import { coppaDraws, italianCupDraws, latestItalianCup, type ItalianCupThrough } from './soccerCareerCoppaCalendar';
import { coppaBoard, coppaSession, drawCoppa } from './soccerCareerCoppa';
import { copaFinalDate } from './soccerCareerCopa';
import { changeCopaLeg, copaMark, playCopaLeg } from './soccerCareerCopaLeg';
import { calendarView, copaDayText, type CopaProgress, type CopaView } from './soccerCareerCopaCalendar';
import { frenchPlayoffDates, frenchPlayoffSeason, frenchPlayoffVersion } from './soccerLigue1Playoff';
import { frenchDisciplineYear } from './soccerCareerFrenchDiscipline';
import { spanishCardPlan, spanishRulesKey, type Dismissal, type SpanishCardRules } from './soccerCareerSpanishDiscipline';
import { italianCardPlan, italianDisciplineYear, italianRulesKey, type ItalianBan, type ItalianCardRules } from './soccerCareerItalianDiscipline';
import { leagueAbsences, transferBanKey, validTransferBan, type TransferredBan } from './soccerCareerPersonalDiscipline';
import { usesFrenchCalendar } from './soccerCareerFrenchCalendar';
import { usesSpanishCalendar } from './soccerCareerSpanishCalendar';
import { historicalLaLigaMembers, historicalLaLigaStrength, spanishAcademyClubs, spanishGraduateClub } from './soccerCareerHistoricalLaLiga';
export { spanishAcademyClubs };
import { historicalPremierMembers, historicalPremierStrength } from './soccerCareerHistoricalPremier';
import { prepareLeagueWorld, projectLeagueWorldClubs, recordLeagueWorldSeason, settleLeagueWorld, leagueWorldChampions, leagueWorldOrder, leagueWorldForYear, settledLeagueOrder, readLeagueWorldSeason, clubKeyOf, type CareerLeagueWorld, type LeagueWorldSeason } from './soccerCareerLeagueWorld';
import { CHAMPIONSHIP_PROMOTION_2026 } from './soccerCareerChampionshipPromotion';
import { CHAMPIONSHIP_SCORING_V1, championshipRatings } from './soccerCareerChampionshipStrength';
import { PREMIER_CLOCK_V2 } from './soccerCareerPremierMatchClock';
import { PREMIER_STRENGTH_V1, capturePremierStrength } from './soccerCareerPremierStrength';
import { advancePlayedLeague, recordDutyReturn, survivalSeal, openPlayedLeague, playedLeagueBookInjuries, playedLeagueFinalOrder, playedLeagueOwnResults, playedLeagueStandings, playedLeagueStats, winterLeagueStats, playedLeagueView, readPlayedLeague, preparePlayedLeagueMatch, resolvePlayedLeaguePreparation, resolvePlayedLeagueDefense, resolvePlayedLeagueGoal, settlePlayedLeagueTiebreak, PLAYED_PREMIER_SCORING_2026_V1, PLAYED_PREMIER_SCORING_2026_V2, type PlayedLeague, type PlayedLeaguePreparationChoice, type PlayedLeagueDefenseChoice, type PlayedLeagueGoalChoice } from './soccerCareerPlayedLeague';
import { PLAYED_LEAGUE_PREPARATION, PLAYER_PREPARATION_ROUNDS, type PlayerPreparationChoice } from './soccerCareerMatchPreparation';
import { capturePlayedBook } from './soccerCareerPlayedLeagueBookCapture';
import { leagueCardPlan, playLeagueMinutes } from './soccerCareerPlayedLeague';
import { isPlayedLeagueName, playedFormats, playedMatchdays, type PlayedLeagueName } from './soccerCareerPlayedFormats';
import { hasCompletePyramid } from './soccerCareerLeagueWorld';
import { changeSurvival, isFrenchRun, survivalKickoff, replaySurvival, type SurvivalRun, type PlayoffAction } from './soccerCareerSurvival';
import { frenchLeagueModel, italianLeagueModel, type LiveMatchAction } from './soccerCareerLiveMatch';
import { europeanFinalField, europeanKickoff, playEuropeanFinal, readEuropeanFinal } from './soccerCareerEuropeanFinal';
import { changeNeutralFinal, simulateNeutralFinal, type NeutralFinal, changeDomesticFinal, readDomesticFinal, simulateDomesticFinal, type DomesticAction, type DomesticFinal } from './soccerCareerDomesticFinal';
import { isPlayedPremierDepth, PLAYED_PREMIER_BOOK_V1, type PlayedPremierDepth } from './soccerCareerPlayedLeagueBook';
import { squadSaveKey } from './soccerClubSquad';
import { readCommunityShield, captureCommunityShield, playCommunityShield, previewCommunityShieldKick, SHIELD_KICK_DIRECTIONS, communityShieldSeasonStats, countCommunityShields, type ExtraCupQualification, type CommunityShieldKickPreview, type CommunityShieldOpeningInput, type CommunityShieldResult, type ShieldKickDirection } from './soccerCareerExtraCups';
import { readGermanSupercup, historicalOpeningStrengths, captureGermanSupercup, playGermanSupercup, previewGermanSupercupKick, germanSupercupSeasonStats, countGermanSupercups, type GermanSupercupQualification, type GermanSupercupOpeningInput, type GermanSupercupResult } from './soccerCareerExtraCups';
import { settleCareerAmbition, type CareerSeasonAmbition, type SeasonAmbitionResult } from './soccerCareerAmbitions';
import { recentClubForm } from './soccerCareerSelection';
import { readSeasonRatingPath } from './careerSeasonRatings';
import { applyGrowthCurve, DEVELOPMENT_STATS, type GrowthCurveResult } from './soccerGrowthCurve';
import { applyCareerPreparation, pickCareerPreparation, preparationInjuryDelta, settleCareerPreparation, type CareerPreparationPlan, type PreparationResult } from './soccerCareerPreparation';
import { createCareerMentor, recordMentorSeason, endCareerMentorForMove, endCareerMentorForRetirement, validMentor, type CareerMentor } from './soccerCareerMentor';
import { settleSoccerPress, type SoccerPressState } from './soccerCareerPress';
import { normalizeCareerProjects, resolveCareerProject, type CareerProjects } from './soccerCareerProjects';
/* Round 546: the competition's real format per season, two source verified and
   importing nothing, so the knockout ladder and the leg count are read rather
   than kept as a second hardcoded copy here. */
import { periodFor, UCL_AWAY_GOALS } from '@/lib/uclFormatHistory';
/* Round 670 review: the tie rule Club Manager reads its ties by. Imports nothing. */
import { isLisbonRound, clubTieOutcome } from '@/lib/uclTieRule';
/* Round 972: the first stage before the knockouts, and the cup a club outside
   Europe plays instead of the Champions League. Never imports this engine. */
import {
  uclProbit, poissonGoals, UCL_BASE_LAMBDA, UCL_HOME_EDGE, CONTINENTAL_LADDER,
  CONTINENTAL_SIMPLIFIED, continentalOpponents, firstStageShape, firstStageOpponentCount,
  firstStageTarget, solveStageStrength, playFirstStage, isFirstStageResult, leadingUclRivalGoals,
  clubCupFor, type ClubCupId, type FirstStageResult, type FirstStageShape, type GroupSnapshot,
} from './soccerCareerContinental';
import { canEnterEuropeanCup, clubCupEntry, currentCupClub } from './soccerCareerCupEntry';
export { playedLeagueChampionsLeagueEntry } from './soccerCareerCupEntry';
/* Round 1013: the clubs generated from Club Manager's four leagues. The file
   imports nothing, so Club Manager never enters this page's bundle. */
import { CAREER_CLUB_POOL, CAREER_POOL_SINCE } from '@/data/soccerCareerClubPool';
import {
  getEraStars, getEraTopClubs, getEraLeagueClubs, getEraUclOpponents,
  getEraRivalName, adjustClubsForYear, getExtraEvents, rollSeasonInjury,
  rollPotential, pickPhoneTexts, PHONE_POOL,
} from "./careerEras";
import type { PhoneChoiceDef } from "./careerEras";
import type { SoccerInternationalReturn } from './soccerInternationalReturn';
/* Round 929: every season's league finish, and the era aware elite rule. */
import { divisionMove, drawLeagueFinish, eliteInYear, finishZone, leagueKeyInYear, managerLeagueField, MANAGER_FIELD, ordinal, playDugoutTable } from "./soccerCareerLeague";
/* Round 1524: the club owner tail is a lazy chunk behind its gate (src/lib/soccerOwnerGate.ts says why). */
import { ownerTail } from "./soccerOwnerGate";
export { loadOwnerTail, ownerTailReady } from "./soccerOwnerGate";
/* Round 1012: real club rivalries, played as league derbies each season. */
import { resolveSeasonDerbies, applySeasonDerbies, seasonDerbies, type SeasonDerby } from "./soccerCareerDerby";
import { cupAssociation, cupChanceFor, cupFor as domesticCupFor, cupTitle, drawCupRun, readCupRun, seasonPerformanceBoost, worldLeagueOf, type CupRun, type CupRunInput } from "./soccerCareerCup";
import {
  assessCupFirstRotation, changeCupFirstRotation, clearCupFirstRotation, cupFirstEligibleForReview, cupFirstRotationForSeason, readCupFirstView,
  expireStaleCupFirstRotation, settleCupFirstRotation, type CupFirstReview, type CupFirstRotationPlan, type CupFirstRotationReceipt, type CupFirstRotationView,
} from './soccerCareerCupRotation';
import {
  isContinentalFinalDirection, playContinentalFinal, previewContinentalFinal, verifiedContinentalFinalKick,
  type ContinentalFinalDirection, type ContinentalFinalPreview, type ContinentalFinalReceipt,
} from './soccerCareerContinentalShootout';
export { readCupFirstRotation } from './soccerCareerCupRotation';
export type { CupFirstRotationReceipt, CupFirstRotationView } from './soccerCareerCupRotation';
/* Round 130: the phone is a real phone now. Threads, contacts, a relationship
   that cools when you ignore people, and a sports feed driven by a world model
   that actually moves players between clubs. All of it lives in soccerPhone so
   this file only has to call four functions. */
import {
  ensurePhone, phoneSeasonTick, phoneReply, phoneOpen, mirrorLegacyMessage,
  worldSeasonTick, worldClubOf, phoneAppsSwing, takePhoneOffers, unreadThreads,
} from "./soccerPhone";
import type { PhoneState, WorldSeason } from "./soccerPhone";
/* Round 1523: morale that plays (src/lib/careerForm.ts). */
import { dressingRoomApps, soccerMoraleRating } from "./careerForm";
/* Round 1525: the season awards, won against a field, only in the seasons they were given for. */
import { readCareerPlayedLeague, recordedClubGoals } from './soccerCareerClubGoals';
import { calcBdorPoints } from './soccerBallonVote';
export { ballonVotesFor } from './soccerBallonHistory';
import { archiveBallonVote, type RecordedBallot } from './soccerBallonHistory';
import { soccerAwardWon, soccerField, type SoccerAwardSeason, type SoccerSeasonAward } from "./soccerSeasonAwards";
/* Round 134: money stops being a number that only goes up. A savings account,
   a market of five things whose prices move every season whether you are
   watching or not, a statement with a limit on it, and the two small things
   his player does on his own phone. Same shape as the phone: its own random
   stream, its own bounded slice of the save, repaired lazily. */
import {
  ensureMoney, moneySeasonTick, moneyWealth, moneyAct,
} from "./soccerMoney";
import type { MoneyAction, MoneyState } from "./soccerMoney";
/* Round 521: the Round 80 phone texts and the 2026-08-05 rivalry beats moved
   into careerInbox.ts and careerRivalryEvents.ts, the same lift careerMoney.ts
   already proved for the bank. Both wrappers below bind soccer's own fields
   and keep every export name unchanged; the Round 130 thread system stays
   exactly where it was, on top of the lifted inbox rather than inside it. */
import { receiveInboxTexts, answerInboxMessage } from "./careerInbox";
import type { InboxSport } from "./careerInbox";
import { rollRivalryEvent, forcedRetirementEvent, applyRivalryEvent as applyRivalryEventShared } from "./careerRivalryEvents";
import type { RivalryEventDef } from "./careerRivalryEvents";
/* Round 796: the four rival dilemmas' gate and resolution moved into
   careerRivalryChoices.ts, the engine the NFL career's rival choices run on.
   The dilemmas stay four entries in MORAL_DILEMMAS, in the same places, so
   the trigger draws exactly what it always drew. */
import { rivalryChoiceOpen, resolveRivalryChoice } from "./careerRivalryChoices";
import type { RivalryChoiceDef } from "./careerRivalryChoices";
import { intlName, familyFor } from './intlNames';
/* Round 258: display only. soccerCurrency imports nothing, so there is no
   cycle, and every amount inside the engine stays in euros forever. */
import { localizeMoney } from './soccerCurrency';
import { managerProfileFromCareer } from './soccerCareerToManager';
/* Round 273: the manager job market is loaded ON DEMAND and this import is
   deliberately NOT static. managerJobMarket is 3 KB of its own code and it
   imports clubManager, which is the biggest file in the repo, and clubManager
   imports squadDeal which imports footleEnrichment. One static import line
   here was therefore putting the whole Club Manager engine and Footle's data
   in front of every Soccer Career player before they could do anything.

   MEASURED on the built site, /soccer-career on a phone at slow 4G: 2,868 KB
   over 30 requests, of which 731 KB was the managerJobMarket chunk and 139 KB
   was Footle's enrichment data. Neither is needed until a career reaches the
   dugout, which is after retirement and which most first sessions never see.

   The market is loaded by loadManagerMarket() below. See refreshManagerOffers
   for what happens if it somehow is not there yet, and scripts/simFlagshipWeight.mjs
   for the guard that stops it creeping back in. */
type ManagerMarket = typeof import('./managerJobMarket');
let MARKET: ManagerMarket | null = null;
let MARKET_INFLIGHT: Promise<void> | null = null;

/** True once the job market is in memory and refreshManagerOffers can run. */
export function managerMarketReady(): boolean { return MARKET !== null; }

/**
 * Pull the job market in. Safe to call any number of times and from anywhere:
 * the second call gets the same promise, and a failed load clears itself so a
 * retry is possible rather than the career being stuck forever.
 */
export function loadManagerMarket(): Promise<void> {
  if (MARKET) return Promise.resolve();
  if (!MARKET_INFLIGHT) {
    MARKET_INFLIGHT = import('./managerJobMarket')
      .then(m => { MARKET = m; })
      .catch(e => { MARKET_INFLIGHT = null; throw e; });
  }
  return MARKET_INFLIGHT;
}
import { managerStanding } from './managerOffers';
import {
  getLifeEvents, getPriorityLifeEventIds,
  personalitySponsorMult,
  agentWageMult, agentIncomeCutRate, agentTransferCutRate,
} from "./soccerCareerLife";
/* Round 835: the posts, the brand ladder and the cover offer run on the
   shared rules in careerSocial.ts and careerBrand.ts; soccerCareerBrand.ts
   binds them and imports TYPES from here only, so this edge has no cycle. */
import { applySocialPost, payFocusBoost, seasonFollowerGrowth } from "./careerSocial";
import type { SocialPostDef } from "./careerSocial";
import { updateBrandRung, stageCoverOffer, decideCoverOffer, brandSeasonIncome } from "./careerBrand";
import { SOCCER_SOCIAL, SOCCER_BRAND, SOCCER_FOLLOWER_GROWTH, SPONSORSHIP_TIERS } from "./soccerCareerBrand";
import type { SponsorshipTier } from "./soccerCareerBrand";
import type { PlayerAppearance } from "./soccerCareerAppearance";
/* Round 131: height, weight and the specific attributes under each of the six
   families. buildEffects turns a build into the handful of multipliers the
   season simulation reads, and it returns exactly 1.00 on everything for a
   player who changed nothing, which is what makes it safe to bolt onto maths
   that was balanced before it existed. */
import {
  buildEffects, safePhysique, safeShape, defaultPhysique, NEUTRAL_EFFECTS,
} from "./soccerCareerAttributes";
import type { PlayerPhysique, AttrShape, BuildEffects } from "./soccerCareerAttributes";
import { closedGoldenBoot, corruptionSeizure, getCorruptionEvents, goldenBootDealClosed } from "./soccerCareerCorruption";
import { clubCampaignAssistLimit, completedFrenchQualifier, completedSpanishQualifier } from './soccerSeasonCompetitions';
import { getRealismEvents } from "./soccerCareerRealism";
import { closedPassport, isNationalDecision, nationalDecision } from "./soccerCareerRealismB";
/* Round 473: the critic. soccerCareerCritic imports TYPES from here only, so
   this is a one way runtime edge and there is no cycle, the same contract
   soccerCareerRealism keeps. */
import { getCriticEvents, soccerCriticArticle, soccerCriticDisgraceArticle } from "./soccerCareerCritic";
/* Round 473: the signature boot, same one way runtime edge. */
import { getBootEvents } from "./soccerCareerBoot";
/* Round 973: the academy focus. soccerCareerAcademy imports nothing from
   here, so this is a one way edge. */
import { academyCohortPreview, bookedAcademyCohort, settleAcademyCohort, type AcademyCohortCancellation, type AcademyCohortChoice, type AcademyCohortPreview, type AcademyCohortReceipt } from './soccerCareerAcademyCohort';
import { academyPlacementOf, academyReportReceipt, applyAcademyFocus, hasFirstTeamPlacement, PLACEMENT_SENIOR_GAMES, PLACEMENT_YOUTH_GAMES, type AcademyReportReceipt } from "./soccerCareerAcademy";
import { agencyClients, type AgencyState } from './soccerAgencyMarket';
import { earlyAcademyRating, type YouthInternational } from "./soccerCareerYouth";
/* Round 1047: the Season Centre's moments ledger. momentsSave imports
   nothing, so this is a one way edge too. */
import { readSeasonMoments, type SeasonMomentsSave } from "./season/momentsSave";
import {
  tournamentForYear, offYearCaps, internationalShareOfMatch, toHistoryEntry, tournamentGoalShare, tournamentAssistShare,
  nationStrength as intlNationStrength, confederationOf,
} from "./soccerInternational";
import type {
  IntlTournament, IntlHistoryEntry, PlayerForm,
} from "./soccerInternational";
/* Round 1042: the squad picker and the national team pools it reads live in their own file, so
   only this game downloads them. */
import { pickSquad, runInternationalSummer, spectatorSummer } from "./soccerInternationalSquads";
import { nationsLeagueBreakApps, nationsLeagueInvitations, readNationsLeagueCampaign, unusedNationsLeagueCall, nationsLeagueCampaign, wonNationsLeague, type NationsLeagueCampaign, type NationsLeagueDevelopment } from "./soccerNationsLeague";
import { readClubWorldCup, clubWorldCup2025Campaign, clubWorldCupSeasonStats, wonClubWorldCup, type ClubWorldCupCampaign } from './soccerClubWorldCup';

export type {
  IntlTournament, IntlHistoryEntry, IntlTie, IntlTableRow, IntlMatch,
  IntlRound, QualifyingCampaign, SquadCall, Confederation, TournamentFormat,
} from "./soccerInternational";
export {
  confederationOf, nationStrength, fifaRankOf, hasPublishedRank,
  tournamentForYear,
} from "./soccerInternational";
/* Round 1327: the event deck and the paper draw from keyed streams, and the deck's pick is the shared one. */
import { takeFresh } from "./careerEventDeck";
import { keyedRng } from "./keyedRng";
import { monthAwards, monthYear, tournamentWinnerShown } from "./soccerWorldTruth";
import { personalGoalMilestone } from "./soccerCareerMilestone";
/* Round 1334: the lazy soccer deck, reached only through its gate (src/lib/soccerDeckGate.ts says why); inert until loaded. */
import { soccerDeckPending, soccerDeckSlot } from "./soccerDeckGate";

export interface ClubData {
  id: string;
  name: string;
  country: string;
  tier: number;
  color: string;
  league: string;
}

export interface SeasonRecord {
  ratingPath?: [opening: number, early: number, middle: number, late: number, closing: number];
  rehabOverall?: [before: number, after: number];
  growthCurve?: GrowthCurveResult;
  academyReport?: AcademyReportReceipt;
  academyCohort?: AcademyCohortReceipt;
  academyCohortCancellation?: AcademyCohortCancellation;
  academyPlacement?: { club: string; signedWith?: string };
  academySelectionPlaces?: number;
  extraCups?: CommunityShieldResult[];
  germanSupercup?: GermanSupercupResult;
  /** Round 1180: the chosen personal target and its actual club season result. */
  ambition?: SeasonAmbitionResult;
  preparation?: PreparationResult;
  /** Round 1190: the recorded outcome of one manager's reduced selection plan. */
  reducedRole?: ReducedRoleResult;
  programme?: SoccerProgrammeReceipt;
  cupFirstRotation?: CupFirstRotationReceipt;
  year: number;
  age: number;
  club: string;
  clubCountry: string;
  clubTier: number;
  apps: number;
  /** Round 257: league games only, out of the same 38 the projection quotes.
      `apps` has always been every competition added together, which made it
      useless for asking whether a player was actually being picked: 8 league
      games plus a European run reads as 20. Optional, so a save from before
      this round loads untouched and simply cannot be judged on minutes. */
  leagueApps?: number;
  /** Club matches actually missed for a ban queued before this season. */
  suspensionMatches?: number;
  /** Served in a named league round, separate from general club sanctions. */
  leagueSuspensions?: number;
  servedItalianBan?: ItalianBan;
  transferredBan?: TransferredBan;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  rating: number;
  /** The overall this season was played at, averaged across the path when present. The number
      calcSeasonRating rated. Same meaning as SeasonLine.ovr in the four US
      My Careers. Absent on rows from before that round and on rows with no
      season played (bans, prison, retirement, academy), so nothing is guessed. */
  ovr?: number;
  injury?: string | null;
  injuryWeeks?: number;
  injurySevere?: boolean;
  /** Round 217: set when this season was played out on loan, holding the
      parent club's name, so the record always says where you really belonged. */
  onLoanFrom?: string | null;
  leagueTitle: boolean;
  /** Round 929: where the club finished in the league, 1 exactly when
      leagueTitle is true. Absent on saves from before that round, on a
      season cut short, and on a non title season in a league whose size is
      not verified (soccerCareerLeague.ts), so nothing false is ever printed. */
  leagueFinish?: number;
  /** Round 929: clubs in that league that season, only where verified. */
  leagueSize?: number;
  /** The career's simulated field and champion, held for this season only. */
  leagueWorld?: LeagueWorldSeason;
  playedLeague?: PlayedLeague;
  playedLeagueStrengthSeal?: string;
  playedSpanishShotsSeal?: string;
  playedSpanishDisciplineSeal?: string;
  playedItalianDisciplineSeal?: string;
  playedGermanModelSeal?: string;
  playedFrenchModelSeal?: string;
  playedItalianModelSeal?: string;
  /** Round 1012: the season's league derbies against real rivals. Present
      only on a playing season where one was on (soccerCareerDerby.ts), so a
      season without one, and every season from before that round, has no
      key at all. Read it through readSeasonDerbies. */
  derbies?: SeasonDerby[];
  domesticCup: boolean;
  /** Round 1041: how the season's domestic cup went, round by round, and its
      real name where two sources give it (soccerCareerCup.ts). Present only
      on a playing season whose association played a cup and could name the
      opponents; every row from before that round has no key. Read it through
      readCupRun, which checks it against domesticCup. */
  cupRun?: CupRun | ArchivedCup;
  /** Individual appearances are optional. Older brackets carry team scores only. */
  pokalPlayer?: PokalPlayer;
  /** Set only for a completed playable domestic cup final. */
  playedDomesticFinal?: DomesticFinal;
  /** Completed player decisions, separate from simulated and fifth-kick finals. */
  playedEuropeanFinal?: NeutralFinal;
  championsLeague: boolean;
  worldCup: boolean;
  ballonDor: boolean;
  /** Available after the ceremony, including a missed shortlist. */
  ballonVote?: RecordedBallot;
  ballonDorRank: number | null; // 1-10 if nominated, 11-30 extended world ranking, null otherwise
  type: "youth" | "playing" | "retired" | "manager";
  // International stats for this season
  intApps: number;
  intGoals: number;
  intAssists: number;
  intRating: number;
  tournament: string | null; // "World Cup", "Continental", or null
  tournamentResult: string | null; // "Winner", "Runner-up", "Semi-final", "Quarter-final", "Group Stage", "Best Player"
  /** Round 124: won your continental championship this summer. Kept separate
      from worldCup so the cabinet does not pretend a Euros is a World Cup. */
  continentalCup?: boolean;
  nationsLeague?: NationsLeagueCampaign;
  /** Start dates of the specific senior invitations declined this season. */
  declinedBreaks?: string[];
  deferredNation?: string;
  clubWorldCup?: ClubWorldCupCampaign;
  /** Round 972: the continental CLUB cup won outside UEFA, by its name that
      season ("Copa Libertadores"). championsLeague stays the UEFA cup alone,
      so a Libertadores is never counted as a Champions League. */
  clubCupTitle?: string;
  /** Round 1173: this season's recorded continental club campaign. */
  clubCupRun?: UCLResult;
  /** Already played before a severe injury ended the season, with no later cup campaign. */
  playedSpanishQualifier?: LeaguePath;
  playedFrenchQualifier?: LeaguePath;
}

export interface ContractOffer {
  club: ClubData;
  contractYears: number;
  wage: number; // weekly wage in euros (not thousands)
  transferFee: number; // in millions
  isDreamClub?: boolean;
  isPayCut?: boolean;
  /** Round 54: the senior side of the academy that raised you. Always on the
      table when you turn pro, and again later as a romantic homecoming. */
  isHomegrown?: boolean;
  /** Round 217: a season long loan. Your contract and wage stay with the
      parent club; only the football moves. */
  isLoan?: boolean;
}

export type TransferSituation =
  | { type: "no_interest" }
  | { type: "one_offer"; offer: ContractOffer }
  | { type: "bidding_war"; offerA: ContractOffer; offerB: ContractOffer }
  | { type: "dream_club"; offer: ContractOffer }
  | { type: "contract_expiry"; offers: ContractOffer[] }
  | { type: "request_result"; offer: ContractOffer | null }
  | {
      type: "club_move";
      mode: "loan" | "sale";
      fromClub: string;
      toClub: string;
      contractYears: number;
      wage: number;
      transferFee: number;
      reasons: string[];
    }
  /** Round 257: the club has made the decision for you. `reasons` are the
      measured facts the verdict was built from, printed to the player so a
      release never reads as the game being arbitrary. */
  | {
      type: "frozen_out";
      mode: "released" | "transfer_listed" | "loan_listed";
      reasons: string[];
      offers: ContractOffer[];
    };

/* ─── Random Event System ─── */
export interface EventChoice {
  label: string;
  emoji: string;
  color: string; // tailwind bg class
  consequence: string; // human-readable
  apply: (s: CareerState) => CareerState;
}

export interface RandomEvent {
  id: number;
  emoji: string;
  title: string;
  description: string;
  category: "positive" | "negative" | "international" | "life";
  choices: EventChoice[];
  /** Round 725: seasons this event sits out after it fires. Absent means the
   *  category default in EVENT_COOLDOWN_DEFAULT. A career long story (a wax
   *  statue, a biopic) uses a number no career can outlive. */
  cooldown?: number;
  /** Round 725: a few stories exist twice in different catalogs (the squad
   *  group chat leak, the statue vote, starting a podcast). Events that share
   *  a story share one entry in the cooldown ledger, so once any of them
   *  fires, every one of them sits out its own cooldown. */
  story?: string;
}

/* ─── World Cup Types ─── */
export interface WCMatch {
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  playerGoals: number;
  playerAssists: number;
  playerRating: number;
  round: string; // "Group A", "R16", "QF", "SF", "Final"
}

export interface WorldCupResult {
  year: number;
  nation: string;
  matches: WCMatch[];
  playerApps: number;
  playerGoals: number;
  playerAssists: number;
  playerAvgRating: number;
  result: string; // "Winner", "Runner-up", "Semi-final", "Quarter-final", "Group Stage"
  bestPlayer: boolean;
  /** Round 1023: the winner's speech once given on the card, the shape a
      Ballon d'Or night keeps (careerAwardsNight.ts). Optional, so an old save
      loads unchanged. */
  speech?: GivenSpeech;
}

/* ─── Ballon d'Or System ───
   Round 834: the night's shape is the shared one in careerAwardsNight.ts. A
   nominee is a shared candidate plus what the soccer card shows. */
interface GeneratedBallonCandidate {
  id: number;
  role: "primary" | "filler";
  slot: number;
  seed: number;
  firstYear: number;
  entryAge: number;
  retiredYear: number | null;
  name: string;
  nationality: string;
  position: string;
  club: string;
  baseGoals: [number, number];
}
interface GeneratedBallonPool {
  version: 1;
  year: number;
  nextId: number;
  entries: GeneratedBallonCandidate[];
  defensiveEntries?: BallonDefender[];
}
export interface BallonDorNominee extends AwardsCandidate {
  nationality: string;
  club: string;
  position: string;
  goals: number;
  assists?: number;
  performance?: BallotPerformance;
  /** Absent for ballots from before performance voting. */
  rolePoints?: number;
  protection?: "dominant" | "podium";
  trophies: string[];
  generatedId?: number;
  generatedAge?: number;
  generatedDefenderSeed?: number;
  isCareerRival?: true;
}

/** playerRank: 1-10 if nominated, 11-30 in the wider world ranking, else null. */
export type BallonDorResult = AwardsNight<BallonDorNominee> & {
  /** Preserve the player's score even for a finish outside the ten. */
  vote?: { goals: number; assists: number; rolePoints: number; trophies: string[]; competitive: boolean; eligible: boolean; noAppearances?: true };
};

/* ─── UCL Knockout Result ─── */
export interface UCLKnockoutMatch {
  opponent: string;
  round: string; // "R16", "QF", "SF", "Final"
  /** Round 546: which leg of the tie. A one legged round carries 1. */
  leg: number;
  /** Was this leg at my ground? The final is at neither, and carries false. */
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  playerGoals: number;
  /** Did I go through? Only meaningful on the DECIDING leg of a tie. */
  won: boolean;
  /** Set on the deciding leg: the aggregate across both legs. */
  aggFor?: number;
  aggAgainst?: number;
  /** How a level tie was settled. */
  decidedBy?: 'aggregate' | 'awayGoals' | 'extraTime' | 'penalties';
  /** Only the first leg was played. Its score does not decide who advances. */
  returnCancelled?: true;
  /** Round 670 review: extra time was played on this deciding leg, and its
   *  goals are in goalsFor, goalsAgainst and the aggregate. Set with
   *  'extraTime' and 'penalties', and with 'awayGoals' when an away goal in
   *  extra time settled it. Absent on every result from before. */
  afterExtraTime?: boolean;
  /** Round 670 polish: the goals of extra time alone, already counted in
   *  goalsFor and goalsAgainst, set with afterExtraTime. Taken away they give
   *  the score at 90, which is what decided whether extra time was due. */
  etFor?: number;
  etAgainst?: number;
  pensFor?: number;
  pensAgainst?: number;
}

import { usesFrenchDraw, leaguePathView, leaguePathVisitors, callLeaguePath, validCall, validLeaguePath, germanLegDay, type LeaguePath, type PathCall } from './soccerEuropeanQualifying';

export interface UCLResult {
  qualifying?: LeaguePath;
  /** French group draw with one played February leg and no March return. */
  frenchSuspension?: 1;
  qualified: boolean;
  /** Round 1173: bind the saved campaign to its own season and club. */
  seasonYear?: number;
  club?: string;
  /** The knockout ties only; the first stage's nights are in firstStage. */
  matches: UCLKnockoutMatch[];
  /** "Winner", "Final", "Semi-final", "Quarter-final", "R16", "Play-off",
   *  "League Phase", "Group Stage", "N/A". */
  result: string;
  /** Every goal of the campaign, first stage included. */
  playerGoals: number;
  playerAssists?: number;
  /** Simulated leading rival's tally, absent from older campaigns. */
  leadingRivalGoals?: number;
  isTopScorer: boolean;
  /** Round 972: the competition's name that season ("Champions League",
   *  "European Cup", "Copa Libertadores"...). Absent on results from before,
   *  which were all the Champions League. */
  competition?: string;
  /** Round 972: which cup it was; absent means the Champions League. */
  cup?: ClubCupId;
  /** Round 972: the group stage or league phase played before the knockouts. */
  firstStage?: FirstStageResult;
  /** Round 972: what this game plays differently from the real cup, shown on
   *  the card. Set for every cup outside UEFA. */
  simplified?: string;
  finalKick?: ContinentalFinalReceipt;
  liveFinalSeal?: string;
}

/* ─── Individual Awards ─── */
export interface Award {
  year: number;
  name: string;
  emoji: string;
}

/* ─── Legacy System ─── */
export type LegacyTier = "GOAT" | "LEGEND" | "GREAT" | "SOLID PRO" | "JOURNEYMAN";
export interface LegacyResult {
  score: number;
  tier: LegacyTier;
  breakdown: { label: string; points: number }[];
}

export type PostRetirementChoice = "retire" | "agent" | "manager" | "pundit" | "owner";

/* ─── Pundit System ─── */
export interface PunditState {
  season: number;
  predictions: { season: number; prediction: string; cameTrue: boolean }[];
  controversies: number;
  legacyBonus: number;
  followerGains: number;
}

/* ─── Club Owner System ─── */
/** Round 1524: where a season's budget goes (soccerCareerOwner.ts). */
export type OwnerPlan = "squad" | "youth" | "stadium" | "debt";
/** Round 1524: an owner season carries the dugout's table, the call he made
 *  and what it paid. Every new field is optional: an older row has none. */
export type OwnerSeasonRow = ManagerState["seasonResults"][number] & { plan?: OwnerPlan; edge?: number; income?: number };
export interface OwnerState {
  club: string;
  clubTier: number;
  season: number;
  budget: number; // in millions
  trophies: number;
  promotions: number;
  seasonResults: OwnerSeasonRow[];
  /* Round 1524, all optional so an owner save from before it loads as it
     was and plays on from its next season */
  /** The league the club plays in, moved by the table. */
  league?: string;
  /** The call made for the coming season, cleared when it is played. */
  plan?: OwnerPlan;
  /** What he paid, the game's estimate, €M. */
  price?: number;
  /** What the club owes, €M. */
  debt?: number;
  /** The signings' edge on the table, in league points. */
  squad?: number;
  /** Academy and ground levels, 0 to 5. */
  academy?: number;
  stadium?: number;
}

/* ─── Newspaper Article System ─── */
export interface NewsArticle {
  newspaper: string;
  headline: string;
  body: string;
  type: "positive" | "negative" | "transfer" | "milestone";
}

export interface ManagerState {
  club: string;
  clubTier: number;
  season: number;
  trophies: number;
  promotions: number;
  /* Round 227: a manager season carries its table now. The optional fields
     keep every pre-227 save loading exactly as it did. */
  seasonResults: {
    year: number; club: string; tier: number; result: string; trophy: boolean;
    /** Final table around the manager: the leaders plus his own row.
     *  Round 1029: a row marked unnamed is a club of his league the game
     *  does not know by name; it holds its position and an empty name. */
    table?: { club: string; pts: number; pos: number; you?: boolean; unnamed?: boolean }[];
    playerPos?: number; playerPts?: number;
    /** How many positions the season's table had. Round 1029: the league's
     *  real size only where the result line prints "of N". */
    leagueSize?: number;
    /** Round 1029: the league the season was played in, when one is known. */
    league?: string;
    /** Round 1029: true when leagueSize is that league's verified size. */
    sizeVerified?: boolean;
    /** Round 1029: how many rivals in the whole table the game could name,
     *  so the page tells "nobody to name" from a window that missed them. */
    knownRivals?: number;
    /** Round 1029: a season before the list's own (2026-27) in a league the
     *  game holds: it knows neither who was in that league that season nor
     *  whether his club was, so the season names no rival and no league
     *  (`league` is kept, unprinted) and the page says why. */
    lineupUnknown?: boolean;
    /** Round 1037: the name the league carried that season, when the league
     *  ledgers hold it and it differs from `league` (the 1997 Championship
     *  was the First Division). Absent on older saves. */
    leagueName?: string;
    /** W-D-L line for the league season. */
    record?: string;
    /** How far the domestic cup run went. */
    cup?: string;
  }[];
  nationalTeamOffer: boolean;
  managingNationalTeam: boolean;
  /* ─── Round 111: being out of work is a real place you can be ───
     Until now getting sacked hired you again on the very same line, at a
     random club, instantly. That is the opposite of what was asked for: if
     the sack has no consequence then the whole job is free. You now sit
     unemployed with a feed of offers you have to have earned, and it is
     genuinely possible to open it and find nothing. */
  unemployed?: boolean;
  /** Seasons spent out of work. Offers dry up the longer this runs. */
  seasonsOut?: number;
  /** Relegations, which follow you around. */
  relegations?: number;
  /** How the last job ended, which is the biggest short term factor. */
  departure?: 'relegated' | 'sacked' | 'mutual' | 'resigned' | 'poached' | 'retiredPlayer';
  /** The offers currently on the table, empty when nobody wants you. */
  offers?: ManagerJobOffer[];
  /** What to tell the player when the feed is empty. */
  offerNote?: string;
  /** Round 1029: the league he plays in now: the one his job came with, or
   *  the one a promotion or relegation took his club to. Optional, so older
   *  saves load; a season without it works it out and keeps it. */
  league?: string;
}

/** Round 111: one job on the table, with the reason it exists. */
export interface ManagerJobOffer {
  club: string;
  country: string;
  tier: number;
  league: string;
  brief: string;
  reason: string;
  budget: number;
}

/* ─── Rivalry System ─── */
export interface RivalPlayer {
  /** A season at a top club that caught the player's attention. Never a trophy. */
  standoutSeason?: { year: number; club: string };
  name: string;
  nationality: string;
  position: string;
  club: string;
  clubTier: number;
  overall: number;
  careerGoals: number;
  careerAssists: number;
  careerApps: number;
  lastSeason?: Pick<SeasonRecord, "year" | "club" | "apps" | "goals" | "assists"> & { performance?: BallotPerformance; championsLeague?: true };
  leagueTitles: number;
  championsLeagues: number;
  worldCups: number;
  ballonDors: number;
  intCaps: number;
  intGoals: number;
  marketValue: number;
  age: number;
  retired: boolean;
}

export interface RivalryEvent {
  fanVote?: true;
  id: number;
  emoji: string;
  title: string;
  description: string;
  consequence: string;
}

export interface RivalrySummary {
  playerWins: number;
  rivalWins: number;
  categories: { label: string; playerVal: string; rivalVal: string; winner: "player" | "rival" | "tie" }[];
  overallWinner: "player" | "rival" | "tie";
  legacyBonus: number;
}

export interface InternationalStats {
  caps: number;
  goals: number;
  assists: number;
  tournaments: number;
  worldCups: number;
  continentals: number;
  worldCupWins: number;
  continentalWins: number;
  isCaptain: boolean;
  isRetired: boolean;
  debutYear: number | null;
  debutAge: number | null;
  worldCupResults: WorldCupResult[];
  /** Round 124: summers you were fit and available but the manager left you
      out, and summers your country simply did not make it. Both are stories. */
  squadSnubs?: number;
  failedQualifications?: number;
}

/* Round 473: the top band used to be called "Billionaire" and it was reached
   at a net worth of 500, which is half a billion euros, so the game called a
   player a billionaire on half the money and the newspaper printed the same
   claim in a headline. Words match code: the band is now named for the way it
   feels rather than for a number it cannot support. repairCareer migrates the
   old string, the way the Round 133 sponsorship rename did. */
export type LifestyleLevel = "Humble" | "Comfortable" | "Wealthy" | "Superstar" | "Untouchable";

export interface FamilyStatus {
  isMarried: boolean;
  marriedAge: number | null;
  children: number;
  isDivorced: boolean;
  divorceAge: number | null;
}

export type PrimeType = "early" | "normal" | "late" | "extended";

/* ─── Spending & Lifestyle System ─── */
export type SpendingCategory = "property" | "vehicle" | "investment" | "lifestyle" | "performance" | "flex" | "family" | "shady";

export interface SpendingItem {
  id: string;
  name: string;
  emoji: string;
  category: SpendingCategory;
  cost: number; // in millions
  monthlyCost?: number; // in millions per year (ongoing)
  description: string;
  oneTime: boolean; // can only buy once?
  minNetWorth?: number; // minimum net worth to unlock
  effect?: string; // description of gameplay effect
  /** Round 54 generic effects, applied automatically on purchase so new items
      never need another branch in purchaseSpendingItem. */
  statBoosts?: Partial<Record<"pace" | "shooting" | "passing" | "dribbling" | "defending" | "physical" | "reflexes", number>>;
  moraleBoost?: number;
  popularityBoost?: number;
  followersBoostM?: number; // millions of followers gained on purchase
  heatChange?: number;      // corruption heat delta (shady items run hot)
  minPopularity?: number;   // some purchases need fame, not just money
  requiresDirty?: boolean;  // only appears once you have dirty money to move
  /** Round 134 generic per season effects, applied every season for as long as
      you own the thing. This is the difference between a purchase that changes
      the game and a purchase that is a receipt. Applied in one place, in
      applyPerSeasonItems, so a new item never needs engine surgery.
      Deliberately small numbers: every one of these compounds over a career. */
  perSeason?: {
    morale?: number;
    popularity?: number;
    /** Added to statBoostNextSeason, so it lands with next season's growth.
        "main" means whichever stat this player's position actually lives on,
        so a keeper's own pitch improves his handling and not his finishing. */
    stat?: "pace" | "shooting" | "passing" | "dribbling" | "defending" | "physical" | "reflexes" | "main";
    statAmount?: number;
    /** Legacy credit, the same currency the charity items already pay in. */
    integrity?: number;
  };
  /** Multiplies sponsorship income while owned. Total across everything owned
      is capped in sponsorItemMult, so stacking agents is not a strategy. */
  sponsorMult?: number;
  /** Subtracted from the season injury chance while owned. */
  injuryDrop?: number;
}

export interface InvestmentHolding {
  id: string;
  name: string;
  invested: number; // in millions
  yearPurchased: number;
  resolved: boolean;
  returnAmount: number; // in millions (0 if not resolved)
}

export const SPENDING_ITEMS: SpendingItem[] = [
  // Properties
  { id: "rent_apartment", name: "Rent Apartment", emoji: "🏢", category: "property", cost: 0, monthlyCost: 0.024, description: "Basic city apartment, €2k/month", oneTime: true },
  { id: "city_apartment", name: "City Apartment", emoji: "🏙️", category: "property", cost: 0.8, description: "Buy a stylish city apartment, €800k", oneTime: true, minNetWorth: 0.5 },
  { id: "luxury_house", name: "Luxury House", emoji: "🏠", category: "property", cost: 3, description: "Buy a luxury house, €3M", oneTime: true, minNetWorth: 2 },
  { id: "mansion", name: "Mansion", emoji: "🏰", category: "property", cost: 8, description: "Buy a sprawling mansion, €8M", oneTime: true, minNetWorth: 5 },
  { id: "private_island", name: "Private Island", emoji: "🏝️", category: "property", cost: 25, description: "Buy your own private island, €25M", oneTime: true, minNetWorth: 20 },
  // Vehicles
  { id: "sports_car", name: "Sports Car", emoji: "🏎️", category: "vehicle", cost: 0.15, description: "Buy a sports car, €150k", oneTime: false },
  { id: "supercar_collection", name: "Supercar Collection", emoji: "🚗", category: "vehicle", cost: 0.8, description: "Build a supercar collection, €800k", oneTime: true, minNetWorth: 1 },
  { id: "private_jet", name: "Private Jet", emoji: "✈️", category: "vehicle", cost: 15, monthlyCost: 0.5, description: "Buy a private jet, €15M + €500k/yr upkeep", oneTime: true, minNetWorth: 12 },
  { id: "yacht", name: "Yacht", emoji: "🛥️", category: "vehicle", cost: 8, monthlyCost: 0.3, description: "Buy a luxury yacht, €8M + €300k/yr upkeep", oneTime: true, minNetWorth: 6 },
  // Investments
  { id: "restaurant_chain", name: "Restaurant Chain", emoji: "🍽️", category: "investment", cost: 0.5, description: "30% chance profit €1.5M, 70% break even or loss", oneTime: false },
  { id: "crypto", name: "Crypto", emoji: "₿", category: "investment", cost: 0.2, description: "50% chance 3x return, 50% lose it all", oneTime: false },
  { id: "football_shares", name: "Football Club Shares", emoji: "⚽", category: "investment", cost: 5, description: "Steady 8% return per year", oneTime: true, minNetWorth: 4 },
  { id: "tech_startup", name: "Tech Startup", emoji: "💻", category: "investment", cost: 1, description: "20% chance 10x return, 80% lose it", oneTime: false },
  // Lifestyle upgrades
  { id: "personal_chef", name: "Personal Chef", emoji: "👨‍🍳", category: "lifestyle", cost: 0, monthlyCost: 0.05, description: "Hire a personal chef, €50k/year", oneTime: true, effect: "Better nutrition, +2 morale per season" },
  { id: "personal_trainer", name: "Personal Trainer", emoji: "💪", category: "lifestyle", cost: 0, monthlyCost: 0.08, description: "Private trainer, €80k/year", oneTime: true, effect: "+1 Physical stat per season" },
  { id: "sports_psychologist", name: "Sports Psychologist", emoji: "🧠", category: "lifestyle", cost: 0, monthlyCost: 0.06, description: "Mental coach, €60k/year", oneTime: true, effect: "+5 Morale permanently on hire" },
  { id: "elite_recovery", name: "Elite Recovery Clinic", emoji: "🏥", category: "lifestyle", cost: 0, monthlyCost: 0.1, description: "Top recovery tech, €100k/year", oneTime: true, effect: "Reduces injury recovery time by 50%" },
  // Performance upgrades
  { id: "perf_chef", name: "Private Chef", emoji: "🥗", category: "performance", cost: 2, description: "Elite nutrition plan, €2M", oneTime: true, effect: "+2 Physical, +2 Stamina" },
  { id: "perf_psychologist", name: "Sports Psychologist", emoji: "🧠", category: "performance", cost: 1.5, description: "Mental performance coach, €1.5M", oneTime: true, effect: "+3 Composure" },
  { id: "perf_cryo", name: "Cryotherapy Suite", emoji: "🧊", category: "performance", cost: 3, description: "Home cryo chamber, €3M", oneTime: true, effect: "Reduces injury risk by 15%" },
  { id: "perf_trainer", name: "Elite Personal Trainer", emoji: "🏋️", category: "performance", cost: 2.5, description: "World-class trainer, €2.5M", oneTime: true, effect: "+2 Pace, +2 Physical" },
  { id: "perf_biomech", name: "Biomechanics Coach", emoji: "🔬", category: "performance", cost: 2, description: "Technique specialist, €2M", oneTime: true, effect: "+2 Shooting, +2 Passing" },
  { id: "perf_altitude", name: "Altitude Training Camp", emoji: "⛰️", category: "performance", cost: 1, description: "High-altitude camp, €1M", oneTime: true, effect: "+3 Stamina" },
  { id: "perf_sleep", name: "Sleep Optimization Clinic", emoji: "😴", category: "performance", cost: 1.5, description: "Sleep science program, €1.5M", oneTime: true, effect: "Faster injury recovery" },
  { id: "perf_vr", name: "VR Training System", emoji: "🥽", category: "performance", cost: 2, description: "Virtual training tech, €2M", oneTime: true, effect: "+2 Decision Making" },
  { id: "perf_vision", name: "Vision Training Clinic", emoji: "👁️", category: "performance", cost: 1.5, description: "Visual processing training, €1.5M", oneTime: true, effect: "+2 Passing, better assist rate" },
  { id: "perf_setpiece", name: "Set Piece Coach", emoji: "🎯", category: "performance", cost: 1, description: "Dead ball specialist, €1M", oneTime: true, effect: "+3 Free Kick accuracy" },
  // 2026-08-05 money expansion (owner: "way more options to do with ur money")
  { id: "boyhood_club", name: "Buy Your Boyhood Club", emoji: "🏟️", category: "property", cost: 60, description: "Buy the club where it all started, €60M", oneTime: true, minNetWorth: 50, effect: "Legacy landmark, popularity +20" },
  { id: "hometown_academy", name: "Hometown Academy", emoji: "🎓", category: "property", cost: 10, description: "Build a youth academy back home, €10M", oneTime: true, minNetWorth: 8, effect: "Legacy +, popularity +10" },
  { id: "football_museum", name: "Museum of You", emoji: "🖼️", category: "property", cost: 12, description: "A museum about your own career, €12M", oneTime: true, minNetWorth: 15, effect: "Popularity +8, peak ego" },
  { id: "hypercar", name: "Hypercar", emoji: "🏎️", category: "vehicle", cost: 2, description: "A seven-figure hypercar, €2M", oneTime: false, minNetWorth: 3 },
  { id: "submarine", name: "Personal Submarine", emoji: "🛳️", category: "vehicle", cost: 30, monthlyCost: 0.4, description: "Yes, a submarine, €30M", oneTime: true, minNetWorth: 45, effect: "Absolutely unnecessary. Popularity +5" },
  { id: "teammate_startup", name: "Teammate's Startup", emoji: "🚀", category: "investment", cost: 1, description: "40% chance 5x return, 60% lose it", oneTime: false },
  { id: "meme_coin", name: "Meme Coin", emoji: "🐕", category: "investment", cost: 0.5, description: "10% chance 20x, 90% goes to zero", oneTime: false },
  { id: "art_collection", name: "Art Collection", emoji: "🎨", category: "investment", cost: 3, description: "Steady 12% a year, very classy", oneTime: true, minNetWorth: 5 },
  { id: "racehorse", name: "Racehorse", emoji: "🐎", category: "investment", cost: 2, description: "25% chance of a €6M champion, else modest stud fees", oneTime: false, minNetWorth: 4 },
  { id: "esports_org", name: "Esports Org", emoji: "🎮", category: "investment", cost: 4, description: "35% chance 3x return", oneTime: true, minNetWorth: 6 },
  { id: "security_team", name: "Security Team", emoji: "🕶️", category: "lifestyle", cost: 0, monthlyCost: 0.2, description: "Round-the-clock protection, €200k/year", oneTime: true, effect: "+3 Morale, sleeps easy" },
  { id: "documentary_crew", name: "Documentary Crew", emoji: "🎥", category: "lifestyle", cost: 0, monthlyCost: 0.15, description: "Your own all-access doc series, €150k/year", oneTime: true, effect: "+3 Popularity per season" },
  { id: "family_office", name: "Family Office", emoji: "🏦", category: "lifestyle", cost: 0, monthlyCost: 0.12, description: "Professional wealth managers, €120k/year", oneTime: true, effect: "+2% net worth growth per season" },
  { id: "charity_foundation", name: "Charity Foundation", emoji: "❤️", category: "lifestyle", cost: 5, monthlyCost: 0.1, description: "Your name, doing good, €5M + €100k/year", oneTime: true, minNetWorth: 8, effect: "Popularity +3 and legacy credit per season" },
  // 2026-08-05 second wave: even more outta pocket
  { id: "signature_cologne", name: "Signature Cologne", emoji: "🧴", category: "investment", cost: 2, description: "Launch your own fragrance, €2M. 60% chance it prints €5M, 40% it smells like a locker room", oneTime: true, minNetWorth: 3 },
  { id: "tequila_brand", name: "Celebrity Tequila", emoji: "🥃", category: "investment", cost: 4, description: "Every star has one, €4M. 45% chance 3x, else slow fade", oneTime: true, minNetWorth: 6 },
  { id: "video_game_studio", name: "Football Game Studio", emoji: "🎮", category: "investment", cost: 8, description: "Fund a studio making a game where YOU are the cover star, €8M. 25% chance 4x hit", oneTime: true, minNetWorth: 12 },
  { id: "space_flight", name: "Seat To Space", emoji: "🚀", category: "lifestyle", cost: 12, description: "Eleven minutes above the atmosphere, €12M. Popularity +12, perspective forever", oneTime: true, minNetWorth: 20 },
  { id: "rivals_boyhood_club", name: "Buy Your Rival's Boyhood Club", emoji: "🗿", category: "property", cost: 45, description: "The pettiest €45M in football history. Rename the stadium after yourself", oneTime: true, minNetWorth: 60, effect: "Popularity +8, the feud becomes eternal" },
  // ── Round 54 mega expansion: FLEX. Pure, glorious, unnecessary. ──
  { id: "flex_gold_chain", name: "Cuban Link Chain", emoji: "⛓️", category: "flex", cost: 0.3, description: "Half a kilo of gold around your neck, €300k", oneTime: true, popularityBoost: 2, effect: "Popularity +2" },
  { id: "flex_diamond_grill", name: "Diamond Grill", emoji: "😬", category: "flex", cost: 0.5, description: "Your smile now costs more than most transfers, €500k", oneTime: true, popularityBoost: 3, effect: "Popularity +3, blinding" },
  { id: "flex_watch_wall", name: "Watch Wall", emoji: "⌚", category: "flex", cost: 4, description: "A rotating display wall of 40 watches, €4M", oneTime: true, minNetWorth: 6, popularityBoost: 3, effect: "Popularity +3" },
  { id: "flex_sneaker_vault", name: "Sneaker Vault", emoji: "👟", category: "flex", cost: 1.5, description: "Climate-controlled room for 800 pairs, €1.5M", oneTime: true, minNetWorth: 2, moraleBoost: 4, effect: "+4 Morale" },
  { id: "flex_full_sleeve", name: "Full Tattoo Sleeve", emoji: "🖋️", category: "flex", cost: 0.05, description: "Your whole story in ink, €50k", oneTime: true, popularityBoost: 2, effect: "Popularity +2" },
  { id: "flex_back_tattoo", name: "Back Piece Of Yourself", emoji: "🎨", category: "flex", cost: 0.1, description: "A tattoo of you celebrating, on you, €100k", oneTime: true, minPopularity: 50, popularityBoost: 3, effect: "Peak ego. Popularity +3" },
  { id: "flex_tiger", name: "Pet Tiger", emoji: "🐅", category: "flex", cost: 1, monthlyCost: 0.15, description: "A literal tiger named Butters, €1M + upkeep", oneTime: true, minNetWorth: 5, popularityBoost: 5, heatChange: 5, effect: "Popularity +5, questions from authorities" },
  { id: "flex_exotic_aquarium", name: "Shark Aquarium", emoji: "🦈", category: "flex", cost: 2.5, monthlyCost: 0.1, description: "A wall-sized tank with two actual sharks, €2.5M", oneTime: true, minNetWorth: 8, moraleBoost: 3, effect: "+3 Morale, do not tap the glass" },
  { id: "flex_entourage", name: "Full-Time Entourage", emoji: "🕺", category: "flex", cost: 0, monthlyCost: 0.5, description: "Twelve guys whose job is agreeing with you, €500k/yr", oneTime: true, minNetWorth: 10, moraleBoost: 5, effect: "+5 Morale, zero honest feedback" },
  { id: "flex_gold_phone", name: "Solid Gold Phone", emoji: "📱", category: "flex", cost: 0.2, description: "It barely gets signal but it is GOLD, €200k", oneTime: true, popularityBoost: 1, effect: "Popularity +1" },
  { id: "flex_custom_cleats", name: "Diamond-Studded Boots", emoji: "💎", category: "flex", cost: 0.8, description: "Match-worn once, then straight into a display case, €800k", oneTime: true, minPopularity: 40, popularityBoost: 4, effect: "Popularity +4" },
  { id: "flex_hologram", name: "Hologram Of Yourself", emoji: "👻", category: "flex", cost: 3, description: "Greets guests in your foyer with your catchphrase, €3M", oneTime: true, minNetWorth: 12, popularityBoost: 3, effect: "Guests scream every time. Popularity +3" },
  { id: "flex_theme_park_day", name: "Rent A Theme Park", emoji: "🎢", category: "flex", cost: 1.2, description: "The whole park, one day, just your people, €1.2M", oneTime: false, minNetWorth: 4, moraleBoost: 6, effect: "+6 Morale" },
  { id: "flex_statue_garden", name: "Statue Garden Of You", emoji: "🗽", category: "flex", cost: 6, description: "Seven marble yous in seven iconic poses, €6M", oneTime: true, minNetWorth: 20, popularityBoost: 4, effect: "Popularity +4, deeply unsettling" },
  { id: "flex_racing_team", name: "Kart Racing Team", emoji: "🏎️", category: "flex", cost: 2, description: "Your own liveried karting outfit, €2M", oneTime: true, minNetWorth: 8, moraleBoost: 3, popularityBoost: 2, effect: "+3 Morale, +2 Popularity" },
  // ── FAMILY. The people who knew you before the money. ──
  { id: "fam_parents_house", name: "Buy Your Parents A House", emoji: "🏡", category: "family", cost: 1.5, description: "The first big promise, kept, €1.5M", oneTime: true, moraleBoost: 8, popularityBoost: 3, effect: "+8 Morale, +3 Popularity. The photo goes viral" },
  { id: "fam_mom_car", name: "Mom's Dream Car", emoji: "🚙", category: "family", cost: 0.15, description: "She cried at the dealership, €150k", oneTime: true, moraleBoost: 4, effect: "+4 Morale" },
  { id: "fam_college_fund", name: "Siblings' College Fund", emoji: "🎓", category: "family", cost: 0.5, description: "Every niece, nephew and cousin covered, €500k", oneTime: true, moraleBoost: 5, effect: "+5 Morale" },
  { id: "fam_grandpa_season", name: "Grandpa's Lifetime Season Ticket", emoji: "👴", category: "family", cost: 0.05, description: "Front row, halfway line, forever, €50k", oneTime: true, moraleBoost: 4, effect: "+4 Morale, he heckles the ref weekly" },
  { id: "fam_hometown_pitch", name: "Rebuild The Hometown Pitch", emoji: "🥅", category: "family", cost: 2, description: "The cage you learned in, redone properly with lights, €2M", oneTime: true, popularityBoost: 6, moraleBoost: 4, effect: "+6 Popularity, +4 Morale" },
  { id: "fam_family_vacation", name: "Whole-Family World Tour", emoji: "🌍", category: "family", cost: 0.8, description: "Twenty-three relatives, first class, one summer, €800k", oneTime: false, moraleBoost: 6, effect: "+6 Morale" },
  { id: "fam_wedding", name: "Fairytale Wedding", emoji: "💒", category: "family", cost: 3, description: "Castle, fireworks, a surprise performance by a global star, €3M", oneTime: true, minNetWorth: 5, moraleBoost: 8, popularityBoost: 4, effect: "+8 Morale, +4 Popularity" },
  { id: "fam_dad_pub", name: "Buy Dad The Local Pub", emoji: "🍺", category: "family", cost: 0.7, description: "He renames it after your first goal, €700k", oneTime: true, moraleBoost: 5, popularityBoost: 2, effect: "+5 Morale, +2 Popularity" },
  { id: "fam_security_family", name: "Family Security Detail", emoji: "🛡️", category: "family", cost: 0, monthlyCost: 0.25, description: "Round-the-clock protection for the whole family, €250k/yr", oneTime: true, minNetWorth: 15, moraleBoost: 4, effect: "+4 Morale, everyone sleeps easy" },
  { id: "fam_foundation_scholarship", name: "Hometown Scholarships", emoji: "📚", category: "family", cost: 1, monthlyCost: 0.1, description: "Ten kids a year through school in your name, €1M + €100k/yr", oneTime: true, popularityBoost: 5, effect: "+5 Popularity and legacy credit" },
  // ── SHADY. The catalogue nobody photographs. Every purchase runs hot. ──
  { id: "shady_offshore", name: "Offshore Account", emoji: "🏝️", category: "shady", cost: 0.5, description: "A quiet account in a sunny jurisdiction, €500k in fees", oneTime: true, minNetWorth: 3, heatChange: 12, effect: "Hides earnings from the taxman. Heat +12" },
  { id: "shady_shell_carwash", name: "Cash-Only Car Wash", emoji: "🧼", category: "shady", cost: 1, description: "Somehow washes 4,000 cars a week, €1M", oneTime: true, requiresDirty: true, heatChange: 8, effect: "Launders €2M of dirty money per season. Heat +8" },
  { id: "shady_nightclub", name: "Nightclub 'Offside'", emoji: "🪩", category: "shady", cost: 3, description: "VIP room, no cameras, cash bar, €3M", oneTime: true, minNetWorth: 5, requiresDirty: true, heatChange: 10, effect: "Launders €4M of dirty money per season. Heat +10" },
  { id: "shady_burner_phones", name: "Drawer Of Burner Phones", emoji: "📵", category: "shady", cost: 0.02, description: "Twelve prepaid phones, no names, €20k", oneTime: true, heatChange: 4, effect: "Shady arcs get safer calls. Heat +4" },
  { id: "shady_fixer_retainer", name: "The Fixer's Retainer", emoji: "🕴️", category: "shady", cost: 0, monthlyCost: 0.3, description: "A man who makes problems disappear, €300k/yr", oneTime: true, minNetWorth: 8, heatChange: 6, effect: "Reduces scandal fallout. Heat +6" },
  { id: "shady_ref_dinner", name: "'Dinner' With Officials", emoji: "🍷", category: "shady", cost: 0.25, description: "A very expensive restaurant, a very friendly whistle, €250k", oneTime: false, heatChange: 15, effect: "Next season runs smoother. Heat +15" },
  { id: "shady_passport", name: "Second Passport", emoji: "🛂", category: "shady", cost: 0.8, description: "A backup identity from a cooperative consulate, €800k", oneTime: true, minNetWorth: 5, heatChange: 10, effect: "An exit plan. Heat +10" },
  { id: "shady_casino_credit", name: "Casino Credit Line", emoji: "🎰", category: "shady", cost: 0, monthlyCost: 0.4, description: "The house always says yes to you, €400k/yr average damage", oneTime: true, minNetWorth: 10, heatChange: 8, effect: "Feeds the gambling arcs. Heat +8" },
  { id: "shady_paparazzi_payoff", name: "Paparazzi Payroll", emoji: "📸", category: "shady", cost: 0, monthlyCost: 0.2, description: "They shoot what you TELL them to shoot, €200k/yr", oneTime: true, heatChange: 5, popularityBoost: 3, effect: "+3 Popularity, the bad photos vanish. Heat +5" },
  { id: "shady_crypto_mixer", name: "Crypto Tumbler", emoji: "🌀", category: "shady", cost: 0.3, description: "Coins go in dirty, come out confused, €300k", oneTime: true, requiresDirty: true, heatChange: 12, effect: "Launders €1.5M of dirty money per season. Heat +12" },
  // ── More PROPERTY, VEHICLES and INVESTMENTS while we are here. ──
  { id: "ski_chalet", name: "Alpine Ski Chalet", emoji: "🎿", category: "property", cost: 6, description: "Snow, sauna, silence, €6M", oneTime: true, minNetWorth: 10, moraleBoost: 3, effect: "+3 Morale" },
  { id: "desert_palace", name: "Desert Palace", emoji: "🕌", category: "property", cost: 18, description: "Gold taps. Twelve bathrooms. Why not, €18M", oneTime: true, minNetWorth: 30, popularityBoost: 3, effect: "Popularity +3" },
  { id: "penthouse_row", name: "Penthouse In Five Cities", emoji: "🌆", category: "property", cost: 22, description: "Paris, Dubai, Miami, Tokyo, London. One key ring, €22M", oneTime: true, minNetWorth: 35, popularityBoost: 4, effect: "Popularity +4" },
  { id: "vineyard", name: "Tuscan Vineyard", emoji: "🍇", category: "property", cost: 9, description: "Your face on every bottle, €9M", oneTime: true, minNetWorth: 15, moraleBoost: 3, effect: "+3 Morale, surprisingly drinkable" },
  { id: "monster_truck", name: "Monster Truck", emoji: "🚛", category: "vehicle", cost: 0.4, description: "For the school run, €400k", oneTime: true, popularityBoost: 2, effect: "Popularity +2" },
  { id: "vintage_bus", name: "The Team Bus (Vintage)", emoji: "🚌", category: "vehicle", cost: 0.6, description: "Your first club's 1980s team bus, restored, €600k", oneTime: true, moraleBoost: 3, effect: "+3 Morale, pure nostalgia" },
  { id: "helicopter", name: "Personal Helicopter", emoji: "🚁", category: "vehicle", cost: 7, monthlyCost: 0.25, description: "Training is 90 seconds away, €7M", oneTime: true, minNetWorth: 12, effect: "Never late again" },
  { id: "superyacht", name: "Superyacht 'Golazo'", emoji: "🛳️", category: "vehicle", cost: 40, monthlyCost: 1, description: "Helipad, cinema, a smaller boat inside it, €40M", oneTime: true, minNetWorth: 60, popularityBoost: 6, effect: "Popularity +6" },
  { id: "inv_padel_chain", name: "Padel Club Chain", emoji: "🎾", category: "investment", cost: 2, description: "Every footballer's favorite retirement hobby, early. 50% chance 2x", oneTime: true, minNetWorth: 4 },
  { id: "inv_burger_franchise", name: "Burger Franchise", emoji: "🍔", category: "investment", cost: 1.5, description: "Your celebration is on the cups. 55% chance 2x, else break even", oneTime: true, minNetWorth: 3 },
  { id: "inv_womens_club", name: "Fund A Women's Team", emoji: "⚽", category: "investment", cost: 3, description: "Build the women's side of a club properly. Steady 6% and huge respect", oneTime: true, minNetWorth: 6, popularityBoost: 5, effect: "+5 Popularity" },
  { id: "inv_stadium_naming", name: "Stadium Naming Rights", emoji: "🏟️", category: "investment", cost: 15, description: "A real stadium, your name on it, 10 years. Steady 5% a year", oneTime: true, minNetWorth: 25, popularityBoost: 6, effect: "+6 Popularity" },
  /* ── Round 134: money that buys you something rather than a receipt ──
     His note was "there should be a lot more things u can do with ur money",
     and the half of that sentence that matters is what the money DOES. Every
     item below changes a number every season for as long as you own it: where
     you live, what you drive, who works for you and what you give away. The
     numbers are small because they compound over fifteen seasons, and a few of
     them cost you something as well as paying you, because a house nobody can
     find is worse for your fame and better for your head. */
  // Where you live
  { id: "home_by_training", name: "House By The Training Ground", emoji: "🏘️", category: "property", cost: 2.5, description: "Ten minutes door to door, €2.5M", oneTime: true, minNetWorth: 2, perSeason: { morale: 2 }, injuryDrop: 0.005, effect: "+2 Morale every season, and you turn up warm" },
  { id: "home_gym", name: "Gym In The Basement", emoji: "🏋️‍♂️", category: "property", cost: 1.2, description: "Plates, bikes, a physio bed, €1.2M", oneTime: true, minNetWorth: 1, perSeason: { stat: "physical", statAmount: 1 }, effect: "+1 Physical every season" },
  { id: "home_pitch", name: "Full Size Pitch In The Garden", emoji: "🥅", category: "property", cost: 4, description: "Floodlit, and the neighbours have opinions, €4M", oneTime: true, minNetWorth: 6, perSeason: { stat: "main", statAmount: 1 }, effect: "+1 to your main stat every season" },
  { id: "home_quiet", name: "Quiet Place Out Of Town", emoji: "🌲", category: "property", cost: 3, description: "Nobody knows the postcode, €3M", oneTime: true, minNetWorth: 4, perSeason: { morale: 3, popularity: -1 }, effect: "+3 Morale a season, and the cameras forget you a bit" },
  // What you drive
  { id: "driver_car", name: "A Driver And A Quiet Car", emoji: "🚘", category: "vehicle", cost: 0, monthlyCost: 0.12, description: "You stop driving yourself home at 1am, €120k/yr", oneTime: true, perSeason: { morale: 1 }, injuryDrop: 0.003, effect: "+1 Morale a season, you arrive rested" },
  { id: "classic_car", name: "Restored Classic", emoji: "🚙", category: "vehicle", cost: 0.9, description: "The one off your bedroom wall, rebuilt, €900k", oneTime: true, popularityBoost: 2, perSeason: { morale: 1 }, effect: "+2 Popularity now, +1 Morale a season" },
  // Who you employ
  { id: "staff_perf_team", name: "Your Own Performance Team", emoji: "🧪", category: "performance", cost: 6, monthlyCost: 0.4, description: "Four people whose whole job is you, €6M + €400k/yr", oneTime: true, minNetWorth: 10, perSeason: { stat: "main", statAmount: 1, morale: 1 }, effect: "+1 to your main stat and +1 Morale every season" },
  { id: "staff_analyst", name: "Your Own Analyst", emoji: "💻", category: "performance", cost: 0, monthlyCost: 0.2, description: "Every opponent, clipped and sent to your phone, €200k/yr", oneTime: true, perSeason: { stat: "passing", statAmount: 1 }, effect: "+1 Passing every season" },
  { id: "staff_physio_call", name: "Private Physio On Call", emoji: "🧊", category: "performance", cost: 0, monthlyCost: 0.25, description: "Answers at midnight, €250k/yr", oneTime: true, minNetWorth: 3, injuryDrop: 0.02, effect: "Meaningfully fewer injuries" },
  { id: "staff_media", name: "Media Manager", emoji: "🎤", category: "lifestyle", cost: 0, monthlyCost: 0.15, description: "Says no to the wrong things and yes to the right ones, €150k/yr", oneTime: true, sponsorMult: 1.12, perSeason: { popularity: 1 }, effect: "Sponsors pay 12% more, +1 Popularity a season" },
  { id: "staff_family_cook", name: "Family Cook", emoji: "🍲", category: "family", cost: 0, monthlyCost: 0.06, description: "Everybody eats properly, not just you, €60k/yr", oneTime: true, perSeason: { morale: 1 }, effect: "+1 Morale every season" },
  { id: "staff_kids_tutor", name: "A Tutor For The Kids", emoji: "📖", category: "family", cost: 0, monthlyCost: 0.09, description: "Six moves in ten years is hard on a school report, €90k/yr", oneTime: true, perSeason: { morale: 1, integrity: 1 }, effect: "+1 Morale a season and it counts toward your legacy" },
  // What you give away
  { id: "give_kid_career", name: "Pay For A Kid's Whole Youth Career", emoji: "🧒", category: "family", cost: 0.3, description: "Boots, subs, travel, all of it, until he is sixteen, €300k", oneTime: true, perSeason: { integrity: 2, popularity: 1 }, effect: "Legacy credit every season, quietly" },
  { id: "give_home_club", name: "Cover The Hometown Club's Season", emoji: "🏟️", category: "family", cost: 0, monthlyCost: 0.25, description: "Kit, pitch, minibus, the lot, €250k/yr", oneTime: true, minNetWorth: 2, perSeason: { integrity: 2, popularity: 2 }, effect: "Legacy and popularity every season you keep paying" },
  { id: "give_food_bank", name: "Fund The Food Bank Down Your Road", emoji: "🥫", category: "family", cost: 0, monthlyCost: 0.08, description: "The one you walked past every day as a kid, €80k/yr", oneTime: true, perSeason: { integrity: 2, morale: 1 }, effect: "Legacy credit and it helps you sleep" },
  { id: "give_ward", name: "A Children's Ward, Not Named After You", emoji: "🏥", category: "family", cost: 8, description: "You asked them to leave your name off it, €8M", oneTime: true, minNetWorth: 12, popularityBoost: 6, perSeason: { integrity: 3 }, effect: "+6 Popularity now, big legacy credit every season" },
  { id: "biz_five_a_side", name: "Five A Side Place Back Home", emoji: "🥅", category: "investment", cost: 1.5, description: "Four pitches and a bad vending machine, €1.5M", oneTime: true, minNetWorth: 2, perSeason: { morale: 1, integrity: 1 }, effect: "A business you actually visit. +1 Morale a season" },
];

export function getSpendingItem(id: string): SpendingItem | undefined {
  return SPENDING_ITEMS.find(i => i.id === id);
}

/** Round 253: a serious injury waiting on the player's rehab decision. */
export interface PendingRehab {
  name: string;
  weeks: number;
  year: number;
  /** what the specialist would cost, in millions; null when unaffordable */
  specialistCost: number | null;
  /** The recorded injury season has settled the contract before this choice. */
  contractExpired?: true;
}

/** Round 253: one serious injury, and how the career answered it. */
export interface SeriousInjury {
  year: number;
  name: string;
  weeks: number;
  path: "rushed" | "plan" | "specialist";
  /** a rushed return that broke down again */
  setback: boolean;
}

/**
 * Round 974: one finished season of the career log, kept for the Career
 * Story screen. Both season steps used to start with events = [], so every
 * line from an earlier season was thrown away and a fifteen season career
 * could only read its last three lines. The lines are kept exactly as the
 * engine wrote them, rendered on read like the live log.
 */
export interface CareerStorySeason {
  /** the season row's year, age and club the lines belong to */
  year: number;
  age: number;
  club: string;
  lines: string[];
  /** lines past STORY_LINES_PER_SEASON that were not kept (measured never to happen) */
  more?: number;
}

export interface CareerState {
  /** Player-chosen label on a career save. Never replaces the player name. */
  careerCopyName?: string;
  importedFromFile?: true;
  restoredFromCheckpoint?: true;
  restoredFromAccount?: true;
  inSeasonRatings?: true;
  historicalArrivals?: SoccerHistoricalArrivals;
  /** New historical starts use the actual division in each recorded season.
   * Unmarked careers retain their original title draws. */
  historicalLeagueFields?: 1;
  /** New careers only. Real league membership by year, simulated results. */
  historicalPremier?: 1;
  historicalBundesliga?: 1;
  historicalPokalPlayer?: 1;
  historicalPokalPlay?: 1;
  historicalPokalKicks?: 1;
  historicalPokalExtraTime?: 1;
  historicalPokalCalendar?: 1;
  /** Without a range, the original dated calendar begins in 2024. */
  historicalPokalFrom?: 2022;
  /** Keep later German cup and European windows fixed for each new career. */
  germanLeaguePhaseCalendar?: 1;
  /** Use real German entries for the first season after the academy. */
  germanOpeningEntry?: 1;
  /** Earlier saves only know the 2022-25 fields. Never change a signed offer on load. */
  germanOpeningFrom?: 2005;
  /** Only opt in on new careers. Prior editions retain their generated draw. */
  historicalBundesligaCalendar?: 1;
  /** New careers can use the dated German league after the qualifying era. */
  germanLeagueThrough?: 2021;
  /** Separate from the earlier league dates and first-round-only careers. */
  germanPokalThrough?: 2021;
  /** Direct group entry and the knockout calendar are fixed on new saves. */
  germanEuropeThrough?: 2019;
  /** Keep the 2020-21 and 2021-22 draws of earlier saves unchanged. */
  germanEurope2020?: 1;
  /** The last two 32-team group editions, including Union's rearranged fixtures. */
  germanCalendar2022?: 1;
  /** Full eight-group field for new 2023-24 played seasons. */
  germanGroups2023?: 1;
  /** First full draw using the historical away goals rule. */
  germanAwayGoalsFrom?: 2020;
  /** Full 2019-20 field including the delayed returns and neutral last eight. */
  germanLisbonDraw?: 1;
  /** Separate opt-in for the first season with four German direct entries. */
  germanMadridDraw?: 1;
  germanKyivDraw?: 1;
  /** Pre-2015 coefficient pots. Older saves keep their single group. */
  germanCoefficientDrawFrom?: 2005 | 2006 | 2007 | 2008 | 2009 | 2010 | 2011 | 2012 | 2013 | 2014;
  germanQualifyingDrawFrom?: 2015 | 2016;
  /** First full draw after the away goals rule ended. */
  germanGroupDrawFrom?: 2021 | 2022;
  /** New 2024-25 careers retain the league phase draw and standings. */
  germanCalendar2024?: 1;
  /** Keep older 2025-26 careers on their original undated league draws. */
  germanCalendar2025?: 1;
  /** Eight-match plans and decision stops only for new league-phase careers. */
  germanPhasePlans?: 1;
  germanTiePlans?: 1;
  germanLiveFinal?: 1;
  /** Cup dates and European qualification fixed before the winter break. */
  germanCupCalendar?: 1;
  /** New calendars must not change a schedule in an existing career. */
  germanCupCalendarThrough?: 2007 | 2014 | 2017;
  /** Group scores before 2015 are opt-in at creation, never inferred on reload. */
  earlyGermanEurope?: 1;
  historicalLaLiga?: 1;
  /** First senior year of an explicitly selected historical Spanish intake. */
  spanishAcademyYear?: number;
  spanishCalendarV1?: 1;
  spanishCalendarEdition?: 2;
  historicalCopaDraw?: CopaEdition;
  historicalCopaCalendar?: 1;
  /** 1 plays the semi-finals. 2 also plays the last 16 and quarter-final. */
  historicalCopaLegs?: 1 | 2;
  historicalLigue1?: 1;
  frenchAcademyYear?: number;
  frenchOpeningEntry?: 1;
  /** New career rules for fourth place and the 36-club draw in 2024 and 2025. */
  frenchFourthEntry?: 1;
  /** Editions 1 to 4 start in 2021, 2018, 2015 and 2012. Earlier starts use their first supported year. */
  frenchGroupPots?: 1 | 2 | 3 | 4 | 2003 | 2005 | 2009;
  frenchDiscipline?: 1;
  frenchCalendar2003?: 1;
  frenchCalendar2004?: 1;
  frenchCalendar2005?: 1;
  frenchCalendar2006?: 1;
  frenchCalendar2007?: 1;
  frenchCalendar2008?: 1;
  frenchCalendar2009?: 1;
  frenchCalendar2010?: 1;
  frenchCalendar2011?: 1;
  frenchCalendar2012?: 1;
  frenchCalendar2013?: 1;
  frenchCalendar2014?: 1;
  frenchCalendar2015?: 1;
  frenchCalendar2016?: 1;
  frenchCalendar2017?: 1;
  frenchCalendar2018?: 1;
  frenchCalendar2020?: 1;
  frenchCalendar2021?: 1;
  frenchCalendar2022?: 1;
  frenchCalendar2023?: 1;
  frenchCalendar2024?: 1;
  frenchCalendar2025?: 1;
  frenchSurvival2016?: 1;
  frenchSurvival2018?: 1;
  frenchSurvival2020?: 1;
  frenchSurvival2021?: 1;
  frenchSurvival2023?: 1;
  frenchSurvival2024?: 1;
  frenchSurvival2025?: 1;
  /** New player careers only. Older Italian seasons keep quick simulation. */
  historicalSerieA?: 1;
  historicalCoupe2003?: 1;
  historicalCoupe2004?: 1;
  historicalCoupe2005?: 1;
  historicalCoupe2006?: 1;
  historicalCoupe2007?: 1;
  historicalCoupe2008?: 1;
  historicalCoupe2009?: 1;
  historicalCoupe2010?: 1;
  historicalCoupe2011?: 1;
  historicalCoupe2012?: 1;
  historicalCoupe2013?: 1;
  historicalCoupe2014?: 1;
  historicalCoupe2015?: 1;
  historicalCoupe2016?: 1;
  historicalCoupe2017?: 1;
  historicalCoupe2018?: 1;
  historicalCoupe2019?: 1;
  historicalCoupe2020?: 1;
  historicalCoupe2021?: 1;
  historicalCoupe2022?: 1;
  historicalCoupe2023?: 1;
  historicalCoupe2024?: 1;
  historicalCoupe2025?: 1;
  historicalCoppa?: 1;
  historicalCoppaPlay?: 1;
  // Keep the calendar chosen at intake, even when an older career rolls forward.
  historicalCoppaThrough?: ItalianCupThrough;
  /** First senior year in a newly created Italian academy career. */
  italianAcademyYear?: number;
  europeanAccess?: 1 | 2;
  europeanKnockoutRules?: 1;
  qualifyingPath?: LeaguePath;
  extraCupQualification?: ExtraCupQualification;
  pendingShieldKick?: PendingShieldKick;
  shieldKickAfterRetirement?: true;
  pendingContinentalFinal?: PendingContinentalFinal;
  continentalFinalAfterRetirement?: true;
  preferPlayedLeague?: true;
  playedLeaguePreparation?: typeof PLAYED_LEAGUE_PREPARATION;
  playedLeagueBook?: typeof PLAYED_PREMIER_BOOK_V1;
  playedLeagueDepth?: PlayedPremierDepth;
  englishMatchStats?: 1;
  spanishMatchStats?: 1;
  spanishDiscipline?: 1;
  pendingSpanishDismissal?: Dismissal;
  italianDiscipline?: 1;
  pendingItalianBan?: ItalianBan;
  internationalDiscipline?: 1;
  /** New careers only. Existing saves retain their scoring and shot history. */
  germanMatchModel?: 1;
  frenchMatchModel?: 1;
  italianMatchModel?: 1;
  playedLeagueScoring?: typeof PLAYED_PREMIER_SCORING_2026_V2;
  championshipPromotionRules?: typeof CHAMPIONSHIP_PROMOTION_2026;
  playedPremierStrength?: typeof PREMIER_STRENGTH_V1;
  playedPremierClock?: typeof PREMIER_CLOCK_V2;
  /** Dated group selection is opt-in at creation. Never upgrade an existing career. */
  nationsLeagueCalendar?: 1;
  /** Set only by the creator. A saved 2026 schedule keeps its original player minutes. */
  nationsLeagueRecovery?: 1;
  playedChampionshipScoring?: typeof CHAMPIONSHIP_SCORING_V1;
  playedLeagueCareer?: true;
  pendingPlayedLeague?: PendingCareerPlayedLeague;
  playedLeagueAfterRetirement?: true;
  germanSupercupQualification?: GermanSupercupQualification;
  /** Round 1180: one optional personal target for the next club season. */
  seasonAmbition?: CareerSeasonAmbition;
  seasonPreparation?: CareerPreparationPlan;
  mentor?: CareerMentor;
  /** Round 1190: four fewer planned league games at this club next year. */
  reducedRole?: ReducedRolePlan;
  programme?: SoccerProgrammeState;
  cupFirstRotation?: CupFirstRotationPlan;
  loyaltyContracts?: SoccerLoyaltyState;
  wageReview?: {
    year: number;
    club: string;
    previous: number;
    asked: number;
    response: 'accepted' | 'minutes' | 'form' | 'budget';
  };
  chanceWheel?: CareerChanceWheelReceipt;
  transferBrief?: SoccerTransferBrief;
  playerName: string;
  nationality: string;
  position: string;
  era: string;
  age: number;
  currentClub: string;
  currentClubCountry: string;
  currentClubTier: number;
  currentClubColor: string;
  currentLeague: string;
  /** Membership for the next unplayed future season. Absent on older saves. */
  leagueWorld?: CareerLeagueWorld;
  /** Optional public answers and their recorded follow-up seasons. */
  pressRoom?: SoccerPressState;
  careerProjects?: CareerProjects;
  contractYearsLeft: number;
  weeklyWage: number;
  marketValue: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  reflexes: number;
  overall: number;
  seasons: SeasonRecord[];
  /** Completed voting records in bounded blocks. Earlier saves use the season row. */
  ballonArchive?: string[];
  events: string[];
  /** Round 974: every finished season's log, oldest first. Optional: a save
      from before it starts its story from the season it loads. */
  story?: CareerStorySeason[];
  retired: boolean;
  /**
   * Round 253: the injury arc. A serious injury used to be a stat penalty
   * with a name on it; now it is a chapter with a decision in it. These are
   * all optional, so every save written before this round loads untouched
   * and simply has no injury history yet.
   */
  pendingRehab?: PendingRehab | null;
  /** every serious injury this career has come back from */
  seriousInjuries?: SeriousInjury[];
  /** permanent extra season injury chance bought by rushing rehabs */
  rehabFragility?: number;
  /**
   * Round 257, his ask in full: "make it that if u play poorly enough. A team
   * just drops u from the squad and ur a free agent or they list for
   * transfers or loans." Until now the club never had an opinion: you could
   * rate 5.9 across six games and still be told nobody wants you but your
   * club is happy to keep you. Both of these are optional, so saves written
   * before this round load with no verdict and no streak against them.
   */
  /** Seasons of crushed minutes left to serve for refusing to leave. */
  frozenOut?: number;
  /** Consecutive seasons that finished below the club's bar. */
  badSeasonStreak?: number;
  phase: "youth" | "contract_offer" | "playing" | "shield_kick" | "continental_final" | "played_league" | "newspaper" | "season_summary" | "transfer_window" | "random_events" | "international_debut" | "world_cup" | "rivalry_event" | "ballon_dor" | "retirement_ceremony" | "retirement_suggestion" | "post_retirement" | "manager_season" | "pundit_season" | "agent_season" | "owner_season" | "social_media_action" | "moral_dilemma" | "red_card_appeal_result" | "rehab_choice" | "retired";
  pendingAppealResult: { success: boolean; banLength: number } | null;
  /** Unserved club match bans. Absent on old saves and when no ban is pending. */
  pendingSuspensionMatches?: number;
  pendingNews: NewsArticle[];
  pendingOffers: ContractOffer[];
  pendingSummary: SeasonRecord | null;
  transferSituation: TransferSituation | null;
  /* Round 217: the loan move. While `loan` is set, currentClub IS the loan
     club and every part of the season (minutes, goals, trophies, ratings)
     plays out there; the parent club's identity waits in here for the
     summer. Absent on old saves, which repairCareer maps to null, so a save
     from before this round behaves exactly as it always did. */
  loan?: { parentClub: string; parentTier: number; parentLeague: string; parentCountry: string; parentColor: string } | null;
  pendingLoanOffers?: ContractOffer[] | null;
  // Random events
  pendingEvents: RandomEvent[];
  lastEventId: number | null;
  /** Round 725: the season index each event last fired in, keyed by event id
   *  (or by "story:" plus its story for events that share one), so the picker
   *  can hold an event out for its cooldown. Optional, absent on every save
   *  written before this round, and absent means nothing has fired yet. */
  eventLastFired?: Record<string, number>;
  statBoostNextSeason: Partial<Record<"pace"|"shooting"|"passing"|"dribbling"|"defending"|"physical"|"reflexes", number>>;
  internationalCareer: boolean;
  seniorDeferral?: { v: 1; nation: string; year: number; age: number };
  internationalReturn?: SoccerInternationalReturn;
  sponsorDeal: string | null;
  totalEarnings: number;
  popularity: number;
  morale: number;
  isLeader: boolean;
  /** Round 244: the club captaincy arc. isClubCaptain means the armband is
      currently his and captainClub names whose it is; a transfer or a loan
      hands it over honestly and decline at 33+ passes it on. captainSeasons
      counts the full seasons of the CURRENT stint (it resets when a new
      armband arrives), and each stint that lasted a season leaves its own
      cabinet line. All optional so a save from before this round loads
      untouched. */
  isClubCaptain?: boolean;
  captainClub?: string | null;
  captainSeasons?: number;
  hasRelationship: boolean;
  // International career
  intStats: InternationalStats;
  /** Legacy field, kept so a save made before Round 124 still renders its
      half finished World Cup screen instead of throwing. Nothing sets it now. */
  pendingWorldCup: WorldCupResult | null;
  /** Round 124: the tournament waiting on the "world_cup" screen. Round 1023:
      it also keeps the winner's speech once given (optional). */
  pendingTournament?: (IntlTournament & { speech?: GivenSpeech }) | null;
  /** The most recent tournament, kept in full so the bracket stays readable
      from the International tile all season. */
  lastTournament?: IntlTournament | null;
  /** One compact row per tournament ever played, player in it or not. */
  intlHistory?: IntlHistoryEntry[];
  // Rivalry system
  rival: RivalPlayer | null;
  rivalCreated: boolean;
  pendingRivalryEvent: RivalryEvent | null;
  lastRivalryEventId: number | null;
  rivalrySummary: RivalrySummary | null;
  // Financial & Lifestyle
  netWorth: number;
  lifestyleLevel: LifestyleLevel;
  lifestyleCostPerYear: number;
  socialMediaFollowers: number;
  sponsorshipIncome: number;
  /** Round 473: yearly branding money you built yourself, kept across the
   *  season roll because sponsorshipIncome is recomputed from scratch every
   *  year and anything added straight to it was wiped before it paid. */
  sponsorBonus?: number;
  properties: string[];
  investments: string[];
  consecutiveDeficitYears: number;
  agentFeesPaid: number;
  family: FamilyStatus;
  // Spending system
  purchasedItems: string[]; // item IDs that have been bought
  investmentHoldings: InvestmentHolding[];
  totalAssetValue: number; // value of all owned properties + vehicles + investments
  customYearlyCosts: number; // yearly costs from purchased lifestyle items
  // Ballon d'Or & Awards
  awards: Award[];
  pendingBallonDor: BallonDorResult | null;
  generatedBallonPool?: GeneratedBallonPool;
  lastUCLResult: UCLResult | null;
  // Retirement & Legacy
  legacy: LegacyResult | null;
  postRetirementChoice: PostRetirementChoice | null;
  agentState?: AgencyState;
  managerState: ManagerState | null;
  punditState: PunditState | null;
  ownerState: OwnerState | null;
  isFinalSeason: boolean;
  farewellSeason?: SoccerFarewellPlan;
  isPundit: boolean;
  punditEvents: string[];
  primeType: PrimeType;
  growthCurveVersion?: 1;
  /** Carried across seasons so a point earned once does not follow every future OVR increase. */
  growthCeiling?: number;
  /** Round 78: the hidden ceiling rolled at creation. Growth stalls hard as
   *  overall approaches it. Old saves have none and default generously. */
  potential?: number;
  /** Round 131: ceiling points earned back by an exceptional career. The
   *  rolled number is where you are expected to top out, not a wall welded
   *  shut: back to back seasons that are elite AND decorated, while already
   *  pressed against the ceiling, buy one point at a time. 99 is still the
   *  hard wall and nothing can push past it. */
  potentialEarned?: number;
  /** Consecutive seasons that were both elite and decorated. Sustained is the
   *  whole point, so the first one never counts. */
  eliteStreak?: number;
  /** The overall this career actually began at, so the legacy verdict can tell
   *  a kid who climbed from 55 apart from a player who was handed 99 on the
   *  creation screen. Absent on saves from before Round 131, and the verdict
   *  simply leaves the line out rather than guessing. */
  startingOverall?: number;
  /** Round 131: height and weight, and the specifics under each family stored
   *  as offsets that add to zero inside their family, so shaping a player can
   *  never move his overall. Both optional: an old save derives the position
   *  default and a completely neutral shape. */
  physique?: PlayerPhysique;
  attrShape?: AttrShape;
  /** Round 80: the phone. All optional so older saves keep loading. */
  karma?: number;              // 0-100 public karma, starts 50
  phoneInbox?: PhoneMessage[]; // waiting texts + answered thread log
  phoneUsedIds?: string[];     // pool ids already received this career
  /** Round 130: threads, contacts, relationships and the world feed. Optional
   *  for the same reason: a save from before this round has none and
   *  ensurePhone hands back an empty one on both the read and write paths. */
  phone?: PhoneState;
  /** Round 81: last season-year a training mini game was played (one per season). */
  trainingSeasonYear?: number;
  /** Round 1047: the Season Centre moments he took this season. Absent until he takes one. */
  seasonMoments?: SeasonMomentsSave;
  peakOverall: number;
  retirementSuggested: boolean; // has the player been shown the retirement suggestion
  // Social media action system
  socialMediaActionUsedThisSeason: boolean;
  socialMediaFocusBoost: boolean; // "Stay off social media" gives +2 all stats next season
  pendingCoverAthleteEvent: boolean;
  coverAthleteAccepted: boolean;
  activeSponsorship: SponsorshipTier | null;
  // Moral dilemma system
  moralDilemmasTriggered: string[];
  pendingMoralDilemma: MoralDilemma | null;
  pedSeasonsRemaining: number;
  pedActive: boolean;
  matchFixBanned: number;
  divingActive: boolean;
  integrityBonus: number;
  /** Round 644: what a TV career earned (bold predictions that came true) and
      what a club owner earned (promotions and trophies). Their own fields now,
      not folded into integrityBonus, so a long tail after retirement cannot
      fill the moral dilemma band. calculateLegacy caps each one and pays
      neither to a career that never played a senior season. Optional so older
      saves keep loading. */
  punditBonus?: number;
  ownerBonus?: number;
  childEventsSeen: string[]; // track which child follow-up events have been shown
  pregnancyAnnounced: boolean;
  /** 2026-08-05 storyline arcs. Optional so pre-expansion saves keep loading. */
  mafiaStage?: number;        // 0 none, 1 took the cup money, 2 arc closed
  bdorSnubFuel?: boolean;     // finished 2nd or 3rd last ceremony
  rivalryIntensity?: number;  // 0-100 heat of the feud, optional for old saves
  /** Round 819 review: the club you said yes to on "THE ENEMY CALLS", moved
   *  to when you press Continue on that dilemma. Optional, old saves lack it. */
  pendingRivalMove?: string | null;
  /** Round 49 life layer. Optional so pre-R49 saves keep loading. */
  personality?: string | null; // showman | iceman | hothead | professor | enigma
  agentId?: string | null;     // cousin | shark | super | self
  agentReview?: SoccerAgentReview;
  lifeFlags?: Record<string, number>; // chained life-event arcs
  /** Round 54 realism layer. All optional so pre-R54 saves keep loading. */
  appearance?: PlayerAppearance | null; // create-your-look, rendered by PlayerAvatar
  corruptionHeat?: number;   // 0-100 hidden. Dirty choices raise it, clean seasons cool it, investigators knock at the top
  dirtyMoney?: number;       // millions of unexplained income. Spends like cash, feeds heat every season
  prisonSeasons?: number;    // >0 = doing time. Season is skipped, stats rot, papers feast
  academyClubName?: string;  // parent club of the academy you came up at (no " Youth" suffix)
  academyStartAge?: 13;
  competitiveAwards?: true;
  youthInternationals?: YouthInternational[];
  academyPlacementBooked?: true;
  academyCohortChoice?: AcademyCohortChoice;
  academyCohortBooking?: AcademyCohortPreview;
}

/* ─── Moral Dilemma System ─── */
export interface MoralDilemmaChoice {
  label: string;
  emoji: string;
  consequence: string;
  risk?: string; // e.g. "30% chance of getting caught"
}

export interface MoralDilemma {
  id: string;
  emoji: string;
  title: string;
  description: string;
  choices: MoralDilemmaChoice[];
}

/* ─── Round 80: the phone (an in-world phone as the life layer) ───
   Texts arrive between seasons from the PHONE_POOL in careerEras; replying
   moves karma (0-100, neutral 50) plus small morale/popularity/cash effects.
   Karma drifts back toward 50 a little every season and gently couples into
   morale and popularity at the extremes. Everything optional-field so old
   saves keep loading untouched. */

export interface PhoneMessage {
  id: string;       // unique per career: defId-year
  defId: string;
  from: string;
  emoji: string;
  text: string;
  year: number;
  choices: PhoneChoiceDef[];
  answered?: number; // index into choices once replied
}

export function karmaOf(s: CareerState): number { return s.karma ?? 50; }

/** Round 130: the badge counts conversations waiting on you, not just Round
 *  80 texts, so a thread nobody has answered still shows up on the handset. */
export function unreadPhoneCount(s: CareerState): number {
  return unreadThreads(s);
}

/* Round 521: soccer's own descriptor for the lifted inbox. The pool, the
   field names and every number here (6 kept, 2 wanted a season) are the
   Round 80 ones, unchanged, so a save opens on the exact texts it always
   would have. */
export const SOCCER_INBOX: InboxSport<CareerState> = {
  pool: PHONE_POOL,
  moodOf: s => s.karma ?? 50,
  setMood: (s, v) => { s.karma = v; },
  addPopularity: (s, delta) => { s.popularity = clamp(s.popularity + delta, 0, 100); },
  addCash: (s, amount) => { s.netWorth = Math.round((s.netWorth + amount) * 100) / 100; },
  ageOf: s => s.age,
  yearOf: s => s.seasons[s.seasons.length - 1]?.year ?? 2020,
  maxInbox: 6,
  wantPerSeason: 2,
};

/** Season tick: karma drift + coupling, then deliver up to 2 new texts.
 *  Exported (Round 521) only so scripts/simCareerInbox.mjs can drive it
 *  directly for the unchanged-behavior proof; every call site inside this
 *  file still calls it exactly as before. */
export function receivePhoneTexts(s: CareerState, phase: "youth" | "pro"): void {
  const fresh = receiveInboxTexts(s, phase, SOCCER_INBOX);
  /* Round 130: a Round 80 text is now the FIRST line of a conversation rather
     than a dead end, so mirror it into the thread list and let the thread
     system carry it on once you answer. */
  for (const m of fresh) mirrorLegacyMessage(s, m.id, m.from, m.text, m.year);
  phoneSeasonTick(s, phase);
}

/* ─── Round 81: training ground mini games ───
   Three drills (trace-the-cones dribbling, click-burst pace, penalty
   placement shooting), one session per season. 50+ scores +1, 80+ scores +2
   to the drilled stat via the existing statBoostNextSeason pipeline, so the
   gain lands with next season's growth exactly like event boosts do. */

/* Round 159: "passing" joined (the gates drill), and the shooting drill is
   position aware in the panel: keepers face shots instead of taking them,
   feeding the same reflexes stat this mapping always sent them to. */
export type TrainingDrill = "dribbling" | "pace" | "shooting" | "passing";
export type TrainingStat = "pace" | "shooting" | "passing" | "dribbling" | "defending" | "reflexes";

/* Round 784: what each drill moves depends on who is doing it. The drills
   were mapped by name alone, so a keeper's Cone Slalom paid dribbling, which
   on his own attribute screen is Penalty Saving, while the panel told him it
   trained Dribbling. A player asked on 2026-09-23 for the keeper's drills to
   train keeper skills. The drill names stay; the attribute moves: footwork
   round the cones is how a keeper trains his positioning, the sprint is his
   sweeping speed, the gates are his distribution, and shot stopping was always
   his reflexes. The labels are the keeper tree's family names from
   soccerCareerAttributes, so the panel, the event line and the attribute
   screen all say the same word (src/test/keeperTraining.test.ts holds the
   mapping, src/test/keeperTrainingPanel.test.tsx holds the panel's words
   against what the engine pays). First Touch follows this mapping through
   drillStatFor in careerDrills. */
const OUTFIELD_TRAINING: Record<TrainingDrill, { stat: TrainingStat; label: string }> = {
  dribbling: { stat: "dribbling", label: "Dribbling" },
  pace: { stat: "pace", label: "Pace" },
  passing: { stat: "passing", label: "Passing" },
  shooting: { stat: "shooting", label: "Shooting" },
};
const KEEPER_TRAINING: Record<TrainingDrill, { stat: TrainingStat; label: string }> = {
  dribbling: { stat: "defending", label: "Positioning" },
  pace: { stat: "pace", label: "Sweeping Speed" },
  passing: { stat: "passing", label: "Distribution" },
  shooting: { stat: "reflexes", label: "Reflexes" },
};
export function trainingStatFor(position: string, drill: TrainingDrill): { stat: TrainingStat; label: string } {
  return (position === "GK" ? KEEPER_TRAINING : OUTFIELD_TRAINING)[drill];
}

export function trainingAvailable(s: CareerState): boolean {
  if (s.retired) return false;
  if (["retired", "post_retirement", "manager_season", "pundit_season", "agent_season", "owner_season", "retirement_ceremony"].includes(s.phase)) return false;
  const year = s.seasons[s.seasons.length - 1]?.year ?? 0;
  return s.trainingSeasonYear !== year;
}

export function applyTrainingResult(prev: CareerState, drill: TrainingDrill, score: number): CareerState {
  const s = { ...prev };
  const year = s.seasons[s.seasons.length - 1]?.year ?? 0;
  if (s.trainingSeasonYear === year) return prev; // one session per season
  const sc = clamp(Math.round(score), 0, 100);
  const { stat, label } = trainingStatFor(s.position, drill);
  const boost = sc >= 80 ? 2 : sc >= 50 ? 1 : 0;
  s.trainingSeasonYear = year;
  if (boost > 0) {
    s.statBoostNextSeason = { ...s.statBoostNextSeason, [stat]: (s.statBoostNextSeason[stat] || 0) + boost };
    s.morale = clamp(s.morale + 2, 0, 100);
    s.events = [...s.events, `🏋️ Training session: ${sc}/100. +${boost} ${label} coming with next season's growth`];
  } else {
    s.events = [...s.events, `🏋️ Training session: ${sc}/100. Rough day at the training ground, no gains`];
  }
  return s;
}

/* ─── Round 130: one write path for every tap in the Messages app ───
   The panel only ever gets (msgId, choiceIdx) from SoccerCareer.tsx, which
   another agent owns this round, so the two new actions ride on the same two
   arguments rather than on new props:
     th_<contact>   reply inside a thread, choiceIdx picks the preset
     open:<contact> start a conversation yourself, choiceIdx picks which one
   Anything else is a Round 80 message id and behaves exactly as it always
   did, so an old save's unanswered texts stay answerable. */
export function answerPhoneText(prev: CareerState, msgId: string, choiceIdx: number): CareerState {
  const phase: "youth" | "pro" = prev.phase === "youth" ? "youth" : "pro";

  if (msgId.startsWith("open:")) {
    const s = { ...prev };
    const res = phoneOpen(s, msgId.slice(5), phase, choiceIdx);
    return res.ok ? s : prev;
  }

  if (msgId.startsWith("th_")) {
    const s = { ...prev };
    const res = phoneReply(s, msgId, choiceIdx, phase);
    if (!res.ok) return prev;
    if (res.legacyMsgId !== undefined) {
      // The reply landed on a Round 80 text, so its karma effects still run
      // through the original path below. The thread has already carried on.
      const carried = answerLegacyText(s, res.legacyMsgId, res.legacyChoiceIdx ?? 0);
      return carried ?? s;
    }
    if (res.event) s.events = [...s.events, res.event];
    return s;
  }

  /* A bare Round 80 id. If a thread is holding that text, answer it through
     the thread so the conversation carries on the way it should. */
  const holder = ensurePhone(prev).threads.find(
    t => t.pending && t.pending.kind === "legacy" && t.pending.msgId === msgId,
  );
  if (holder) return answerPhoneText(prev, holder.id, choiceIdx);
  const legacy = answerLegacyText({ ...prev }, msgId, choiceIdx);
  return legacy ?? prev;
}

/* ─── Round 134: one write path for every money tap on the phone ───
   Same shape as answerPhoneText above, and for the same reason: the phone is
   one component with one write prop, and everything it can do to your money
   goes through here. Buying something in the shop is still the old purchase
   function, because that catalogue and its gates already exist and splitting
   them would be two ways to spend one balance. */
export function applyMoneyAction(
  prev: CareerState,
  action: MoneyAction | { t: "buyItem"; id: string },
): { state: CareerState; toast: string | null } {
  if (action.t === "buyItem") {
    const next = purchaseSpendingItem(prev, action.id);
    if (next === prev) return { state: prev, toast: null };
    const item = getSpendingItem(action.id);
    return { state: next, toast: item ? `${item.emoji} ${item.name} is yours` : "Done" };
  }
  /* Run once and once only. An earlier version of this asked the question
     twice, once on a throwaway copy to get the toast text, and that quietly
     burned two draws of the money random stream on every tap, so a hand of
     cards was resolved on a roll nobody ever saw. */
  const s = { ...prev, events: [...prev.events] };
  const res = moneyAct(s, action);
  if (!res.ok) return { state: prev, toast: null };
  if (res.event) s.events.push(res.event);
  return { state: s, toast: res.toast };
}

/** The Round 80 karma path, unchanged. Returns null when nothing applied. */
function answerLegacyText(s: CareerState, msgId: string, choiceIdx: number): CareerState | null {
  const event = answerInboxMessage(s, msgId, choiceIdx, SOCCER_INBOX);
  if (event === null) return null;
  s.events = [...s.events, event];
  return s;
}

/* ─── Round 796: the four rival dilemmas, on the shared choice engine ───
   The 2026-08-05 rivalry expansion's four interactive beats, word for word
   and number for number, written as careerRivalryChoices.ts definitions so
   the NFL career's rival choices run on the same engine. The gate is
   rivalryChoiceOpen (a rival on the save who is still playing, plus each
   beat's own condition below) and the mutation is each option's apply, with
   the same random draws in the same order. scripts/simCareerInboxBeats.mjs
   replays a fixture recorded before the move and requires every outcome to
   match. */
export const SOCCER_RIVALRY_CHOICES: RivalryChoiceDef<CareerState, RivalPlayer>[] = [
  {
    id: "rival_club_offer",
    emoji: "📞",
    title: "THE ENEMY CALLS",
    description: "Your great rival's club triggers your release clause. Their sporting director says one sentence: come win everything next to him instead of against him. Your fans are already burning shirts preemptively.",
    when: s => s.age >= 24,
    choices: [
      {
        label: "Join forces with your rival", emoji: "🤝", consequence: "The most talked-about transfer of the decade. Signing bonus 10M, old fans furious",
        apply: (s, r) => {
          s.netWorth = Math.round((s.netWorth + 10) * 100) / 100;
          s.popularity = clamp(s.popularity - 10, 0, 100);
          s.morale = clamp(s.morale + 5, 0, 100);
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 30, 0, 100);
          return `📞 You answered the enemy's call. 10M signing bonus banked, and the football world lost its mind. Old fans are furious, ${r?.name ?? "your rival"} posted a handshake emoji.`;
        },
      },
      {
        label: "Leak the offer and refuse", emoji: "📰", consequence: "Your fans crown you a legend of loyalty. Popularity +12, integrity +5",
        apply: s => {
          s.popularity = clamp(s.popularity + 12, 0, 100);
          s.integrityBonus += 5;
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 10, 0, 100);
          return "📰 The leaked offer made the front page. Your fans crowned you a legend of loyalty. Popularity +12.";
        },
      },
      {
        label: "Refuse quietly", emoji: "🤐", consequence: "Nobody ever knows how close it came",
        apply: () => "🤐 You refused quietly. Somewhere in a drawer sits the most explosive transfer that never happened.",
      },
    ],
  },
  {
    id: "rival_bad_tackle",
    emoji: "🦵",
    title: "THE TACKLE",
    description: "Your rival went through your ankle in the derby, studs up, no ball. The referee gave a yellow. Your physio says you are fine. Your teammates want blood. The rematch is in May.",
    when: () => true,
    choices: [
      {
        label: "Plot revenge for the rematch", emoji: "😈", consequence: "The feud goes nuclear", risk: "30% chance you see red doing it: popularity and morale -5",
        apply: (s, r, rng) => {
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 25, 0, 100);
          if (rollCareerChance(s, 0.3, 'Derby revenge', 'Red card', 'Escaped a card', rng)) {
            s.popularity = clamp(s.popularity - 5, 0, 100);
            s.morale = clamp(s.morale - 5, 0, 100);
            return `🟥 Revenge tasted sweet for four seconds, then the red card came out. Popularity and morale -5, and ${r?.name ?? "your rival"} smiled the whole time.`;
          }
          s.morale = clamp(s.morale + 8, 0, 100);
          return `😈 You got him back, clean enough to escape a card. The derby now has its own documentary crew.`;
        },
      },
      {
        label: "Accept his apology publicly", emoji: "🕊️", consequence: "Integrity +8, popularity +5, the feud cools",
        apply: s => {
          s.integrityBonus += 8;
          s.popularity = clamp(s.popularity + 5, 0, 100);
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 15, 0, 100);
          return "🕊️ You accepted the apology on camera. The adults in the room won today. Integrity +8.";
        },
      },
      {
        label: "Say nothing. Score twice in May.", emoji: "🥶", consequence: "+1 Shooting next season, ice in the veins",
        apply: s => {
          s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) + 1 };
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 10, 0, 100);
          return "🥶 You said nothing. May is circled on your calendar in red ink. +1 Shooting next season.";
        },
      },
    ],
  },
  {
    id: "goat_debate_show",
    emoji: "🎤",
    title: "THE DEBATE SHOW",
    description: "A global sports network offers 2M for one live hour: you versus a panel of pundits arguing that your rival is better. No script, no edits, one microphone.",
    when: s => s.overall >= 85,
    choices: [
      {
        label: "Go on and cook them", emoji: "🔥", consequence: "2M fee", risk: "35% chance a clip goes viral badly: popularity -8",
        apply: (s, _r, rng) => {
          s.netWorth = Math.round((s.netWorth + 2) * 100) / 100;
          if (rollCareerChance(s, 0.35, 'Debate show', 'Bad viral clip', 'Good viral clip', rng)) {
            s.popularity = clamp(s.popularity - 8, 0, 100);
            return "🎤 You went on the debate show and one heated clip went viral for the wrong reasons. 2M banked, popularity -8.";
          }
          s.popularity = clamp(s.popularity + 6, 0, 100);
          return "🔥 You cooked the whole panel live on air. 2M banked and the clip is a permanent argument-ender. Popularity +6.";
        },
      },
      {
        label: "Send a highlight reel instead", emoji: "📼", consequence: "The reel does the talking. Popularity +8",
        apply: s => {
          s.popularity = clamp(s.popularity + 8, 0, 100);
          return "📼 You sent a four-minute highlight reel with no caption. It out-rated the show. Popularity +8.";
        },
      },
      {
        label: "Decline. Legends do not debate.", emoji: "😎", consequence: "Integrity +5, the mystique grows",
        apply: s => {
          s.integrityBonus += 5;
          return "😎 You declined. Legends do not debate. The mystique compounds like interest.";
        },
      },
    ],
  },
  {
    id: "rival_charity_match",
    emoji: "💛",
    title: "TRUCE FOR ONE NIGHT",
    description: "Your rival's foundation asks you to co-headline a charity match for children's hospitals. Same pitch, same team, one night only. The photo of you two in the same shirt would break the internet.",
    when: () => true,
    choices: [
      {
        label: "Play, and split the donation", emoji: "🤝", consequence: "1M donated, popularity +10, integrity +8, the feud softens",
        apply: (s, r) => {
          s.netWorth = Math.round((s.netWorth - 1) * 100) / 100;
          s.popularity = clamp(s.popularity + 10, 0, 100);
          s.integrityBonus += 8;
          s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 20, 0, 100);
          return `💛 One night, one shirt, one cause. You and ${r?.name ?? "your rival"} raised millions for children's hospitals. The feud took the night off.`;
        },
      },
      {
        label: "Play, but start a playful nutmeg war", emoji: "😉", consequence: "The clips are legendary. Popularity +12",
        apply: (s, r) => {
          s.popularity = clamp(s.popularity + 12, 0, 100);
          return `😉 The charity match turned into a nutmeg war with ${r?.name ?? "your rival"}. The kids loved it, the internet melted. Popularity +12.`;
        },
      },
      {
        label: "Send a check, skip the match", emoji: "💸", consequence: "1M donated quietly, integrity +3",
        apply: s => {
          s.netWorth = Math.round((s.netWorth - 1) * 100) / 100;
          s.integrityBonus += 3;
          return "💸 You sent the donation and skipped the cameras. The quiet kind of good. Integrity +3.";
        },
      },
    ],
  },
];

/** A rival choice as the dilemma card soccer has always drawn it. */
function rivalChoiceDilemma(id: string): MoralDilemma {
  const d = SOCCER_RIVALRY_CHOICES.find(c => c.id === id)!;
  return {
    id: d.id,
    emoji: d.emoji,
    title: d.title,
    description: typeof d.description === "string" ? d.description : "",
    choices: d.choices.map(c => (c.risk === undefined
      ? { label: c.label, emoji: c.emoji, consequence: c.consequence }
      : { label: c.label, emoji: c.emoji, consequence: c.consequence, risk: c.risk })),
  };
}

export const MORAL_DILEMMAS: MoralDilemma[] = [
  {
    id: "match_fixing",
    emoji: "🎰",
    title: "MATCH FIXING",
    description: "A mysterious figure approaches you before a big match. He offers €5M to intentionally perform poorly. The money would be untraceable. No one would ever know... probably.",
    choices: [
      { label: "Accept the money", emoji: "💰", consequence: "€5M added to your accounts", risk: "30% chance you are caught: banned for a season and the 5M taken back" },
      { label: "Refuse and report it", emoji: "🛡️", consequence: "Reputation +20, Legacy +10, Fair Play Award" },
      { label: "Refuse silently", emoji: "🤐", consequence: "Walk away. Nothing happens." },
    ],
  },
  {
    id: "ped_offer",
    emoji: "💉",
    title: "PERFORMANCE ENHANCING DRUGS",
    description: "A private trainer you met over the summer, nobody from your club, gets you alone after a session. He offers you an 'undetectable' substance that will boost all your stats by +5 for 3 seasons. \"Nobody ever has to know,\" he whispers.",
    choices: [
      { label: "Take the substance", emoji: "💊", consequence: "All stats +5 for 3 seasons", risk: "20% chance of a failed test each season: banned for a season" },
      { label: "Refuse", emoji: "✋", consequence: "Morale -5, but integrity +10 legacy bonus at retirement" },
    ],
  },
  {
    id: "diving_reputation",
    emoji: "🤿",
    title: "DIVING REPUTATION",
    description: "You've developed a reputation for simulation. Journalists are running front-page stories about your theatrical falls in the box. Pundits are calling you 'the greatest actor in football.'",
    choices: [
      { label: "Embrace the dark arts", emoji: "🎭", consequence: "+2 goals per season from penalties, but reputation -15" },
      { label: "Clean up your game", emoji: "🤝", consequence: "Reputation +10, integrity +5" },
      { label: "Ignore the noise", emoji: "🔇", consequence: "No change, let them talk" },
    ],
  },
  {
    id: "agent_corruption",
    emoji: "🕴️",
    title: "AGENT CORRUPTION",
    description: "Your accountant finds your agent has been skimming double the agreed commission for the last 3 years. That is real money stolen from you, and your agent is sitting in your living room, sweating.",
    choices: [
      { label: "Fire your agent and sue", emoji: "⚖️", consequence: "Legal costs €500k, the stolen money back (up to €3M), and you negotiate your own deals from now on" },
      { label: "Keep your agent: the results are real", emoji: "🤝", consequence: "Swallow the loss, morale -5" },
      { label: "Make them pay some of it back", emoji: "📝", consequence: "Your agent stays, about a third of the money comes back" },
    ],
  },
  {
    id: "pitch_invader",
    emoji: "🏃",
    title: "PITCH INVADER",
    description: "Mid-match, a fan hops the barrier and sprints straight at you, phone out, screaming your name. Stewards are way behind. He's five yards away and closing.",
    choices: [
      { label: "Pose for the selfie", emoji: "🤳", consequence: "Popularity +10, but you concede possession and the crowd loves it" },
      { label: "Juke him like a defender", emoji: "🕺", consequence: "Viral clip! Popularity +15, morale +5" },
      { label: "Push him away hard", emoji: "✋", consequence: "Crowd boos, popularity -10, but stewards praise your composure" },
    ],
  },
  {
    id: "match_fixer_approach",
    emoji: "🎭",
    title: "THE HOTEL BAR",
    description: "A smooth operator finds you at a hotel bar the night before a meaningless end-of-season game. \"Nobody cares about this one. Just miss a penalty if you get one. €2M, cash, tonight.\"",
    choices: [
      { label: "Take the deal", emoji: "💵", consequence: "€2M added instantly", risk: "25% chance a recording leaks: banned for a season and the 2M taken back" },
      { label: "Film him and expose it", emoji: "🎥", consequence: "Hero status! Popularity +25, Fair Play recognition" },
      { label: "Politely decline, tell no one", emoji: "🚪", consequence: "Walk away clean. Nothing happens." },
    ],
  },
  {
    id: "captain_armband_feud",
    emoji: "©️",
    title: "THE ARMBAND WAR",
    description: "The manager is stripping the captaincy from a veteran teammate and offering it to you. The dressing room is split. The veteran hasn't spoken to you in three days.",
    choices: [
      { label: "Accept the armband", emoji: "🎖️", consequence: "Popularity +10 with fans, morale -8 with a chunk of the squad" },
      { label: "Refuse out of respect", emoji: "🙏", consequence: "Dressing room loyalty +, missed leadership bonus" },
      { label: "Broker peace between camps", emoji: "🕊️", consequence: "Morale +10 long term, no armband this season" },
    ],
  },
  {
    id: "tunnel_brawl",
    emoji: "🥊",
    title: "TUNNEL INCIDENT",
    description: "After a brutal loss, an opposition player shoves you in the tunnel and says something about your family. Cameras are everywhere. Your teammates are already grabbing your shirt to hold you back.",
    choices: [
      { label: "Swing back", emoji: "👊", consequence: "Fined two weeks' wages, popularity -10 (your ultras loved it, nobody else did)" },
      { label: "Walk away, report it", emoji: "🚶", consequence: "Federation fines the other player, your reputation +15" },
      { label: "Trash talk, no contact", emoji: "🗣️", consequence: "Fined a week's wages, the clip goes viral either way" },
    ],
  },
  {
    id: "sponsor_scandal",
    emoji: "📸",
    title: "SPONSOR MELTDOWN",
    description: "Your energy drink sponsor just got exposed in a tax fraud scandal. Journalists are calling your phone nonstop asking if you'll cut ties with a €3M-a-year deal.",
    choices: [
      { label: "Cut ties publicly", emoji: "✂️", consequence: "Lose €3M/year income, popularity +15" },
      { label: "Stay quiet, keep the money", emoji: "🤐", consequence: "Keep the deal, popularity -10 as backlash builds" },
      { label: "Donate the year's fee to charity", emoji: "❤️", consequence: "Keep the deal, popularity +20, net worth unchanged this year" },
    ],
  },
  {
    id: "betting_ring_teammate",
    emoji: "🎲",
    title: "AN OLD FRIEND IN TROUBLE",
    description: "Your best mate from the academy, now playing a division below, confesses he owes a betting syndicate a huge sum and they've started asking him about your injury news. He's begging you not to tell anyone.",
    choices: [
      { label: "Report it to the federation", emoji: "📢", consequence: "He gets suspended, integrity +15, morale -5 (you lost a friend)" },
      { label: "Lend him the money quietly", emoji: "💶", consequence: "Net worth -1.5M, loyalty earned, risk buried" },
      { label: "Tell him to fix it himself", emoji: "🤷", consequence: "Nothing happens. You hope it stays that way" },
    ],
  },
  {
    id: "wonderkid_jealousy",
    emoji: "🌟",
    title: "THE NEW WONDERKID",
    description: "The club just paid a fortune for a hyped 18-year-old who plays your exact position. The manager is clearly grooming him to replace you. He's also incredibly likeable, which makes it worse.",
    choices: [
      { label: "Mentor him openly", emoji: "🤝", consequence: "Popularity +15, and the kid never forgets it" },
      { label: "Freeze him out", emoji: "🧊", consequence: "Morale -10, the dressing room turns cold on you" },
      { label: "Focus on yourself, ignore it", emoji: "🎯", consequence: "No change, business as usual" },
    ],
  },
  {
    id: "night_out_photo",
    emoji: "🍾",
    title: "THE NIGHT OUT PHOTO",
    description: "A photo leaks of you out until 4am, three days before a huge cup final. It is blowing up online. Training is in six hours and the manager wants to see you immediately.",
    choices: [
      { label: "Own it, apologize publicly", emoji: "🙇", consequence: "Popularity +5 for honesty, morale -5, fined one week's wages" },
      { label: "Deny everything", emoji: "🙅", consequence: "Story drags on", risk: "35% chance it resurfaces: popularity -15" },
      { label: "Let your agent spin it", emoji: "🎙️", consequence: "Story dies down fast, small net worth cost for the PR team" },
    ],
  },
  // 2026-08-05 storyline expansion (owner request: mafia arc, magazine offer, pitch chaos, more)
  {
    id: "magazine_shoot",
    emoji: "📸",
    title: "THE MAGAZINE CALL",
    description: "A famous magazine wants you on the cover. The tasteful version pays well. The bold version, shirt off with a football under your arm, pays absurdly. Your agent is already laughing.",
    choices: [
      { label: "Tasteful calendar shoot", emoji: "😎", consequence: "2M fee, popularity +10" },
      { label: "The full artistic cover", emoji: "🙈", consequence: "6M fee, popularity +18", risk: "25% chance a sponsor drops you for 2M" },
      { label: "Decline politely", emoji: "🚪", consequence: "Nothing happens. Your grandmother approves." },
    ],
  },
  {
    id: "mafia_cup_ask",
    emoji: "🕴️",
    title: "AN OFFER FROM SERIOUS PEOPLE",
    description: "Two men in beautiful suits find you at a family restaurant. They know your order. They want next month's cup tie thrown. 8M, offshore, untouchable. A small favor between friends, they say.",
    choices: [
      { label: "Take the money", emoji: "💰", consequence: "8M offshore, morale -5. They now consider you a friend.", risk: "They ALWAYS come back" },
      { label: "Refuse and go to the police", emoji: "🚔", consequence: "Federation protection, popularity +20, integrity +15" },
      { label: "Refuse, say nothing", emoji: "🤐", consequence: "They nod and leave. You sleep badly for a week." },
    ],
  },
  {
    id: "mafia_second_ask",
    emoji: "🎩",
    title: "THE FRIENDS RETURN",
    description: "Same restaurant. Same suits. This time it is the title decider they want, and the number is 15M. The smile is thinner now. Friends help friends twice, they say.",
    choices: [
      { label: "Do it one last time", emoji: "💶", consequence: "15M offshore", risk: "50% chance the investigation lands: banned for two seasons, legacy shattered" },
      { label: "Refuse them", emoji: "✋", consequence: "Morale -10, and they mention the first favor on the way out", risk: "40% chance the first fix leaks: banned for a season" },
      { label: "Go to the police, full confession", emoji: "🚔", consequence: "Immunity for testimony, popularity +25, integrity +10, the arc ends" },
    ],
  },
  {
    id: "streaker_proposal",
    emoji: "💍",
    title: "PITCH SIDE PROPOSAL",
    description: "A fan in a full wedding dress clears the hoardings, drops to one knee in the center circle, and holds up a ring the size of a grape. The stadium is HOWLING. The referee has given up.",
    choices: [
      { label: "Say yes as a joke", emoji: "💍", consequence: "The clip breaks the internet. Popularity +15" },
      { label: "Sign her sign, keep it moving", emoji: "🖊️", consequence: "Wholesome moment, popularity +8" },
      { label: "Play on, total professional", emoji: "⚽", consequence: "Pundits praise the focus, morale +3" },
    ],
  },
  {
    id: "deepfake_scandal",
    emoji: "🤖",
    title: "THE DEEPFAKE",
    description: "An AI video of you insulting your own fans is everywhere. It is fake, it is convincing, and your mentions are a war zone. The club wants a response within the hour.",
    choices: [
      { label: "Sue everyone involved", emoji: "⚖️", consequence: "1M legal costs, vindicated in court, popularity +15" },
      { label: "Post a parody of the parody", emoji: "🎭", consequence: "Popularity +20 if it lands", risk: "20% chance it reads wrong and costs 10 popularity" },
      { label: "Ignore it entirely", emoji: "🧘", consequence: "It burns out in a week. Small morale dip." },
    ],
  },
  {
    id: "hometown_statue",
    emoji: "🗿",
    title: "THE STATUE PROBLEM",
    description: "Your hometown commissioned a statue of you. The unveiling photos leak early. It looks like a melted action figure of someone else entirely. The sculptor is very proud.",
    choices: [
      { label: "Quietly fund a redo", emoji: "💶", consequence: "2M cost, the new one is beautiful, popularity +12" },
      { label: "Embrace the meme statue", emoji: "🗿", consequence: "It becomes a pilgrimage site. Popularity +18" },
      { label: "Ask them to take it down", emoji: "🙅", consequence: "The town is hurt. Popularity -5" },
    ],
  },
  {
    id: "haunted_hotel",
    emoji: "👻",
    title: "THE HAUNTED HOTEL",
    description: "Night before the biggest match of the season, half the squad swears the team hotel is haunted. Two defenders are refusing to sleep alone. The manager is furious. Somebody has to lead here.",
    choices: [
      { label: "Lead a squad seance", emoji: "🕯️", consequence: "Team bonding of the strangest kind. Morale +8" },
      { label: "Demand a hotel change", emoji: "🏨", consequence: "Awkward with the club, but everyone sleeps. Morale +3" },
      { label: "Sleep in the team bus", emoji: "🚌", consequence: "The photo goes viral. Popularity +10" },
    ],
  },
  {
    id: "valet_crash",
    emoji: "🔑",
    title: "THE VALET INCIDENT",
    description: "A hotel valet just reversed your hypercar into a fountain at 40 km/h. He is 19, shaking, and pretty sure his life is over. Forty phones are already filming.",
    choices: [
      { label: "Hug him, forgive publicly", emoji: "🤗", consequence: "The clip melts hearts. Popularity +12, the car costs 1.5M" },
      { label: "Insurance war", emoji: "📋", consequence: "Insurance covers the 1.5M, popularity -8, he loses his job" },
      { label: "Gift him a bus pass and a smile", emoji: "🚌", consequence: "Perfect comedy. Popularity +15, the car still costs 1.5M" },
    ],
  },
  {
    id: "wag_reality_show",
    emoji: "📺",
    title: "THE REALITY SHOW",
    description: "A production company offers serious money to film a reality series inside your house. Your partner is excited. Your center back already texted: do NOT do this.",
    choices: [
      { label: "Full season, full access", emoji: "🎬", consequence: "3M fee, popularity +8", risk: "25% chance a dressing-room secret airs: morale -10" },
      { label: "One tasteful episode", emoji: "🎞️", consequence: "1M fee, everyone survives" },
      { label: "Hard no", emoji: "🚪", consequence: "Partner sulks for a week, morale +4 long term" },
    ],
  },
  {
    id: "ultras_tattoo",
    emoji: "🐉",
    title: "THE ULTRAS' DEMAND",
    description: "After your late winner, the ultras unfurl a banner: TATTOO THE CREST OR YOU NEVER LOVED US. They are outside training with a tattoo artist. He seems extremely available.",
    choices: [
      { label: "Get the crest tattooed", emoji: "🐉", consequence: "Popularity +15 here forever. Awkward if you ever transfer" },
      { label: "Henna prank first", emoji: "🖌️", consequence: "Popularity +8 for the joke", risk: "30% chance they find out it washed off: -10" },
      { label: "Respectfully decline", emoji: "🙏", consequence: "Popularity -5, your skin remains yours" },
    ],
  },
  {
    id: "bdor_snub",
    emoji: "🥈",
    title: "THE SNUB",
    description: "Everyone in your camp thought this was your Ballon d'Or. It went to someone else. The cameras cut to your face at the exact wrong moment and the whole world saw it.",
    choices: [
      { label: "Fuel. Pure fuel.", emoji: "🔥", consequence: "+3 to every stat next season, morale -5. Revenge tour begins" },
      { label: "Congratulate the winner beautifully", emoji: "🤝", consequence: "Popularity +10, integrity +5, the high road" },
      { label: "Skip the afterparty, train at midnight", emoji: "🌙", consequence: "The gym photo goes viral. +2 stats next season, popularity +5" },
    ],
  },
  {
    id: "biscuit_gate",
    emoji: "🍪",
    title: "BISCUIT GATE",
    description: "You were photographed enjoying a rival brand's biscuit while your cereal sponsor pays you millions. The internet has named it Biscuit Gate. The sponsor's lawyers have named it a breach.",
    choices: [
      { label: "Apologize with a taste test video", emoji: "🎥", consequence: "Sponsor placated, the video hits huge, popularity +10" },
      { label: "Declare biscuit independence", emoji: "🍪", consequence: "Lose 1M sponsor fee, popularity +15, folk hero status" },
      { label: "Blame a lookalike", emoji: "🥸", consequence: "Nobody believes you, popularity -5, it becomes a meme" },
    ],
  },
  // 2026-08-05 rivalry expansion: the feud gets interactive. Round 796: the
  // four live in SOCCER_RIVALRY_CHOICES above and are drawn from there, in
  // the same four places in this list.
  rivalChoiceDilemma("rival_club_offer"),
  rivalChoiceDilemma("rival_bad_tackle"),
  rivalChoiceDilemma("goat_debate_show"),
  rivalChoiceDilemma("rival_charity_match"),
];

/* Round 850: one zero appearance row for a year he lived without playing it,
   the shape the ban and prison years in advanceProSeason already write. With
   a reason, the reason is the club, the way "BANNED" and "PRISON" are; with
   null he spent the year at his own club (a year lost to injury). */
function yearOutRow(s: CareerState, reason: string | null): SeasonRecord {
  const last = s.seasons[s.seasons.length - 1];
  const row: SeasonRecord = {
    year: (last ? last.year : 2019) + 1, age: s.age,
    club: reason ?? s.currentClub, clubCountry: reason ? "" : s.currentClubCountry, clubTier: reason ? 99 : s.currentClubTier,
    apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
    leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "playing",
    intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  };
  settleReducedRole(s, row);
  interruptSoccerProgramme(s, row);
  return row;
}

/**
 * Round 253: the three roads back from a serious injury, and the whole
 * point of the arc: each one is a real trade, none is free.
 *
 *   0 RUSH IT. You are back in roughly 60% of the time, which means real
 *     matches this season. But a body that is not ready breaks: a setback
 *     costs more weeks than you saved, takes another 3 of pace, and every
 *     rushed return leaves the career permanently more fragile.
 *   1 FOLLOW THE PLAN. The stated weeks, and the honest toll a long
 *     layoff takes (pace -2, physical -1). This is the old behaviour, now
 *     as a deliberate choice rather than the only outcome.
 *   2 THE SPECIALIST. Money buys the best surgeon and a rehab team.
 *     Costs cash, keeps the physical intact and halves the pace loss. Only
 *     offered when he can actually afford it.
 *
 * Every road records the injury in the career's history, so a comeback is
 * something the save remembers rather than a line that scrolls away.
 */
export function applyRehabChoice(prev: CareerState, choiceIndex: number, clubs = FALLBACK_CLUBS): CareerState {
  if (prev.phase !== "rehab_choice" || (readSoccerFarewell(prev) && !prev.pendingRehab && (prev.retired || farewellSeasonComplete(prev)))) return prev;
  const s = { ...prev };
  const r = s.pendingRehab;
  s.pendingRehab = null;
  s.phase = "playing";
  if (!r) return s;
  /* Round 850: a save written before this round can be sitting here with the
     injury year unrecorded, because the season used to be thrown away at this
     stop. Its games are gone, so the year goes on as a zero appearance
     injured row (with its year of money) rather than as matches nobody
     played. A save from this round
     already has the row (written when the injury stopped the season), the age
     check finds it, and nothing is added. */
  s.events = [...s.events];
  const lastRow = s.seasons[s.seasons.length - 1];
  if (lastRow && lastRow.age < s.age) {
    const row = yearOutRow(s, null);
    row.injury = r.name; row.injuryWeeks = r.weeks; row.injurySevere = true;
    if (s.loan) row.onLoanFrom = s.loan.parentClub;
    s.seasons = [...s.seasons, row];
    recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
    settleSoccerPress(s, row);
    simulateSeasonFinances(s, row);
    runTournamentSummer(s, row, row.year, true);
    settleCareerAmbition(s, row);
    settleCareerPreparation(s, row);
    settleCupFirstRotation(s, row);
    Object.assign(s, recordMentorSeason(s, row));
  }

  const history = [...(s.seriousInjuries ?? [])];
  const beforeRehab = calcOverall(s, s.position);

  if (choiceIndex === 0) {
    const backIn = Math.max(2, Math.round(r.weeks * 0.6));
    /* a rushed return breaks down often enough to hurt, not so often that
       the choice is a trap: measured over thousands of careers */
    const setback = Math.random() < 0.45;
    s.rehabFragility = Math.min(0.06, (s.rehabFragility ?? 0) + 0.02);
    if (setback) {
      s.pace = clamp(s.pace - 5, 20, 99);
      s.physical = clamp(s.physical - 2, 20, 99);
      s.morale = clamp(s.morale - 12, 0, 100);
      s.events.push(`⚠️ You came back in ${backIn} weeks and broke down again in training. Pace -5, Physical -2, and the medical staff are not hiding what they think.`);
    } else {
      s.pace = clamp(s.pace - 2, 20, 99);
      s.morale = clamp(s.morale + 4, 0, 100);
      s.events.push(`🏃 Back in ${backIn} weeks instead of ${r.weeks}, and it held. Pace -2, and the manager noticed who wanted it.`);
    }
    history.push({ year: r.year, name: r.name, weeks: setback ? r.weeks + 6 : backIn, path: "rushed", setback });
  } else if (choiceIndex === 2 && r.specialistCost !== null && s.netWorth >= r.specialistCost) {
    s.netWorth = Math.round((s.netWorth - r.specialistCost) * 100) / 100;
    s.pace = clamp(s.pace - 1, 20, 99);
    s.morale = clamp(s.morale + 6, 0, 100);
    s.events.push(`✈️ You paid for the specialist and the full rehab team. ${r.weeks} weeks, done properly: Pace -1 and the knee feels like yours again.`);
    history.push({ year: r.year, name: r.name, weeks: r.weeks, path: "specialist", setback: false });
  } else {
    s.pace = clamp(s.pace - 2, 20, 99);
    s.physical = clamp(s.physical - 1, 20, 99);
    s.events.push(`🏥 ${r.weeks} weeks, the club's plan, no shortcuts. Pace -2, Physical -1, and you walk back in whole.`);
    history.push({ year: r.year, name: r.name, weeks: r.weeks, path: "plan", setback: false });
  }

  s.overall = calcOverall(s, s.position);
  const injurySeason = s.seasons.at(-1);
  if (injurySeason?.year === r.year && injurySeason.type === "playing" && injurySeason.injurySevere === true) {
    s.seasons = [...s.seasons.slice(0, -1), { ...injurySeason, rehabOverall: [beforeRehab, s.overall] }];
  }
  s.seriousInjuries = history;
  if (history.length >= 2) {
    s.events.push(`⭐ That is ${history.length} serious injuries you have come back from.`);
  }
  if (farewellSeasonComplete(s)) {
    s.pendingSummary = s.seasons[s.seasons.length - 1];
    s.phase = "season_summary";
  } else if (r.contractExpired === true && s.contractYearsLeft === 0 && injurySeason?.year === r.year && injurySeason.injurySevere) {
    returnFromLoan(s, clubs, injurySeason.year);
    enterTransferWindow(s, clubs);
  }
  return s;
}

export function applyMoralDilemmaChoice(prev: CareerState, choiceIndex: number): CareerState {
  const s = { ...prev };
  const dilemma = s.pendingMoralDilemma;
  if (!dilemma) return s;

  s.pendingMoralDilemma = null;

  switch (dilemma.id) {
    case "match_fixing": {
      if (choiceIndex === 0) {
        // Accept
        s.netWorth = Math.round((s.netWorth + 5) * 100) / 100;
        s.events = [...s.events, "🎰 Accepted €5M to fix a match..."];
        if (rollCareerChance(s, 0.30, 'Match fixing', 'Caught and banned', 'No investigation')) {
          // Caught! matchFixBanned counts down BEFORE advanceProSeason checks
          // it, so 2 here is one season out, which is what the card says.
          s.matchFixBanned = 2;
          s.popularity = clamp(s.popularity - 40, 0, 100);
          s.morale = clamp(s.morale - 30, 0, 100);
          s.integrityBonus -= 30;
          s.netWorth = Math.round((s.netWorth - 5) * 100) / 100; // fine
          s.events = [...s.events, "🚨 CAUGHT! The match-fixing investigation found you guilty. Banned for next season, the 5M taken back, legacy -30, reputation destroyed."];
          s.socialMediaFollowers = Math.max(0, s.socialMediaFollowers - 5);
        } else {
          s.events = [...s.events, "💰 The money arrived. No one suspects a thing... for now."];
        }
      } else if (choiceIndex === 1) {
        // Report
        s.popularity = clamp(s.popularity + 20, 0, 100);
        s.integrityBonus += 10;
        s.morale = clamp(s.morale + 10, 0, 100);
        s.awards = [...s.awards, { year: s.seasons[s.seasons.length - 1]?.year || 2024, name: "Fair Play Award", emoji: "🛡️" }];
        s.events = [...s.events, "🛡️ Reported the match fixers. Awarded the Fair Play Award! Reputation +20, Legacy +10"];
      } else {
        // Silent
        s.events = [...s.events, "🤐 Walked away from the offer silently."];
      }
      break;
    }
    case "ped_offer": {
      if (choiceIndex === 0) {
        // Take PEDs
        s.pedActive = true;
        s.pedSeasonsRemaining = 3;
        for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) {
          s[k] = clamp(s[k] + 5, 20, 99);
        }
        s.overall = calcOverall(s, s.position);
        s.events = [...s.events, "💊 Started taking performance enhancing substances. All stats +5."];
      } else {
        // Refuse
        s.morale = clamp(s.morale - 5, 0, 100);
        s.integrityBonus += 10;
        s.events = [...s.events, "✋ Refused performance enhancing drugs. Integrity preserved. Legacy +10 at retirement."];
      }
      break;
    }
    case "diving_reputation": {
      if (choiceIndex === 0) {
        // Embrace
        s.divingActive = true;
        s.popularity = clamp(s.popularity - 15, 0, 100);
        s.events = [...s.events, "🎭 Embraced diving. +2 goals/season from penalties, but reputation -15."];
      } else if (choiceIndex === 1) {
        // Clean up
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.integrityBonus += 5;
        s.events = [...s.events, "🤝 Cleaned up your game. Reputation +10, integrity +5."];
      } else {
        // Ignore
        s.events = [...s.events, "🔇 Ignored the diving allegations. Business as usual."];
      }
      break;
    }
    case "agent_corruption": {
      const stolenAmount = Math.round((s.totalEarnings * 0.10) * 100) / 100; // 10% of career earnings stolen
      const recoveredAmount = Math.min(stolenAmount, 3); // cap at 3M
      if (choiceIndex === 0) {
        // Fire and sue
        s.netWorth = Math.round((s.netWorth - 0.5 + recoveredAmount) * 100) / 100;
        /* Round 819 review: fired means fired. "self" is how the life layer
           already records a player who sacked his agent. */
        s.agentId = "self";
        s.events = [...s.events, `⚖️ Fired your agent and sued! Legal costs €500k, recovered €${recoveredAmount.toFixed(1)}M. You read every contract yourself now.`];
        s.morale = clamp(s.morale + 5, 0, 100);
      } else if (choiceIndex === 1) {
        // Keep the agent
        s.events = [...s.events, "🤝 Kept your agent despite the theft. The results are real, the trust is not."];
        s.morale = clamp(s.morale - 5, 0, 100);
      } else {
        // Some of it back
        s.netWorth = Math.round((s.netWorth + recoveredAmount * 0.3) * 100) / 100;
        s.events = [...s.events, `📝 Your agent stays and pays back €${(recoveredAmount * 0.3).toFixed(1)}M.`];
      }
      break;
    }
    case "pitch_invader": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.events = [...s.events, "🤳 Stopped for the selfie mid-match. The crowd adored it."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.morale = clamp(s.morale + 5, 0, 100);
        s.events = [...s.events, "🕺 Juked the pitch invader like a seasoned defender. Viral clip! Popularity +15."];
      } else {
        s.popularity = clamp(s.popularity - 10, 0, 100);
        s.events = [...s.events, "✋ Shoved the invader away hard. Crowd booed, but stewards praised your composure."];
      }
      break;
    }
    case "match_fixer_approach": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth + 2) * 100) / 100;
        s.events = [...s.events, "💵 Took €2M from the fixer to miss a penalty..."];
        if (rollCareerChance(s, 0.25, 'Fixer offer', 'Recording leaked', 'Recording stayed hidden')) {
          s.matchFixBanned = 2;
          s.popularity = clamp(s.popularity - 35, 0, 100);
          s.morale = clamp(s.morale - 25, 0, 100);
          s.integrityBonus -= 25;
          s.netWorth = Math.round((s.netWorth - 2) * 100) / 100;
          s.events = [...s.events, "🚨 A recording leaked! Caught match-fixing. Banned for next season, the 2M taken back, reputation in ruins."];
        } else {
          s.events = [...s.events, "🤐 The recording never surfaced. You got away with it, for now."];
        }
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 25, 0, 100);
        s.integrityBonus += 15;
        s.awards = [...s.awards, { year: s.seasons[s.seasons.length - 1]?.year || 2024, name: "Fair Play Award", emoji: "🛡️" }];
        s.events = [...s.events, "🎥 Filmed the fixer and exposed him. Hero status! Popularity +25."];
      } else {
        s.events = [...s.events, "🚪 Declined the offer quietly and said nothing."];
      }
      break;
    }
    case "captain_armband_feud": {
      if (choiceIndex === 0) {
        /* Round 819 review: accepting the armband gives you the armband, on
           the same fields the Round 244 captaincy arc keeps, so the badge,
           the stint counter and the cabinet line all follow it. The gate
           never offers this to a player who is already captain. */
        if (!(s.isClubCaptain ?? false) && !s.loan) {
          s.isClubCaptain = true;
          s.captainClub = s.currentClub;
          s.captainSeasons = 0;
        }
        s.isLeader = true;
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.morale = clamp(s.morale - 8, 0, 100);
        s.events = [...s.events, "🎖️ Accepted the captaincy. Fans love it, some teammates resent it."];
      } else if (choiceIndex === 1) {
        s.morale = clamp(s.morale + 8, 0, 100);
        s.events = [...s.events, "🙏 Refused the armband out of respect for the veteran. Dressing room loyalty grows."];
      } else {
        s.morale = clamp(s.morale + 10, 0, 100);
        s.events = [...s.events, "🕊️ Brokered peace between the manager and the veteran. No armband, but harmony restored."];
      }
      break;
    }
    case "tunnel_brawl": {
      /* Round 819 review: the card promised a ban and a fine that never
         landed. The season sim has no match bans, so the punishment is the
         fine, in wages, the way the night out photo fines you. */
      const weekFine = Math.max(0.02, s.weeklyWage / 1000000);
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity - 10, 0, 100);
        s.netWorth = Math.round((s.netWorth - weekFine * 2) * 100) / 100;
        s.events = [...s.events, "👊 Swung back in the tunnel. Fined two weeks' wages. Your ultras loved it, everyone else didn't."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.integrityBonus += 10;
        s.events = [...s.events, "🚶 Walked away and reported the incident. The federation fined the other player. Reputation +15."];
      } else {
        s.netWorth = Math.round((s.netWorth - weekFine) * 100) / 100;
        s.events = [...s.events, "🗣️ Traded words but kept your hands to yourself. Fined a week's wages, and the clip went viral anyway."];
      }
      break;
    }
    case "sponsor_scandal": {
      if (choiceIndex === 0) {
        /* Round 473: this used to take 3 off sponsorshipIncome, which is
           recomputed from scratch at the top of every season, so the deal you
           publicly walked away from was back in your account by the summer.
           The deal itself is what ends. */
        s.sponsorBonus = Math.round(((s.sponsorBonus ?? 0) - 3) * 100) / 100;
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "✂️ Cut ties with the sponsor publicly. Lost €3M/year, popularity +15."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity - 10, 0, 100);
        s.events = [...s.events, "🤐 Kept the sponsor money and stayed quiet. Backlash is building."];
      } else {
        s.popularity = clamp(s.popularity + 20, 0, 100);
        s.events = [...s.events, "❤️ Donated the year's sponsor fee to charity. Popularity +20, deal intact."];
      }
      break;
    }
    case "betting_ring_teammate": {
      if (choiceIndex === 0) {
        s.integrityBonus += 15;
        s.morale = clamp(s.morale - 5, 0, 100);
        s.events = [...s.events, "📢 Reported your old friend's betting debt to the federation. He was suspended. Integrity +15."];
      } else if (choiceIndex === 1) {
        s.netWorth = Math.round((s.netWorth - 1.5) * 100) / 100;
        s.morale = clamp(s.morale + 5, 0, 100);
        s.events = [...s.events, "💶 Quietly lent your old friend €1.5M to clear his debt. Loyalty earned."];
      } else {
        s.events = [...s.events, "🤷 Told him to sort it out himself. You have not heard from him since."];
      }
      break;
    }
    case "wonderkid_jealousy": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "🤝 Mentored the wonderkid openly. Popularity +15, and the kid will not forget it."];
      } else if (choiceIndex === 1) {
        s.morale = clamp(s.morale - 10, 0, 100);
        s.events = [...s.events, "🧊 Froze out the wonderkid. The dressing room noticed, and morale took the hit."];
      } else {
        s.events = [...s.events, "🎯 Ignored the drama and focused on your own game."];
      }
      break;
    }
    case "night_out_photo": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 5, 0, 100);
        s.morale = clamp(s.morale - 5, 0, 100);
        s.netWorth = Math.round((s.netWorth - Math.max(0.02, s.weeklyWage / 1000000)) * 100) / 100;
        s.events = [...s.events, "🙇 Owned up publicly and apologized. Fined a week's wages, popularity +5 for honesty."];
      } else if (choiceIndex === 1) {
        s.events = [...s.events, "🙅 Denied everything. The story might resurface later."];
        if (rollCareerChance(s, 0.35, 'Public denial', 'Story resurfaced', 'Story stayed quiet')) {
          s.popularity = clamp(s.popularity - 15, 0, 100);
          s.events = [...s.events, "📰 The denial didn't hold. Story resurfaced. Popularity -15."];
        }
      } else {
        s.netWorth = Math.round((s.netWorth - 0.1) * 100) / 100;
        s.events = [...s.events, "🎙️ Let your agent's PR team spin it. Story died down quickly."];
      }
      break;
    }
    case "magazine_shoot": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth + 2) * 100) / 100;
        s.totalEarnings += 2;
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.events = [...s.events, "😎 The tasteful calendar sells out in a week. 2M and popularity +10."];
      } else if (choiceIndex === 1) {
        s.netWorth = Math.round((s.netWorth + 6) * 100) / 100;
        s.totalEarnings += 6;
        s.popularity = clamp(s.popularity + 18, 0, 100);
        if (rollCareerChance(s, 0.25, 'Magazine shoot', 'Sponsor left', 'Sponsor stayed')) {
          s.netWorth = Math.round((s.netWorth - 2) * 100) / 100;
          s.events = [...s.events, "🙈 The artistic cover breaks the internet. 6M earned, popularity +18... and a family-brand sponsor quietly walked, costing 2M."];
        } else {
          s.events = [...s.events, "🙈 The artistic cover breaks the internet. 6M earned, popularity +18. Your agent has the cover framed in his office."];
        }
      } else {
        s.events = [...s.events, "🚪 Declined the shoot. Your grandmother frames the polite refusal letter."];
      }
      break;
    }
    case "mafia_cup_ask": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth + 8) * 100) / 100;
        s.mafiaStage = 1;
        s.morale = clamp(s.morale - 5, 0, 100);
        s.events = [...s.events, "💰 The cup tie slipped away. 8M appeared offshore. You are now a friend of serious people."];
      } else if (choiceIndex === 1) {
        s.mafiaStage = 2;
        s.popularity = clamp(s.popularity + 20, 0, 100);
        s.integrityBonus += 15;
        s.events = [...s.events, "🚔 You went straight to the police. Federation protection, national praise, and the suits vanished. Popularity +20."];
      } else {
        s.events = [...s.events, "🤐 You refused and said nothing. The suits nodded politely. Somewhere, a file with your name stays open."];
      }
      break;
    }
    case "mafia_second_ask": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth + 15) * 100) / 100;
        s.mafiaStage = 2;
        if (rollCareerChance(s, 0.5, 'Second offer', 'Investigation landed', 'Investigation missed')) {
          s.matchFixBanned = 3;
          s.popularity = clamp(s.popularity - 40, 0, 100);
          s.integrityBonus -= 40;
          s.events = [...s.events, "🚨 THE INVESTIGATION LANDED. Betting patterns, wiretaps, everything. BANNED FOR TWO SEASONS. You kept the 15M and lost your name."];
        } else {
          s.events = [...s.events, "💶 The title decider slipped away. 15M offshore. The suits toast you from a distance. You check the news every morning."];
        }
      } else if (choiceIndex === 1) {
        s.mafiaStage = 2;
        if (rollCareerChance(s, 0.4, 'Refusing the offer', 'First fix leaked', 'First fix stayed hidden')) {
          s.matchFixBanned = 2;
          s.popularity = clamp(s.popularity - 30, 0, 100);
          s.integrityBonus -= 25;
          s.events = [...s.events, "🗞️ You refused, and the first fix leaked within a month. BANNED FOR A SEASON. The money was never worth this."];
        } else {
          s.morale = clamp(s.morale - 10, 0, 100);
          s.events = [...s.events, "✋ You refused. On the way out, one suit mentioned the cup tie by date. You have not slept properly since."];
        }
      } else {
        s.mafiaStage = 2;
        s.popularity = clamp(s.popularity + 25, 0, 100);
        s.integrityBonus += 10;
        s.transferSituation = s.transferSituation ?? null;
        s.events = [...s.events, "🚔 Full confession, full cooperation, immunity for testimony. The network falls, and you sleep like a baby. Popularity +25."];
      }
      break;
    }
    case "streaker_proposal": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "💍 You said yes as a joke. The clip has 80 million views. You are now engaged to a stranger, legally speaking, in zero countries."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 8, 0, 100);
        s.events = [...s.events, "🖊️ Signed the sign, hugged the steward who finally arrived. Wholesome scenes. Popularity +8."];
      } else {
        s.morale = clamp(s.morale + 3, 0, 100);
        s.events = [...s.events, "⚽ You played on like nothing happened. The pundits called it elite mentality."];
      }
      break;
    }
    case "deepfake_scandal": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth - 1) * 100) / 100;
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "⚖️ You sued and won. The court statement trended. Popularity +15, lawyers +1M."];
      } else if (choiceIndex === 1) {
        if (rollCareerChance(s, 0.2, 'Parody response', 'Backlash', 'Response landed')) {
          s.popularity = clamp(s.popularity - 10, 0, 100);
          s.events = [...s.events, "🎭 The parody video read wrong. Think pieces everywhere. Popularity -10."];
        } else {
          s.popularity = clamp(s.popularity + 20, 0, 100);
          s.events = [...s.events, "🎭 Your parody of the deepfake was funnier than the deepfake. Internet won. Popularity +20."];
        }
      } else {
        s.morale = clamp(s.morale - 3, 0, 100);
        s.events = [...s.events, "🧘 You ignored it and it burned out in a week, like your media officer promised."];
      }
      break;
    }
    case "hometown_statue": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth - 2) * 100) / 100;
        s.popularity = clamp(s.popularity + 12, 0, 100);
        s.events = [...s.events, "💶 You quietly paid for a proper statue. The new unveiling made the town cry. Popularity +12."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 18, 0, 100);
        s.events = [...s.events, "🗿 You embraced the cursed statue. It is now a pilgrimage site with its own hashtag. Popularity +18."];
      } else {
        s.popularity = clamp(s.popularity - 5, 0, 100);
        s.events = [...s.events, "🙅 The statue came down. The sculptor gave seventeen interviews about betrayal. Popularity -5."];
      }
      break;
    }
    case "haunted_hotel": {
      if (choiceIndex === 0) {
        s.morale = clamp(s.morale + 8, 0, 100);
        s.events = [...s.events, "🕯️ You led a squad seance at 1am. Nothing appeared except team chemistry. Morale +8."];
      } else if (choiceIndex === 1) {
        s.morale = clamp(s.morale + 3, 0, 100);
        s.events = [...s.events, "🏨 You made the club switch hotels at midnight. Everyone slept. The kit man still talks about the ghost."];
      } else {
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.events = [...s.events, "🚌 You slept in the team bus. The photo of you wrapped in a training bib went viral. Popularity +10."];
      }
      break;
    }
    case "valet_crash": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth - 1.5) * 100) / 100;
        s.popularity = clamp(s.popularity + 12, 0, 100);
        s.events = [...s.events, "🤗 You hugged the shaking valet on camera. The clip melted hearts. Popularity +12, hypercar -1.5M."];
      } else if (choiceIndex === 1) {
        /* Round 819 review: the insurance covers the crash, it does not pay
           you 1.5M on top of a car that cost you nothing. */
        s.popularity = clamp(s.popularity - 8, 0, 100);
        s.events = [...s.events, "📋 Insurance covered the 1.5M. The valet lost his job and the internet chose his side. Popularity -8."];
      } else {
        s.netWorth = Math.round((s.netWorth - 1.5) * 100) / 100;
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "🚌 You handed him a bus pass and said maybe stick to these. Comedy gold. Popularity +15."];
      }
      break;
    }
    case "wag_reality_show": {
      if (choiceIndex === 0) {
        s.netWorth = Math.round((s.netWorth + 3) * 100) / 100;
        s.totalEarnings += 3;
        s.popularity = clamp(s.popularity + 8, 0, 100);
        if (rollCareerChance(s, 0.25, 'Reality show', 'Secret aired', 'Secrets stayed private')) {
          s.morale = clamp(s.morale - 10, 0, 100);
          s.events = [...s.events, "🎬 The show was a hit... until episode six aired a dressing-room story. Training is FROSTY. Morale -10."];
        } else {
          s.events = [...s.events, "🎬 The show was a hit and nobody got burned. 3M earned, popularity +8."];
        }
      } else if (choiceIndex === 1) {
        s.netWorth = Math.round((s.netWorth + 1) * 100) / 100;
        s.totalEarnings += 1;
        s.events = [...s.events, "🎞️ One tasteful episode. Everyone survived. 1M earned."];
      } else {
        s.morale = clamp(s.morale + 4, 0, 100);
        s.events = [...s.events, "🚪 Hard no on the cameras. A week of sulking, then peace. Morale +4."];
      }
      break;
    }
    case "ultras_tattoo": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "🐉 You got the crest tattooed live outside training. The ultras wept. Popularity +15, forever."];
      } else if (choiceIndex === 1) {
        if (rollCareerChance(s, 0.3, 'Tattoo prank', 'Prank discovered', 'Prank went unnoticed')) {
          s.popularity = clamp(s.popularity - 10, 0, 100);
          s.events = [...s.events, "🖌️ The henna washed off at the pool and someone had a camera. The ultras are NOT laughing. Popularity -10."];
        } else {
          s.popularity = clamp(s.popularity + 8, 0, 100);
          s.events = [...s.events, "🖌️ The henna prank landed perfectly and you got the real one later. Popularity +8."];
        }
      } else {
        s.popularity = clamp(s.popularity - 5, 0, 100);
        s.events = [...s.events, "🙏 You respectfully declined the needle. The banner next week just said FINE."];
      }
      break;
    }
    case "bdor_snub": {
      s.bdorSnubFuel = false;
      if (choiceIndex === 0) {
        s.morale = clamp(s.morale - 5, 0, 100);
        s.statBoostNextSeason = { pace: 3, shooting: 3, passing: 3, dribbling: 3, defending: 3, physical: 3, reflexes: 3 };
        s.events = [...s.events, "🔥 You printed the final voting and taped it inside your locker. +3 EVERYTHING next season. The revenge tour is on."];
      } else if (choiceIndex === 1) {
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.integrityBonus += 5;
        s.events = [...s.events, "🤝 Your congratulation speech was so classy it trended above the winner. Popularity +10."];
      } else {
        s.popularity = clamp(s.popularity + 5, 0, 100);
        s.statBoostNextSeason = { pace: 2, shooting: 2, passing: 2, dribbling: 2, defending: 2, physical: 2, reflexes: 2 };
        s.events = [...s.events, "🌙 You skipped the afterparty and the midnight gym photo went viral. +2 stats next season."];
      }
      break;
    }
    case "biscuit_gate": {
      if (choiceIndex === 0) {
        s.popularity = clamp(s.popularity + 10, 0, 100);
        s.events = [...s.events, "🎥 The apology taste-test video got 40 million views. The sponsor renewed early. Popularity +10."];
      } else if (choiceIndex === 1) {
        s.netWorth = Math.round((s.netWorth - 1) * 100) / 100;
        s.popularity = clamp(s.popularity + 15, 0, 100);
        s.events = [...s.events, "🍪 You declared biscuit independence at a press conference. Lost 1M, became a folk hero. Popularity +15."];
      } else {
        s.popularity = clamp(s.popularity - 5, 0, 100);
        s.events = [...s.events, "🥸 The lookalike defense fooled no one. The meme lives forever. Popularity -5."];
      }
      break;
    }
    case "rival_club_offer":
    case "rival_bad_tackle":
    case "goat_debate_show":
    case "rival_charity_match": {
      /* Round 796: careerRivalryChoices.ts runs the option. Any index past
         the second one lands on the third, the way the old if/else chain
         always fell through to its last branch. */
      const idx = choiceIndex === 0 || choiceIndex === 1 ? choiceIndex : 2;
      const line = resolveRivalryChoice(s, s.rival, dilemma.id, idx, SOCCER_RIVALRY_CHOICES, Math.random);
      if (line !== null) s.events = [...s.events, line];
      /* Round 819 review: "Join forces with your rival" promises the
         transfer, and it used to bank the bonus and leave you where you
         were. The move itself happens on Continue (dismissMoralDilemma),
         which has the club list; the shared choice above is untouched. */
      if (dilemma.id === "rival_club_offer" && idx === 0 && s.rival?.club && !s.rival.retired && s.rival.club !== s.currentClub) {
        s.pendingRivalMove = s.rival.club;
      }
      break;
    }
  }

  // Stay on moral_dilemma phase, UI calls dismissMoralDilemma to continue
  s.phase = "moral_dilemma";
  return s;
}

export function dismissMoralDilemma(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  s.pendingMoralDilemma = null;
  /* Round 819 review: you said yes to your rival's club, so you sign there
     now, the way any accepted offer signs: a four year deal at their going
     rate or your current wage if higher, then the existing age/form policy.
     Their fee and your agent's cut apply; the armband stays behind.
     This summer's window is spent on that move. */
  if (s.pendingRivalMove) {
    const name = s.pendingRivalMove;
    s.pendingRivalMove = null;
    const nextYear = (s.seasons[s.seasons.length - 1]?.year ?? 2024) + 1;
    const club = adjustClubsForYear(clubs, nextYear).find(c => c.name === name) ?? clubs.find(c => c.name === name);
    if (club && club.name !== s.currentClub) {
      const moved = acceptOffer(s, {
        club, contractYears: 4,
        wage: soccerTransferTerms(s, Math.max(s.weeklyWage, wageForTier(club.tier, s.overall)), 4).wage,
        transferFee: realisticTransferFee(s.overall, s.age),
      }, true);
      moved.events = [...s.events, ...moved.events];
      return moved;
    }
    s.events = [...s.events, "📞 The move to your rival's club fell through at the last minute. You stay put, bonus banked."];
  }
  // Continue to random events → transfer window
  const events = generateRandomEvents(s);
  if (events.length > 0) {
    s.pendingEvents = events;
    s.phase = "random_events";
    return s;
  }
  enterTransferWindow(s, clubs);
  return s;
}

function tryTriggerMoralDilemma(s: CareerState): boolean {
  if (s.age < 20 || s.retired) return false;
  // This is checked once per season advance, so at most one dilemma fires per
  // season here, matching "1-2 per season max" in practice, since a rivalry
  // or other event can occasionally also land the same season.
  // ~20% chance per season after age 20. Over a long career, the pool of 24
  // dilemmas can repeat once exhausted so drama doesn't dry up late in a save.
  // The mafia arc and a Ballon d'Or snub jump the queue: they are follow-ups
  // the player is waiting on, not random flavor.
  if ((s.mafiaStage ?? 0) === 1 && !s.moralDilemmasTriggered.includes("mafia_second_ask") && Math.random() < 0.6) {
    const second = MORAL_DILEMMAS.find(d => d.id === "mafia_second_ask");
    if (second) {
      s.pendingMoralDilemma = second;
      s.moralDilemmasTriggered = [...s.moralDilemmasTriggered, second.id];
      return true;
    }
  }
  /* Round 819 review: only on the close of the season the podium came in.
     bdorSnubFuel is never cleared by anything but this dilemma, so before
     this check every save with a 2nd or 3rd place years ago got "THE SNUB"
     the first time the dilemmas could reach it. */
  const closedRank = s.seasons[s.seasons.length - 1]?.ballonDorRank;
  if (s.bdorSnubFuel && (closedRank === 2 || closedRank === 3) && !s.moralDilemmasTriggered.includes("bdor_snub")) {
    const snub = MORAL_DILEMMAS.find(d => d.id === "bdor_snub");
    if (snub) {
      s.pendingMoralDilemma = snub;
      s.moralDilemmasTriggered = [...s.moralDilemmasTriggered, snub.id];
      return true;
    }
  }
  if (Math.random() > 0.30) return false;

  // Prefer dilemmas not yet seen; once every one has fired, allow repeats.
  const unseen = MORAL_DILEMMAS.filter(d => !s.moralDilemmasTriggered.includes(d.id));
  const pool = unseen.length > 0 ? unseen : MORAL_DILEMMAS;

  // Filter contextually
  const eligible = pool.filter(d => {
    if (d.id === "match_fixing" && s.currentClubTier > 2) return false; // only big clubs
    if (d.id === "match_fixer_approach" && s.currentClubTier > 3) return false;
    if (d.id === "ped_offer" && s.overall > 90) return false; // already elite
    if (d.id === "diving_reputation" && s.position === "GK") return false;
    if (d.id === "agent_corruption" && (s.totalEarnings < 5 || s.agentId === "self")) return false; // need some earnings, and an agent
    if (d.id === "betting_ring_teammate" && s.totalEarnings < 2) return false;
    if (d.id === "wonderkid_jealousy" && s.age < 24) return false; // need a few seasons in
    if (d.id === "captain_armband_feud" && (s.age < 23 || (s.isClubCaptain ?? false))) return false;
    if (d.id === "rival_club_offer" && (!s.rival?.club || s.rival.club === s.currentClub)) return false; // the move needs somewhere to go
    if (d.id === "sponsor_scandal" && !s.sponsorDeal && s.sponsorshipIncome <= 0) return false;
    // 2026-08-05 expansion rules
    if (d.id === "magazine_shoot" && (s.popularity < 50 || s.age < 21)) return false;
    if (d.id === "mafia_cup_ask" && ((s.mafiaStage ?? 0) !== 0 || s.currentClubTier > 3)) return false;
    if (d.id === "mafia_second_ask") return false; // only via the priority path above
    if (d.id === "bdor_snub") return false;        // only via the priority path above
    if (d.id === "ultras_tattoo" && s.age < 24) return false;
    if (d.id === "wag_reality_show" && !s.hasRelationship) return false;
    if (d.id === "valet_crash" && !s.purchasedItems.some(i => i === "hypercar" || i === "sports_car" || i === "supercar_collection")) return false;
    if (d.id === "hometown_statue" && s.popularity < 70) return false;
    if (d.id === "biscuit_gate" && !s.sponsorDeal && s.sponsorshipIncome <= 0) return false;
    /* Round 796: the four rival dilemmas gate through the shared engine: a
       rival on the save who is still playing, plus each one's own condition
       (24 or older for the enemy's call, 85 overall for the debate show). */
    const rivalChoice = SOCCER_RIVALRY_CHOICES.find(c => c.id === d.id);
    if (rivalChoice && !rivalryChoiceOpen(s, s.rival, rivalChoice)) return false;
    return true;
  });
  if (eligible.length === 0) return false;

  s.pendingMoralDilemma = pick(eligible);
  s.moralDilemmasTriggered = [...s.moralDilemmasTriggered, s.pendingMoralDilemma.id];
  return true;
}

/* ─── Social Media Action System ─── */
/* Round 835: what a post does, which deal your following has earned and the
   cover offer are the shared rules in careerSocial.ts and careerBrand.ts. The
   seven posts, the five deals (kept under the tier ids live saves hold) and
   the cover offer's terms are soccer's data in soccerCareerBrand.ts. Every
   name below is kept, with the same shape, so no caller can tell. */
export type SocialMediaAction = SocialPostDef;
export type { SponsorshipTier };
export { SPONSORSHIP_TIERS };
export { SOCIAL_MEDIA_ACTIONS, SOCCER_COVER } from "./soccerCareerBrand";

export function applySocialMediaAction(prev: CareerState, actionId: string): CareerState {
  const s = { ...prev };
  if (!applySocialPost(s, actionId, SOCCER_SOCIAL)) return s;
  updateBrandRung(s, SOCCER_BRAND);
  stageCoverOffer(s, SOCCER_BRAND);
  // Stay on the social media screen: the cover offer, if staged, shows there,
  // and the screen's Continue (dismissSocialMediaPhase) moves the summer on.
  s.phase = "social_media_action";
  return s;
}

export function handleCoverAthleteDecision(prev: CareerState, accept: boolean): CareerState {
  const s = { ...prev };
  decideCoverOffer(s, accept, SOCCER_BRAND);
  // Will continue via dismissSocialMediaPhase
  s.phase = "social_media_action";
  return s;
}

/* ─── Flags ─── */
const FLAG_MAP: Record<string, string> = {
  "England": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "Spain": "🇪🇸", "France": "🇫🇷", "Germany": "🇩🇪",
  "Brazil": "🇧🇷", "Argentina": "🇦🇷", "Portugal": "🇵🇹", "Italy": "🇮🇹",
  "Netherlands": "🇳🇱", "USA": "🇺🇸", "Mexico": "🇲🇽", "Japan": "🇯🇵",
  "South Korea": "🇰🇷", "Nigeria": "🇳🇬", "Senegal": "🇸🇳", "Ghana": "🇬🇭",
  "Morocco": "🇲🇦", "Colombia": "🇨🇴", "Uruguay": "🇺🇾", "Belgium": "🇧🇪",
  "Croatia": "🇭🇷", "Denmark": "🇩🇰", "Sweden": "🇸🇪", "Norway": "🇳🇴",
  "Switzerland": "🇨🇭", "Austria": "🇦🇹", "Scotland": "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "Wales": "🏴󠁧󠁢󠁷󠁬󠁳󠁿",
  "Ireland": "🇮🇪", "Poland": "🇵🇱", "Czech Republic": "🇨🇿", "Serbia": "🇷🇸",
  "Romania": "🇷🇴", "Greece": "🇬🇷", "Turkey": "🇹🇷", "Russia": "🇷🇺",
  "Ukraine": "🇺🇦", "Australia": "🇦🇺", "New Zealand": "🇳🇿", "Canada": "🇨🇦",
  "Jamaica": "🇯🇲", "Costa Rica": "🇨🇷", "Ecuador": "🇪🇨", "Peru": "🇵🇪",
  "Chile": "🇨🇱", "Cameroon": "🇨🇲", "Ivory Coast": "🇨🇮", "Egypt": "🇪🇬",
  "Algeria": "🇩🇿", "Tunisia": "🇹🇳",
  // Round 54 expansion: more flags, more nations, more everything
  "Saudi Arabia": "🇸🇦", "Qatar": "🇶🇦", "UAE": "🇦🇪", "Iran": "🇮🇷",
  "Iraq": "🇮🇶", "Israel": "🇮🇱", "China": "🇨🇳", "India": "🇮🇳",
  "Indonesia": "🇮🇩", "Thailand": "🇹🇭", "Vietnam": "🇻🇳", "Malaysia": "🇲🇾",
  "Philippines": "🇵🇭", "Singapore": "🇸🇬", "Uzbekistan": "🇺🇿", "Kazakhstan": "🇰🇿",
  "Georgia": "🇬🇪", "Armenia": "🇦🇲", "Azerbaijan": "🇦🇿", "South Africa": "🇿🇦",
  "Kenya": "🇰🇪", "Ethiopia": "🇪🇹", "Tanzania": "🇹🇿", "Angola": "🇦🇴",
  "Mozambique": "🇲🇿", "DR Congo": "🇨🇩", "Mali": "🇲🇱", "Burkina Faso": "🇧🇫",
  "Guinea": "🇬🇳", "Gabon": "🇬🇦", "Zambia": "🇿🇲", "Zimbabwe": "🇿🇼",
  "Venezuela": "🇻🇪", "Bolivia": "🇧🇴", "Paraguay": "🇵🇾", "Panama": "🇵🇦",
  "Honduras": "🇭🇳", "El Salvador": "🇸🇻", "Guatemala": "🇬🇹", "Haiti": "🇭🇹",
  "Trinidad and Tobago": "🇹🇹", "Iceland": "🇮🇸", "Finland": "🇫🇮", "Slovakia": "🇸🇰",
  "Slovenia": "🇸🇮", "Hungary": "🇭🇺", "Bulgaria": "🇧🇬", "Albania": "🇦🇱",
  "Bosnia": "🇧🇦", "North Macedonia": "🇲🇰", "Montenegro": "🇲🇪", "Kosovo": "🇽🇰",
  "Cuba": "🇨🇺", "Dominican Republic": "🇩🇴", "Monaco": "🇲🇨", "Luxembourg": "🇱🇺",
  "Cyprus": "🇨🇾", "Malta": "🇲🇹", "Estonia": "🇪🇪", "Latvia": "🇱🇻",
  "Lithuania": "🇱🇹", "Moldova": "🇲🇩",
};
export function getFlag(country: string): string { return FLAG_MAP[country] || "🏳️"; }

/* ─── Helpers ─── */
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
// Old rival events still own these draws. A bare Math.random() call is
// discarded by the production bundler, moving every later random outcome.
function consumeRivalDraw() {
  if (!Number.isFinite(Math.random())) throw new RangeError("Invalid rival draw");
}
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
/* Round 1013: the market's draw rule. Club Manager filled four leagues to
   their full lineups, which put 50 new clubs into tier 4 at once. A plain
   pick would hand those four leagues 42% of every tier 4 offer and crowd out
   the rest of the world, so the market first draws a league (within the
   tier), weighted by its club count capped at LEAGUE_DRAW_CAP, then a club
   inside it. 5 is the largest league group in any tier of the raw hand
   list, so on that list every club keeps exactly its old chance. It is not
   neutral everywhere, and simCareerClubPool pins where it is not: after
   era rules the Premier League's tier 3 holds 6 or 7 hand clubs in some
   seasons (to 1996, 2007 to 2009, 2017 to 2021), and those clubs keep 5/6
   or 5/7 of that group's old share. On the full pool every hand tier 4
   club outside the four leagues goes from 1/87 to 1/100 of tier 4 draws,
   and the hand clubs inside them now share their league's 5 with the new
   clubs (Norwich 1/440, Brentford and Palace 1/160, Betis and Celta 1/260,
   Cruzeiro and Santos 1/280). Always two Math.random calls. */
export const LEAGUE_DRAW_CAP = 5;
export function leagueDrawGroups(candidates: ClubData[]): { key: string; clubs: ClubData[]; weight: number }[] {
  const groups = new Map<string, ClubData[]>();
  for (const club of candidates) {
    const key = `${club.league}|${club.tier}`;
    const list = groups.get(key);
    if (list) list.push(club); else groups.set(key, [club]);
  }
  return [...groups].map(([key, clubs]) => ({ key, clubs, weight: Math.min(clubs.length, LEAGUE_DRAW_CAP) }));
}
export function pickAcrossLeagues(candidates: ClubData[]): ClubData {
  const groups = leagueDrawGroups(candidates);
  if (!groups.length) return candidates[0];
  let r = Math.random() * groups.reduce((s, g) => s + g.weight, 0);
  let chosen = groups[groups.length - 1];
  for (const g of groups) {
    if (r < g.weight) { chosen = g; break; }
    r -= g.weight;
  }
  return chosen.clubs[Math.floor(Math.random() * chosen.clubs.length)];
}

/* ─── Club helpers ─── */
export function getClubsByTier(clubs: ClubData[], tier: number): ClubData[] {
  return clubs.filter(c => c.tier === tier);
}

export function getYouthAcademyClub(clubs: ClubData[], nationality: string, overall?: number): ClubData {
  clubs = clubs.filter(club => careerClubAllowed(club));
  const ovr = overall ?? 50;
  
  if (ovr >= 75) {
    // Elite: top 6 club from player's country, or any elite club
    const eliteFromHome = clubs.filter(c => c.country === nationality && c.tier === 1 && ELITE_CLUBS.includes(c.name));
    if (eliteFromHome.length > 0) return pick(eliteFromHome);
    const anyT1Home = clubs.filter(c => c.country === nationality && c.tier === 1);
    if (anyT1Home.length > 0) return pick(anyT1Home);
    const anyElite = clubs.filter(c => ELITE_CLUBS.includes(c.name));
    if (anyElite.length > 0) return pick(anyElite);
    return pickAcrossLeagues(getClubsByTier(clubs, 1));
  }
  if (ovr >= 66) {
    // Good club academy (Tier 1-2)
    const homeTiers = clubs.filter(c => c.country === nationality && (c.tier === 1 || c.tier === 2));
    if (homeTiers.length > 0) return pick(homeTiers);
    const anyT1T2 = clubs.filter(c => c.tier === 1 || c.tier === 2);
    if (anyT1T2.length > 0) return pickAcrossLeagues(anyT1T2);
    return pickAcrossLeagues(getClubsByTier(clubs, 2));
  }
  if (ovr >= 55) {
    // Mid league academy (Tier 2-3)
    const homeTiers = clubs.filter(c => c.country === nationality && (c.tier === 2 || c.tier === 3));
    if (homeTiers.length > 0) return pick(homeTiers);
    const anyT2T3 = clubs.filter(c => c.tier === 2 || c.tier === 3);
    if (anyT2T3.length > 0) return pickAcrossLeagues(anyT2T3);
    return pickAcrossLeagues(getClubsByTier(clubs, 3));
  }
  if (ovr >= 40) {
    // Lower league (Tier 3-4)
    const homeClubs = clubs.filter(c => c.country === nationality && c.tier >= 3);
    if (homeClubs.length > 0) return pick(homeClubs);
    const anyT3T4 = clubs.filter(c => c.tier >= 3);
    if (anyT3T4.length > 0) return pickAcrossLeagues(anyT3T4);
    return pickAcrossLeagues(getClubsByTier(clubs, 4));
  }
  // 25-39: Tiny non-league (Tier 4)
  const homeT4 = clubs.filter(c => c.country === nationality && c.tier === 4);
  if (homeT4.length > 0) return pick(homeT4);
  const t4 = getClubsByTier(clubs, 4);
  if (t4.length > 0) return pickAcrossLeagues(t4);
  return pickAcrossLeagues(getClubsByTier(clubs, 3));
}

export function calcOverall(s: { pace: number; shooting: number; passing: number; dribbling: number; defending: number; physical: number; reflexes: number }, position: string): number {
  return skillOverall(s, position);
}

/* ─── Prime window helpers ─── */
export const SOCCER_PRIME_WINDOWS: Record<PrimeType, { name: string; start: number; end: number }> = {
  early: { name: 'Early prime', start: 22, end: 26 },
  normal: { name: 'Typical prime', start: 24, end: 28 },
  late: { name: 'Late bloomer', start: 27, end: 31 },
  extended: { name: 'Extended prime', start: 23, end: 32 },
};

function rollPrimeType(): PrimeType {
  const r = Math.random();
  if (r < 0.25) return "early";
  if (r < 0.65) return "normal";
  if (r < 0.90) return "late";
  return "extended";
}

function isInPrime(age: number, primeType: PrimeType): boolean {
  const prime = SOCCER_PRIME_WINDOWS[primeType];
  return age >= prime.start && age <= prime.end;
}

function isPastPrime(age: number, primeType: PrimeType): boolean {
  return age > SOCCER_PRIME_WINDOWS[primeType].end;
}

/* ─── Stat progression with prime system ───
   Round 54: the whole curve slowed down (owner feedback: "progression is way
   too quick"). Youth years develop steadily, pro growth is a grind, and the
   late 80s onward are a wall: most world-class seasons move a stat by 0 or 1.
   Reaching 90+ should feel like a decade of work, not an accident. */
/**
 * Round 96: how fast this player is developing right now.
 *
 * The problem this fixes: growth used to depend on nothing but age. A player
 * with a 93 ceiling improved at exactly the same rate as one with a 74
 * ceiling, and nothing you did in a season changed it. Measured over 60
 * careers of a striker who trained every session, chased the biggest club
 * and took the ambitious option every time, 2 percent reached 85 overall and
 * NOBODY reached 90, even though one career in five rolls a ceiling of 84 or
 * better. The engine simply could not carry a player to his own potential,
 * which made every choice in the game decorative.
 *
 * Three things drive it now, which is how the games he is measuring us
 * against do it:
 *  1. HEADROOM. The further below your ceiling, the faster you climb, and it
 *     tails off to almost nothing once you are on it. This is what makes a
 *     wonderkid feel like a wonderkid instead of a slow grind.
 *  2. MINUTES AND FORM. Last season actually happened. You cannot develop
 *     from the bench, and a 7.6 rated season is worth a lot more than a 6.0.
 *  3. THE TRAINING GROUND. Elite clubs develop players faster.
 */
/* ─── Round 131: the ceiling, and the repair that makes old saves safe ─── */

/** The ceiling this career is actually fighting, rolled number plus anything
    an exceptional career has earned back, and never above 99. */
export function effectivePotential(s: CareerState): number {
  /* Round 159: floored at the player's own overall. A save written while the
     build editor could out-type the scout roll carried a ceiling below the
     floor (his screenshot: 99 overall, 89 ceiling), and every screen reading
     this repeated the nonsense. The ceiling is at least the man himself. */
  if (s.growthCurveVersion === 1 && Number.isFinite(s.growthCeiling)) {
    return Math.min(99, Math.max(s.overall, s.growthCeiling!));
  }
  const base = Math.max(s.potential ?? Math.max(90, s.overall + 3), s.overall);
  const earned = Number(s.potentialEarned);
  return Math.min(99, base + (Number.isFinite(earned) ? Math.max(0, earned) : 0));
}

/** The build multipliers for this career, safe on a save that has neither a
    physique nor a shape (which is every save written before Round 131): those
    come back as the position default and an empty shape, which is exactly the
    reference, so every multiplier is 1.00 and nothing about an old career
    changes. */
export function careerBuildEffects(s: CareerState): BuildEffects {
  try {
    return buildEffects(s, s.position, s.overall, s.physique, s.attrShape);
  } catch {
    return NEUTRAL_EFFECTS;
  }
}

/* Round 974: the career story. Measured before this round over 174 season
   steps (8 seeded careers, scripts/simCareerStory.mjs carries the numbers): a
   season writes 7 lines at the median, 16 at p99 and 18 at most. 40 keeps
   every line of every season measured and still bounds a runaway loop. A
   career is two youth years plus at most about 28 pro seasons, so 60 seasons
   is never reached by play; it only bounds a damaged save. */
export const STORY_LINES_PER_SEASON = 40;
export const STORY_SEASONS_MAX = 60;

function isStorySeason(v: unknown): v is CareerStorySeason {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const e = v as Record<string, unknown>;
  return typeof e.year === "number" && Number.isFinite(e.year)
    && typeof e.age === "number" && Number.isFinite(e.age)
    && typeof e.club === "string"
    && Array.isArray(e.lines) && e.lines.every(l => typeof l === "string")
    && (e.more === undefined || (typeof e.more === "number" && Number.isFinite(e.more) && e.more >= 0));
}

/** A damaged story resets alone: not a list becomes empty, a bad season is
    dropped, and a good story comes back as the same array. */
export function cleanCareerStory(raw: unknown): CareerStorySeason[] {
  if (!Array.isArray(raw)) return [];
  const kept = raw.every(isStorySeason) ? raw as CareerStorySeason[] : raw.filter(isStorySeason);
  return kept.length > STORY_SEASONS_MAX ? kept.slice(-STORY_SEASONS_MAX) : kept;
}

/**
 * The story with the season that is ending written into it, called by both
 * season steps just before they clear the log. The lines belong to the last
 * season row (the year that was just played). Pure: draws nothing and never
 * mutates the state it reads, so a step run twice on the same save writes the
 * season once. A second clear on the same row adds to that season rather than
 * writing it twice.
 */
export function archiveSeasonStory(s: CareerState): CareerStorySeason[] {
  const story = cleanCareerStory(s.story);
  const lines = Array.isArray(s.events) ? s.events.filter((l): l is string => typeof l === "string") : [];
  if (lines.length === 0) return story;
  const row = s.seasons.length > 0 ? s.seasons[s.seasons.length - 1] : null;
  const year = row ? row.year : 0;
  const age = row ? row.age : s.age;
  const club = row ? row.club : s.currentClub;
  const last = story.length > 0 ? story[story.length - 1] : null;
  const same = last !== null && last.year === year && last.age === age && last.club === club;
  const all = same ? [...last.lines, ...lines] : lines;
  const dropped = (same ? last.more ?? 0 : 0) + Math.max(0, all.length - STORY_LINES_PER_SEASON);
  const entry: CareerStorySeason = { year, age, club, lines: all.slice(0, STORY_LINES_PER_SEASON) };
  if (dropped > 0) entry.more = dropped;
  const next = same ? [...story.slice(0, -1), entry] : [...story, entry];
  return next.length > STORY_SEASONS_MAX ? next.slice(-STORY_SEASONS_MAX) : next;
}

/**
 * Round 1519, a player report: "i retired at 26 no injury no choice". No step of
 * the engine ends a career before the age rules (33 with an overall under 50, or
 * 45) without the player: every way in is listed and driven in
 * scripts/simSoccerCareerEndings.mjs. The save could. isSoccerCareerSave checks
 * the retired flag and the phase one at a time and nothing put a pair that
 * disagrees back together, so a flag left on a playing career sent it straight
 * to the retired screen at the next summary, at any age, with no ceremony and no
 * choice of what comes next.
 *
 * So the rest of the save decides, never the flag alone. Every real retirement
 * leaves its legacy, and most leave a retired season row or the after career it
 * chose. With any of those the retirement stands: the flag comes back if it was
 * lost, and a playing phase goes back to the ceremony and its choices (or to the
 * after career already chosen: its season, or the retired screen). With none of
 * them the flag is the stray part, and the career plays on from Next Season,
 * including a save the old hop already put on the retired screen. A ceremony
 * that lost its legacy gets it back, since the card cannot draw without it. Any
 * other save whose flag and phase agree is left exactly as it is. Returns
 * whether the career is retired afterwards.
 *
 * Measured over 720 seeded careers in six ways of playing (three seed bases):
 * none ended before the age rules unless the player retired, took the
 * suggestion or played out a farewell he announced, and all 720 were alive at
 * 26 and 27; bans, drug test bans, trials and prison years all played on.
 */
const POST_CAREER_PHASES: CareerState["phase"][] = ["retirement_ceremony", "post_retirement", "retired", "manager_season", "pundit_season", "agent_season", "owner_season"];
function reconcileRetirement(s: CareerState): boolean {
  /* A state with no flag at all (a hand built harness fixture; the loader refuses a save like that) says
     nothing about the pair, so it is left alone. */
  if (typeof s.retired !== "boolean") return false;
  const post = POST_CAREER_PHASES.includes(s.phase);
  const backed = !!(s.legacy || s.postRetirementChoice || s.managerState || s.punditState || s.agentState || s.ownerState
    || s.seasons?.some(row => row?.type === "retired"));
  /* The old summary hop wrote the flag AND the retired screen, a pair that agrees. Every real road to that
     screen leaves a legacy or a chosen after career, so the screen with nothing behind it is the stray flag's
     too, and that career plays on as well. A lost phase on a chosen manager, pundit or owner career goes back
     to that career's season, never to the end. */
  if (s.retired !== post || (s.phase === "retired" && !backed)) {
    s.retired = backed;
    const c = s.postRetirementChoice;
    if (backed && !post) s.phase = !c ? "retirement_ceremony" : c !== "retire" && s[`${c}State` as const] ? `${c}_season` as const : "retired";
    if (!backed && post) s.phase = s.seasons?.[s.seasons.length - 1]?.type === "youth" ? "youth" : "playing";
  }
  if (s.retired && s.legacy) s.legacy = recogniseBallonDorRecord(s.seasons, s.legacy);
  else if (s.retired && s.phase === "retirement_ceremony") s.legacy = calculateLegacy(s);
  return s.retired;
}

/**
 * Round 127's lesson, applied again: repairing a save only inside the step
 * function is not enough, because a screen can be opened before any step is
 * taken. This runs on load AND at the top of both step functions, and it is
 * deliberately total rather than clever. Everything it touches is optional on
 * the type, so a save that already has the fields comes out identical.
 */
export function repairCareer<T extends CareerState>(state: T): T {
  if (!state || typeof state !== "object") return state;
  const s = state as CareerState;
  /* ROUND 502: rescue a save that is ALREADY stranded. Fixing dismissNewspaper
     stops new careers dying, and does nothing for anyone whose career died
     before this shipped: their phase is season_summary with no pendingSummary,
     it is in localStorage, and every reload restores the same blank screen.
     This is the only place that runs on load, so it is where they come back. */
  if (s.phase === "season_summary" && !s.pendingSummary) s.phase = "playing";
  if (s.pendingRivalryEvent?.id === RIVAL_AWARD_MOTIVATION.id && s.rival) {
    s.pendingRivalryEvent = {
      ...s.pendingRivalryEvent,
      title: RIVAL_AWARD_MOTIVATION.title,
      description: RIVAL_AWARD_MOTIVATION.description(s, s.rival),
    };
  }
  reconcileRivalTitleCard(s);
  reconcileRetirement(s);
  if (s.careerProjects !== undefined) {
    const projects = normalizeCareerProjects(s.careerProjects, Array.isArray(s.seasons) ? s.seasons.at(-1)?.year : undefined);
    if (projects) s.careerProjects = projects;
    else delete s.careerProjects;
  }
  // No rehab card can render without the saved choice. Use the same fallback as dismissing it.
  if (s.phase === "rehab_choice" && s.pendingRehab == null) s.phase = applyRehabChoice(s, 1).phase;
  if (!Object.prototype.hasOwnProperty.call(SOCCER_PRIME_WINDOWS, s.primeType)) s.primeType = rollPrimeType();
  if (s.loyaltyContracts !== undefined) {
    const fixed = repairLoyalty(s);
    if (fixed.loyaltyContracts === undefined) delete s.loyaltyContracts;
    else s.loyaltyContracts = fixed.loyaltyContracts;
    if (fixed !== s) s.events = fixed.events;
  }
  /* Round 217: saves from before the loan move have neither field. Null is
     the exact old behaviour: no loan running, no offers pending. */
  if (s.loan === undefined) s.loan = null;
  if (s.pendingLoanOffers === undefined) s.pendingLoanOffers = null;
  /* Round 257: no verdict has ever been passed on a save from before it. */
  if (s.frozenOut === undefined) s.frozenOut = 0;
  if (s.badSeasonStreak === undefined) s.badSeasonStreak = 0;
  /* Round 972: the cup card reads three new optional fields of the last
     result and every season may carry clubCupTitle. A corrupt one is dropped
     on its own, on a copy, and everything else in the save is kept. */
  if (s.lastUCLResult && typeof s.lastUCLResult === "object") {
    const u = s.lastUCLResult;
    const badStage = u.firstStage !== undefined && !isFirstStageResult(u.firstStage);
    const badName = u.competition !== undefined && typeof u.competition !== "string";
    const badNote = u.simplified !== undefined && typeof u.simplified !== "string";
    if (badStage || badName || badNote) {
      const fixed = { ...u };
      if (badStage) delete fixed.firstStage;
      if (badName) delete fixed.competition;
      if (badNote) delete fixed.simplified;
      s.lastUCLResult = fixed;
    }
  }
  if (Array.isArray(s.seasons) && s.seasons.some(x => x && x.clubCupTitle !== undefined && typeof x.clubCupTitle !== "string")) {
    s.seasons = s.seasons.map(x => {
      if (!x || x.clubCupTitle === undefined || typeof x.clubCupTitle === "string") return x;
      const { clubCupTitle: _dropped, ...rest } = x;
      return rest;
    });
  }
  /* Round 1041: a cup run its own reader refuses (hand edited, half written,
     or out of step with the row's cup) is dropped on load, so every reader,
     the Season Centre included, sees a good run or none. A row without one,
     every row from before that round, is left exactly as it is. */
  if (Array.isArray(s.seasons) && s.seasons.some(x => x && x.cupRun !== undefined && !readCupRun(x))) {
    s.seasons = s.seasons.map(x => {
      if (!x || x.cupRun === undefined || readCupRun(x)) return x;
      const { cupRun: _dropped, ...rest } = x;
      return rest;
    });
  }
  /* Round 1047: a moments ledger its own reader refuses is dropped whole (no
     draw); a save without one, every save that never took a moment, is untouched. */
  if (s.seasonMoments !== undefined && !readSeasonMoments(s.seasonMoments)) delete s.seasonMoments;
  /* Release AT: a saved mentor its own reader refuses (hand edited, half written, a later schema) is
     dropped on load, the same way. It used to stop the season: recording the year spread a history
     that was not a list. A save without one, and every good one, is left exactly as it is. */
  if (s.mentor !== undefined && !validMentor(s.mentor)) delete s.mentor;
  /* Round 974: a save from before the story starts it from the season it
     loads; a damaged story resets alone and never costs the career. */
  s.story = cleanCareerStory(s.story);
  /* Round 244: captaincy fields are optional and default to "never worn it".
     If a save somehow claims the armband at a club he no longer plays for,
     drop the flag quietly rather than let it follow him. */
  if ((s.isClubCaptain ?? false) && s.captainClub !== s.currentClub) {
    s.isClubCaptain = false;
    s.captainClub = null;
  }
  if (s.captainSeasons !== undefined && (typeof s.captainSeasons !== "number" || !Number.isFinite(s.captainSeasons) || s.captainSeasons < 0)) {
    s.captainSeasons = 0;
  }
  /* Round 133 renamed the top sponsorship tier off a product name. Saves
     written before that still carry the old value, and without this line those
     players silently lose a 25M a year deal they had already earned. */
  const legacySponsor = s as unknown as { activeSponsorship?: string };
  if (legacySponsor.activeSponsorship === 'fifa_cover') s.activeSponsorship = 'cover_athlete';
  /* Round 473 renamed the top lifestyle band off a number the game cannot
     reach. A save written before that carries the old string, which matches
     no case in calcLifestyleCost, so without this line an old rich save would
     silently stop being billed for the way it lives. */
  const legacyLifestyle = s as unknown as { lifestyleLevel?: string };
  if (legacyLifestyle.lifestyleLevel === "Billionaire") s.lifestyleLevel = "Untouchable";
  /* Round 725: the event cooldown ledger. Absent on every save written before
     this round, and absent is the honest state: nothing is on cooldown. Only
     a save that carries something other than a plain object here is cleaned. */
  if (s.eventLastFired !== undefined && (typeof s.eventLastFired !== "object" || s.eventLastFired === null || Array.isArray(s.eventLastFired))) {
    delete s.eventLastFired;
  }
  /* Round 473: branding money you built yourself. Absent on every save
     written before this round, which is right: those careers never had it. */
  const bonus = Number(s.sponsorBonus);
  s.sponsorBonus = Number.isFinite(bonus) ? clamp(Math.round(bonus * 100) / 100, -20, 60) : 0;
  const legacyCover = s as unknown as Record<string, unknown>;
  if (legacyCover.fifaCoverAccepted === true) s.coverAthleteAccepted = true; // rival-names-allow: old save field name, read only
  if (legacyCover.pendingFifaCoverEvent === true) s.pendingCoverAthleteEvent = true; // rival-names-allow: old save field name, read only
  const earned = Number(s.potentialEarned);
  s.potentialEarned = Number.isFinite(earned) ? Math.max(0, Math.round(earned)) : 0;
  const streak = Number(s.eliteStreak);
  s.eliteStreak = Number.isFinite(streak) ? Math.max(0, Math.round(streak)) : 0;
  s.physique = safePhysique(s.position, s.physique);
  s.attrShape = safeShape(s.position, s.attrShape);
  const start = Number(s.startingOverall);
  /* Left undefined on purpose when a save predates the field. There is no
     honest way to recover the overall a 2024 save began at, and inventing one
     would hand somebody a legacy line they did not earn either way. */
  if (Number.isFinite(start)) s.startingOverall = Math.round(clamp(start, 1, 99));
  else delete s.startingOverall;
  if (typeof s.peakOverall !== "number" || !Number.isFinite(s.peakOverall)) s.peakOverall = s.overall;
  /* Round 134: the bank, the market and the statement. Written here as well as
     read lazily by every screen, because Round 127's lesson is that repairing
     only in the step function fails the moment a player can open a screen
     first, and the phone's Bank and Market tiles are exactly that screen. A
     save from before this round arrives with no market at all and comes out of
     here with every price at par and an empty statement. */
  (s as CareerState & { money?: MoneyState }).money = ensureMoney(s);
  return state;
}

/* Round 217: the second parameter is the season JUST PLAYED. Round 96 wrote
   "the season you just played decides how much you improve" and then read
   s.seasons, which at the call site still ends on the season BEFORE: a one
   year lag between playing well and growing from it, sitting under a comment
   claiming otherwise. The lag is gone: the pro call site now hands this
   the fresh record. The youth call has no season in hand and passes nothing,
   which reads last season exactly as before. */
function developmentRate(s: CareerState, justPlayed?: Pick<SeasonRecord, 'type' | 'apps' | 'rating'>): number {
  const pot = effectivePotential(s);
  const gap = pot - s.overall;
  const headroom =
    gap <= 0 ? 0.15 :
    gap <= 3 ? 0.5 :
    gap <= 8 ? 1.0 :
    gap <= 15 ? 1.5 : 1.9;

  let form = 1;
  const last = justPlayed ?? (s.seasons.length ? s.seasons[s.seasons.length - 1] : null);
  if (last && last.type !== "youth") {
    const apps = last.apps ?? 0;
    form *= apps >= 30 ? 1.25 : apps >= 18 ? 1 : apps >= 8 ? 0.78 : 0.5;
    const r = last.rating ?? 6.5;
    form *= r >= 7.6 ? 1.45 : r >= 7.1 ? 1.2 : r >= 6.6 ? 1 : r >= 6 ? 0.82 : 0.62;
  }

  /* Round 217: the big club training bonus now has to be EARNED with
     minutes. It used to apply in full from the bench, and the loan cohort
     measurement caught what that meant: six seasons benched at a giant
     developed a kid as fast as six seasons of actual football, because 1.2
     from the training ground outran the form arithmetic of playing. That is
     not how careers work anywhere. Train with the best AND play and you get
     the full bonus; train with the best from the stands and you get less
     than half of it. Below 12 games you are barely in the building. */
  const tierBase = s.currentClubTier === 1 ? 1.2 : s.currentClubTier === 2 ? 1.07 : 1;
  const lastApps = last && last.type !== "youth" ? (last.apps ?? 0) : 25;
  const tierShare = lastApps >= 25 ? 1 : lastApps >= 12 ? 0.5 : 0.25;
  const tierF = 1 + (tierBase - 1) * tierShare;
  return clamp(headroom * form * tierF, 0.1, 2.6);
}

function growStat(current: number, age: number, isYouth: boolean, isPace: boolean, primeType: PrimeType, potential = 99, currentOverall = 0, dev = 1, random = Math.random, inSeason = false): number {
  const rand = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
  let growth: number;
  if (isYouth) {
    growth = current >= 78 ? rand(0, 1) : rand(1, 3);
  } else if (isInPrime(age, primeType)) {
    growth = rand(1, 3); // Prime phase, the best years still move
  } else if (!isPastPrime(age, primeType)) {
    // Pre-prime professional years, slow build
    growth = rand(0, 2);
  } else {
    // Post-prime, decline starts at 32, accelerates after 35
    if (age >= 40) {
      growth = rand(-7, -4); // Extreme decline 40+
    } else if (age >= 38) {
      growth = rand(-6, -3); // Very sharp decline 38-39
    } else if (age >= 35) {
      growth = rand(-5, -2); // Accelerated decline 35-37
    } else if (inSeason && primeType === "extended" && age <= 34) {
      growth = rand(-2, 0);
    } else if (age >= 32) {
      growth = rand(-3, -1); // Natural decline begins 32-34
    } else {
      const primeEnd = SOCCER_PRIME_WINDOWS[primeType].end;
      const yearsPost = age - primeEnd;
      if (yearsPost <= 2) {
        growth = rand(-2, 0); // Gentle decline
      } else {
        growth = rand(-3, -1); // Moderate decline
      }
    }
  }
  if (inSeason && !isYouth) {
    if (primeType === "early" && age <= 22) dev *= 1.35;
    else if (primeType === "late" && age < 24) dev *= 0.78;
    else if (primeType === "late" && isInPrime(age, primeType)) dev *= 1.12;
  }
  // Round 96: the development rate scales real growth. Decline is left alone,
  // because no amount of good form stops a 37 year old losing a yard.
  if (growth > 0 && dev !== 1) {
    const scaled = growth * dev;
    growth = Math.floor(scaled) + (random() < scaled % 1 ? 1 : 0);
  }
  // Round 54 elite ceiling: the closer to perfect, the harder every point.
  // 86+ growth is capped, 90+ usually stalls, 94+ is nearly frozen.
  if (growth > 0 && !isYouth) {
    if (current >= 94) growth = random() < 0.20 ? 1 : 0;
    else if (current >= 90) growth = random() < 0.45 ? 1 : 0;
    else if (current >= 86) growth = Math.min(growth, random() < 0.5 ? 1 : 2);
  }
  // Round 78: the personal potential wall. At or past your rolled ceiling,
  // natural growth basically stops (events, training and the shop are the
  // only ways to squeeze more). Within 3 points, everything slows. Applies
  // to youth too, so a low-ceiling wonderkid plateaus honestly.
  if (growth > 0 && currentOverall > 0) {
    if (currentOverall >= potential) growth = random() < 0.12 ? 1 : 0;
    else if (currentOverall >= potential - 3) growth = Math.min(growth, random() < 0.55 ? 1 : 0);
  }
  // Pace always declines 1 extra from age 28+, and additional penalty at 35+
  if (isPace && age >= 28 && !isYouth) {
    growth -= 1;
    if (age >= 35) growth -= 1; // Extra pace loss after 35
  }
  return clamp(current + growth, 20, 99);
}

/* ─── Club average rating by tier ─── */
function clubAverageRating(tier: number): number {
  switch (tier) {
    case 1: return 80;
    case 2: return 72;
    case 3: return 62;
    case 4: return 55;
    default: return 60;
  }
}

/* ─── Market value per exact user table ─── */
function calcMarketValue(overall: number, age: number, _position: string, _socialMediaFollowers?: number): number {
  let minVal: number, maxVal: number;

  if (overall >= 95) {
    if (age >= 20 && age <= 28) { minVal = 280; maxVal = 400; }
    else if (age >= 29 && age <= 31) { minVal = 180; maxVal = 280; }
    else if (age >= 32 && age <= 34) { minVal = 80; maxVal = 150; }
    else if (age >= 35) { minVal = 20; maxVal = 60; }
    else { minVal = 100; maxVal = 200; } // Under 20
  } else if (overall >= 90) {
    if (age >= 20 && age <= 28) { minVal = 160; maxVal = 260; }
    else if (age >= 29 && age <= 31) { minVal = 100; maxVal = 180; }
    else if (age >= 32 && age <= 34) { minVal = 40; maxVal = 90; }
    else if (age >= 35) { minVal = 10; maxVal = 35; }
    else { minVal = 60; maxVal = 120; }
  } else if (overall >= 85) {
    if (age >= 20 && age <= 28) { minVal = 80; maxVal = 140; }
    else if (age >= 29 && age <= 31) { minVal = 50; maxVal = 100; }
    else if (age >= 32 && age <= 34) { minVal = 20; maxVal = 55; }
    else if (age >= 35) { minVal = 5; maxVal = 20; }
    else { minVal = 30; maxVal = 70; }
  } else if (overall >= 80) {
    if (age >= 20 && age <= 28) { minVal = 40; maxVal = 80; }
    else if (age >= 29 && age <= 31) { minVal = 25; maxVal = 55; }
    else if (age >= 32 && age <= 34) { minVal = 10; maxVal = 30; }
    else if (age >= 35) { minVal = 3; maxVal = 12; }
    else { minVal = 15; maxVal = 40; }
  } else if (overall >= 75) {
    if (age >= 20 && age <= 28) { minVal = 20; maxVal = 45; }
    else if (age >= 29 && age <= 31) { minVal = 10; maxVal = 25; }
    else if (age >= 32 && age <= 34) { minVal = 5; maxVal = 15; }
    else if (age >= 35) { minVal = 1; maxVal = 8; }
    else { minVal = 8; maxVal = 25; }
  } else if (overall >= 70) {
    if (age <= 28) { minVal = 8; maxVal = 25; }
    else if (age <= 31) { minVal = 4; maxVal = 14; }
    else { minVal = 1; maxVal = 6; }
  } else if (overall >= 65) {
    if (age <= 28) { minVal = 3; maxVal = 12; }
    else { minVal = 0.5; maxVal = 5; }
  } else {
    minVal = 0.1; maxVal = Math.max(0.5, overall * 0.05);
  }

  const value = minVal + Math.random() * (maxVal - minVal);
  return Math.max(0.1, Math.round(value * 10) / 10);
}

/* ─── Financial helpers ─── */
function calcLifestyleLevel(netWorth: number): LifestyleLevel {
  if (netWorth >= 500) return "Untouchable";
  if (netWorth >= 50) return "Superstar";
  if (netWorth >= 10) return "Wealthy";
  if (netWorth >= 2) return "Comfortable";
  return "Humble";
}

function calcLifestyleCost(level: LifestyleLevel): number {
  switch (level) {
    case "Untouchable": return 5;
    case "Superstar": return 2;
    case "Wealthy": return 0.8;
    case "Comfortable": return 0.2;
    case "Humble": return 0.05;
  }
}

/* Round 473: `bonus` is the branding you built yourself, and it is here
   because without it the branding line quietly did not work. Two events sold a
   permanent yearly income (trademarking your celebration, "+€300k/yr", and
   launching the podcast, "+€200k/yr") by adding to s.sponsorshipIncome, and
   this function overwrites that field from scratch in simulateSeasonFinances
   at the top of every season, so neither bump was ever paid out once. The
   money now lands in a pot the recompute reads instead of a field it flattens.
   Optional on the save, so a career written before this loads untouched with
   no bonus, which is exactly what it had. */
function calcSponsorshipIncome(popularity: number, socialMediaFollowers: number, sponsorDeal: string | null, activeSponsorship?: SponsorshipTier | null, bonus = 0): number {
  /* The bonus can be negative, because walking away from a deal on principle
     is one of the things it records. The total is floored at zero at the
     bottom instead, so a lost deal is a real loss and never a negative wage.
     Round 835: fame, followers, the deal tier and the floor are the shared
     rule in careerBrand.ts. The named deal below is soccer's own legacy term:
     "Nike"/"Adidas" kept for pre-R49 saves; new deals sign fictional brands. */
  let legacy = 0;
  if (sponsorDeal === "Nike" || sponsorDeal === "Vortex") legacy = 2;
  else if (sponsorDeal === "Adidas" || sponsorDeal === "Kinetiq") legacy = 1.5;
  return brandSeasonIncome({ standing: popularity, followers: socialMediaFollowers, tier: activeSponsorship, bonus, legacy }, SOCCER_BRAND);
}

/* Round 835: the season's own follower growth is the shared rule in
   careerSocial.ts (buzz, home market, fame, the viral roll, personality);
   soccer's goals, trophies and big nations are SOCCER_FOLLOWER_GROWTH. */
function growSocialMedia(state: CareerState, season: SeasonRecord): number {
  return seasonFollowerGrowth(state, season, SOCCER_FOLLOWER_GROWTH);
}

function simulateSeasonFinances(s: CareerState, season: SeasonRecord): void {
  // Wage income (52 weeks, in millions)
  const wageIncome = (s.weeklyWage * 52) / 1_000_000;
  // Sponsorship income
  s.sponsorshipIncome = Math.round(calcSponsorshipIncome(s.popularity, s.socialMediaFollowers, s.sponsorDeal, s.activeSponsorship, s.sponsorBonus ?? 0) * personalitySponsorMult(s.personality) * sponsorItemMult(s) * 100) / 100;
  const grossIncome = wageIncome + s.sponsorshipIncome;
  // Round 49: the agent takes a yearly cut of wage + sponsorship income
  const agentCut = Math.round(grossIncome * agentIncomeCutRate(s.agentId) * 100) / 100;
  if (agentCut > 0) s.agentFeesPaid = Math.round((s.agentFeesPaid + agentCut) * 100) / 100;
  const totalIncome = grossIncome - agentCut;
  /* Lifestyle cost (auto + custom spending). Round 134: money parked in the
     savings account or in the market counts toward the level, because
     otherwise the cheapest way to live like a monk was to hide everything in
     a vault and let the game bill you as if you were skint. */
  s.lifestyleLevel = calcLifestyleLevel(s.netWorth + (s.totalAssetValue || 0) + moneyWealth(s));
  s.lifestyleCostPerYear = calcLifestyleCost(s.lifestyleLevel) + (s.customYearlyCosts || 0);
  // Net
  const netThisYear = totalIncome - s.lifestyleCostPerYear;
  s.netWorth = Math.round((s.netWorth + netThisYear) * 100) / 100;
  s.totalEarnings = Math.round((s.totalEarnings + totalIncome) * 100) / 100;
  // Resolve investments
  resolveInvestments(s);
  // Update total assets
  s.totalAssetValue = calcTotalAssets(s);
  // Social media
  const smGrowth = growSocialMedia(s, season);
  s.socialMediaFollowers = Math.round((s.socialMediaFollowers + smGrowth) * 100) / 100;
  // Lifestyle effects: personal chef gives morale
  if (s.purchasedItems.includes("documentary_crew")) {
    s.popularity = clamp(s.popularity + 3, 0, 100);
  }
  if (s.purchasedItems.includes("charity_foundation")) {
    s.popularity = clamp(s.popularity + 3, 0, 100);
    s.integrityBonus += 2;
  }
  if (s.purchasedItems.includes("family_office") && s.netWorth > 0) {
    const growth = Math.round(s.netWorth * 0.02 * 100) / 100;
    s.netWorth = Math.round((s.netWorth + growth) * 100) / 100;
  }
  if (s.purchasedItems.includes("personal_chef")) {
    s.morale = clamp(s.morale + 2, 0, 100);
  }
  /* Round 134: the generic per season effects, so a new item that hires
     somebody or changes where you live applies itself instead of needing
     another branch in this function. Everything hardcoded above is left where
     it is on purpose: rewriting it would quietly move numbers that thirty
     rounds of balance work were measured against. */
  applyPerSeasonItems(s);
  /* Round 134: the market has its own season, and it runs here so that the
     wages and the lifestyle bill have already landed. If the bill has put the
     balance under water, the tick sells savings and then holdings to cover it,
     which is the only reason a market in this game can never bankrupt anybody.
     It carries its own random stream, so nothing in it shifts the world sim. */
  const moneyTick = moneySeasonTick(s, season.year);
  for (const line of moneyTick.events) s.events.push(line);
  // Deficit tracking
  if (netThisYear < 0) {
    s.consecutiveDeficitYears += 1;
  } else {
    s.consecutiveDeficitYears = 0;
  }
  // Financial crisis, also triggered by negative net worth
  if (s.consecutiveDeficitYears >= 3 || s.netWorth < -2) {
    s.events.push("💸 FINANCIAL CRISIS: Spending exceeds income! Forced to sell assets.");
    s.netWorth = Math.max(0, s.netWorth);
    s.lifestyleLevel = "Humble";
    s.lifestyleCostPerYear = 0.05;
    s.properties = [];
    const keep = (id: string) => getSpendingItem(id)?.category === "lifestyle"; // keep lifestyle upgrades
    /* Round 826: the bill loses the upkeep of what was sold and nothing else.
       It used to be rebuilt from the items kept, which also wiped every
       yearly cost that is not an item at all (the private physio, a child, a
       rescue dog) while the physio, the child and the dog stayed, so the
       physio worked for free for the rest of the career. */
    const soldUpkeep = s.purchasedItems.filter(id => !keep(id))
      .reduce((sum, id) => sum + (getSpendingItem(id)?.monthlyCost || 0), 0);
    s.purchasedItems = s.purchasedItems.filter(keep);
    s.customYearlyCosts = Math.max(0, Math.round(((s.customYearlyCosts || 0) - soldUpkeep) * 1000) / 1000);
    s.totalAssetValue = 0;
    s.consecutiveDeficitYears = 0;
    s.morale = clamp(s.morale - 20, 0, 100);
  }
  // Family life events
  simulateFamilyLife(s);
  Object.assign(s, settleLoyaltySeason(s, season));
}

function simulateFamilyLife(s: CareerState): void {
  // Marriage
  if (s.hasRelationship && !s.family.isMarried && !s.family.isDivorced && s.age >= 22 && s.age <= 28 && Math.random() < 0.25) {
    s.family = { ...s.family, isMarried: true, marriedAge: s.age };
    s.morale = clamp(s.morale + 5, 0, 100);
    s.events.push("💍 Got married! Permanent morale boost.");
    s.netWorth -= 0.5; // Wedding cost
  }
  // Pregnancy announcement (ages 23-30, in a relationship)
  if ((s.hasRelationship || s.family.isMarried) && !s.family.isDivorced && !s.pregnancyAnnounced && s.family.children < 3 && s.age >= 23 && s.age <= 30 && Math.random() < 0.2) {
    s.pregnancyAnnounced = true;
    s.morale = clamp(s.morale + 5, 0, 100);
    s.events.push("🤰 Your partner is pregnant. You are going to be a parent!");
    s.socialMediaFollowers += 0.3;
  }
  // Birth (season after pregnancy announced)
  else if (s.pregnancyAnnounced) {
    s.pregnancyAnnounced = false;
    s.family = { ...s.family, children: s.family.children + 1 };
    s.morale = clamp(s.morale + 10, 0, 100);
    s.socialMediaFollowers += 0.5;
    s.events.push(`👶 Your child is born. Congratulations! (${s.family.children} total) Morale +10, Legacy +5`);
    // Legacy +5 added via integrityBonus as a proxy
    s.integrityBonus += 5;
  }
  // Follow-up child events
  if (s.family.children >= 1 && Math.random() < 0.2) {
    const childEvents = [
      { id: "first_steps", emoji: "👣", text: "Your child's first steps! A moment you'll never forget.", morale: 3 },
      { id: "follow_footsteps", emoji: "⚽", text: "Your child wants to follow in your footsteps and become a footballer.", morale: 5 },
      { id: "watches_trophy", emoji: "🏆", text: "Your child watches you win a trophy, pure joy on their face!", morale: 8 },
    ];
    const available = childEvents.filter(e => !s.childEventsSeen.includes(e.id));
    if (available.length > 0) {
      const ev = available[Math.floor(Math.random() * available.length)];
      s.childEventsSeen = [...s.childEventsSeen, ev.id];
      s.morale = clamp(s.morale + ev.morale, 0, 100);
      s.events.push(`${ev.emoji} ${ev.text} Morale +${ev.morale}`);
    }
  }
  // Multiple children event
  if (s.family.children >= 2 && Math.random() < 0.15 && !s.childEventsSeen.includes("juggling_family")) {
    s.childEventsSeen = [...s.childEventsSeen, "juggling_family"];
    s.morale = clamp(s.morale + 3, 0, 100);
    s.events.push("👨‍👩‍👧‍👦 Juggling family life and football is tough but rewarding. Morale +3");
  }
  // Divorce risk: 15% if morale low
  if (s.family.isMarried && !s.family.isDivorced && s.morale < 40 && Math.random() < 0.15) {
    s.family = { ...s.family, isDivorced: true, isMarried: false, divorceAge: s.age };
    s.netWorth = Math.max(0, s.netWorth - 3);
    s.morale = clamp(s.morale - 15, 0, 100);
    s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) - 2, dribbling: (s.statBoostNextSeason.dribbling || 0) - 2 };
    s.events.push("💔 Divorce! Settlement costs €3M. Performance dip next season.");
  }
}

export function formatNetWorth(nw: number): string {
  /* Round 257, owner report: a net worth of minus 1.34 million rendered as
     "EUR -1340k". The comparisons were run on the SIGNED number, so every
     negative balance fell past the millions branch into the thousands one
     and came out as an absurd four figure k. Debt is normal in this game
     (wages, standing costs, a bad transfer), so it has to read like money:
     the sign comes out front and the size decides the unit. Small amounts
     keep two decimals so 1.34 stays 1.34 rather than rounding to 1.3. */
  /* Round 258: the euro string is built exactly as before and then handed to
     the display layer, so every existing caller became currency aware without
     a single call site changing, and the euro path is byte identical. */
  const sign = nw < 0 ? '-' : '';
  const v = Math.abs(nw);
  if (v >= 1000) return localizeMoney(`${sign}€${(v / 1000).toFixed(1)}B`);
  if (v >= 1) return localizeMoney(`${sign}€${v.toFixed(v < 10 ? 2 : 1)}M`);
  return localizeMoney(`${sign}€${Math.round(v * 1000)}k`);
}

export function formatFollowers(m: number): string {
  if (m >= 100) return `${m.toFixed(0)}M`;
  if (m >= 1) return `${m.toFixed(1)}M`;
  if (m >= 0.01) return `${Math.round(m * 1000)}k`;
  return `${Math.round(m * 1000)}`;
}

/* ─── Purchase spending item ─── */
export function purchaseSpendingItem(prev: CareerState, itemId: string): CareerState {
  const item = getSpendingItem(itemId);
  if (!item) return prev;
  const s = { ...prev, events: [...prev.events], purchasedItems: [...prev.purchasedItems], properties: [...prev.properties], investments: [...prev.investments], investmentHoldings: [...prev.investmentHoldings] };
  
  // Check if already owned (one-time items)
  if (item.oneTime && s.purchasedItems.includes(itemId)) return prev;

  // Check if can afford
  if (item.cost > 0 && s.netWorth < item.cost * 0.5) return prev; // need at least half net worth

  // Round 54 gates: fame-locked and dirty-money-locked purchases
  if (item.minPopularity && s.popularity < item.minPopularity) return prev;
  if (item.requiresDirty && (s.dirtyMoney ?? 0) <= 0) return prev;
  
  // Deduct cost
  s.netWorth = Math.round((s.netWorth - item.cost) * 100) / 100;
  s.purchasedItems.push(itemId);
  
  // Track in properties/investments arrays for display
  if (item.category === "property" || item.category === "vehicle") {
    s.properties.push(item.name);
  }
  if (item.category === "investment") {
    s.investments.push(item.name);
    const lastYear = s.seasons.length > 0 ? s.seasons[s.seasons.length - 1].year : 2020;
    s.investmentHoldings.push({
      id: itemId + "_" + Date.now(),
      name: item.name,
      invested: item.cost,
      yearPurchased: lastYear,
      resolved: false,
      returnAmount: 0,
    });
  }
  
  // Add ongoing costs
  if (item.monthlyCost) {
    s.customYearlyCosts = Math.round((s.customYearlyCosts + item.monthlyCost) * 1000) / 1000;
  }
  
  // Lifestyle effects
  if (itemId === "sports_psychologist") {
    s.morale = clamp(s.morale + 5, 0, 100);
    s.events.push("🧠 Hired a Sports Psychologist! +5 Morale permanently.");
  } else if (itemId === "personal_trainer") {
    s.events.push("💪 Hired a Personal Trainer! +1 Physical per season.");
  } else if (itemId === "elite_recovery") {
    s.events.push("🏥 Signed up for Elite Recovery Clinic! Injury recovery -50%.");
  } else if (itemId === "personal_chef") {
    s.events.push("👨‍🍳 Hired a Personal Chef! +2 Morale per season.");
  } else if (itemId === "rent_apartment" && item.cost === 0) {
    s.events.push("🏢 Renting a city apartment.");
  } else if (itemId === "perf_chef") {
    s.physical = clamp(s.physical + 2, 20, 99);
    s.events.push("🥗 Hired a Private Chef! +2 Physical, +2 Stamina.");
  } else if (itemId === "perf_psychologist") {
    s.reflexes = clamp(s.reflexes + 3, 20, 99); // composure mapped to reflexes
    s.events.push("🧠 Hired a Sports Psychologist! +3 Composure.");
  } else if (itemId === "perf_cryo") {
    s.events.push("🧊 Installed a Cryotherapy Suite! Injury risk reduced by 15%.");
  } else if (itemId === "perf_trainer") {
    s.pace = clamp(s.pace + 2, 20, 99);
    s.physical = clamp(s.physical + 2, 20, 99);
    s.events.push("🏋️ Hired an Elite Personal Trainer! +2 Pace, +2 Physical.");
  } else if (itemId === "perf_biomech") {
    s.shooting = clamp(s.shooting + 2, 20, 99);
    s.passing = clamp(s.passing + 2, 20, 99);
    s.events.push("🔬 Hired a Biomechanics Coach! +2 Shooting, +2 Passing.");
  } else if (itemId === "perf_altitude") {
    s.physical = clamp(s.physical + 3, 20, 99);
    s.events.push("⛰️ Completed Altitude Training Camp! +3 Stamina.");
  } else if (itemId === "perf_sleep") {
    s.events.push("😴 Started Sleep Optimization Clinic! Faster injury recovery.");
  } else if (itemId === "perf_vr") {
    s.passing = clamp(s.passing + 2, 20, 99); // decision making mapped to passing
    s.events.push("🥽 Installed VR Training System! +2 Decision Making.");
  } else if (itemId === "perf_vision") {
    s.passing = clamp(s.passing + 2, 20, 99);
    s.events.push("👁️ Started Vision Training! +2 Passing, better assist rate.");
  } else if (itemId === "perf_setpiece") {
    s.shooting = clamp(s.shooting + 3, 20, 99);
    s.events.push("🎯 Hired a Set Piece Coach! +3 Free Kick accuracy.");
  } else if (itemId === "boyhood_club") {
    s.popularity = clamp(s.popularity + 20, 0, 100);
    s.integrityBonus += 15;
    s.events.push("🏟️ YOU BOUGHT YOUR BOYHOOD CLUB. The town declares a holiday. Popularity +20, legacy secured.");
  } else if (itemId === "hometown_academy") {
    s.popularity = clamp(s.popularity + 10, 0, 100);
    s.integrityBonus += 8;
    s.events.push("🎓 Opened a youth academy back home. Popularity +10, legacy credit banked.");
  } else if (itemId === "football_museum") {
    s.popularity = clamp(s.popularity + 8, 0, 100);
    s.events.push("🖼️ Opened a museum about yourself. Bold. Popularity +8.");
  } else if (itemId === "submarine") {
    s.popularity = clamp(s.popularity + 5, 0, 100);
    s.events.push("🛳️ Bought a personal submarine. Nobody knows why. Popularity +5.");
  } else if (itemId === "security_team") {
    s.morale = clamp(s.morale + 3, 0, 100);
    s.events.push("🕶️ Hired a security team. +3 Morale, you sleep easy now.");
  } else if (itemId === "documentary_crew") {
    s.events.push("🎥 Signed your own documentary crew. +3 Popularity per season.");
  } else if (itemId === "family_office") {
    s.events.push("🏦 Hired a family office. Your money now works while you train.");
  } else if (itemId === "charity_foundation") {
    s.popularity = clamp(s.popularity + 5, 0, 100);
    s.integrityBonus += 5;
    s.events.push("❤️ Launched your charity foundation. Popularity +5 now, legacy credit every season.");  } else if (itemId === "signature_cologne") {
    if (Math.random() < 0.6) {
      s.netWorth = Math.round((s.netWorth + 5) * 100) / 100;
      s.events.push("🧴 Your cologne sold out three restocks. +€5M and airports smell like you now.");
    } else {
      s.events.push("🧴 The cologne reviews said 'locker room after extra time'. The €2M is gone.");
    }
    s.popularity = clamp(s.popularity + 3, 0, 100);
  } else if (itemId === "tequila_brand") {
    if (Math.random() < 0.45) {
      s.netWorth = Math.round((s.netWorth + 12) * 100) / 100;
      s.events.push("🥃 The tequila took off in three continents. +€12M. Salud.");
    } else {
      s.events.push("🥃 The tequila sits on shelves next to eleven other celebrity bottles. Slow fade.");
    }
  } else if (itemId === "video_game_studio") {
    if (Math.random() < 0.25) {
      s.netWorth = Math.round((s.netWorth + 32) * 100) / 100;
      s.popularity = clamp(s.popularity + 8, 0, 100);
      s.events.push("🎮 Your studio's game hit number one in 40 countries with your face on the cover. +€32M.");
    } else {
      s.events.push("🎮 The game shipped buggy and the reviews were brutal. The €8M is a write-off, but the memes are immortal.");
    }
  } else if (itemId === "space_flight") {
    s.popularity = clamp(s.popularity + 12, 0, 100);
    s.morale = clamp(s.morale + 8, 0, 100);
    s.events.push("🚀 Eleven minutes in space. You saw the whole planet and it did not have a single defender in it. Popularity +12.");
  } else if (itemId === "rivals_boyhood_club") {
    s.popularity = clamp(s.popularity + 8, 0, 100);
    s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 40, 0, 100);
    s.events.push(`🗿 You bought ${s.rival ? s.rival.name + "'s" : "your rival's"} boyhood club and renamed the stadium after yourself. The pettiest move in football history. The feud is now eternal.`);
  } else {
    s.events.push(`${item.emoji} Purchased ${item.name}! (€${item.cost >= 1 ? item.cost.toFixed(0) + "M" : Math.round(item.cost * 1000) + "k"})`);
  }

  // Round 54: generic effect fields, so the 47 expansion items (and anything
  // added later) apply themselves without another branch above.
  if (item.statBoosts) {
    for (const [stat, delta] of Object.entries(item.statBoosts)) {
      const key = stat as keyof typeof item.statBoosts;
      s[key] = clamp(s[key] + (delta ?? 0), 20, 99);
    }
    s.overall = calcOverall(s, s.position);
  }
  if (item.moraleBoost) s.morale = clamp(s.morale + item.moraleBoost, 0, 100);
  if (item.popularityBoost) s.popularity = clamp(s.popularity + item.popularityBoost, 0, 100);
  if (item.followersBoostM) s.socialMediaFollowers = Math.round((s.socialMediaFollowers + item.followersBoostM) * 10) / 10;
  if (item.heatChange) {
    s.corruptionHeat = clamp((s.corruptionHeat ?? 0) + item.heatChange, 0, 100);
    if (item.heatChange >= 10) s.events.push("🌡️ Somewhere, an investigator opens a folder with your name on it.");
  }

  // Update total asset value
  s.totalAssetValue = calcTotalAssets(s);
  s.lifestyleLevel = calcLifestyleLevel(s.netWorth + s.totalAssetValue);
  // Recalculate overall if performance item changed stats
  if (item.category === "performance") {
    s.overall = calcOverall(s, s.position);
  }

  return s;
}

/* ─── Round 134: the generic per season effects of what you own ───
   One place, so an item added later changes the game by being written down
   rather than by somebody remembering to edit four functions. */

const MAIN_STAT_FOR_POS = (pos: string): "shooting" | "passing" | "defending" | "reflexes" =>
  pos === "GK" ? "reflexes" :
  ["ST", "LW", "RW", "CAM"].includes(pos) ? "shooting" :
  ["CM", "CDM"].includes(pos) ? "passing" : "defending";

function applyPerSeasonItems(s: CareerState): void {
  for (const id of s.purchasedItems ?? []) {
    const item = getSpendingItem(id);
    const per = item?.perSeason;
    if (!per) continue;
    if (per.morale) s.morale = clamp(s.morale + per.morale, 0, 100);
    if (per.popularity) s.popularity = clamp(s.popularity + per.popularity, 0, 100);
    if (per.integrity) s.integrityBonus += per.integrity;
    if (per.stat && per.statAmount) {
      const key = per.stat === "main" ? MAIN_STAT_FOR_POS(s.position) : per.stat;
      s.statBoostNextSeason = {
        ...s.statBoostNextSeason,
        [key]: (s.statBoostNextSeason[key] || 0) + per.statAmount,
      };
    }
  }
}

/** What everything you own does to sponsorship money, capped so that stacking
 *  people whose job is your image never turns into the whole income. */
function sponsorItemMult(s: CareerState): number {
  let mult = 1;
  for (const id of s.purchasedItems ?? []) {
    const item = getSpendingItem(id);
    if (item?.sponsorMult) mult *= item.sponsorMult;
  }
  return Math.min(mult, 1.35);
}

/** Injury chance taken off by what you own. Capped for the same reason. */
function injuryDropFromItems(s: CareerState | undefined | null): number {
  if (!s) return 0;
  let drop = 0;
  for (const id of s.purchasedItems ?? []) {
    const item = getSpendingItem(id);
    if (item?.injuryDrop) drop += item.injuryDrop;
  }
  return Math.min(drop, 0.03);
}

function calcTotalAssets(s: CareerState): number {
  let total = 0;
  // Properties & vehicles, appreciate/depreciate
  const propertyValues: Record<string, number> = {
    "city_apartment": 0.85, "luxury_house": 3.2, "mansion": 8.5, "private_island": 27,
    "sports_car": 0.1, "supercar_collection": 0.6, "private_jet": 10, "yacht": 5,
  };
  for (const id of s.purchasedItems) {
    if (propertyValues[id]) total += propertyValues[id];
  }
  // Unresolved investments at face value
  for (const h of s.investmentHoldings) {
    if (!h.resolved) total += h.invested;
  }
  return Math.round(total * 100) / 100;
}

function resolveInvestments(s: CareerState): void {
  for (let i = 0; i < s.investmentHoldings.length; i++) {
    const h = s.investmentHoldings[i];
    if (h.resolved) continue;
    const currentYear = s.seasons.length > 0 ? s.seasons[s.seasons.length - 1].year : 2020;
    const yearsHeld = currentYear - h.yearPurchased;
    
    if (h.name === "Football Club Shares") {
      // Steady 8% return per year, resolve as income, keep holding
      const yearlyReturn = h.invested * 0.08;
      s.netWorth = Math.round((s.netWorth + yearlyReturn) * 100) / 100;
      if (yearsHeld > 0 && yearsHeld % 1 === 0) {
        s.events.push(`⚽ Football Club Shares returned €${(yearlyReturn).toFixed(1)}M this year`);
      }
      continue; // never resolves, keeps paying
    }
    
    // Other investments resolve after 1-2 years
    if (yearsHeld < 1) continue;
    
    h.resolved = true;
    if (h.name === "Restaurant Chain") {
      if (Math.random() < 0.30) {
        h.returnAmount = 1.5;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`🍽️ Restaurant chain is thriving! Earned €${h.returnAmount.toFixed(1)}M profit!`);
      } else if (Math.random() < 0.5) {
        s.events.push("🍽️ Restaurant chain broke even. No profit, no loss.");
      } else {
        const loss = h.invested * 0.5;
        s.events.push(`🍽️ Restaurant chain struggling. Lost €${loss.toFixed(1)}M.`);
      }
    } else if (h.name === "Crypto") {
      if (Math.random() < 0.50) {
        h.returnAmount = h.invested * 3;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`₿ Crypto investment 3x'd! Earned €${h.returnAmount.toFixed(1)}M!`);
      } else {
        s.events.push("₿ Crypto investment crashed! Lost everything.");
      }
    } else if (h.name === "Art Collection") {
      const yearlyReturn = h.invested * 0.12;
      s.netWorth = Math.round((s.netWorth + yearlyReturn) * 100) / 100;
      s.events.push(`🎨 Art collection appreciated €${yearlyReturn.toFixed(1)}M this year`);
      continue; // keeps paying like club shares
    } else if (h.name === "Teammate's Startup") {
      if (Math.random() < 0.40) {
        h.returnAmount = h.invested * 5;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`🚀 Your teammate's startup got acquired! 5x return: €${h.returnAmount.toFixed(1)}M!`);
      } else {
        s.events.push("🚀 The teammate's startup folded. He avoids you at training.");
      }
    } else if (h.name === "Meme Coin") {
      if (Math.random() < 0.10) {
        h.returnAmount = h.invested * 20;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`🐕 THE MEME COIN DID A 20X. €${h.returnAmount.toFixed(1)}M. Delete the evidence of how proud you are.`);
      } else {
        s.events.push("🐕 The meme coin went to zero, as meme coins do.");
      }
    } else if (h.name === "Racehorse") {
      if (Math.random() < 0.25) {
        h.returnAmount = 6;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push("🐎 Your horse WON THE BIG ONE. €6.0M in prize money and stud fees!");
      } else {
        h.returnAmount = h.invested * 0.4;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`🐎 The horse never won but the stud fees paid €${h.returnAmount.toFixed(1)}M back.`);
      }
    } else if (h.name === "Esports Org") {
      if (Math.random() < 0.35) {
        h.returnAmount = h.invested * 3;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`🎮 Your esports org won a major! 3x return: €${h.returnAmount.toFixed(1)}M!`);
      } else {
        s.events.push("🎮 The esports org burned through the money. Teenagers are expensive.");
      }
    } else if (h.name === "Tech Startup") {
      if (Math.random() < 0.20) {
        h.returnAmount = h.invested * 10;
        s.netWorth = Math.round((s.netWorth + h.returnAmount) * 100) / 100;
        s.events.push(`💻 Tech startup went viral! 10x return: €${h.returnAmount.toFixed(1)}M!`);
      } else {
        s.events.push("💻 Tech startup failed. Investment lost.");
      }
    }
  }
  // Remove old non-football resolved investments from the investments display
  s.investmentHoldings = s.investmentHoldings.filter(h => !h.resolved || h.name === "Football Club Shares");
}


/* Exported (Round 1012) only so simCareerDerbies can replay a season's
   derbies with the list the engine really passes in. */
export const ELITE_CLUBS = ["Bayern Munich", "PSG", "Man City", "Real Madrid", "Barcelona", "Liverpool"];

/* ─── Fallback club roster ───
   Used when the soccer_career_clubs table is unreachable or empty, so the game
   can always start instead of hanging on a blank/failed fetch.
   Round 1013: these 190 hand rows are HAND_CLUBS and are never renamed,
   removed or reordered (saves and the academy lookups read clubs by name).
   FALLBACK_CLUBS appends the clubs generated from Club Manager after them, so
   every hand row keeps its index.
   Round 1022: every row's league is checked against two sources for 2026-27
   (2026 for calendar year leagues) in scripts/data/soccerCareerFacts.json,
   and scripts/simCareerFacts.mjs holds this table to that file. A label
   serves every era from 1990 on (nothing here moves a club by year), so the
   seven clubs whose 2026-27 league differs from the one they played in for
   most of those years keep their old label, held in the file with the
   verified 2026-27 league beside it until the league by year round lands
   (the lead's option (a) of 2026-10-05): West Ham and Wolves (Championship),
   Girona (Segunda Division), Hertha Berlin (2. Bundesliga), Nantes (Ligue 2),
   River Plate Asuncion (Primera B) and Persija Jakarta (the top flight's
   name since 2025). Labels nobody has read twice yet are listed there as
   unverified. Tiers are balance, not fact.
   Round 1037: those seven now carry their 2026-27 league, because a label
   no longer serves the past: every season before 2026-27 is answered from
   the league ledgers through leagueInYear (soccerCareerLeague.ts), and a
   label is read only from 2026-27 on. */
export const HAND_CLUBS: ClubData[] = [
  // Tier 1, elite
  { id: "fb-1", name: "Real Madrid", country: "Spain", tier: 1, color: "#FEBE10", league: "La Liga" },
  { id: "fb-2", name: "Barcelona", country: "Spain", tier: 1, color: "#A50044", league: "La Liga" },
  { id: "fb-3", name: "Man City", country: "England", tier: 1, color: "#6CABDD", league: "Premier League" },
  { id: "fb-4", name: "Liverpool", country: "England", tier: 1, color: "#C8102E", league: "Premier League" },
  { id: "fb-5", name: "Bayern Munich", country: "Germany", tier: 1, color: "#DC052D", league: "Bundesliga" },
  { id: "fb-6", name: "PSG", country: "France", tier: 1, color: "#004170", league: "Ligue 1" },
  { id: "fb-7", name: "Juventus", country: "Italy", tier: 1, color: "#000000", league: "Serie A" },
  { id: "fb-8", name: "Inter Milan", country: "Italy", tier: 1, color: "#0068A8", league: "Serie A" },
  { id: "fb-9", name: "Man United", country: "England", tier: 1, color: "#DA291C", league: "Premier League" },
  { id: "fb-10", name: "Arsenal", country: "England", tier: 1, color: "#EF0107", league: "Premier League" },
  { id: "fb-11", name: "Chelsea", country: "England", tier: 1, color: "#034694", league: "Premier League" },
  { id: "fb-12", name: "Ajax", country: "Netherlands", tier: 1, color: "#D2122E", league: "Eredivisie" },
  { id: "fb-13", name: "Benfica", country: "Portugal", tier: 1, color: "#E30613", league: "Primeira Liga" },
  { id: "fb-14", name: "Porto", country: "Portugal", tier: 1, color: "#003399", league: "Primeira Liga" },
  { id: "fb-15", name: "Boca Juniors", country: "Argentina", tier: 1, color: "#003DA5", league: "Liga Profesional" },
  { id: "fb-16", name: "River Plate", country: "Argentina", tier: 1, color: "#E9040F", league: "Liga Profesional" },
  { id: "fb-17", name: "Flamengo", country: "Brazil", tier: 1, color: "#C8102E", league: "Brasileirao" },
  { id: "fb-18", name: "Sao Paulo", country: "Brazil", tier: 1, color: "#B40404", league: "Brasileirao" },
  // Tier 2, strong mid-table
  { id: "fb-19", name: "Atletico Madrid", country: "Spain", tier: 2, color: "#CB3524", league: "La Liga" },
  { id: "fb-20", name: "Sevilla", country: "Spain", tier: 2, color: "#D0021B", league: "La Liga" },
  { id: "fb-21", name: "Tottenham", country: "England", tier: 2, color: "#132257", league: "Premier League" },
  { id: "fb-22", name: "Newcastle", country: "England", tier: 2, color: "#241F20", league: "Premier League" },
  { id: "fb-23", name: "Dortmund", country: "Germany", tier: 2, color: "#FDE100", league: "Bundesliga" },
  { id: "fb-24", name: "Leipzig", country: "Germany", tier: 2, color: "#DD0741", league: "Bundesliga" },
  { id: "fb-25", name: "AC Milan", country: "Italy", tier: 2, color: "#FB090B", league: "Serie A" },
  { id: "fb-26", name: "Napoli", country: "Italy", tier: 2, color: "#12A0D7", league: "Serie A" },
  { id: "fb-27", name: "Roma", country: "Italy", tier: 2, color: "#8E1F2F", league: "Serie A" },
  { id: "fb-28", name: "Marseille", country: "France", tier: 2, color: "#2FA0DA", league: "Ligue 1" },
  { id: "fb-29", name: "Lyon", country: "France", tier: 2, color: "#1C2C5B", league: "Ligue 1" },
  { id: "fb-30", name: "Feyenoord", country: "Netherlands", tier: 2, color: "#00A03C", league: "Eredivisie" },
  { id: "fb-31", name: "PSV", country: "Netherlands", tier: 2, color: "#ED1C24", league: "Eredivisie" },
  { id: "fb-32", name: "Sporting CP", country: "Portugal", tier: 2, color: "#008148", league: "Primeira Liga" },
  { id: "fb-33", name: "Fenerbahce", country: "Turkey", tier: 2, color: "#0A2C59", league: "Super Lig" },
  { id: "fb-34", name: "Galatasaray", country: "Turkey", tier: 2, color: "#A90432", league: "Super Lig" },
  { id: "fb-35", name: "Al Hilal", country: "Saudi Arabia", tier: 2, color: "#003DA5", league: "Saudi Pro League" },
  { id: "fb-36", name: "Celtic", country: "Scotland", tier: 2, color: "#018749", league: "Scottish Premiership" },
  { id: "fb-37", name: "Rangers", country: "Scotland", tier: 2, color: "#1E3A8A", league: "Scottish Premiership" },
  { id: "fb-38", name: "Palmeiras", country: "Brazil", tier: 2, color: "#006437", league: "Brasileirao" },
  { id: "fb-39", name: "LA Galaxy", country: "USA", tier: 2, color: "#00245D", league: "MLS" },
  { id: "fb-40", name: "Inter Miami", country: "USA", tier: 2, color: "#F7B5CD", league: "MLS" },
  // Tier 3, solid domestic clubs
  { id: "fb-41", name: "Real Sociedad", country: "Spain", tier: 3, color: "#0067B1", league: "La Liga" },
  { id: "fb-42", name: "Villarreal", country: "Spain", tier: 3, color: "#FFE667", league: "La Liga" },
  { id: "fb-43", name: "West Ham", country: "England", tier: 3, color: "#7A263A", league: "Championship" },
  { id: "fb-44", name: "Aston Villa", country: "England", tier: 3, color: "#670E36", league: "Premier League" },
  { id: "fb-45", name: "Everton", country: "England", tier: 3, color: "#003399", league: "Premier League" },
  { id: "fb-46", name: "Leverkusen", country: "Germany", tier: 3, color: "#E32221", league: "Bundesliga" },
  { id: "fb-47", name: "Frankfurt", country: "Germany", tier: 3, color: "#E1000F", league: "Bundesliga" },
  { id: "fb-48", name: "Atalanta", country: "Italy", tier: 3, color: "#1E71B8", league: "Serie A" },
  { id: "fb-49", name: "Fiorentina", country: "Italy", tier: 3, color: "#5B2A86", league: "Serie A" },
  { id: "fb-50", name: "Lille", country: "France", tier: 3, color: "#C60C30", league: "Ligue 1" },
  { id: "fb-51", name: "Monaco", country: "Monaco", tier: 3, color: "#E2231A", league: "Ligue 1" },
  { id: "fb-52", name: "Genk", country: "Belgium", tier: 3, color: "#0055A4", league: "Belgian Pro League" },
  { id: "fb-53", name: "Anderlecht", country: "Belgium", tier: 3, color: "#5E2C81", league: "Belgian Pro League" },
  { id: "fb-54", name: "FC Copenhagen", country: "Denmark", tier: 3, color: "#FFFFFF", league: "Danish Superliga" },
  { id: "fb-55", name: "Malmo FF", country: "Sweden", tier: 3, color: "#5CB8E4", league: "Allsvenskan" },
  { id: "fb-56", name: "Red Bull Salzburg", country: "Austria", tier: 3, color: "#DB021D", league: "Austrian Bundesliga" },
  { id: "fb-57", name: "Basel", country: "Switzerland", tier: 3, color: "#DB021D", league: "Swiss Super League" },
  { id: "fb-58", name: "Al Nassr", country: "Saudi Arabia", tier: 3, color: "#FFF200", league: "Saudi Pro League" },
  { id: "fb-59", name: "Cruz Azul", country: "Mexico", tier: 3, color: "#00539F", league: "Liga MX" },
  { id: "fb-60", name: "Club America", country: "Mexico", tier: 3, color: "#FFC72C", league: "Liga MX" },
  // Tier 4, smaller / lower league
  { id: "fb-61", name: "Real Betis", country: "Spain", tier: 4, color: "#00954C", league: "La Liga" },
  { id: "fb-62", name: "Celta Vigo", country: "Spain", tier: 4, color: "#8AC3EE", league: "La Liga" },
  { id: "fb-63", name: "Crystal Palace", country: "England", tier: 4, color: "#1B458F", league: "Premier League" },
  { id: "fb-64", name: "Brentford", country: "England", tier: 4, color: "#D20000", league: "Premier League" },
  { id: "fb-65", name: "Norwich City", country: "England", tier: 4, color: "#FFF200", league: "Championship" },
  { id: "fb-66", name: "Hertha Berlin", country: "Germany", tier: 4, color: "#004C9E", league: "2. Bundesliga" },
  { id: "fb-67", name: "Werder Bremen", country: "Germany", tier: 4, color: "#1D9053", league: "Bundesliga" },
  { id: "fb-68", name: "Torino", country: "Italy", tier: 4, color: "#881B1E", league: "Serie A" },
  { id: "fb-69", name: "Bologna", country: "Italy", tier: 4, color: "#A61C2E", league: "Serie A" },
  { id: "fb-70", name: "Nantes", country: "France", tier: 4, color: "#FCE300", league: "Ligue 2" },
  { id: "fb-71", name: "Strasbourg", country: "France", tier: 4, color: "#0072BB", league: "Ligue 1" },
  { id: "fb-72", name: "Utrecht", country: "Netherlands", tier: 4, color: "#D2122E", league: "Eredivisie" },
  { id: "fb-73", name: "Braga", country: "Portugal", tier: 4, color: "#DA020E", league: "Primeira Liga" },
  { id: "fb-74", name: "Aberdeen", country: "Scotland", tier: 4, color: "#D71920", league: "Scottish Premiership" },
  { id: "fb-75", name: "Santos", country: "Brazil", tier: 4, color: "#FFFFFF", league: "Brasileirao" },
  { id: "fb-76", name: "Colo-Colo", country: "Chile", tier: 4, color: "#FFFFFF", league: "Primera Division" },
  { id: "fb-77", name: "Al Ahly", country: "Egypt", tier: 4, color: "#C8102E", league: "Egyptian Premier League" },
  { id: "fb-78", name: "Kaizer Chiefs", country: "South Africa", tier: 4, color: "#FFD100", league: "PSL" },
  { id: "fb-79", name: "Yokohama F. Marinos", country: "Japan", tier: 4, color: "#00559A", league: "J1 League" },
  { id: "fb-80", name: "Urawa Red Diamonds", country: "Japan", tier: 4, color: "#D2001C", league: "J1 League" },
  { id: "fb-81", name: "Seattle Sounders", country: "USA", tier: 4, color: "#5D9741", league: "MLS" },
  // ── Round 54 expansion: 60+ new clubs so careers can wind through nearly
  // every football country on earth (owner: "more teams and more flags and
  // more of everything"). Tier 2, big names outside the usual five leagues.
  { id: "fb-82", name: "Al Ittihad", country: "Saudi Arabia", tier: 2, color: "#F9C623", league: "Saudi Pro League" },
  { id: "fb-83", name: "Club Brugge", country: "Belgium", tier: 2, color: "#0B4494", league: "Belgian Pro League" },
  { id: "fb-84", name: "Olympiacos", country: "Greece", tier: 2, color: "#D6202B", league: "Super League Greece" },
  { id: "fb-85", name: "Shakhtar Donetsk", country: "Ukraine", tier: 2, color: "#F26522", league: "Ukrainian Premier League" },
  { id: "fb-86", name: "Corinthians", country: "Brazil", tier: 2, color: "#141414", league: "Brasileirao" },
  { id: "fb-87", name: "Monterrey", country: "Mexico", tier: 2, color: "#0A2240", league: "Liga MX" },
  { id: "fb-88", name: "Tigres UANL", country: "Mexico", tier: 2, color: "#FDB913", league: "Liga MX" },
  { id: "fb-89", name: "Athletic Bilbao", country: "Spain", tier: 2, color: "#EE2523", league: "La Liga" },
  { id: "fb-90", name: "Brighton", country: "England", tier: 2, color: "#0057B8", league: "Premier League" },
  { id: "fb-91", name: "Stuttgart", country: "Germany", tier: 2, color: "#E32219", league: "Bundesliga" },
  { id: "fb-92", name: "LAFC", country: "USA", tier: 2, color: "#C39E6D", league: "MLS" },
  { id: "fb-93", name: "River Plate Asuncion", country: "Paraguay", tier: 4, color: "#CE1126", league: "Primera B Paraguay" },
  { id: "fb-94", name: "Racing Club", country: "Argentina", tier: 2, color: "#75AADB", league: "Liga Profesional" },
  { id: "fb-95", name: "Zenit", country: "Russia", tier: 2, color: "#009FDF", league: "Russian Premier League" },
  { id: "fb-96", name: "Girona", country: "Spain", tier: 2, color: "#CD2534", league: "Segunda Division" },
  // Tier 3, strong clubs across Europe, Asia, Africa and the Americas.
  { id: "fb-97", name: "PAOK", country: "Greece", tier: 3, color: "#2B2B2B", league: "Super League Greece" },
  { id: "fb-98", name: "Panathinaikos", country: "Greece", tier: 3, color: "#00743F", league: "Super League Greece" },
  { id: "fb-99", name: "Dinamo Zagreb", country: "Croatia", tier: 3, color: "#1F4C9C", league: "HNL" },
  { id: "fb-100", name: "Red Star Belgrade", country: "Serbia", tier: 3, color: "#D6202B", league: "Serbian SuperLiga" },
  { id: "fb-101", name: "Legia Warsaw", country: "Poland", tier: 3, color: "#0F5B2F", league: "Ekstraklasa" },
  { id: "fb-102", name: "Slavia Prague", country: "Czech Republic", tier: 3, color: "#D6202B", league: "Czech First League" },
  { id: "fb-103", name: "Besiktas", country: "Turkey", tier: 3, color: "#2B2B2B", league: "Super Lig" },
  { id: "fb-104", name: "Trabzonspor", country: "Turkey", tier: 3, color: "#5C1F33", league: "Super Lig" },
  { id: "fb-105", name: "Nice", country: "France", tier: 3, color: "#CC0000", league: "Ligue 1" },
  { id: "fb-106", name: "Wolves", country: "England", tier: 3, color: "#FDB913", league: "Championship" },
  { id: "fb-107", name: "Fulham", country: "England", tier: 3, color: "#111111", league: "Premier League" },
  { id: "fb-108", name: "Gremio", country: "Brazil", tier: 3, color: "#0D80BF", league: "Brasileirao" },
  { id: "fb-109", name: "Atletico Nacional", country: "Colombia", tier: 3, color: "#00A650", league: "Liga BetPlay" },
  { id: "fb-110", name: "Penarol", country: "Uruguay", tier: 3, color: "#FFD100", league: "Primera Division Uruguay" },
  { id: "fb-111", name: "Kawasaki Frontale", country: "Japan", tier: 3, color: "#009FE8", league: "J1 League" },
  { id: "fb-112", name: "Jeonbuk Motors", country: "South Korea", tier: 3, color: "#0C6B3E", league: "K League 1" },
  { id: "fb-113", name: "Al Sadd", country: "Qatar", tier: 3, color: "#2B2B2B", league: "Qatar Stars League" },
  { id: "fb-114", name: "Persepolis", country: "Iran", tier: 3, color: "#D6202B", league: "Persian Gulf Pro League" },
  { id: "fb-115", name: "Shanghai Port", country: "China", tier: 3, color: "#D6202B", league: "Chinese Super League" },
  { id: "fb-116", name: "Zamalek", country: "Egypt", tier: 3, color: "#FFFFFF", league: "Egyptian Premier League" },
  { id: "fb-117", name: "Wydad Casablanca", country: "Morocco", tier: 3, color: "#D6202B", league: "Botola Pro" },
  { id: "fb-118", name: "Esperance", country: "Tunisia", tier: 3, color: "#BC0C12", league: "Ligue 1 Tunisia" },
  { id: "fb-119", name: "Mamelodi Sundowns", country: "South Africa", tier: 3, color: "#FBC403", league: "PSL" },
  { id: "fb-120", name: "Toronto FC", country: "Canada", tier: 3, color: "#B81137", league: "MLS" },
  // Tier 4, the wide world where most careers actually start.
  { id: "fb-121", name: "Sparta Prague", country: "Czech Republic", tier: 4, color: "#7B0C11", league: "Czech First League" },
  { id: "fb-122", name: "Partizan", country: "Serbia", tier: 4, color: "#2B2B2B", league: "Serbian SuperLiga" },
  { id: "fb-123", name: "Ferencvaros", country: "Hungary", tier: 4, color: "#0E5C2F", league: "NB I" },
  { id: "fb-124", name: "Hajduk Split", country: "Croatia", tier: 4, color: "#0C4076", league: "HNL" },
  { id: "fb-125", name: "HJK Helsinki", country: "Finland", tier: 4, color: "#0056A3", league: "Veikkausliiga" },
  { id: "fb-126", name: "Breidablik", country: "Iceland", tier: 4, color: "#00954C", league: "Besta deild" },
  { id: "fb-127", name: "Slovan Bratislava", country: "Slovakia", tier: 4, color: "#57A8E2", league: "Slovak First League" },
  { id: "fb-128", name: "Ludogorets", country: "Bulgaria", tier: 4, color: "#00954C", league: "First League Bulgaria" },
  { id: "fb-129", name: "Sheriff Tiraspol", country: "Moldova", tier: 4, color: "#FBC403", league: "Super Liga Moldova" },
  { id: "fb-130", name: "Dinamo Tbilisi", country: "Georgia", tier: 4, color: "#0C4076", league: "Erovnuli Liga" },
  { id: "fb-131", name: "Pyunik", country: "Armenia", tier: 4, color: "#D6202B", league: "Armenian Premier League" },
  { id: "fb-132", name: "Qarabag", country: "Azerbaijan", tier: 4, color: "#2B2B2B", league: "Azerbaijan Premier League" },
  { id: "fb-133", name: "Kairat Almaty", country: "Kazakhstan", tier: 4, color: "#FBC403", league: "Kazakhstan Premier League" },
  { id: "fb-134", name: "Pakhtakor", country: "Uzbekistan", tier: 4, color: "#0056A3", league: "Uzbekistan Super League" },
  { id: "fb-135", name: "Mumbai City", country: "India", tier: 4, color: "#57A8E2", league: "Indian Super League" },
  { id: "fb-136", name: "Buriram United", country: "Thailand", tier: 4, color: "#0C2E5C", league: "Thai League 1" },
  { id: "fb-137", name: "Persija Jakarta", country: "Indonesia", tier: 4, color: "#D6202B", league: "Super League Indonesia" },
  { id: "fb-138", name: "Hanoi FC", country: "Vietnam", tier: 4, color: "#5C2D91", league: "V.League 1" },
  { id: "fb-139", name: "Johor Darul Tazim", country: "Malaysia", tier: 4, color: "#0C2E5C", league: "Malaysia Super League" },
  { id: "fb-140", name: "Melbourne Victory", country: "Australia", tier: 4, color: "#0C2E5C", league: "A-League" },
  { id: "fb-141", name: "Auckland FC", country: "New Zealand", tier: 4, color: "#2B2B2B", league: "A-League" },
  { id: "fb-142", name: "Wellington Phoenix", country: "New Zealand", tier: 4, color: "#FBC403", league: "A-League" },
  { id: "fb-143", name: "Raja Casablanca", country: "Morocco", tier: 4, color: "#00954C", league: "Botola Pro" },
  { id: "fb-144", name: "TP Mazembe", country: "DR Congo", tier: 4, color: "#2B2B2B", league: "Linafoot" },
  { id: "fb-145", name: "Enyimba", country: "Nigeria", tier: 4, color: "#0056A3", league: "NPFL" },
  { id: "fb-146", name: "Asante Kotoko", country: "Ghana", tier: 4, color: "#D6202B", league: "Ghana Premier League" },
  { id: "fb-147", name: "Gor Mahia", country: "Kenya", tier: 4, color: "#00954C", league: "Kenyan Premier League" },
  { id: "fb-148", name: "Orlando Pirates", country: "South Africa", tier: 4, color: "#2B2B2B", league: "PSL" },
  { id: "fb-149", name: "Saint George", country: "Ethiopia", tier: 4, color: "#FBC403", league: "Ethiopian Premier League" },
  { id: "fb-150", name: "Young Africans", country: "Tanzania", tier: 4, color: "#00954C", league: "NBC Premier League" },
  { id: "fb-151", name: "Atletico Petroleos", country: "Angola", tier: 4, color: "#FBC403", league: "Girabola" },
  { id: "fb-152", name: "Nacional", country: "Uruguay", tier: 4, color: "#FFFFFF", league: "Primera Division Uruguay" },
  { id: "fb-153", name: "Universidad de Chile", country: "Chile", tier: 4, color: "#0C2E5C", league: "Primera Division" },
  { id: "fb-154", name: "Millonarios", country: "Colombia", tier: 4, color: "#0056A3", league: "Liga BetPlay" },
  { id: "fb-155", name: "LDU Quito", country: "Ecuador", tier: 4, color: "#FFFFFF", league: "LigaPro" },
  { id: "fb-156", name: "Alianza Lima", country: "Peru", tier: 4, color: "#0C2E5C", league: "Liga 1 Peru" },
  { id: "fb-157", name: "Olimpia", country: "Paraguay", tier: 4, color: "#2B2B2B", league: "Primera Division Paraguay" },
  { id: "fb-158", name: "Caracas FC", country: "Venezuela", tier: 4, color: "#7B0C11", league: "Liga FUTVE" },
  { id: "fb-159", name: "Bolivar", country: "Bolivia", tier: 4, color: "#57A8E2", league: "Division Profesional" },
  { id: "fb-160", name: "Saprissa", country: "Costa Rica", tier: 4, color: "#5C2D91", league: "Liga FPD" },
  { id: "fb-161", name: "Olimpia Tegucigalpa", country: "Honduras", tier: 4, color: "#FFFFFF", league: "Liga Nacional Honduras" },
  { id: "fb-162", name: "Alianza FC", country: "El Salvador", tier: 4, color: "#FFFFFF", league: "Primera Division El Salvador" },
  { id: "fb-163", name: "Comunicaciones", country: "Guatemala", tier: 4, color: "#FFFFFF", league: "Liga Nacional Guatemala" },
  { id: "fb-164", name: "Violette AC", country: "Haiti", tier: 4, color: "#5C2D91", league: "Ligue Haitienne" },
  { id: "fb-165", name: "Waterhouse FC", country: "Jamaica", tier: 4, color: "#D6202B", league: "Jamaica Premier League" },
  { id: "fb-166", name: "Defence Force FC", country: "Trinidad and Tobago", tier: 4, color: "#7B0C11", league: "TT Premier League" },
  { id: "fb-167", name: "Vancouver Whitecaps", country: "Canada", tier: 4, color: "#0C2E5C", league: "MLS" },
  { id: "fb-168", name: "Chivas", country: "Mexico", tier: 4, color: "#D6202B", league: "Liga MX" },
  { id: "fb-169", name: "Pumas", country: "Mexico", tier: 4, color: "#0C2E5C", league: "Liga MX" },
  { id: "fb-170", name: "Al Duhail", country: "Qatar", tier: 4, color: "#D6202B", league: "Qatar Stars League" },
  { id: "fb-171", name: "Al Ain", country: "UAE", tier: 4, color: "#5C2D91", league: "UAE Pro League" },
  { id: "fb-172", name: "Beijing Guoan", country: "China", tier: 4, color: "#00954C", league: "Chinese Super League" },
  { id: "fb-173", name: "Maccabi Tel Aviv", country: "Israel", tier: 4, color: "#FBC403", league: "Israeli Premier League" },
  { id: "fb-174", name: "APOEL", country: "Cyprus", tier: 4, color: "#F26522", league: "Cypriot First Division" },
  { id: "fb-175", name: "Flora Tallinn", country: "Estonia", tier: 4, color: "#00954C", league: "Meistriliiga" },
  { id: "fb-176", name: "Zalgiris Vilnius", country: "Lithuania", tier: 4, color: "#00954C", league: "A Lyga" },
  /* Round 302, off the owner's tweaks document: the leagues he named by name
     (Liga Portugal here as Primeira Liga, Eredivisie, Scottish, MLS, Saudi,
     K League) get real depth instead of two or three clubs each. League
     labels are byte identical to the strings already in this array, because
     league is free text and a near miss silently creates a new league. */
  { id: "fb-177", name: "AZ Alkmaar", country: "Netherlands", tier: 3, color: "#DD0000", league: "Eredivisie" },
  { id: "fb-178", name: "Twente", country: "Netherlands", tier: 4, color: "#E70011", league: "Eredivisie" },
  { id: "fb-179", name: "Vitoria Guimaraes", country: "Portugal", tier: 4, color: "#F5F5F5", league: "Primeira Liga" },
  { id: "fb-180", name: "Hearts", country: "Scotland", tier: 4, color: "#800910", league: "Scottish Premiership" },
  { id: "fb-181", name: "Hibernian", country: "Scotland", tier: 4, color: "#006A4E", league: "Scottish Premiership" },
  { id: "fb-182", name: "Columbus Crew", country: "USA", tier: 3, color: "#FEDD00", league: "MLS" },
  { id: "fb-183", name: "Atlanta United", country: "USA", tier: 4, color: "#80000A", league: "MLS" },
  { id: "fb-184", name: "Al Ahli", country: "Saudi Arabia", tier: 3, color: "#006B3F", league: "Saudi Pro League" },
  { id: "fb-185", name: "Al Shabab", country: "Saudi Arabia", tier: 4, color: "#F2F2F2", league: "Saudi Pro League" },
  { id: "fb-186", name: "Ulsan HD", country: "South Korea", tier: 3, color: "#0053A0", league: "K League 1" },
  { id: "fb-187", name: "FC Seoul", country: "South Korea", tier: 4, color: "#AC1A2F", league: "K League 1" },
  { id: "fb-188", name: "Pohang Steelers", country: "South Korea", tier: 4, color: "#C8102E", league: "K League 1" },
  { id: "fb-189", name: "Botafogo", country: "Brazil", tier: 3, color: "#1A1A1A", league: "Brasileirao" },
  { id: "fb-190", name: "Cruzeiro", country: "Brazil", tier: 4, color: "#0033A0", league: "Brasileirao" },
];
/* Round 1013: Club Manager's Premier League, Championship, La Liga and
   Brasileirao, filled to their full lineups. Generated by
   scripts/genCareerClubPool.mjs; rerun it after any change to those four
   REAL_LEAGUES rows, and scripts/simCareerClubPool.mjs fails while it is stale. */
export const FALLBACK_CLUBS: ClubData[] = [...HAND_CLUBS, ...CAREER_CLUB_POOL];

/** Membership stays complete even where ordinary access is not supported. */
function careerClubAllowed(club: Pick<ClubData, 'name'>, year?: number): boolean {
  const member = kLeagueMember(club.name);
  return !member?.accessHeld && (member?.gameSince === undefined || year === undefined || year >= member.gameSince);
}

/* ─── Appearances, league + UCL + cups for realistic totals ─── */
/* Round 217: the league appearance band, pulled out of calcAppearances so
   the loan screen can QUOTE the same bands the simulation draws from. One
   table, two readers, so the projection printed on an offer card can never
   disagree with the season that follows it. Pure arithmetic, no rolls. */
function leagueAppsBand(overall: number, clubTier: number, clubName: string, seasonsAtClub: number): { min: number; max: number } {
  const clubAvg = clubAverageRating(clubTier);
  const diff = overall - clubAvg;
  const isEliteClub = ELITE_CLUBS.includes(clubName);
  if (overall >= 95) return { min: 34, max: 38 };
  if (overall >= 90) return { min: 32, max: 38 };
  if (overall >= 85 && clubTier <= 2) return { min: 30, max: 36 };
  if (isEliteClub && diff <= -10) {
    if (seasonsAtClub === 0) return { min: 8, max: 16 };
    if (seasonsAtClub === 1) return { min: 14, max: 22 };
    return { min: 12, max: 20 };
  }
  if (isEliteClub && diff <= -5) {
    if (seasonsAtClub === 0) return { min: 14, max: 22 };
    return { min: 20, max: 28 };
  }
  if (diff >= 15) return { min: 32, max: 38 };
  if (diff >= 5) return { min: 26, max: 34 };
  if (diff >= -5) return { min: 20, max: 30 };
  return { min: 8, max: 18 };
}

export function projectLeagueApps(overall: number, clubTier: number, clubName: string, seasonsAtClub: number, context?: { league: string; year: number }): { min: number; max: number } {
  const band = leagueAppsBand(overall, clubTier, clubName, seasonsAtClub);
  return context?.league === "Russian Premier League" && context.year >= 2026
    ? { min: Math.min(band.min, 30), max: Math.min(band.max, 30) } : band;
}

export function cupFirstRotationView(career: CareerState, clubs: readonly ClubData[]): CupFirstRotationView {
  return readCupFirstView(career, clubs, projectLeagueApps);
}

export function setCupFirstRotation(career: CareerState, clubs: readonly ClubData[], enabled: boolean): CareerState {
  return changeCupFirstRotation(career, clubs, enabled, projectLeagueApps);
}

/* Round 1523: a season reads the morale he pressed on, the number the hub showed him, not the one the summer's
   texts leave behind. advanceProSeason notes it before the phone moves it; a season resumed from the retirement
   screen reads the save's own. A WeakMap, so nothing new is ever saved and nothing outlives the press. */
const MORALE_AT_PRESS = new WeakMap<CareerState, number>();
const moraleAtPress = (state: CareerState): number => MORALE_AT_PRESS.get(state) ?? state.morale;

/* exported for simLoanSpell, which proves the projection and the draw share one table */
export function calcAppearances(overall: number, clubTier: number, age: number, state?: CareerState, fx: BuildEffects = NEUTRAL_EFFECTS): { apps: number; leagueApps: number; academySelectionPlaces?: number; injured: boolean; injuryWeeks: number; injuryName: string | null; injurySevere: boolean } {
  const clubAvg = clubAverageRating(clubTier);
  const diff = overall - clubAvg;

  const isEliteClub = state ? ELITE_CLUBS.includes(state.currentClub) : false;
  const seasonsAtClub = state ? state.seasons.filter(s => s.club === state.currentClub && s.type === "playing").length : 0;

  // --- League appearances (out of 38), band shared with projectLeagueApps ---
  const band = projectLeagueApps(overall, clubTier, state?.currentClub ?? "", seasonsAtClub);
  const leagueMin = band.min, leagueMax = band.max;

  let leagueApps = rand(leagueMin, leagueMax);

  /* Round 130: a happy dressing room gets you picked, a cold one does not.
     Two appearances out of thirty is on purpose. It is enough to measure and
     small enough that it cannot undo thirty rounds of balance work. */
  /* Round 1523: and his head, a step of up to two games from his morale, capped together with the dressing room
     at three either way (careerForm.ts dressingRoomApps), so a warm phone and a happy head never stack past it. */
  if (state) leagueApps = clamp(leagueApps + dressingRoomApps(phoneAppsSwing(state), moraleAtPress(state)) + recentClubForm(state).swing + reducedRoleSwing(state), 0, 38);

  const nextYear = (state?.seasons.at(-1)?.year ?? 0) + 1;
  const frenchLimit = state?.historicalLigue1 === 1 && historicalLigue1Members(nextYear, state.currentClub, state.frenchCalendar2003 === 1 ? 'from2003' : state.frenchCalendar2004 === 1)
    ? playedMatchdays('Ligue 1', nextYear, state.currentClub) : undefined;
  if (frenchLimit !== undefined) leagueApps = Math.min(leagueApps, frenchLimit);
  let academySelectionPlaces: number | undefined;
  if (state && hasFirstTeamPlacement(state)) {
    const year = state.seasons[state.seasons.length - 1].year + 1;
    const field = state.leagueWorld?.year === year ? state.leagueWorld.leagues[state.currentLeague] : undefined;
    const calendar = field ? Math.min(38, 2 * (field.length - 1)) : frenchLimit ?? (state.currentLeague === "Russian Premier League" && year >= 2026 ? 30 : 38);
    academySelectionPlaces = clamp(calendar - leagueApps, 0, PLACEMENT_SENIOR_GAMES);
    leagueApps += academySelectionPlaces;
  }

  /* Round 257: frozen out. You told the club you were staying, the club told
     you what that means. A quarter of the minutes you would otherwise have
     had, and never more than eight games, because the point of a freeze out
     is that you are not in the plans, not that you are playing a bit less. */
  if (state?.frozenOut && state.frozenOut > 0) {
    leagueApps = Math.min(8, Math.round(leagueApps * 0.25));
  }


  // --- UCL appearances (0-13), only Tier 1-2 clubs qualify ---
  let uclApps = 0;
  if (clubTier <= 2) {
    // Group stage: 6-8 games, knockouts add more
    const qualifies = clubTier === 1 ? true : Math.random() < 0.5;
    if (qualifies) {
      const groupApps = rand(6, 8);
      // Higher OVR players at top clubs go deeper
      const deepRunChance = overall >= 90 ? 0.7 : overall >= 85 ? 0.5 : 0.3;
      if (Math.random() < deepRunChance) {
        // Deep run: R16 + QF + SF + possibly Final = 4-5 more
        uclApps = groupApps + rand(3, 5);
      } else {
        // Group exit or R16 exit
        uclApps = groupApps + rand(0, 2);
      }
      // Reduce UCL apps for squad players
      if (leagueApps < 20) {
        uclApps = Math.round(uclApps * 0.5);
      }
    }
  }

  /* The existing draws stay fixed; current league size and suspended entry change only their credited apps. */
  const russiaYear = state?.currentClubCountry === "Russia" ? (state.seasons[state.seasons.length - 1]?.year ?? 0) + 1 : 0;
  if (frenchLimit !== undefined) leagueApps = Math.min(leagueApps, frenchLimit);
  if (russiaYear >= 2026 && state?.currentLeague === "Russian Premier League") leagueApps = Math.min(leagueApps, 30);
  if (russiaYear >= 2022) uclApps = 0;

  // --- Domestic cup appearances (0-7) ---
  let cupApps = 0;
  if (leagueApps >= 20) {
    // Starters play cups too
    cupApps = rand(3, 7);
  } else if (leagueApps >= 10) {
    cupApps = rand(2, 5);
  } else {
    cupApps = rand(1, 3);
  }

  let apps = leagueApps + uclApps + cupApps;

  /* Round 131: stamina, strength and balance decide whether you are still
     standing in April. Deliberately the smallest of the build effects, plus or
     minus seven percent at the extremes, because availability compounds across
     a whole career and it would run away with the game if it were any bigger.

     Applied to the total rather than to the league games on their own, which
     is not a detail: a first choice player at a big club is regularly already
     on 36 or 37 of a possible 38 in the league, so a multiplier applied there
     was being eaten by the ceiling and a build that should have been notably
     more durable came out two games better across twelve seasons. */
  const programme = state ? programmeEffects(state) : null;
  apps = Math.max(0, Math.round(apps * fx.appsMult * (programme?.appsMult ?? 1)));
  if (programme && programme.appsMult !== 1) leagueApps = clamp(Math.round(leagueApps * programme.appsMult), 0, Math.min(38, apps));

  let injured = false;
  let injuryWeeks = 0;
  let injuryName: string | null = null;
  let injurySevere = false;
  let injuryChance = clamp(0.20 + fx.injuryDelta, 0.05, 0.40);
  /* ─── Round 131: the wonderkid tax ───

     The build screen will now let you start at 99, and it should, because he
     asked for it. But the world has to react to a seventeen year old who is
     already the best player alive rather than shrugging, and what actually
     happens to that kid is that he plays every minute of every competition,
     every defender in the league goes through him, and his body pays for it.

     So this reads the overall the career BEGAN at, never the one it has grown
     to. That is the whole point: a player who climbed to 90 by twenty three
     earned it season by season and is not touched by this at all, while a
     player who was handed 90 on the creation screen carries the risk of it
     from his first pro season to his twenty fourth birthday. A 99 start adds
     seventeen points of injury chance a year for seven years. A 62 start adds
     one. Saves from before this round have no starting overall recorded and so
     are never affected, which is also correct: nobody was handed anything
     before this round, the cap was 85. */
  const startedAt = state?.startingOverall;
  if (typeof startedAt === "number" && startedAt > 60 && age <= 23) {
    injuryChance = clamp(injuryChance + clamp(startedAt - 60, 0, 39) * 0.0045, 0.05, 0.42);
  }
  // Cryotherapy reduces injury risk by 15%
  if (state?.purchasedItems?.includes("perf_cryo")) injuryChance -= 0.03;
  /* Round 134: the same idea, generic. A house ten minutes from the training
     ground, a driver instead of a 1am motorway, a physio who answers his
     phone. Capped at three points of injury chance in total, which is about
     the same as the cryo chamber on its own, so buying every single one of
     them is a small edge rather than immunity. */
  injuryChance -= injuryDropFromItems(state);
  /* Round 253: every rushed comeback leaves the body permanently more
     fragile, capped at six points so a career of shortcuts is a real
     handicap rather than a death sentence. */
  injuryChance += state?.rehabFragility ?? 0;
  if (state) injuryChance += preparationInjuryDelta(state);
  injuryChance += programme?.injuryDelta ?? 0;
  injuryChance = clamp(injuryChance, 0.04, 0.42);
  const injuryRoll = rollSeasonInjury(injuryChance);
  if (injuryRoll) {
    injured = true;
    injuryName = injuryRoll.name;
    injurySevere = injuryRoll.severe;
    injuryWeeks = injuryRoll.weeks;
    // Elite recovery clinic halves injury time
    if (state?.purchasedItems?.includes("elite_recovery")) {
      injuryWeeks = Math.max(1, Math.round(injuryWeeks * 0.5));
    }
    // Sleep optimization clinic reduces recovery further
    if (state?.purchasedItems?.includes("perf_sleep")) {
      injuryWeeks = Math.max(1, injuryWeeks - 1);
    }
    if (injuryWeeks < 14) injurySevere = false;
    const missedApps = Math.round(injuryWeeks * apps / 46);
    apps = Math.max(1, apps - clamp(missedApps, 0, injurySevere ? 34 : 12));
  }

  leagueApps = Math.min(leagueApps, apps, frenchLimit ?? Infinity);
  if (russiaYear >= 2026 && state?.currentLeague === "Russian Premier League") leagueApps = Math.min(leagueApps, 30, apps);
  return { apps, leagueApps, injured, injuryWeeks, injuryName, injurySevere, ...(academySelectionPlaces !== undefined ? { academySelectionPlaces } : {}) };
}

/* ─── Goals per 38 apps by position & overall rating ───
   Round 131: the last argument is the build multiplier. It is 1 for everybody
   who did not shape their player, and for the rival simulation and the
   international stub, which have no build to read. */
function calcGoals(position: string, apps: number, overall?: number, mult = 1, roll?: number): number {
  const ovr = overall ?? 75;
  let lo: number, hi: number;

  switch (position) {
    case "ST":
      if (ovr >= 96) { lo = 35; hi = 48; }
      else if (ovr >= 93) { lo = 30; hi = 42; }
      else if (ovr >= 90) { lo = 25; hi = 35; }
      else if (ovr >= 85) { lo = 20; hi = 32; }
      else if (ovr >= 75) { lo = 12; hi = 22; }
      else if (ovr >= 65) { lo = 6; hi = 14; }
      else { lo = 3; hi = 8; }
      break;
    case "LW": case "RW":
      if (ovr >= 96) { lo = 32; hi = 45; }
      else if (ovr >= 93) { lo = 28; hi = 38; }
      else if (ovr >= 90) { lo = 22; hi = 32; }
      else if (ovr >= 85) { lo = 16; hi = 26; }
      else if (ovr >= 75) { lo = 8; hi = 16; }
      else if (ovr >= 65) { lo = 4; hi = 10; }
      else { lo = 2; hi = 6; }
      break;
    case "CAM":
      if (ovr >= 90) { lo = 14; hi = 22; }
      else if (ovr >= 85) { lo = 10; hi = 18; }
      else if (ovr >= 75) { lo = 6; hi = 12; }
      else { lo = 3; hi = 8; }
      break;
    case "CM":
      if (ovr >= 90) { lo = 6; hi = 12; }
      else { lo = 3; hi = 8; }
      break;
    case "CDM": lo = 1; hi = 4; break;
    case "CB": case "LB": case "RB": lo = 0; hi = 3; break;
    case "GK": return 0;
    default: lo = 0; hi = 3;
  }

  const per38 = lo + Math.floor((roll ?? Math.random()) * (hi - lo + 1));
  const rawGoals = Math.max(0, Math.round(per38 * apps / 38 * mult));

  // Floor for 90+ attackers in a full season (20+ apps)
  if (ovr >= 90 && apps >= 20 && ["ST", "LW", "RW", "CAM"].includes(position)) {
    return Math.max(Math.round(15 * mult), rawGoals);
  }
  return rawGoals;
}

/* ─── Assists per 38 apps by position ─── */
function calcAssists(position: string, apps: number, overall?: number, mult = 1, roll?: number): number {
  const ovr = overall ?? 75;
  let lo: number, hi: number;

  if (ovr >= 90) {
    switch (position) {
      case "CAM": case "CM": lo = 15; hi = 22; break;
      case "LW": case "RW": lo = 12; hi = 18; break;
      case "ST": lo = 8; hi = 13; break;
      default: lo = 2; hi = 6;
    }
  } else {
    const per38: Record<string, [number, number]> = {
      CAM: [10, 18], LW: [8, 15], RW: [8, 15], CM: [5, 10],
      ST: [3, 8], CDM: [2, 6], CB: [1, 4], LB: [1, 4], RB: [1, 4], GK: [0, 0],
    };
    [lo, hi] = per38[position] || [1, 4];
  }
  return Math.max(0, Math.round((lo + Math.floor((roll ?? Math.random()) * (hi - lo + 1))) * apps / 38 * mult));
}

/* ─── Season rating 1-10 ─── */
/* Round 1016: a defender is rated on his defending. A player wrote in on
   2026-10-05 that as a CB or CDM goals should not matter as much, and the
   engine agreed with him the wrong way: only the keeper's clean sheets reached
   the rating, so centre backs had the most poor seasons on the pitch and the
   fewest elite ones. Measured over 10,000 seeded careers before this round
   (creation screen builds, both eras): CB 24% poor and 28% elite, the
   strikers, wingers and number tens 12 to 15% poor and 47 to 49% elite
   (scripts/simCareerPositionRatings.mjs has the numbers).
   Back line: each clean sheet he kept, the number already drawn for the
   season and shown in his history. Holding midfielder: nothing defensive is
   drawn for him, so the honest proxy is the team's EXPECTED clean sheets in
   the games he played, his appearances times 0.325, the middle of the 20 to
   45 percent share the back line draws in generateSeasonStats. It is a pure
   function of numbers already drawn, so it adds no Math.random call and is
   never shown as a stat. */
const DEFENSIVE_SHEET_CREDIT = 0.035;
const CDM_EXPECTED_SHEET_SHARE = 0.325;
const CDM_CREDIT_SHARE = 0.75;
export function defensiveRatingCredit(position: string, apps: number, cleanSheets: number): number {
  if (position === "CB" || position === "LB" || position === "RB") return cleanSheets * DEFENSIVE_SHEET_CREDIT;
  if (position === "CDM") return apps * CDM_EXPECTED_SHEET_SHARE * DEFENSIVE_SHEET_CREDIT * CDM_CREDIT_SHARE;
  return 0;
}
/* Round 1525: a season's rating reads his overall against his club's average, this much a point. */
const RATING_PER_OVERALL = 0.06;
/** Round 1525: the rating the same season would carry at an elite club, so a national award reads one scale
 *  whatever club he plays for (soccerSeasonAwards.ts). */
export function seasonLevel(rating: number, clubTier: number): number {
  return rating - RATING_PER_OVERALL * (clubAverageRating(1) - clubAverageRating(clubTier));
}
function calcSeasonRating(position: string, apps: number, goals: number, assists: number, cleanSheets: number, overall: number, clubTier: number, buildDelta = 0, roll?: number): number {
  const clubAvg = clubAverageRating(clubTier);
  const diff = overall - clubAvg;
  let base = 6.0 + diff * RATING_PER_OVERALL;
  if (position === "GK") { base += cleanSheets * 0.08; }
  else if (["ST", "LW", "RW", "CAM"].includes(position)) { base += goals * 0.04 + assists * 0.03; }
  else { base += goals * 0.06 + assists * 0.04; }
  base += defensiveRatingCredit(position, apps, cleanSheets);
  if (apps >= 30) base += 0.3;
  else if (apps < 15) base -= 0.4;
  /* Round 131: a build that suits the job reads better in the ratings than a
     build that does not, even at the same overall. A centre back is judged on
     his defending, a winger on what he does at the other end. */
  base += buildDelta;
  base += ((roll ?? Math.random()) - 0.5) * 0.8;
  return clamp(parseFloat(base.toFixed(1)), 3.0, 10.0);
}

/* Round 1041: the association whose cup a season's club played (a Welsh club
   in the English leagues plays the FA Cup, Monaco the Coupe de France), and
   that cup's name where the table names it, today's "Domestic Cup" otherwise. */
function seasonCupAssociation(season: Pick<SeasonRecord, 'club' | 'clubCountry' | 'year'>, s: CareerState): string {
  const league = season.club === s.currentClub ? s.currentLeague
    : (FALLBACK_CLUBS.find(c => c.name === season.club)?.league ?? s.currentLeague);
  return cupAssociation(season.clubCountry, league, season.year);
}
function seasonCupTitle(season: SeasonRecord, s: CareerState): string {
  const st = domesticCupFor(seasonCupAssociation(season, s), season.year);
  return cupTitle(st.kind === "NAMED" ? st.name : undefined);
}

type CupSeasonFacts = Pick<SeasonRecord, 'club' | 'clubCountry' | 'clubTier' | 'year' | 'domesticCup' | 'ovr' | 'rating' | 'apps' | 'goals' | 'assists'>;

function clubCupInput(season: CupSeasonFacts, career: CareerState, clubs: readonly ClubData[]): CupRunInput {
  return {
    includeOpening: true,
    recordMoments: true,
    status: domesticCupFor(seasonCupAssociation(season, career), season.year), club: season.club, year: season.year, won: season.domesticCup,
    chance: cupChanceFor({ elite: eliteInYear(ELITE_CLUBS, season.club, season.year), tier: season.clubTier,
      performanceBoost: seasonPerformanceBoost(season.ovr ?? career.overall, season.rating) }),
    clubs, goals: season.goals, apps: season.apps,
    seedKey: `${career.playerName}|${season.club}|${season.year}|${season.apps}|${season.goals}|${season.assists}|${season.rating}`,
  };
}

/* ─── Season simulation ─── */
function generateSeasonStats(
  state: CareerState, clubs: ClubData[], rateSeason?: (apps: number, openingForm: number, injuryWeeks: number) => NonNullable<SeasonRecord['ratingPath']>,
  cupRotation?: { plan: CupFirstRotationPlan; clubs: ClubData[]; eligible: boolean },
  offerPlayedLeague = false,
) {
  const { position, age, overall, currentClubTier } = state;
  const isGK = position === "GK";
  const lastYear = state.seasons.length > 0 ? state.seasons[state.seasons.length - 1].year : 0;

  /* Round 131: this is where the build stops being decoration. Two strikers on
     the same overall, one shaped for finishing and a light frame, one shaped
     for strength and a big one, now come out of this function with different
     numbers of games, goals, assists and a different rating. */
  const fx = careerBuildEffects(state);

  const appearance = calcAppearances(overall, currentClubTier, age, state, fx);
  const generic = serveClubSuspension(appearance.apps, appearance.leagueApps, state.pendingSuspensionMatches);
  const { served } = generic;
  const seasonYear = lastYear + 1;
  const division = leagueKeyInYear({ name: state.currentClub, league: state.currentLeague }, seasonYear);
  const historicalGap = seasonYear < 2026 && !division;
  // Historical membership can establish that the club dropped out
  // without supplying the following season's whole lower-division field.
  const unlistedItaly = state.italianDiscipline === 1 && state.currentClubCountry === 'Italy'
    && italianDisciplineYear(seasonYear) && historicalGap;
  const unlistedSpain = state.internationalDiscipline === 1 && state.currentClubCountry === 'Spain'
    && seasonYear >= 2024 && historicalGap;
  // The match-by-match path serves this on the actual fixture. A season
  // played in one click (including injury recovery) still has an opener.
  const annual = !offerPlayedLeague || appearance.injurySevere;
  const servedItalianBan = annual
    ? (unlistedItaly ? state.pendingItalianBan : italianRules(state, state.currentLeague, seasonYear)?.openingBan)
    : undefined;
  const transferredBan = incomingBan(state, state.currentLeague, seasonYear);
  const servesOpener = !!transferredBan || !!servedItalianBan
    || (annual && !!(unlistedSpain ? state.pendingSpanishDismissal : spanishRules(state, state.currentLeague, seasonYear)?.openingBan));
  const missed = servesOpener && generic.leagueApps > 0 && generic.apps > 0 ? 1 : 0;
  const apps = generic.apps - missed, leagueApps = generic.leagueApps - missed;
  const { injured, injuryWeeks, injuryName, injurySevere } = appearance;
  const programme = programmeEffects(state);
  const goalRoll = !isGK ? Math.random() : undefined;
  const assistRoll = Math.random();
  const goalMult = fx.goalMult * programme.goalMult;
  const assistMult = fx.assistMult * programme.assistMult;
  const goalBonus = apps > 0 && state.divingActive && !isGK ? 2 : 0;
  /* A clean sheet belongs to the whole back line, not the keeper alone. This
     was gated on GK, so a defender's Clean Sheets tile read 0 for an entire
     career (a player reported it on 2026-09-23). The back line now draws the
     same share of the team's shutouts as the keeper does. */
  const keepsSheets = isGK || position === "CB" || position === "LB" || position === "RB";
  const cleanSheets = keepsSheets ? clamp(Math.round(apps * rand(20, 45) / 100 * fx.cleanSheetMult * programme.cleanSheetMult), 0, apps) : 0;
  const yellowCards = Math.round(rand(0, Math.min(8, Math.round(apps * 0.25))) * programme.yellowCardMult);
  const redCards = Math.random() < 0.08 * programme.redCardMult && apps > 0 ? 1 : 0;
  /* Round 1523: his morale is worth a tenth of a rating point a step, beside the build's own delta. */
  const ratingRoll = Math.random();
  const ratingAt = (ovr: number, goals: number, assists: number) => calcSeasonRating(position, apps, goals, assists, cleanSheets,
    ovr, currentClubTier, fx.ratingDelta + soccerMoraleRating(moraleAtPress(state)), ratingRoll);
  let goals = calcGoals(position, apps, overall, goalMult, goalRoll) + goalBonus;
  let assists = calcAssists(position, apps, overall, assistMult, assistRoll);
  let rating = ratingAt(overall, goals, assists);
  const ratingPath = rateSeason && !injurySevere ? rateSeason(apps, rating, injuryWeeks) : undefined;
  let effectiveOvr = overall;
  if (ratingPath) {
    effectiveOvr = seasonAverageOvr(ratingPath);
    goals = calcGoals(position, apps, effectiveOvr, goalMult, goalRoll) + goalBonus;
    assists = calcAssists(position, apps, effectiveOvr, assistMult, assistRoll);
    rating = ratingAt(effectiveOvr, goals, assists);
  }

  // --- Trophy realism ---
  /* Round 929: elite only in a season where the era tier rules leave the club
     at tier 1, so Man City and PSG stop winning two leagues in three in the
     1990s. Same Math.random calls below, only the threshold moves. */
  const isElite = eliteInYear(ELITE_CLUBS, state.currentClub, seasonYear);
  const performanceBoost = seasonPerformanceBoost(effectiveOvr, rating);

  let leagueChance: number;
  if (isElite) leagueChance = 0.65;
  else if (currentClubTier === 1) leagueChance = 0.25;
  else if (currentClubTier === 2) leagueChance = 0.10;
  else leagueChance = 0.03;
  leagueChance = Math.min(0.85, leagueChance + performanceBoost);
  /* Round 1041: the cup's odds come from soccerCareerCup.ts, the same numbers
     as before, so the run drawn after the season reads the coin's own odds. */
  const cupChance = cupChanceFor({ elite: isElite, tier: currentClubTier, performanceBoost });

  const winLeague = Math.random() < leagueChance && !unlistedItaly && !unlistedSpain;
  /* Round 1041: the coin is still drawn, so the main stream does not move,
     but a season in which the association played no cup (the KNVB Cup of
     2019-20, the U.S. Open Cup of 2020 and 2021, Mexico after the Copa MX,
     Argentina before 2011-12) is never won. */
  const winCup = Math.random() < cupChance
    && domesticCupFor(cupAssociation(state.currentClubCountry, state.currentLeague, seasonYear), seasonYear).kind !== "NONE";
  /* Round 929: the league finish, from its own generator seeded off this
     season, so the main Math.random stream does not move. Round 1037: a
     season before 2026-27 is drawn in the league the club was really in
     that year, at that season's verified size, and a club in none of the
     six ledger leagues that year gets no finish but a title. */
  const finish = drawLeagueFinish({
    league: division, year: seasonYear, tier: currentClubTier, elite: isElite, rating, leagueTitle: winLeague,
    seedKey: `${state.playerName}|${state.currentClub}|${seasonYear}|${apps}|${goals}|${assists}|${rating}`,
  });
  /* Round 1012: the season's derbies against real rivals in the same league,
     drawn from a generator keyed off this season and each rival, so the main
     Math.random stream does not move. The key is spread only when there is a
     derby, so every other season serialises exactly as before. A severe
     injury season goes on the record without its title (playPendingProSeason
     drops it, the table was never finished for him), so its derbies are drawn
     without the title nudge too and the row never contradicts itself. */
  /* Release AQ: a 2026 on world season holds its league games to his
     appearances and to the division's own calendar (34 in an 18 club
     division): recordLeagueWorldSeason writes the row that way. It did so
     after the derbies had been drawn from the unheld number, so a row could
     carry a derby he played in a league game its own count has no room for
     (14 of 2854 derby seasons, replayed from their rows, drew another
     answer). The same hold comes first now, so the row and its derbies are
     one season. Outside a saved world nothing changes. */
  const fields = state.leagueWorld?.year === seasonYear ? state.leagueWorld.leagues : undefined;
  const worldField = cupRotation && fields
    ? Object.values(fields).find(clubs => clubs.some(club => clubKeyOf(club) === clubKeyOf(state.currentClub)))
    : fields?.[state.currentLeague];
  const historicalField = offerPlayedLeague && !worldField
    ? (state.historicalBundesliga === 1 ? historicalBundesligaMembers(seasonYear, state.currentClub) : null)
      ?? (state.historicalSerieA === 1 ? historicalSerieAMembers(seasonYear, state.currentClub) : null)
      ?? (state.historicalLaLiga === 1 ? historicalLaLigaMembers(seasonYear, state.currentClub) : null)
    : null;
  const participants = worldField ?? historicalField;
  const leagueBeforeRotation = participants ? Math.min(leagueApps, apps, 2 * (participants.length - 1)) : leagueApps;
  // The keyed exit is known before the draw names opponents. Set the league count before any consumer sees this season.
  const cupReview = cupRotation && assessCupFirstRotation(cupRotation.plan, clubCupInput({
    club: state.currentClub, clubCountry: state.currentClubCountry, clubTier: currentClubTier, year: seasonYear,
    domesticCup: winCup, ovr: effectiveOvr, rating, apps, goals, assists,
  }, state, cupRotation.clubs), leagueBeforeRotation, appearance.academySelectionPlaces, cupRotation.eligible, injured, served > 0);
  const leagueGames = leagueBeforeRotation - (cupReview?.count ?? 0);
  const derbies = resolveSeasonDerbies({
    club: state.currentClub, league: state.currentLeague, year: seasonYear, clubs, elite: ELITE_CLUBS,
    position, apps, leagueApps: leagueGames, goals, leagueTitle: winLeague && !(injured && injurySevere),
    seedKey: `${state.playerName}|${state.currentClub}|${seasonYear}|${apps}|${goals}|${assists}|${rating}|derby`,
  });

  const season: SeasonRecord = {
    year: lastYear + 1, age,
    club: state.currentClub, clubCountry: state.currentClubCountry, clubTier: currentClubTier,
    apps, leagueApps: leagueGames, goals, assists, cleanSheets, yellowCards, redCards, rating,
    ...(appearance.academySelectionPlaces !== undefined ? { academySelectionPlaces: appearance.academySelectionPlaces } : {}),
    ...(served > 0 ? { suspensionMatches: served } : {}),
    ...(servesOpener && { leagueSuspensions: 1 }),
    ...(servedItalianBan && { servedItalianBan }),
    ...(transferredBan && { transferredBan }),
    ovr: effectiveOvr,
    ...(ratingPath ? { ratingPath } : {}),
    injury: injured ? injuryName : null, injuryWeeks: injured ? injuryWeeks : 0, injurySevere: injured ? injurySevere : false,
    leagueTitle: winLeague, ...finish, ...(derbies.length > 0 ? { derbies } : {}), domesticCup: winCup, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null,
    type: "playing",
    intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  };
  const otherApps = apps - leagueGames;
  const leagueBaseline: PlayedLeagueBaseline | undefined = offerPlayedLeague ? {
    otherApps,
    otherGoals: Math.min(goals, calcGoals(position, otherApps, effectiveOvr, goalMult, goalRoll)),
    otherAssists: Math.min(assists, calcAssists(position, otherApps, effectiveOvr, assistMult, assistRoll)),
    otherSheets: apps ? Math.round(cleanSheets * otherApps / apps) : 0,
    ratingDelta: fx.ratingDelta + soccerMoraleRating(moraleAtPress(state)),
    ratingRoll,
  } : undefined;
  return { season, cupReview, leagueBaseline };
}

/* ─── Wage by tier (euros per week) ─── */
function wageForTier(tier: number, overall: number, draw = rand): number {
  if (tier === 1) {
    if (overall >= 95) return draw(380000, 550000);
    if (overall >= 90) return draw(250000, 380000);
    if (overall >= 85) return draw(150000, 250000);
    if (overall >= 80) return draw(80000, 150000);
    return draw(30000, 80000);
  }
  if (tier === 2) {
    if (overall >= 85) return draw(70000, 120000);
    if (overall >= 80) return draw(40000, 80000);
    if (overall >= 75) return draw(20000, 50000);
    return draw(8000, 20000);
  }
  if (tier === 3) {
    if (overall >= 75) return draw(10000, 25000);
    return draw(5000, 15000);
  }
  // Tier 4
  return draw(500, 5000);
}

/** Use the same bands as transfer offers without consuming an offer draw. */
export function clubWeeklyPayRange(tier: number, overall: number) {
  return {
    low: wageForTier(tier, overall, low => low),
    high: wageForTier(tier, overall, (_, high) => high),
  };
}

export function formatWage(wage: number): string {
  /* Round 258: same trick as formatNetWorth. Build in euros, convert on the
     way out, so the wage slip follows the player's chosen currency and the
     stored number never moves. */
  if (wage >= 1000) return localizeMoney(`€${(wage / 1000).toFixed(0)}k/wk`);
  return localizeMoney(`€${wage}/wk`);
}

/* ─── Generate initial contract offers (age 17) ─── */
export function generateContractOffers(clubs: ClubData[], overall: number, age: number, academyClubName?: string): ContractOffer[] {
  clubs = clubs.filter(club => careerClubAllowed(club));
  let targetTiers: number[];
  if (overall >= 66) targetTiers = [2, 2, 3];
  else if (overall >= 56) targetTiers = [3, 3, 3];
  else targetTiers = [3, 4, 4];

  const offers: ContractOffer[] = [];
  const usedNames = new Set<string>();

  // Round 54: the club that raised you ALWAYS offers a first-team deal.
  // Slightly lighter wage (they know you would play for free), but it is the
  // only path to homegrown-legend storylines. Owner feedback: "you should be
  // able to play for the team you started at in academy".
  if (academyClubName) {
    const parentClub = clubs.find(c => c.name === academyClubName);
    if (parentClub) {
      usedNames.add(parentClub.name);
      offers.push({
        club: parentClub,
        contractYears: rand(3, 5),
        wage: Math.round(wageForTier(parentClub.tier, overall) * 0.8),
        transferFee: 0,
        isHomegrown: true,
      });
    }
  }

  for (const tier of targetTiers) {
    const candidates = getClubsByTier(clubs, tier).filter(c => !usedNames.has(c.name));
    if (candidates.length === 0) continue;
    const club = pickAcrossLeagues(candidates);
    usedNames.add(club.name);
    offers.push({ club, contractYears: rand(2, 4), wage: wageForTier(tier, overall), transferFee: 0 });
  }
  return offers;
}

/* ─── Interested tiers by rating ─── */
function getInterestedTiers(overall: number, age?: number): number[] {
  // Age-based restrictions: 40+ only lower league/amateur, 38+ rarely top clubs
  if (age && age >= 40) return [3, 4];
  if (age && age >= 38) {
    if (overall >= 86) return [2, 3]; // No tier 1 for 38+
    if (overall >= 76) return [2, 3];
    return [3, 4];
  }
  if (overall >= 86) return [1];
  if (overall >= 76) return [1, 2];
  if (overall >= 66) return [2, 3];
  return [3, 4];
}

/* ─── Realistic Transfer Fee ─── */
function realisticTransferFee(overall: number, age: number): number {
  let minFee: number, maxFee: number;
  if (overall >= 95) {
    if (age <= 22) { minFee = 220; maxFee = 300; }
    else if (age <= 26) { minFee = 250; maxFee = 320; }
    else if (age <= 29) { minFee = 190; maxFee = 260; }
    else if (age <= 32) { minFee = 80; maxFee = 140; }
    else { minFee = 30; maxFee = 70; }
  } else if (overall >= 90) {
    if (age <= 22) { minFee = 150; maxFee = 220; }
    else if (age <= 26) { minFee = 170; maxFee = 240; }
    else if (age <= 29) { minFee = 120; maxFee = 180; }
    else if (age <= 32) { minFee = 50; maxFee = 90; }
    else { minFee = 20; maxFee = 45; }
  } else if (overall >= 85) {
    if (age <= 22) { minFee = 80; maxFee = 130; }
    else if (age <= 26) { minFee = 100; maxFee = 160; }
    else if (age <= 29) { minFee = 70; maxFee = 110; }
    else if (age <= 32) { minFee = 25; maxFee = 55; }
    else { minFee = 10; maxFee = 30; }
  } else if (overall >= 80) {
    if (age <= 22) { minFee = 40; maxFee = 75; }
    else if (age <= 26) { minFee = 55; maxFee = 90; }
    else if (age <= 29) { minFee = 35; maxFee = 65; }
    else if (age <= 32) { minFee = 12; maxFee = 30; }
    else { minFee = 5; maxFee = 15; }
  } else if (overall >= 75) {
    if (age <= 22) { minFee = 20; maxFee = 45; }
    else if (age <= 26) { minFee = 28; maxFee = 55; }
    else if (age <= 29) { minFee = 15; maxFee = 35; }
    else { minFee = 5; maxFee = 18; }
  } else if (overall >= 65) { minFee = 1; maxFee = 8; }
  else { minFee = 0.1; maxFee = 1; }
  return Math.round((minFee + Math.random() * (maxFee - minFee)) * 10) / 10;
}

function feeDescription(feeMillions: number): string {
  if (feeMillions > 200) return pick(["record breaking transfer", "the most expensive signing in football history"]);
  if (feeMillions >= 150) return pick(["extraordinary transfer fee", "among the most expensive moves in history"]);
  if (feeMillions >= 100) return pick(["mega money move", "one of the biggest deals of the season"]);
  if (feeMillions >= 60) return pick(["huge transfer", "blockbuster deal"]);
  if (feeMillions >= 30) return pick(["big money move", "major signing"]);
  if (feeMillions >= 15) return pick(["significant transfer", "notable signing"]);
  if (feeMillions >= 5) return pick(["decent transfer fee", "solid investment"]);
  if (feeMillions >= 1) return pick(["modest fee", "reasonable deal", "solid signing"]);
  return pick(["budget signing", "low cost move", "bargain deal"]);
}

/* ─── Make a single offer ─── */
/* ─── Round 217: the loan move ───
   The appearance model has benched overmatched kids at big clubs since the
   early rounds; what never existed was the way out every real career has.
   When the projection says fringe and the player is young with contract to
   run, one or two clubs a division or two down call with the classic offer:
   come play every week. The contract and wage stay with the parent club,
   only the football moves, and the season genuinely plays out at the loan
   club: its tier, its title chances, its dressing room. Development follows
   through the existing form arithmetic, which pays players who PLAY, so the
   loan is not a stat cheat, it is minutes. */
function enterTransferWindow(s: CareerState, clubs: ClubData[]): void {
  if (s.age >= 18) {
    /* Round 257: the streak is read by clubVerdict below and written here, so
       it has to be updated BEFORE the verdict is taken, and it counts the
       season that has just finished. Three strikes is a bad season whether or
       not it produced a verdict, which is what makes a second one an
       escalation rather than a coin flip. */
    const strikes = seasonStrikes(s);
    s.transferSituation = determineTransferSituation(s, clubs);
    s.badSeasonStreak = strikes.length >= 3 ? (s.badSeasonStreak ?? 0) + 1 : 0;
    const sit = s.transferSituation;
    Object.assign(s, closeLoyaltyForExpiry(s));
    if (sit.type === "frozen_out") {
      s.morale = clamp(s.morale - 12, 0, 100);
      s.events.push(
        sit.mode === "released"
          ? `📄 ${s.currentClub} have torn up your contract. You are a free agent.`
          : sit.mode === "loan_listed"
            /* Release BA: no agent yet, or No Agent ("self"), means nobody to tell but you. */
            ? s.agentId && s.agentId !== "self"
              ? `📤 ${s.currentClub} have told your agent to find you a loan for next season.`
              : `📤 ${s.currentClub} have told you to find a loan for next season.`
            : `📤 ${s.currentClub} have put you on the transfer list.`,
      );
    }
    /* An ordinary loan offer alongside a verdict would just be noise: the
       verdict screen carries its own. */
    s.pendingLoanOffers = s.transferSituation.type === "frozen_out"
      ? null
      : determineLoanOffers(s, clubs);
    s.phase = "transfer_window";
    /* Release AT: the club's own sale or loan cancels an accepted smaller role too. acceptLoan and
       acceptOffer cancel it with a delete on THEIR copy, and the assign below copies what the moved copy
       has but cannot take away a key it lacks, so the plan stayed on the save (one of 113 queued plans in
       500 careers; a ban year after it would have written an interrupted role result for the old club). */
    const verdictClub = s.currentClub, verdictLoan = s.loan;
    Object.assign(s, completeClubVerdictMove(s));
    if (s.currentClub !== verdictClub || s.loan !== verdictLoan) cancelReducedRole(s);
  } else { s.phase = "playing"; }
}

export function determineLoanOffers(state: CareerState, clubs: ClubData[]): ContractOffer[] | null {
  if (state.loan) return null;
  if (state.age > 23 || state.contractYearsLeft < 2) return null;
  if (state.currentClubTier > 2) return null;
  const seasonsAtClub = state.seasons.filter(ss => ss.club === state.currentClub && ss.type === "playing").length;
  const here = projectLeagueApps(state.overall, state.currentClubTier, state.currentClub, seasonsAtClub, { league: state.currentLeague, year: nextSeasonYear(state) });
  /* real minutes already on the table means no loan market */
  if (here.max >= 24) return null;
  const lastSeason = state.seasons[state.seasons.length - 1];
  const pool = projectLeagueWorldClubs(state, adjustClubsForYear(clubs, (lastSeason?.year ?? 2024) + 1), (lastSeason?.year ?? 2024) + 1)
    .filter(club => careerClubAllowed(club));
  const exclude = new Set<string>([state.currentClub]);
  if (state.spanishAcademyYear || state.italianAcademyYear || state.frenchAcademyYear) for (const c of pool) {
    if (clubKeyOf(c.name) === clubKeyOf(state.currentClub)) exclude.add(c.name);
  }
  /* every tier below the parent is a candidate market, because the tier
     that can PROMISE a fringe kid real minutes depends on how good he
     already is: a 66 at a giant needs the third or fourth tier, a 74 can
     be a starter one step down. Two offers at most, best tiers first. */
  const offers: ContractOffer[] = [];
  for (let tier = state.currentClubTier + 1; tier <= 4 && offers.length < 2; tier++) {
    const candidates = getClubsByTier(pool, tier).filter(c =>
      !exclude.has(c.name) && projectLeagueApps(state.overall, c.tier, c.name, 0, { league: c.league, year: nextSeasonYear(state) }).min >= 20,
    );
    if (candidates.length === 0) continue;
    const club = pickAcrossLeagues(candidates);
    exclude.add(club.name);
    /* wage unchanged: the parent club keeps paying the contract */
    offers.push({ club, contractYears: 1, wage: state.weeklyWage, transferFee: 0, isLoan: true });
  }
  return offers.length > 0 ? offers : null;
}

export function acceptLoan(prev: CareerState, offer: ContractOffer): CareerState {
  if (!careerClubAllowed(offer.club, nextSeasonYear(prev))) return prev;
  const s = { ...prev };
  if (s.loan || !offer.isLoan) return s;
  cancelReducedRole(s);
  clearTransferBrief(s, prev, projectLeagueApps);
  s.loan = {
    parentClub: s.currentClub, parentTier: s.currentClubTier, parentLeague: s.currentLeague,
    parentCountry: s.currentClubCountry, parentColor: s.currentClubColor,
  };
  s.currentClub = offer.club.name; s.currentClubCountry = offer.club.country;
  if (s.currentClub !== prev.currentClub) {
    delete s.seasonAmbition;
    delete s.seasonPreparation;
    Object.assign(s, endCareerMentorForMove(s, s.currentClub));
    closeCoachPromiseRepair(s, 'club-changed');
    clearCupFirstRotation(s);
  }
  s.currentClubTier = offer.club.tier; s.currentClubColor = offer.club.color; s.currentLeague = offer.club.league;
  s.phase = "playing"; s.pendingOffers = []; s.transferSituation = null; s.pendingLoanOffers = null;
  /* Round 257: same rule as a transfer. The freeze out was the parent club's,
     and you are not at the parent club any more. */
  s.frozenOut = 0;
  s.badSeasonStreak = 0;
  s.morale = clamp(s.morale + 6, 0, 100);
  /* Round 974: added to the season's log, never written over it. A move
     used to wipe the log, so a season that ended in a transfer kept one
     line of its story. */
  s.events = [...s.events, `🛫 Off on loan to ${offer.club.name} ${getFlag(offer.club.country)} for the season. The message from upstairs was simple: go and play.`];
  // Round 244: a captain who leaves on loan hands the armband over; it can
  // be earned back, it is never kept warm.
  endClubCaptaincy(s, "loan");
  return clearLoyaltyChoice(s);
}

function returnFromLoan(s: CareerState, clubs: ClubData[], year: number): void {
  if (!s.loan) return;
  const back = s.loan;
  cancelReducedRole(s);
  s.currentClub = back.parentClub; s.currentClubTier = back.parentTier;
  s.currentLeague = back.parentLeague; s.currentClubCountry = back.parentCountry;
  s.currentClubColor = back.parentColor;
  s.loan = null;
  Object.assign(s, endCareerMentorForMove(s, s.currentClub));
  closeCoachPromiseRepair(s, 'club-changed');
  clearCupFirstRotation(s);
  prepareLeagueWorld(s, clubs, year + 1);
  const backSeasons = s.seasons.filter(row => row.club === back.parentClub && row.type === "playing").length;
  const nextHere = projectLeagueApps(s.overall, s.currentClubTier, back.parentClub, backSeasons, { league: s.currentLeague, year: year + 1 });
  if (nextHere.min >= 20) {
    s.morale = clamp(s.morale + 5, 0, 100);
    s.events.push(`🔙 Loan over. Back at ${back.parentClub}, and this time they are planning around you: about ${nextHere.min} to ${nextHere.max} league games on the table.`);
  } else {
    s.events.push(`🔙 Loan over. Back at ${back.parentClub}, and the pecking order has not moved much: about ${nextHere.min} to ${nextHere.max} league games unless something changes.`);
  }
}

/** Complete a new club listing using its existing offer, then show the move once. */
export function completeClubVerdictMove(prev: CareerState): CareerState {
  const verdict = prev.transferSituation;
  if (verdict?.type !== "frozen_out" || verdict.mode === "released") return prev;
  const loan = verdict.mode === "loan_listed";
  const offer = verdict.offers.find(candidate => !!candidate.isLoan === loan);
  if (!offer || (loan && prev.loan)) return prev;
  const moved = loan ? acceptLoan(prev, offer) : acceptOffer(prev, offer, true);
  moved.phase = "transfer_window";
  moved.transferSituation = {
    type: "club_move", mode: loan ? "loan" : "sale", fromClub: prev.currentClub,
    toClub: moved.currentClub, contractYears: moved.contractYearsLeft, wage: moved.weeklyWage,
    transferFee: loan ? 0 : offer.transferFee, reasons: [...verdict.reasons],
  };
  return moved;
}

function makeOffer(clubs: ClubData[], tier: number, overall: number, age: number, exclude: Set<string>, marketValue: number, seasons: CareerState['seasons'], isDream = false, preferredCandidates?: ClubData[]): ContractOffer | null {
  const candidates = preferredCandidates ?? getClubsByTier(clubs, tier).filter(c => !exclude.has(c.name));
  if (candidates.length === 0) return null;
  const club = pickAcrossLeagues(candidates);
  exclude.add(club.name);
  let wage = wageForTier(preferredCandidates ? club.tier : tier, overall);
  if (isDream) wage = Math.round(wage * 0.65);
  const fee = realisticTransferFee(overall, age);
  const terms = soccerTransferTerms({ age, overall, weeklyWage: wage, seasons }, wage, rand(1, 5));
  return { club, contractYears: terms.contractYears, wage: terms.wage, transferFee: fee, isDreamClub: isDream, isPayCut: isDream };
}

/* ─── Round 257: the club gets an opinion ────────────────────────────────────

   Owner report, in full: "make it that if u play poorly enough. A team just
   drops u from the squad and ur a free agent or they list for transfers or
   loans."

   He is describing a hole in the game. Every transfer window before this one
   was written from the player's side: clubs bid for you, nobody bids for you,
   or your contract runs out. A season could finish with six appearances and a
   5.9 rating and the window would still open with "no clubs have made an
   offer, your club wants to keep you", which is the one thing that would
   never happen.

   So the club now files a verdict, and it is built from measured facts rather
   than a mood roll. Three strikes are available, all of them things the
   player can see on his own season card:

     MINUTES   apps came in under half the projection for his rating at this
               club, using the same projectLeagueApps band the transfer window
               already quotes at him, so the bar was never hidden.
     FORM      the season rating finished at or under 6.3.
     LEVEL     he is more than three points below the club's standard rating.

   Two strikes is a warning that costs nothing on its own. Three is a verdict.
   A second verdict in consecutive seasons escalates whatever it would have
   been to a release, because a club that has already tried to move you on and
   watched another year of it does not offer a third.

   WHICH VERDICT: under 23 goes out on loan (a young player is an asset to
   develop, not a contract to dump), a short contract or a repeat offence gets
   torn up, everything else gets listed. Every one of them names its reasons
   on screen. A player who gets released should be able to point at the three
   lines that did it.
*/
export interface ClubVerdict {
  mode: "released" | "transfer_listed" | "loan_listed";
  reasons: string[];
}

/** The strikes against the last season, in the club's words. Exported so the
    harness can measure the trigger rate rather than trusting the shape. */
export function seasonStrikes(state: CareerState): string[] {
  const last = state.seasons[state.seasons.length - 1];
  if (!last || last.type !== "playing") return [];
  const strikes: string[] = [];
  const seasonsHere = state.seasons.filter(s => s.club === last.club && s.type === "playing").length;
  // Appearances were rolled before this season's rating changes.
  const openingOverall = readSeasonRatingPath(last.ratingPath)?.[0] ?? state.overall;
  const band = projectLeagueApps(openingOverall, last.clubTier, last.club, Math.max(0, seasonsHere - 1), { league: last.club === state.currentClub ? state.currentLeague : FALLBACK_CLUBS.find(club => club.name === last.club)?.league ?? "", year: last.year });
  /* League games only, against a league projection. Comparing total
     appearances to this band was the first draft and it was wrong in the
     player's favour: a fringe man at a giant plays eight league games, six in
     Europe and two in the cup, and 16 sails past a band whose floor is 8.
     A save from before Round 257 has no league figure at all, and the honest
     answer there is to not judge him on minutes rather than to guess. */
  const league = last.leagueApps;
  const floor = Math.max(6, Math.round(band.min * 0.6));
  if (league !== undefined && league < floor) {
    strikes.push(`${league} league games all season, and the projection here was ${band.min} to ${band.max}`);
  }
  if (last.rating <= 6.3) {
    strikes.push(`You averaged ${last.rating.toFixed(1)} across the season`);
  }
  if (state.overall < clubAverageRating(last.clubTier) - 3) {
    strikes.push(`You are ${Math.round(clubAverageRating(last.clubTier) - state.overall)} rating points under what this squad expects`);
  }
  if ((last.redCards ?? 0) >= 2) {
    strikes.push(`${last.redCards} red cards, and the last one cost the manager a result`);
  }
  return strikes;
}

/** null when the club is content. Pure: works out the verdict, changes nothing. */
export function clubVerdict(state: CareerState): ClubVerdict | null {
  /* Never while out on loan: the loan club sends you back, that is the whole
     arrangement, and the parent club has not watched you. */
  if (state.loan) return null;
  const strikes = seasonStrikes(state);
  if (strikes.length < 3) return null;
  const repeat = (state.badSeasonStreak ?? 0) >= 1;
  /* Tuned in the harness, not by feel. The first draft released on two years
     left or fewer and measured 25 releases against 1 listing and 0 loans
     across a 220 career fleet, which is not the mechanic he asked for, it is
     one third of it. A club with real contract still to run sells you or
     loans you out, because tearing up three years of wages is the expensive
     way to solve the problem. One year left, or a second bad season after
     they already tried to move you on, is when the contract goes. */
  /* The loan road also needs somewhere to loan him TO. A club in the fourth
     tier has nothing below it, so "go and play somewhere" would open a screen
     with no offers on it. Loans go out of the top two tiers, which is the
     same gate the ordinary loan window already uses. */
  const canLoan = state.age <= 23 && state.currentClubTier <= 2;
  const mode: ClubVerdict["mode"] = repeat || state.contractYearsLeft <= 1
    ? "released"
    : canLoan
      ? "loan_listed"
      : "transfer_listed";
  return { mode, reasons: strikes };
}

/* ─── Determine transfer situation ─── */
export function determineTransferSituation(state: CareerState, clubs: ClubData[]): TransferSituation {
  const { overall, age, currentClub, currentClubTier, marketValue, contractYearsLeft } = state;
  const lastSeason = state.seasons[state.seasons.length - 1];
  clubs = projectLeagueWorldClubs(state, adjustClubsForYear(clubs, (lastSeason?.year ?? 2024) + 1), (lastSeason?.year ?? 2024) + 1)
    .filter(club => careerClubAllowed(club));
  const exclude = new Set<string>([currentClub]);
  if (state.spanishAcademyYear || state.italianAcademyYear || state.frenchAcademyYear) for (const c of clubs) {
    if (clubKeyOf(c.name) === clubKeyOf(currentClub)) exclude.add(c.name);
  }
  const interestedTiers = getInterestedTiers(overall, age);

  /* Round 257: the club's verdict outranks everything below, including an
     expiring contract, because a club that is tearing the contract up is not
     going to sit through a renewal conversation first. */
  const verdict = clubVerdict(state);
  if (verdict) {
    const offers: ContractOffer[] = [];
    if (verdict.mode === "loan_listed") {
      /* Same shape as the ordinary loan window: the contract and the wage
         stay where they are, only the football moves. */
      for (let tier = currentClubTier + 1; tier <= 4 && offers.length < 2; tier++) {
        const candidates = getClubsByTier(clubs, tier).filter(c => !exclude.has(c.name) && projectLeagueApps(state.overall, c.tier, c.name, 0, { league: c.league, year: nextSeasonYear(state) }).min >= 20);
        if (!candidates.length) continue;
        const club = pickAcrossLeagues(candidates);
        exclude.add(club.name);
        offers.push({ club, contractYears: 1, wage: state.weeklyWage, transferFee: 0, isLoan: true });
      }
    } else {
      /* A listed or released player does not get his pick of the division he
         has just been dropped out of. Offers start one tier below whatever
         his rating would normally attract and the money is worse. */
      const tiers = [...new Set(getInterestedTiers(overall, age).map(t => Math.min(4, t + 1)))];
      for (let i = 0; i < 3 && offers.length < 3; i++) {
        const offer = makeOffer(clubs, pick(tiers), overall, age, exclude, marketValue, state.seasons);
        if (!offer) continue;
        if (verdict.mode === "released") { offer.transferFee = 0; offer.isPayCut = true; }
        offer.wage = Math.round(offer.wage * (verdict.mode === "released" ? 0.7 : 0.85));
        offers.push(offer);
      }
      /* A released player with nowhere to go would be stuck on this screen
         forever, so the bottom of the pyramid always answers the phone. */
      if (verdict.mode === "released" && !offers.length) {
        const last = makeOffer(clubs, 4, overall, age, exclude, 0, state.seasons);
        if (last) {
          last.transferFee = 0;
          last.isPayCut = true;
          last.wage = Math.round(last.wage * 0.7);
          offers.push(last);
        }
      }
    }
    /* Nobody at all wants a listed player: that is a real outcome and the
       screen says so, but a release with zero offers would be a dead end, so
       it falls back to being listed and staying put. */
    if (offers.length || verdict.mode !== "released") {
      return { type: "frozen_out", mode: verdict.mode, reasons: verdict.reasons, offers };
    }
    return { type: "frozen_out", mode: "transfer_listed", reasons: verdict.reasons, offers: [] };
  }

  if (contractYearsLeft <= 1) {
    const offers: ContractOffer[] = [];
    for (let i = 0; i < rand(2, 4); i++) {
      const offer = makeOffer(clubs, pick(interestedTiers), overall, age, exclude, 0, state.seasons);
      if (offer) { offer.transferFee = 0; offer.wage = Math.round(offer.wage * 0.85); offers.push(offer); }
    }
    return { type: "contract_expiry", offers };
  }

  const aboveLevel = overall - clubAverageRating(currentClubTier);
  const lastRating = lastSeason?.rating ?? 6;

  if (aboveLevel >= 10 && lastRating >= 7.5 && Math.random() < 0.30) {
    const offerA = makeOffer(clubs, pick(interestedTiers), overall, age, exclude, marketValue, state.seasons);
    const offerB = makeOffer(clubs, pick(interestedTiers), overall, age, exclude, marketValue, state.seasons);
    if (offerA && offerB) return { type: "bidding_war", offerA, offerB };
  }

  // Round 49: a super agent gets dream clubs to actually pick up the phone
  const dreamChance = state.agentId === "super" ? 0.25 : 0.15;
  if (overall >= 75 && Math.abs(overall - 80) <= 5 && currentClubTier > 1 && Math.random() < dreamChance) {
    const dreamOffer = makeOffer(clubs, 1, overall, age, exclude, marketValue, state.seasons, true);
    if (dreamOffer) return { type: "dream_club", offer: dreamOffer };
  }

  // Round 54: the homecoming call. Late-career (or just homesick), the club
  // that raised you rings up wanting the prodigal star back.
  const academyName = state.academyClubName;
  if (academyName && academyName !== currentClub && age >= 27 && Math.random() < 0.12) {
    const homeClub = clubs.find(c => c.name === academyName);
    if (homeClub) {
      exclude.add(homeClub.name);
      const homecoming: ContractOffer = {
        club: homeClub,
        contractYears: rand(2, 4),
        wage: Math.round(wageForTier(homeClub.tier, overall) * 0.75),
        transferFee: realisticTransferFee(overall, age),
        isHomegrown: true,
        isPayCut: true,
      };
      const terms = soccerTransferTerms(state, homecoming.wage, homecoming.contractYears);
      return { type: "one_offer", offer: { ...homecoming, ...terms } };
    }
  }

  /* Round 130: an agent you actually talk to works harder. Every banked
     conversation with him is one window where somebody picks up the phone
     that otherwise would not have. Capped at three banked, spent one at a
     time, so it is a nudge and not a cheat. */
  const banked = takePhoneOffers(state);
  const interestChance = (aboveLevel >= 15 ? 0.7 : aboveLevel >= 5 ? 0.5 : aboveLevel >= 0 ? 0.3 : 0.1)
    + (banked > 0 ? 0.3 : 0);
  if (Math.random() < interestChance) {
    const offer = makeOffer(clubs, pick(interestedTiers), overall, age, exclude, marketValue, state.seasons);
    if (offer) return { type: "one_offer", offer };
  }

  return { type: "no_interest" };
}

/* ─── Request transfer, 50/50 ─── */
export function requestTransfer(state: CareerState, clubs: ClubData[]): TransferSituation {
  clubs = projectLeagueWorldClubs(state, adjustClubsForYear(clubs, (state.seasons[state.seasons.length - 1]?.year ?? 2024) + 1), (state.seasons[state.seasons.length - 1]?.year ?? 2024) + 1)
    .filter(club => careerClubAllowed(club));
  if (Math.random() < 0.5 || programmePromiseBroken(state)) {
    const exclude = new Set<string>([state.currentClub]);
    const offer = makeOffer(clubs, pick(getInterestedTiers(state.overall, state.age)), state.overall, state.age, exclude, state.marketValue, state.seasons);
    return { type: "request_result", offer };
  }
  return { type: "request_result", offer: null };
}

function transferBriefPool(state: CareerState, clubs: ClubData[]): ClubData[] {
  const year = (state.seasons[state.seasons.length - 1]?.year ?? 2024) + 1;
  const tiers = getInterestedTiers(state.overall, state.age);
  return projectLeagueWorldClubs(state, adjustClubsForYear(clubs, year), year)
    .filter(club => careerClubAllowed(club) && tiers.includes(club.tier) && clubKeyOf(club.name) !== clubKeyOf(state.currentClub));
}

export function transferBriefPreview(state: CareerState, clubs: ClubData[], minimumApps?: TransferBriefMinimum): TransferBriefPreview {
  return previewTransferBrief(state, transferBriefPool(state, clubs), projectLeagueApps, minimumApps);
}

export function requestTransferDecision(prev: CareerState, clubs: ClubData[]): CareerState {
  const brief = readTransferBrief(prev, projectLeagueApps);
  if (prev.transferBrief !== undefined && !brief) return prev;
  if (brief?.result) return prev;
  if (prev.phase !== 'transfer_window' || !prev.transferSituation
    || !['no_interest', 'one_offer', 'dream_club'].includes(prev.transferSituation.type)) return prev;
  if (!brief) {
    const result = requestTransfer(prev, clubs);
    const next = { ...prev, transferSituation: result };
    if (result.type === 'request_result' && !result.offer) {
      next.phase = 'playing';
      next.transferSituation = null;
    }
    return next;
  }
  const pool = transferBriefPool(prev, clubs);
  const candidates = transferBriefCandidates(prev, pool, projectLeagueApps);
  if (brief.minimumApps && candidates.length === 0) return prev;
  const option = previewTransferBrief(prev, pool, projectLeagueApps).options.find(row => row.id === brief.priority)!;
  /* Release AW: the same rule as requestTransfer above. The coin is drawn first, as the plain request draws
     it, and a club that broke its appearance promise answers whatever it shows. */
  if (Math.random() >= 0.5 && !programmePromiseBroken(prev)) {
    return storeTransferBriefResult(prev, { status: 'no_interest', offer: null,
      eligibleCount: option.eligibleCount, matchingCount: option.matchingCount, projection: option.projection });
  }
  const tier = pick(getInterestedTiers(prev.overall, prev.age));
  const offer = makeOffer(pool, tier, prev.overall, prev.age, new Set([prev.currentClub]), prev.marketValue, prev.seasons, false, candidates);
  return storeTransferBriefResult(prev, { status: offer ? 'offered' : 'no_match', offer,
    eligibleCount: option.eligibleCount, matchingCount: option.matchingCount,
    projection: offer ? projectLeagueApps(prev.overall, offer.club.tier, offer.club.name, 0, { league: offer.club.league, year: nextSeasonYear(prev) }) : null });
}

/* ─── Init career ─── */
export function frenchAcademyClubs(intake: number, age: 13 | 16, clubs = FALLBACK_CLUBS, include2004: boolean | 'from2003' = false) {
  return frenchIntake(intake, age, adjustClubsForYear(clubs, intake), include2004);
}

export function italianAcademyClubs(intake: number, age: 13 | 16, clubs = FALLBACK_CLUBS) {
  return italianIntake(intake, age, adjustClubsForYear(clubs, intake));
}

export function initCareer(
  playerName: string, nationality: string, position: string, era: string,
  stats: { pace: number; shooting: number; passing: number; dribbling: number; defending: number; physical: number; reflexes: number },
  overall: number, startYear: number, clubs: ClubData[],
  appearance?: PlayerAppearance | null,
  potential?: number,
  /* Round 131: the frame you picked and the way you shaped the specifics under
     each family. Both optional so every existing caller, including four sim
     harnesses, keeps working untouched. */
  physique?: PlayerPhysique | null,
  attrShape?: AttrShape | null,
  /* Round 1604 (report 3f014b97): the academy the creation screen showed.
     The screen draws its own placement, and a second draw here put most new
     players at a different club from the one they were promised. It counts
     only when that club is in the start year's list; without it the draw
     below runs exactly as it always has. */
  academyName?: string | null,
  academyStartAge?: 13,
  useFrenchIntake: boolean | 'from2004' | 'from2003' = false,
): CareerState {
  const yearClubs = adjustClubsForYear(clubs, startYear).filter(club => careerClubAllowed(club));
  const regular = academyName ? yearClubs.find(c => c.name === academyName) : undefined;
  const intakeAge = academyStartAge === 13 ? 13 : 16;
  const dated = !regular && academyName && nationality === 'Spain'
    ? spanishAcademyClubs(startYear, intakeAge).find(c => c.name === academyName) : undefined;
  const firstYear = startYear + 18 - intakeAge;
  const italy = nationality === 'Italy' && firstYear >= 2005 && firstYear <= 2025 && Number.isSafeInteger(startYear);
  const italian = italy && academyName && !regular
    ? italianIntake(startYear, intakeAge, yearClubs).find(c => c.name === academyName) : undefined;
  const french = nationality === 'France' && academyName && useFrenchIntake
    ? frenchIntake(startYear, intakeAge, yearClubs, useFrenchIntake === 'from2003' ? 'from2003' : useFrenchIntake === 'from2004').find(c => c.name === academyName) : undefined;
  const picked = french ?? regular ?? dated ?? italian ?? getYouthAcademyClub(yearClubs, nationality, overall);
  const italianPath = italy && picked.country === 'Italy';
  const academyClub = italianPath ? { ...picked, league: italianAcademyLeague(picked.name, startYear) } : picked;
  // Round 80: one text waiting on day one so the phone is alive immediately
  const age = intakeAge;
  const seedTexts = pickPhoneTexts(age, "youth", [], 1);
  if (age === 13) {
    stats = {
      pace: earlyAcademyRating(stats.pace), shooting: earlyAcademyRating(stats.shooting), passing: earlyAcademyRating(stats.passing),
      dribbling: earlyAcademyRating(stats.dribbling), defending: earlyAcademyRating(stats.defending), physical: earlyAcademyRating(stats.physical),
      reflexes: earlyAcademyRating(stats.reflexes),
    };
    overall = calcOverall(stats, position);
  }
  const created: CareerState = {
    playerName, nationality, position, era, age,
    ...(age === 13 && { academyStartAge: 13 as const }),
    // Round 78: the hidden ceiling this career will fight to reach.
    // Round 79: clamped above the final overall, since the point-spend build
    // editor can nudge a keeper's overall a few points past the roll.
    /* Round 131: clamped at 99 as well as floored above the overall. Without
       the clamp a player who built himself to 99 on the creation screen was
       handed a ceiling of 101, a number the growth code can never reach, which
       quietly turned the wall off for exactly the player who most needs it. */
    potential: Math.min(99, Math.max(potential ?? rollPotential(overall), overall + 2)),
    potentialEarned: 0,
    eliteStreak: 0,
    startingOverall: overall,
    physique: safePhysique(position, physique ?? defaultPhysique(position)),
    attrShape: safeShape(position, attrShape),
    // Round 80: the phone starts neutral with one text waiting on day one
    karma: 50,
    phoneUsedIds: seedTexts.map(d => d.id),
    phoneInbox: seedTexts.map(def => ({
      id: `${def.id}-${startYear}`, defId: def.id, from: def.from, emoji: def.emoji,
      text: def.text, year: startYear, choices: def.choices,
    })),
    currentClub: `${academyClub.name} Youth`, currentClubCountry: academyClub.country,
    currentClubTier: academyClub.tier, currentClubColor: academyClub.color, currentLeague: academyClub.league,
    contractYearsLeft: age === 13 ? 0 : 2, weeklyWage: age === 13 ? 0 : 500, marketValue: 0.1, ...stats, overall,
    seasons: [{
      year: startYear, age, club: `${academyClub.name} Youth`, clubCountry: academyClub.country, clubTier: academyClub.tier,
      apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
      leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "youth",
      intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
    }],
    events: [`📋 Joined ${academyClub.name} Youth Academy aged ${age}`],
    retired: false, phase: "youth", pendingOffers: [], pendingSummary: null, transferSituation: null, loan: null, pendingLoanOffers: null,
    pendingEvents: [], lastEventId: null, statBoostNextSeason: {}, pendingNews: [],
    internationalCareer: false, sponsorDeal: null, totalEarnings: 0,
    popularity: 10, morale: 70, isLeader: false, hasRelationship: false,
    intStats: {
      caps: 0, goals: 0, assists: 0, tournaments: 0, worldCups: 0, continentals: 0,
      worldCupWins: 0, continentalWins: 0, isCaptain: false, isRetired: false,
      debutYear: null, debutAge: null, worldCupResults: [],
      squadSnubs: 0, failedQualifications: 0,
    },
    pendingWorldCup: null,
    pendingTournament: null,
    lastTournament: null,
    intlHistory: [],
    rival: null, rivalCreated: false, pendingRivalryEvent: null, lastRivalryEventId: null, rivalrySummary: null,
    netWorth: 0, lifestyleLevel: "Humble" as LifestyleLevel, lifestyleCostPerYear: 0.02,
    socialMediaFollowers: 0, sponsorshipIncome: 0, properties: [], investments: [],
    consecutiveDeficitYears: 0, agentFeesPaid: 0,
    family: { isMarried: false, marriedAge: null, children: 0, isDivorced: false, divorceAge: null },
    purchasedItems: [], investmentHoldings: [], totalAssetValue: 0, customYearlyCosts: 0,
    awards: [],
    pendingBallonDor: null,
    lastUCLResult: null,
    legacy: null,
    postRetirementChoice: null,
    managerState: null,
    isFinalSeason: false,
    isPundit: false,
    punditEvents: [],
    primeType: rollPrimeType(),
    socialMediaActionUsedThisSeason: false,
    socialMediaFocusBoost: false,
    pendingCoverAthleteEvent: false,
    coverAthleteAccepted: false,
    activeSponsorship: null,
    personality: null,
    agentId: null,
    lifeFlags: {},
    appearance: appearance ?? null,
    corruptionHeat: 0,
    dirtyMoney: 0,
    prisonSeasons: 0,
    academyClubName: academyClub.name,
    ...(french && { frenchAcademyYear: firstYear }),
    ...(french && firstYear === 2003 && { frenchCalendar2003: 1 as const }),
    ...(french && firstYear === 2004 && { frenchCalendar2004: 1 as const }),
    ...(dated && { spanishAcademyYear: firstYear }),
    ...(italianPath && { italianAcademyYear: firstYear }),
    moralDilemmasTriggered: [],
    pendingMoralDilemma: null,
    pedSeasonsRemaining: 0,
    pedActive: false,
    matchFixBanned: 0,
    divingActive: false,
    integrityBonus: 0,
    pendingAppealResult: null,
    childEventsSeen: [],
    pregnancyAnnounced: false,
    punditState: null,
    ownerState: null,
    peakOverall: overall,
    retirementSuggested: false,
    /* Round 130: the phone gets its own random stream so replying to a text
       can never shift the world sim's dice. That is what makes a "did I bother
       messaging" A/B test in the harness honest. */
    phone: {
      threads: [], feed: [], world: null, clubs: {}, rivalClub: null,
      seed: (Math.floor(Math.random() * 4294967295) >>> 0) || 7,
      offers: 0, perksTaken: 0,
    },
  };
  /* Day one: the Round 80 text is now the opening line of a thread, and mum
     is already mid conversation, so the Messages app is never empty. */
  for (const m of created.phoneInbox ?? []) {
    mirrorLegacyMessage(created, m.id, m.from, m.text, m.year);
  }
  phoneSeasonTick(created, "youth");
  return created;
}

/* ─── Advance youth year ─── */
export function advanceYouthYear(prev: CareerState, clubs: ClubData[], inSeasonRatings = false): CareerState {
  const s = repairCareer({ ...prev }); s.age += 1; s.story = archiveSeasonStory(s); s.events = [];
  receivePhoneTexts(s, "youth");
  // Round 78: legacy saves get a generous default so mid-career players are
  // not suddenly nerfed; new careers carry their rolled ceiling.
  const pot = effectivePotential(s);
  const devY = developmentRate(s);
  s.pace = growStat(s.pace, s.age, true, true, s.primeType, pot, s.overall, devY);
  s.shooting = growStat(s.shooting, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.passing = growStat(s.passing, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.dribbling = growStat(s.dribbling, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.defending = growStat(s.defending, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.physical = growStat(s.physical, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.reflexes = growStat(s.reflexes, s.age, true, false, s.primeType, pot, s.overall, devY);
  s.overall = calcOverall(s, s.position);
  /* Round 973: the academy focus, if one was picked. It lands after all seven
     natural growth draws and draws nothing itself, so every other stat is
     exactly what it would have been, and with no focus it writes nothing. */
  if (applyAcademyFocus(s, pot) > 0) s.overall = calcOverall(s, s.position);
  const choice = prev.academyCohortChoice;
  const cohort = choice === 'trial' || choice === 'showcase' ? academyCohortPreview(prev, clubs) : null;
  const trainingGain = cohort && choice === 'showcase' && s.overall < pot && s.passing < 99 ? 1 : 0;
  if (trainingGain) { s.passing += trainingGain; s.overall = calcOverall(s, s.position); }
  const lastYear = s.seasons[s.seasons.length - 1].year;
  const path = inSeasonRatings ? seasonRatingPath(prev, s, calcOverall(prev, s.position)) : undefined;
  const development = path ? seasonAverageOvr(path) - path[0] : 0;
  const apps = Math.min(25, rand(10, 25) + Math.max(0, Math.floor(development / 2)));
  s.seasons = [...s.seasons, {
    year: lastYear + 1, age: s.age, club: s.currentClub, clubCountry: s.currentClubCountry, clubTier: s.currentClubTier,
    apps, goals: s.position === "GK" ? 0 : rand(0, 8), assists: rand(0, 5),
    ...(path ? { ratingPath: path, academyReport: academyReportReceipt(prev, s, effectivePotential(prev)) } : {}),
    cleanSheets: (s.position === "GK" || s.position === "CB" || s.position === "LB" || s.position === "RB") ? rand(2, 8) : 0, yellowCards: rand(0, 4), redCards: 0, rating: 0,
    leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "youth",
    intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  }];
  recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
  if (s.italianAcademyYear && s.academyClubName && s.currentClub === s.academyClubName + ' Youth') {
    s.currentLeague = italianAcademyLeague(s.academyClubName, lastYear + 1);
  } else if (s.frenchAcademyYear && s.academyClubName && s.currentClub === s.academyClubName + ' Youth') {
    s.currentLeague = frenchAcademyLeague(s.academyClubName, lastYear + 1);
  }
  s.events.push(`📈 Stats improved during youth development (OVR ${s.overall})`);
  /* Round 134: the market has a season even while you are still in the
     academy. It has to, or a sixteen year old who opens the Market tile sees
     five prices frozen at par for two years and learns that nothing in there
     moves. He has no money to put in yet, which is the point of looking. */
  moneySeasonTick(s, s.seasons[s.seasons.length - 1].year);
  if (s.age >= 17) {
    s.events.push("📩 Professional contract offers received!");
    // Round 54: old saves predate academyClubName, so recover it from the
    // "<Club> Youth" naming convention on the fly.
    const academyName = s.academyClubName || (s.currentClub.endsWith(" Youth") ? s.currentClub.slice(0, -6) : undefined);
    const market = adjustClubsForYear(clubs, lastYear + 1);
    const offerClubs = s.frenchAcademyYear ? frenchAcademyPool(s, market) : italianAcademyPool(s, market);
    // The final youth season and the first paid season are a year apart.
    // Add only this player's verified parent. generateContractOffers reserves
    // its name before drawing the other offers, so it can't appear twice.
    if (academyName && s.spanishAcademyYear === nextSeasonYear(s) && s.currentClub === academyName + ' Youth') {
      const parent = spanishGraduateClub(academyName, s.spanishAcademyYear);
      if (parent && !offerClubs.some(c => clubKeyOf(c.name) === clubKeyOf(parent.name))) offerClubs.push(parent);
    }
    s.pendingOffers = generateContractOffers(offerClubs, s.overall, s.age, academyName);
    if (cohort && choice) {
      const row = s.seasons[s.seasons.length - 1];
      row.academyCohort = settleAcademyCohort(cohort, choice, row.year, trainingGain);
      if (choice === 'trial') {
        const host = offerClubs.find(club => club.name === cohort.trialClub)!;
        const offered = s.pendingOffers.find(offer => offer.club.name === host.name);
        if (offered) offered.contractYears = 1;
        else {
          const random = keyedRng(cohort.peers[0].id + '-trial-wage');
          const wage = wageForTier(host.tier, s.overall, (low, high) => low + Math.floor(random() * (high - low + 1)));
          s.pendingOffers.push({ club: host, contractYears: 1, wage, transferFee: 0 });
        }
      }
    } else if (prev.phase === 'youth' && choice) {
      const booked = bookedAcademyCohort(prev);
      const row = s.seasons[s.seasons.length - 1];
      if (booked) row.academyCohortCancellation = { year: row.year, trialClub: booked.trialClub, choice };
    }
    delete s.academyCohortChoice;
    delete s.academyCohortBooking;
    if (prev.phase === "youth" && s.academyPlacementBooked === true) {
      const home = s.pendingOffers.find(offer => offer.isHomegrown);
      if (home) {
        const row = s.seasons[s.seasons.length - 1];
        row.apps -= PLACEMENT_YOUTH_GAMES;
        row.academyPlacement = { club: home.club.name };
      } else {
        s.events.push("No senior offer came from your academy club. You kept both academy matchdays.");
      }
      delete s.academyPlacementBooked;
    }
    s.phase = "contract_offer";
  }
  s.marketValue = calcMarketValue(s.overall, s.age, s.position);
  return s;
}

/* ─── Accept contract offer ─── */
export function acceptOffer(prev: CareerState, offer: ContractOffer, clubDirected = false): CareerState {
  if (!careerClubAllowed(offer.club, nextSeasonYear(prev))) return prev;
  const loyaltyBaseWage = Math.round(offer.wage * agentWageMult(prev.agentId));
  if (!clubDirected && !canAcceptLoyaltyOffer(prev, offer, loyaltyBaseWage)) return prev;
  const s = { ...prev };
  if (offer.club.name !== prev.currentClub || prev.loan) cancelReducedRole(s);
  const last = prev.seasons[prev.seasons.length - 1];
  const placement = prev.phase === "contract_offer" ? academyPlacementOf(last) : undefined;
  if (placement && !placement.signedWith && prev.pendingOffers.some(o => o.club.name === offer.club.name)) {
    s.seasons = [...prev.seasons.slice(0, -1), { ...last, academyPlacement: { ...placement, signedWith: offer.club.name } }];
  }
  clearTransferBrief(s, prev, projectLeagueApps);
  s.currentClub = offer.club.name; s.currentClubCountry = offer.club.country;
  if (s.currentClub !== prev.currentClub) {
    delete s.seasonAmbition;
    delete s.seasonPreparation;
    Object.assign(s, endCareerMentorForMove(s, s.currentClub));
    closeCoachPromiseRepair(s, 'club-changed');
    clearCupFirstRotation(s);
  }
  s.currentClubTier = offer.club.tier; s.currentClubColor = offer.club.color; s.currentLeague = offer.club.league;
  s.contractYearsLeft = offer.contractYears;
  // Round 49: your agent's negotiating skill decides the final wage
  s.weeklyWage = loyaltySigningWage(prev, offer, loyaltyBaseWage);
  /* Round 257: a freeze out belongs to the club that imposed it. Walk out of
     the door and it does not follow you. */
  s.frozenOut = 0;
  s.badSeasonStreak = 0;
  s.phase = "playing"; s.pendingOffers = []; s.transferSituation = null; s.pendingLoanOffers = null;
  // Agent fee on the transfer (rate depends on who represents you; legacy saves keep 10%)
  const feeRate = agentTransferCutRate(prev.agentId);
  const agentFee = offer.transferFee > 0 ? Math.round(offer.transferFee * feeRate * 100) / 100 : 0;
  if (agentFee > 0) {
    s.agentFeesPaid = Math.round((s.agentFeesPaid + agentFee) * 100) / 100;
    s.events = [...s.events, `✍️ Signed with ${offer.club.name} ${getFlag(offer.club.country)} (${offer.contractYears}yr, ${formatWage(s.weeklyWage)}) · Agent fee: €${agentFee.toFixed(1)}M`];
  } else {
    s.events = [...s.events, `✍️ Signed with ${offer.club.name} ${getFlag(offer.club.country)} (${offer.contractYears}yr, ${formatWage(s.weeklyWage)})`];
  }
  /* Round 974: the signing is added to the season's log, never written over
     it, so the season it ends keeps its whole story. */
  // Round 244: the armband never travels. Stripped after the signing line
  // above so the handover line follows it.
  endClubCaptaincy(s, "transfer");
  // Round 54: staying loyal to the badge that raised you pays off in the
  // fans' hearts, and coming home later is an instant love story.
  if (offer.isHomegrown) {
    s.popularity = clamp(s.popularity + 10, 0, 100);
    s.morale = clamp(s.morale + 8, 0, 100);
    const cameThrough = (prev.academyClubName && offer.club.name === prev.academyClubName) || prev.currentClub === `${offer.club.name} Youth`;
    s.events.push(cameThrough && prev.currentClub.endsWith(" Youth")
      ? `🏠 One of our own! The ${offer.club.name} academy kid signs a first-team deal. The ultras already have a chant ready.`
      : `🏠 THE HOMECOMING! ${s.playerName} returns to ${offer.club.name}, the club that raised them. Scenes outside the stadium.`);
  }
  return commitLoyaltySigning(prev, s, offer, loyaltyBaseWage);
}

/* ─── Round 124: international football lives in soccerInternational.ts ───

   What used to sit here was three hardcoded nation tiers, a getNationStrength
   that rolled a fresh random number every call (so the same nation could be
   strong in the group stage and weak in the final), a one line qualification
   coin flip, and a simulateWorldCup that returned the moment the player's
   nation went out, which meant nobody ever lifted the trophy in the seasons
   you did not reach the final. All of it is replaced by a real four year
   cycle with verified formats, a qualifying campaign you can fail and a
   squad you can be dropped from. See src/lib/soccerInternational.ts.

   WorldCupResult and WCMatch stay as types because a save written before this
   round can still be sitting on one. simulateWorldCup is gone.
*/

/* ─── International call-up check ─── */
export function internationalCallUpFloor(state: Pick<CareerState, 'intStats' | 'age' | 'currentClubTier'>): number | undefined {
  if (!state.intStats.isRetired && state.age >= 18 && state.age <= 33) return state.currentClubTier <= 2 ? 70 : 72;
}

// This is availability for one season, not a call-up or a first cap.
// Use the age at the review, including when an interactive club season resumes.
function beforeSeniorDebut(s: CareerState, age: number) {
  return !s.retired && !s.internationalCareer && !s.intStats.isRetired && s.intStats.caps === 0
    && s.intStats.debutYear == null && Number.isSafeInteger(age) && age >= 18 && age <= 33;
}

function deferredSeniorSeason(s: CareerState, year: number, age: number) {
  const choice = s.seniorDeferral;
  return choice?.v === 1 && choice.year === year && choice.age === age && choice.nation === s.nationality
    && beforeSeniorDebut(s, age);
}

export function previousSeniorCall(s: CareerState, before: number): number | undefined {
  for (let i = s.seasons.length - 1; i >= 0; i--) {
    const row = s.seasons[i];
    if (!row?.nationsLeague || !Number.isSafeInteger(row.year) || row.year < 2026 || row.year >= before
      || row.intApps !== 0 || row.deferredNation) continue;
    const campaign = readNationsLeagueCampaign(row);
    if (campaign && campaign.nation === s.nationality && unusedNationsLeagueCall(campaign)) return row.year;
  }
}

export function firstSeniorPlan(s: CareerState) {
  const age = s.age + 1;
  if (s.phase !== 'playing' || !s.currentClub || !s.seasons.length || !s.nationality
    || !beforeSeniorDebut(s, age) || s.matchFixBanned > 1 || (s.prisonSeasons ?? 0) > 0
    || s.pendingPlayedLeague !== undefined) return null;
  const year = nextSeasonYear(s);
  if (!Number.isSafeInteger(year)) return null;
  return { year, age, nation: s.nationality, previousCall: previousSeniorCall(s, year), deferred: deferredSeniorSeason(s, year, age) };
}

export function setFirstSeniorPlan(s: CareerState, year: number, deferred: boolean): CareerState {
  const plan = firstSeniorPlan(s);
  if (!plan || plan.year !== year || typeof deferred !== 'boolean' || plan.deferred === deferred) return s;
  return withSeniorPlan(s, year, plan.age, deferred);
}

function withSeniorPlan(s: CareerState, year: number, age: number, deferred: boolean): CareerState {
  const next = { ...s };
  if (deferred) next.seniorDeferral = { v: 1, year, age, nation: s.nationality };
  else delete next.seniorDeferral;
  return next;
}

/** Everything the international code needs to know about the player. */
function playerFormOf(state: CareerState, last = state.seasons[state.seasons.length - 1], firstInternationalSeason = state.intStats.caps === 0): PlayerForm {
  return {
    overall: state.overall,
    position: state.position,
    lastRating: last?.rating ?? 6.8,
    lastGoals: last?.goals ?? 0,
    age: state.age,
    isCaptain: state.intStats.isCaptain,
    firstInternationalSeason,
  };
}

/* ─── International season stats ─── */
function generateIntSeasonStats(state: CareerState, clubSeason: SeasonRecord, nationsLeagueApps: number): { provisional?: NonNullable<IntlTournament['squad']>; intApps: number; intGoals: number; intAssists: number; intRating: number; tournament: string | null; tournamentResult: string | null } {
  if (!state.internationalCareer || state.intStats.isRetired) {
    return { intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null };
  }
  /* Friendlies and qualifiers. The tournament itself is simulated separately
     and adds its own caps on top, so this no longer invents a continental
     championship result out of a random number.

     Round 124: these caps are earned, not automatic. Before this round, one
     call-up at 18 meant five to nine caps EVERY year until you retired, so an
     average career finished on 111 caps whether the manager rated you or not.
     A player who cannot get into the squad does not get called up for the
     friendlies either. */
  const form = playerFormOf(state, clubSeason);
  // Keep the actual pre-finals call, including the relevant year's players.
  // The same draw still decides the friendly and qualifying caps.
  const squad = pickSquad(state.nationality, form, clubSeason.year);
  if (!squad.called) {
    return { provisional: squad, intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null };
  }
  // The saved Nations League matches use the same calendar as the generic caps.
  const genericApps = offYearCaps(form);
  const firstSeason = state.intStats.caps === 0;
  const roleLimit = squad.role === "Squad player" ? (firstSeason ? 2 : 4) : (firstSeason ? 4 : genericApps);
  const apps = Math.min(roleLimit, Math.max(0, genericApps - nationsLeagueApps));
  const goals = calcGoals(state.position, apps);
  const assists = calcAssists(state.position, apps);
  const rating = clamp(parseFloat((6.5 + (state.overall - 72) * 0.06 + (Math.random() - 0.3) * 1.0).toFixed(1)), 4.0, 10.0);
  return { provisional: squad, intApps: apps, intGoals: goals, intAssists: assists, intRating: rating, tournament: null, tournamentResult: null };
}

function nationalSeed(state: CareerState, year: number) {
  return `${state.playerName}|${state.era}|${state.seasons[0]?.year ?? year}`;
}

function seniorInvitations(career: CareerState, season: SeasonRecord, windows: LeagueDuty['windows'], rounds: number,
  debutFloor: number | undefined) {
  if (career.nationsLeagueCalendar !== 1 || career.intStats.isRetired || career.retired
    || (!career.internationalCareer && debutFloor === undefined) || season.year !== 2026) return [];
  const cupDates = readCupRun(season)?.stages.flatMap(tie => typeof tie.date === 'string' ? [tie.date] : []) ?? [];
  return nationsLeagueInvitations(nationalSeed(career, season.year), career.nationality, playerFormOf(career),
    debutFloor, season.ratingPath, rounds, windows, cupDates, Array.isArray(season.declinedBreaks) ? season.declinedBreaks : []);
}

function nationsLeagueForSeason(state: CareerState, year: number, out = false, development?: NationsLeagueDevelopment) {
  const eligible = !out && !state.intStats.isRetired && !state.retired && (state.internationalCareer || development?.debutFloor !== undefined);
  const seed = nationalSeed(state, year);
  return nationsLeagueCampaign(year, seed, state.nationality, eligible ? playerFormOf(state) : null, development);
}

/* ─── Round 124: one international summer ───

   Called every tournament year, ALWAYS. If the player has no international
   career the tournament still runs and still crowns a champion, exactly the
   way the Champions League bracket in Club Manager finishes without you.
   Three things can go wrong for the player and all three are real football:
   the country misses out, the manager leaves you at home, or you go and lose.
*/
/* Round 850: `out` runs the summer without him (an injury year or a trial
   year): the world still crowns its champion and the history keeps the
   summer, and no screen waits for a player who was never in it. */
function runTournamentSummer(s: CareerState, season: SeasonRecord, year: number, out = false, firstInternationalSeason = s.intStats.caps === 0): void {
  if (out) {
    if (s.seniorDeferral?.year === year) delete s.seniorDeferral;
    const campaign = nationsLeagueForSeason(s, year, true);
    if (campaign) season.nationsLeague = campaign;
  }
  const fmt = tournamentForYear(s.nationality, year);
  if (!fmt) return;
  const eligible = !out && s.internationalCareer && !s.intStats.isRetired && !s.retired;
  const t = out && (season.club === 'BANNED' || season.club === 'PRISON')
    ? spectatorSummer(s.nationality, year, keyedRng(`summer-away|${s.playerName}|${s.nationality}|${s.era}|${year}`))
    : runInternationalSummer(s.nationality, year, eligible ? playerFormOf(s, season, firstInternationalSeason) : null);
  if (!t) return;

  s.lastTournament = t;
  s.intlHistory = [...(s.intlHistory ?? []), toHistoryEntry(t, eligible)];
  season.tournament = t.name;
  season.tournamentResult = eligible ? t.myResult : null;

  /* The champion is announced whether you were there or not. Round 1329: who
     won a summer that really happened is a fact about the real world, so it
     goes in the log only when he played those finals (then it is his story);
     a summer still to come is the game's own and keeps both lines. */
  if (tournamentWinnerShown(year, eligible ? t.myResult : "")) {
    if (t.champion === s.nationality && !eligible) {
      s.events.push(`🏆 ${s.nationality} won the ${t.name} without you.`);
    } else if (t.champion !== s.nationality) {
      s.events.push(`🌍 ${t.champion} won the ${t.name}.`);
    }
  }

  if (!eligible) return;
  // Only show the screen to a player the tournament actually concerns.
  s.pendingTournament = t;

  if (!t.qualified) {
    s.intStats = {
      ...s.intStats,
      failedQualifications: (s.intStats.failedQualifications ?? 0) + 1,
    };
    s.events.push(`😞 ${s.nationality} did not qualify for the ${t.name}. Your summer is free.`);
    s.morale = clamp(s.morale - 8, 0, 100);
    return;
  }

  if (!t.squad?.called) {
    s.intStats = { ...s.intStats, squadSnubs: (s.intStats.squadSnubs ?? 0) + 1 };
    s.events.push(`📋 Left out of the ${s.nationality} squad for the ${t.name}. You watch it at home.`);
    s.morale = clamp(s.morale - 12, 0, 100);
    return;
  }

  // You are in it.
  const isWC = t.kind === "World Cup";
  s.intStats = {
    ...s.intStats,
    caps: s.intStats.caps + t.playerApps,
    goals: s.intStats.goals + t.playerGoals,
    assists: s.intStats.assists + t.playerAssists,
    tournaments: s.intStats.tournaments + 1,
    worldCups: s.intStats.worldCups + (isWC ? 1 : 0),
    continentals: s.intStats.continentals + (isWC ? 0 : 1),
  };
  season.intApps += t.playerApps;
  season.intGoals += t.playerGoals;
  season.intAssists += t.playerAssists;

  if (t.myResult === "Winner") {
    if (isWC) {
      s.intStats = { ...s.intStats, worldCupWins: s.intStats.worldCupWins + 1 };
      season.worldCup = true;
      s.events.push(`🏆 WORLD CUP WINNER with ${s.nationality}!`);
    } else {
      s.intStats = { ...s.intStats, continentalWins: s.intStats.continentalWins + 1 };
      season.continentalCup = true;
      s.events.push(`🏆 Won the ${t.name} with ${s.nationality}!`);
    }
    s.popularity = clamp(s.popularity + (isWC ? 20 : 12), 0, 100);
    s.morale = clamp(s.morale + 15, 0, 100);
  } else if (t.myResult === "Runner-up") {
    s.events.push(`🥈 Lost the ${t.name} final with ${s.nationality}.`);
    s.morale = clamp(s.morale - 5, 0, 100);
  }

  if (t.bestPlayer) {
    s.events.push(`🌟 Named Best Player of the ${t.name}!`);
    s.awards = [...s.awards, { year, name: `${t.short} Best Player`, emoji: "🌟" }];
  }
  if (t.goldenBoot) {
    s.awards = [...s.awards, { year, name: `${t.short} Golden Boot`, emoji: "👟" }];
    s.events.push(`👟 Won the ${t.name} Golden Boot with ${t.playerGoals} goals!`);
  }
}

/* ─── Advance pro season ─── */
/* ─── Round 244: the club captaincy arc ───
   One captaincy truth. The armband arrives two ways: earned by seniority in
   the season loop below (age, tenure and standing open the door; leaders and
   academy sons get the nod sooner), or voted early via random event 3, and
   both land here so the state can never disagree with itself. It leaves
   honestly: a transfer or a loan hands it over, decline at 33+ passes it on,
   retirement closes it, and a career that wore it for at least a full season
   gets a cabinet line saying where and for how long. */
function awardClubCaptaincy(s: CareerState, viaVote: boolean): void {
  if (s.isClubCaptain ?? false) return;
  s.isClubCaptain = true;
  s.captainClub = s.currentClub;
  s.captainSeasons = 0; // a fresh stint counts its own seasons

  s.isLeader = true;
  s.morale = clamp(s.morale + 10, 0, 100);
  s.popularity = clamp(s.popularity + 5, 0, 100);
  s.events.push(viaVote
    ? "©️ Voted club captain by the dressing room"
    : `©️ Handed the ${s.currentClub} armband. The manager wants his voice on the pitch`);
}

function endClubCaptaincy(s: CareerState, reason: "transfer" | "loan" | "handover" | "retirement", year?: number): void {
  if (!(s.isClubCaptain ?? false)) return;
  const n = s.captainSeasons ?? 0;
  const club = s.captainClub ?? s.currentClub;
  if (n >= 1) {
    const endYear = year ?? (s.seasons.length > 0 ? s.seasons[s.seasons.length - 1].year : 0);
    s.awards = [...(s.awards ?? []), {
      year: endYear,
      name: `Club Captain of ${club} (${n} season${n === 1 ? "" : "s"})`,
      emoji: "©️",
    }];
  }
  s.isClubCaptain = false;
  s.captainClub = null;
  if (reason === "transfer") s.events.push(`©️ The ${club} armband stays behind. A new captain will be chosen`);
  else if (reason === "loan") s.events.push(`©️ The armband stays at ${club} while he is away`);
  else if (reason === "handover") s.events.push(`©️ Passed the captaincy on after ${n} season${n === 1 ? "" : "s"} wearing it. The dressing room stood and clapped`);
  else s.events.push(n >= 1 ? `©️ Retires as a club captain: ${n} season${n === 1 ? "" : "s"} with the ${club} armband` : "©️ Hands back the armband on the way out");
}

// Keep the previous result intact during play and while its review is
// open. Retirement offers still use the compact pre-season checkpoint.
function archivePreviousCup(s: CareerState) {
  if (s.pendingSummary && s.pendingSummary.year === s.seasons.at(-1)?.year) return;
  s.seasons = archiveLastCup(s.seasons);
}

export function advanceProSeason(prev: CareerState, clubs: ClubData[], inSeasonRatings = false, offerShieldKick = false,
  offerContinentalFinal = false, offerPlayedLeague = false): CareerState {
  if (prev.phase === "shield_kick" || prev.phase === "continental_final" || prev.phase === 'played_league' || prev.pendingPlayedLeague !== undefined) return prev;
  if (readSoccerFarewell(prev) && (prev.retired || farewellSeasonComplete(prev))) return prev;
  const requestedKick = offerShieldKick && canOfferShieldKick(prev);
  const requestedFinal = !requestedKick && offerContinentalFinal && canOfferContinentalFinal(prev);
  const requestedLeague = offerPlayedLeague && !requestedFinal && canOfferPlayedLeague(prev, clubs)
    && (!requestedKick || (openingKickCompetition(prev) === 'german-supercup' && nextShieldYear(prev) < 2027));
  const s = repairCareer({ ...prev }); s.age += 1; s.story = archiveSeasonStory(s); s.events = [];
  if (s.spanishDiscipline === 1) {
    const openingBan = lastSpanishDismissal(s);
    if (openingBan) s.pendingSpanishDismissal = openingBan;
    else delete s.pendingSpanishDismissal;
  }
  if (s.italianDiscipline === 1) {
    const openingBan = lastItalianBan(s);
    if (openingBan) s.pendingItalianBan = openingBan;
    else delete s.pendingItalianBan;
  }
  if (s.seniorDeferral !== undefined && !firstSeniorPlan(prev)?.deferred) delete s.seniorDeferral;
  if ((s.spanishAcademyYear || s.italianAcademyYear || s.frenchAcademyYear) && s.currentClub === s.academyClubName) {
    const year = nextSeasonYear(s);
    // Do not carry a debut label through relegation or into the modern
    // pyramid. prepareLeagueWorld applies any simulated moves from 2026.
    const league = s.italianAcademyYear ? 'Serie A' : s.frenchAcademyYear ? 'Ligue 1' : 'La Liga';
    s.currentLeague = year < 2026 ? leagueKeyInYear({ name: s.currentClub, league }, year) ?? ''
      : clubs.find(c => clubKeyOf(c.name) === clubKeyOf(s.currentClub))?.league ?? '';
  }
  expireStaleCupFirstRotation(s);
  // The first new-model season keeps the ceiling a returning player actually saw.
  if (s.growthCurveVersion === 1 && !Number.isFinite(s.growthCeiling)) s.growthCeiling = effectivePotential(s);
  if (inSeasonRatings || s.growthCurveVersion === 1) s.inSeasonRatings = true;
  MORALE_AT_PRESS.set(s, s.morale); /* Round 1523: the morale he pressed on, before the summer's texts */
  prepareLeagueWorld(s, clubs, (s.seasons[s.seasons.length - 1]?.year ?? 2024) + 1);
  receivePhoneTexts(s, "pro");
  // Reset social media action for new season
  s.socialMediaActionUsedThisSeason = false;
  // Apply focus boost from "stay off social media" last season
  payFocusBoost(s, SOCCER_SOCIAL);

  // Match fix ban, skip season
  if (s.matchFixBanned > 0) {
    s.matchFixBanned -= 1;
    s.events.push(`🚫 Serving match-fixing ban (${s.matchFixBanned > 0 ? s.matchFixBanned + " season(s) remaining" : "ban lifted!"})`);
    if (s.matchFixBanned > 0) {
      // Skip season entirely, add empty record
      const lastYear = s.seasons[s.seasons.length - 1].year;
      archivePreviousCup(s);
      s.seasons = [...s.seasons, {
        year: lastYear + 1, age: s.age, club: "BANNED", clubCountry: "", clubTier: 99,
        apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
        leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "playing",
        intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
      }];
      recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
      s.pendingSummary = s.seasons[s.seasons.length - 1];
      runTournamentSummer(s, s.pendingSummary, s.pendingSummary.year, true);
      settleReducedRole(s, s.pendingSummary);
      interruptSoccerProgramme(s, s.pendingSummary);
      settleSoccerPress(s, s.pendingSummary);
      s.phase = "season_summary";
      simulateSeasonFinances(s, s.pendingSummary);
      settleCareerAmbition(s, s.pendingSummary);
      settleCareerPreparation(s, s.pendingSummary);
      settleCupFirstRotation(s, s.pendingSummary);
      Object.assign(s, recordMentorSeason(s, s.pendingSummary));
      return s;
    }
  }

  // ── Round 54: doing time. Prison eats the season whole. ──
  if ((s.prisonSeasons ?? 0) > 0) {
    s.prisonSeasons = (s.prisonSeasons ?? 0) - 1;
    // A year inside rots the body faster than any bench
    for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) {
      s[k] = clamp(s[k] - rand(3, 5), 20, 99);
    }
    s.overall = calcOverall(s, s.position);
    s.marketValue = calcMarketValue(s.overall, s.age, s.position);
    s.morale = clamp(s.morale - 15, 0, 100);
    s.events.push(s.prisonSeasons > 0
      ? `⛓️ A year served. ${s.prisonSeasons} more to go. You run laps of the yard to stay sharp.`
      : "⛓️ RELEASED. You walk out to forty cameras and one loyal agent. The comeback starts now.");
    const lastYearP = s.seasons[s.seasons.length - 1].year;
    archivePreviousCup(s);
    s.seasons = [...s.seasons, {
      year: lastYearP + 1, age: s.age, club: "PRISON", clubCountry: "", clubTier: 99,
      apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
      leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "playing",
      intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
    }];
    recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
    s.pendingSummary = s.seasons[s.seasons.length - 1];
    runTournamentSummer(s, s.pendingSummary, s.pendingSummary.year, true);
    settleReducedRole(s, s.pendingSummary);
    interruptSoccerProgramme(s, s.pendingSummary);
    settleSoccerPress(s, s.pendingSummary);
    s.phase = "season_summary";
    simulateSeasonFinances(s, s.pendingSummary);
    settleCareerAmbition(s, s.pendingSummary);
    settleCareerPreparation(s, s.pendingSummary);
    settleCupFirstRotation(s, s.pendingSummary);
    Object.assign(s, recordMentorSeason(s, s.pendingSummary));
    return s;
  }

  // ── Round 54: the corruption thermostat. Dirty money wants washing, heat
  // wants cooling, and investigators want promotions. ──
  const dirtyNow = s.dirtyMoney ?? 0;
  if (dirtyNow > 0) {
    let washCapacity = 0;
    if (s.purchasedItems.includes("shady_shell_carwash")) washCapacity += 2;
    if (s.purchasedItems.includes("shady_nightclub")) washCapacity += 4;
    if (s.purchasedItems.includes("shady_crypto_mixer")) washCapacity += 1.5;
    if (washCapacity > 0) {
      const washed = Math.min(dirtyNow, washCapacity);
      s.dirtyMoney = Math.round((dirtyNow - washed) * 100) / 100;
      s.netWorth = Math.round((s.netWorth + washed) * 100) / 100;
      s.events.push(`🧼 The businesses had a "great year": €${washed.toFixed(1)}M of quiet money is now clean.`);
    }
    if ((s.dirtyMoney ?? 0) > 0) {
      s.corruptionHeat = clamp((s.corruptionHeat ?? 0) + 6, 0, 100);
      s.events.push(`💼 €${(s.dirtyMoney ?? 0).toFixed(1)}M still sits in the duffel bags. Money that loud attracts ears.`);
    }
  } else if ((s.corruptionHeat ?? 0) > 0) {
    s.corruptionHeat = clamp((s.corruptionHeat ?? 0) - 8, 0, 100);
  }

  const heat = s.corruptionHeat ?? 0;
  if (heat >= 90 && Math.random() < 0.5) {
    // The trial. It was always going to end like this.
    const { netWorth, dirtyMoney, confiscated } = corruptionSeizure(s, "conviction");
    s.netWorth = netWorth;
    s.dirtyMoney = dirtyMoney;
    s.prisonSeasons = 1;
    s.corruptionHeat = 20;
    s.popularity = clamp(s.popularity - 35, 0, 100);
    s.integrityBonus -= 30;
    s.events.push(`⚖️ CONVICTED. Fraud, bribery, and one very confused judge reading out the submarine receipts. €${confiscated.toFixed(1)}M seized, 1 year inside.`);
    /* Round 473: the column runs on this day too. The conviction paper
       replaces the whole newspaper and returns early, so before this the one
       man who had written about the career every season since it turned pro
       went quiet on the biggest day of it. */
    const disgrace = soccerCriticDisgraceArticle(s, NEWSPAPERS);
    s.pendingNews = [{
      newspaper: "The Daily Sport", type: "negative",
      headline: `GUILTY: ${s.playerName} Going To Prison`,
      body: `The fall is complete. ${s.playerName} was convicted on all counts after prosecutors traced years of unexplained income. The courtroom sketch artist gave them enormous sad eyes and the internet made it a meme within the hour.`,
    }, {
      newspaper: disgrace.paper, type: "negative",
      headline: disgrace.headline, body: disgrace.body,
    }];
    /* Round 850: the trial is a year he lived, so it gets its row and its
       year of money, the same as the ban and prison years: the zero
       appearance shape with the reason as the club. Before this the year
       went by with no row, the market and the bank skipped it, and the
       calendar fell a year behind his age (the prison row comes the year
       after). A tournament that summer is played without him. */
    archivePreviousCup(s);
    s.seasons = [...s.seasons, yearOutRow(s, "CONVICTED")];
    recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
    settleSoccerPress(s, s.seasons[s.seasons.length - 1]);
    simulateSeasonFinances(s, s.seasons[s.seasons.length - 1]);
    runTournamentSummer(s, s.seasons[s.seasons.length - 1], s.seasons[s.seasons.length - 1].year, true);
    settleCareerAmbition(s, s.seasons[s.seasons.length - 1]);
    settleCareerPreparation(s, s.seasons[s.seasons.length - 1]);
    settleCupFirstRotation(s, s.seasons[s.seasons.length - 1]);
    Object.assign(s, recordMentorSeason(s, s.seasons[s.seasons.length - 1]));
    if (farewellSeasonComplete(s)) s.pendingSummary = s.seasons[s.seasons.length - 1];
    s.phase = "newspaper";
    return s;
  } else if (heat >= 70 && Math.random() < 0.35) {
    // The dawn raid: painful, survivable, very public
    const { netWorth, dirtyMoney, confiscated } = corruptionSeizure(s, "raid");
    s.netWorth = netWorth;
    s.dirtyMoney = dirtyMoney;
    s.corruptionHeat = clamp(heat - 30, 0, 100);
    s.popularity = clamp(s.popularity - 15, 0, 100);
    s.integrityBonus -= 10;
    s.events.push(`🚔 DAWN RAID. Financial crimes unit, seven vans, one very smug spokesperson. €${confiscated.toFixed(2)}M seized across both balances.`);
  }

  // PED tracking, check for failed test
  if (s.pedActive && s.pedSeasonsRemaining > 0) {
    s.pedSeasonsRemaining -= 1;
    if (Math.random() < 0.20) {
      // Failed test!
      s.pedActive = false;
      s.pedSeasonsRemaining = 0;
      // Remove PED stat boost
      for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) {
        s[k] = clamp(s[k] - 5, 20, 99);
      }
      s.overall = calcOverall(s, s.position);
      s.matchFixBanned = 1; // 1 year ban
      s.integrityBonus -= 25;
      s.popularity = clamp(s.popularity - 30, 0, 100);
      s.morale = clamp(s.morale - 25, 0, 100);
      s.socialMediaFollowers = Math.max(0, s.socialMediaFollowers - 3);
      s.events.push("🚨 FAILED DRUG TEST! Banned for 1 season. Legacy -25, reputation destroyed.");
      // Skip rest of season
      const lastYear = s.seasons[s.seasons.length - 1].year;
      archivePreviousCup(s);
      s.seasons = [...s.seasons, {
        year: lastYear + 1, age: s.age, club: "BANNED (PED)", clubCountry: "", clubTier: 99,
        apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
        leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "playing",
        intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
      }];
      recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
      s.pendingSummary = s.seasons[s.seasons.length - 1];
      settleReducedRole(s, s.pendingSummary);
      interruptSoccerProgramme(s, s.pendingSummary);
      settleSoccerPress(s, s.pendingSummary);
      s.phase = "season_summary";
      simulateSeasonFinances(s, s.pendingSummary);
      settleCareerAmbition(s, s.pendingSummary);
      settleCareerPreparation(s, s.pendingSummary);
      settleCupFirstRotation(s, s.pendingSummary);
      Object.assign(s, recordMentorSeason(s, s.pendingSummary));
      return s;
    }
    if (s.pedSeasonsRemaining === 0) {
      // PED wore off
      s.pedActive = false;
      for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) {
        s[k] = clamp(s[k] - 5, 20, 99);
      }
      s.events.push("💊 The substance wore off. Stats returned to normal.");
    }
  }
  
  // Track peak overall
  if (s.overall > s.peakOverall) s.peakOverall = s.overall;
  
  // Forced retirement: overall below 50 at 33+, OR absolute max age 45
  if ((s.overall < 50 && s.age >= 33) || s.age >= 45) {
    s.retired = true;
    closeCoachPromiseRepair(s, 'retired');
    clearCupFirstRotation(s);
    delete s.seasonAmbition;
    delete s.seasonPreparation;
    Object.assign(s, endCareerMentorForRetirement(s));
    Object.assign(s, closeLoyaltyForRetirement(s));
    cancelReducedRole(s);
    const reason = s.age >= 45 ? "👋 Hung up the boots at 45. An incredible career!" : "👋 Body can no longer keep up. Forced retirement";
    s.events.push(reason);
    const lastYr = s.seasons[s.seasons.length - 1].year;
    archivePreviousCup(s);
    s.seasons = [...s.seasons, {
      year: lastYr + 1, age: s.age, club: s.currentClub, clubCountry: s.currentClubCountry, clubTier: s.currentClubTier,
      apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
      leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "retired",
      intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
    }];
    recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
    endClubCaptaincy(s, "retirement");
    if (s.rival) s.rivalrySummary = generateRivalrySummary(s);
    s.legacy = calculateLegacy(s);
    s.phase = "retirement_ceremony";
    return s;
  }

  // Retirement suggestion, when overall drops 10+ from peak OR drops to 75 or below (age 30+)
  if (!readSoccerFarewell(s) && !s.retirementSuggested && s.age >= 30) {
    const dropFromPeak = s.peakOverall - s.overall;
    if (dropFromPeak >= 10 || s.overall <= 75) {
      archivePreviousCup(s);
      s.retirementSuggested = true;
      s.phase = "retirement_suggestion";
      if (requestedKick) s.shieldKickAfterRetirement = true;
      if (requestedFinal) s.continentalFinalAfterRetirement = true;
      if (requestedLeague) s.playedLeagueAfterRetirement = true;
      return s;
    }
  }
  // Also show suggestion again each season if OVR <=65 and age >=34 (body wearing out)
  if (!readSoccerFarewell(s) && s.age >= 34 && s.overall <= 65 && Math.random() < 0.4) {
    archivePreviousCup(s);
    s.phase = "retirement_suggestion";
    if (requestedKick) s.shieldKickAfterRetirement = true;
    if (requestedFinal) s.continentalFinalAfterRetirement = true;
    if (requestedLeague) s.playedLeagueAfterRetirement = true;
    return s;
  }
  return playPendingProSeason(s, clubs, requestedKick, undefined, requestedFinal, requestedLeague);
}

/* Round 1022: each nation's men's all time international scoring record, the
   number a career has to pass for the All Time Top Scorer award and its
   "Became X's All Time Top International Scorer" line. Every row is two source
   verified in scripts/data/soccerCareerFacts.json (holder, sources, the date
   read) and scripts/simCareerFacts.mjs holds this table to that file. Snapshot
   of 2026-10-06, the ten rows held by active players re-read on 2026-10-07
   after that night's matches (Messi's farewell goal, Kane's two against
   Czechia): Argentina Messi, Belgium Lukaku, Brazil Neymar (full internationals only),
   Colombia Falcao, Croatia Suker, Egypt Hossam Hassan, England Kane, France
   Mbappe, Germany Klose, Italy Riva, Japan Kamamoto, Netherlands Depay,
   Nigeria Yekini, Norway Haaland, Portugal Ronaldo, South Korea Son, Spain
   Villa, Uruguay Suarez. Records held by active players move; refresh the
   file and this table together. A nation with no verified row gets no award:
   the old `|| 40` default made one up for every other nation, and the old
   rows (Spain 29, Belgium 68, Uruguay 36 and more) were far below the truth.
   Senegal is left out until two current sources agree on Mane's count. */
export const INT_SCORING_RECORDS: Readonly<Record<string, number>> = {
  Argentina: 126, Belgium: 94, Brazil: 80, Colombia: 36, Croatia: 45, Egypt: 69,
  England: 91, France: 67, Germany: 71, Italy: 35, Japan: 75, Netherlands: 55,
  Nigeria: 37, Norway: 65, Portugal: 146, "South Korea": 59, Spain: 59, Uruguay: 69,
};

/* The award, once per career, when his international goals pass his nation's
   verified record. No draws, so lifting it out of the season moved nothing. */
export function awardAllTimeTopScorer(s: CareerState, thisYear: number): void {
  if (!s.internationalCareer) return;
  const record = INT_SCORING_RECORDS[s.nationality];
  if (record === undefined) return;
  const intGoals = s.intStats.goals;
  if (intGoals <= record || s.awards.some(a => a.name === "All Time Top Scorer")) return;
  s.awards = [...s.awards, { year: thisYear, name: "All Time Top Scorer", emoji: "👑" }];
  s.events.push(`👑 Became ${s.nationality}'s All Time Top International Scorer with ${intGoals} goals!`);
}

/* Round 850: the season itself, split off the start of the year above so the
   retirement talk can sit between the two. Everything above is the year
   beginning (the birthday, bans, the heat, the drug test, forced retirement);
   everything below is the season being played and written down. When the
   suggestion stops the year above, he has already aged into it, so Keep
   Playing (declineRetirementSuggestion) comes back in here and plays that
   exact season. Before this round Keep Playing only set the phase back to
   playing, the next Next Season aged him again, and the year he chose to
   play was never played or recorded: one live career lost six seasons and
   finished six years behind its own calendar (audit QA847-14). */

function seasonRatingPath(opening: CareerState, closing: CareerState, openingOvr = opening.overall): NonNullable<SeasonRecord['ratingPath']> {
  const overallAt = (fraction: number) => {
    const stats = { ...opening };
    for (const key of DEVELOPMENT_STATS) {
      const change = closing[key] - opening[key];
      stats[key] = opening[key] + Math.sign(change) * Math.round(Math.abs(change) * fraction);
    }
    return calcOverall(stats, closing.position);
  };
  return [openingOvr, overallAt(0.25), overallAt(0.5), overallAt(0.75), closing.overall];
}

function seasonAverageOvr([opening, early, middle, late, closing]: NonNullable<SeasonRecord['ratingPath']>): number {
  return Math.round((opening + 2 * (early + middle + late) + closing) / 8);
}

/** Use the same caps for the training preview and the senior growth step. */
function applyQueuedSkills(s: CareerState) {
  if (!s.statBoostNextSeason || typeof s.statBoostNextSeason !== 'object') return;
  for (const key of DEVELOPMENT_STATS) {
    if (key in s.statBoostNextSeason) s[key] = clamp(s[key] + (s.statBoostNextSeason[key] || 0), 20, 99);
  }
}

export function previewQueuedSkills(career: CareerState) {
  const projected = { ...career };
  applyQueuedSkills(projected);
  return projected;
}

function growProAttributes(s: CareerState, dev: number, random = Math.random): void {
  applyQueuedSkills(s);
  s.statBoostNextSeason = {};
  const pot = effectivePotential(s);
  for (const key of DEVELOPMENT_STATS) {
    s[key] = growStat(s[key], s.age, false, key === 'pace', s.primeType, pot, s.overall, dev, random, s.inSeasonRatings);
    if (key === 'physical' && s.purchasedItems.includes('personal_trainer')) s.physical = clamp(s.physical + 1, 20, 99);
  }
}

/** One shared season step for the forecast and the real closing attributes. */
function developSeniorYear(player: CareerState, year: number, apps: number, form: number, injuryWeeks: number, random: () => number) {
  const opening = { ...player };
  const dev = developmentRate(opening, { type: 'playing', apps, rating: form });
  growProAttributes(player, dev, random);
  const growthCurve = player.growthCurveVersion === 1
    ? applyGrowthCurve(opening, player, SOCCER_PRIME_WINDOWS[player.primeType].end, effectivePotential(opening),
      apps, form, injuryWeeks, random, calcOverall)
    : undefined;
  const row: Parameters<typeof applyCareerPreparation>[1] = { year, club: player.currentClub, type: 'playing', apps };
  applyCareerPreparation(player, row);
  player.overall = calcOverall(player, player.position);
  return { path: seasonRatingPath(opening, player), preparation: row.preparation, growthCurve };
}

/** These are healthy-season scenarios, not future match results. Use paired samples across plans. */
export function careerGrowthForecast(career: CareerState) {
  if (career.phase !== 'playing' || career.retired || career.growthCurveVersion !== 1) return null;
  const year = nextShieldYear(career);
  const forecast = (apps: number, form: number) => {
    const estimate = (plan: CareerPreparationPlan['id'] | null) => {
      const prepared = pickCareerPreparation(career, plan);
      let total = 0;
      const samples = 24;
      for (let index = 0; index < samples; index++) {
        const next: CareerState = { ...prepared, age: prepared.age + 1, inSeasonRatings: true };
        developSeniorYear(next, year, apps, form, 0, keyedRng(`growth-forecast|${index}`));
        total += next.overall;
      }
      return Math.round(total * 10 / samples) / 10;
    };
    return { apps, form, balanced: estimate(null), push: estimate('push'), recovery: estimate('recovery') };
  };
  return [forecast(10, 6.4), forecast(24, 7.0), forecast(35, 7.7)];
}

interface PendingShieldKick {
  version: 1;
  playLeague?: true;
  competition?: 'german-supercup';
  englishStrengths?: [number, number] | null;
  id: string;
  eventYear: number;
  teamStrengths: [number, number];
  moraleAtPress: number;
}
type ShieldKickChoice = ShieldKickDirection | 'fast';

function nextShieldYear(career: CareerState): number {
  return (career.seasons[career.seasons.length - 1]?.year ?? 2024) + 1;
}

export function openingKickCompetition(career: CareerState): 'community-shield' | 'german-supercup' | null {
  if (career.phase !== 'playing' || career.retired || career.pendingShieldKick !== undefined || career.pendingRehab
    || (career.pendingSuspensionMatches ?? 0) > 0 || career.matchFixBanned > 1 || career.prisonSeasons) return null;
  const qualified = (entry?: ExtraCupQualification | GermanSupercupQualification) =>
    entry?.status === 'ready' && entry.eventYear === nextShieldYear(career)
      && Array.isArray(entry.entrants) && entry.entrants.some(entrant => typeof entrant?.club === 'string'
        && clubKeyOf(entrant.club) === clubKeyOf(career.currentClub));
  if (qualified(career.extraCupQualification)) return 'community-shield';
  if (career.currentClubCountry === 'Germany' && qualified(currentGermanQualification(career))) return 'german-supercup';
  return null;
}

export function canOfferShieldKick(career: CareerState): boolean {
  return openingKickCompetition(career) !== null;
}

function shieldSelectionBand(s: CareerState) {
  return projectLeagueApps(s.overall, s.currentClubTier, s.currentClub,
    s.seasons.filter(row => row.club === s.currentClub && row.type === 'playing').length);
}

function shieldOpeningInput(s: CareerState, year: number, teamStrengths: CommunityShieldOpeningInput['teamStrengths'], band = shieldSelectionBand(s)): CommunityShieldOpeningInput {
  return {
    qualification: s.extraCupQualification, eventYear: year, playerName: s.playerName, club: s.currentClub,
    position: s.position, overall: s.overall, selectionChance: Math.max(0, Math.min(1, (band.min + band.max) / 2 / 38)),
    unavailableReason: s.pendingRehab ? 'unresolved-rehab' : (s.pendingSuspensionMatches ?? 0) > 0 ? 'pending-generic-suspension' : null,
    teamStrengths,
  };
}

function germanOpeningInput(s: CareerState, year: number, strengths: GermanSupercupOpeningInput['teamStrengths'],
  englishOpening: CommunityShieldResult | null, band = shieldSelectionBand(s)): GermanSupercupOpeningInput {
  return {
    ...shieldOpeningInput(s, year, strengths, band),
    qualification: currentGermanQualification(s), clubCountry: s.currentClubCountry, englishOpening,
    selectionChance: Math.max(0, Math.min(1, (band.min + band.max) / 2 / 34)),
  };
}

export function canRecoverPendingShieldKick(career: CareerState): boolean {
  const held = career.pendingShieldKick;
  return career.phase === 'shield_kick' && !career.retired && held?.version === 1
    && (held.competition === undefined || held.competition === 'german-supercup')
    && held.eventYear === nextShieldYear(career);
}

function pendingShieldSetup(career: CareerState) {
  if (!canRecoverPendingShieldKick(career)) return null;
  const held = career.pendingShieldKick!;
  if (typeof held.id !== 'string' || !Number.isFinite(held.moraleAtPress) || held.moraleAtPress < 0 || held.moraleAtPress > 100
    || !Array.isArray(held.teamStrengths) || held.teamStrengths.length !== 2 || !held.teamStrengths.every(Number.isFinite)) return null;
  if (held.competition === 'german-supercup') {
    const english = held.englishStrengths;
    if (english !== null && (!Array.isArray(english) || english.length !== 2 || !english.every(Number.isFinite))) return null;
    const opening = shieldOpeningInput(career, held.eventYear, english);
    const german = germanOpeningInput(career, held.eventYear, held.teamStrengths, playCommunityShield(opening));
    const preview = previewGermanSupercupKick(german);
    return preview?.id === held.id ? { opening, german, preview } : null;
  }
  const opening = shieldOpeningInput(career, held.eventYear, held.teamStrengths);
  const preview = previewCommunityShieldKick(opening);
  return preview?.id === held.id ? { opening, preview } : null;
}

export function readPendingShieldKick(career: CareerState): CommunityShieldKickPreview | null {
  return pendingShieldSetup(career)?.preview ?? null;
}

export function resolvePendingShieldKick(prev: CareerState, clubs: ClubData[], id: string | null, direction: ShieldKickChoice): CareerState {
  if (!canRecoverPendingShieldKick(prev) || (direction !== 'fast' && !SHIELD_KICK_DIRECTIONS.includes(direction))) return prev;
  const setup = pendingShieldSetup(prev);
  if (setup ? id !== setup.preview.id : id !== null || direction !== 'fast') return prev;
  const s: CareerState = { ...prev, events: [...prev.events], phase: 'playing' };
  const playLeague = s.pendingShieldKick!.playLeague === true && s.pendingShieldKick!.competition === 'german-supercup'
    && s.pendingShieldKick!.eventYear < 2027 && canOfferPlayedLeague(s, clubs);
  const savedMorale = s.pendingShieldKick!.moraleAtPress;
  MORALE_AT_PRESS.set(s, Number.isFinite(savedMorale) && savedMorale >= 0 && savedMorale <= 100 ? savedMorale : s.morale);
  delete s.pendingShieldKick;
  return playPendingProSeason(s, clubs, false, { opening: setup?.opening, german: setup?.german, direction }, false, playLeague);
}

interface ProSeasonSettlement {
  rivalryDraws?: number[];
  rivalryAtDraw?: Pick<CareerState, 'internationalCareer' | 'overall' | 'popularity'>;
  pokalBaseline?: PlayedLeagueBaseline;
  season: SeasonRecord;
  thisYear: number;
  firstInternationalSeason: boolean;
  firstCallUp: boolean;
  provisional?: IntlTournament['provisional'];
  cupReview?: CupFirstReview;
}

interface PendingContinentalFinal {
  version: 1;
  id: string;
  checkpoint: string;
  draft: ProSeasonSettlement;
  campaign: UCLResult;
}

interface PlayedLeagueBaseline {
  pokalInjuryStart?: number;
  otherApps: number;
  otherGoals: number;
  otherAssists: number;
  otherSheets: number;
  ratingDelta: number;
  ratingRoll: number;
}

interface PendingCareerPlayedLeague {
  version: 1;
  ledger: PlayedLeague;
  season: SeasonRecord;
  cupReview?: CupFirstReview;
  baseline: PlayedLeagueBaseline;
  cupLive?: { game: DomesticFinal; previous: CupRun; association: string };
  copa?: CopaProgress;
  coppa?: CoppaProgress;
  survivalLive?: SurvivalRun;
  // Both legs delegated before the 2025 final. Do not offer them again.
  simulateBarrage?: true;
  europeanLive?: NeutralFinal;
  /** Last completed August round in a 2019-20 career, starting with the delayed returns. */
  augustRound?: 1 | 2 | 3;
  pokal?: PokalProgress;
  qualifier?: { path: LeaguePath; review?: true };
  moraleAtPress: number;
  checkpoint: string;
}

function historicalMatchdays(career: CareerState, year: number, club: string) {
  if ((year === 2003 || year === 2004) && usesFrenchCalendar(career, year)) {
    const members = historicalLigue1Members(year, club, year === 2003 ? 'from2003' : true);
    return members ? { league: 'Ligue 1' as const, members, strength: historicalLigue1Strength } : null;
  }
  if (year < 2005 || year > 2025) return null;
  if (career.historicalSerieA === 1) {
    const members = historicalSerieAMembers(year, club);
    if (members) return { league: 'Serie A' as const, members, strength: historicalSerieAStrength };
  }
  if (career.historicalLigue1 === 1) {
    const members = historicalLigue1Members(year, club);
    if (members) return { league: 'Ligue 1' as const, members, strength: historicalLigue1Strength };
  }
  if (career.historicalLaLiga === 1) {
    const members = historicalLaLigaMembers(year, club);
    if (members) return { league: 'La Liga' as const, members, strength: historicalLaLigaStrength };
  }
  if (career.historicalPremier === 1) {
    const members = historicalPremierMembers(year, club);
    if (members) return { league: 'Premier League' as const, members, strength: historicalPremierStrength };
  }
  if (career.historicalBundesliga === 1) {
    const members = historicalBundesligaMembers(year, club);
    if (members) return { league: 'Bundesliga' as const, members, strength: historicalBundesligaStrength };
  }
  return null;
}

export function careerPlayedDivision(career: CareerState, clubs: ClubData[]): PlayedLeagueName | null {
  if (career.phase !== 'playing' || career.retired || career.pendingPlayedLeague || career.pendingRehab
    || (career.prisonSeasons ?? 0) > 0 || (career.matchFixBanned ?? 0) > 1) return null;
  const year = nextShieldYear(career);
  if (year < 2026) return Number.isSafeInteger(career.seasons.at(-1)?.year)
    ? historicalMatchdays(career, year, career.currentClub)?.league ?? null : null;
  const world = leagueWorldForYear(career, clubs, year);
  if (!world) return null;
  const club = clubKeyOf(career.currentClub);
  const includesPlayer = (names: string[], count: number) => names.length === count && names.some(name => clubKeyOf(name) === club);
  for (const [league, members] of Object.entries(world.leagues)) {
    if (!isPlayedLeagueName(league) || !includesPlayer(members, playedFormats[league].clubs)) continue;
    if (!hasCompletePyramid(world, league)) return null;
    // Earlier English careers keep three direct places, with no bracket.
    if (league === 'Championship' && world.championshipPromotionRules !== CHAMPIONSHIP_PROMOTION_2026) return null;
    return league;
  }
  return null;
}

export function canOfferPlayedLeague(career: CareerState, clubs: ClubData[]): boolean {
  return careerPlayedDivision(career, clubs) !== null;
}

function playedLeagueCheckpoint(career: CareerState, held: Omit<PendingCareerPlayedLeague, 'checkpoint'>): string {
  const edition = held.ledger.version === 2 ? held.ledger.edition + '|defend-breaks-2' : held.ledger.edition;
  const preparation = held.ledger.preparation;
  const inputs = JSON.stringify([soccerDeckIdentity(career), edition, held.season, held.cupReview, held.baseline, held.moraleAtPress,
    ...(preparation ? [[preparation.version, preparation.eligible]] : []),
    ...(held.ledger.bookSeal ? [held.ledger.bookSeal] : []),
    ...(held.ledger.dutySeal ? ['duty-return-1', held.ledger.dutySeal] : []),
    ...(held.ledger.strengthSeal ? [held.ledger.strengthSeal] : []),
    ...(held.ledger.frenchDisciplineSeal ? [held.ledger.frenchDisciplineSeal] : []),
    ...(held.ledger.englishShots ? [held.ledger.englishShots] : []),
    ...(held.pokal === undefined ? [] : ['pokal-2', held.pokal]),
    ...(held.copa === undefined ? [] : ['copa-calendar', held.copa]),
    ...(held.coppa === undefined ? [] : ['coppa-calendar', held.coppa]),
    ...(held.qualifier === undefined ? [] : ['qualifying-1', held.qualifier]),
    ...(held.ledger.germanGroupStatus ? ['autumn-1', held.ledger.germanGroupStatus] : []),
    // Seal the European format separately so the domestic edition stays stable.
    ...(held.ledger.germanGroups2023 ? ['groups-2023-1'] : []),
    ...(held.ledger.germanGroupDraw ? ['groups', held.ledger.year, held.ledger.germanGroupDraw] : []),
    ...(usesPhasePlans(career, held.ledger) ? ['league-phase-plans-1'] : []),
    ...(usesTiePlans(career, held.ledger) ? ['tie-plans-1', held.ledger.tiePlans, held.ledger.tiePlanSeal] : []),
    ...(held.ledger.groupPlans ? ['group-plan-1', held.ledger.groupPlans, held.ledger.groupPlanSeal] : []),
    ...(held.ledger.germanCupMoves ? ['pokal-moves', held.ledger.germanCupMoves] : []),
    ...(held.ledger.germanEuropeanMove ? ['europe-move-1'] : []),
    ...(held.ledger.germanGroupStatus && held.ledger.year < 2015 && career.earlyGermanEurope === 1
      ? ['early-europe-1'] : []),
    ...(held.cupLive === undefined ? [] : [held.cupLive, held.ledger.rounds, held.ledger.tiebreaks]),
    ...(held.augustRound === undefined ? [] : ['august-2020', held.augustRound, held.ledger.rounds, held.ledger.tiebreaks]),
    ...(held.europeanLive === undefined ? [] : ['europe-final-1', held.europeanLive, held.ledger.rounds, held.ledger.tiebreaks]),
    ...(held.simulateBarrage === undefined ? [] : ['barrage-sim-1', held.simulateBarrage, held.ledger.rounds, held.ledger.tiebreaks]),
    ...(held.survivalLive === undefined ? [] : ['survival-1', held.survivalLive, held.ledger.rounds, held.ledger.tiebreaks]),
  ]);
  return Math.floor(keyedRng('played-league|' + inputs)() * 0x100000000).toString(36);
}

function clubCupTarget(state: CareerState, roundIndex: number) {
  const bonus = ELITE_CLUBS.includes(state.currentClub) ? 0.15 : state.currentClubTier === 1 ? 0.08 : 0;
  return clamp(0.3 + (state.overall - 75) * 0.012 + bonus - roundIndex * 0.04, 0.15, 0.75);
}

function usesDatedPokal(career: CareerState, year: number) {
  if (year === 2025) return career.germanCalendar2025 === 1 && career.germanLeaguePhaseCalendar === 1;
  if (year === 2024) return career.germanCalendar2024 === 1 && career.germanLeaguePhaseCalendar === 1;
  if (year === 2022 || year === 2023) return career.germanCalendar2022 === 1;
  return year >= 2018 && year <= 2021 && career.germanPokalThrough === 2021;
}

// Pin each edition to the opt-in recorded when the career was created.
// A 2022 save must keep its prior 2021 calendar, including on reload.
function hasFullGermanGroups(career: CareerState, year: number) {
  if (year >= 2005 && year <= 2014) {
    const from = career.germanCoefficientDrawFrom;
    return from !== undefined && Number.isInteger(from) && from >= 2005 && year >= from
      && career.earlyGermanEurope === 1 && career.europeanKnockoutRules === 1;
  }
  if (year === 2015 || year === 2016) {
    const from = career.germanQualifyingDrawFrom;
    return (from === 2015 || from === 2016) && year >= from && career.europeanKnockoutRules === 1;
  }
  if (year === 2017) return career.germanKyivDraw === 1 && career.europeanKnockoutRules === 1;
  if (year === 2018) return career.germanMadridDraw === 1 && career.europeanKnockoutRules === 1;
  if (year === 2019) return career.germanLisbonDraw === 1 && career.europeanKnockoutRules === 1;
  if (year === 2020) return career.germanAwayGoalsFrom === 2020;
  const from = career.germanGroupDrawFrom;
  return year === 2021 ? from === 2021 : year === 2022 && (from === 2021 || from === 2022);
}

function usesEuropeanFinal(career: CareerState, league: PlayedLeague) {
  return career.germanLiveFinal === 1 && (usesTiePlans(career, league)
    || (!!germanGroupDrawYear(league) && usesGermanCupCalendar(career, league.year)));
}

function usesTiePlans(career: CareerState, league: PlayedLeague) {
  return career.germanTiePlans === 1 && usesPhasePlans(career, league);
}

function usesPhasePlans(career: CareerState, league: PlayedLeague) {
  return career.germanPhasePlans === 1 && league.league === 'Bundesliga' && league.germanGroupStatus === 'groups'
    && (league.year === 2024 || league.year === 2025) && usesGermanCupCalendar(career, league.year);
}

function usesGermanCupCalendar(career: CareerState, year: number) {
  if (year === 2025) return career.germanCalendar2025 === 1 && career.germanLeaguePhaseCalendar === 1;
  if (year === 2024) return career.germanCalendar2024 === 1 && career.germanLeaguePhaseCalendar === 1;
  if (year === 2022 || year === 2023) return career.germanCalendar2022 === 1;
  if (year === 2020 || year === 2021) {
    return career.germanEurope2020 === 1 && career.germanPokalThrough === 2021;
  }
  if (year === 2018 || year === 2019) {
    return career.germanEuropeThrough === 2019 && career.germanPokalThrough === 2021
      && career.europeanKnockoutRules === 1;
  }
  if (year === 2005 || year === 2006) return career.germanCupCalendar === 1;
  const end = career.germanCupCalendarThrough;
  return (end === 2007 || end === 2014 || end === 2017) && year >= 2007 && year <= end;
}

// Most German places come from the table or August qualifying. For a
// career that has only a tier, settle its usual entry draw at kickoff.
// Otherwise December would depend on a roll after the season ended.
function germanSeasonEntry(career: CareerState, year: number, entry: ReturnType<typeof clubCupEntry>, seed: number,
  qualifier?: LeaguePath): PlayedLeague['germanGroupStatus'] {
  if (qualifier) return qualifier.calls.length < 2 ? 'qualifying' : leaguePathView(qualifier).through ? 'groups' : 'out';
  if (entry.path) return leaguePathView(entry.path, true).through ? 'groups' : 'out';
  if (entry.status !== 'draw') return entry.status === 'in' ? 'groups' : 'out';
  const tier = career.currentClubTier;
  const reach = tier === 1 ? 0.85 : 0.35;
  const target = clubCupTarget(career, 0);
  const roll = keyedRng('german-groups-' + year + '|' + seed)();
  return roll <= reach / firstStageTarget(target, reach) ? 'groups' : 'out';
}

function italianModelFor(career: CareerState, league: string, year: number) {
  return career.italianMatchModel === 1 && league === 'Serie A' ? italianLeagueModel(year) : undefined;
}

function frenchModelFor(career: CareerState, league: string, year: number) {
  return career.frenchMatchModel === 1 && league === 'Ligue 1' ? frenchLeagueModel(year) : undefined;
}

function usesGermanModel(career: CareerState, league: string, year: number) {
  return career.germanMatchModel === 1 && league === 'Bundesliga' && year >= 2020;
}

function usesSpanishShots(career: CareerState, league: string, year: number) {
  return career.spanishMatchStats === 1 && league === 'La Liga' && year >= 2020;
}

// Rebuild this small carry from the last Spanish competition once per
// season. A transfer or a damaged pending flag must not add or clear a ban.
function lastSpanishDismissal(career: CareerState): Dismissal | undefined {
  for (let i = career.seasons.length - 1; i >= 0; i--) {
    const season = career.seasons[i];
    // A later played season serves the previous short sanction even if
    // a damaged summary lost its reminder. Rebuild only from a real close.
    if (career.internationalDiscipline === 1 && season.type === 'playing' && season.leagueApps !== undefined
      && !season.playedSpanishDisciplineSeal) return;
    if (season.playedLeague === undefined && season.leagueSuspensions === 1 && !season.servedItalianBan && !season.transferredBan) return;
    if (!season.playedSpanishDisciplineSeal && !season.playedLeague?.spanishDisciplineSeal) continue;
    const ledger = readCareerPlayedLeague(season);
    if (!ledger) return;
    const ban = spanishCardPlan(ledger)?.at(-1)?.ban;
    return ban === 'red' || ban === 'second-yellow' ? ban : undefined;
  }
}

function lastItalianBan(career: CareerState): ItalianBan | undefined {
  for (let i = career.seasons.length - 1; i >= 0; i--) {
    const season = career.seasons[i];
    if (season.type === 'playing' && season.leagueApps !== undefined && !season.playedItalianDisciplineSeal) return;
    if (!season.playedItalianDisciplineSeal && !season.playedLeague?.italianDisciplineSeal) continue;
    const ledger = readCareerPlayedLeague(season);
    if (!ledger) return;
    const ban = italianCardPlan(ledger)?.at(-1)?.ban;
    return ban === 'five-yellows' ? undefined : ban;
  }
}

// FIFA RSTP art. 12. Short outstanding sanctions go with the player.
// Model service in the incoming club's league, keeping cup eligibility
// separate. The first Spanish save edition predates transfer enforcement.
function incomingBan(career: CareerState, league: string, year: number): TransferredBan | undefined {
  const ban: TransferredBan | undefined = career.italianDiscipline === 1 && career.pendingItalianBan
    ? { origin: 'Italy', reason: career.pendingItalianBan }
    : career.internationalDiscipline === 1 && career.spanishDiscipline === 1 && career.pendingSpanishDismissal
      ? { origin: 'Spain', reason: career.pendingSpanishDismissal } : undefined;
  if (!league && (!career.currentClubCountry || career.currentClubCountry === ban?.origin)) return;
  return ban && validTransferBan(ban, league, year) ? ban : undefined;
}

function italianRules(career: CareerState, league: string, year: number): ItalianCardRules | undefined {
  if (career.italianDiscipline !== 1 || !italianDisciplineYear(year)) return;
  const openingBan = career.pendingItalianBan;
  if (league === 'Serie B' && year >= 2026 && openingBan) return { v: 1, openingBan };
  if (league !== 'Serie A' || career.italianMatchModel !== 1) return;
  const { yellowCardMult } = programmeEffects(career);
  const captain = yellowCardMult < 1 ? 'calm' : yellowCardMult > 1 ? 'rally' : undefined;
  return { v: 1, ...(captain && { captain }), ...(openingBan && { openingBan }) };
}

function spanishRules(career: CareerState, league: string, year: number): SpanishCardRules | undefined {
  if (career.spanishDiscipline !== 1 || year < 2024) return;
  const openingBan = career.pendingSpanishDismissal === 'red' || career.pendingSpanishDismissal === 'second-yellow'
    ? career.pendingSpanishDismissal : undefined;
  if (league === 'Segunda Division' && openingBan) return { v: 1, openingBan };
  if (!usesSpanishShots(career, league, year)) return;
  const { yellowCardMult } = programmeEffects(career);
  const captain = yellowCardMult < 1 ? 'calm' : yellowCardMult > 1 ? 'rally' : undefined;
  return { v: 1, ...(captain && { captain }), ...(openingBan && { openingBan }) };
}

function openCareerPlayedLeague(career: CareerState, clubs: ClubData[], season: SeasonRecord, cupReview: CupFirstReview | undefined, baseline: PlayedLeagueBaseline): PendingCareerPlayedLeague | null {
  const historical = historicalMatchdays(career, season.year, season.club);
  const snapshot = historical ?? readLeagueWorldSeason(season);
  if (!snapshot || !isPlayedLeagueName(snapshot.league)
    || season.injurySevere || season.leagueApps === undefined) return null;
  const premier = !historical && snapshot.league === 'Premier League';
  if (snapshot.league === 'Championship' && career.leagueWorld?.championshipPromotionRules !== CHAMPIONSHIP_PROMOTION_2026) return null;
  const random = keyedRng(`${soccerDeckIdentity(career)}|${season.year}|played-season`);
  const seed = Math.floor(random() * 0x100000000);
  const totalRounds = playedMatchdays(snapshot.league, season.year, season.club);
  const fixtures = Array.from({ length: totalRounds }, (_, index) => ({ index, draw: random() }));
  const conduct = spanishRules(career, snapshot.league, season.year);
  const italianDiscipline = italianRules(career, snapshot.league, season.year);
  const { unavailable, injuryLength, firstFit } = leagueAbsences(totalRounds, season.leagueApps, season, season.transferredBan);
  const injuryStart = firstFit + Math.floor(random() * Math.max(1, totalRounds - firstFit - injuryLength + 1));
  const eligibleAt = (index: number) => {
    // Keep other outstanding sanctions consecutive if a final-day red
    // already accounts for the opening league game.
    if ((conduct?.openingBan || italianDiscipline?.openingBan) && unavailable && index <= unavailable) {
      return index === 0 && unavailable < totalRounds;
    }
    return index >= firstFit && (index < injuryStart || index >= injuryStart + injuryLength);
  };
  const available = fixtures.filter(({ index }) => eligibleAt(index));
  const modernPlayedLeague = premier && career.playedLeaguePreparation === PLAYED_LEAGUE_PREPARATION;
  const scoring = premier && career.playedLeagueScoring === PLAYED_PREMIER_SCORING_2026_V2 ? career.playedLeagueScoring
    : modernPlayedLeague ? PLAYED_PREMIER_SCORING_2026_V1 : undefined;
  const preparation = modernPlayedLeague && !career.playedLeagueCareer
    ? Array.from({ length: PLAYER_PREPARATION_ROUNDS }, (_, index) => eligibleAt(index)) : undefined;
  const selected = new Set(available.sort((a, b) => a.draw - b.draw).slice(0, season.leagueApps).map(({ index }) => index));
  const rating = season.ovr ?? career.overall;
  const last = career.seasons.at(-1);
  const prior = historical && last?.year === season.year - 1 && last.playedLeague
    ? readCareerPlayedLeague(last) : null;
  const strengthFor = historical
    ? historical.strength(season.year, prior?.league === historical.league ? playedLeagueFinalOrder(prior) ?? undefined : undefined)
    : (name: string) => {
        const tier = clubs.find(club => clubKeyOf(club.name) === clubKeyOf(name))?.tier ?? 4;
        return 5 - tier + (eliteInYear(ELITE_CLUBS, name, season.year) ? 0.5 : 0);
      };
  const ownStrength = strengthFor(season.club);
  const expectedGoals = 0.8 + 0.26 * ownStrength;
  const perTeamGoal = (total: number, other: number) => Math.max(0, total - other) / Math.max(1, season.leagueApps! * expectedGoals);
  const priorPlayedSeason = career.seasons.at(-1)?.playedLeague;
  const book = premier && career.playedLeagueBook === PLAYED_PREMIER_BOOK_V1 ? capturePlayedBook(
    squadSaveKey(career),
    season.year,
    snapshot.members.map(club => {
      const row = clubs.find(entry => clubKeyOf(entry.name) === clubKeyOf(club));
      return { club, country: row?.country ?? 'England', tier: row?.tier ?? 4 };
    }),
    { name: career.playerName, rating, position: career.position },
    priorPlayedSeason ? playedLeagueBookInjuries(priorPlayedSeason) : [],
    isPlayedPremierDepth(career.playedLeagueDepth) ? career.playedLeagueDepth : undefined,
  ) : undefined;
  const championship = snapshot.league === 'Championship' && season.year >= 2026
    && career.playedChampionshipScoring === CHAMPIONSHIP_SCORING_V1;
  const previousEnglish = championship && last?.year === season.year - 1 && last.playedLeague
    ? readCareerPlayedLeague(last) : null;
  const previousTable = previousEnglish && ['Championship', 'Premier League'].includes(previousEnglish.league)
    ? playedLeagueStandings(previousEnglish) : [];
  const changes = championship && career.leagueWorld?.year === season.year ? career.leagueWorld.movements : undefined;
  const relegated = Array.isArray(changes) ? changes.filter(m => m?.to === 'Championship' && m.kind === 'relegated'
    && typeof m.club === 'string').map(m => m.club) : [];
  const italianModel = italianModelFor(career, snapshot.league, season.year);
  const frenchModel = frenchModelFor(career, snapshot.league, season.year);
  const members = championship ? championshipRatings(snapshot.members, season.year, seed, relegated, previousTable)
    : snapshot.members.map(club => ({ club, strength: Math.round(46 + 5 * strengthFor(club)) }));
  let strength;
  if (career.playedPremierStrength === PREMIER_STRENGTH_V1 && scoring === PLAYED_PREMIER_SCORING_2026_V2) {
    const moves = career.leagueWorld?.year === season.year ? career.leagueWorld.movements : undefined;
    const arrivals = Array.isArray(moves) ? moves.filter(move => move?.to === 'Premier League' && move.kind === 'promoted' && typeof move.club === 'string').map(move => move.club) : [];
    strength = capturePremierStrength(members, season.year, seed, arrivals);
  }
  const dated = historical?.league === 'Bundesliga' && career.historicalBundesligaCalendar === 1
    && hasBundesligaCalendar(season.year, career.germanLeagueThrough, career.germanCalendar2022, career.germanCalendar2024, career.germanCalendar2025);
  const laterPokal = dated && usesDatedPokal(career, season.year);
  const entry = dated ? clubCupEntry(career, season.year, currentCupClub(career)) : undefined;
  const draw = entry?.path;
  const qualifier = draw?.german && !draw.calls.length ? { path: draw } : undefined;
  const germanGroupStatus = entry && usesGermanCupCalendar(career, season.year)
    ? germanSeasonEntry(career, season.year, entry, seed, qualifier?.path) : undefined;
  const ledger = openPlayedLeague({ league: snapshot.league, year: season.year, club: season.club,
    members, seed,
    ...(championship && { championshipScoring: CHAMPIONSHIP_SCORING_V1 }),
    ...(italianModel && { italianModel }),
    ...(frenchModel && { frenchModel }),
    ...(usesGermanModel(career, snapshot.league, season.year) && { germanModel: 'bundesliga-1' as const }),
    ...(usesSpanishShots(career, snapshot.league, season.year) && { spanishShots: 'laliga-1' as const }),
    ...(conduct && { spanishDiscipline: conduct }),
    ...(italianDiscipline && { italianDiscipline }),
    ...(season.transferredBan && { transferredBan: season.transferredBan }),
    ...(career.englishMatchStats === 1 && season.year >= 2020
      && (snapshot.league === 'Premier League' || snapshot.league === 'Championship')
      && { englishShots: snapshot.league === 'Premier League' ? 'premier-1' : 'championship-1' }),
    ...(historical?.league === 'Serie A' && { italianCalendar: 'serie-a-v1' as const }),
    ...(historical?.league === 'Ligue 1' && usesFrenchCalendar(career, season.year)
      && { frenchCalendar: 'ligue-1-v1' as const,
        ...(career.frenchDiscipline === 1 && frenchDisciplineYear(season.year) && { frenchDiscipline: 1 as const }),
        frenchPlayoff: frenchPlayoffVersion(career, season.year) }),
    ...(historical?.league === 'La Liga' && usesSpanishCalendar(career, season.year)
      && { spanishCalendar: 'laliga-v1' as const }),
    ...(dated && { germanCalendar: qualifier ? 'bundesliga-qualifying-v1'
      : laterPokal ? 'bundesliga-pokal-v1' : 'bundesliga-v1' }),
    ...(germanGroupStatus && { germanGroupStatus }),
    ...(germanGroupStatus === 'groups' && season.year === 2023 && career.germanGroups2023 === 1 && { germanGroups2023: 1 as const }),
    ...(germanGroupStatus === 'groups' && hasFullGermanGroups(career, season.year) && { germanGroupDraw: 1 as const }),
    ...(scoring ? { scoring } : {}),
    ...(book ? { book } : {}),
    ...(strength ? { strength } : {}),
    ...(strength && career.playedPremierClock === PREMIER_CLOCK_V2 && { premierClock: career.playedPremierClock }),
    player: { position: career.position, goalShare: clamp(perTeamGoal(season.goals, baseline.otherGoals), 0, 0.55),
      assistShare: clamp(perTeamGoal(season.assists, baseline.otherAssists), 0, 0.45),
      appearances: fixtures.map(({ index }) => selected.has(index) ? { onAt: random() < clamp((rating - 30) / 65, 0.35, 0.95) || career.position === 'GK' ? 1 : 66, offAt: 91 } : null),
    },
  }, true, preparation);
  if (!ledger) return null;
  // Only new historical careers opt in. The sealed baseline keeps the same
  // absence window across save, resume, and the later cup draw.
  if (historical?.league === 'Bundesliga' && career.historicalPokalPlayer === 1) {
    baseline = { ...baseline, pokalInjuryStart: injuryStart };
  }
  const opening = germanCupOpening(career, ledger, season);
  const pokal: PokalProgress | undefined = baseline.pokalInjuryStart !== undefined && career.historicalPokalPlay === 1
    ? { v: pokalVersion(career), step: 'ready', calls: [], ...(opening && { opening }) } : undefined;
  const held = { version: 1 as const, season, cupReview, baseline, ledger, moraleAtPress: moraleAtPress(career),
    ...(pokal && { pokal }), ...(qualifier && { qualifier }),
    ...(usesDatedCup(career, ledger) && { coppa: {
      plan: { injuryStart, injuryLength, unavailable }, entries: [],
    } }),
    ...(usesCopaCalendar(career, ledger) && { copa: { v: 1 as const, done: 0,
      ...(career.historicalCopaLegs && { sheets: [] }), ...(career.historicalCopaLegs === 2 && { opening: [] }) } }) };
  if (pokal) {
    const session = currentPokal(held);
    if (!session || (!session.view && (!opening?.afterLeague || session.next !== opening.afterLeague))) return null;
  }
  return { ...held, checkpoint: playedLeagueCheckpoint(career, held) };
}

function pokalVersion(career: CareerState): PokalProgress['v'] {
  if (career.historicalPokalKicks !== 1) return 1;
  return career.historicalPokalExtraTime === 1 ? 3 : 2;
}

function currentPokal({ pokal, ledger, season, baseline }: Omit<PendingCareerPlayedLeague, 'checkpoint'>) {
  return pokal && baseline.pokalInjuryStart !== undefined
    ? pokalSession(ledger, season, baseline.pokalInjuryStart, pokal) : null;
}

function germanCupOpening(career: CareerState, ledger: PlayedLeague, season: SeasonRecord) {
  return career.historicalPokalCalendar === 1 && pokalVersion(career) === 3
    ? playedPokalOpening(ledger, !!season.germanSupercup, career.historicalPokalFrom, career.germanLeaguePhaseCalendar)
    : undefined;
}

// Each leg has a separate result screen. In 2016 the Pokal sits between
// the two legs before either side plays its first league game.
function heldQualifier(held: PendingCareerPlayedLeague) {
  const { ledger, qualifier } = held;
  if (!qualifier) return;
  const { path, review } = qualifier;
  const calendar = bundesligaCalendar(ledger);
  if (!calendar || !validLeaguePath(path) || path.german !== 1 || path.year !== ledger.year || path.club !== ledger.club
    || (review !== undefined && (review !== true || !path.calls.length))) return null;
  const leg = path.calls.length + (review ? 0 : 1);
  const day = germanLegDay(path.year, leg);
  if (!day) return;
  const afterLeague = calendar.dates.filter(date => date < day).length;
  const played = ledger.rounds.length;
  if (played > afterLeague || (review && played !== afterLeague)) return null;
  const cupConfirmed = held.pokal && held.pokal.calls.length > 0 && held.pokal.step === 'ready';
  const due = played === afterLeague && (!held.pokal || cupConfirmed || day < calendar.cup);
  if ((due && (ledger.pending || ledger.inPlay)) || (review && !due)) return null;
  return { path, leg, day, afterLeague, due, review, fixture: ledger.edition + ':qualifier:' + leg };
}

// Return the validated cup session with its league so viewing the next tie
// or taking a turn does not have to replay all 63 games twice.
function heldCareerPlayedLeague(career: CareerState) {
  const held = career.pendingPlayedLeague;
  if (career.phase !== 'played_league' || career.retired || held?.version !== 1 || !held.baseline || !held.season) return null;
  const { season } = held;
  const ledger = readPlayedLeague(held.ledger);
  if (!ledger || (ledger.year < 2026 && historicalMatchdays(career, ledger.year, ledger.club)?.league !== ledger.league)
    || ledger.club !== career.currentClub || ledger.club !== season.club || ledger.year !== season.year
    || season.year !== nextShieldYear(career) || season.age !== career.age || season.type !== 'playing'
    || season.playedLeague !== undefined || season.servedItalianBan !== undefined
    || season.injurySevere || held.checkpoint !== playedLeagueCheckpoint(career, held)) return null;
  if (!!ledger.frenchCalendar !== (ledger.league === 'Ligue 1' && usesFrenchCalendar(career, ledger.year))) return null;
  // The existing checkpoint seeds a domestic final. Bind this presentation
  // setting to the career and the validated ledger without changing that seed.
  if (career.italianMatchModel !== undefined && career.italianMatchModel !== 1) return null;
  if (ledger.italianModel !== italianModelFor(career, ledger.league, ledger.year)) return null;
  if (career.internationalDiscipline !== undefined && career.internationalDiscipline !== 1) return null;
  if (career.pendingItalianBan !== undefined && career.pendingItalianBan !== 'red'
    && career.pendingItalianBan !== 'second-yellow' && career.pendingItalianBan !== 'accumulation') return null;
  if (season.transferredBan !== undefined && !validTransferBan(season.transferredBan, ledger.league, ledger.year)) return null;
  if (transferBanKey(season.transferredBan) !== transferBanKey(ledger.transferredBan)
    || transferBanKey(ledger.transferredBan) !== transferBanKey(incomingBan(career, ledger.league, ledger.year))) return null;
  if (career.italianDiscipline !== undefined && career.italianDiscipline !== 1) return null;
  const italy = italianRules(career, ledger.league, ledger.year);
  if (italy ? !ledger.italianDiscipline || italianRulesKey(italy) !== italianRulesKey(ledger.italianDiscipline)
    : ledger.italianDiscipline !== undefined) return null;
  if (career.frenchMatchModel !== undefined && career.frenchMatchModel !== 1) return null;
  if (ledger.frenchModel !== frenchModelFor(career, ledger.league, ledger.year)) return null;
  if (career.germanMatchModel !== undefined && career.germanMatchModel !== 1) return null;
  if (!!ledger.germanModel !== usesGermanModel(career, ledger.league, ledger.year)) return null;
  if (!!ledger.spanishShots !== usesSpanishShots(career, ledger.league, ledger.year)) return null;
  if (career.spanishDiscipline !== undefined && career.spanishDiscipline !== 1) return null;
  const rules = spanishRules(career, ledger.league, ledger.year);
  if (rules ? !ledger.spanishDiscipline || spanishRulesKey(rules) !== spanishRulesKey(ledger.spanishDiscipline)
    : ledger.spanishDiscipline !== undefined) return null;
  if (!!ledger.spanishCalendar !== (ledger.league === 'La Liga' && usesSpanishCalendar(career, ledger.year))) return null;
  if (!!ledger.frenchDiscipline !== (!!ledger.frenchCalendar && career.frenchDiscipline === 1 && frenchDisciplineYear(ledger.year))) return null;
  if (ledger.frenchPlayoff !== (ledger.frenchCalendar ? frenchPlayoffVersion(career, ledger.year) : undefined)) return null;
  if (ledger.germanSurvival !== undefined || ledger.frenchSurvival !== undefined) return null;
  if ((held.coppa !== undefined) !== usesDatedCup(career, ledger)) return null;
  const datedCup = held.coppa && coppaSession(ledger, held.coppa);
  if (held.coppa !== undefined && !datedCup) return null;
  if ((held.copa !== undefined) !== usesCopaCalendar(career, ledger)) return null;
  const copa = held.copa && currentCopa(career, held);
  if (held.copa !== undefined && (!copa || (copa.due && (ledger.inPlay || ledger.pending)))) return null;
  if (held.pokal !== undefined && (career.historicalPokalPlay !== 1 || held.cupLive
    || held.pokal?.v !== pokalVersion(career)
    || !samePokalFacts(germanCupOpening(career, ledger, season), held.pokal.opening))) return null;
  const cup = currentPokal(held);
  if (held.pokal !== undefined && !cup) return null;
  if (ledger.germanCupMoves !== cup?.movesAt(ledger.rounds.length)) return null;
  const live = held.survivalLive;
  if (live !== undefined && (!canStartSurvival(career, held) || !replaySurvival(ledger, live))) return null;

  // In May 2025 the 16th-place finalist travels on the 21st, plays
  // the final on the 24th and hosts on the 29th. The saved first leg
  // stays intact throughout cup kickoff, decisions and result review.
  // A finalist finishing 18th in 2017 follows the same order on 24, 27 and 30 May.
  const overlap = (ledger.frenchPlayoff === 'ligue-1-2024-v1' || ledger.frenchPlayoff === 'ligue-1-2016-v1') && datedCup
    && (datedCup.view?.due && datedCup.view.day.round === 'Final' || held.coppa?.entries.length === 4)
    && canStartSurvival(career, held);
  if (held.simulateBarrage !== undefined && (!overlap || held.simulateBarrage !== true || live)) return null;
  if (live && datedCup?.view?.due && !overlap) return null;
  const firstLegDue = !!overlap && !held.simulateBarrage && live?.leg !== 2;
  if (firstLegDue && (!datedCup?.view?.due || datedCup.view.live || datedCup.view.review)) return null;
  if (overlap && datedCup?.view?.due && live?.leg === 2 && (live.home.length || live.extra || live.aim)) return null;
  if (held.cupLive !== undefined) {
    const game = held.cupLive?.game;
    if (!game || !!game.copa !== !!ledger.spanishCalendar || game.club !== season.club || game.year !== season.year || game.position !== career.position
      || (copa ? !finalDue(copa) || game.opponent !== copa.next?.opponent : !playedLeagueFinalOrder(ledger))
      || !simulateDomesticFinal(game)) return null;
  }
  if ((ledger.germanCalendar === 'bundesliga-qualifying-v1') !== !!held.qualifier
    || (ledger.germanCalendar === 'bundesliga-pokal-v1') !== (ledger.league === 'Bundesliga' && usesDatedPokal(career, ledger.year))
    || (ledger.germanCalendar && (career.historicalBundesligaCalendar !== 1
      || !hasBundesligaCalendar(ledger.year, career.germanLeagueThrough, career.germanCalendar2022, career.germanCalendar2024, career.germanCalendar2025)))) return null;
  const qualifier = heldQualifier(held);
  if (qualifier === null) return null;
  if ((ledger.year === 2020 || ledger.year === 2021) && ledger.germanCalendar
    && (!!ledger.germanGroupStatus !== (career.germanEurope2020 === 1))) return null;
  if ((ledger.year === 2018 || ledger.year === 2019) && ledger.germanCalendar
    && (!!ledger.germanGroupStatus !== (career.germanEuropeThrough === 2019)
      || (ledger.germanGroupStatus && career.europeanKnockoutRules !== 1))) return null;
  if (ledger.germanGroupStatus && (!usesGermanCupCalendar(career, ledger.year) || (held.qualifier &&
    ledger.germanGroupStatus !== (held.qualifier.path.calls.length < 2 ? 'qualifying'
      : leaguePathView(held.qualifier.path).through ? 'groups' : 'out')))) return null;
  if (!!ledger.germanGroups2023 !== (ledger.year === 2023 && ledger.germanGroupStatus === 'groups' && career.germanGroups2023 === 1)) return null;
  if (!!ledger.germanGroupDraw !== (ledger.germanGroupStatus === 'groups' && hasFullGermanGroups(career, ledger.year))) return null;
  if (ledger.tiePlans && !usesTiePlans(career, ledger)) return null;
  if (ledger.groupPlans && !germanGroupDrawYear(ledger) && !usesPhasePlans(career, ledger)) return null;
  if (ledger.germanEuropeanMove !== europeanMove(career, held, ledger, cup)) return null;
  if (held.augustRound !== undefined && (ledger.year !== 2019 || !usesEuropeanFinal(career, ledger)
    || ![1, 2, 3].includes(held.augustRound) || held.cupLive || held.survivalLive
    || cup?.view || !cup?.run?.pokal || !playedLeagueFinalOrder(ledger))) return null;
  if (held.europeanLive !== undefined && (!held.europeanLive || !usesEuropeanFinal(career, ledger)
    || (ledger.year === 2019 && held.augustRound !== 3)
    || held.cupLive || held.survivalLive || cup?.view || !cup?.run?.pokal
    || !playedLeagueFinalOrder(ledger) || !simulateNeutralFinal(held.europeanLive, 'ucl'))) return null;
  return { held, cup, qualifier, copa, datedCup, firstLegDue };
}

function copaSheets(progress?: CopaProgress) {
  return [...(progress?.opening ?? []), ...(progress?.sheets ?? [])];
}

function hasCopaMatch(year: number, progress?: CopaProgress) {
  const beforeSemi = copaOpeningDays(year);
  return !!progress?.sheets && progress.done >= (progress.opening ? 0 : beforeSemi) && progress.done < beforeSemi + 2;
}

function leaguePlayerTotals(career: CareerState, held: PendingCareerPlayedLeague,
  stats: NonNullable<ReturnType<typeof playedLeagueStats>>, final?: { scored: number; assists: number; clean: boolean },
  playoff?: { apps: number; goals: number; assists: number; cleanSheets: number }) {
  const { season, baseline } = held;
  const n = baseline.otherApps;
  const legs = (held.coppa && coppaSession(held.ledger, held.coppa)?.marks) ?? copaSheets(held.copa).flatMap(sheet => {
    const mark = copaMark(sheet);
    return mark ? [mark] : [];
  });
  const known = legs.length + Number(!!final);
  // Use up estimated non-league appearances first. A longer Coppa
  // campaign can add real games beyond the initial projection.
  // Prorate only the unassigned pool. Never touch a league event or
  // count an additional appearance for extra time or the shootout.
  const remaining = (count: number) => !known ? count : known >= n ? 0 : Math.round(count * (n - known) / n);
  // Relegation legs sit outside the regular league games and the budgeted cup games.
  const apps = (held.coppa ? Math.max(n, known) : n) + stats.apps + (playoff?.apps ?? 0);
  const goals = remaining(baseline.otherGoals) + stats.goals + (final?.scored ?? 0) + legs.reduce((v, m) => v + Number(m.scored), 0) + (playoff?.goals ?? 0);
  const assists = remaining(baseline.otherAssists) + stats.assists + (final?.assists ?? 0) + legs.reduce((v, m) => v + Number(m.assists), 0) + (playoff?.assists ?? 0);
  const cleanSheets = remaining(baseline.otherSheets) + stats.cleanSheets + Number(!!final?.clean) + legs.reduce((v, m) => v + Number(m.clean), 0) + (playoff?.cleanSheets ?? 0);
  const rating = calcSeasonRating(career.position, apps, goals, assists, cleanSheets,
    season.ovr ?? career.overall, season.clubTier, baseline.ratingDelta, baseline.ratingRoll);
  return { apps, goals, assists, cleanSheets, rating };
}

function usesDatedCup(career: CareerState, ledger: PlayedLeague) {
  if (isFrenchCupSeason(ledger)) {
    if (ledger.year === 2003) return career.historicalCoupe2003 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2004) return career.historicalCoupe2004 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2005) return career.historicalCoupe2005 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2006) return career.historicalCoupe2006 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2007) return career.historicalCoupe2007 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2008) return career.historicalCoupe2008 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2009) return career.historicalCoupe2009 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2010) return career.historicalCoupe2010 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2011) return career.historicalCoupe2011 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2012) return career.historicalCoupe2012 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2013) return career.historicalCoupe2013 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2014) return career.historicalCoupe2014 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2015) return career.historicalCoupe2015 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2016) return career.historicalCoupe2016 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2017) return career.historicalCoupe2017 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2018) return career.historicalCoupe2018 === 1 && usesFrenchCalendar(career, ledger.year);
    if (ledger.year === 2019) return career.historicalCoupe2019 === 1 && career.historicalLigue1 === 1;
    const cup = ledger.year === 2025 ? career.historicalCoupe2025
      : ledger.year === 2024 ? career.historicalCoupe2024
      : ledger.year === 2023 ? career.historicalCoupe2023
      : ledger.year === 2022 ? career.historicalCoupe2022
      : ledger.year === 2021 ? career.historicalCoupe2021 : career.historicalCoupe2020;
    return cup === 1 && usesFrenchCalendar(career, ledger.year);
  }
  if (ledger.italianCalendar !== 'serie-a-v1') return false;
  if (italianCupDraws[ledger.year]) {
    const through = career.historicalCoppaThrough;
    return (through === 2008 || through === 2018 || through === latestItalianCup) && ledger.year <= through;
  }
  return career.historicalCoppa === 1 && career.historicalCoppaPlay === 1 && !!coppaDraws[ledger.year];
}

function usesCopaCalendar(career: CareerState, ledger: PlayedLeague) {
  return career.historicalCopaCalendar === 1 && career.historicalCopaDraw !== 1
    && !!ledger.spanishCalendar && hasCopaField(ledger.year, career.historicalCopaDraw);
}

function playedCupDraw(career: CareerState, ledger: PlayedLeague, input: CupRunInput, progress?: CopaProgress) {
  if (ledger.spanishCalendar && hasCopaField(ledger.year, career.historicalCopaDraw)) {
    // Never seed a January opponent from goals or ratings earned in May.
    const dated = usesCopaCalendar(career, ledger);
    const run = drawCopaField(dated ? { ...input, seedKey: ledger.edition + '|copa-calendar-1' } : input,
      ledger.members, career.historicalCopaDraw, progress?.sheets, progress?.opening);
    if (dated && run?.copa?.v === 2) run.copa.calendar = 1;
    return run;
  }
  return drawCupRun(input);
}

function currentCopa(career: CareerState, held: PendingCareerPlayedLeague) {
  const { ledger, season, copa } = held;
  const opening = copaOpeningDays(ledger.year);
  if (!copa || (career.historicalCopaLegs === 2
    ? !Array.isArray(copa.opening) || copa.opening.length !== Math.min(copa.done, opening)
    : copa.opening !== undefined)) return null;
  if (career.historicalCopaLegs ? !Array.isArray(copa.sheets)
    || copa.sheets.length !== clamp(copa.done - opening, 0, 2) || copa.sheets.some(s => !s || !Array.isArray(s.regulation))
    || (copa.active !== undefined && (!copa.active || typeof copa.active !== 'object'))
    : copa.sheets !== undefined || copa.active !== undefined) return null;
  const run = playedCupDraw(career, ledger, { ...clubCupInput(season, career, []), recordMoments: false }, copa);
  if (!run || run.copa?.v !== 2) return null;
  const f = copa.final;
  const result = f && simulateDomesticFinal(f)?.result;
  if (f !== undefined && (!result || f.copa !== 2 || f.year !== ledger.year || f.club !== ledger.club
    || f.position !== career.position || f.opponent !== run.stages[3]?.opp || held.cupLive)) return null;
  const view = calendarView(run, season.club, ledger.edition, copa, ledger.rounds.length, result);
  if (!view || !copa.sheets) return view;
  const sheets = copaSheets(copa);
  const offset = copa.opening ? 0 : opening;
  if (sheets.some((s, index) => s.player && (s.player.fixture !== view.done[index + offset]?.fixture
    || s.player.position !== career.position))) return null;
  const available = held.baseline.otherApps - sheets.filter(s => s.player).length;
  if (available < Number(!!f || !!held.cupLive)) return null;
  const pause = copa.suspended;
  const stop = view.next?.interruption;
  if (pause) {
    if (!stop || !view.next || (pause.played !== undefined && (!pause.played || pause.played.extra || pause.played.aim || !available))) return null;
    const snapshot = copaLegDay(ledger, run, pause.fixture, { ...copa, active: pause.played });
    const match = snapshot?.view.match;
    if (!match || (match.stop && match.stop.minute <= stop.minute) || (pause.played && match.startMinute > stop.minute)) return null;
    const score = [0, 0];
    for (const g of match.goals) if (g.minute <= stop.minute) score[(g.side === 'home') === match.home ? 0 : 1]++;
    view.pause = { score: score.join('-'), played: !!pause.played, notice: !!pause.notice };
    if (!copa.active) return view;
    if (!pause.played || pause.notice || !Array.isArray(copa.active.calls)
      || pause.played.calls.some((call, i) => call !== copa.active!.calls[i])) return null;
  }
  if (view.due && !view.review && view.next && hasCopaMatch(ledger.year, copa) && available > 0
    && !season.injury && !season.injuryWeeks && !career.pendingRehab
    && (career.pendingSuspensionMatches ?? 0) <= (season.suspensionMatches ?? 0)) {
    if (!copa.active) view.canPlayLeg = true;
    else {
      const playing = copaLegDay(ledger, run, view.next.fixture, copa);
      if (!playing) return null;
      const { match, playoff } = playing.view;
      if (stop && pause) match.startMinute = Math.max(stop.minute, match.startMinute);
      if (stop && !pause) {
        if (match.startMinute > stop.minute || copa.active.extra || copa.active.aim) return null;
        if (!match.stop || match.stop.minute > stop.minute) {
          // The later call, goals and verdict belong to the restart.
          playoff.interruptAt = stop.minute;
          delete match.stop;
          delete playoff.verdict;
          playing.view.extraNeeded = false;
          match.goals = match.goals.filter(g => g.minute <= stop.minute);
          playing.view.shots = playing.view.shots.filter(s => s[0] <= stop.minute);
        }
      }
      view.live = playing.view;
    }
  } else if (copa.active !== undefined) return null;
  return view;
}

function copaLegDay(ledger: PlayedLeague, run: CupRun, fixture: string, progress: CopaProgress) {
  if (run.copa?.v !== 2) return null;
  const opening = copaOpeningDays(ledger.year);
  const stage = progress.done < opening / 2 ? 'early' : progress.done < opening ? 'QF' : 'SF';
  const game = copaGameFor(run.copa, ledger.club, stage);
  if (!game) return null;
  const strength = (club: string) => copaStrength(ledger.year, club, ledger.members);
  const gap = clamp((strength(game.a) - strength(game.b)) / 26, -1, 1);
  const round = stage === 'early' ? 'Round of 16' as const : stage === 'QF' ? 'Quarter-final' as const : undefined;
  const back = progress.done % 2 === 1;
  const part = !round ? back : game.second ? { round, back } : round;
  return playCopaLeg(ledger, game, fixture, part, gap, progress.active ?? 'sim');
}

function finalDue(copa?: CopaView | null) {
  return copa?.due && !copa.review && copa.next?.ground === 'Neutral';
}

function beforeFinal(run: CupRun): CupRun {
  return { cup: run.cup, ...(run.copa && { copa: run.copa }), opening: run.opening, stages: run.stages.slice(0, -1),
    moments: { ...run.moments!, ties: run.moments!.ties.filter(tie => tie.stage !== 'F') } };
}

function openDomesticFinal(career: CareerState, held: PendingCareerPlayedLeague, clubs: ClubData[]) {
  const { season, baseline, ledger } = held;
  if (held.cupLive || held.cupReview || (season.year < 2026 && !ledger.spanishCalendar) || season.injury || season.injuryWeeks
    || (career.pendingSuspensionMatches ?? 0) > (season.suspensionMatches ?? 0) || career.pendingRehab
    || !Number.isSafeInteger(baseline.otherApps) || baseline.otherApps <= copaSheets(held.copa).filter(s => s.player).length
    || (held.copa ? !finalDue(currentCopa(career, held)) : !playedLeagueFinalOrder(ledger))) return null;
  const stats = playedLeagueStats(ledger);
  if (!stats) return null;
  const input = clubCupInput({ ...season, ...leaguePlayerTotals(career, held, stats) }, career, clubs);
  if (ledger.spanishCalendar) input.spanishCalendar = ledger.spanishCalendar;
  const status = input.status;
  if (status.kind !== 'NAMED' || status.legs !== 1 || status.decider !== 'penalties' || !worldLeagueOf(status.association)) return null;
  const run = playedCupDraw(career, ledger, input, held.copa);
  const last = run?.stages.at(-1);
  if (!run?.moments || !run.opening || run.stages.length !== 4 || last?.stage !== 'F' || !last.opp
    || !readCupRun({ ...season, ...(run.copa?.v === 2 && { domesticCup: last.won }), cupRun: run })) return null;
  let gap: number;
  if (run.copa?.v === 2) {
    const strength = (club: string) => copaStrength(ledger.year, club, ledger.members);
    gap = (strength(season.club) - strength(last.opp)) / 7;
  } else {
    const opponent = clubs.find(c => c.name === last.opp);
    if (!opponent || cupAssociation(opponent.country, opponent.league, season.year) !== status.association) return null;
    gap = opponent.tier - season.clubTier;
  }
  const identity = JSON.stringify([ledger.edition, held.checkpoint, input.seedKey, status.name, last.opp]);
  const fixture = 'domestic-' + Math.floor(keyedRng(identity)() * 0x100000000).toString(36);
  const game: DomesticFinal = {
    ...(run.copa && { copa: run.copa.v }),
    v: 1, fixture, club: season.club, year: season.year, cup: status.name, opponent: last.opp, position: career.position,
    gap: clamp(gap, -3, 3), goalShare: ledger.player.goalShare,
    assistShare: ledger.player.assistShare, calls: [],
  };
  // Freeze the draw and earlier ties at kickoff. There is no saved
  // final score until the player completes this new match.
  const previous = beforeFinal(run);
  return simulateDomesticFinal(game) ? { game, previous, association: status.association } : null;
}

export function domesticFinalView(career: CareerState, clubs: ClubData[]) {
  const session = heldCareerPlayedLeague(career);
  const held = session?.held;
  if (!held) return null;
  if (held.cupLive) {
    const live = simulateDomesticFinal(held.cupLive.game);
    return live ? { kind: 'playing' as const, ...live.view } : null;
  }
  const opening = openDomesticFinal(career, held, clubs);
  const date = session?.copa?.next?.date;
  return opening ? { kind: 'offer' as const, cup: opening.game.cup, fixture: opening.game.fixture,
    ...(opening.game.copa && { copa: { year: opening.game.year, date: date ? copaDayText(date) : copaFinalDate(opening.game.year), opponent: opening.game.opponent } }) } : null;
}

function holdDomesticFinal(prev: CareerState, held: PendingCareerPlayedLeague, cupLive: NonNullable<PendingCareerPlayedLeague['cupLive']>) {
  const next = { ...held, cupLive };
  return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
}

function canStartSurvival(career: CareerState, held: PendingCareerPlayedLeague) {
  const { ledger, season } = held;
  const german = ledger.league === 'Bundesliga' && ledger.year >= 2008 && ledger.year < 2026;
  const place = german ? 16 : ledger.frenchPlayoff ? frenchPlayoffSeason(ledger.year)?.place : undefined;
  return !!place && !held.cupLive && !held.augustRound && !held.europeanLive
    && !season.injury && !season.injuryWeeks && !career.pendingRehab && ledger.player.position === career.position
    && (career.pendingSuspensionMatches ?? 0) <= (season.suspensionMatches ?? 0)
    && ledger.rounds.some(row => row.appearance) && playedLeagueFinalOrder(ledger)?.[place - 1] === ledger.club;
}

function holdSurvival(prev: CareerState, held: PendingCareerPlayedLeague, survivalLive: SurvivalRun) {
  const next = { ...held, survivalLive };
  return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
}

export function survivalMatchView(career: CareerState) {
  if (!career.pendingPlayedLeague?.survivalLive) return null;
  const session = heldCareerPlayedLeague(career);
  if (!session?.held.survivalLive || (session.datedCup?.view?.due && !session.firstLegDue)) return null;
  const view = replaySurvival(session.held.ledger, session.held.survivalLive)?.view;
  if (view && session.firstLegDue) view.playoff.cupNext = true;
  return view ?? null;
}

export function pokalMatchView(career: CareerState) {
  if (!career.pendingPlayedLeague?.pokal) return null;
  const session = heldCareerPlayedLeague(career);
  return session?.qualifier?.due ? null : session?.cup?.view ?? null;
}

// A dated, interactive season can leave the first answer open until
// the player starts the first league match in or after the autumn break.
// The deadline uses the season already in progress, not the next age.
function leagueDuty(career: CareerState, view: NonNullable<ReturnType<typeof playedLeagueView>>): LeagueDuty | undefined {
  if (!career.nationality || career.intStats?.isRetired || view.year !== 2026 || view.league !== 'Premier League'
    || !career.pendingPlayedLeague) return;
  const { ledger, season } = career.pendingPlayedLeague;
  if (!ledger.book && career.nationsLeagueCalendar !== 1) return;
  if (!ledger.book) schedulePremierDuty(view);
  const windows = leagueDutyWindows(view);
  if (!windows.length) return;
  const duty: LeagueDuty = { windows, nation: career.nationality };
  if (beforeSeniorDebut(career, career.age)) {
    const deadline = windows[0].before.round + 1;
    const fixture = view.state === 'playing' && !view.live && view.nextOwn && view.nextOwn.round <= deadline
      ? view.nextOwn.id : undefined;
    duty.answer = { deadline, fixture, lastChance: career.age === 33,
      deferred: deferredSeniorSeason(career, view.year, career.age) };
  }
  const recovery = career.nationsLeagueRecovery === 1 && career.nationsLeagueCalendar === 1;
  if (recovery && duty.answer && view.roundsPlayed < windows[0].before.round) {
    duty.nextDecision = windows[0].before.round;
  }
  if (!duty.answer?.deferred) {
    const floor = career.internationalCareer ? undefined : internationalCallUpFloor(career);
    const calls = seniorInvitations(career, season, windows, view.totalRounds, floor);
    for (const period of windows) {
      const call = calls.find(c => c.start === isoDate(period.start));
      if (!call) continue;
      if (view.roundsPlayed < period.before.round) {
        if (recovery && call.role) duty.nextDecision ??= period.before.round;
        continue;
      }
      const fixture = call.role && view.state === 'playing' && !view.live && view.nextOwn?.round === period.before.round + 1
        ? view.nextOwn.id : undefined;
      period.invitation = { ...call, fixture };
      const report = ledger.dutyReturns?.find(r => r.round === period.after.round);
      if (report) period.recovery = report;
      if (recovery && fixture && !call.declined) {
        const dates = nationsLeagueSchedule(view.year, career.nationality)
          .filter(g => g.day >= call.start && g.day <= call.end && !call.conflicts[g.day]).map(g => g.day);
        period.forecast = dutyRecovery(ledger, {
          nation: career.nationality, clubCountry: season.clubCountry, round: period.after.round, dates,
          minutesPerGame: Math.round(90 * internationalShareOfMatch(playerFormOf(career), call.role)),
        });
      }
      if (call.role && !call.declined && view.roundsPlayed >= period.after.round) {
        period.invitation.appearances = nationsLeagueBreakApps(nationalSeed(career, season.year), career.nationality, season.year, call);
      }
    }
  }
  return duty;
}

export function readPendingPlayedLeague(career: CareerState) {
  const session = heldCareerPlayedLeague(career);
  if (!session) return null;
  const { held, cup } = session;
  const view = playedLeagueView(held.ledger, session.datedCup?.board[3]?.[0]?.teams);
  const opening = held.pokal?.opening;
  if (view) {
    const duty = leagueDuty(career, view);
    if (duty) view.duty = duty;
  }
  if (view && session.copa) view.copa = session.copa;
  if (view && session.datedCup) {
    view.coppa = session.datedCup.board;
    const next = session.datedCup.view;
    if (next) {
      // Another tie can finish weeks later. Keep the future opponent
      // and even the fixture ID private until that result is known.
      const drawn = view.coppa.flat().some(t => t.teams.includes(view.club) && t.teams.includes(next.day.opponent));
      if (drawn || next.due) view.coppaMatch = session.firstLegDue ? { ...next, due: false } : next;
      else view.coppaWaiting = next.day.round;
    }
  } else if (view && career.historicalCoppa === 1 && held.ledger.italianCalendar) {
    const last = view.rounds[view.roundsPlayed - 1]?.matches.find(g => g.home === view.club || g.away === view.club);
    const board = coppaBoard(held.ledger, last?.date ?? '');
    if (board) view.coppa = board;
  }
  if (view && opening && view.roundsPlayed < opening.afterLeague) view.upcomingPokal = { ...opening };
  else if (view && cup?.upcoming) view.upcomingPokal = cup.upcoming;
  if (view && session.qualifier) {
    const { path, leg, day, afterLeague, due, review, fixture } = session.qualifier;
    view.qualifier = { path, leg, day, afterLeague, due, review, fixture };
  }
  if (view?.groupWindows && opening && inSeasonEurope(career, held.ledger)) {
    // A domestic tie can be the first of two games between league
    // matchdays. Leave the later result out until the player confirms.
    const pendingDay = cup?.view ? cup.nextDay : undefined;
    const snapshot: GroupSnapshot = {
      through: view.groupWindows.filter(g => g.afterLeague <= view.roundsPlayed
        && (!pendingDay || g.day < pendingDay)).length, results: [],
    };
    const campaign = playedEuropeanCampaign(career, held, held.ledger, snapshot);
    view.europeanProgress = europeanProgress(held.ledger, opening, seasonCampaign(campaign, held.season), snapshot, pendingDay, held.augustRound);
    if (snapshot.through === 8 && usesTiePlans(career, held.ledger) && view.europeanProgress
      && !cup?.view && !held.ledger.pending && !held.ledger.inPlay) {
      view.nextTiePlan = nextTiePlan(held.ledger, view.europeanProgress);
    }
    const final = view.europeanProgress?.bracket?.at(-1);
    if (held.ledger.year === 2019 && usesEuropeanFinal(career, held.ledger) && view.state === 'finished'
      && !cup?.view && cup?.run?.pokal && !held.survivalLive && !held.europeanLive && !held.cupLive
      && final && !view.europeanProgress?.out && playedLeagueFinalOrder(held.ledger)) {
      const stage = ([1, 2, 3, undefined] as const)[held.augustRound ?? 0];
      if (stage && final.round === ['R16', 'QF', 'SF'][stage - 1])
        view.augustRestart = { fixture: held.ledger.edition + '|august|' + stage, stage };
    }
    if (final?.round === 'Final' && final.venue && view.state === 'finished' && !cup?.view && cup?.run?.pokal
      && (held.ledger.year !== 2019 || held.augustRound === 3)
      && usesEuropeanFinal(career, held.ledger) && !held.cupLive && !held.survivalLive
      && held.baseline.pokalInjuryStart !== undefined && !held.season.injury && !held.season.injuryWeeks && !career.pendingRehab
      && (career.pendingSuspensionMatches ?? 0) <= (held.season.suspensionMatches ?? 0)
      && held.ledger.player.position === career.position && playedLeagueFinalOrder(held.ledger)) {
      const last = campaign.matches.at(-1);
      const tie = final.ties[0];
      const game = last?.round === 'Final' && tie && (tie.home === held.ledger.club || tie.away === held.ledger.club)
        && europeanKickoff(held.ledger, europeanFinalField(held.ledger, campaign.firstStage), last.opponent);
      if (game) {
        if (held.europeanLive) {
          const saved = held.europeanLive;
          if (saved.fixture !== game.fixture || saved.opponent !== game.opponent || saved.club !== game.club
            || saved.position !== game.position || saved.year !== game.year || saved.gap !== game.gap
            || saved.goalShare !== game.goalShare || saved.assistShare !== game.assistShare) return null;
        }
        view.europeanFinal = { game: held.europeanLive ?? game, started: !!held.europeanLive,
          date: final.dates[0], venue: final.venue };
      }
    }
    const window = view.groupWindows[snapshot.through];
    if (window && view.europeanProgress && (germanGroupDrawYear(held.ledger) || usesPhasePlans(career, held.ledger))
      && !session.qualifier?.due
      && !cup?.view && !held.ledger.pending && !held.ledger.inPlay && window.afterLeague > view.roundsPlayed) {
      const call = held.ledger.groupPlans?.find(p => p.game === window.game)?.call;
      view.nextGroupPlan = { game: window.game, fixture: held.ledger.edition + '|group|' + window.day, call };
    }
  }
  if (held.augustRound && !view?.europeanProgress?.bracket?.some(stage =>
    stage.round === ['R16', 'QF', 'SF'][held.augustRound! - 1]
    && stage.ties.some(tie => (tie.home === held.ledger.club || tie.away === held.ledger.club) && tie.winner))) return null;
  if (held.europeanLive && !view?.europeanFinal) return null;
  // A cup screen can show a completed first leg, never a future verdict.
  if (view?.frenchPlayoff && view.coppaMatch?.due) {
    const season = frenchPlayoffDates(view.year, view.frenchPlayoffMoved);
    if ((view.year === 2016 || view.year === 2024) && season && view.ownPlace === season.place) {
      const { first, leg1 } = view.frenchPlayoff;
      const score = held.survivalLive && replaySurvival(held.ledger, held.survivalLive)?.view.playoff.firstLeg;
      view.betweenLegs = { opponent: first, firstLeg: score ?? [leg1[1], leg1[0]], returnDate: season.home, simulated: !score };
    }
    delete view.frenchPlayoff;
  }
  if (view?.frenchPlayoff && !held.simulateBarrage && view.ownPlace === frenchPlayoffSeason(view.year)?.place && canStartSurvival(career, held)) {
    if (!held.survivalLive) view.survivalOffer = { fixture: survivalKickoff(held.ledger).fixture, opponent: view.frenchPlayoff.first,
      ...(session.firstLegDue && { cupDate: view.coppaMatch?.day.date }) };
    delete view.frenchPlayoff;
  }
  if (view?.germanPlayoff && view.ownPlace === 16 && canStartSurvival(career, held)) {
    if (!held.survivalLive && !held.europeanLive) view.survivalOffer = { fixture: survivalKickoff(held.ledger).fixture, opponent: view.germanPlayoff.second };
    delete view.germanPlayoff;
  }
  return view;
}

export { readCareerPlayedLeague };

export type PlayedCareerAction =
  | { kind: 'senior-availability'; fixture: string; deferred: boolean }
  | { kind: 'senior-invitation'; fixture: string; start: string; decline: boolean }
  | { kind: 'sim-barrage'; fixture: string }
  | { kind: 'coppa'; action: CoppaAction }
  | { kind: 'copa-leg'; action: DomesticAction }
  | { kind: 'copa-suspend'; fixture: string }
  | { kind: 'copa-leave'; fixture: string }
  | { kind: 'copa-resume'; fixture: string }
  | { kind: 'copa-sim'; fixture: string }
  | { kind: 'copa-continue'; fixture: string }
  | { kind: 'qualifier'; fixture: string; call: PathCall }
  | { kind: 'qualifier-continue'; fixture: string }
  | { kind: 'group-plan'; fixture: string; call: PathCall }
  | { kind: 'tie-plan'; fixture: string; call: PathCall }
  | { kind: 'august-restart'; fixture: string }
  | { kind: 'european-final'; action: DomesticAction }
  | PokalAction | PlayoffAction | DomesticAction | LiveMatchAction | { kind: 'round' } | { kind: 'next-decision' } | { kind: 'goal'; id: string; choice: PlayedLeagueGoalChoice }
  | { kind: 'prepare'; choice: PlayerPreparationChoice }
  | { kind: 'preparation-decision'; id: string; choice: PlayedLeaguePreparationChoice }
  | { kind: 'defense'; id: string; choice: PlayedLeagueDefenseChoice }
  | { kind: 'tiebreak'; id: string } | { kind: 'finish' };

type CurrentPokal = ReturnType<typeof currentPokal>;

// Use the same club and season when validating the play-off and filing the result.
function seasonCampaign(run: UCLResult, season: SeasonRecord): UCLResult {
  return { ...run, seasonYear: season.year, club: season.club };
}

function playedEuropeanCampaign(career: CareerState, held: PendingCareerPlayedLeague, ledger: PlayedLeague,
  snapshot?: GroupSnapshot) {
  const team = held.qualifier ? { ...career, qualifyingPath: held.qualifier.path } : career;
  return simulateUCL(team, { ...held.season, playedLeague: ledger }, snapshot);
}

function europeanMove(career: CareerState, held: PendingCareerPlayedLeague, ledger: PlayedLeague, cup: CurrentPokal): true | undefined {
  if (ledger.year < 2015 || !inSeasonEurope(career, ledger) || ledger.rounds.length < 24) return;
  const conflict = europeanConflict(ledger.year, bundesligaCalendar(ledger)?.archivedClub ?? '');
  if (!conflict || ledger.rounds.length < conflict.after) return;
  if (conflict.cupOpponent && cup?.quarterFinalOpponent !== conflict.cupOpponent) return;
  if (conflict.previousLeg && cup?.nextDay && cup.nextDay < conflict.previousLeg) return;
  const campaign = playedEuropeanCampaign(career, held, ledger);
  if (campaign.matches.some(m => m.round === conflict.round)) return true;
}

function applyCupMoves(ledger: PlayedLeague, cup: CurrentPokal, career: CareerState, held: PendingCareerPlayedLeague): PlayedLeague {
  const germanCupMoves = cup?.movesAt(ledger.rounds.length);
  if (germanCupMoves && germanCupMoves !== ledger.germanCupMoves) ledger = { ...ledger, germanCupMoves };
  if (!ledger.germanEuropeanMove && europeanMove(career, held, ledger, cup)) return { ...ledger, germanEuropeanMove: true };
  return ledger;
}

// Resolve duty at the same boundary for a live kickoff, one simulated
// matchday and a jump. A failed or stale action must not record a trip.
function prepareReturn(career: CareerState, held: PendingCareerPlayedLeague, jumping: boolean) {
  const { ledger, season } = held;
  if (career.nationsLeagueRecovery !== 1 || career.nationsLeagueCalendar !== 1
    || ledger.year !== 2026 || ledger.league !== 'Premier League' || ledger.pending || ledger.inPlay
    || (!jumping && !returnRounds.includes(ledger.rounds.length + 1))) return { ledger };
  const view = playedLeagueView(ledger);
  const duty = view && leagueDuty(career, view);
  if (!duty) return { ledger };
  const stop = duty.nextDecision;
  const period = duty.windows.find(w => w.after.round === ledger.rounds.length + 1);
  const call = period?.invitation;
  if (!call?.role || call.declined) return { ledger, stop };
  const dates = nationsLeagueBreakApps(nationalSeed(career, season.year), career.nationality, season.year, call);
  if (!dates.length) return { ledger, stop };
  return { stop, ledger: recordDutyReturn(ledger, {
    round: ledger.rounds.length + 1, nation: career.nationality, clubCountry: season.clubCountry, dates,
    minutesPerGame: Math.round(90 * internationalShareOfMatch(playerFormOf(career), call.role)),
  }) };
}

function playToLeagueDecision(career: CareerState, held: PendingCareerPlayedLeague, cup: CurrentPokal, nextCup?: number): PlayedLeague {
  const { ledger } = held;
  if (ledger.preparation && ledger.rounds.length < PLAYER_PREPARATION_ROUNDS) return advancePlayedLeague(ledger);
  // A jump may reach one European date. Stop there so the player can
  // see that table and decide on the next opponent before its score is known.
  const nextEurope = usesPhasePlans(career, ledger)
    ? bundesligaCalendar(ledger)?.groups?.find(g => g.afterLeague > ledger.rounds.length) : undefined;
  let nextStop = nextEurope?.afterLeague;
  if (!nextEurope && usesTiePlans(career, ledger) && held.pokal) {
    const progress = readPendingPlayedLeague(career)?.europeanProgress;
    const next = progress?.games.find(g => !g.score);
    if (next && !progress?.out && next.round !== 'Final') {
      // A seed has to wait for both play-off legs before it can plan for its opponent.
      const calendar = bundesligaCalendar(ledger);
      const waiting = progress?.bracket?.length === 1 && progress.bracket[0].ties.some(t => t.nextSeed === ledger.club);
      nextStop = waiting && calendar
        ? germanKnockoutWindow(held.pokal.opening, 'Play-off, leg 2', calendar.archivedClub)?.after : next.after;
      if (nextStop !== undefined && nextStop <= ledger.rounds.length) nextStop = undefined;
    }
  }
  const rounds = Math.min(nextCup ?? ledger.player.appearances.length, nextStop ?? Infinity);
  let current = ledger;
  const discipline = leagueCardPlan(ledger);
  while (!current.pending && current.rounds.length < rounds) {
    const next = advancePlayedLeague(current);
    if (next === current) break;
    current = applyCupMoves(next, cup, career, held);
    const match = discipline?.[current.rounds.length - 1];
    if (match?.ban || match?.report.suspended || (ledger.transferredBan && current.rounds.length === 1)) break;
  }
  return current;
}

function settleCopaDay(prev: CareerState, held: PendingCareerPlayedLeague, copa: CopaProgress) {
  const next = { ...held, copa };
  delete next.cupLive;
  return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
}

export function advanceCareerPlayedLeague(prev: CareerState, clubs: ClubData[], action: PlayedCareerAction): CareerState {
  const session = heldCareerPlayedLeague(prev);
  if (!session) return prev;
  const { held, cup, qualifier, copa, datedCup, firstLegDue } = session;
  if (action.kind === 'senior-invitation') {
    if (typeof action.decline !== 'boolean' || held.ledger.inPlay || held.ledger.pending || !action.fixture) return prev;
    const view = playedLeagueView(held.ledger);
    const offer = view && leagueDuty(prev, view)?.windows.find(w => w.invitation?.fixture === action.fixture)?.invitation;
    if (!offer?.role || offer.start !== action.start || offer.declined === action.decline) return prev;
    const season = { ...held.season };
    const answers = Array.isArray(season.declinedBreaks) ? season.declinedBreaks : [];
    const dates = answers.filter(d => d !== offer.start);
    if (action.decline) dates.push(offer.start);
    if (dates.length) season.declinedBreaks = dates;
    else delete season.declinedBreaks;
    const next = { ...held, season };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (action.kind === 'senior-availability') {
    if (typeof action.deferred !== 'boolean' || held.ledger.inPlay || held.ledger.pending) return prev;
    const view = playedLeagueView(held.ledger);
    const answer = view && leagueDuty(prev, view)?.answer;
    if (!answer?.fixture || action.fixture !== answer.fixture || answer.deferred === action.deferred) return prev;
    return withSeniorPlan(prev, held.ledger.year, prev.age, action.deferred);
  }
  if (action.kind === 'sim-barrage') {
    if (!firstLegDue || held.survivalLive || action.fixture !== survivalKickoff(held.ledger).fixture) return prev;
    const next = { ...held, simulateBarrage: true as const };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (firstLegDue && action.kind !== 'french-playoff') return prev;
  if (action.kind === 'coppa') {
    if (!held.coppa || !datedCup?.view?.due) return prev;
    const coppa = updateCoppa(held.coppa, datedCup.view, action.action, datedCup.ready);
    if (!coppa || !coppaSession(held.ledger, coppa)) return prev;
    const next = { ...held, coppa };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if ((datedCup?.view?.due && !firstLegDue) || (datedCup && !datedCup.run && action.kind === 'finish')) return prev;
  const progress = held.copa;
  if (action.kind === 'copa-leave' || action.kind === 'copa-resume') {
    const pause = progress?.suspended;
    if (!pause || !progress || !copa?.due || progress.active || action.fixture !== pause.fixture) return prev;
    if (action.kind === 'copa-leave') {
      if (!pause.notice) return prev;
      const suspended = { ...pause };
      delete suspended.notice;
      return settleCopaDay(prev, held, { ...progress, suspended });
    }
    if (pause.notice) return prev;
    if (pause.played) return settleCopaDay(prev, held, { ...progress, active: pause.played });
    // A simulated match stays simulated. It settles once, on the restart date.
  }
  if (action.kind === 'copa-leg' || action.kind === 'copa-suspend' || action.kind === 'copa-resume'
    || (action.kind === 'copa-sim' && hasCopaMatch(held.ledger.year, progress))) {
    if (!progress?.sheets || !copa?.due || !copa.next || copa.review || held.cupLive || !hasCopaMatch(held.ledger.year, progress)) return prev;
    const { fixture } = copa.next;
    const { active } = progress;
    const command = action.kind === 'copa-leg' ? action.action : action;
    if (command.kind !== 'cup-call' && command.fixture !== fixture) return prev;
    if (progress.suspended && !active && command.kind !== 'copa-resume') return prev;
    if (command.kind === 'copa-suspend' || (command.kind === 'copa-sim' && copa.next.interruption)) {
      if (progress.suspended || (command.kind === 'copa-suspend' ? !copa.live?.playoff.interruptAt : !!active)) return prev;
      const next = { ...progress };
      delete next.active;
      return settleCopaDay(prev, held, { ...next, suspended: { fixture, notice: true, ...(active && { played: active }) } });
    }
    if (copa.live?.playoff.interruptAt) return prev;
    if (command.kind === 'cup-start') {
      if (active || !copa.canPlayLeg) return prev;
      return settleCopaDay(prev, held, { ...progress, active: { fixture, calls: [] } });
    }
    const sim = command.kind === 'copa-sim' || command.kind === 'copa-resume';
    if (sim ? !!active : !active || !copa.live) return prev;
    if (command.kind !== 'cup-confirm' && !sim) {
      if (!active || !copa.live) return prev;
      const changed = changeCopaLeg(active, copa.live, command);
      return changed ? settleCopaDay(prev, held, { ...progress, active: changed }) : prev;
    }
    const run = playedCupDraw(prev, held.ledger, { ...clubCupInput(held.season, prev, []), recordMoments: false }, progress);
    const sheet = run && copaLegDay(held.ledger, run, fixture, progress)?.sheet;
    if (!sheet) return prev;
    const early = progress.done < copaOpeningDays(held.ledger.year);
    return settleCopaDay(prev, held, { v: 1, done: progress.done + 1, review: true,
      ...(progress.opening && { opening: early ? [...progress.opening, sheet] : progress.opening }),
      sheets: early ? progress.sheets : [...progress.sheets, sheet] });
  }
  if (action.kind === 'copa-sim' || action.kind === 'copa-continue') {
    if (!copa?.due || held.cupLive || !held.copa) return prev;
    if (action.kind === 'copa-sim') {
      if (copa.review || action.fixture !== copa.next?.fixture) return prev;
      return settleCopaDay(prev, held, { ...held.copa, done: held.copa.done + 1, review: true });
    }
    if (!copa.review || action.fixture !== copa.done.at(-1)?.fixture) return prev;
    const next = { ...held.copa };
    delete next.review;
    return settleCopaDay(prev, held, next);
  }
  if (copa?.due && (!finalDue(copa) || !action.kind.startsWith('cup-'))) return prev;
  if (action.kind === 'qualifier' || action.kind === 'qualifier-continue') {
    if (!qualifier?.due || qualifier.fixture !== action.fixture) return prev;
    const { path, review } = qualifier;
    if (action.kind === 'qualifier-continue' ? !review : review) return prev;
    const played = action.kind === 'qualifier' ? callLeaguePath(path, path.calls.length, action.call) : path;
    if (!played) return prev;
    const ledger = held.ledger;
    const resolved = ledger.germanGroupStatus === 'qualifying' && played.calls.length === 2;
    const advanced = resolved && leaguePathView(played).through;
    const next = { ...held, qualifier: { path: played, ...(action.kind === 'qualifier' && { review: true as const }) },
      ...(resolved && { ledger: { ...ledger, germanGroupStatus: advanced ? 'groups' as const : 'out' as const,
        ...(advanced && hasFullGermanGroups(prev, ledger.year) && { germanGroupDraw: 1 as const }) } }) };
    // A 2008 entrant can have four or five games before the second round.
    // Resolve that slot with the second leg, before the September weekend.
    if (resolved && ledger.year === 2008 && next.pokal) {
      const opening = germanCupOpening(prev, next.ledger, held.season);
      if (!opening) return prev;
      next.pokal = { ...next.pokal, opening };
    }
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (qualifier?.due) return prev;
  if (action.kind === 'pokal') {
    if (!cup?.view || held.survivalLive) return prev;
    const pokal = cup.advance(action);
    if (!pokal) return prev;
    const next = { ...held, pokal };
    const updated = currentPokal(next);
    if (!updated) return prev;
    next.ledger = applyCupMoves(next.ledger, updated, prev, next);
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (cup?.view) return prev;
  if (action.kind === 'august-restart') {
    const offer = readPendingPlayedLeague(prev)?.augustRestart;
    if (!offer || action.fixture !== offer.fixture) return prev;
    const next = { ...held, augustRound: offer.stage };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (action.kind === 'european-final') {
    const offer = readPendingPlayedLeague(prev)?.europeanFinal;
    const step = action.action;
    if (!offer) return prev;
    if (step.kind === 'cup-confirm') {
      if (!offer.started || offer.game.fixture !== step.fixture || !simulateNeutralFinal(offer.game, 'ucl')?.result) return prev;
    } else {
      const game = offer.started ? changeNeutralFinal(offer.game, step, 'ucl')
        : step.kind === 'cup-start' && step.fixture === offer.game.fixture ? offer.game : null;
      if (!game) return prev;
      const next = { ...held, europeanLive: game };
      return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
    }
  } else if (held.europeanLive) return prev;
  if (action.kind === 'tie-plan') {
    const offer = readPendingPlayedLeague(prev)?.nextTiePlan;
    if (!offer || offer.call || offer.fixture !== action.fixture || !validCall(action.call)) return prev;
    const { round, leg, opponent, home } = offer;
    const tiePlans = [...(held.ledger.tiePlans ?? []), { round, leg, opponent, home, call: action.call }];
    const ledger = { ...held.ledger, tiePlans, tiePlanSeal: tiePlanSeal(held.ledger.edition, tiePlans) };
    const next = { ...held, ledger };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  if (action.kind === 'group-plan') {
    const offer = readPendingPlayedLeague(prev)?.nextGroupPlan;
    if (!offer || offer.call || offer.fixture !== action.fixture || !validCall(action.call)) return prev;
    const groupPlans = [...(held.ledger.groupPlans ?? []), { game: offer.game, call: action.call }];
    const ledger = { ...held.ledger, groupPlans, groupPlanSeal: groupPlanSeal(held.ledger.edition, groupPlans) };
    const next = { ...held, ledger };
    return { ...prev, pendingPlayedLeague: { ...next, checkpoint: playedLeagueCheckpoint(prev, next) } };
  }
  const survival = held.survivalLive;
  const played = survival && replaySurvival(held.ledger, survival);
  if (action.kind === 'german-playoff' || action.kind === 'french-playoff') {
    if ((action.kind === 'french-playoff') !== !!held.ledger.frenchPlayoff) return prev;
    const step = action.action;
    if (!survival) {
      if (held.simulateBarrage || step.kind !== 'cup-start' || !canStartSurvival(prev, held)) return prev;
      const start = survivalKickoff(held.ledger);
      if (step.fixture !== start.fixture || !replaySurvival(held.ledger, start)) return prev;
      return holdSurvival(prev, held, start);
    }
    if (!played?.result) {
      const next = changeSurvival(held.ledger, survival, step);
      return next ? holdSurvival(prev, held, next) : prev;
    }
    if (step.kind !== 'cup-confirm' || step.fixture !== played.view.match.fixture) return prev;
  } else if (survival) return prev;
  if (action.kind === 'cup-start') {
    const opening = openDomesticFinal(prev, held, clubs);
    if (!opening || opening.game.fixture !== action.fixture) return prev;
    return holdDomesticFinal(prev, held, opening);
  }
  const live = held.cupLive;
  if (action.kind === 'cup-call' || action.kind === 'cup-extra' || action.kind === 'cup-kick') {
    if (!live) return prev;
    const next = changeDomesticFinal(live.game, action);
    return next ? holdDomesticFinal(prev, held, { ...live, game: next }) : prev;
  }
  const playedFinal = live?.game ?? held.copa?.final;
  const result = playedFinal && simulateDomesticFinal(playedFinal)?.result;
  if (action.kind === 'cup-confirm') {
    if (!result || !live || live.game.fixture !== action.fixture) return prev;
    if (held.copa) return settleCopaDay(prev, held, {
      ...held.copa, done: held.copa.done + 1, review: true, final: live.game,
    });
  } else if (live) return prev;
  else if (action.kind !== 'finish' && action.kind !== 'german-playoff' && action.kind !== 'french-playoff' && action.kind !== 'european-final') {
    let next: PlayedLeague;
    const { ledger, stop } = action.kind === 'kickoff' || action.kind === 'round' || action.kind === 'next-decision'
      ? prepareReturn(prev, held, action.kind === 'next-decision') : { ledger: held.ledger };
    switch (action.kind) {
      case 'kickoff': case 'match-call': case 'whistle': next = playLeagueMinutes(ledger, action); break;
      case 'round': next = advancePlayedLeague(ledger); break;
      case 'next-decision': next = playToLeagueDecision(prev, { ...held, ledger }, cup, Math.min(stop ?? Infinity, datedCup?.view?.day.afterLeague ?? Infinity, cup?.next ?? Infinity, copa?.next?.afterLeague ?? Infinity, qualifier?.afterLeague ?? Infinity, held.ledger.player.appearances.length)); break;
      case 'prepare': next = preparePlayedLeagueMatch(held.ledger, action.choice); break;
      case 'preparation-decision': next = resolvePlayedLeaguePreparation(held.ledger, action.id, action.choice); break;
      case 'goal': next = resolvePlayedLeagueGoal(held.ledger, action.id, action.choice); break;
      case 'defense': next = resolvePlayedLeagueDefense(held.ledger, action.id, action.choice); break;
      case 'tiebreak': next = settlePlayedLeagueTiebreak(held.ledger, action.id); break;
    }
    if (next === ledger) return prev;
    const updated = { ...held, ledger: applyCupMoves(next, cup, prev, held) };
    if (updated.ledger.dutySeal !== held.ledger.dutySeal
      || updated.ledger.germanCupMoves !== held.ledger.germanCupMoves
      || updated.ledger.germanEuropeanMove !== held.ledger.germanEuropeanMove) updated.checkpoint = playedLeagueCheckpoint(prev, updated);
    return { ...prev, pendingPlayedLeague: updated };
  }
  const order = playedLeagueFinalOrder(held.ledger);
  if (!order) return prev;
  const place = playedLeagueStandings(held.ledger).find(row => row.club === held.season.club)?.place;
  const stats = playedLeagueStats(held.ledger);
  if (place === undefined || !stats) return prev;
  const s = JSON.parse(JSON.stringify(prev)) as CareerState;
  const { season, cupReview, moraleAtPress: openingMorale } = s.pendingPlayedLeague!;
  delete s.pendingPlayedLeague;
  s.phase = 'playing';
  s.playedLeagueCareer = true;
  if (held.qualifier) {
    const path = held.qualifier.path;
    const expected = clubCupEntry(s, held.ledger.year, currentCupClub(s)).path;
    if (!expected || path.calls.length !== 2 || !validLeaguePath(path, expected)) return prev;
    s.qualifyingPath = path;
  }
  MORALE_AT_PRESS.set(s, openingMorale);
  if (cup) {
    if (!cup.run?.pokal) return prev;
    season.cupRun = cup.run;
    season.domesticCup = cup.run.pokal.champion === season.club;
  }
  season.playedLeague = held.ledger;
  if (held.europeanLive) season.playedEuropeanFinal = held.europeanLive;
  if (held.ledger.italianModelSeal) season.playedItalianModelSeal = held.ledger.italianModelSeal;
  if (held.ledger.frenchModelSeal) season.playedFrenchModelSeal = held.ledger.frenchModelSeal;
  if (held.ledger.germanModelSeal) season.playedGermanModelSeal = held.ledger.germanModelSeal;
  if (held.ledger.spanishShotsSeal) season.playedSpanishShotsSeal = held.ledger.spanishShotsSeal;
  if (held.ledger.spanishDisciplineSeal || held.ledger.italianDisciplineSeal) {
    const last = leagueCardPlan(held.ledger)!.at(-1)!;
    if (held.ledger.league === 'La Liga' || held.ledger.league === 'Serie A') {
      // Only the player's recorded bookings count. Keep the opening
      // projection in the checkpoint until play has actually finished.
      season.yellowCards = last.after.yellowCards;
      season.redCards = last.after.redCards;
    }
    if (last.after.suspensions) season.leagueSuspensions = last.after.suspensions;
    if (held.ledger.italianDisciplineSeal) {
      season.playedItalianDisciplineSeal = held.ledger.italianDisciplineSeal;
      if (last.ban && last.ban !== 'five-yellows') s.pendingItalianBan = last.ban;
      else delete s.pendingItalianBan;
    } else {
      season.playedSpanishDisciplineSeal = held.ledger.spanishDisciplineSeal;
      if (last.ban === 'red' || last.ban === 'second-yellow') s.pendingSpanishDismissal = last.ban;
      else delete s.pendingSpanishDismissal;
    }
  }
  if (held.ledger.strengthSeal) season.playedLeagueStrengthSeal = held.ledger.strengthSeal;
  season.leagueSize = order.length;
  season.leagueFinish = place;
  season.leagueTitle = place === 1;
  season.leagueApps = stats.apps;
  Object.assign(season, leaguePlayerTotals(s, held, stats, result?.mark));
  const playoff = survival && played?.result ? {
    ...leaguePlayerTotals(s, held, stats, undefined, played.result.totals),
    playedLeague: isFrenchRun(survival)
      ? { ...held.ledger, frenchSurvival: survival, frenchSurvivalSeal: survivalSeal(held.ledger, survival) }
      : { ...held.ledger, germanSurvival: survival, germanSurvivalSeal: survivalSeal(held.ledger, survival) },
  } : undefined;
  if (playoff) {
    // The European result has not been attached to the annual record
    // yet. Validate this table against the very same in-season draw.
    const clubCupRun = inSeasonEurope(prev, held.ledger)
      ? seasonCampaign(playedEuropeanCampaign(prev, held, held.ledger), season) : season.clubCupRun;
    if (!readCareerPlayedLeague({ ...season, ...playoff, clubCupRun })) return prev;
  }
  if (playedFinal && result) {
    const game = playedFinal;
    // A spring final is already settled when the last league game ends.
    // Rebuild the earlier rounds from the opening seed and count its mark once.
    const route = !live && playedCupDraw(s, held.ledger, clubCupInput(season, s, clubs), held.copa);
    const previous = live?.previous ?? (route && route.moments && beforeFinal(route));
    if (!previous || !previous.moments || !Array.isArray(previous.moments.ties) || !Array.isArray(previous.stages)
      || (live && live.association !== seasonCupAssociation(season, s))) return prev;
    season.domesticCup = result.won;
    season.playedDomesticFinal = game;
    season.cupRun = {
      ...previous, final: result.final,
      stages: [...previous.stages, { stage: 'F', opp: game.opponent, won: result.won }],
      moments: { ...previous.moments, ties: [...previous.moments.ties, result.game] },
    };
    if (!readDomesticFinal(season)) return prev;
  } else if (datedCup || (s.historicalCoppa === 1 && held.ledger.italianCalendar)) {
    const run = datedCup ? datedCup.run : drawCoppa(held.ledger);
    if (run?.coppa) {
      season.domesticCup = run.coppa.champion === season.club;
      season.cupRun = run;
    }
  } else if (held.ledger.spanishCalendar) {
    // Lock a finalist's opponent before the phone picks a winner. Sim and
    // play must use the same route even if the manager skips the final.
    const run = playedCupDraw(s, held.ledger, { ...clubCupInput(season, s, clubs), spanishCalendar: held.ledger.spanishCalendar }, held.copa);
    if (run?.copa?.v === 2) {
      season.domesticCup = copaChampion(run, season.club) === season.club;
      season.cupRun = run;
    } else if (run?.final) season.cupRun = run;
  }
  const worldClubs = projectLeagueWorldClubs(s, clubs, season.year);
  const results = playedLeagueOwnResults(held.ledger);
  const derbies = seasonDerbies({ club: season.club, league: held.ledger.league, year: season.year, clubs: worldClubs }).map(derby => ({
    ...derby,
    meetings: results.flatMap(fixture => {
      const home = fixture.home === season.club;
      if (clubKeyOf(home ? fixture.away : fixture.home) !== clubKeyOf(derby.rival) || fixture.homeGoals === null || fixture.awayGoals === null) return [];
      const gf = home ? fixture.homeGoals : fixture.awayGoals;
      const ga = home ? fixture.awayGoals : fixture.homeGoals;
      const ownGoals = fixture.goals?.filter(goal => goal.side === (home ? 'home' : 'away')) ?? [];
      return [{ home, gf, ga, played: Boolean(fixture.appearance), goals: ownGoals.filter(goal => goal.credit === 'player').length,
        ...(gf > ga && ownGoals[ga]?.credit === 'player' && { won: true as const }) }];
    }),
  })).filter(derby => derby.meetings.length === 2);
  if (derbies.length) season.derbies = derbies;
  else delete season.derbies;
  recordLeagueWorldSeason(s, clubs, season, order);
  const settled = continueProSeason(s, clubs, worldClubs, season, cupReview, false, playoff,
    held.baseline.pokalInjuryStart !== undefined ? held.baseline : undefined);
  if (held.europeanLive && (!season.pokalPlayer || !readEuropeanFinal(season))) return prev;
  return settled;
}

export function canOfferContinentalFinal(career: CareerState): boolean {
  return career.phase === 'playing' && !career.retired && career.pendingContinentalFinal === undefined
    && !career.pendingRehab && !career.prisonSeasons && (career.matchFixBanned ?? 0) <= 1
    && canEnterEuropeanCup(career, nextShieldYear(career));
}

function continentalFinalSeed(career: CareerState): number {
  return Math.floor(keyedRng(`career-continent-final|${soccerDeckIdentity(career)}|${career.seasons[0]?.year ?? 0}`)() * 0x100000000);
}

function continentalFinalCheckpoint(seed: number, draft: ProSeasonSettlement, campaign: UCLResult): string {
  return Math.floor(keyedRng('continental-final-checkpoint|' + JSON.stringify([seed, draft, campaign]))() * 0x100000000).toString(36);
}

function pendingContinentalFinalSetup(career: CareerState): { held: PendingContinentalFinal; preview: ContinentalFinalPreview } | null {
  const held = career.pendingContinentalFinal;
  if (career.phase !== 'continental_final' || career.retired || held?.version !== 1 || held.campaign?.finalKick !== undefined) return null;
  const { draft, campaign } = held;
  const row = draft?.season;
  if (!row || row.type !== 'playing' || row.injurySevere || row.club !== career.currentClub || row.age !== career.age
    || row.year !== draft.thisYear || row.year !== nextShieldYear(career) || row.clubCupRun !== undefined
    || row.championsLeague !== false || typeof row.leagueTitle !== 'boolean' || typeof row.domesticCup !== 'boolean'
    || ![row.apps, row.goals, row.assists, row.rating, row.clubTier, row.intApps, row.intGoals, row.intAssists].every(Number.isFinite)
    || typeof draft.firstInternationalSeason !== 'boolean' || typeof draft.firstCallUp !== 'boolean'
    || !campaign || !Number.isFinite(campaign.playerGoals) || typeof campaign.isTopScorer !== 'boolean') return null;
  const seed = continentalFinalSeed(career);
  if (held.checkpoint !== continentalFinalCheckpoint(seed, draft, campaign)) return null;
  const preview = previewContinentalFinal(campaign, row.year, row.club, seed);
  return preview ? { held, preview } : null;
}

export function canRecoverPendingContinentalFinal(career: CareerState): boolean {
  return pendingContinentalFinalSetup(career) !== null;
}

export function readPendingContinentalFinal(career: CareerState): ContinentalFinalPreview | null {
  const setup = pendingContinentalFinalSetup(career);
  return setup && setup.held.id === setup.preview.id ? setup.preview : null;
}

export function resolvePendingContinentalFinal(
  prev: CareerState, clubs: ClubData[], id: string | null, choice: ContinentalFinalDirection | 'fast',
): CareerState {
  const setup = pendingContinentalFinalSetup(prev);
  if (!setup || (choice !== 'fast' && !isContinentalFinalDirection(choice))) return prev;
  const visible = setup.held.id === setup.preview.id;
  if (visible ? id !== setup.preview.id : id !== null || choice !== 'fast') return prev;
  // Settlement edits the pending season and several nested records. Work on a separate copy from the saved stop.
  const s = JSON.parse(JSON.stringify(prev)) as CareerState;
  const { draft, campaign } = s.pendingContinentalFinal!;
  const result = choice === 'fast' ? campaign
    : playContinentalFinal(campaign, draft.thisYear, draft.season.club, continentalFinalSeed(s), id!, choice);
  if (!result) return prev;
  s.phase = 'playing';
  delete s.pendingContinentalFinal;
  return settleProSeason(s, clubs, projectLeagueWorldClubs(s, clubs, draft.thisYear), draft, result);
}

export function readContinentalFinalKick(season: SeasonRecord): ContinentalFinalReceipt | null {
  return season?.type === 'playing' && season.clubCupRun && season.championsLeague === (season.clubCupRun.result === 'Winner')
    ? verifiedContinentalFinalKick(season.clubCupRun, season.year, season.club) : null;
}

function playPendingProSeason(s: CareerState, clubs: ClubData[], offerShieldKick = false,
  resumed?: { opening?: CommunityShieldOpeningInput; german?: GermanSupercupOpeningInput; direction: ShieldKickChoice },
  offerContinentalFinal = false, offerPlayedLeague = false): CareerState {
  const shieldYear = nextShieldYear(s);
  if (!resumed) {
    expireStaleCupFirstRotation(s);
    prepareSoccerProgramme(s);
  }
  const worldClubs = resumed ? projectLeagueWorldClubs(s, clubs, shieldYear) : prepareLeagueWorld(s, clubs, shieldYear);
  const shieldEntry = s.extraCupQualification;
  const shieldEntrants = shieldEntry?.status === 'ready' && Array.isArray(shieldEntry.entrants) ? shieldEntry.entrants : [];
  const shieldClubs = adjustClubsForYear(worldClubs, shieldYear);
  const shieldValues = shieldEntrants.length === 2 && shieldEntrants.every(e => e && typeof e.club === 'string')
    ? shieldEntrants.map(e => {
      const c = shieldClubs.find(club => clubKeyOf(club.name) === clubKeyOf(e.club))
        ?? (clubKeyOf(e.club) === clubKeyOf(s.currentClub) ? { name: s.currentClub, tier: s.currentClubTier } : undefined);
      return c && Number.isFinite(c.tier) && c.tier > 0
        ? 5 - c.tier + (eliteInYear(ELITE_CLUBS, c.name, shieldYear) ? 0.5 : 0) : null;
    }) : [];
  const shieldStrengths: [number, number] | null = shieldValues.length === 2 && typeof shieldValues[0] === 'number' && typeof shieldValues[1] === 'number'
    ? [shieldValues[0], shieldValues[1]] : null;
  const shieldBand = shieldSelectionBand(s);
  const shieldOpening = resumed?.opening ?? shieldOpeningInput(s, shieldYear, shieldStrengths, shieldBand);
  if (offerShieldKick && shieldStrengths) {
    const preview = previewCommunityShieldKick(shieldOpening);
    if (preview) {
      s.pendingShieldKick = { version: 1, id: preview.id, eventYear: shieldYear, teamStrengths: shieldStrengths, moraleAtPress: moraleAtPress(s) };
      s.phase = 'shield_kick';
      return s;
    }
  }
  const shieldMatch = resumed?.german ? resumed.german.englishOpening : playCommunityShield(shieldOpening, resumed?.direction);
  const germanEntry = currentGermanQualification(s);
  const germanEntrants = germanEntry?.status === 'ready' && Array.isArray(germanEntry.entrants) ? germanEntry.entrants : [];
  const germanValues = germanEntry?.status === 'ready' && germanEntry.historical
    ? historicalOpeningStrengths(germanEntry.historical.challengerPlace)
    : germanEntrants.length === 2 && germanEntrants.every(e => e && typeof e.club === 'string')
    ? germanEntrants.map(e => {
      const c = shieldClubs.find(club => clubKeyOf(club.name) === clubKeyOf(e.club))
        ?? (clubKeyOf(e.club) === clubKeyOf(s.currentClub) ? { name: s.currentClub, tier: s.currentClubTier } : undefined);
      return c && Number.isFinite(c.tier) && c.tier > 0
        ? 5 - c.tier + (eliteInYear(ELITE_CLUBS, c.name, shieldYear) ? 0.5 : 0) : null;
    }) : [];
  const germanStrengths: [number, number] | null = germanValues.length === 2 && typeof germanValues[0] === 'number' && typeof germanValues[1] === 'number'
    ? [germanValues[0], germanValues[1]] : null;
  const germanOpening = resumed?.german ?? germanOpeningInput(s, shieldYear, germanStrengths, shieldMatch, shieldBand);
  if (offerShieldKick && germanStrengths) {
    const preview = previewGermanSupercupKick(germanOpening);
    if (preview) {
      s.pendingShieldKick = { version: 1, competition: 'german-supercup', id: preview.id, eventYear: shieldYear,
        teamStrengths: germanStrengths, englishStrengths: shieldStrengths, moraleAtPress: moraleAtPress(s),
        ...(offerPlayedLeague && shieldYear < 2027 ? { playLeague: true as const } : {}) };
      s.phase = 'shield_kick';
      return s;
    }
  }
  const germanMatch = playGermanSupercup(germanOpening, resumed?.german ? resumed.direction : undefined);
  let developmentYear: ReturnType<typeof developSeniorYear> | undefined;
  const cupPlan = cupFirstRotationForSeason(s, shieldYear);
  const { season, cupReview, leagueBaseline } = generateSeasonStats(s, worldClubs, s.inSeasonRatings ? (apps, openingForm, injuryWeeks) => {
    const random = keyedRng(`${soccerDeckIdentity(s)}|${shieldYear}|${s.age}|rating-development`);
    developmentYear = developSeniorYear(s, shieldYear, apps, openingForm, injuryWeeks, random);
    return developmentYear.path;
  } : undefined, cupPlan ? { plan: cupPlan, clubs, eligible: cupFirstEligibleForReview(s, shieldYear, projectLeagueApps) } : undefined, offerPlayedLeague);
  if (developmentYear?.preparation) season.preparation = developmentYear.preparation;
  if (developmentYear?.growthCurve) season.growthCurve = developmentYear.growthCurve;
  if (shieldMatch) season.extraCups = [shieldMatch];
  if (germanMatch) season.germanSupercup = germanMatch;
  recordLeagueWorldSeason(s, clubs, season);
  const held = leagueBaseline && openCareerPlayedLeague(s, worldClubs, season, cupReview, leagueBaseline);
  if (held) return { ...s, pendingPlayedLeague: held, phase: 'played_league' };
  return continueProSeason(s, clubs, worldClubs, season, cupReview, offerContinentalFinal);
}

type PlayoffSeasonEnd = ReturnType<typeof leaguePlayerTotals> & { playedLeague: PlayedLeague };

function continueProSeason(s: CareerState, clubs: ClubData[], worldClubs: ClubData[], season: SeasonRecord,
  cupReview: CupFirstReview | undefined, offerContinentalFinal: boolean, playoff?: PlayoffSeasonEnd,
  pokalBaseline?: PlayedLeagueBaseline): CareerState {
  // Cup form and assists use the rating from the matches just played. A
  // missing archived OVR must not switch them to next year's post-growth
  // rating or turn off the knockout bonus for an otherwise identical season.
  const cupOverall = season.ovr ?? (season.ratingPath ? seasonAverageOvr(season.ratingPath) : s.overall);
  const shieldMatch = season.extraCups?.[0];
  const germanMatch = season.germanSupercup;
  if (season.suspensionMatches) {
    const remaining = serveClubSuspension(season.suspensionMatches, 0, s.pendingSuspensionMatches).remaining;
    if (remaining > 0) s.pendingSuspensionMatches = remaining;
    else delete s.pendingSuspensionMatches;
    s.events.push(`🟥 Served ${season.suspensionMatches} suspended club matches this season.`);
  }
  if (season.leagueSuspensions) {
    if (season.servedItalianBan || season.transferredBan?.origin === 'Italy') delete s.pendingItalianBan;
    else if (season.transferredBan?.origin === 'Spain') delete s.pendingSpanishDismissal;
    else if (!season.playedSpanishDisciplineSeal && !season.playedItalianDisciplineSeal) delete s.pendingSpanishDismissal;
    const n = season.leagueSuspensions;
    s.events.push(`You served ${n} league ${n === 1 ? 'game' : 'games'} of suspension.`);
  }
  if (season.playedSpanishDisciplineSeal && s.pendingSpanishDismissal) {
    s.events.push(s.internationalDiscipline === 1 ? 'Sent off in the last game. You’ll miss next season’s league opener.'
      : 'Sent off in the last game. You’ll miss your next league match in Spain.');
  }
  if (season.playedItalianDisciplineSeal && s.pendingItalianBan) {
    s.events.push(s.pendingItalianBan === 'accumulation'
      ? 'That last yellow means you’ll miss next season’s league opener.'
      : 'Sent off in the last game. You’ll miss next season’s league opener.');
  }
  // Injury report, named injuries that actually cost matches
  if (season.injury) s.events.push(`🚑 Injury: ${season.injury}, out ${season.injuryWeeks} weeks, missed matches`);
  /* Round 1012: the derbies' bounded swing and log lines, after the injury
     line so the season's own news leads the story, and before the severe
     injury branch so an injured season keeps the derbies he did play. */
  applySeasonDerbies(s, season);
  s.contractYearsLeft = Math.max(0, s.contractYearsLeft - 1);
  if (season.injury) {
    if (season.injurySevere) {
      /* Round 253: a serious injury is a chapter, not a stat line. The
         season pauses here and the player chooses how to come back, and
         the stat cost is applied by THAT choice rather than automatically,
         so the three roads genuinely differ. The morale hit of the
         diagnosis lands now either way, because being told is the blow. */
      s.morale = clamp(s.morale - 10, 0, 100);
      s.pendingRehab = {
        name: season.injury,
        weeks: season.injuryWeeks ?? 16,
        /* the season being played is one past the last one recorded; the
           2020 fallback matches the convention used elsewhere in this
           file for a career with no seasons behind it yet */
        year: s.seasons.length > 0 ? s.seasons[s.seasons.length - 1].year + 1 : 2020,
        specialistCost: s.netWorth >= 1.6 ? 0.8 : null,
        ...(s.contractYearsLeft === 0 && { contractExpired: true as const }),
      };
      /* Round 850: the season stops here for the rehab choice and the next
         Next Season is the year after, so this IS the injury year and it goes
         on the record now: the games and goals the engine played him before
         and around the injury, marked with the injury the way every injured
         season is. Only his own line: the trophy rolls are dropped because the
         rest of that season (the Champions League, the world's results, the
         announcements) never runs. And the year's money runs, the way it does
         for a ban or prison year: the wages still come in while he is out.
         If it is a tournament summer it is played without him, so the
         calendar moving on never skips a World Cup. Before this the year had
         no row and no money at all. */
      /* Round 929: the league finish goes with the title roll, the table was never finished for him. */
      const injuryRow: SeasonRecord = { ...season, leagueTitle: false, leagueFinish: undefined, leagueSize: undefined, domesticCup: false };
      const qualifier = completedSpanishQualifier(s, injuryRow, s.qualifyingPath);
      if (qualifier) injuryRow.playedSpanishQualifier = { ...qualifier, calls: [...qualifier.calls] };
      const french = completedFrenchQualifier(s, injuryRow, s.qualifyingPath);
      if (french) injuryRow.playedFrenchQualifier = { ...french.path, calls: [...french.path.calls] };
      if (s.loan) injuryRow.onLoanFrom = s.loan.parentClub;
      archivePreviousCup(s);
      s.seasons = [...s.seasons, injuryRow];
      recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
      settleReducedRole(s, injuryRow);
      settleSoccerPress(s, injuryRow);
      simulateSeasonFinances(s, injuryRow);
      settleSoccerProgramme(s, injuryRow);
      runTournamentSummer(s, injuryRow, injuryRow.year, true);
      settleCareerAmbition(s, injuryRow);
      settleCareerPreparation(s, injuryRow);
      settleCupFirstRotation(s, injuryRow, cupReview);
      Object.assign(s, recordMentorSeason(s, injuryRow));
      s.phase = "rehab_choice";
      /* Release AQ: the league went on without him, so its season is settled
         here like any other. Before this the injury year never reached the
         settle: the next season finished it on form with no record, clubs
         changed division unseen, and his own club could go down or come up
         with no line, no card and nothing in the Season Centre. His club is
         placed on the world's form (it has no saved finish), the move is
         written on this row, and the log says it. */
      settleLeagueWorld(s, clubs, injuryRow);
      {
        const movement = injuryRow.leagueWorld?.movement;
        if (movement) s.events.push(`${movement.kind === 'promoted' ? '⬆️' : '⬇️'} ${movement.club} ${movement.kind} to ${movement.to} in your simulated league world.`);
      }
      prepareLeagueWorld(s, clubs, injuryRow.year + 1);
      if (germanMatch) {
        if (germanMatch.player.apps === 1) germanMatch.annualRating = injuryRow.apps > 0 ? injuryRow.rating : 0;
        Object.assign(injuryRow, germanSupercupSeasonStats(injuryRow, germanMatch));
      }
      if (shieldMatch?.player.apps === 1) shieldMatch.annualRating = injuryRow.apps > 0 ? injuryRow.rating : 0;
      Object.assign(injuryRow, communityShieldSeasonStats(injuryRow, shieldMatch));
      return s;
    }
  }
  if (!season.ratingPath) {
    growProAttributes(s, developmentRate(s, season));
    applyCareerPreparation(s, season);
    s.overall = calcOverall(s, s.position);
  }
  s.marketValue = calcMarketValue(s.overall, s.age, s.position, s.socialMediaFollowers);

  // Make the player eligible for selection. The first cap confirms the debut.
  const firstInternationalSeason = s.intStats.caps === 0;
  const deferred = deferredSeniorSeason(s, season.year, s.age);
  delete s.seniorDeferral;
  const debutFloor = s.internationalCareer ? undefined : internationalCallUpFloor(s);
  const firstCallUp = !deferred && debutFloor !== undefined && s.overall >= debutFloor;
  if (firstCallUp) s.internationalCareer = true;

  // International season stats
  const lastYear = s.seasons.length > 0 ? s.seasons[s.seasons.length - 1].year : season.year - 1;
  const thisYear = lastYear + 1;
  // The 2025 event opens after the 2024/25 club season from June to July.
  const clubWorldCup = thisYear === 2024 ? clubWorldCup2025Campaign(season.club,
    `${s.playerName}|${s.era}|${s.seasons[0]?.year ?? thisYear}`,
    name => (worldClubs.find(club => clubKeyOf(club.name) === clubKeyOf(name)) ?? FALLBACK_CLUBS.find(club => clubKeyOf(club.name) === clubKeyOf(name)))?.tier ?? 4,
    season.apps > 0 ? playerFormOf(s) : null, Math.min(0.98, season.apps / 42), 'events') : undefined;
  if (clubWorldCup) {
    season.clubWorldCup = clubWorldCup;
    if (wonClubWorldCup(season)) s.events.push(`🏆 Won the Club World Cup with ${season.club}!`);
  }
  const development: NationsLeagueDevelopment | undefined = season.ratingPath && { path: season.ratingPath, debutFloor };
  if (development && s.nationsLeagueCalendar === 1 && thisYear === 2026 && season.playedLeague?.league === 'Premier League') {
    const view = playedLeagueView(season.playedLeague);
    if (view) {
      if (!season.playedLeague.book) schedulePremierDuty(view);
      development.invitations = seniorInvitations(s, season, leagueDutyWindows(view), view.totalRounds, debutFloor);
    }
  }
  if (deferred) {
    // The generic caps draw from the same stream as the club captaincy and
    // European draw below. Consume the normal selection draws on a copy,
    // keeping the actual player out of all international records.
    const available = { ...s, internationalCareer: debutFloor !== undefined && s.overall >= debutFloor };
    const projected = nationsLeagueForSeason(available, thisYear, false, development);
    if (projected?.apps) available.internationalCareer = true;
    generateIntSeasonStats(available, season, (projected?.apps ?? 0) + (projected?.unavailableApps ?? 0));
    season.deferredNation = s.nationality;
    s.events.push(`You chose club football only this season. You were unavailable for ${s.nationality}.`);
  }
  const nationsLeague = nationsLeagueForSeason(s, thisYear, deferred, development);
  if (nationsLeague?.apps) s.internationalCareer = true;
  const intSeason = generateIntSeasonStats(s, season, (nationsLeague?.apps ?? 0) + (nationsLeague?.unavailableApps ?? 0));
  if (nationsLeague) {
    season.nationsLeague = nationsLeague;
    const { apps, goals, assists, rating } = nationsLeague;
    const combinedApps = intSeason.intApps + apps;
    if (combinedApps > 0) intSeason.intRating = Math.round((intSeason.intRating * intSeason.intApps + rating * apps) * 10 / combinedApps) / 10;
    intSeason.intApps = combinedApps;
    intSeason.intGoals += goals;
    intSeason.intAssists += assists;
    if (nationsLeague.result === 'Winner') {
      s.events.push(apps > 0 ? `🏆 Won the Nations League with ${s.nationality}!` : `🏆 ${s.nationality} won the Nations League in your career.`);
    }
  }

  // Update international totals
  if (intSeason.intApps > 0) {
    s.intStats = { ...s.intStats,
      caps: s.intStats.caps + intSeason.intApps,
      goals: s.intStats.goals + intSeason.intGoals,
      assists: s.intStats.assists + intSeason.intAssists,
    };
    // Captain check: 30+ caps and overall 80+
    if (!s.intStats.isCaptain && s.intStats.caps >= 30 && s.overall >= 80 && Math.random() < 0.25) {
      s.intStats = { ...s.intStats, isCaptain: true };
      s.events.push(`©️ Named captain of ${s.nationality}! Legacy +15`);
      s.popularity = clamp(s.popularity + 15, 0, 100);
    }
    // Round 124: the continental championship used to be decided right here
    // by one call to Math.random, with no opponents and no bracket. It is a
    // real tournament now, run by runTournamentSummer below.
    // 100 caps milestone
    const prevCaps = s.intStats.caps - intSeason.intApps;
    if (s.intStats.caps >= 100 && prevCaps < 100) {
      s.events.push(`🎖️ INTERNATIONAL LEGEND: reached 100 caps for ${s.nationality}!`);
    }
  }

  // Round 244: the club armband, earned rather than random. Tenure counts
  // the seasons already in the book at this club, so 2 means he is playing
  // his third year there. Leaders and academy sons get the nod sooner, and
  // a loan season never hands out a parent club's armband.
  if (!(s.isClubCaptain ?? false) && !s.loan && s.age >= CAPTAIN_MIN_AGE && s.overall >= CAPTAIN_MIN_RATING) {
    const tenure = s.seasons.filter(ss => ss.club === s.currentClub && ss.type === "playing").length;
    if (tenure >= 2) {
      const chance = 0.18
        + (s.isLeader ? 0.15 : 0)
        + (s.academyClubName === s.currentClub ? 0.10 : 0)
        + Math.min(0.15, (tenure - 2) * 0.05);
      if (Math.random() < chance) awardClubCaptaincy(s, false);
    }
  }

  // Merge international stats into season record
  season.intApps = intSeason.intApps;
  season.intGoals = intSeason.intGoals;
  season.intAssists = intSeason.intAssists;
  season.intRating = intSeason.intRating;
  season.tournament = intSeason.tournament;
  season.tournamentResult = intSeason.tournamentResult;

  // Rival system: create rival at age 19-21
  if (!s.rivalCreated && s.age >= 19 && s.age <= 21 && Math.random() < 0.6) {
    s.rival = createRival(s, clubs);
    s.rivalCreated = true;
    s.events.push(`😤 A new rival emerges: ${s.rival.name} (${getFlag(s.rival.nationality)} ${s.rival.nationality})`);
  } else if (!s.rivalCreated && s.age === 21) {
    // Force creation at 21 if not yet created
    s.rival = createRival(s, clubs);
    s.rivalCreated = true;
    s.events.push(`😤 A new rival emerges: ${s.rival.name} (${getFlag(s.rival.nationality)} ${s.rival.nationality})`);
  }
  
  // Simulate rival's season
  if (s.rival && !s.rival.retired) {
    s.rival = simulateRivalSeason(s.rival, clubs, thisYear);
  }
  
  // Rivalry event (1 per year), and the forced beat on retirement. Round
  // 521: rolled through careerRivalryEvents.ts now, same two calls to
  // Math.random in the same order, so a seeded stream draws identically.
  // Reserve the original draws here. Pick the actual eligible card once
  // the final has been played, including across a saved final at halftime.
  const rivalryDraws: number[] = [];
  rollRivalryEvent(s, s.rival, s.lastRivalryEventId, SOCCER_PRE_FINAL_RIVALRY_EVENTS, () => {
    const value = Math.random();
    rivalryDraws.push(value);
    return value;
  });
  const forcedRivalry = forcedRetirementEvent(s, s.rival, s.lastRivalryEventId, SOCCER_RIVALRY_EVENTS, 105);
  if (forcedRivalry) s.pendingRivalryEvent = forcedRivalry;

  // UCL Simulation
  const uclResult = simulateUCL(s, { ...season, ovr: cupOverall });
  const draft: ProSeasonSettlement = { season, thisYear, firstInternationalSeason, firstCallUp, cupReview,
    ...(intSeason.provisional && tournamentForYear(s.nationality, thisYear) && { provisional: {
      v: 1 as const, year: thisYear, nation: s.nationality, position: s.position, selection: intSeason.provisional,
    } }),
    ...(rivalryDraws.length === 2 && { rivalryDraws, rivalryAtDraw: {
      internationalCareer: s.internationalCareer, overall: s.overall, popularity: s.popularity,
    } }),
    ...(pokalBaseline && { pokalBaseline }) };
  if (offerContinentalFinal) {
    const seed = continentalFinalSeed(s);
    const preview = previewContinentalFinal(uclResult, thisYear, season.club, seed);
    if (preview) {
      const pendingContinentalFinal: PendingContinentalFinal = {
        version: 1, id: preview.id, checkpoint: continentalFinalCheckpoint(seed, draft, uclResult), draft, campaign: uclResult,
      };
      const waiting: CareerState = { ...s, pendingContinentalFinal, phase: 'continental_final' };
      if (canRecoverPendingContinentalFinal(waiting)) return waiting;
    }
  }
  return settleProSeason(s, clubs, worldClubs, draft, uclResult, playoff);
}

function settleProSeason(
  s: CareerState, clubs: ClubData[], worldClubs: ClubData[], draft: ProSeasonSettlement, uclResult: UCLResult,
  playoff?: PlayoffSeasonEnd,
): CareerState {
  const { season, thisYear, firstInternationalSeason, firstCallUp, cupReview } = draft;
  const shieldMatch = season.extraCups?.[0];
  const germanMatch = season.germanSupercup;
  const clubWorldCup = season.clubWorldCup;
  const playedOrder = season.playedLeague ? playedLeagueFinalOrder(season.playedLeague) ?? undefined : undefined;
  s.lastUCLResult = seasonCampaign(uclResult, season);
  /* Release AQ: a plain copy. structuredClone is not in the browsers this
     build still serves (it arrived in Chrome 98 and Safari 15.4, the build
     targets Chrome 87 and Safari 14), and there Next Season threw in every
     season the club played a continental cup. The run is plain data. */
  if (uclResult.qualified || uclResult.qualifying) season.clubCupRun = JSON.parse(JSON.stringify(s.lastUCLResult)) as UCLResult;
  const cupAssoc = seasonCupAssociation(season, s);
  const germanCup = s.historicalBundesliga === 1 && season.year >= 2005 && season.year < 2026
    && cupAssoc === 'Germany' && season.playedLeague?.league === 'Bundesliga' && !season.playedDomesticFinal
    ? season.cupRun?.pokal?.v === 2 && !('roundsV1' in season.cupRun) ? season.cupRun : drawPokal(season.playedLeague, season.domesticCup)
    : null;
  // Retired award lotteries must still consume exactly the original draws.
  // Actual awards below use the reconciled season.
  const legacyLine = { goals: season.goals, apps: season.apps, cleanSheets: season.cleanSheets, rating: season.rating };
  const baseline = draft.pokalBaseline;
  if (germanCup && season.playedLeague && baseline?.pokalInjuryStart !== undefined) {
    const result = projectPokalPlayer({ ...season, cupRun: germanCup }, season.playedLeague, germanCup,
      uclResult.qualified ? uclResult : null, { injuryStart: baseline.pokalInjuryStart, otherApps: baseline.otherApps });
    if (result) {
      const { player, annual } = result;
      const rating = (line: typeof annual) => calcSeasonRating(s.position, line.apps, line.goals, line.assists,
        line.cleanSheets, season.ovr ?? s.overall, season.clubTier, baseline.ratingDelta, baseline.ratingRoll);
      if (playoff) {
        // Both legs are additional to the 34 league matches. Preserve their
        // exact contribution when replacing the original non-league estimate.
        for (const key of ['apps', 'goals', 'assists', 'cleanSheets'] as const) {
          playoff[key] += annual[key] - season[key];
        }
        playoff.rating = rating(playoff);
      }
      Object.assign(season, annual, { rating: rating(annual), pokalPlayer: player });
    }
  }
  delete s.qualifyingPath;
  if (uclResult.qualifying) s.events.push(uclResult.qualified
    ? uclResult.qualifying.german || uclResult.qualifying.spanish ? 'You won your qualifying tie and reached the Champions League groups.'
      : 'You won both qualifying ties and reached the Champions League groups.'
    : 'Your Champions League run ended in qualifying.');
  if (uclResult.qualified) {
    /* Round 972: the cup is named by the club's confederation, and only the
       UEFA one is a Champions League. Any other is kept under its own name in
       clubCupTitle, so the cabinet, the Ballon d'Or and the legacy score never
       count a Copa Libertadores as a Champions League. */
    const isUcl = (uclResult.cup ?? "ucl") === "ucl";
    const cupName = uclResult.competition ?? "Champions League";
    const wonCup = uclResult.result === "Winner";
    season.championsLeague = isUcl && wonCup;
    if (wonCup && !isUcl) season.clubCupTitle = cupName;
    if (wonCup) s.events.push(`⭐ Won the ${cupName}!`);
    else if (uclResult.result === "Final") s.events.push(`⭐ Reached the ${cupName} Final`);
    else if (uclResult.result === "Group Stage" || uclResult.result === "League Phase") {
      const where = uclResult.result === "League Phase" ? "league phase" : "group stage";
      s.events.push(`😓 Out of the ${cupName} in the ${where}`);
    }
    if (uclResult.isTopScorer) {
      s.awards = [...s.awards, { year: thisYear, name: isUcl ? "UCL Top Scorer" : `${cupName} Top Scorer`, emoji: "⚽" }];
      s.events.push(`⚽ Won the ${cupName} Golden Boot!`);
    }
  }

  if (season.leagueTitle) s.events.push(`🏆 Won the league with ${s.currentClub}!`);
  /* Round 1041: the cup's real name where the table names it ("Won the FA Cup
     with Arsenal!"), today's words everywhere else. */
  if (season.domesticCup) s.events.push(`🏆 Won the ${seasonCupTitle(season, s)} with ${s.currentClub}!`);

  /* Awards: Player of the Month. Round 1329: it was a goals lottery (a month
     with no goal still won 2 percent of the time, so a keeper who never scored
     won it about once in three seasons) and it printed every month with the
     season's starting year ("April 1992" in 1992/93). Now a month is won on
     the month's football by position, with the month's own year
     (soccerWorldTruth.ts monthAwards and monthYear). The old lottery's
     Math.random calls are still made, the same number in the same order, and
     thrown away: the Round 521 and Round 1041 rule, every branch draws exactly
     as before, so nothing later in the season moves. The award reads a stream
     keyed to the career and the season instead. The production bundler
     counts Math.random as pure and drops a draw whose result goes nowhere,
     so every draw is summed and the sum feeds a branch it cannot rule out
     (a sum of draws is never negative); without it the built game made 20
     fewer draws than the engine (playSoccerCareerDepth, node 170, page 150). */
  const legacyMonthDraws = (goals: number): number => {
    let won = 0, total = 0;
    for (let m = 0; m < 10; m += 1) {
      const swing = Math.random();
      const monthGoals = Math.max(0, Math.round((goals / 10) + (swing * 2 - 1)));
      const chance = monthGoals >= 4 ? 0.75 : monthGoals >= 3 ? 0.5 : monthGoals >= 2 ? 0.25 : monthGoals >= 1 ? 0.1 : 0.02;
      const roll = Math.random();
      if (roll < chance) won += 1;
      total += swing + roll;
    }
    if (goals >= 30) for (; won < 6; won += 1) total += rand(0, 9 - won);
    if (goals >= 35) for (; won < 7; won += 1) total += rand(0, 9 - won);
    return total;
  };
  if (legacyMonthDraws(legacyLine.goals) < 0) s.events.push("");
  for (const month of monthAwards(season, s.position, keyedRng(`${soccerDeckIdentity(s)}|${season.year}|potm`))) {
    s.awards = [...s.awards, { year: thisYear, name: "Player of the Month", emoji: "🏆" }];
    s.events.push(`🏆 Won Player of the Month (${month} ${monthYear(month, thisYear)})!`);
  }

  /* Round 1525: the season awards were a bar on his own numbers and a coin (a 40 goal season lost the Golden Boot
     seven times in ten). Each is now won against a field drawn on a stream keyed to the career, the season and
     the award (soccerSeasonAwards.ts, on careerAwards.ts's draw), and only in the seasons it was given for. Every
     old coin is still drawn, the same ones in the same order, and thrown away (the Round 1329 rule): the sum of
     them feeds a branch the bundler cannot rule out, so nothing later in the season moves. */
  const playedBefore = s.seasons.filter(ss => ss.type === "playing");
  const awardSeason: SoccerAwardSeason = {
    ...season, year: thisYear, position: s.position, age: s.age, level: seasonLevel(season.rating, season.clubTier),
    prevRating: playedBefore.length >= 2 ? (playedBefore[playedBefore.length - 1]?.rating || 0) : null,
  };
  const wonSeasonAward = (award: SoccerSeasonAward): boolean =>
    soccerAwardWon(award, awardSeason, keyedRng(`${soccerDeckIdentity(s)}|${season.year}|award|${award}`));

  // Player of the Year (domestic)
  const poyCoin = legacyLine.rating >= 8.0 && s.overall >= 82 ? Math.random() : 0;
  if (wonSeasonAward("Player of the Year")) {
    s.awards = [...s.awards, { year: thisYear, name: "Player of the Year", emoji: "🌟" }];
    s.events.push(`🌟 Won Domestic Player of the Year!`);
    s.popularity = clamp(s.popularity + 10, 0, 100);
  }

  // International Player of the Year
  if (s.internationalCareer && season.intApps >= 6 && season.intRating >= 7.5 && s.overall >= 83 && Math.random() < 0.15) {
    s.awards = [...s.awards, { year: thisYear, name: "International Player of the Year", emoji: "🌍" }];
    s.events.push(`🌍 Named International Player of the Year!`);
  }

  // --- NEW AWARDS ---

  // Puskás Award (goal of the season): every goal he scored is a chance at it, from 2008-09 (Round 1523's two sources)
  const puskasCoin = legacyLine.goals >= 15 && s.overall >= 80 ? Math.random() : 0;
  if (wonSeasonAward("Puskás Award")) {
    s.awards = [...s.awards, { year: thisYear, name: "Puskás Award", emoji: "🎯" }];
    s.events.push(`🎯 Won the Puskás Award for Goal of the Year!`);
  }

  // Golden Boot (top league scorer), at a club of the top two tiers
  const bootCoin = legacyLine.goals >= 25 && s.currentClubTier <= 2 ? Math.random() : 0;
  if (wonSeasonAward("Golden Boot")) {
    s.awards = [...s.awards, { year: thisYear, name: "Golden Boot", emoji: "👟" }];
    s.events.push(`👟 Won the League Golden Boot with ${season.goals} goals!`);
  }

  // Golden Glove (most clean sheets), keepers only, from 2004-05
  const gloveCoin = s.position === "GK" && legacyLine.cleanSheets >= 12 && legacyLine.rating >= 7.5 ? Math.random() : 0;
  if (wonSeasonAward("Golden Glove")) {
    s.awards = [...s.awards, { year: thisYear, name: "Golden Glove", emoji: "🧤" }];
    s.events.push(`🧤 Won the Golden Glove Award!`);
  }

  // Young Player of the Year, under 23 only
  const youngCoin = s.age < 23 && legacyLine.rating >= 7.5 && s.overall >= 75 ? Math.random() : 0;
  if (wonSeasonAward("Young Player of the Year")) {
    s.awards = [...s.awards, { year: thisYear, name: "Young Player of the Year", emoji: "⭐" }];
    s.events.push(`⭐ Named Young Player of the Year!`);
    s.popularity = clamp(s.popularity + 5, 0, 100);
  }

  // UEFA Player of the Year, a Champions League winner, only in the seasons UEFA gave it (2010-11 to 2022-23)
  const uefaCoin = season.championsLeague && legacyLine.rating >= 8.0 && s.overall >= 85 ? Math.random() : 0;
  if (wonSeasonAward("UEFA Player of the Year")) {
    s.awards = [...s.awards, { year: thisYear, name: "UEFA Player of the Year", emoji: "🇪🇺" }];
    s.events.push(`🇪🇺 Named UEFA Player of the Year!`);
  }

  // Comeback Player of the Year, after a season rated 6.5 or less
  const comebackCoin = awardSeason.prevRating !== null && awardSeason.prevRating <= 6.5 && legacyLine.rating >= 7.8 ? Math.random() : 0;
  if (wonSeasonAward("Comeback Player of the Year")) {
    s.awards = [...s.awards, { year: thisYear, name: "Comeback Player of the Year", emoji: "💪" }];
    s.events.push(`💪 Won Comeback Player of the Year!`);
  }

  // Club Legend status, 300+ appearances for one club
  const clubAppsMap: Record<string, number> = {};
  for (const ss of s.seasons) {
    if (ss.type === "playing") clubAppsMap[ss.club] = (clubAppsMap[ss.club] || 0) + ss.apps;
  }
  clubAppsMap[s.currentClub] = (clubAppsMap[s.currentClub] || 0) + (playoff?.apps ?? season.apps);
  const alreadyClubLegend = s.awards.some(a => a.name === "Club Legend");
  if (!alreadyClubLegend && clubAppsMap[s.currentClub] >= 300) {
    s.awards = [...s.awards, { year: thisYear, name: "Club Legend", emoji: "🏛️" }];
    s.events.push(`🏛️ Granted Club Legend status at ${s.currentClub}! (300+ appearances)`);
    s.popularity = clamp(s.popularity + 15, 0, 100);
  }

  // Fair Play Award, a full season with at most one booking and no red card
  const fairCoin = season.yellowCards <= 1 && season.redCards === 0 && legacyLine.rating >= 7.5 && legacyLine.apps >= 25 ? Math.random() : 0;
  if (wonSeasonAward("Fair Play Award")) {
    const alreadyFairPlayThisYear = s.awards.some(a => a.name === "Fair Play Award" && a.year === thisYear);
    if (!alreadyFairPlayThisYear) {
      s.awards = [...s.awards, { year: thisYear, name: "Fair Play Award", emoji: "🤝" }];
      s.events.push(`🤝 Won the Fair Play Award for exemplary conduct!`);
    }
  }
  if (poyCoin + puskasCoin + bootCoin + gloveCoin + youngCoin + uefaCoin + comebackCoin + fairCoin < 0) s.events.push("");


  // The playoff follows the league awards. Freeze the earlier cup draw
  // before its seed can pick up two extra appearances or a different rating.
  // Career milestones and the annual ballot include both playoff legs.
  const prePlayoffCup = playoff && clubCupInput(season, s, clubs);
  if (playoff) Object.assign(season, playoff);
  const careerRows = careerTotalSeasons(s.seasons);
  const totalGoals = careerRows.reduce((sum, ss) => sum + ss.goals, 0) + season.goals;
  const totalApps = careerRows.reduce((sum, ss) => sum + ss.apps, 0) + season.apps;
  const openingPlayer = germanMatch?.player ?? shieldMatch?.player;
  const recordedGoals = totalGoals + (openingPlayer?.goals ?? 0) + (clubWorldCup?.goals ?? 0);
  const recordedApps = totalApps + (openingPlayer?.apps ?? 0) + (clubWorldCup?.apps ?? 0);
  if (recordedGoals >= 100 && totalGoals - season.goals < 100) s.events.push("💯 Reached 100 career goals!");
  if (recordedGoals >= 200 && totalGoals - season.goals < 200) s.events.push("🔥 Reached 200 career goals!");
  if (recordedGoals >= 500 && totalGoals - season.goals < 500) s.events.push("👑 Reached 500 career goals!");
  if (recordedApps >= 500 && totalApps - season.apps < 500) s.events.push("🎖️ Made 500th career appearance!");
  /* Round 217: a loan season carries its parent on the record forever */
  if (s.loan) season.onLoanFrom = s.loan.parentClub;
  /* Round 244: a full season worn is a season counted; a club change that
     slipped past the transfer flow (prison, anything unusual) ends the
     captaincy honestly instead of letting the armband follow him; and a
     declining captain at 33+ passes it on before it is taken. */
  if ((s.isClubCaptain ?? false) && s.captainClub === s.currentClub) {
    s.captainSeasons = (s.captainSeasons ?? 0) + 1;
  } else if ((s.isClubCaptain ?? false) && s.captainClub !== s.currentClub) {
    endClubCaptaincy(s, "transfer", season.year);
  }
  if ((s.isClubCaptain ?? false) && s.age >= 33 && s.overall <= 74) {
    endClubCaptaincy(s, "handover", season.year);
    s.popularity = clamp(s.popularity + 3, 0, 100);
  }
  archivePreviousCup(s);
  s.seasons = [...s.seasons, season];
  recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
  settleReducedRole(s, season);
  /* Round 257: a freeze out is one season long. It is served here, after the
     season it crushed has been recorded, so the next window opens on a man
     who is free to be picked again and carrying the record of a year he was
     not. */
  if (s.frozenOut && s.frozenOut > 0) {
    s.frozenOut -= 1;
    if (s.frozenOut === 0) {
      s.events.push(`🧊 A season in the cold at ${s.currentClub} is over. You are back in the group and back in the reckoning.`);
    }
  }
  settleSoccerPress(s, season, false);
  s.pendingSummary = season;
  // Generate newspaper articles
  const annualNews = generateNewsArticles(s, season, totalGoals, totalApps);
  // Keep the newspaper draw tied to the regular season. Use the complete tally for the milestone edit.
  const extraGoals = (openingPlayer?.goals ?? 0) + (clubWorldCup?.goals ?? 0);
  const extraApps = (openingPlayer?.apps ?? 0) + (clubWorldCup?.apps ?? 0);
  const newsRow = extraGoals ? { ...season, goals: season.goals + extraGoals, apps: season.apps + extraApps } : season;
  const newsCareer = newsRow === season ? s : { ...s, seasons: [...s.seasons.slice(0, -1), newsRow] };
  const news = personalGoalMilestoneNews(annualNews, newsCareer, newsRow, NEWSPAPERS[0], totalGoals);
  s.pendingNews = news;
  s.phase = news.length > 0 ? "newspaper" : "season_summary";
  // Financial simulation
  simulateSeasonFinances(s, season);
  settleSoccerProgramme(s, season);
  if (s.contractYearsLeft <= 1) s.events.push("⚠️ Your contract is expiring!");

  /* ─── Round 124: the international summer ───
     Runs every tournament year whether the player is involved or not, so the
     World Cup and the continental championships crown a winner across a whole
     career even if you never get a cap. */
  runTournamentSummer(s, season, thisYear, false, firstInternationalSeason);
  const summer = s.pendingTournament;
  if (draft.provisional && summer && summer === s.lastTournament && summer.qualified && summer.squad
    && summer.year === thisYear && summer.nation === s.nationality) {
    // Keep history compact. Only the pending announcement needs both sheets.
    s.pendingTournament = { ...summer, provisional: draft.provisional };
  }
  if (firstInternationalSeason && season.intApps > 0) {
    s.intStats = { ...s.intStats, debutYear: thisYear, debutAge: s.age };
  } else if (firstCallUp) {
    s.internationalCareer = false;
  }
  settleSoccerPress(s, season, true);
  /* Round 1022: the scoring record is checked after the summer, so goals at a
     World Cup or a continental final count the season they are scored (a man
     who passes it at his last tournament still gets it) and the line's total
     is the one his screen shows. No draws, so the move changed none. */
  awardAllTimeTopScorer(s, thisYear);

  /* ─── Round 130: the rest of the football world has a season too ───
     Runs BEFORE the Ballon d'Or on purpose. It decides who won each league,
     who won Europe and which of the era's names changed clubs, and the Ballon
     d'Or below reads the same answers, so the phone's sports feed and the
     awards screen can never contradict each other. */
  const europeanRun = season.clubCupRun;
  const europeanFinal = europeanRun?.matches.at(-1);
  const lostEuropeanFinal = europeanRun?.cup === 'ucl' && europeanRun.result === 'Final'
    && europeanRun.seasonYear === thisYear && europeanRun.club === season.club
    && europeanFinal?.round === 'Final' && !europeanFinal.won;
  const copaFinal = season.playedLeague?.spanishCalendar && season.cupRun?.copa && !('roundsV1' in season.cupRun) && (season.cupRun.final || season.cupRun.copa.v === 2)
    ? season.cupRun : undefined;
  const coppa = season.playedLeague && (season.playedLeague.italianCalendar || isFrenchCupSeason(season.playedLeague)) && season.cupRun?.coppa ? readCupRun(season) : null;
  const domesticOpponent = season.playedDomesticFinal?.opponent
    ?? (coppa && !season.domesticCup ? coppa.coppa?.champion : undefined)
    ?? (copaFinal && !season.domesticCup ? copaChampion(copaFinal, season.club) : undefined) ?? copaFinal?.stages.at(-1)?.opp;
  const world = worldSeasonTick(s, {
    year: thisYear,
    leagueChampions: season.year < 2026 && season.playedLeague && readCareerPlayedLeague(season)
      ? { [season.playedLeague.league]: playedLeagueFinalOrder(season.playedLeague)![0] }
      : leagueWorldChampions(s, clubs, season),
    playerLeagueTitle: season.leagueTitle,
    playerUcl: season.championsLeague,
    europeanChampion: lostEuropeanFinal ? europeanFinal.opponent : undefined,
    playerCup: season.domesticCup,
    domesticChampion: germanCup?.pokal?.champion ?? (!season.domesticCup ? domesticOpponent : undefined),
    /* Round 1041: a cup belongs to an association, not a league */
    playerCupAssociation: cupAssoc,
    cupAssociationOf: (name: string) => {
      if (germanCup?.pokal?.champion === name || domesticOpponent === name) return cupAssoc;
      const c = clubs.find(x => x.name === name) ?? FALLBACK_CLUBS.find(x => x.name === name);
      return c ? cupAssociation(c.country, c.league, thisYear) : null;
    },
  });
  settleRivalEurope(s, clubs, thisYear, draft);
  /* Round 1041: the season's cup run, drawn from its own generator after the
     world has crowned its winners, so a lost final is lost to the club the
     phone and the Ballon d'Or say won it, and the main stream never moves. */
  {
    const worldLeague = worldLeagueOf(cupAssoc);
    const run = season.playedDomesticFinal ? season.cupRun : germanCup ?? coppa ?? copaFinal ?? drawCupRun({
      ...(season.playedLeague?.spanishCalendar && { spanishCalendar: season.playedLeague.spanishCalendar }),
      ...(cupReview?.input ?? prePlayoffCup ?? clubCupInput(season, s, clubs)),
      worldWinner: worldLeague ? world.cups[worldLeague] ?? null : null,
    });
    if (run) season.cupRun = run;
    settleCupFirstRotation(s, season, cupReview);
  }
  {
    const closingWorld = s.leagueWorld;
    const ownLeague = readLeagueWorldSeason(season);
    let englishOrder: string[] | null = null;
    if (closingWorld && closingWorld.year === thisYear) {
      englishOrder = ownLeague?.league === 'Premier League'
        ? playedOrder ?? settledLeagueOrder(closingWorld, 'Premier League', s.playerName, clubs, season)
        : leagueWorldOrder(closingWorld, 'Premier League', s.playerName, clubs);
    }
    const ownFA = cupAssoc === 'England' && season.domesticCup && readCupRun(season)?.cup === 'FA Cup';
    const recordedCupWinner = world.cups?.['Premier League'];
    const cupWinner = ownFA && (!recordedCupWinner || clubKeyOf(recordedCupWinner) !== clubKeyOf(season.club)) ? undefined : recordedCupWinner;
    const nextShield = captureCommunityShield({
      qualifyingYear: thisYear, worldYear: world.year, seed: s.phone?.seed, englishOrder,
      leagueWinner: world.leagues['Premier League'], cupWinner,
      cupSource: ownFA ? 'validated-player-fa-cup' : 'phone-world',
    });
    if (nextShield) s.extraCupQualification = nextShield;
    else delete s.extraCupQualification;
  }
  {
    const closingWorld = s.leagueWorld;
    const ownLeague = readLeagueWorldSeason(season);
    let germanOrder: string[] | null = null;
    if (closingWorld && closingWorld.year === thisYear) {
      germanOrder = ownLeague?.league === 'Bundesliga'
        ? settledLeagueOrder(closingWorld, 'Bundesliga', s.playerName, clubs, season)
        : leagueWorldOrder(closingWorld, 'Bundesliga', s.playerName, clubs);
    }
    const ownGermanWin = cupAssoc === 'Germany' && season.domesticCup;
    const ownDFB = ownGermanWin && readCupRun(season)?.cup === 'DFB-Pokal';
    const recordedGermanCup = world.cups?.['Bundesliga'];
    const germanCupWinner = ownGermanWin && (!ownDFB || !recordedGermanCup || clubKeyOf(recordedGermanCup) !== clubKeyOf(season.club))
      ? undefined : recordedGermanCup;
    const nextGerman = germanCup ? historicalSupercup(season) : captureGermanSupercup({
      qualifyingYear: thisYear, worldYear: world.year, seed: s.phone?.seed, germanOrder,
      leagueWinner: world.leagues['Bundesliga'], cupWinner: germanCupWinner,
      cupSource: ownDFB ? 'validated-player-dfb-pokal' : 'phone-world',
    });
    if (nextGerman) s.germanSupercupQualification = nextGerman;
    else delete s.germanSupercupQualification;
  }

  // Ballon d'Or calculation. Round 834: what the night writes on the save (the
  // staged ceremony, the place on the season, the cabinet, the winner's and the
  // podium's consequences) is the shared settle, bound by SOCCER_BALLON_DOR.
  // The league, development and loan code still reads the annual line. The vote
  // sees the final club totals, including recorded cup matches, just like the recap.
  const complete = { ...season };
  if (germanMatch) {
    if (germanMatch.player.apps === 1) germanMatch.annualRating = season.apps > 0 ? season.rating : 0;
    Object.assign(complete, germanSupercupSeasonStats(complete, germanMatch));
  }
  if (shieldMatch?.player.apps === 1) shieldMatch.annualRating = season.apps > 0 ? season.rating : 0;
  Object.assign(complete, communityShieldSeasonStats(complete, shieldMatch));
  if (clubWorldCup?.apps) {
    // Store the precise line the summer tournament is being added to.
    // It can already include a German Supercup appearance in 2024-25.
    clubWorldCup.annualRating = complete.rating;
    Object.assign(complete, clubWorldCupSeasonStats(complete, clubWorldCup));
  }
  const ballot = calculateBallonDor(s, { ...complete, goals: recordedClubGoals(s, complete) }, thisYear, world);
  settleAwardsNight(SOCCER_BALLON_DOR, s, season, ballot);
  if (s.rival && ballot.nominees[0]?.isCareerRival) {
    s.rival = { ...s.rival, ballonDors: s.rival.ballonDors + 1 };
  }

  // International debut event
  if (s.intStats.debutYear === thisYear) {
    s.events.push(previousSeniorCall(s, thisYear) !== undefined
      ? `🇺🇳 First cap for ${s.nationality}!` : `🇺🇳 First international call-up for ${s.nationality}!`);
  }

  /* Round 131: last thing that happens, because it needs the Champions League,
     the Ballon d'Or and the league title, all of which are decided above. */
  pushCeiling(s, season);

  if (s.events.length === 0) s.events.push(`⚽ Solid season at ${s.currentClub}`);
  settleCareerAmbition(s, season);
  settleCareerPreparation(s, season);
  Object.assign(s, recordMentorSeason(s, season));
  Object.assign(s, resolveCareerProject(s, season));

  /* Release AQ: the settle reads the saved season and nothing else
     (settledLeagueOrder), so the engine no longer imports the Season Centre's
     season, and the Season Centre draws its table to agree with what is
     saved here. */
  settleLeagueWorld(s, clubs, season, playedOrder);
  {
    const movement = season.leagueWorld?.movement;
    if (movement) s.events.push(`${movement.kind === 'promoted' ? '⬆️' : '⬇️'} ${movement.club} ${movement.kind} to ${movement.to} in your simulated league world.`);
  }

  /* ─── Round 217: the loan ends with the season ───
     One season, then home, the way nearly every real loan works. The verdict
     line quotes the SAME projection the appearance model will draw from next
     season, so the screen can promise nothing the simulation will not keep. */
  const programmeLoanClub = s.loan ? worldClubs.find(club => club.name === s.currentClub) : undefined;
  if (programmeLoanClub) completeProgrammeLoanBuy(s, programmeLoanClub);
  returnFromLoan(s, clubs, season.year);
  prepareLeagueWorld(s, clubs, season.year + 1);
  const { apps, goals, assists, cleanSheets, rating } = complete;
  Object.assign(season, { apps, goals, assists, cleanSheets, rating });
  return s;
}

/* ─── Round 131: breaking your own ceiling ───

   His note: "For your starting overall and ur potential cap. I would say u
   shouldn't have a cap and you can go past it but u gotta do a lot of things."

   So the rolled ceiling is soft now, and this is the only door through it.
   Three things have to be true in the same season, and then it has to happen
   again the season after, because one enormous year is a purple patch and two
   in a row is a player who has genuinely outgrown what he was scouted as.

   1. PRESSING. You are within two of your own ceiling already. A player with
      fifteen points of room left has somewhere to go and does not need this.
   2. ELITE. Thirty games and a 7.5 season rating. You cannot do it from the
      bench and you cannot do it having a quiet year.
   3. DECORATED. A league title, a Champions League, a World Cup, a Ballon
      d'Or, thirty goals or an 8.2 rated season. Something that goes on the
      wall.

   Miss any one of them and the streak resets to zero, so drifting cannot get
   you there no matter how many seasons you play. 99 is a hard wall and this
   never opens it. */
function pushCeiling(s: CareerState, season: SeasonRecord): void {
  const ceiling = effectivePotential(s);
  const elite = (season.rating ?? 0) >= 7.5 && (season.apps ?? 0) >= 30;
  /* The level matters, and this is the bit the harness caught. Season rating
     is measured against the club's own average, so a 72 overall centre back
     dropping into the fourth tier rates 8.5 every year and wins the odd
     divisional title without ever being tested by anything. Left as it was,
     one drifting career in two hundred and fifty quietly bought a ceiling
     point off the back of that, which is precisely the thing this was written
     to make impossible. So everything except the three trophies nobody can win
     by accident has to happen in the top two tiers. */
  const topLevel = (season.clubTier ?? 4) <= 2;
  const decorated = !!(season.championsLeague || season.worldCup || season.ballonDor)
    || (topLevel && (
      !!season.leagueTitle
      // Round 972: a continental club cup outside UEFA is only ever won in the top two tiers.
      || !!season.clubCupTitle
      || (season.goals ?? 0) >= 30
      || (season.rating ?? 0) >= 8.2
    ));
  const pressing = s.overall >= ceiling - 2;

  if (elite && decorated) s.eliteStreak = (s.eliteStreak ?? 0) + 1;
  else { s.eliteStreak = 0; return; }

  if (!pressing || ceiling >= 99) return;
  if ((s.eliteStreak ?? 0) < 2) return;

  // Keep the elite run and trophy requirements. Two earned points help a world-class
  // player reach 94-97 while the last two points still need separate qualifying seasons.
  const increase = s.growthCurveVersion === 1 && ceiling <= 95 ? 2 : 1;
  s.potentialEarned = (s.potentialEarned ?? 0) + increase;
  if (s.growthCurveVersion === 1) s.growthCeiling = ceiling + increase;
  s.events.push("🔓 Another season like that at your ceiling. The coaches say there is more in you than anybody thought");
}

/* ─── Newspaper Article Generation ─── */
const NEWSPAPERS = ["The Daily Sport", "Football Weekly", "The Global Game", "Soccer Times", "The Beautiful Game Report", "The Daily Nutmeg", "El Golazo", "Tackle Weekly", "The Sunday Volley", "90+4 Magazine"];

function generateNewsArticles(s: CareerState, season: SeasonRecord, totalGoals: number, totalApps: number): NewsArticle[] {
  const articles: NewsArticle[] = [];
  const name = s.playerName;
  const club = s.currentClub;
  const pos = s.position;
  /* Round 1327: the paper prints the position as a word ("The Best ST In The World" read the code as a noun). */
  const POSITION_WORDS: Record<string, string> = {
    GK: "Goalkeeper", CB: "Centre Back", LB: "Full Back", RB: "Full Back", CDM: "Holding Midfielder",
    CM: "Midfielder", CAM: "Playmaker", LW: "Winger", RW: "Winger", ST: "Striker",
  };
  const posWord = POSITION_WORDS[pos] ?? "Player";
  const posLower = posWord.toLowerCase();
  const ovr = s.overall;
  const yearsPlaying = s.seasons.filter(ss => ss.type === "playing").length;
  const firstClub = s.seasons.find(ss => ss.type === "playing")?.club || club;
  const seasonsAtClub = s.seasons.filter(ss => ss.club === club && ss.type === "playing").length;

  type Template = { weight: number; check: () => boolean; gen: () => NewsArticle };

  const templates: Template[] = [
    { weight: 1, check: () => season.goals >= 2 && season.rating >= 7.5,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name} Silences Critics With Stunning Performance`,
        body: `${name} put in an outstanding display for ${club} this season, netting ${season.goals} goals and reminding the world of their immense talent. Pundits are running out of superlatives.` }) },
    { weight: 1, check: () => ovr >= 88,
      /* Round 1327: soccerCareerMilestone.ts swaps this story for a goal milestone by matching its headline with the
         position code, so in a milestone season it keeps the code (and never prints); otherwise it prints the word. */
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `Is ${name} The Best ${personalGoalMilestone(s.seasons, season) ? pos : posWord} In The World Right Now?`,
        body: `With an overall rating of ${ovr}, ${name} continues to operate at a level few can match. Experts across the globe are debating whether the ${s.nationality} star has now passed every other ${posLower} in the game.` }) },
    { weight: 1, check: () => season.rating >= 7.8,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name} Named In Team Of The Season`,
        body: `After averaging a ${season.rating.toFixed(1)} rating across ${season.apps} appearances, ${name} has been selected in the official Team of the Season. A thoroughly deserved recognition.` }) },
    { weight: 1, check: () => s.marketValue >= 50 && s.currentClubTier > 1,
      gen: () => {
        const elites = ["Real Madrid", "Barcelona", "Manchester City", "Bayern Munich", "PSG", "Liverpool"];
        return { newspaper: pick(NEWSPAPERS), type: "transfer",
          headline: `Transfer Rumours: ${pick(elites)} Eyeing ${name} In Summer Window`,
          body: `Sources close to the deal suggest a bid of €${Math.round(s.marketValue)}M is being prepared. The ${s.nationality} ${s.intStats.caps > 0 ? "international" : posLower} has been in outstanding form and could be set for a big move.` };
      } },
    /* Keep this tally slot's eligibility and draw order. Senior crossings use the drawn space below. */
    { weight: 1, check: () => totalGoals > 0 && (totalGoals === 100 || totalGoals === 200 || totalGoals === 300 || totalGoals === 500),
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name}'s Recorded Career Goal Tally Reaches ${totalGoals}`,
        body: `The saved career record now shows ${totalGoals} goals for ${name}.` }) },
    { weight: 1, check: () => yearsPlaying >= 5 && s.currentClubTier <= 2 && ovr >= 78,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `FROM ZERO TO HERO: ${name}'s Incredible Rise From ${firstClub} To The Top`,
        body: `${yearsPlaying} years ago, ${name} was an unknown prospect at ${firstClub}. Now at ${club}, the ${s.nationality} star has become one of football's most remarkable success stories. "I never gave up," they revealed.` }) },
    { weight: 1, check: () => seasonsAtClub >= 2 && s.popularity >= 50,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name} Voted Fan Favourite At ${club}`,
        body: `After ${seasonsAtClub} seasons of dedication, the ${club} faithful have spoken: ${name} is their Player of the Year. The bond between player and fans has become something truly special.` }) },
    { weight: 1, check: () => s.isLeader && (season.leagueTitle || season.domesticCup || season.championsLeague || !!season.clubCupTitle),
      gen: () => {
        const trophy = season.championsLeague ? "Champions League" : season.clubCupTitle ? season.clubCupTitle : season.leagueTitle ? "League Title" : seasonCupTitle(season, s);
        return { newspaper: pick(NEWSPAPERS), type: "positive",
          headline: `CAPTAIN FANTASTIC: ${name} Leads ${club} To ${trophy} Glory`,
          body: `Wearing the armband with pride, ${name} delivered when it mattered most. A season that will live long in the memory of every ${club} supporter.` };
      } },
    { weight: 0.5, check: () => ovr >= 80 && s.popularity >= 60,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name} Reveals Secret To Success In Exclusive Interview: 'I Never Stopped Believing'`,
        body: `In a rare sit-down interview, ${name} opened up about the sacrifices, the doubts, and the determination that drove them to the top. "Every setback was a lesson," the ${posLower} reflected.` }) },
    /* Round 1327: followers are held in millions, so a million is 1 (this read 1000000, a trillion). */
    { weight: 0.5, check: () => s.socialMediaFollowers >= 1,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `SOCIAL MEDIA SENSATION: ${name} Hits ${formatFollowers(s.socialMediaFollowers)} Followers After Viral Moment`,
        body: `${name} broke the internet this week after a viral clip racked up millions of views. The ${club} star's social media presence continues to grow at a staggering pace.` }) },
    { weight: 1, check: () => season.rating < 6.3 && season.apps < 20,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `CRISIS AT ${club.toUpperCase()}: ${name} Dropped From Squad After Poor Run Of Form`,
        body: `Sources inside the dressing room confirm that ${name} has been left out of the matchday squad following a disappointing spell. With just ${season.apps} appearances and a ${season.rating.toFixed(1)} average rating, questions are mounting.` }) },
    { weight: 0.7, check: () => season.rating < 6.0,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `${name} Booed By Own Fans After Another Disappointing Display`,
        body: `Ugly scenes at ${club} as sections of the crowd turned on ${name} after another below-par performance. The ${s.nationality} ${s.intStats.caps > 0 ? "international" : posLower} looked visibly shaken as boos rang around the stadium.` }) },
    { weight: 0.5, check: () => s.contractYearsLeft <= 1 && s.morale < 50,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `TRANSFER SAGA: ${name} Wants Out As Contract Talks Collapse`,
        body: `Negotiations between ${name}'s representatives and ${club} have broken down completely. With just ${s.contractYearsLeft} year${s.contractYearsLeft !== 1 ? "s" : ""} remaining, the club face losing their star for a cut-price fee.` }) },
    /* Round 1327: this story picked one of five injuries at random, whatever the season held. It now runs only when
       the row holds an injury of five weeks or more, and names that one. */
    { weight: 0.5, check: () => season.apps < 15 && s.age < 34 && typeof season.injury === "string" && season.injury.length > 0 && (season.injuryWeeks ?? 0) >= 5,
      gen: () => {
        const injury = (season.injury ?? "").split(" ").map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(" ");
        return { newspaper: pick(NEWSPAPERS), type: "negative",
          headline: `INJURY BLOW: ${name} Out For Weeks With ${injury}`,
          body: `${club} have been dealt a blow: ${name}'s ${season.injuryWeeks} weeks out with ${withArticle(lowerFirst(season.injury ?? ""))} meant the ${posLower} managed only ${season.apps} appearances this season.` };
      } },
    { weight: 0.3, check: () => s.morale < 40,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `CONTROVERSY: ${name} Hits Out At Manager In Shock Interview`,
        body: `In a bombshell interview, ${name} publicly criticised the management at ${club}, claiming they have been "disrespected and undervalued." The fallout is expected to dominate headlines for weeks.` }) },
    { weight: 1, check: () => s.age >= 30 && ovr < 75 && season.rating < 6.5,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `HAS ${name.toUpperCase()} LOST IT? Former Star Struggles At ${club}`,
        body: `Once one of football's brightest talents, ${name} is now a shadow of their former self. At ${s.age}, the ${posLower} averaged just ${season.rating.toFixed(1)} this campaign. Time may finally be catching up.` }) },
    { weight: 0.4, check: () => s.weeklyWage > 200000 && s.contractYearsLeft <= 2,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `WAGE DEMANDS SHOCK ${club.toUpperCase()} As ${name} Agent Demands Record Deal`,
        body: `${name}'s agent has reportedly demanded a staggering ${formatWage(Math.round(s.weeklyWage * 1.5))} weekly wage to extend their stay at ${club}. Board members are said to be "stunned" by the figures.` }) },
    { weight: 0.5, check: () => s.rival !== null && !s.rival.retired && s.rival.ballonDors > 0,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `${name} And ${s.rival!.name}: Another Season Of Rivalry`,
        body: `${name} and ${s.rival!.name} have given fans another season to compare. This year's ranked list has not arrived. The rivalry keeps everyone watching.` }) },
    { weight: 0.7, check: () => s.marketValue >= 30,
      gen: () => {
        const bidders = ["Real Madrid", "Barcelona", "Manchester City", "PSG", "Chelsea", "Bayern Munich"];
        const bidClub = pick(bidders.filter(b => b !== club));
        const bidFee = realisticTransferFee(ovr, s.age);
        /* Round 1327: the headline ended "In Major signing" and the body read "tabling a the most expensive signing
           in football history". The rumoured bid keeps its own figure and loses the phrase. */
        return { newspaper: pick(NEWSPAPERS), type: "transfer",
          headline: `${bidClub} Launch €${Math.round(bidFee)}M Bid For ${name}`,
          body: `${bidClub} have made an audacious move for ${name}, with a bid of €${bidFee.toFixed(1)}M said to be on the table. ${club} are yet to respond but are understood to be reluctant to sell.` };
      } },
    { weight: 1, check: () => {
        const playingSzns = s.seasons.filter(ss => ss.type === "playing");
        return playingSzns.length >= 2 && playingSzns[playingSzns.length - 1].club !== playingSzns[playingSzns.length - 2]?.club;
      },
      gen: () => {
        const prev = s.seasons.filter(ss => ss.type === "playing");
        const oldClub = prev.length >= 2 ? prev[prev.length - 2].club : "Unknown";
        /* Round 1327: this printed a fee from realisticTransferFee, which is not what the move cost (the save does
           not keep that), called a loan a signing, and ran after the first season there as news of the deal. It
           now tells the season that followed the move, from the row. */
        const loanFrom = season.onLoanFrom;
        const before = prev.slice(0, -2).some(ss => ss.club === club);
        const move = loanFrom ? `spent the season at ${club} on loan from ${loanFrom}` : `swapped ${oldClub} for ${club}`;
        const headline = loanFrom ? `ON LOAN: ${name}'s Season At ${club}`
          : before ? `BACK AGAIN: ${name}'s Return To ${club}` : `NEW CHAPTER: ${name}'s First Season At ${club}`;
        return { newspaper: pick(NEWSPAPERS), type: "transfer", headline,
          body: `${name} ${move}: ${season.apps} appearances and ${season.goals} goals. The ${s.nationality} ${posLower} has a summer to take stock.` };
      } },
    { weight: 0.5, check: () => s.contractYearsLeft === 0,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "transfer",
        headline: `FREE AGENT FRENZY: ${name} Available On Free Transfer`,
        body: `${name} is officially a free agent after their contract at ${club} expired. Multiple top clubs are reportedly circling for what could be the bargain of the window.` }) },
    { weight: 1, check: () => totalGoals >= 100 && totalGoals - season.goals < 100,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `${name}'s Saved Career Goal Total Reaches ${totalGoals}`,
        body: `The saved career record now shows ${totalGoals} goals for ${name}.` }) },
    { weight: 1, check: () => s.intStats.caps >= 100 && (s.intStats.caps - (season.intApps || 0)) < 100,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "milestone",
        headline: `CENTURION: ${name} Earns 100th International Cap`,
        body: `${name} was given a guard of honour by teammates before earning their 100th cap for ${s.nationality}. An incredible achievement for the veteran ${posLower}.` }) },
    { weight: 1, check: () => s.isFinalSeason,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "milestone",
        headline: `LEGEND STATUS: ${name} Announces Retirement After ${yearsPlaying} Year Career`,
        body: `In an emotional press conference, ${name} confirmed this will be their final season as a professional footballer. ${yearsPlaying} years, ${totalGoals} goals, and countless memories. A true legend of the game.` }) },
    // ── Round 54: twenty more stories. The papers now cover your snubs, your
    // scandals, your shopping and your softest moments. ──
    { weight: 1.4, check: () => s.bdorSnubFuel === true && season.goals >= 25,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `All Eyes On The Ballon d'Or List After ${name}'s Season`,
        body: `${season.goals} goals have put ${name} back in the conversation. After a past disappointment, fans are waiting for this year's ranked list. Nothing has been announced yet.` }) },
    { weight: 1.2, check: () => (s.corruptionHeat ?? 0) >= 50,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `WHERE DOES THE MONEY COME FROM? Questions Mount Over ${name}'s Empire`,
        body: `An investigative series has begun sniffing around ${name}'s business affairs. A car wash that outsells the national chain. A nightclub with no music license. Nothing proven, the lawyers stress. Yet.` }) },
    { weight: 1, check: () => (s.dirtyMoney ?? 0) > 3,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `THE DUFFEL BAG FILES: Mystery Cash Linked To ${name}'s Circle`,
        body: `A leaked memo describes "sports bags of unusual weight" moving through ${name}'s entourage. The player's spokesperson called the story "gym equipment." The gym in question could not be located.` }) },
    { weight: 1.3, check: () => s.seasons.filter(ss => ss.club === "PRISON").length > 0 && season.apps > 0 && season.rating >= 7.0,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `REDEMPTION: ${name} Is Officially BACK`,
        body: `From a cell to ${season.goals} goals. Whatever you think of the past, ${name}'s comeback season at ${club} is one of the great sporting redemption stories. The away fans still sing about it. The home fans sing louder.` }) },
    { weight: 1, check: () => s.purchasedItems.includes("flex_tiger"),
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `${name}'s Pet Tiger Escapes Garden, Delays Training`,
        body: `Butters the tiger was found napping in a neighbour's gazebo on Tuesday. Animal control described the situation as "genuinely outside our training." ${name} apologised and bought the street lunch. The tiger remains extremely large.` }) },
    { weight: 0.8, check: () => s.purchasedItems.includes("superyacht") || s.purchasedItems.includes("private_island"),
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `OUT OF TOUCH? ${name}'s Latest Purchase Raises Eyebrows`,
        body: `As ticket prices climb, photos of ${name}'s newest toy did the rounds this week. A club source shrugged: "They scored ${season.goals} this season, they can buy a moon." Fans remain split roughly 50-50 between outrage and requests for a ride.` }) },
    { weight: 1, check: () => s.family.children > 0 && season.goals >= 15,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `DAD GOALS: ${name} Celebrates Every Strike With The Kids In The Stands`,
        body: `The now-famous routine, goal, run to the family section, ${s.family.children > 1 ? "high-five the kids" : "lift the little one"}, has become the league's most wholesome tradition. Cameras cut to the family before the ball even hits the net now.` }) },
    { weight: 0.9, check: () => s.personality === "showman" && s.socialMediaFollowers >= 5,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `BOX OFFICE: Every ${name} Match Is A Show Now`,
        body: `Nutmegs, no-look passes, a celebration catalogue deeper than most players' highlight reels. Purists grumble. Everyone else buys tickets. "I play football," ${name} shrugged, "the theatre is free."` }) },
    { weight: 0.9, check: () => s.personality === "iceman" && season.rating >= 7.5,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `THE MACHINE: ${name} Never Celebrates, Never Blinks, Never Misses`,
        body: `Another ${season.goals}-goal season delivered with the emotional range of a filing cabinet. Teammates say they have seen ${name} smile twice. Both times were at tactics boards.` }) },
    { weight: 0.9, check: () => s.personality === "hothead" && (season.yellowCards >= 8 || season.redCards >= 1),
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `TICKING TIME BOMB: ${name} Walks Disciplinary Tightrope AGAIN`,
        body: `${season.yellowCards} yellows${season.redCards > 0 ? ` and ${season.redCards} red` : ""} this season. The talent is undeniable, the temper is unmissable. The league's referees have reportedly started a group chat.` }) },
    { weight: 1, check: () => s.academyClubName !== undefined && club === s.academyClubName && seasonsAtClub >= 3 && ovr >= 80,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `ONE OF OUR OWN: ${name} Is ${club}'s Greatest Homegrown Story`,
        body: `From the academy pitches to ${season.goals} goals a season, ${name} never needed to leave to become world class. The club shop cannot print the name fast enough. There are babies in this town named after a ${posLower}.` }) },
    { weight: 0.8, check: () => season.goals >= 30 && s.age <= 21,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `WONDERKID ALERT: ${s.age}-Year-Old ${name} Breaks The Scouting Apps`,
        body: `${season.goals} goals at ${s.age}. Scouts from every superclub attended the last home game, and one reportedly cried. Comparisons to legends are premature, say pundits, before making seven of them in the same sentence.` }) },
    { weight: 0.7, check: () => s.morale >= 85 && season.rating >= 7.3,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `HAPPIEST MAN IN FOOTBALL: The Secret To ${name}'s Golden Season`,
        body: `Sources close to the player credit "family, sleep, and turning the phone off." Whatever it is, it produced a ${season.rating.toFixed(1)} average rating and the widest grin in the league.` }) },
    { weight: 0.7, check: () => s.weeklyWage >= 400000,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "transfer",
        headline: `${formatWage(s.weeklyWage)} A WEEK: Inside ${name}'s Monster Contract`,
        body: `Leaked figures put ${name} among the best paid players alive. The club insists the deal "reflects performance." The performance this season: ${season.goals} goals, ${season.assists} assists. The accountants have stopped complaining.` }) },
    { weight: 0.6, check: () => s.intStats.isCaptain && (season.intApps || 0) > 0,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `LEADER OF THE NATION: ${name} Wears The ${s.nationality} Armband Like Armour`,
        body: `Since taking the captaincy, ${name} has turned the national side into a family business. Teammates describe the pre-match speeches as "somewhere between a sermon and a heist briefing."` }) },
    { weight: 0.6, check: () => s.purchasedItems.includes("fam_parents_house"),
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `THE PROMISE: ${name} Bought Mum The House, And The Video Broke The Internet`,
        body: `The clip of ${name}'s mother opening her new front door has passed 40 million views. "I told her when I was nine," the player said, and that was all anyone needed. Not a dry eye in the press room.` }) },
    { weight: 0.6, check: () => season.cleanSheets >= 15 && pos === "GK",
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `THE WALL: ${name} Posts ${season.cleanSheets} Clean Sheets, Strikers In Therapy`,
        body: `Opposition forwards have begun passing backwards on sight of ${name}. ${season.cleanSheets} shutouts this season, and at least three saves that appeared to violate physics. The league is investigating the goalkeeper for witchcraft. (It is not.)` }) },
    { weight: 0.6, check: () => s.rival !== null && !s.rival.retired && (s.rivalryIntensity ?? 0) >= 60,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "negative",
        headline: `THE FEUD: ${name} vs ${s.rival!.name} Is Football's Coldest War`,
        body: `No handshake. No eye contact. One suspiciously timed unfollow. The rivalry between ${name} and ${s.rival!.name} now has its own fan wikis, timeline threads, and at least one university thesis.` }) },
    /* Round 473: this used to say "crossed into billionaire territory" and it
       fired at a net worth of 500, which is half a billion, and 500 is a
       number 120 seeded careers never once reached (the richest got to 252).
       So the milestone is now the one the money in this game can actually
       produce, it counts the same three pots the badge case counts, and it
       states a fact rather than an amount nobody has. */
    { weight: 0.5, check: () => s.netWorth + (s.totalAssetValue || 0) + moneyWealth(s) >= 100,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "milestone",
        headline: `NINE FIGURES: ${name}'s Money Now Works Harder Than ${name} Does`,
        body: `Boots, brands, buildings and a market account: added up, what ${name} is worth is a nine figure number. The accountant replied to the news with one line and a full stop. Nobody in the dressing room has stopped bringing it up since.` }) },
    { weight: 0.5, check: () => s.age >= 36 && season.goals >= 15,
      gen: () => ({ newspaper: pick(NEWSPAPERS), type: "positive",
        headline: `AGELESS: ${s.age}-Year-Old ${name} Refuses To Read The Calendar`,
        body: `${season.goals} goals at ${s.age}. Nutritionists want the meal plan, scientists want the bloodwork, defenders want it to stop. "I will retire when it stops being fun," ${name} smiled, ominously, at everyone under 30.` }) },
  ];

  /* Round 473: the column runs every season, because "headlines at every
     step" is on his list and until now nobody was ever on the other side of
     them. The paper never gets taller than it already could: the templates
     used to hand back one story or two, and now the column takes the second
     slot, so it is always the column plus one story and never three cards. */
  const out: NewsArticle[] = [];
  const column = soccerCriticArticle(s, season, NEWSPAPERS);
  if (column) {
    out.push({
      newspaper: column.paper,
      type: column.hostile ? "negative" : "positive",
      headline: column.headline,
      body: column.body,
    });
  }

  const eligible = templates.filter(t => t.check());
  if (eligible.length === 0) return out;

  /* Round 1327: the stories are drawn by weight, without replacement, from a stream keyed to this career and this
     season, so a weight is a chance and not a rank. Before, the shuffle was sorted by weight: a story under weight 1
     printed only when no weight 1 story qualified, and a second tab printed another paper. The story bodies still
     draw their details from Math.random. */
  const rng = keyedRng(`${soccerDeckIdentity(s)}|${season.year}|news`);
  const count = out.length === 0 && eligible.length >= 2 && rng() < 0.5 ? 2 : 1;
  const pool = [...eligible];
  for (let n = 0; n < count && pool.length > 0; n += 1) {
    let r = rng() * pool.reduce((sum, t) => sum + t.weight, 0);
    let at = pool.length - 1;
    for (let i = 0; i < pool.length; i += 1) { if (r < pool[i].weight) { at = i; break; } r -= pool[i].weight; }
    out.push(pool.splice(at, 1)[0].gen());
  }
  return out;
}

/* ─── Dismiss newspaper ─── */
export function dismissNewspaper(prev: CareerState): CareerState {
  if (readSoccerFarewell(prev) && prev.retired) return prev;
  const s = { ...prev };
  s.pendingNews = [];
  /* Round 850: a conviction saved by an older version sits here with the
     trial year unrecorded, so it gets its row (and its year of money) now.
     Since this round the
     conviction writes that row itself, the age check finds it, and nothing
     is added twice. */
  if (!s.pendingSummary && (s.prisonSeasons ?? 0) > 0) {
    const lastRow = s.seasons[s.seasons.length - 1];
    if (lastRow && lastRow.age < s.age) {
      s.events = [...s.events];
      s.seasons = [...s.seasons, yearOutRow(s, "CONVICTED")];
      recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
      settleSoccerPress(s, s.seasons[s.seasons.length - 1]);
      simulateSeasonFinances(s, s.seasons[s.seasons.length - 1]);
      runTournamentSummer(s, s.seasons[s.seasons.length - 1], s.seasons[s.seasons.length - 1].year, true);
      settleCareerAmbition(s, s.seasons[s.seasons.length - 1]);
      settleCareerPreparation(s, s.seasons[s.seasons.length - 1]);
      settleCupFirstRotation(s, s.seasons[s.seasons.length - 1]);
      Object.assign(s, recordMentorSeason(s, s.seasons[s.seasons.length - 1]));
    }
  }
  /* ROUND 502: THIS LINE ENDED CAREERS, PERMANENTLY, AND THE PLAYER WAS STILL
     SITTING THERE.
     The newspaper phase is reachable from exactly ONE place, the corruption
     conviction in advanceProSeason, and that branch returns early WITHOUT
     pushing a season record and without setting pendingSummary (dismissSummary
     nulls it at the end of the previous season). So this unconditional hop to
     season_summary landed on a screen SoccerCareer.tsx only renders when
     pendingSummary is truthy, and whose phase is not in showActionButton, so
     there was no board, no Next Season and no Retire. The state is written to
     localStorage on every change and the loader never touched phase, so a
     reload restored the same dead screen. The only escape was New Career,
     which DELETES the save.
     It was not rare or unlucky: conviction is the only way in here, so every
     conviction did it, and the trial fires on a 50 percent roll once heat is
     at 90.
     Guarded by shape rather than by naming the one offender: never leave the
     player on a screen that cannot draw. If there is nothing to summarise,
     hand the career back in the phase that has the buttons. */
  if (farewellSeasonComplete(s)) s.pendingSummary = s.seasons[s.seasons.length - 1];
  s.phase = s.pendingSummary ? "season_summary" : "playing";
  return s;
}

/* ─── All 24 Random Events ─── */
export function getAllEvents(state: CareerState, forDraw = false): RandomEvent[] {
  /* Release AT: the Youth Mentor card reads the saved mentor, and a damaged one reads as none. */
  if (state.mentor !== undefined && !validMentor(state.mentor)) state = { ...state, mentor: undefined };
  const pos = state.position;
  const isAttacker = ["ST","CAM","LW","RW"].includes(pos);
  return [
    { id: 1, emoji: "⚽", title: "Late Winner!", description: "You score a last-minute winner. The crowd goes wild.",
      category: "positive", choices: [
        { label: "Celebrate wildly", emoji: "🎉", color: "bg-emerald-600", consequence: "Popularity +10, Social media +50k",
          apply: s => { s.popularity = clamp(s.popularity + 10, 0, 100); s.socialMediaFollowers += 0.05; s.events = [...s.events, "⚽ Scored a last-minute winner! Popularity soared"]; return s; } },
        { label: "Stay humble", emoji: "🤝", color: "bg-blue-600", consequence: "Morale +10",
          apply: s => { s.morale = clamp(s.morale + 10, 0, 100); s.events = [...s.events, "⚽ Scored a last-minute winner, stayed humble"]; return s; } },
      ] },
    { id: 2, emoji: "🎙️", title: "Manager Praise", description: "A top manager says in an interview you are one of the best players in your position in the world.",
      category: "positive", choices: [
        { label: "Use it as motivation", emoji: "💪", color: "bg-emerald-600", consequence: "Market value +€5M, All stats +2 next season",
          apply: s => { s.marketValue += 5; s.statBoostNextSeason = addStatBoost(s.statBoostNextSeason, 2); s.events = [...s.events, "🎙️ Top manager praised you, confidence boosted"]; return s; } },
      ] },
    { id: 3, emoji: "©️", title: "Club Captain!", description: "You are voted captain of your club.",
      category: "positive", choices: [
        { label: "Accept the armband", emoji: "💪", color: "bg-emerald-600", consequence: "Leadership role, Morale +10, Popularity +5, Defending +2, Physical +2",
          /* Round 244: the vote lands in the same captaincy truth as the
             earned path, so the armband, the season count and the cabinet
             line all agree wherever it came from. */
          apply: s => { s.events = [...s.events]; awardClubCaptaincy(s, true); s.defending = clamp(s.defending + 2, 20, 99); s.physical = clamp(s.physical + 2, 20, 99); return s; } },
      ] },
    { id: 4, emoji: "🏆", title: "Player of the Month!", description: "You win Player of the Month.",
      category: "positive", choices: [
        { label: "Dedicate it to the team", emoji: "🤝", color: "bg-emerald-600", consequence: "Shooting +1 next season, Market value +€3M",
          apply: s => { s.marketValue += 3; s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) + 1 }; s.events = [...s.events, "🏆 Won Player of the Month"]; return s; } },
      ] },
    { id: 5, emoji: "👟", title: "Sponsorship Deal!", description: "A major sportswear brand offers you a sponsorship deal.",
      category: "positive", choices: [
        /* The named deal pays every season's finish (calcSponsorshipIncome), into the bank and the
           earnings record together. A lump into totalEarnings here counted year one twice in the
           record and never reached the bank. */
        { label: "Sign with Vortex", emoji: "✔️", color: "bg-emerald-600", consequence: "+€2M/year income",
          apply: s => { s.sponsorDeal = "Vortex"; s.events = [...s.events, "👟 Signed the Vortex boot deal"]; return s; } },
        { label: "Sign with Kinetiq", emoji: "✔️", color: "bg-blue-600", consequence: "+€1.5M/year income",
          apply: s => { s.sponsorDeal = "Kinetiq"; s.events = [...s.events, "👟 Signed the Kinetiq boot deal"]; return s; } },
        { label: "Reject all offers", emoji: "✋", color: "bg-muted", consequence: "No deal, stay independent",
          apply: s => { s.events = [...s.events, "👟 Rejected sponsorship offers"]; return s; } },
      ] },
    { id: 6, emoji: "👶", title: "Youth Mentor", description: state.mentor
      ? `Your saved mentorship with generated academy player ${state.mentor.name}: ${state.mentor.status}. Its ${state.mentor.progress}/3 completed mentoring years and history stay in your career.`
      : "A generated 16-year-old academy player needs a mentor. Each season at your shared club with 10+ appearances adds progress. Three mentoring years complete it; a move ends it and keeps its history.",
      category: "positive", choices: [
        { label: state.mentor ? "Remember your academy mentorship" : "Take them under your wing", emoji: "🤝", color: "bg-emerald-600", consequence: state.mentor ? "Popularity +5, morale +5. Keep your existing mentorship and its history" : "Popularity +5, morale +5. Begin your saved academy mentorship",
          apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.morale = clamp(s.morale + 5, 0, 100); s.events = [...s.events, validMentor(s.mentor) ? "🤝 Remembered your saved academy mentorship" : "👶 Mentored a promising youth player"]; return createCareerMentor(s); } },
      ] },
    { id: 7, emoji: "🎯", title: "Puskas Nominee!", description: "You score a Puskas Award-nominated goal.",
      category: "positive", choices: [
        { label: "Take a bow", emoji: "🎉", color: "bg-emerald-600", consequence: "Popularity +15, Social media +100k, Market value +€4M",
          apply: s => { s.popularity = clamp(s.popularity + 15, 0, 100); s.socialMediaFollowers += 0.1; s.marketValue += 4; s.events = [...s.events, "🎯 Scored a Puskas-nominated goal!"]; return s; } },
      ] },
    { id: 8, emoji: "🔟", title: "Number 10 Shirt!", description: "Your manager gives you the number 10 shirt.",
      category: "positive", choices: [
        { label: "Wear it with pride", emoji: "💪", color: "bg-emerald-600",
          consequence: isAttacker ? "Shooting +2, Dribbling +2, Morale +10" : "Morale +10",
          apply: s => {
            if (isAttacker) { s.shooting = clamp(s.shooting + 2, 20, 99); s.dribbling = clamp(s.dribbling + 2, 20, 99); }
            s.morale = clamp(s.morale + 10, 0, 100);
            s.events = [...s.events, "🔟 Given the iconic number 10 shirt"]; return s;
          } },
      ] },
    { id: 9, emoji: "🟥", title: "Red Card Scandal!", description: "You are caught in a red card scandal after a violent foul. Banned for 3 matches.",
      category: "negative", choices: [
        { label: "Accept the ban", emoji: "😔", color: "bg-red-600", consequence: "3-match ban next season, Popularity -5",
          apply: s => { s.pendingSuspensionMatches = serveClubSuspension(0, 0, s.pendingSuspensionMatches).remaining + 3; s.popularity = clamp(s.popularity - 5, 0, 100); s.events = [...s.events, "🟥 Banned 3 matches for violent foul"]; return s; } },
        { label: "Appeal the decision", emoji: "⚖️", color: "bg-amber-600", consequence: "Appeal submitted, result in 3-5 days",
          apply: s => {
            const success = rollCareerChance(s, 0.5, 'Red card appeal', 'Appeal successful', 'Appeal rejected');
            /* a lost appeal leaves the 3-match ban the card printed (it drew 2 to 4, so a lost appeal could shorten it) */
            const banLength = success ? 0 : 3;
            s.pendingAppealResult = { success, banLength };
            s.phase = "red_card_appeal_result";
            return s;
          } },
      ] },
    { id: 10, emoji: "💉", title: "False Doping Accusation", description: "A journalist publishes a story claiming you failed a doping test. It is later proven false but damage is done.",
      category: "negative", choices: [
        { label: "Speak out publicly", emoji: "🎙️", color: "bg-blue-600", consequence: "Market value -€1M but popularity +5",
          apply: s => { s.marketValue = Math.max(0.1, s.marketValue - 1); s.popularity = clamp(s.popularity + 5, 0, 100); s.events = [...s.events, "💉 Fought doping accusation publicly, cleared"]; return s; } },
        { label: "Stay silent, let lawyers handle it", emoji: "🤫", color: "bg-muted", consequence: "Market value -€2M",
          apply: s => { s.marketValue = Math.max(0.1, s.marketValue - 2); s.events = [...s.events, "💉 Doping accusation, stayed silent"]; return s; } },
        { label: "Hold press conference", emoji: "📺", color: "bg-emerald-600", consequence: "Market value +€1M, popularity +10",
          apply: s => { s.marketValue += 1; s.popularity = clamp(s.popularity + 10, 0, 100); s.events = [...s.events, "💉 Press conference, cleared name completely"]; return s; } },
      ] },
    { id: 11, emoji: "🏥", title: "Injury Trouble!", description: seasonCardText(11, state, "An injury this season has left its mark."),
      category: "negative", choices: [
        { label: "Focus on recovery", emoji: "🏥", color: "bg-red-600", consequence: "Pace -2, Morale -10",
          /* the log names the row's injury, as the card does (it used to log a serious hamstring injury whatever the row held) */
          apply: s => { const injury = rowInjury(s); s.pace = clamp(s.pace - 2, 20, 99); s.morale = clamp(s.morale - 10, 0, 100); s.events = [...s.events, `🏥 Took time to recover from ${injury ? withArticle(lowerFirst(injury)) : "an injury"}: Pace -2`]; return s; } },
        { label: "Rush back early", emoji: "⚡", color: "bg-amber-600", consequence: "Pace -1, with a 30% chance of reinjury (Pace -3 instead)",
          apply: s => { if (rollCareerChance(s, 0.3, 'Injury return', 'Reinjury', 'Successful return')) { s.pace = clamp(s.pace - 3, 20, 99); s.events = [...s.events, "🏥 Rushed back, reinjured! Pace -3"]; } else { s.pace = clamp(s.pace - 1, 20, 99); s.events = [...s.events, "🏥 Rushed back successfully: Pace -1"]; } return s; } },
      ] },
    { id: 12, emoji: "👔", title: "New Manager!", description: seasonCardText(12, state, "The club sacks the manager. The new one does not rate you."),
      category: "negative", choices: [
        { label: "Prove yourself in training", emoji: "💪", color: "bg-emerald-600", consequence: "Morale -5, Physical +1 next season",
          apply: s => { s.morale = clamp(s.morale - 5, 0, 100); s.statBoostNextSeason = { ...s.statBoostNextSeason, physical: (s.statBoostNextSeason.physical || 0) + 1 }; s.events = [...s.events, "👔 New manager, training harder"]; return s; } },
        { label: "Accept reduced role", emoji: "😔", color: "bg-muted", consequence: "Morale -10, 4 fewer planned league games next season at this club",
          apply: s => { s.morale = clamp(s.morale - 10, 0, 100); s.events = [...s.events, "👔 Accepted a reduced role: 4 fewer planned league games next season at this club"]; return queueReducedRole(s); } },
      ] },
    { id: 13, emoji: "📸", title: "Party Scandal!", description: "You are photographed at a party the night before a big match. The media goes wild.",
      category: "negative", choices: [
        { label: "Apologize publicly", emoji: "😔", color: "bg-blue-600", consequence: "Popularity -3",
          apply: s => { s.popularity = clamp(s.popularity - 3, 0, 100); s.events = [...s.events, "📸 Party scandal, apologized publicly"]; return s; } },
        { label: "Deny it", emoji: "🤷", color: "bg-muted", consequence: "50% chance: believed, or Popularity -8",
          apply: s => { if (rollCareerChance(s, 0.5, 'Party denial', 'Public believed you', 'Backlash')) { s.events = [...s.events, "📸 Denied party, public believed you"]; } else { s.popularity = clamp(s.popularity - 8, 0, 100); s.events = [...s.events, "📸 Denied party, backlash got worse"]; } return s; } },
        { label: "Laugh it off on social media", emoji: "😂", color: "bg-amber-600", consequence: "Popularity +5, Morale -5",
          apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.morale = clamp(s.morale - 5, 0, 100); s.events = [...s.events, "📸 Laughed off party scandal, fans loved it"]; return s; } },
      ] },
    { id: 14, emoji: "😤", title: "Rival Provocation!", description: "A rival player publicly claims he is better than you in a magazine interview.",
      category: "negative", choices: [
        { label: "Let your feet do the talking", emoji: "⚽", color: "bg-emerald-600", consequence: "All stats +1 next season",
          apply: s => { s.statBoostNextSeason = addStatBoost(s.statBoostNextSeason, 1); s.events = [...s.events, "😤 Rival provoked you, used it as motivation"]; return s; } },
        { label: "Fire back in the media", emoji: "🎙️", color: "bg-red-600", consequence: "Popularity +5",
          apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.events = [...s.events, "😤 Fired back at rival in media"]; return s; } },
      ] },
    { id: 15, emoji: "📋", title: "Dropped!", description: seasonCardText(15, state, "You are dropped from the starting lineup without explanation."),
      category: "negative", choices: [
        { label: "Demand explanation", emoji: "😠", color: "bg-red-600", consequence: "Morale -5, 50% chance manager explains",
          apply: s => { s.morale = clamp(s.morale - 5, 0, 100); if (rollCareerChance(s, 0.5, 'Manager talks', 'Manager understood', 'Relationship worsened')) { s.events = [...s.events, "📋 Demanded explanation, manager understood"]; } else { s.events = [...s.events, "📋 Demanded explanation, relationship worsened"]; } return s; } },
        { label: "Train harder, fight for place", emoji: "💪", color: "bg-emerald-600", consequence: "Physical +1, Morale +5",
          apply: s => { s.physical = clamp(s.physical + 1, 20, 99); s.morale = clamp(s.morale + 5, 0, 100); s.events = [...s.events, "📋 Dropped, trained harder to fight back"]; return s; } },
      ] },
    { id: 16, emoji: "📝", title: "Contract Breakdown!", description: "Contract talks break down. Club offers less than expected.",
      category: "negative", choices: [
        { label: "Accept lower wage, stay loyal", emoji: "🤝", color: "bg-blue-600", consequence: "Wage -15%, Morale +5",
          apply: s => { s.weeklyWage = Math.round(s.weeklyWage * 0.85); s.morale = clamp(s.morale + 5, 0, 100); s.events = [...s.events, "📝 Accepted lower wage, stayed loyal"]; return s; } },
        { label: "Push for more money", emoji: "💰", color: "bg-amber-600", consequence: soccerWageDemand(state).consequence,
          apply: s => { const demand = soccerWageDemand(s); if (rollCareerChance(s, 0.5, 'Contract negotiation', demand.hit, 'Relationship damaged')) { s.weeklyWage = demand.weeklyWage; s.events = [...s.events, demand.event]; } else { s.morale = clamp(s.morale - 10, 0, 100); s.events = [...s.events, "📝 Pushed too hard, relationship damaged"]; } return s; } },
        { label: "Walk away when contract expires", emoji: "🚶", color: "bg-red-600", consequence: "Contract not renewed, become free agent sooner",
          apply: s => { s.contractYearsLeft = Math.min(s.contractYearsLeft, 1); s.events = [...s.events, "📝 Walking away, will leave on free"]; return s; } },
      ] },
    { id: 17, emoji: "🇺🇳", title: "International Call-Up!", description: "You receive your first call-up to the national team.",
      category: "international", choices: [
        { label: "Accept with pride", emoji: "🏳️", color: "bg-emerald-600", consequence: "International career begins, Morale +15",
          /* Round 1327: this card is never drawn now (the normal season step calls up whoever has
             earned it). A card already on screen in an older save still answers, and records the debut the way that
             call up does. */
          apply: s => { s.internationalCareer = true; s.intStats = { ...s.intStats, debutYear: eventSeasonIndex(s), debutAge: s.age }; s.morale = clamp(s.morale + 15, 0, 100); s.events = [...s.events, `🇺🇳 Called up to ${s.nationality} national team!`]; return s; } },
      ] },
    { id: 18, emoji: "🥅", title: "First International Goal!", description: "You scored in your first season for your country.",
      category: "international", choices: [
        { label: "Celebrate for the nation", emoji: "🎉", color: "bg-emerald-600", consequence: "Social media +75k, Popularity +10",
          apply: s => { s.popularity = clamp(s.popularity + 10, 0, 100); s.socialMediaFollowers += 0.075; s.events = [...s.events, `🥅 Scored in your first season for ${s.nationality}!`]; return s; } },
      ] },
    { id: 19, emoji: "🏆❌", title: "World Cup Snub!", description: seasonCardText(19, state, "You are left out of the World Cup squad."),
      category: "international", choices: [
        { label: "Accept decision gracefully", emoji: "😔", color: "bg-blue-600", consequence: "Morale -5",
          apply: s => { s.morale = clamp(s.morale - 5, 0, 100); s.events = [...s.events, "🏆❌ Left out of World Cup, accepted it"]; return s; } },
        { label: "Publicly question manager", emoji: "🎙️", color: "bg-amber-600", consequence: "Popularity +5, Morale -10",
          apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.morale = clamp(s.morale - 10, 0, 100); s.events = [...s.events, "🏆❌ Publicly questioned World Cup snub"]; return s; } },
        { label: "Retire from internationals", emoji: "🚶", color: "bg-red-600", consequence: "International career ends",
          apply: s => { s.internationalCareer = false; s.intStats = { ...s.intStats, isRetired: true }; s.events = [...s.events, "🏆❌ Retired from international football in protest"]; return s; } },
      ] },
    { id: 20, emoji: "❤️", title: "Love Interest", description: "You meet someone special and get into a relationship.",
      category: "life", choices: [
        { label: "Start dating", emoji: "💕", color: "bg-pink-600", consequence: "Morale +10, now in a relationship",
          apply: s => { s.hasRelationship = true; s.morale = clamp(s.morale + 10, 0, 100); s.events = [...s.events, "❤️ Started a relationship"]; return s; } },
        { label: "Focus on football", emoji: "⚽", color: "bg-muted", consequence: "No change, stay focused",
          apply: s => { s.events = [...s.events, "❤️ Chose to focus on football"]; return s; } },
      ] },
    { id: 21, emoji: "🏥💔", title: "Family Emergency", description: "A family member is seriously ill.",
      category: "life", choices: [
        { label: "Take time away", emoji: "✈️", color: "bg-blue-600", consequence: "Morale -5 but family support, Physical +1",
          apply: s => { s.morale = clamp(s.morale - 5, 0, 100); s.physical = clamp(s.physical + 1, 20, 99); s.events = [...s.events, "🏥💔 Took time to be with family"]; return s; } },
        { label: "Push through and play", emoji: "💪", color: "bg-amber-600", consequence: "Morale -15, appearances maintained",
          apply: s => { s.morale = clamp(s.morale - 15, 0, 100); s.events = [...s.events, "🏥💔 Played through family crisis"]; return s; } },
        { label: "Fly home between matches", emoji: "🛫", color: "bg-emerald-600", consequence: "Morale -8, Physical -1 from travel",
          apply: s => { s.morale = clamp(s.morale - 8, 0, 100); s.physical = clamp(s.physical - 1, 20, 99); s.events = [...s.events, "🏥💔 Flew home between matches for family"]; return s; } },
      ] },
    { id: 22, emoji: "💼", title: "Business Venture", description: "Your agent suggests investing in a restaurant chain. €500k investment.",
      category: "life", choices: [
        { label: "Invest €500k", emoji: "💰", color: "bg-emerald-600", consequence: "Random: +€1M profit or -€500k loss",
          apply: s => { if (rollCareerChance(s, 0.5, 'Business venture', 'EUR 1M profit', 'EUR 500k loss')) { s.netWorth += 1; s.investments = [...s.investments, "Restaurant Chain ✅"]; s.events = [...s.events, "💼 Restaurant investment succeeded! +€1M"]; } else { s.netWorth -= 0.5; s.investments = [...s.investments, "Restaurant Chain ❌"]; s.events = [...s.events, "💼 Restaurant investment failed, lost €500k"]; } return s; } },
        { label: "Pass on it", emoji: "✋", color: "bg-muted", consequence: "No risk, no reward",
          apply: s => { s.events = [...s.events, "💼 Passed on restaurant investment"]; return s; } },
      ] },
    { id: 23, emoji: "🏠", title: "Property Opportunity!", description: `Buy a house in ${state.currentClubCountry} for €2M?`,
      category: "life", choices: [
        { label: "Buy it: €2M", emoji: "🏠", color: "bg-emerald-600", consequence: "Net worth -€2M, Property added, Morale +5",
          apply: s => { s.netWorth -= 2; s.properties = [...s.properties, `House in ${s.currentClubCountry}`]; s.morale = clamp(s.morale + 5, 0, 100); s.events = [...s.events, "🏠 Bought a property"]; return s; } },
        { label: "Save the money", emoji: "💰", color: "bg-muted", consequence: "Smart financial decision",
          apply: s => { s.events = [...s.events, "🏠 Decided to save money instead"]; return s; } },
      ] },
    { id: 24, emoji: "🌍", title: "Brand Ambassador!", description: "You are offered a role as brand ambassador for your country.",
      category: "life", choices: [
        { label: "Accept the role", emoji: "✔️", color: "bg-emerald-600", consequence: "Popularity +20, Followers +2M, Sponsorship income +€1M a year",
          apply: s => { s.popularity = clamp(s.popularity + 20, 0, 100); s.socialMediaFollowers += 2; s.sponsorBonus = Math.round(((s.sponsorBonus ?? 0) + 1) * 100) / 100; s.events = [...s.events, "🌍 Became brand ambassador"]; return s; } },
        { label: "Decline: too distracting", emoji: "✋", color: "bg-muted", consequence: "Focus on football",
          apply: s => { s.events = [...s.events, "🌍 Declined brand ambassador role"]; return s; } },
      ] },
    // Financial events (25-30)
    { id: 25, emoji: "🚗", title: "Supercar Fleet!", description: "You buy a fleet of supercars. Cost: €800k.",
      category: "life", choices: [
        { label: "Buy the fleet 🚗", emoji: "🏎️", color: "bg-red-600", consequence: "Net worth -€800k, Followers +500k, Popularity +3",
          apply: s => { s.netWorth -= 0.8; s.socialMediaFollowers += 0.5; s.popularity = clamp(s.popularity + 3, 0, 100); s.events = [...s.events, "🚗 Bought a supercar fleet, €800k"]; return s; } },
        { label: "Keep it humble", emoji: "✋", color: "bg-muted", consequence: "Save the money",
          apply: s => { s.events = [...s.events, "🚗 Decided not to buy supercars"]; return s; } },
      ] },
    { id: 26, emoji: "📈", title: "Crypto Tip!", description: "A friend tips you on a crypto investment. High risk, high reward.",
      category: "life", choices: [
        { label: "Invest €200k", emoji: "🪙", color: "bg-amber-600", consequence: "Could go 10x (+€2M), double (+€200k) or crash (-€200k)",
          apply: s => { const roll = Math.random(); if (roll < 0.15) { s.netWorth += 2; s.investments = [...s.investments, "Crypto 10x 🚀"]; s.events = [...s.events, "📈 Crypto went 10x! +€2M!"]; } else if (roll < 0.5) { s.netWorth += 0.2; s.investments = [...s.investments, "Crypto 2x"]; s.events = [...s.events, "📈 Crypto doubled, +€200k"]; } else { s.netWorth -= 0.2; s.investments = [...s.investments, "Crypto ❌"]; s.events = [...s.events, "📈 Crypto crashed, lost €200k"]; } return s; } },
        { label: "Stay away from crypto", emoji: "✋", color: "bg-muted", consequence: "Smart move? Or missed opportunity?",
          apply: s => { s.events = [...s.events, "📈 Avoided crypto investment"]; return s; } },
      ] },
    { id: 27, emoji: "🎬", title: "Movie Cameo!", description: "A Hollywood director wants you for a cameo in a blockbuster film.",
      category: "life", choices: [
        { label: "Accept: €500k fee", emoji: "🎬", color: "bg-emerald-600", consequence: "Net worth +€500k, Followers +3M, Popularity +10",
          apply: s => { s.netWorth += 0.5; s.socialMediaFollowers += 3; s.popularity = clamp(s.popularity + 10, 0, 100); s.events = [...s.events, "🎬 Appeared in a blockbuster film!"]; return s; } },
        { label: "Decline: focus on football", emoji: "⚽", color: "bg-muted", consequence: "Stay professional",
          apply: s => { s.events = [...s.events, "🎬 Declined movie cameo"]; return s; } },
      ] },
    { id: 28, emoji: "🏦", title: "Financial Advisor", description: "Your financial advisor recommends diversifying into real estate funds.",
      category: "life", choices: [
        { label: "Invest €1M", emoji: "🏦", color: "bg-blue-600", consequence: "Net worth -€1M, Income +€150k a year, Fund added to your investments",
          apply: s => { s.netWorth -= 1; s.investments = [...s.investments, "Real Estate Fund"]; s.sponsorBonus = Math.round(((s.sponsorBonus ?? 0) + 0.15) * 100) / 100; s.events = [...s.events, "🏦 Invested in real estate fund"]; return s; } },
        { label: "Keep cash liquid", emoji: "💵", color: "bg-muted", consequence: "No investment made",
          apply: s => { s.events = [...s.events, "🏦 Kept cash instead of investing"]; return s; } },
      ] },
    { id: 29, emoji: "💎", title: "Luxury Watch Collection!", description: "A limited edition watch collection is available. €400k for a set of three.",
      category: "life", choices: [
        { label: "Buy them: €400k", emoji: "⌚", color: "bg-amber-600", consequence: "Net worth -€400k, Status symbol, Followers +200k",
          apply: s => { s.netWorth -= 0.4; s.socialMediaFollowers += 0.2; s.events = [...s.events, "💎 Bought luxury watch collection"]; return s; } },
        { label: "Not worth it", emoji: "✋", color: "bg-muted", consequence: "Save the money",
          apply: s => { s.events = [...s.events, "💎 Declined watch collection"]; return s; } },
      ] },
    { id: 30, emoji: "🎮", title: "Gaming Brand Deal!", description: "A gaming company offers you a brand deal to stream and promote their games.",
      category: "life", choices: [
        { label: "Sign the deal: €300k/year", emoji: "🎮", color: "bg-purple-600", consequence: "Income +€300k a year, Followers +1M",
          apply: s => { s.sponsorBonus = Math.round(((s.sponsorBonus ?? 0) + 0.3) * 100) / 100; s.socialMediaFollowers += 1; s.events = [...s.events, "🎮 Signed gaming brand deal"]; return s; } },
        { label: "Not my thing", emoji: "✋", color: "bg-muted", consequence: "Stay focused on football",
          apply: s => { s.events = [...s.events, "🎮 Declined gaming brand deal"]; return s; } },
      ] },
    // New life events (31-40)
    { id: 31, emoji: "👗", title: "Met Gala Invitation!", description: "You are invited to the Met Gala, the most exclusive fashion event in the world.",
      category: "life", choices: [
        { label: "Attend in style", emoji: "✨", color: "bg-pink-600", consequence: "Followers +500k, Popularity +8",
          apply: s => { s.socialMediaFollowers += 0.5; s.popularity = clamp(s.popularity + 8, 0, 100); s.events = [...s.events, "👗 Attended the Met Gala, went viral"]; return s; } },
        { label: "Skip it: not my scene", emoji: "✋", color: "bg-muted", consequence: "Stay low-key",
          apply: s => { s.events = [...s.events, "👗 Declined Met Gala invitation"]; return s; } },
      ] },
    { id: 32, emoji: "🎥", title: "Documentary Crew!", description: "A documentary crew wants to follow your entire season for a Netflix-style series.",
      category: "life", choices: [
        { label: "Let them in", emoji: "📹", color: "bg-emerald-600", consequence: "Followers +2M, Legacy +5, Popularity +10",
          apply: s => { s.socialMediaFollowers += 2; s.integrityBonus += 5; s.popularity = clamp(s.popularity + 10, 0, 100); s.events = [...s.events, "🎥 Documentary aired, massive following boost"]; return s; } },
        { label: "Too much pressure", emoji: "🚫", color: "bg-muted", consequence: "Privacy maintained",
          apply: s => { s.events = [...s.events, "🎥 Declined documentary crew"]; return s; } },
      ] },
    { id: 33, emoji: "📺", title: "TV Show Appearance!", description: "You are invited to appear on a popular late-night talk show.",
      category: "life", choices: [
        { label: "Go on the show", emoji: "🎤", color: "bg-blue-600", consequence: "Followers +1M, Popularity +5",
          apply: s => { s.socialMediaFollowers += 1; s.popularity = clamp(s.popularity + 5, 0, 100); s.events = [...s.events, "📺 Appeared on a popular TV show"]; return s; } },
        { label: "Decline: camera shy", emoji: "✋", color: "bg-muted", consequence: "No change",
          apply: s => { s.events = [...s.events, "📺 Declined TV show appearance"]; return s; } },
      ] },
    { id: 34, emoji: "🛣️", title: "Street Named After You!", description: "Your hometown council wants to name a street after you.",
      category: "life", choices: [
        { label: "Attend the ceremony", emoji: "🎉", color: "bg-amber-600", consequence: "Legacy +8, Morale +10",
          apply: s => { s.integrityBonus += 8; s.morale = clamp(s.morale + 10, 0, 100); s.events = [...s.events, "🛣️ Your hometown named a street after you!"]; return s; } },
      ] },
    { id: 35, emoji: "🏅", title: "National Honour!", description: `You are awarded a national honour (MBE/equivalent) by ${state.nationality} for services to sport.`,
      category: "life", choices: [
        { label: "Accept with pride", emoji: "👑", color: "bg-amber-600", consequence: "Legacy +10, Popularity +10",
          apply: s => { s.integrityBonus += 10; s.popularity = clamp(s.popularity + 10, 0, 100); s.events = [...s.events, `🏅 Awarded national honour by ${s.nationality}`]; return s; } },
      ] },
    { id: 36, emoji: "💰", title: "Forbes Top 10!", description: "Forbes lists you in the top 10 highest-paid athletes in the world.",
      category: "life", choices: [
        { label: "Celebrate the milestone", emoji: "🥂", color: "bg-emerald-600", consequence: "Followers +1M, Popularity +10",
          apply: s => { s.socialMediaFollowers += 1; s.popularity = clamp(s.popularity + 10, 0, 100); s.events = [...s.events, "💰 Forbes Top 10 highest-paid athletes!"]; return s; } },
      ] },
    { id: 37, emoji: "⚽🏫", title: "Football Academy!", description: "You have the opportunity to launch your own football academy for kids in your hometown. Cost: €2M.",
      category: "life", choices: [
        { label: "Launch the academy: €2M", emoji: "🎓", color: "bg-emerald-600", consequence: "Net worth -€2M, Legacy +15, Popularity +15",
          apply: s => { s.netWorth -= 2; s.integrityBonus += 15; s.popularity = clamp(s.popularity + 15, 0, 100); s.events = [...s.events, "⚽🏫 Launched football academy for kids, Legacy +15"]; return s; } },
        { label: "Maybe when I retire", emoji: "⏳", color: "bg-muted", consequence: "Postpone the dream",
          apply: s => { s.events = [...s.events, "⚽🏫 Postponed football academy plans"]; return s; } },
      ] },
    { id: 38, emoji: "😂", title: "Fan Tattoo Goes Viral!", description: "A fan gets a tattoo of your face. The internet explodes.",
      category: "life", choices: [
        { label: "Repost it: legendary", emoji: "📱", color: "bg-purple-600", consequence: "Followers +500k, Popularity +5",
          apply: s => { s.socialMediaFollowers += 0.5; s.popularity = clamp(s.popularity + 5, 0, 100); s.events = [...s.events, "😂 Fan face tattoo went viral, +500k followers"]; return s; } },
        { label: "Pretend you didn't see it", emoji: "🙈", color: "bg-muted", consequence: "Followers +200k, it goes viral anyway",
          apply: s => { s.socialMediaFollowers += 0.2; s.events = [...s.events, "😂 Fan tattoo went viral without your help"]; return s; } },
      ] },
    { id: 39, emoji: "🏛️", title: "Meet the Head of State!", description: `You are invited to meet the President/Prime Minister of ${state.nationality}.`,
      category: "life", choices: [
        { label: "It would be an honour", emoji: "🤝", color: "bg-blue-600", consequence: "Legacy +5, Popularity +5",
          apply: s => { s.integrityBonus += 5; s.popularity = clamp(s.popularity + 5, 0, 100); s.events = [...s.events, `🏛️ Met the head of state of ${s.nationality}`]; return s; } },
        { label: "Politely decline", emoji: "✋", color: "bg-muted", consequence: "Stay out of politics",
          apply: s => { s.events = [...s.events, "🏛️ Declined meeting head of state"]; return s; } },
      ] },
    { id: 40, emoji: "🎬⭐", title: "Movie Star Cameo!", description: "A blockbuster director wants you for a speaking role in their new film. Not just a cameo: actual lines.",
      category: "life", choices: [
        { label: "Lights, camera, action!", emoji: "🎬", color: "bg-emerald-600", consequence: "Followers +3M, Net worth +€800k, Popularity +12",
          apply: s => { s.socialMediaFollowers += 3; s.netWorth += 0.8; s.popularity = clamp(s.popularity + 12, 0, 100); s.events = [...s.events, "🎬⭐ Starred in a blockbuster movie!"]; return s; } },
        { label: "I'm a footballer, not an actor", emoji: "⚽", color: "bg-muted", consequence: "Focus on football",
          apply: s => { s.events = [...s.events, "🎬⭐ Declined movie role"]; return s; } },
      ] },
    ...getExtraEvents(state),
    ...getLifeEvents(state),
    // Round 54: the corruption layer (ids 300-349) and the realism layer
    // (ids 400+). Both self-gate, so no eligibility rules are needed here.
    ...getCorruptionEvents(state, forDraw),
    ...getRealismEvents(state),
    // Round 473: the critic (id 500). Self gating like the rest: it only
    // appears once a career, and only once he has actually turned on you.
    ...getCriticEvents(state),
    /* Round 473: the signature boot (id 501). The follower mark comes off
       SPONSORSHIP_TIERS rather than being repeated at it, so moving that
       table moves the boot with it. */
    ...getBootEvents(state, (SPONSORSHIP_TIERS.find(t => t.tier === "global_ambassador")?.minFollowers ?? 15_000_000) / 1_000_000),
    /* Round 1334: a soccer deck card waiting in the batch, so its answer finds its apply ([] unless the deck is loaded). */
    ...soccerDeckPending(state),
  ];
}

/* ─── Round 725: per event cooldowns ───
   Before this round the only memory the picker had was lastEventId, one id,
   so the same wax statue could be unveiled in back to back seasons and the
   same pigeon adopted twice. Every event now sits out a number of seasons
   after it fires: its own cooldown if the catalog gives one, otherwise the
   default for its category. The season an event fired in is written to
   eventLastFired on the save, keyed by id (or by the story it shares with
   an event in another catalog), and an event is held out while
   (this season minus that season) is at most its cooldown. Priority beats
   (200, 201, 262, 500, 501) keep their place at the front of the queue but are
   held to the same rule. scripts/simCareerLifeCooldowns.mjs measures it. */
export const EVENT_COOLDOWN_DEFAULT: Record<RandomEvent["category"], number> = {
  positive: 1,
  negative: 1,
  international: 1,
  life: 2,
};

export function eventCooldown(e: Pick<RandomEvent, "category" | "cooldown">): number {
  const c = e.cooldown;
  if (typeof c === "number" && Number.isFinite(c) && c >= 0) return Math.floor(c);
  return EVENT_COOLDOWN_DEFAULT[e.category] ?? 1;
}

/** The season index the picker stamps and compares: the year of the season
 *  just played, which every save has carried since the first season. */
export function eventSeasonIndex(s: CareerState): number {
  return s.seasons[s.seasons.length - 1]?.year ?? 0;
}

/** The ledger key: the event id, or the shared story when it has one. */
export function eventLedgerKey(e: Pick<RandomEvent, "id" | "story">): string {
  return e.story ? `story:${e.story}` : String(e.id);
}

export function isEventOnCooldown(s: CareerState, e: RandomEvent, season: number = eventSeasonIndex(s)): boolean {
  const last = s.eventLastFired?.[eventLedgerKey(e)];
  if (typeof last !== "number" || !Number.isFinite(last)) return false;
  return season - last <= eventCooldown(e);
}

/* ─── Round 1327: a fair draw on a keyed stream ───
   The deck used to shuffle with a sort on Math.random, which is not a fair
   shuffle: the cards near the front of the catalog came up about 1.6 times as
   often as they should and the last tenth about 0.6 times. It now takes the
   shared pick of careerEventDeck.ts, one uniform choice per card, from a
   stream keyed to the career and the season, so the same career deals the
   same batch in any tab. The ledger is handed in as null because the filter
   in generateRandomEvents has already held out soccer's per category
   cooldowns; takeFresh still never takes two cards of one story.
   scripts/simSoccerDeckFairness.mjs measures it. */
export function soccerDeckIdentity(state: CareerState): string {
  return `${state.playerName}|${state.era}|${state.nationality}|${state.position}`;
}

/* ─── Round 1327: the cards that narrate the season just played ───
   Ten inline cards state a fact about the season the save just recorded: a
   late winner, a Player of the Month, a red card, an injury, a sacking after a
   bad finish, being dropped, a call up, a goal for your country, a World Cup
   snub. They are dealt only when the season's row holds that fact; a row
   that is not a playing season deals none of them. Card 17 is never dealt:
   the normal season step already calls up whoever has
   earned it, and its own debut screen tells that story. */
const SEASON_CARDS = new Set([1, 4, 7, 9, 11, 12, 15, 17, 18, 19]);

export function cardFitsSeason(id: number, state: CareerState): boolean {
  if (!SEASON_CARDS.has(id)) return true;
  const row = state.seasons[state.seasons.length - 1];
  if (!row || row.type !== "playing") return false;
  switch (id) {
    case 1: return row.goals > 0;
    /* the Puskas Award was first given in 2009, for a goal of the 2008/09 season, so an era career's earlier seasons
       never hold a nominated goal (topendsports.com puskas-award page; puskas.com, Cristiano Ronaldo, the first winner) */
    case 7: return row.goals > 0 && row.year >= 2008;
    case 4: return (state.awards ?? []).some(a => a.name === "Player of the Month" && a.year === row.year);
    case 9: return row.redCards > 0;
    case 11: return typeof row.injury === "string" && row.injury.length > 0;
    /* 12 and 15 happen at the club he is at now, so the row must be that club's season (not a loan he has left) */
    case 12: return row.club === state.currentClub && typeof row.leagueFinish === "number" && typeof row.leagueSize === "number" && row.leagueFinish * 3 > row.leagueSize * 2;
    /* under half his division's league games: two against every other club when the row holds the division's size
       (34 in an 18 club division, the count the season's own row is held to), else the top of the appearance band */
    case 15: return row.club === state.currentClub && typeof row.leagueApps === "number"
      && row.leagueApps * 2 < (typeof row.leagueSize === "number" && row.leagueSize > 1 ? 2 * (row.leagueSize - 1) : projectLeagueApps(99, 1, "", 0).max);
    case 18: return row.intApps > 0 && row.intGoals > 0 && !state.seasons.slice(0, -1).some(r => (r.intApps ?? 0) > 0);
    case 19: {
      const wc = tournamentForYear(state.nationality, row.year);
      return !!wc && wc.kind === "World Cup" && row.tournament === wc.name && row.tournamentResult === "Not Selected";
    }
    default: return false;
  }
}

const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/* "Achilles" is a name and keeps its capital; "ACL" and "MCL" are left alone by the second letter test */
const lowerFirst = (t: string) => (/^(?!Achilles)[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/* "an" before a vowel and before a letter read as a vowel sound in an abbreviation ("an MCL sprain"), and no
   article before a plural ("bruised ribs") */
const withArticle = (t: string) => (/[^s]s$/.test(t) ? t : `${/^([AEIOUaeiou]|[FHLMNRSX][A-Z])/.test(t) ? "an" : "a"} ${t}`);

/** The injury the season's row holds, or null. Card 11's words and its log line both read it. */
function rowInjury(state: CareerState): string | null {
  const row = state.seasons[state.seasons.length - 1];
  return row && row.type === "playing" && typeof row.injury === "string" && row.injury.length > 0 ? row.injury : null;
}

/** The words a narrating card prints, read off the season's row, or the
 *  fallback when the row does not hold the fact (an older saved card). */
function seasonCardText(id: number, state: CareerState, fallback: string): string {
  const row = state.seasons[state.seasons.length - 1];
  if (!row || row.type !== "playing") return fallback;
  if (id === 11 && rowInjury(state)) {
    const injury = lowerFirst(rowInjury(state)!);
    return `Your ${injury} this season ${/[^s]s$/.test(injury) ? "have left their" : "has left its"} mark.`;
  }
  if (id === 12 && typeof row.leagueFinish === "number") return `After finishing ${ordinalOf(row.leagueFinish)}, the club sacks the manager. The new one does not rate you.`;
  if (id === 15 && typeof row.leagueApps === "number") return `Only ${row.leagueApps} league game${row.leagueApps === 1 ? "" : "s"} this season, and now you are dropped from the starting lineup without explanation.`;
  if (id === 19 && row.tournament) return `You are left out of the ${row.tournament} squad.`;
  return fallback;
}

/* Round 1327: "All stats +N next season" adds to every stat's queued boost. Cards 2 and 14 used to assign six keys,
   which wiped a boost already queued (a +2 could land as +1) and the keeper's reflexes with it. */
function addStatBoost(boost: CareerState["statBoostNextSeason"], n: number): CareerState["statBoostNextSeason"] {
  const out = { ...boost };
  for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical", "reflexes"] as const) out[k] = (out[k] || 0) + n;
  return out;
}

export function drawEventBatch(eligible: RandomEvent[], key: string): RandomEvent[] {
  const rng = keyedRng(key);
  const count = 2 + Math.floor(rng() * 3);
  return takeFresh(eligible, count, null, 0, 0, [], rng);
}

/* ─── Generate 2-4 random events for a season ─── */
export function generateRandomEvents(state: CareerState): RandomEvent[] {
  if (state.age < 17) return [];
  const all = getAllEvents(state, true);
  const season = eventSeasonIndex(state);
  const eligible = all.filter(e => {
    if (e.id === state.lastEventId) return false;
    if (isEventOnCooldown(state, e, season)) return false;
    if (!cardFitsSeason(e.id, state)) return false;
    if (e.category === "international") {
      if (e.id === 17 && state.internationalCareer) return false;
      if (e.id === 18 && !state.internationalCareer) return false;
      if (e.id === 19 && !state.internationalCareer) return false;
    }
    if (e.id === 20 && state.hasRelationship) return false;
    if (e.id === 3 && (state.isLeader || (state.isClubCaptain ?? false))) return false;
    if (e.id === 5 && state.sponsorDeal) return false;
    if (e.id === 2 && state.overall < 75) return false;
    if (e.id === 7 && state.overall < 70) return false;
    if (e.id === 24 && state.overall < 78) return false;
    if (e.id === 17 && state.overall < 68) return false;
    // Financial events need enough net worth
    if (e.id === 23 && state.netWorth < 2.5) return false; // Property
    if (e.id === 25 && state.netWorth < 1) return false; // Supercars
    if (e.id === 28 && state.netWorth < 1.5) return false; // Real estate fund
    if (e.id === 29 && state.netWorth < 0.5) return false; // Watch collection
    if (e.id === 27 && state.popularity < 50) return false; // Movie cameo
    if (e.id === 30 && state.socialMediaFollowers < 1) return false; // Gaming deal
    // New events eligibility
    if (e.id === 31 && state.popularity < 60) return false; // Met Gala needs fame
    if (e.id === 32 && state.popularity < 50) return false; // Documentary needs fame
    if (e.id === 33 && state.popularity < 40) return false; // TV show
    if (e.id === 34 && (state.overall < 85 || state.age < 28)) return false; // Street naming, legend status
    if (e.id === 35 && (state.overall < 88 || state.age < 30)) return false; // National honour
    if (e.id === 36 && state.netWorth < 50) return false; // Forbes top 10
    if (e.id === 37 && state.netWorth < 3) return false; // Academy needs €2M+
    if (e.id === 38 && state.socialMediaFollowers < 5) return false; // Fan tattoo needs fame
    if (e.id === 39 && (state.popularity < 70 || state.overall < 85)) return false; // Meet head of state
    if (e.id === 40 && state.popularity < 55) return false; // Movie role
    return true;
  });
  const picked = drawEventBatch(eligible, `${soccerDeckIdentity(state)}|${season}|deck`);
  // Round 49: identity beats (personality reveal, agent signing) always show up
  // the season they become due instead of losing the random draw.
  for (const pid of getPriorityLifeEventIds(state)) {
    if (!picked.some(e => e.id === pid)) {
      const ev = all.find(e => e.id === pid);
      if (ev && !isEventOnCooldown(state, ev, season)) picked.unshift(ev);
    }
  }
  /* Round 473: the column about you is the same kind of beat. It can only
     ever happen once a career and only once he has turned on you, and left in
     the general draw against roughly 180 other events it turned up in one
     career in sixty five, which is not a story anybody would ever see. */
  if (!picked.some(e => e.id === 500)) {
    const column = all.find(e => e.id === 500);
    if (column && !isEventOnCooldown(state, column, season)) picked.unshift(column);
  }
  /* And the signature boot (501), for the same reason: it is gated on being
     an 84 overall at 25 with six seasons behind you and a global following,
     so by the time it is on the table it has been earned and it should not
     then have to win a raffle. */
  if (!picked.some(e => e.id === 501)) {
    const boot = all.find(e => e.id === 501);
    if (boot && !isEventOnCooldown(state, boot, season)) picked.unshift(boot);
  }
  // A player who represented the country this season gets to respond to
  // missing the World Cup. Check the actual selection and respect cooldowns.
  const finals = state.lastTournament;
  const last = state.seasons.at(-1);
  if (last?.intApps > 0 && finals?.year === last.year && finals.kind === "World Cup"
    && finals.nation === state.nationality && finals.name === last.tournament
    && finals.qualified && finals.squad?.called === false && finals.myResult === "Not Selected"
    && !state.intStats.isRetired && !picked.some(e => e.id === 19)) {
    const omission = eligible.find(e => e.id === 19);
    if (omission) picked.unshift(omission);
  }
  // Removing a candidate before a seeded draw shifts unrelated events.
  // If the closed slot actually won, draw just its replacement from the
  // remaining stories. Never put the closed card on cooldown or in a save.
  const closed = picked.indexOf(closedPassport);
  if (closed >= 0) {
    const replacement = takeFresh(eligible, 1, null, 0, 0, picked.map(eventLedgerKey),
      keyedRng(`${soccerDeckIdentity(state)}|${season}|passport-replacement`));
    picked.splice(closed, 1, ...replacement);
  }
  // The passport draw can also land on the former scoring offer. Resolve
  // that slot second, excluding both closed cards and the other winners.
  const bootSlot = picked.indexOf(closedGoldenBoot);
  if (bootSlot >= 0) {
    const replacement = takeFresh(eligible, 1, null, 0, 0, [...picked.map(eventLedgerKey), eventLedgerKey(closedPassport)],
      keyedRng(`${soccerDeckIdentity(state)}|${season}|scoring-replacement`));
    picked.splice(bootSlot, 1, ...replacement);
  }
  /* Round 1334: at most one soccer deck card a summer, from its own keyed stream, FIRST: the old batch keeps its
     order behind it and the last card answered stays the old batch's last ([] unless the deck is loaded). */
  picked.unshift(...soccerDeckSlot(state, season, `${soccerDeckIdentity(state)}|${season}|deckslot`, picked));
  /* Round 725: stamp the season on everything that is about to be shown.
     Every caller hands in its own shallow copy of the career, and the map is
     replaced rather than written into, so the previous state is untouched. */
  if (picked.length > 0) {
    const fired: Record<string, number> = { ...(state.eventLastFired || {}) };
    for (const e of picked) fired[eventLedgerKey(e)] = season;
    state.eventLastFired = fired;
  }
  return picked;
}

/* ─── UCL Simulation ─── */
/* ─── Round 546: the Champions League knockout, actually played ───────────
 *
 * WHAT THIS REPLACED, and why it had to go. The old simulateUCL decided the
 * winner first (`const won = Math.random() < winChance`) and then fabricated a
 * scoreline to fit it: a win drew 1 to 4 goals for and strictly fewer against,
 * a defeat drew a bigger number against. So the score was decoration painted on
 * a coin flip, there were no legs, no aggregate, no draws (a level score could
 * not be generated at all), no extra time and no penalties. The ladder was the
 * hardcoded R16, QF, SF, Final in every season, which is wrong for every year
 * before 2003.
 *
 * A player asked for the second leg on 2026-09-11. Club Manager has played two
 * legged ties since Round 507; this is the flagship, about 1 in 5 of all
 * pageviews, and it was the one Champions League on the site that was not real.
 *
 * WHERE THE FORMAT COMES FROM. src/lib/uclFormatHistory.ts, which already
 * carries roundOf16, koLegs and the away goals window per period from 1955 on,
 * two source verified, and imports nothing so there is no cycle risk. The
 * engine reads it rather than keeping a second copy, per the derived-never-
 * typed rule. That also fixes the ladder for the older years for free.
 *
 * BALANCE DELIBERATELY HELD. The goal model is built from the SAME inputs the
 * old win chance used (overall, the elite bonus, the round difficulty), scaled
 * so a tie comes out at roughly the old per-round advance rate.
 * Player scoring uses a share of the resulting team goals.
 */

/* The inverse normal CDF (uclProbit), the goal expectation of a level match
 * (UCL_BASE_LAMBDA), what a home leg is worth (UCL_HOME_EDGE) and the Poisson
 * draw itself now live in src/lib/soccerCareerContinental.ts, Round 972, so
 * the first stage, these ties and the first stage's calibration read one
 * copy. The probit is still the whole trick: rather than inventing a strength
 * scale and hoping the rates land, solve for the scale that reproduces the
 * old rate exactly. */

// A played European campaign uses the same draw while the
// league is underway and at settlement. Other careers retain the shared
// stream, including the same integer rolls for scorer credit.
function inSeasonEurope(career: CareerState, ledger: PlayedLeague) {
  const start = career.earlyGermanEurope === 1 ? 2005 : 2015;
  if (ledger.year >= 2020 && ledger.year <= 2025) {
    return ledger.germanGroupStatus === 'groups' && usesGermanCupCalendar(career, ledger.year);
  }
  const end = career.germanEuropeThrough === 2019 ? 2019 : 2017;
  return ledger.germanGroupStatus === 'groups' && ledger.year >= start && ledger.year <= end;
}

export function simulateUCL(state: CareerState, season: SeasonRecord, snapshot?: GroupSnapshot): UCLResult {
  const ledger = season.playedLeague;
  if (ledger && inSeasonEurope(state, ledger)) {
    const random = keyedRng('german-europe-1|' + ledger.edition);
    // The first legs start after game 20 or later. Later league results
    // and the summer's attribute growth must never change a played tie.
    const overall = season.ovr ?? (season.ratingPath ? seasonAverageOvr(season.ratingPath) : state.overall);
    const winter = winterLeagueStats(ledger);
    const rating = calcSeasonRating(state.position, winter.apps, winter.goals, winter.assists,
      winter.cleanSheets, overall, season.clubTier, 0, 0.5);
    return simulateClubCampaign({ ...state, overall }, { ...season, ovr: overall }, random,
      { ...winter, rating, ready: ledger.rounds.length >= 20 && winter.apps >= 12 }, snapshot);
  }
  return simulateClubCampaign(state, season, Math.random);
}

function simulateClubCampaign(state: CareerState, season: SeasonRecord, random: () => number,
  winter?: { apps: number; goals: number; rating: number; ready: boolean }, snapshot?: GroupSnapshot): UCLResult {
  const integer = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
  const opponentFrom = (teams: string[]) => teams[Math.floor(random() * teams.length)];
  const uclLegGoals = (lambda: number) => poissonGoals(lambda, random);
  const tier = state.currentClubTier;
  const notIn: UCLResult = { qualified: false, matches: [], result: "N/A", playerGoals: 0, isTopScorer: false };
  const seasonRules = state.historicalLeagueFields === 1;
  const uclYear = seasonRules && Number.isSafeInteger(season.year) ? season.year
    : state.seasons.length > 0 ? state.seasons[state.seasons.length - 1].year + 1 : 2024;
  const entry = clubCupEntry(state, uclYear, currentCupClub(state));
  const route = entry.path && leaguePathView(entry.path, true);
  if (entry.path && !route?.through) {
    return { ...notIn, result: 'Qualifying', competition: entry.competition, cup: 'ucl', qualifying: entry.path };
  }
  if (entry.status === 'out') return notIn;
  /* Round 972: the club's confederation picks the cup. Before this round the
     gate read the tier alone, so a tier 1 or 2 club anywhere in the world
     played the Champions League, and Boca Juniors or LA Galaxy could win it.
     A club with no cup this game models (no such club is above tier 4 today)
     plays none. */
  const cupFor = entry.cup;
  if (!cupFor) return notIn;
  const isUcl = cupFor.cup === "ucl";
  const period = periodFor(uclYear);
  const competition = isUcl ? period.name : cupFor.period!.name;
  /* The probability this game has always given this player at this club in
     the knockout round at this index. It is the TARGET, not a coin to flip:
     the goal expectations below are solved to reproduce it. */
  const targetAt = (roundIndex: number) => clubCupTarget(state, roundIndex);
  // Keep qualification and the play-off on the existing model. A strong
  // season with regular playing time can help the club in the main bracket.
  const form = winter ?? season;
  const formOverall = isUcl && season.type === "playing" && !season.injurySevere
    && (winter ? winter.ready : (season.leagueApps ?? 0) >= 20) ? season.ovr : undefined;
  const scoringForm = formOverall !== undefined && form.apps > 0 && form.rating >= 7.5
    && ["ST", "CAM", "LW", "RW"].includes(state.position)
    ? clamp((form.goals / form.apps - 0.72) / 0.38, 0, 1) * clamp((formOverall - 88) / 8, 0, 1)
    : 0;
  const knockoutForm = formOverall === undefined ? 0
    : seasonPerformanceBoost(formOverall, form.rating) / 3 + scoringForm * 0.025;
  /* Round 972: the old qualification rate (85 percent at tier 1, 35 at tier 2)
     always meant "in the knockout rounds", because nothing came before them,
     and it keeps meaning that. A first stage is now played in front of them,
     solved to the pass rate firstStageTarget gives, and the chance of being in
     the competition at all is the old rate over that pass rate. So the same
     player at the same club reaches the knockouts, and wins the cup, as often
     as before; what is new is the group nights, and going out in them. */
  const reachKnockout = tier === 1 ? 0.85 : 0.35;
  const shape = isUcl ? firstStageShape(uclYear, seasonRules) : null;
  const hasFirstStage = shape !== null && shape.kind !== "none";
  const passTarget = hasFirstStage ? firstStageTarget(targetAt(0), reachKnockout) : 1;
  const qualChance = reachKnockout / passTarget;
  const qualificationRoll = random();
  const groupStatus = season.playedLeague?.germanGroupStatus;
  if (!route && entry.status === 'draw' && (groupStatus ? groupStatus !== 'groups' : qualificationRoll > qualChance)) return notIn;

  /* The ladder the competition really ran that season. Round 546 read it off
     uclFormatHistory; since Round 972 soccerCareerContinental.ts derives it
     from how many clubs came through the first stage, which gives the same
     ladder in every period but 1993-94 (groups straight into one off semi
     finals, where a quarter final that never existed used to be played). The
     1991 and 1992 shape is still the two group winners meeting in the final
     with no semi finals at all. Every cup outside UEFA plays the one
     simplified ladder its card describes. */
  const rounds: string[] = shape ? [...shape.ladder] : [...CONTINENTAL_LADDER];
  const tieLegs = isUcl ? (period.koLegs ?? 1) : 2;
  const finalLegs = isUcl ? 1 : cupFor.period!.finalLegs;
  const legsForRound = (round: string) => round === 'Final' ? finalLegs : round === 'PO' ? 2
    : isUcl && isLisbonRound(state.europeanKnockoutRules, uclYear, round) ? 1 : tieLegs;
  const awayGoalsApply = isUcl && uclYear >= UCL_AWAY_GOALS.introduced && uclYear <= UCL_AWAY_GOALS.lastSeason;

  const phase = winter && (uclYear === 2024 || uclYear === 2025) && shape?.kind === 'leaguePhase' ? season.playedLeague : undefined;
  const useFrenchGroups = usesFrenchDraw(uclYear, state.frenchGroupPots)
    && state.historicalLigue1 === 1 && isUcl && (entry.league ?? state.currentLeague) === 'Ligue 1';
  const prior = useFrenchGroups ? state.seasons.at(-1) : undefined;
  const priorLeague = prior?.year === uclYear - 1 && prior.playedLeague?.league === 'Ligue 1'
    ? readCareerPlayedLeague(prior) : null;
  const groups = useFrenchGroups ? frenchGroupDraw(uclYear, state.currentClub, {
    order: priorLeague ? playedLeagueFinalOrder(priorLeague) ?? undefined : undefined,
    rank: entry.rank, winners: route?.winners, exempt: entry.path?.exempt, holders: entry.reason === 'holders',
  }) : undefined;
  const draw = groups ?? (!phase && winter && season.playedLeague ? germanEuropeanDraw(uclYear,
    bundesligaCalendar(season.playedLeague)?.archivedClub ?? state.currentClub, entry.path?.german === 1,
    !!germanGroupDrawYear(season.playedLeague)) : undefined);
  const french = entry.path?.frenchDirect && frenchPhaseDraw(entry.path);
  if (entry.path?.frenchDirect && !french) return notIn;
  const opponents = phase || french ? [] : draw ? draw.opponents : isUcl
    ? getEraUclOpponents(uclYear).filter(o => o !== state.currentClub)
    : continentalOpponents(FALLBACK_CLUBS, cupFor.confederation, uclYear, state.currentClub);
  if (route && !draw && !french) {
    const excluded = new Set(leaguePathVisitors(uclYear).filter(c => !route.winners.includes(c)
      && c !== entry.path?.exempt).map(clubKeyOf));
    if (entry.path?.german || entry.path?.spanish) {
      // A qualifying opponent cannot return in a group or knockout game.
      for (const team of route.rounds[0][0].teams) excluded.add(clubKeyOf(team));
    }
    excluded.add(clubKeyOf(state.currentClub));
    for (let i = opponents.length - 1; i >= 0; i--) if (excluded.has(clubKeyOf(opponents[i]))) opponents.splice(i, 1);
    for (const winner of route.winners) {
      if (!excluded.has(clubKeyOf(winner)) && !opponents.some(c => clubKeyOf(c) === clubKeyOf(winner))) opponents.push(winner);
    }
  }
  const domestic = groups?.domestic ?? (winter ? new Set(season.playedLeague!.members.map(m => clubKeyOf(m.club))) : undefined);
  const matches: UCLKnockoutMatch[] = [];
  let totalPlayerGoals = 0;
  let legacyPlayerGoals = 0;
  let liveFinal: ReturnType<typeof playEuropeanFinal> = null;
  const usedOpponents = new Set<string>([state.currentClub]);
  if (winter) for (const opponent of opponents) {
    if (clubKeyOf(opponent) === clubKeyOf(state.currentClub)) usedOpponents.add(opponent);
  }
  const isAttacker = ["ST", "CAM", "LW", "RW"].includes(state.position);
  // Finishing and team progression are distinct. A regular scorer below the
  // elite bracket can take a larger share of the same team goals. Do not draw
  // new scores, change qualification or award a proportion of annual goals.
  const finishingForm = formOverall !== undefined && isAttacker && form.apps > 0
    && Number.isFinite(form.goals) && Number.isFinite(form.rating)
    ? clamp((form.goals / form.apps - 0.4) / 0.65, 0, 1)
      * (0.6 + 0.4 * clamp((form.rating - 6.5) / 1.5, 0, 1))
    : 0;
  const playerShare = tournamentGoalShare(state.position, state.overall)
    * (1 + Math.max(scoringForm, finishingForm) * 0.25);

  // Draw the binomial share of the actual goals with the original match roll.
  const playerGoalsFromScore = (goalsFor: number, roll: number) => {
    let probability = (1 - playerShare) ** goalsFor;
    let goals = 0;
    while (goals < goalsFor && roll >= probability) {
      roll -= probability;
      probability *= (goalsFor - goals) * playerShare / ((goals + 1) * (1 - playerShare));
      goals++;
    }
    return goals;
  };
  let playerRoll = 0;
  const legPlayerGoals = (legs: number, goalsFor: number, firstStage = false) => {
    if (state.position === "GK") return 0;
    const share = legs === 2 ? 0.5 : 1;
    playerRoll = random();
    // Consume the same draws as before so team scores and later career rolls stay fixed.
    const legacy = isAttacker ? (playerRoll < 0.4 * share ? integer(1, 2) : 0) : Number(playerRoll < 0.1 * share);
    legacyPlayerGoals += firstStage ? Math.min(legacy, goalsFor) : legacy;
    return playerGoalsFromScore(goalsFor, playerRoll);
  };

  /* Round 972: the first stage. Its opponents come from the same era pool as
     the knockout's and are not met again in it; the club's strength is solved
     from the measured pass curve so it gets through at passTarget. */
  let firstStage: FirstStageResult | undefined;
  let phasePath: ReturnType<typeof playGermanPhase>['path'] | undefined;
  let stageGames = 0;
  const uclScoringAward = (format: FirstStageShape) => {
    const random = keyedRng(`career-european-golden-boot|${uclYear}|${qualificationRoll}`);
    const leadingRivalGoals = leadingUclRivalGoals(format, legsForRound, stageGames, matches.length, random);
    return { leadingRivalGoals, isTopScorer: totalPlayerGoals > leadingRivalGoals };
  };
  const campaignAssists = () => {
    const random = keyedRng(`career-club-cup-assists|${state.playerName}|${season.year}|${season.club}|${cupFor.cup}`);
    const chance = tournamentAssistShare(state.position, season.ovr ?? state.overall);
    const annualAssists = clubCampaignAssistLimit(season, 'playing') ?? 0;
    let total = 0;
    const games = [...(firstStage?.stages ?? []).flatMap(stage => stage.games), ...(liveFinal ? matches.slice(0, -1) : matches)];
    for (const game of games) {
      for (let goal = game.playerGoals; goal < game.goalsFor; goal++) {
        if (random() < chance) total++;
        if (total >= annualAssists) return annualAssists;
      }
    }
    return total;
  };
  if (hasFirstStage && shape) {
    const named: string[] = [];
    for (let i = 0; !phase && !french && i < firstStageOpponentCount(shape); i++) {
      const available = draw?.candidates(i, named) ?? opponents.filter(o => !usedOpponents.has(o) && !domestic?.has(clubKeyOf(o)));
      const o = available.length > 0 ? opponentFrom(available) : `Unknown FC ${i + 1}`;
      usedOpponents.add(o);
      named.push(o);
    }
    const strength = solveStageStrength(shape.curve!, passTarget, targetAt(0));
    if (french && entry.path) {
      const result = playDrawnPhase(french, state.currentClub, entry.path.seed,
        strength, random, goals => legPlayerGoals(2, goals, true), snapshot);
      firstStage = result.stage;
      phasePath = result.path;
    } else if (phase) {
      const result = playGermanPhase(phase.year, bundesligaCalendar(phase)!.archivedClub, phase.club, phase.seed,
        strength, random, goals => legPlayerGoals(2, goals, true), snapshot,
        phase.groupPlans && planGroupScore(phase.edition, phase.groupPlans));
      firstStage = result.stage;
      phasePath = result.path;
    } else {
      const field = germanGroupDrawYear(season.playedLeague) ? season.playedLeague : undefined;
      const change = field?.groupPlans && planGroupScore(field.edition, field.groupPlans);
      firstStage = playFirstStage(shape, state.currentClub, strength, named, random, goals => legPlayerGoals(2, goals, true), snapshot, !!field, change);
      if (field && firstStage.through) phasePath = germanGroupPath(firstStage, field);
    }
    for (const st of firstStage.stages) {
      for (const g of st.games) { totalPlayerGoals += g.playerGoals; stageGames += 1; }
    }
    if (!firstStage.through && !firstStage.playoff) {
      return {
        ...(entry.path ? { qualifying: entry.path } : {}),
        qualified: true, matches, result: shape.kind === "leaguePhase" ? "League Phase" : "Group Stage",
        playerGoals: totalPlayerGoals, playerAssists: campaignAssists(), ...uclScoringAward(shape), competition, cup: cupFor.cup, firstStage,
      };
    }
    /* Ninth to 24th: a two legged play-off for the round of 16 (the format
       table's league phase path), at the first knockout tie's target. */
    if (firstStage.playoff) rounds.unshift("PO");
  }
  const ladder = rounds.filter(r => r !== "PO");

  let out = false;
  for (const round of rounds) {
    if (out) break;
    const available = opponents.filter(o => !usedOpponents.has(o)
      && (round !== 'R16' || !domestic?.has(clubKeyOf(o))));
    const paired = phasePath?.[round];
    // Keep the previous opponent roll in this stream so a change of
    // draw doesn't also shift the stream. Venues can change results.
    if (paired && germanGroupDrawYear(season.playedLeague)) random();
    const opponent = paired?.opponent ?? (groups ? frenchKnockoutOpponent(uclYear, round, available, random())
      : available.length > 0 ? opponentFrom(available) : "Unknown FC");
    usedOpponents.add(opponent);

    if (round === 'Final' && phasePath && season.playedLeague && season.playedEuropeanFinal) {
      liveFinal = playEuropeanFinal(season.playedLeague, europeanFinalField(season.playedLeague, firstStage),
        opponent, season.playedEuropeanFinal);
      if (liveFinal) {
        matches.push(liveFinal.row);
        totalPlayerGoals += liveFinal.mark.scored;
        break;
      }
    }
    const noReturn = paired?.noReturn || (groups && round === 'R16' && suspendedInMarch(uclYear, opponent));
    const legs = legsForRound(round);
    const target = round === "PO"
      ? targetAt(0)
      : targetAt(ladder.indexOf(round)) + knockoutForm;
    /* Aggregate goal difference over N legs is the difference of two Poissons,
       so its mean is 2*N*edge and its variance about 2*N*UCL_BASE_LAMBDA. The
       probability of finishing ahead is therefore about
       Phi(2*N*edge / sqrt(2*N*base)), and inverting that gives the edge that
       lands on the target rate. Solved rather than tuned, so a change to the
       base or the leg count cannot silently move the balance. */
    const spread = Math.sqrt(2 * legs * UCL_BASE_LAMBDA);
    const edge = (uclProbit(target) * spread) / (2 * legs);

    let aggFor = 0;
    let aggAgainst = 0;
    const legRows: UCLKnockoutMatch[] = [];

    for (let leg = 1; leg <= legs; leg++) {
      // Seeded teams in reconstructed draws host the return. Older saves
      // retain the first-leg home convention. Finals stay neutral.
      const home = legs === 2 && (leg === 1 ? (paired?.firstHome ?? true) : paired?.firstHome === false);
      /* Home advantage swaps with the leg, so it cancels across the tie and
         changes the shape of the two nights without moving who goes through. */
      const venue = legs === 2 ? (home ? UCL_HOME_EDGE : -UCL_HOME_EDGE) : 0;
      let gf = uclLegGoals(clamp(UCL_BASE_LAMBDA + edge + venue, 0.25, 3.4));
      let ga = uclLegGoals(clamp(UCL_BASE_LAMBDA - edge - venue, 0.25, 3.4));
      if (phase?.tiePlans && legs === 2) {
        [gf, ga] = tiePlanScore(phase, { round, leg, opponent, home }, [gf, ga]);
      }
      aggFor += gf;
      aggAgainst += ga;
      const pg = legPlayerGoals(legs, gf);
      totalPlayerGoals += pg;
      legRows.push({ opponent, round, leg, home, goalsFor: gf, goalsAgainst: ga, playerGoals: pg, won: false });
      if (noReturn) break;
    }
    if (noReturn) {
      matches.push({ ...legRows[0], returnCancelled: true });
      continue;
    }

    const decider = legRows[legRows.length - 1];
    decider.aggFor = aggFor;
    decider.aggAgainst = aggAgainst;

    // A seeded club can play away first. Use the actual hosts at both
    // 90 and 120 minutes. A one-off final has no away goals.
    const firstLeg = legs === 2 ? legRows[0] : undefined;
    const at90 = clubTieOutcome(firstLeg, decider, awayGoalsApply);

    let through: boolean;
    if (at90.won !== null) {
      through = at90.won;
      decider.decidedBy = at90.byAwayGoals ? 'awayGoals' : 'aggregate';
    } else {
      /* Extra time at the second leg's ground, then penalties. Its goals go
         into leg two and the tie is read again by the season's rule, so in the
         away goals seasons an away goal in extra time counts (a 1-1 extra time
         puts the away side through, as it did for Paris Saint-Germain at
         Chelsea in March 2015) and from 2021-22 it does not. Before this
         review extra time was read on its own goals, so that 1-1 went to
         penalties, while the comment here said away goals counted in it. */
      const etFor = uclLegGoals(clamp(0.34 + edge * 0.25, 0.05, 1.1));
      const etAgainst = uclLegGoals(clamp(0.34 - edge * 0.25, 0.05, 1.1));
      decider.goalsFor += etFor;
      decider.goalsAgainst += etAgainst;
      if (etFor) {
        const playerGoals = playerGoalsFromScore(decider.goalsFor, playerRoll);
        totalPlayerGoals += playerGoals - decider.playerGoals;
        decider.playerGoals = playerGoals;
      }
      decider.afterExtraTime = true;
      decider.etFor = etFor;
      decider.etAgainst = etAgainst;
      aggFor += etFor;
      aggAgainst += etAgainst;
      decider.aggFor = aggFor;
      decider.aggAgainst = aggAgainst;
      const afterEt = clubTieOutcome(firstLeg, decider, awayGoalsApply);
      if (afterEt.won !== null) {
        through = afterEt.won;
        decider.decidedBy = afterEt.byAwayGoals ? 'awayGoals' : 'extraTime';
      } else {
        /* A shootout is close to a coin flip and only slightly weighted. */
        const pensFor = integer(2, 5);
        let pensAgainst = integer(2, 5);
        if (pensFor === pensAgainst) pensAgainst += random() < clamp(0.5 + edge * 0.5, 0.3, 0.7) ? -1 : 1;
        decider.pensFor = pensFor;
        decider.pensAgainst = Math.max(0, pensAgainst);
        through = pensFor > decider.pensAgainst;
        decider.decidedBy = 'penalties';
      }
    }

    decider.won = through;
    matches.push(...legRows);
    if (!through) out = true;
  }

  const decidedRows = matches.filter(m => m.decidedBy !== undefined);
  const last = decidedRows[decidedRows.length - 1] ?? matches[matches.length - 1];
  const result = last.won && last.round === "Final" ? "Winner" :
                 last.round === "Final" ? "Final" :
                 last.round === "SF" ? "Semi-final" :
                 last.round === "QF" ? "Quarter-final" :
                 last.round === "PO" ? "Play-off" : "R16";

  /* The scorer bar rises with the extra nights in a group or league stage. */
  const topScorerBar = 6 + Math.ceil(stageGames * TOP_SCORER_BAR_PER_STAGE_GAME);
  // Preserve the old shared draw for replay. The European award uses its own field.
  const awardRoll = legacyPlayerGoals >= topScorerBar ? random() : qualificationRoll / qualChance;
  const scoringAward = shape ? uclScoringAward(shape) : { isTopScorer: totalPlayerGoals >= topScorerBar && awardRoll < 0.25 };

  return {
    ...(entry.path ? { qualifying: entry.path } : {}),
    ...(groups && matches[0]?.returnCancelled && { frenchSuspension: 1 as const }),
    qualified: true, matches, result, playerGoals: totalPlayerGoals,
    playerAssists: campaignAssists() + (liveFinal?.mark.assists ?? 0), ...scoringAward, competition, cup: cupFor.cup,
    ...(liveFinal && { liveFinalSeal: liveFinal.seal }),
    ...(firstStage ? { firstStage } : {}),
    ...(isUcl ? {} : { simplified: CONTINENTAL_SIMPLIFIED }),
  };
}

/** Round 972: lift the six-goal scorer bar for a longer first stage. */
const TOP_SCORER_BAR_PER_STAGE_GAME = 0.4;

/* ─── Round 834: the awards night, bound for Soccer ───
   The night itself (shortlist, seating, ranking, wider ranking, what the save
   keeps, the speeches' mechanics) is src/lib/careerAwardsNight.ts, shared with
   every career that binds it. Everything below is soccer's: the meters the
   night may move with soccer's own clamps and rounding, the award, the copy,
   and (further down) the scoring and the speeches. */
import {
  runAwardsNight, settleAwardsNight, applySpeech, describeSteps, measureMoves, giveSpeechOnce, givenSpeechOf,
  type AwardsCandidate, type AwardsNight, type AwardsMeter, type AwardsNightSport, type SpeechOption, type MeterStep, type GivenSpeech,
} from "./careerAwardsNight";

type SoccerAwardsMeter = "popularity" | "morale" | "integrityBonus" | "rivalryIntensity" | "socialMediaFollowers" | "marketValue";

const SOCCER_AWARDS_METERS: Record<SoccerAwardsMeter, AwardsMeter<CareerState>> = {
  popularity: { label: "Popularity", add: (s, d) => { s.popularity = clamp(s.popularity + d, 0, 100); }, read: s => s.popularity },
  morale: { label: "Morale", add: (s, d) => { s.morale = clamp(s.morale + d, 0, 100); }, read: s => s.morale },
  integrityBonus: { label: "Integrity", add: (s, d) => { s.integrityBonus += d; }, read: s => s.integrityBonus },
  rivalryIntensity: { label: "Rivalry", add: (s, d) => { s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + d, 0, 100); }, read: s => s.rivalryIntensity ?? 0 },
  /* Round 1023 review: followers are counted in millions (formatFollowers),
     so a move of 3 is three million and the card says "+3M", the way the
     rest of the site writes a follower change ("+1M", "+500k"). */
  socialMediaFollowers: { label: "Followers", add: (s, d) => { s.socialMediaFollowers = Math.round((s.socialMediaFollowers + d) * 100) / 100; }, read: s => s.socialMediaFollowers, show: d => `${d >= 0 ? "+" : "-"}${Math.abs(d) >= 1 ? `${Math.round(Math.abs(d) * 100) / 100}M` : `${Math.round(Math.abs(d) * 1000)}k`}` },
  marketValue: { label: "Market Value", add: (s, d) => { s.marketValue = Math.round((s.marketValue + d) * 10) / 10; }, read: s => s.marketValue, show: d => `${d >= 0 ? "+" : "-"}€${Math.abs(d)}M` },
};

/* Round 834: what winning and a podium do, written once. Before this round the
   card promised "Legacy +20" and "Legacy +5" while the night moved popularity;
   legacy only counts Ballon d'Ors at retirement (calculateLegacy). The review
   found the next untruth: a winner usually sits at or near popularity 100, so
   "+20" landed in full on 5 of 30 real wins. The card now prints what the
   night measured it moved (the night's `moved`), never these numbers. */
const BDOR_WINNER_STEPS: MeterStep<SoccerAwardsMeter>[] = [{ meter: "marketValue", delta: 15 }, { meter: "popularity", delta: 20 }];
const BDOR_PODIUM_STEPS: MeterStep<SoccerAwardsMeter>[] = [{ meter: "popularity", delta: 5 }];

/* The field is the era's real stars (careerEras.ts) until 2032, which is the
   one place on the site an awards night ranks real people, each with goals
   the sim invents for that season. It predates the shared night and is the
   owner's call; the shared module's contract keeps every other sport on
   generated names, and scripts/simCareerAwardsNight.mjs fences this
   declaration to this file. */
export const SOCCER_BALLON_DOR: AwardsNightSport<CareerState, BallonDorNominee, SoccerAwardsMeter, SeasonRecord> = {
  award: { id: "ballon_dor", name: "Ballon d'Or", emoji: "🏅", shortlistSize: 10, widerSize: 30, podiumSize: 3, rivals: "legacy-real-era-stars" },
  meters: SOCCER_AWARDS_METERS,
  winnerSteps: BDOR_WINNER_STEPS,
  podiumSteps: BDOR_PODIUM_STEPS,
  stage: (s, night) => { s.pendingBallonDor = night; },
  recordPlace: (season, place) => { season.ballonDorRank = place; },
  recordWin: season => { season.ballonDor = true; },
  addToCabinet: (s, entry) => { s.awards = [...s.awards, entry]; },
  onPodium: s => { s.bdorSnubFuel = true; }, // the snub storyline can fire next season
  say: (s, line) => { s.events = [...s.events, line]; },
  copy: {
    winnerTitle: "BALLON D'OR WINNER!",
    title: year => `Ballon d'Or ${year}`,
    winnerLine: moved => `The best player in the world!${moved ? ` ${moved}` : ""}`,
    podiumLine: (place, moved) => `You finished ${place === 2 ? "2nd" : "3rd"}!${moved ? ` ${moved}, and this` : " This"} snub could follow you into next season`,
    shortlistLine: place => `You finished ${place}th, close but not enough this year`,
    wider: { before: "Outside the top 10, but you ranked ", after: " in the world's Top 30" },
    notNominated: "You were not nominated this year",
  },
};

/* ─── Ballon d'Or Calculation ─── */

interface RealContender {
  name: string;
  nationality: string;
  position: string;
  club: string;
  baseGoals: [number, number]; // min/max goals range
  startAge: number; // age in 2024
}

/* ─── Generated player name pools by nationality ───

   ROUND 197, A REAL FIND, FIXED: these two banks were combined freely, and
   an audit that enumerated all 1,900 pairings against the 5,622 real players
   baked into the Club Manager worlds found SEVENTY SIX of them landing on a
   living footballer's exact name, Mohamed Salah and Victor Osimhen and
   Lautaro Martinez among them. An invented contender with invented goals
   was therefore able to appear under a real man's name, which is the one
   thing this project has never allowed. The pools are kept ONLY as the
   nationality list they always were; every generated name now comes from
   src/lib/intlNames.ts, whose whole combination space is enumerated by
   scripts/simStartingXi.mjs and proven to collide with nothing real. The
   same audit found four more in the rivalry generator, fixed the same way.

   Do not reintroduce free pairing here. If a name is needed, ask intlNames. */
const GEN_NATIONALITIES = ["Brazil", "France", "England", "Spain", "Germany", "Argentina", "Portugal", "Netherlands", "Italy", "Norway", "Belgium", "Croatia", "Uruguay", "Egypt", "Colombia", "Nigeria", "Senegal", "Japan", "South Korea"];
const GEN_CLUBS = ["Real Madrid", "Man City", "Barcelona", "Bayern Munich", "Arsenal", "Liverpool", "PSG", "Inter Milan", "Chelsea", "Dortmund", "Atletico Madrid", "Juventus", "AC Milan", "Tottenham", "Man United", "Napoli", "Leverkusen"];
const GEN_POSITIONS: Array<{ pos: string; goals: [number, number] }> = [
  { pos: "ST", goals: [18, 40] }, { pos: "LW", goals: [10, 28] }, { pos: "RW", goals: [10, 28] },
  { pos: "CAM", goals: [8, 22] }, { pos: "CM", goals: [4, 14] }, { pos: "CDM", goals: [2, 8] }, { pos: "CB", goals: [1, 5] },
];

/* Round 1318: the one reader of the saved pool of generated rivals (Rounds
   1280 to 1282). Ruling C3 of Release AW: a save part that cannot be verified
   is read as absent. So this never refuses a save; calculateBallonDor reads the
   part only through here and starts a fresh pool in place of one it refuses.
   It checks what those rounds write: version 1, a year no later than lastYear,
   contiguous ids, one live rival per role and slot, unique names, the goal
   range of the rival's position, and a retirement in the year he turns 37,
   or earlier (but after his first year) when his name was taken. */
export function isGeneratedBallonPool(v: unknown, lastYear: number): v is GeneratedBallonPool {
  const record = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
  const integer = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x);
  const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
  if (!record(v) || v.version !== 1 || !integer(v.year) || v.year < 0 || v.year > lastYear
    || !integer(v.nextId) || !Array.isArray(v.entries) || v.entries.length === 0 || v.nextId !== v.entries.length) return false;
  const poolYear = v.year, names = new Set<string>(), activeSlots = new Set<string>();
  for (let index = 0; index < v.entries.length; index++) {
    const entry: unknown = v.entries[index];
    if (!record(entry)) return false;
    const goals = GEN_POSITIONS.find(p => p.pos === entry.position)?.goals;
    if (entry.id !== index || (entry.role !== "primary" && entry.role !== "filler")
      || !integer(entry.slot) || entry.slot < 0 || entry.slot >= (entry.role === "primary" ? 15 : 20)
      || !integer(entry.seed) || entry.seed < 0 || !integer(entry.firstYear) || entry.firstYear < 0 || entry.firstYear > poolYear
      || !integer(entry.entryAge) || entry.entryAge < 19 || entry.entryAge > 28
      || !filled(entry.name) || names.has(entry.name) || !filled(entry.nationality) || !filled(entry.club) || !goals
      || !Array.isArray(entry.baseGoals) || entry.baseGoals.length !== 2
      || entry.baseGoals[0] !== goals[0] || entry.baseGoals[1] !== goals[1]) return false;
    names.add(entry.name);
    if (entry.retiredYear === null) {
      const slot = entry.role + ":" + entry.slot;
      if (entry.entryAge + poolYear - entry.firstYear >= 37 || activeSlots.has(slot)) return false;
      activeSlots.add(slot);
    } else if (!integer(entry.retiredYear) || entry.retiredYear > poolYear || entry.retiredYear <= entry.firstYear
      || entry.retiredYear > entry.firstYear + 37 - entry.entryAge) return false;
  }
  return true;
}

function generateContender(usedNames: Set<string>, seed: number, startAge = rand(19, 28)): RealContender {
  const nat = GEN_NATIONALITIES[(seed * 7 + 3) % GEN_NATIONALITIES.length];
  /* Round 197: names come from the guarded pools now. The loop still walks
     until it finds one this career has not used, so two contenders never
     share a name; the fallback suffix stays for the impossible case where
     a family is exhausted. */
  let name = "";
  for (let i = 0; i < 40; i++) {
    const candidate = intlName(nat, seed + i);
    if (!usedNames.has(candidate)) { name = candidate; break; }
  }
  if (!name) name = `${intlName(nat, seed)} Jr.`;
  const p = GEN_POSITIONS[(seed * 11) % GEN_POSITIONS.length];
  const club = GEN_CLUBS[(seed * 13 + 2) % GEN_CLUBS.length];
  return { name, nationality: nat, position: p.pos, club, baseGoals: p.goals, startAge };
}
type BallonDefender = { position: 'GK' | 'LB' | 'RB'; firstYear: number; seed: number; name: string; club: string; nationality: string; entryAge: number };

function defenderProfile(seed: number) {
  const roll = keyedRng(`ballon-defender|${seed}`);
  const nationality = GEN_NATIONALITIES[Math.floor(roll() * GEN_NATIONALITIES.length)];
  const club = GEN_CLUBS[Math.floor(roll() * GEN_CLUBS.length)];
  return { name: intlName(nationality, seed), club, nationality, entryAge: 19 + Math.floor(roll() * 10) };
}

const BALLOT_BACK_POSITIONS = ['GK', 'LB', 'RB'] as const;

function readBallonDefenders(pool: GeneratedBallonPool, year: number): BallonDefender[] {
  const stored = pool.defensiveEntries;
  if (!Array.isArray(stored) || stored.length > (year - 2031) * 3) return [];
  const seeds = new Set<number>();
  const openings = new Set<string>();
  for (const e of stored) {
    if (!e || !BALLOT_BACK_POSITIONS.includes(e.position) || !Number.isSafeInteger(e.firstYear)
      || e.firstYear < 2032 || e.firstYear > year || !Number.isSafeInteger(e.seed) || e.seed < 0 || e.seed > 0x7fffffff
      || !Number.isInteger(e.entryAge) || e.entryAge < 19 || e.entryAge > 28
      || typeof e.name !== "string" || !e.name.trim() || typeof e.club !== "string" || !e.club.trim()
      || typeof e.nationality !== "string" || !e.nationality.trim() || seeds.has(e.seed) || openings.has(e.position + e.firstYear)) return [];
    seeds.add(e.seed);
    openings.add(e.position + e.firstYear);
  }
  return stored;
}

// The original seven-position entries retain their ids and remain readable by earlier versions.
function futureBallonDefenders(pool: GeneratedBallonPool, year: number, usedNames: Set<string>, careerId: string) {
  const ledger = [...readBallonDefenders(pool, year)];
  const reserved = new Set([...usedNames, ...pool.entries.map(e => e.name), ...ledger.map(e => e.name)]);
  const active = BALLOT_BACK_POSITIONS.flatMap(position => {
    let entry = ledger.slice().reverse().find(e => e.position === position);
    if (!entry || entry.entryAge + year - entry.firstYear >= 37 || usedNames.has(entry.name)) {
      let seed = Math.floor(keyedRng(`ballon-defender|${careerId}|${position}|${year}`)() * 0x40000000);
      let profile = defenderProfile(seed);
      for (let attempt = 0; reserved.has(profile.name) && attempt < 64; attempt++) profile = defenderProfile(++seed);
      if (reserved.has(profile.name)) return [];
      entry = { ...profile, position, firstYear: year, seed };
      ledger.push(entry);
      reserved.add(profile.name);
    }
    usedNames.add(entry.name);
    return [{ ...entry, age: entry.entryAge + year - entry.firstYear }];
  });
  pool.defensiveEntries = ledger;
  return active;
}

const TOP_6_CLUBS = ["Real Madrid", "Man City", "Barcelona", "Bayern Munich", "Arsenal", "Liverpool"];
const LEAGUE_CLUBS: Record<string, string[]> = {
  "Premier League": ["Man City", "Arsenal", "Liverpool", "Man United", "Chelsea", "Tottenham"],
  "La Liga": ["Real Madrid", "Barcelona", "Atletico Madrid"],
  "Bundesliga": ["Bayern Munich", "Dortmund", "Leverkusen"],
  "Serie A": ["Inter Milan", "AC Milan", "Napoli", "Juventus"],
  "Ligue 1": ["PSG"],
};

function getClubLeagueEra(club: string, leagueMap: Record<string, string[]>): string | null {
  for (const [league, clubs] of Object.entries(leagueMap)) {
    if (clubs.includes(club)) return league;
  }
  return null;
}

type BallotPerformance = { apps: number; rating: number; cleanSheets?: number };

function ballotRole(position: string) {
  if (["GK", "CB", "LB", "RB"].includes(position)) return "back";
  if (position === "CDM") return "holding";
  if (position === "CM" || position === "CAM") return "creative";
  return null;
}

function simulatedBallotLine(seed: string, position: string, overall: number, tier: number, goals: number, source: number | { apps: number; assists: number }): { assists: number; performance?: BallotPerformance } {
  const role = ballotRole(position);
  const initialAssists = typeof source === "number" ? 3 + Math.floor(source * 16) : source.assists;
  if (!role) return { assists: initialAssists };
  const roll = keyedRng(seed);
  const apps = typeof source === "number" ? 28 + Math.floor(roll() * 25) : source.apps;
  const assists = typeof source === "number" && role !== "creative" ? calcAssists(position, apps, overall, 1, source) : initialAssists;
  const cleanSheets = role === "back" ? Math.round(apps * (0.20 + roll() * 0.25)) : undefined;
  const rating = calcSeasonRating(position, apps, goals, assists, cleanSheets ?? 0, overall, tier, 0, roll());
  return { assists, performance: { apps, rating, ...(cleanSheets !== undefined ? { cleanSheets } : {}) } };
}

function ballotRolePoints(position: string, tier: number, assists: number, season?: BallotPerformance): number {
  const role = ballotRole(position);
  if (!role || !season || season.apps < 20) return 0;
  const { mean, sd } = soccerField(position);
  // Compare to the position's simulated rating distribution at the same club level.
  const above = Math.max(0, (seasonLevel(season.rating, tier) - mean) / sd - 1);
  const weight = Math.min(1, season.apps / 38);
  const evidence = role === "back" ? Math.max(0, (season.cleanSheets ?? 0) - 8) * 1.3 : Math.min(9, assists * (role === "holding" ? 0.8 : 0.4));
  return Math.min(58, Math.round(weight * (above * (role === "holding" ? 24 : 17) + evidence)));
}

/* Round 1023 review: the rivals the last night judged dominance against, by
   name. Kept beside the engine, never on the save and never read by the game,
   so simBallonDorFairness can hold it against the rivals the card seats on
   every night: judged one man short or one man over, the old outcome checks
   stayed green while the engine judged seasons differently. */
let lastJudged: { year: number; names: string[] } | null = null;
export function lastBallonDorJudged(): { year: number; names: string[] } | null { return lastJudged; }

function calculateBallonDor(state: CareerState, season: SeasonRecord, year: number, world?: WorldSeason): BallonDorResult {
  const competitive = state.competitiveAwards === true;
  const eraTopClubs = getEraTopClubs(year);
  const eraLeagues = getEraLeagueClubs(year);

  /* --- This season's trophy winners, era-correct ---
     Round 130: these used to be picked here, in private, which meant the phone
     could not report them without inventing a second answer. They are decided
     by worldSeasonTick now and simply read here. Same uniform pick over the
     same era pools, so the shape of the award is unchanged. The fallback keeps
     this function usable on its own. */
  const uclWinnerClub = world?.ucl ?? pick(eraTopClubs);
  // One league winner per league
  const leagueWinners: Record<string, string> = {};
  for (const [league, clubs] of Object.entries(eraLeagues)) {
    // Before the first MLS season there is deliberately no such champion.
    // Never create one in the award fallback or advance the main draw stream.
    if (world && state.historicalLeagueFields === 1 && year < 2026 && !world.leagues[league]) continue;
    leagueWinners[league] = world?.leagues?.[league] ?? pick(clubs);
  }
  /* Round 292: a club's honours are a fact of the season, read once and
     handed to every nominee who plays there. Until this round each nominee
     rolled for them privately (85% for a UCL his club had won, 80% for a
     league, and a flat 15% for a cup nobody had decided), so two men at the
     same club could open the ceremony holding different medals, and a club
     could be champions of Europe on the same screen where its own player,
     whose season card said otherwise, had nothing. The world record is
     reconciled with the player's season before this runs, so his club's
     honours here are exactly his own. A save from before this round has no
     cup record, and hands out no cup. */
  const cupWinners: Record<string, string> = world?.cups ?? {};
  const extraClubTitles: string[] = [];
  if (wonClubWorldCup(season)) extraClubTitles.push("Club World Cup");
  if (countCommunityShields([season])) extraClubTitles.push("Shield");
  if (countGermanSupercups([season])) extraClubTitles.push("Supercup");
  // Tournament records carry the winning team even when the player lost
  // or watched from the stands. Personal medals still require participation.
  const clubWorldWinner = readClubWorldCup(season)?.champion;
  const shieldWinner = readCommunityShield(season)?.winner;
  const supercupWinner = readGermanSupercup(season)?.winner;
  const clubHonours = (club: string): string[] => {
    const t: string[] = [];
    const key = clubKeyOf(club);
    const won = (champion?: string) => typeof champion === "string" && clubKeyOf(champion) === key;
    const teammate = won(season.club);
    if (teammate ? season.championsLeague : won(uclWinnerClub)) t.push("UCL");
    const lg = getClubLeagueEra(club, eraLeagues);
    if (teammate ? season.leagueTitle : lg && won(leagueWinners[lg])) t.push("League");
    if (teammate ? season.domesticCup : lg && won(cupWinners[lg])) t.push("Cup");
    if (teammate && season.clubCupTitle) t.push("ClubCup");
    if (won(clubWorldWinner)) t.push("Club World Cup");
    if (won(shieldWinner)) t.push("Shield");
    if (won(supercupWinner)) t.push("Supercup");
    return t;
  };
  const nationsWinner = readNationsLeagueCampaign(season)?.champion;
  // A nation can win the Nations League and a major tournament in one
  // season. Credit both on every teammate's ballot, just as on the player's.
  const intlHonours = (nationality: string): string[] => {
    const titles: string[] = [];
    const it = world?.intl;
    if (it && it.champion === nationality) titles.push(it.name === "World Cup" ? "World Cup" : "Continental");
    if (nationality === nationsWinner) titles.push("Nations League");
    return titles;
  };

  // --- Player eligibility ---
  // The club's internal strength band is not its league division. An
  // appearance earns a score. The same shortlist cutoff applies at every club.
  const hasMajorTrophy = season.leagueTitle || season.championsLeague || season.worldCup || !!season.continentalCup || !!season.clubCupTitle || extraClubTitles.includes("Club World Cup");
  const playerRolePoints = ballotRolePoints(state.position, season.clubTier, season.assists, season);
  const playerCanContend = season.apps > 0;

  // Score honours actually won by this player.
  const playerTrophies: string[] = [];
  if (season.leagueTitle) playerTrophies.push("League");
  if (season.championsLeague) playerTrophies.push("UCL");
  if (season.domesticCup) playerTrophies.push("Cup");
  if (season.worldCup) playerTrophies.push("World Cup");
  if (season.continentalCup) playerTrophies.push("Continental");
  if (season.clubCupTitle) playerTrophies.push("ClubCup");

  if (wonNationsLeague(season)) playerTrophies.push("Nations League");
  playerTrophies.push(...extraClubTitles);
  const playerPoints = playerCanContend
    ? calcBdorPoints(season.goals, season.assists, playerTrophies, playerRolePoints) : 0;

  // --- Generate contender nominees ---
  // New careers blend the next generation into the last known era pool.
  // Saved ballots are never regenerated, and no retirement is claimed for a real player.
  const generation = Math.min(5, Math.max(0, year - 2027));
  const eraStars = getEraStars(year);
  const eraCount = Math.ceil(eraStars.length * (5 - generation) / 5);
  const generatedCount = generation * 3;
  const usedNames = new Set<string>([state.playerName]);
  if (state.rival) usedNames.add(state.rival.name);

  /* Round 1318: a pool the reader refuses is read as absent (ruling C3). */
  const previousPool = isGeneratedBallonPool(state.generatedBallonPool, year - 1) ? state.generatedBallonPool : undefined;
  let generatedPool: GeneratedBallonPool | undefined;
  if (previousPool) {
    generatedPool = {
      ...previousPool, year,
      entries: previousPool.entries.map(entry => ({
        ...entry, baseGoals: [...entry.baseGoals] as [number, number],
        retiredYear: entry.retiredYear === null && entry.entryAge + year - entry.firstYear >= 37 ? entry.firstYear + 37 - entry.entryAge : entry.retiredYear,
      })),
    };
    state.generatedBallonPool = generatedPool;
  }
  const generatedContender = (role: GeneratedBallonCandidate["role"], slot: number, initialSeed: number) => {
    // Consume the existing generated-call age draw; save only the entry age.
    const entryAge = rand(19, 28);
    generatedPool ??= { version: 1, year, nextId: 0, entries: [] };
    const pool = generatedPool;
    let entry = pool.entries.find(row => row.role === role && row.slot === slot && row.retiredYear === null);
    /* Round 1318: a saved rival whose name is already taken this year (the
       career's own rival, say) would be skipped below every year until he
       retired, shifting every later draw. He leaves at once instead, and his
       slot gets a new face from the age already drawn: no extra draw. */
    if (entry && usedNames.has(entry.name)) { entry.retiredYear = year; entry = undefined; }
    if (!entry) {
      const seed = pool.entries.some(row => row.role === role && row.slot === slot) ? 9900 + pool.nextId : initialSeed;
      const reserved = new Set([...usedNames, ...pool.entries.map(row => row.name)]);
      for (const back of readBallonDefenders(pool, year)) reserved.add(back.name);
      const { startAge, ...profile } = generateContender(reserved, seed, entryAge);
      const baseName = profile.name;
      let suffix = 1;
      while (reserved.has(profile.name)) profile.name = baseName + " " + suffix++;
      entry = { ...profile, baseGoals: [...profile.baseGoals] as [number, number], id: pool.nextId++, role, slot, seed, firstYear: year, entryAge: startAge, retiredYear: null };
      pool.entries.push(entry);
    }
    state.generatedBallonPool = pool;
    return { ...entry, generatedId: entry.id, generatedAge: entry.entryAge + year - entry.firstYear };
  };

  // Consume the former reputation draws so later players keep their stat lines.
  let priorDraws = 0;
  const allNomineeData: BallonDorNominee[] = [];
  if (eraCount > 0) {
    for (const star of eraStars.slice(0, eraCount)) {
      if (usedNames.has(star.name)) continue;
      usedNames.add(star.name);
      // Added season-specific entries compete under the same points rules,
      // without shifting the seeded draws of the established contenders.
      const random = star.seasonOnly
        ? keyedRng(`${soccerDeckIdentity(state)}|${year}|${star.name}|season-contender`)
        : Math.random;
      const draw = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
      const goals = draw(star.baseGoals[0], star.baseGoals[1]);
      const assistRoll = random();
      /* Round 130: if the sim has moved him, he is at the club the sim moved
         him to. One truth, shared with the phone's transfer feed. */
      const starClub = worldClubOf(state, star.name) ?? star.club;

      // The honours are the club's, read off the season record, not rolled
      const trophies = clubHonours(starClub);
      trophies.push(...intlHonours(star.nationality));

      const overall = clamp(82 + star.power + draw(-2, 2), 78, 96);
      const { assists, performance } = simulatedBallotLine(`${soccerDeckIdentity(state)}|${year}|${star.name}|ballot`, star.position, overall, 1, goals, assistRoll);
      priorDraws += draw(1, 3);
      const rolePoints = ballotRolePoints(star.position, 1, assists, performance);
      const pts = calcBdorPoints(goals, assists, trophies, rolePoints);
      allNomineeData.push({
        name: star.name, nationality: star.nationality, position: star.position,
        club: starClub, points: pts, goals, assists, trophies, performance, rolePoints, isPlayer: false,
      });
    }
  }
  if (generatedCount > 0) {
    // A stable guarded pool recurs across years as its simulated seasons change.
    for (let i = 0; i < generatedCount; i++) {
      const gen = generatedContender("primary", i, 9900 + i);
      if (usedNames.has(gen.name)) continue;
      usedNames.add(gen.name);
      const goals = rand(gen.baseGoals[0], gen.baseGoals[1]);
      const assistRoll = Math.random();
      const trophies = clubHonours(gen.club);
      trophies.push(...intlHonours(gen.nationality));
      const overall = clamp(rand(83, 93), 75, 95);
      const { assists, performance } = simulatedBallotLine(`${soccerDeckIdentity(state)}|${year}|${gen.name}|ballot`, gen.position, overall, 1, goals, assistRoll);
      const rolePoints = ballotRolePoints(gen.position, 1, assists, performance);
      const pts = calcBdorPoints(goals, assists, trophies, rolePoints);
      allNomineeData.push({
        name: gen.name, nationality: gen.nationality, position: gen.position,
        club: gen.club, points: pts, goals, assists, trophies, performance, rolePoints, isPlayer: false,
        generatedId: gen.generatedId, generatedAge: gen.generatedAge,
      });
    }
  }

  if (year >= 2032 && state.generatedBallonPool) {
    for (const player of futureBallonDefenders(state.generatedBallonPool, year, usedNames, soccerDeckIdentity(state))) {
      const roll = keyedRng(`ballon-defender-season|${soccerDeckIdentity(state)}|${year}|${player.seed}`);
      const overall = 83 + Math.floor(roll() * 11);
      const apps = 28 + Math.floor(roll() * 25);
      const goals = calcGoals(player.position, apps, overall, 1, roll());
      const earnedAssists = calcAssists(player.position, apps, overall, 1, roll());
      const { assists, performance } = simulatedBallotLine(`${soccerDeckIdentity(state)}|${year}|${player.name}|ballot`,
        player.position, overall, 1, goals, { apps, assists: earnedAssists });
      const trophies = clubHonours(player.club);
      trophies.push(...intlHonours(player.nationality));
      const rolePoints = ballotRolePoints(player.position, 1, assists, performance);
      const points = calcBdorPoints(goals, assists, trophies, rolePoints);
      allNomineeData.push({
        name: player.name, nationality: player.nationality, club: player.club, position: player.position,
        goals, assists, performance, trophies, points, rolePoints, isPlayer: false, generatedAge: player.age, generatedDefenderSeed: player.seed,
      });
    }
  }

  // Add rival
  if (state.rival?.lastSeason?.year === year && state.rival.lastSeason.apps > 0) {
    const { goals: rivalGoals, assists: rivalAssists } = state.rival.lastSeason;
    if (!state.rival.retired && state.rival.clubTier <= 2) {
      // Only the original candidate pool consumed these two draws.
      priorDraws += Math.random() + Math.random();
    }
    // The rival holds whatever his club won this season, nothing rolled
    const rivalTrophies = clubHonours(state.rival.club);
    rivalTrophies.push(...intlHonours(state.rival.nationality));
    const { performance } = state.rival.lastSeason;
    const rolePoints = ballotRolePoints(state.rival.position, state.rival.clubTier, rivalAssists, performance);
    const rivalPts = calcBdorPoints(rivalGoals, rivalAssists, rivalTrophies, rolePoints);
    allNomineeData.push({
      name: state.rival.name, nationality: state.rival.nationality, position: state.rival.position,
      club: state.rival.club, points: rivalPts, goals: rivalGoals, assists: rivalAssists, trophies: rivalTrophies, performance, rolePoints, isPlayer: false, isCareerRival: true,
    });
  }

  // Sort all contenders by points descending
  allNomineeData.sort((a, b) => b.points - a.points);

  // Standard voting protects an exceptional season against the nine rivals
  // seated alongside the player. Competitive voting uses raw scores throughout.
  const visibleField = allNomineeData.slice(0, SOCCER_BALLON_DOR.award.shortlistSize - 1);
  lastJudged = { year, names: visibleField.map(n => n.name) };
  const fieldBest = visibleField[0]?.points ?? 0;
  const gaTotal = season.goals + season.assists;
  const trebleSeason = season.leagueTitle && season.championsLeague && season.domesticCup;
  const statMonster = gaTotal >= 55 || season.goals >= 45 || (gaTotal >= 45 && (season.leagueTitle || season.championsLeague || season.worldCup));
  // Outscored every single nominee, the plainest version of "best stats".
  const fieldTopGoals = visibleField.reduce((mx, n) => Math.max(mx, n.goals), 0);
  const outscoredEveryone = season.goals > fieldTopGoals;

  // Standard mode also rewards leading the shortlist in goals with a major,
  // exceptional scoring within 5% of the leader, or a treble within 10%.
  const playerDominant = playerCanContend && (
    playerPoints > fieldBest ||
    (outscoredEveryone && hasMajorTrophy) ||
    (statMonster && playerPoints >= fieldBest * 0.95) ||
    (trebleSeason && playerPoints >= fieldBest * 0.9)
  );

  // Keep the old difficulty draws off the score sheet. Consuming the values
  // here keeps the production bundler from discarding the draws.
  if (!competitive && allNomineeData.length >= 2 && !playerDominant) priorDraws += rand(5, 15) + rand(2, 8);
  if (priorDraws < 0) throw new RangeError("Invalid ballot draw");

  const cutoff = allNomineeData[SOCCER_BALLON_DOR.award.shortlistSize - 1]?.points ?? 0;
  const playerInTop10 = playerCanContend && (playerPoints > cutoff || (!competitive && (playerDominant || statMonster)));
  // The shared ceremony keeps the points from the ballot. A player outside
  // the ten also needs a breakdown when the podium is revealed.
  const vote = { goals: season.goals, assists: season.assists, rolePoints: playerRolePoints,
    trophies: playerTrophies, competitive, eligible: playerCanContend,
    ...(!playerCanContend ? { noAppearances: true as const } : {}) };
  const night = runAwardsNight<BallonDorNominee>(SOCCER_BALLON_DOR.award, year, {
    field: allNomineeData,
    // Add player if nominated (or if the season was flat out dominant)
    player: playerInTop10 ? {
      name: state.playerName, nationality: state.nationality, position: state.position,
      club: state.currentClub, points: playerPoints, goals: season.goals, assists: season.assists, rolePoints: playerRolePoints, trophies: playerTrophies, isPlayer: true,
      performance: ballotRole(state.position) ? { apps: season.apps, rating: season.rating, ...(ballotRole(state.position) === "back" ? { cleanSheets: season.cleanSheets } : {}) } : undefined,
    } : null,
    playerPoints,
    // Filler nominees (only needed if the era pool somehow ran short)
    fill: (shortlist, need) => {
      let fillerSeed = 0;
      while (shortlist.length < need && fillerSeed < 20) {
        const slot = fillerSeed++;
        const gen = generatedContender("filler", slot, year * 31 + slot);
        if (usedNames.has(gen.name)) continue;
        usedNames.add(gen.name);
        const assists = rand(3, 12);
        const goals = rand(5, 15);
        const trophies = clubHonours(gen.club);
        trophies.push(...intlHonours(gen.nationality));
        shortlist.push({
          name: gen.name, nationality: gen.nationality, position: gen.position,
          club: gen.club, points: calcBdorPoints(goals, assists, trophies), goals, assists, rolePoints: 0, trophies, isPlayer: false,
          generatedId: gen.generatedId, generatedAge: gen.generatedAge,
        });
      }
    },
    verdicts: competitive ? [] : [
      // Round 54: a dominant season is untouchable. If the raw numbers say the
      // player owned the year, they lift the trophy, even if a filler nominee
      // landed above them on a technicality.
      (top10, playerRank) => {
        if (playerDominant && playerRank !== 1) {
          const playerEntry = top10.find(n => n.isPlayer);
          if (playerEntry) {
            playerEntry.points = top10[0].points + 0.5;
            playerEntry.protection = "dominant";
          }
        }
      },
      // Round 54 PODIUM FLOOR: even in a year someone else legitimately owned, a
      // monster individual season cannot be shoved down to 8th. 45+ goals, or 55+
      // goal involvements, guarantees at least a podium finish.
      (top10, playerRank) => {
        if (statMonster && playerRank !== null && playerRank > 3) {
          const playerEntry = top10.find(n => n.isPlayer);
          if (playerEntry) {
            const thirdBest = [...top10].sort((a, b) => b.points - a.points)[2];
            playerEntry.points = thirdBest.points + 0.5;
            playerEntry.protection = "podium";
          }
        }
      },
    ],
    // Extended top-30 ranking: strong-but-not-nominated seasons still place in the world top 30
    widerEligible: playerCanContend && playerPoints >= 12,
  });
  return { ...night, vote };
}

/* ─── Flow helper: advance to next phase ─── */
function advanceToNextPhase(s: CareerState, clubs: ClubData[]): CareerState {
  // Check for Ballon d'Or ceremony, always show it
  if (s.pendingBallonDor) {
    s.phase = "ballon_dor";
    return s;
  }
  // Check for international debut screen
  const lastSeason = s.seasons[s.seasons.length - 1];
  if (s.intStats.debutYear === lastSeason?.year && s.phase !== "international_debut" && s.phase !== "world_cup") {
    s.phase = "international_debut";
    return s;
  }
  // Check for the international tournament screen. pendingWorldCup is the
  // pre Round 124 field, still honoured so an old save is not left stranded.
  if ((s.pendingTournament || s.pendingWorldCup) && s.phase !== "world_cup") {
    s.phase = "world_cup";
    return s;
  }
  // Rivalry event
  if (s.pendingRivalryEvent) {
    s.phase = "rivalry_event";
    return s;
  }
  if (farewellSeasonComplete(s)) return manualRetire(s);
  // Social media action, once per season, only during playing phase for pro players
  if (!s.socialMediaActionUsedThisSeason && s.age >= 18 && !s.retired) {
    s.phase = "social_media_action";
    return s;
  }
  // Cover athlete event
  if (s.pendingCoverAthleteEvent) {
    // handled in UI as a special overlay within social_media_action flow
  }
  // Moral dilemma, triggered before random events
  if (tryTriggerMoralDilemma(s)) {
    s.phase = "moral_dilemma";
    return s;
  }
  // Random events
  const events = generateRandomEvents(s);
  if (events.length > 0) {
    s.pendingEvents = events;
    s.phase = "random_events";
    return s;
  }
  // Transfer window
  enterTransferWindow(s, clubs);
  return s;
}

/* ─── Dismiss summary ─── */
export function dismissSummary(prev: CareerState, clubs: ClubData[]): CareerState {
  if (readSoccerFarewell(prev) && prev.retired) return prev;
  const s = { ...prev }; s.pendingSummary = null;
  /* Round 1519: a retired career goes to its ceremony and its choices (or the screen it already chose),
     and a stray flag with nothing behind it plays on. This used to send any flag straight to the retired
     screen, which is the one way a career could end at 26 with no choice (reconcileRetirement says why). */
  if (s.retired && reconcileRetirement(s)) return s;
  return advanceToNextPhase(s, clubs);
}

/* ─── Dismiss Social Media Action phase ─── */
export function dismissSocialMediaPhase(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  /* Round 819: the moral dilemma comes next, the same order advanceToNextPhase
     gives. From the day the dilemmas were added this went straight to the
     random events, and since the social media screen opens every season from
     18, the roll in advanceToNextPhase never ran again: no player saw a
     dilemma after the youth years. Still one roll per season at most: the
     roll in advanceToNextPhase only runs on a season that skips this screen. */
  if (tryTriggerMoralDilemma(s)) {
    s.phase = "moral_dilemma";
    return s;
  }
  // Continue to random events → transfer window
  const events = generateRandomEvents(s);
  if (events.length > 0) {
    s.pendingEvents = events;
    s.phase = "random_events";
    return s;
  }
  enterTransferWindow(s, clubs);
  return s;
}

/* ─── Dismiss Ballon d'Or screen ─── */
export function dismissBallonDor(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  archiveBallonVote(s);
  s.pendingBallonDor = null;
  return advanceToNextPhase(s, clubs);
}

/* 2026-08-05 Ballon d'Or ceremony upgrade: the winner gives a speech.
   Choices are gated in the UI (rival option needs a rival, family option
   needs a child). Effects land on top of the automatic win bonuses. */
export type BdorSpeechChoice = "thank_rival" | "family_on_stage" | "tears" | "greatest_ever";

/* Round 834: the four speeches as shared speech options. The steps run in the
   order the old switch ran them and greatest_ever still draws its one coin
   after the morale step, so every later draw lands where it always did. */
export const SOCCER_BDOR_SPEECHES: SpeechOption<CareerState, SoccerAwardsMeter, BdorSpeechChoice>[] = [
  {
    id: "thank_rival", emoji: "🎤", label: "Thank your rival by name: he made me this good", tone: "gold",
    available: s => !!s.rival && !s.rival.retired,
    effect: [{ meter: "popularity", delta: 12 }, { meter: "integrityBonus", delta: 5 }, { meter: "rivalryIntensity", delta: -20 }],
    line: s => `🎤 On the biggest stage you thanked ${s.rival?.name ?? "your rival"} by name: "he made me this good." The room stood up. The feud will never be the same.`,
  },
  {
    id: "family_on_stage", emoji: "👶", label: "Bring your kid on stage to hold the golden ball", tone: "gold",
    available: s => s.family.children > 0,
    effect: [{ meter: "popularity", delta: 15 }, { meter: "morale", delta: 10 }],
    line: () => "👶 You carried your kid on stage and let them hold the golden ball. Every camera in the theatre wept.",
  },
  {
    id: "tears", emoji: "😭", label: "Cry through the whole thing, thank your youth coach", tone: "gold",
    effect: [{ meter: "popularity", delta: 10 }, { meter: "morale", delta: 8 }],
    line: () => "😭 You cried from the first sentence to the last. The clip of you thanking your youth coach is everywhere.",
  },
  {
    id: "greatest_ever", emoji: "🐐", label: "Declare yourself the greatest to ever do it", tone: "bold",
    effect: [{ meter: "morale", delta: 5 }],
    risk: {
      chance: 0.35,
      hit: [{ meter: "popularity", delta: -10 }, { meter: "rivalryIntensity", delta: 10 }],
      miss: [{ meter: "popularity", delta: 8 }],
    },
    /* Round 1023: words only. speakSoccer adds what the coin really moved. */
    line: (_s, outcome) => outcome === "hit"
      ? '🐐 "I am the greatest to ever do this." Half the room gasped, the pundits fed on it for weeks, but you meant every word.'
      : '🐐 "I am the greatest to ever do this." Delivered with such calm that people just... agreed.',
  },
];

/* Round 1023: a speech's log line says what the speech really did. The two
   gambles (greatest_ever here, call_out_doubters below) used to print the
   number their coin asked for ("Popularity +8", "-10", "+10", "-8") whatever
   the cap let land, so a winner already at popularity 100 read "+8" in his
   log while nothing moved. Their lines are words only now, and this adds the
   meters the coin can move as measured after the clamps ("Popularity -7,
   Rivalry +10."), or nothing when the cap swallowed the whole move. Every
   soccer speech goes through here, on a card and in one step alike, so there
   is one rule for the log line. Returns the line and every measured move, or
   null for an id the list does not carry (nothing moves, nothing is said).
   The draws are applySpeech's own, in its order. */
export function speakSoccer<Id extends string>(
  s: CareerState, options: SpeechOption<CareerState, SoccerAwardsMeter, Id>[], id: Id, rng?: () => number,
): { line: string; moved: MeterStep<SoccerAwardsMeter>[] } | null {
  const option = options.find(o => o.id === id);
  if (!option) return null;
  const said: string[] = [];
  const hush = { meters: SOCCER_AWARDS_METERS, say: (_s: CareerState, l: string) => { said.push(l); } };
  const moved = measureMoves(SOCCER_AWARDS_METERS, s, () => { applySpeech(hush, options, s, id, rng); });
  const coin = new Set((option.risk ? [...option.risk.hit, ...option.risk.miss] : []).map(st => st.meter));
  const told = moved.filter(st => coin.has(st.meter));
  const line = told.length ? `${said[0]} ${describeSteps(SOCCER_AWARDS_METERS, told)}.` : said[0];
  SOCCER_BALLON_DOR.say(s, line);
  return { line, moved };
}

export function applyBdorSpeech(prev: CareerState, choice: BdorSpeechChoice, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  speakSoccer(s, SOCCER_BDOR_SPEECHES, choice);
  archiveBallonVote(s);
  s.pendingBallonDor = null;
  return advanceToNextPhase(s, clubs);
}

/* Round 834: the Ballon d'Or speech is back on the ceremony card. It had no
   buttons from Round 54 (they moved to the World Cup card) until this round:
   applyBdorSpeech above was reachable only from the harnesses, which still
   use it as the one step speech. The card uses the two below instead: the
   speech is given on the card, the card shows what it did, and Continue is
   the ordinary dismissBallonDor. */

/** May the ceremony on screen still offer the winner's speech? Only on the
 *  ceremony itself, only when the player won it, only once, and only for the
 *  season just played: a night that does not belong to the last season on the
 *  record (a stale ceremony an old save is still holding) offers nothing. */
export function bdorSpeechOpen(s: CareerState): boolean {
  const night = s.pendingBallonDor;
  if (s.phase !== "ballon_dor" || !night || night.playerRank !== 1 || night.speech) return false;
  const last = s.seasons[s.seasons.length - 1];
  return !!last && last.year === night.year && last.ballonDor;
}

/** Gives the speech on the card. Applied once: the night keeps which speech
 *  it was, its line and what it measurably moved after the clamps, and a
 *  second call does nothing. The card's line drops the number the log line
 *  prints ("Popularity +8"), which a winner at the cap never gets; the moved
 *  line beside it carries the real one. */
export function giveBdorSpeech(prev: CareerState, choice: BdorSpeechChoice): CareerState {
  return giveSpeechOnce(SOCCER_AWARDS_METERS, SOCCER_BDOR_SPEECHES, prev, choice, {
    open: bdorSpeechOpen,
    speak: s => speakSoccer(s, SOCCER_BDOR_SPEECHES, choice)!,
    keep: (s, speech) => { s.pendingBallonDor = { ...prev.pendingBallonDor!, speech }; },
  });
}

/* ─── Dismiss international debut screen ─── */
export function dismissDebut(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  // Clear the debut trigger by nullifying it so we don't re-show
  s.intStats = { ...s.intStats, debutYear: -1 };
  // Check for the international tournament
  if (s.pendingTournament || s.pendingWorldCup) {
    s.phase = "world_cup";
    return s;
  }
  return advanceToNextPhase(s, clubs);
}

/* ─── Dismiss the international tournament screen ─── */
export function dismissWorldCup(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  s.pendingWorldCup = null;
  s.pendingTournament = null;
  return advanceToNextPhase(s, clubs);
}

/* ─── World Cup winner's speech (Round 54) ───
   BUG FIX: the winner branch of WorldCupResultCard rendered four speech
   buttons that called an `onSpeech` prop the component never received, and
   that branch had no Continue button. Winning the World Cup, the single best
   moment in the game, threw a ReferenceError on click and left the player
   stuck with no way forward. Now the moment has its own real speech with real
   effects, and every path ends by clearing the pending result. */
export type WorldCupSpeechChoice = "for_the_country" | "shirt_to_the_fans" | "call_out_doubters" | "quiet_lap";

/* Round 834: the tournament winner's speech on the shared speech options. Both
   tournament cards draw their buttons from this list, so the button words and
   the effects can no longer drift apart in one copy and not the other. */
export const SOCCER_WORLD_CUP_SPEECHES: SpeechOption<CareerState, SoccerAwardsMeter, WorldCupSpeechChoice>[] = [
  {
    id: "for_the_country", emoji: "🏆", label: "Dedicate it to every kid back home", tone: "gold",
    effect: [{ meter: "popularity", delta: 18 }, { meter: "morale", delta: 12 }, { meter: "socialMediaFollowers", delta: 3 }],
    line: s => `🏆 You dedicated it to every kid in ${s.nationality} playing on a broken pitch right now. A nation lost its mind.`,
  },
  {
    id: "shirt_to_the_fans", emoji: "🎽", label: "Throw your shirt into the away end", tone: "gold",
    effect: [{ meter: "popularity", delta: 14 }, { meter: "morale", delta: 8 }, { meter: "integrityBonus", delta: 6 }],
    line: () => "🎽 You threw the match shirt into the away end and walked off in a training top. That photo is now a mural.",
  },
  {
    id: "call_out_doubters", emoji: "📢", label: "Name the pundits who wrote you off", tone: "bold",
    effect: [{ meter: "morale", delta: 15 }, { meter: "socialMediaFollowers", delta: 4 }],
    risk: {
      chance: 0.4,
      hit: [{ meter: "popularity", delta: -8 }],
      miss: [{ meter: "popularity", delta: 10 }],
    },
    /* Round 1023: words only. speakSoccer adds what the coin really moved. */
    line: (_s, outcome) => outcome === "hit"
      ? '📢 "Where are they now?" Named three pundits live on air. Iconic, petty, and replayed for a decade.'
      : '📢 "Where are they now?" Named three pundits live on air and the whole country cheered.',
  },
  {
    id: "quiet_lap", emoji: "🚶", label: "Say nothing. Walk one slow lap with the trophy", tone: "quiet",
    effect: [{ meter: "morale", delta: 10 }, { meter: "integrityBonus", delta: 10 }, { meter: "popularity", delta: 6 }],
    line: () => "🚶 No speech. You walked one slow lap with the trophy, found your family in row 12, and said nothing at all.",
  },
];

/** The one step speech: given, then the tournament screen is cleared and the
 *  career moves on. The card uses the two below instead; the harnesses still
 *  drive this one. */
export function applyWorldCupSpeech(prev: CareerState, choice: WorldCupSpeechChoice, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  speakSoccer(s, SOCCER_WORLD_CUP_SPEECHES, choice);
  s.pendingWorldCup = null;
  s.pendingTournament = null;
  return advanceToNextPhase(s, clubs);
}

/* Round 1023: the title winner's speech stays on the card, the Ballon d'Or
   speech's shape (giveBdorSpeech). Picking a speech used to call the one step
   above, which cleared the card and moved on in the same tap, so the player
   never saw what his speech did. Now the speech is given on the card, the card
   shows its line and what it measurably moved, and Continue is the ordinary
   dismissWorldCup. The card on screen is the tournament when there is one,
   else the pre Round 124 World Cup result, the same order the page draws. */

/** The result the tournament screen is showing, if any. */
function tournamentOnScreen(s: CareerState): { speech?: unknown; won: boolean } | null {
  if (s.pendingTournament) return { speech: s.pendingTournament.speech, won: s.pendingTournament.myResult === "Winner" };
  if (s.pendingWorldCup) return { speech: s.pendingWorldCup.speech, won: s.pendingWorldCup.result === "Winner" };
  return null;
}

/** May the tournament card still offer the winner's speech? Only on the
 *  tournament screen, only on a title, and only once. */
export function worldCupSpeechOpen(s: CareerState): boolean {
  const t = s.phase === "world_cup" ? tournamentOnScreen(s) : null;
  return !!t && t.won && !givenSpeechOf(t);
}

/** Gives the speech on the card. Applied once: the tournament keeps which
 *  speech it was, its words and what it measurably moved, and a second call
 *  does nothing. */
export function giveWorldCupSpeech(prev: CareerState, choice: WorldCupSpeechChoice): CareerState {
  return giveSpeechOnce(SOCCER_AWARDS_METERS, SOCCER_WORLD_CUP_SPEECHES, prev, choice, {
    open: worldCupSpeechOpen,
    speak: s => speakSoccer(s, SOCCER_WORLD_CUP_SPEECHES, choice)!,
    keep: (s, speech) => {
      if (prev.pendingTournament) s.pendingTournament = { ...prev.pendingTournament, speech };
      else s.pendingWorldCup = { ...prev.pendingWorldCup!, speech };
    },
  });
}

/* ─── Retire from international football ─── */
export function retireFromInternational(prev: CareerState): CareerState {
  const s = { ...prev };
  s.intStats = { ...s.intStats, isRetired: true };
  s.internationalCareer = false;
  s.events = [...s.events, `🇺🇳 Retired from international football (${s.intStats.caps} caps, ${s.intStats.goals} goals)`];
  return s;
}

// Recovered event queues can already have a club decision. Opening the
// market again would replace its offers and count the same season twice.
function finishEventQueue(s: CareerState, clubs: ClubData[]) {
  if (s.transferSituation) s.phase = "transfer_window";
  else enterTransferWindow(s, clubs);
}

/* ─── Apply event choice and advance to next event or transfer window ─── */
export function applyEventChoice(prev: CareerState, choiceIndex: number, clubs: ClubData[]): CareerState {
  const event = prev.pendingEvents[0];
  if (!event) return prev;
  /* Round 667. The page saves the career with JSON.stringify on every change
     and a choice's apply is a function, which JSON drops without a word. A
     save written while an event card was on screen came back with choices
     that held only their label, the card drew as normal, and the tap on a
     choice threw a TypeError in the click handler: the page painted "This
     page broke" and the advance buttons were dead (a player reported it on
     2026-09-25). The choice is resolved from the catalog by the event's id
     first, and an event the catalog no longer carries is skipped rather than
     crashed on. */
  const fromCatalog = getAllEvents(prev).find(e => e.id === event.id);
  // An old queued card can still hold code that adds caps before reload.
  // Recheck current eligibility and never use that stale action.
  // A pre-update queue may still contain the deal, including its old
  // callback. Skip the stale card through the normal queue cleanup below.
  const choice = goldenBootDealClosed(prev, event.id) ? undefined
    : isNationalDecision(event.id) ? nationalDecision(prev, event)?.choices[choiceIndex]
    : fromCatalog?.choices[choiceIndex] ?? event.choices[choiceIndex];
  if (typeof choice?.apply !== "function") {
    const skipped: CareerState = { ...prev, lastEventId: event.id, pendingEvents: prev.pendingEvents.slice(1) };
    /* Round 725: a card skipped here was never answered, so it hands back
       the season it was stamped with when it was drawn. Otherwise a once a
       career event behind a random gate (211, 217 and 219 roll 0.35 every
       time the catalog is built) could be used up by a reload with its card
       on screen. Any older stamp had already run out, or the event could not
       have been drawn, so dropping the entry is the same as restoring it. */
    const stampKey = eventLedgerKey(event);
    if (skipped.eventLastFired?.[stampKey] === eventSeasonIndex(prev)) {
      const ledger = { ...skipped.eventLastFired };
      delete ledger[stampKey];
      skipped.eventLastFired = ledger;
    }
    if (skipped.pendingEvents.length > 0) { skipped.phase = "random_events"; return skipped; }
    finishEventQueue(skipped, clubs);
    return skipped;
  }
  const s = followLoyaltyWage(prev, choice.apply({ ...prev }));
  s.lastEventId = event.id;
  s.pendingEvents = s.pendingEvents.slice(1);
  // A message or morale choice must not reprice an older save made with a
  // different rating formula. Recalculate only when a rating input changes.
  if (s.position !== prev.position || DEVELOPMENT_STATS.some(key => s[key] !== prev[key])) {
    s.overall = calcOverall(s, s.position);
  }
  // Show the appeal result before any remaining event cards.
  if (s.phase === "red_card_appeal_result") return s;
  if (s.pendingEvents.length > 0) {
    s.phase = "random_events";
    return s;
  }
  // All events processed → transfer window
  finishEventQueue(s, clubs);
  return s;
}

/* ─── Dismiss appeal result and continue ─── */
export function dismissAppealResult(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  const result = s.pendingAppealResult;
  if (result) {
    if (result.success) {
      s.events = [...s.events, "⚖️ Appeal Successful. Ban Overturned! Free to play."];
    } else {
      s.pendingSuspensionMatches = serveClubSuspension(0, 0, s.pendingSuspensionMatches).remaining + result.banLength;
      s.popularity = clamp(s.popularity - 5, 0, 100);
      s.events = [...s.events, `⚖️ Appeal Rejected. Must serve ${result.banLength}-match ban.`];
    }
  }
  s.pendingAppealResult = null;
  // Continue to remaining events or transfer window
  if (s.pendingEvents.length > 0) {
    s.phase = "random_events";
    return s;
  }
  finishEventQueue(s, clubs);
  return s;
}

/* ─── Stay at current club ─── */
export function stayAtClub(prev: CareerState): CareerState {
  const s = { ...prev }; s.pendingOffers = []; s.transferSituation = null; s.pendingLoanOffers = null; s.phase = "playing";
  clearTransferBrief(s, prev, projectLeagueApps);
  /* Round 257: refusing to leave when the club has listed you is a real
     choice with a real price. The verdict is read off the situation that was
     still on the state a line ago, so the UI needs no extra plumbing. */
  const was = prev.transferSituation;
  if (was?.type === "frozen_out" && was.mode !== "released") {
    s.frozenOut = 1;
    s.morale = clamp(s.morale - 10, 0, 100);
    s.events = [...s.events, `🧊 Refused to leave ${s.currentClub} after being listed. You train with the group and travel with nobody.`];
  }
  if (s.contractYearsLeft <= 0) {
    const quote = soccerExtensionQuote({ ...s, weeklyWage: loyaltyUncutWage(s) }, 'renewal');
    s.contractYearsLeft = quote.contractYears ?? rand(2, 4);
    s.weeklyWage = quote.weeklyWage;
    Object.assign(s, endLoyaltyCut(prev, s));
    s.events = [...s.events, `📝 Renewed contract with ${s.currentClub} for ${s.contractYearsLeft} ${s.contractYearsLeft === 1 ? 'year' : 'years'}`];
  }
  return s;
}

/* ─── Sign extension ─── */
export function signExtension(prev: CareerState): CareerState {
  const s = { ...prev };
  Object.assign(s, closeLoyaltyForExpiry(s));
  clearTransferBrief(s, prev, projectLeagueApps);
  const quote = soccerExtensionQuote({ ...s, weeklyWage: loyaltyUncutWage(s) });
  const extraYears = quote.contractYears ?? rand(2, 4);
  s.contractYearsLeft = extraYears;
  s.weeklyWage = quote.weeklyWage;
  Object.assign(s, endLoyaltyCut(prev, s));
  s.transferSituation = null; s.pendingLoanOffers = null; s.phase = "playing";
  s.events = [...s.events, `📝 Signed ${extraYears}-year extension with ${s.currentClub} (${formatWage(s.weeklyWage)})`];
  return s;
}

/* ─── Rivalry System Functions ─── */

/* Round 197: the rivalry generator used to pair twenty famous first names
   with twenty famous surnames, which could produce Lucas Silva, Lucas
   Hernandez, Joao Costa and Florian Muller, four men who exist. A career
   rival is invented, so he is named from the guarded pools like every other
   invented man on this site. The nationality list is what remains of the
   old banks, and it decides which naming tradition the rival comes from. */
const RIVAL_NATIONS = ["Brazil","France","England","Spain","Germany","Argentina","Portugal","Netherlands","Italy","Norway","Belgium","Croatia","Uruguay","Egypt","Colombia","Nigeria","Senegal","Japan","South Korea"];

function generateRivalName(): string {
  const nat = pick(RIVAL_NATIONS);
  const fam = familyFor(nat);
  return intlName(nat, rand(0, fam.firsts.length * fam.lasts.length - 1));
}

function createRival(state: CareerState, clubs: ClubData[]): RivalPlayer {
  const rivalYear = state.seasons.length > 0 ? state.seasons[state.seasons.length - 1].year : 2024;
  clubs = adjustClubsForYear(clubs, rivalYear);
  const ovrDiff = rand(-5, 5);
  const rivalOvr = clamp(state.overall + ovrDiff, 45, 95);
  // Pick a different club at appropriate tier
  const tiers = rivalOvr >= 80 ? [1] : rivalOvr >= 70 ? [1, 2] : rivalOvr >= 60 ? [2, 3] : [3, 4];
  const candidates = clubs.filter(c => tiers.includes(c.tier) && c.name !== state.currentClub);
  const rivalClub = candidates.length > 0 ? pick(candidates) : { name: "Unknown FC", tier: 2 };
  // Pick nationality, prefer same region
  const sameNatChance = Math.random();
  const rivalNat = sameNatChance < 0.3 ? state.nationality : pick(Object.keys(FLAG_MAP));
  return {
    name: getEraRivalName(rivalYear),
    nationality: rivalNat,
    position: state.position,
    club: rivalClub.name,
    clubTier: rivalClub.tier,
    overall: rivalOvr,
    careerGoals: 0,
    careerAssists: 0,
    careerApps: 0,
    leagueTitles: 0,
    championsLeagues: 0,
    worldCups: 0,
    ballonDors: 0,
    intCaps: 0,
    intGoals: 0,
    marketValue: calcMarketValue(rivalOvr, state.age, state.position),
    age: state.age + rand(-1, 1),
    retired: false,
  };
}

function simulateRivalSeason(rival: RivalPlayer, clubs: ClubData[], year: number): RivalPlayer {
  clubs = adjustClubsForYear(clubs, year);
  const r = { ...rival };
  if (r.retired) return r;
  r.age += 1;
  // Stat growth similar to player
  if (r.age <= 23) r.overall = clamp(r.overall + rand(1, 3), 45, 95);
  else if (r.age <= 29) r.overall = clamp(r.overall + rand(0, 2), 45, 95);
  else if (r.age <= 33) r.overall = clamp(r.overall + rand(-2, 0), 45, 95);
  else r.overall = clamp(r.overall + rand(-3, -1), 45, 95);
  
  // Club movement
  if (Math.random() < 0.15) {
    const tiers = r.overall >= 82 ? [1] : r.overall >= 72 ? [1, 2] : r.overall >= 62 ? [2, 3] : [3, 4];
    const candidates = clubs.filter(c => tiers.includes(c.tier) && c.name !== r.club);
    if (candidates.length > 0) {
      const destination = pick(candidates);
      r.club = destination.name;
      r.clubTier = destination.tier;
    }
  }
  
  // Season stats
  const apps = rand(20, 36);
  const goals = calcGoals(r.position, apps, r.overall);
  const assists = calcAssists(r.position, apps, r.overall);
  const { performance } = simulatedBallotLine(`${year}|${r.name}|${r.club}|rival-season`, r.position, r.overall, r.clubTier, goals, { apps, assists });
  r.lastSeason = { year, club: r.club, apps, goals, assists, ...(performance && { performance }) };
  r.careerApps += apps;
  r.careerGoals += goals;
  r.careerAssists += assists;
  
  // Trophies
  const clubTier = r.clubTier;
  if (clubTier <= 2 && Math.random() < 0.2 / clubTier) r.leagueTitles += 1;
  // Keep the historical rivalry opportunity and its draw without
  // awarding an invented European title. The actual winner is settled later.
  if (clubTier === 1 && r.overall >= 78 && Math.random() < 0.06) r.standoutSeason = { year, club: r.club };
  if (r.overall >= 80 && Math.random() < 0.04) r.worldCups += 1;
  // Consume the retired award roll to keep the season's random stream in order.
  if (r.overall >= 88) consumeRivalDraw();
  
  // International
  if (r.overall >= 72 && r.age <= 33) {
    const intApps = rand(4, 10);
    r.intCaps += intApps;
    r.intGoals += calcGoals(r.position, intApps);
  }
  
  r.marketValue = calcMarketValue(r.overall, r.age, r.position);
  
  // Retirement
  if ((r.overall < 60 && r.age >= 30) || r.age >= 37) r.retired = true;
  
  return r;
}

const RIVAL_AWARD_MOTIVATION: RivalryEventDef<CareerState, RivalPlayer> = {
  id: 101, emoji: "🏅", title: "Rivalry Motivation",
  description: (_s, r) => `Your rivalry with ${r.name} pushes you to work harder next season.`,
  consequence: "Motivation boost: stats +1 next season",
  when: (_s, r) => r.ballonDors > 0,
  apply: s => {
    s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) + 1, dribbling: (s.statBoostNextSeason.dribbling || 0) + 1 };
    s.morale = clamp(s.morale - 5, 0, 100);
  },
};

// Used only to reserve the historical random draws before Europe is settled.
// The screen, the save and dismissals all use SOCCER_RIVALRY_EVENTS below.
export const SOCCER_PRE_FINAL_RIVALRY_EVENTS: RivalryEventDef<CareerState, RivalPlayer>[] = [
  RIVAL_AWARD_MOTIVATION,
  {
    id: 102, emoji: "🏠", title: "Transfer Battle",
    description: (_s, r) => `You and ${r.name} both want to sign for the same club. The club chose your rival.`,
    consequence: "Morale -5",
    when: () => true,
    apply: s => { s.morale = clamp(s.morale - 5, 0, 100); },
  },
  {
    id: 103, emoji: "🤝", title: "Rival Shows Respect",
    description: (_s, r) => `${r.name} publicly says he respects you as the best player in the world.`,
    consequence: "Popularity +5, Morale +5",
    when: () => true,
    apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.morale = clamp(s.morale + 5, 0, 100); },
  },
  {
    id: 104, emoji: "⚽", title: "Head to Head Victory!",
    description: (_s, r) => `In a head-to-head match you scored twice against ${r.name}'s team.`,
    consequence: "Popularity +5, Confidence boost",
    when: () => true,
    apply: s => { s.popularity = clamp(s.popularity + 5, 0, 100); s.morale = clamp(s.morale + 5, 0, 100); },
  },
  {
    id: 105, emoji: "👋", title: "Rival Retires",
    description: (_s, r) => `${r.name} announces retirement. He calls you the greatest rival of his career.`,
    consequence: "Legacy +10, End of an era",
    when: (_s, r) => r.retired,
    apply: s => { s.popularity = clamp(s.popularity + 10, 0, 100); },
  },
  {
    id: 106, emoji: "🇺🇳", title: "National Team Battle",
    description: (_s, r) => `Both you and ${r.name} are on the same national team. The manager must pick one to start.`,
    consequence: "50/50 outcome",
    when: s => s.internationalCareer,
    apply: (s, r, rng, pushLine, event) => {
      if (event && 'fanVote' in event && event.fanVote === true) {
        const picked = rng() < 0.5;
        s.morale = clamp(s.morale + (picked ? 5 : -5), 0, 100);
        pushLine(picked ? "You won the fan vote!" : `${r.name} won the fan vote.`);
        return;
      }
      if (rng() < 0.5) { s.morale = clamp(s.morale + 5, 0, 100); pushLine(`🇺🇳 Manager chose you over ${r.name}!`); }
      else { s.morale = clamp(s.morale - 5, 0, 100); pushLine(`🇺🇳 Manager chose ${r.name} over you.`); }
    },
  },
  {
    id: 107, emoji: "⭐", title: "Rival Wins Champions League",
    description: (_s, r) => `${r.name} wins the Champions League. You were eliminated in the semis.`,
    consequence: "Morale -5, Motivation boost",
    when: (_s, r) => r.championsLeagues > 0,
    apply: s => {
      s.morale = clamp(s.morale - 5, 0, 100);
      s.statBoostNextSeason = { ...s.statBoostNextSeason, physical: (s.statBoostNextSeason.physical || 0) + 1 };
    },
  },
  {
    id: 108, emoji: "📈", title: "Surpassed Your Rival!",
    description: (s, r) => `For the first time in your career, your overall rating (${s.overall}) has surpassed ${r.name}'s (${r.overall}).`,
    consequence: "Morale +10, Legacy boost",
    when: (s, r) => s.overall > r.overall && s.overall - r.overall >= 2,
    apply: s => { s.morale = clamp(s.morale + 10, 0, 100); },
  },
  // 2026-08-05 rivalry expansion: ten more beats in the saga
  {
    id: 109, emoji: "😬", title: "Your Rival Is Now Your Teammate",
    description: (_s, r) => `${r.name} just signed for YOUR club. The first training session is the most watched non-match footage of the year.`,
    consequence: "The feud cools, the cameras multiply",
    when: (s, r) => r.club === s.currentClub,
    apply: s => {
      s.morale = clamp(s.morale + 3, 0, 100);
      s.popularity = clamp(s.popularity + 5, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 10, 0, 100);
    },
  },
  {
    id: 110, emoji: "🤬", title: "Tunnel Bust-Up",
    description: (_s, r) => `Cameras catch you and ${r.name} chest to chest in the tunnel after a bad-blood derby. Lip readers are having the week of their lives.`,
    consequence: "Rivalry intensifies, the league schedules you for prime time",
    when: () => true,
    apply: s => {
      s.popularity = clamp(s.popularity + 3, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 15, 0, 100);
    },
  },
  {
    id: 111, emoji: "🎯", title: "The Chase",
    description: (_s, r) => `${r.name} just passed 300 career goals. Every broadcast now shows your tallies side by side in real time.`,
    consequence: "Motivation surges: +1 Shooting next season",
    when: (_s, r) => r.careerGoals >= 300,
    apply: s => {
      s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) + 1 };
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 5, 0, 100);
    },
  },
  {
    id: 112, emoji: "💫", title: "The Armband Snub",
    description: (_s, r) => `The national team named ${r.name} captain. Your shirt number stays, the armband does not.`,
    consequence: "Morale -5, motivation +2 Physical next season",
    when: (s, r) => r.nationality === s.nationality,
    apply: s => {
      s.morale = clamp(s.morale - 5, 0, 100);
      s.statBoostNextSeason = { ...s.statBoostNextSeason, physical: (s.statBoostNextSeason.physical || 0) + 2 };
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 10, 0, 100);
    },
  },
  {
    id: 113, emoji: "👕", title: "The Shirt Swap",
    description: (_s, r) => `After a classic against ${r.name}, you swap shirts and embrace. The photo becomes the wallpaper of half the football internet.`,
    consequence: "Popularity +8, the feud softens",
    when: () => true,
    apply: s => {
      s.popularity = clamp(s.popularity + 8, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 15, 0, 100);
    },
  },
  {
    id: 114, emoji: "🏥", title: "Rival Goes Down",
    description: (_s, r) => `${r.name} tears a ligament and faces a year out. You post a genuine get-well message within the hour.`,
    consequence: "Integrity +5, Popularity +5, rivalry cools",
    when: () => true,
    apply: s => {
      s.integrityBonus += 5;
      s.popularity = clamp(s.popularity + 5, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 20, 0, 100);
    },
  },
  {
    id: 115, emoji: "🐐", title: "The GOAT Debate",
    description: (_s, r) => `Every pundit panel this week ran the same segment: you or ${r.name}. Your teammates printed the losing poll and taped it to his locker room door.`,
    consequence: "Popularity +5, the era has a name now",
    when: (s, r) => s.overall >= 88 && r.overall >= 88,
    apply: s => {
      s.popularity = clamp(s.popularity + 5, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 10, 0, 100);
    },
  },
  {
    id: 116, emoji: "🏴", title: "The Banner",
    description: (_s, r) => `${r.name}'s ultras unveil a 40-meter banner mocking you before kickoff. You answer the only way that matters.`,
    consequence: "+1 Shooting and +1 Dribbling next season, rivalry intensifies",
    when: s => s.popularity >= 40,
    apply: s => {
      s.statBoostNextSeason = { ...s.statBoostNextSeason, shooting: (s.statBoostNextSeason.shooting || 0) + 1, dribbling: (s.statBoostNextSeason.dribbling || 0) + 1 };
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) + 10, 0, 100);
    },
  },
  {
    id: 117, emoji: "🎬", title: "The Rivalry Documentary",
    description: (_s, r) => `A streaming giant offers to make a series about you and ${r.name}. Both camps say yes before the call ends.`,
    consequence: "Net worth +3M, Popularity +8",
    when: s => s.age >= 28,
    apply: s => {
      s.netWorth = Math.round((s.netWorth + 3) * 100) / 100;
      s.popularity = clamp(s.popularity + 8, 0, 100);
    },
  },
  {
    id: 118, emoji: "🤝", title: "Testimonial Invitation",
    description: (_s, r) => `${r.name} personally invites you to captain the opposition in his testimonial match. Two decades of war, one guard of honor.`,
    consequence: "Integrity +8, Popularity +8, the feud becomes history",
    when: s => s.age >= 32,
    apply: s => {
      s.integrityBonus += 8;
      s.popularity = clamp(s.popularity + 8, 0, 100);
      s.rivalryIntensity = clamp((s.rivalryIntensity ?? 0) - 25, 0, 100);
    },
  },
];

// Only a title in the settled season can produce a rivalry card. The
// transfer, the world record and the medal must all name the same club.
function rivalEuropeanChampion(s: CareerState, r: RivalPlayer) {
  const last = r.lastSeason, world = s.phone?.world, season = s.seasons?.at(-1);
  if (!last?.championsLeague) return false;
  const known = FALLBACK_CLUBS.find(c => clubKeyOf(c.name) === clubKeyOf(last.club));
  if (known && clubCupFor(known.country, last.year)?.cup !== 'ucl') return false;
  return !!(season?.type === 'playing' && world?.ucl
    && world.year === last.year && season.year === last.year && last.club === r.club
    && clubKeyOf(world.ucl) === clubKeyOf(last.club) && clubKeyOf(last.club) !== clubKeyOf(season.club));
}

const rivalTitleLine = (r: RivalPlayer) => `${r.name} won the Champions League with ${r.club}.`;

// Keep the original candidate list for the pre-final draw and historical
// comparisons. None of those provisional title claims go into a save.
export const SOCCER_RIVALRY_EVENTS = SOCCER_PRE_FINAL_RIVALRY_EVENTS.map(def => def.id === 107 ? {
  ...def, when: rivalEuropeanChampion, description: (_s: CareerState, rival: RivalPlayer) => rivalTitleLine(rival),
} : def);

const RIVAL_TRAINING: RivalryEventDef<CareerState, RivalPlayer> = {
  id: 119, emoji: '💪', title: 'Extra sessions',
  description: (_s, r) => `Watching clips of ${r.name} at ${r.standoutSeason?.club} gets under your skin. You stay late to work on your strength.`,
  consequence: 'Morale -5, Physical +1 next season',
  when: (_s, r) => !!r.standoutSeason,
  apply: s => {
    s.morale = clamp(s.morale - 5, 0, 100);
    s.statBoostNextSeason = { ...s.statBoostNextSeason, physical: (s.statBoostNextSeason.physical || 0) + 1 };
  },
};

function settleRivalEurope(s: CareerState, clubs: ClubData[], year: number, draft: ProSeasonSettlement) {
  const draws = draft.rivalryDraws;
  const rival = s.rival;
  if (!rival) return;
  const last = rival.lastSeason, world = s.phone?.world;
  if (last && last.year === year && last.club === rival.club && !last.championsLeague
    && world?.year === year && world.ucl && clubKeyOf(world.ucl) === clubKeyOf(last.club)) {
    const key = clubKeyOf(last.club);
    const club = clubs.find(c => clubKeyOf(c.name) === key) ?? FALLBACK_CLUBS.find(c => clubKeyOf(c.name) === key);
    const eligible = club ? clubCupFor(club.country, year)?.cup === 'ucl'
      : getEraTopClubs(year).some(c => clubKeyOf(c) === key);
    if (eligible) s.rival = { ...rival, championsLeagues: rival.championsLeagues + 1,
      lastSeason: { ...last, championsLeague: true } };
  }
  if (draws?.length === 2) {
    let i = 0;
    // The final settles the European title only. Awards and the summer's
    // final squad selection must not reshuffle the other cards or their
    // random draws. Older suspended finals lack this snapshot.
    const atDraw = draft.rivalryAtDraw;
    const eligible = atDraw ? { ...s, internationalCareer: atDraw.internationalCareer,
      overall: atDraw.overall, popularity: atDraw.popularity } : s;
    // One opportunity per draw. The title always takes priority over
    // training and needs a settled win by this season's club.
    const pool = rival.standoutSeason && !rivalEuropeanChampion(eligible, s.rival)
      ? SOCCER_RIVALRY_EVENTS.map(def => def.id === 107 ? RIVAL_TRAINING : def)
      : SOCCER_RIVALRY_EVENTS;
    const card = rollRivalryEvent(eligible, s.rival, s.lastRivalryEventId, pool, () => draws[i++]);
    s.pendingRivalryEvent = card?.id === 106 && (!s.internationalCareer || s.nationality !== rival.nationality)
      ? { ...card, fanVote: true, title: "Fan poll", description: `Fans are picking their dream lineup. Will they pick you or ${rival.name}?`,
        consequence: "Morale rises or falls by 5" } : card;
  } else if (s.pendingRivalryEvent?.id === 107) reconcileRivalTitleCard(s);
}

function reconcileRivalTitleCard(s: CareerState) {
  const event = s.pendingRivalryEvent;
  if (event?.id !== 107) return;
  if (s.rival && rivalEuropeanChampion(s, s.rival)) {
    s.pendingRivalryEvent = { ...event, description: rivalTitleLine(s.rival) };
  } else {
    // Keep an already open card dismissible without costing the player morale.
    s.pendingRivalryEvent = s.phase !== 'rivalry_event' ? null : {
      id: 107, emoji: '⚽', title: 'Rivalry update',
      description: "That Champions League story didn't check out.", consequence: 'No change to your morale or skills',
    };
  }
}

export function dismissRivalryEvent(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  if (s.pendingRivalryEvent && s.rival && (s.pendingRivalryEvent.id !== 107 || rivalEuropeanChampion(s, s.rival))) {
    const event = s.pendingRivalryEvent;
    const pool = event.id === RIVAL_TRAINING.id ? [RIVAL_TRAINING] : SOCCER_RIVALRY_EVENTS;
    applyRivalryEventShared(s, s.rival, event, pool, Math.random, line => { s.events = [...s.events, line]; });
    s.lastRivalryEventId = event.id;
    s.pendingRivalryEvent = null;
  } else {
    s.pendingRivalryEvent = null;
  }
  // Continue to next phase after rivalry event
  return advanceToNextPhaseAfterRivalry(s, clubs);
}

function advanceToNextPhaseAfterRivalry(s: CareerState, clubs: ClubData[]): CareerState {
  return advanceToNextPhase(s, clubs);
}

export function generateRivalrySummary(state: CareerState): RivalrySummary | null {
  if (!state.rival) return null;
  const r = state.rival;
  const totals = getCareerTotals(state.seasons);
  
  const categories: RivalrySummary["categories"] = [
    { label: "Career Goals", playerVal: `${totals.goals}`, rivalVal: `${r.careerGoals}`, winner: totals.goals > r.careerGoals ? "player" : totals.goals < r.careerGoals ? "rival" : "tie" },
    { label: "Career Assists", playerVal: `${totals.assists}`, rivalVal: `${r.careerAssists}`, winner: totals.assists > r.careerAssists ? "player" : totals.assists < r.careerAssists ? "rival" : "tie" },
    { label: "League Titles", playerVal: `${totals.leagueTitles}`, rivalVal: `${r.leagueTitles}`, winner: totals.leagueTitles > r.leagueTitles ? "player" : totals.leagueTitles < r.leagueTitles ? "rival" : "tie" },
    { label: "Champions League", playerVal: `${totals.championsLeagues}`, rivalVal: `${r.championsLeagues}`, winner: totals.championsLeagues > r.championsLeagues ? "player" : totals.championsLeagues < r.championsLeagues ? "rival" : "tie" },
    { label: "Ballon d'Or", playerVal: `${totals.ballonDors}`, rivalVal: `${r.ballonDors}`, winner: totals.ballonDors > r.ballonDors ? "player" : totals.ballonDors < r.ballonDors ? "rival" : "tie" },
    { label: "Int'l Caps", playerVal: `${state.intStats.caps}`, rivalVal: `${r.intCaps}`, winner: state.intStats.caps > r.intCaps ? "player" : state.intStats.caps < r.intCaps ? "rival" : "tie" },
    { label: "Int'l Goals", playerVal: `${state.intStats.goals}`, rivalVal: `${r.intGoals}`, winner: state.intStats.goals > r.intGoals ? "player" : state.intStats.goals < r.intGoals ? "rival" : "tie" },
    { label: "Market Value", playerVal: `€${state.marketValue.toFixed(0)}M`, rivalVal: `€${r.marketValue.toFixed(0)}M`, winner: state.marketValue > r.marketValue ? "player" : state.marketValue < r.marketValue ? "rival" : "tie" },
  ];
  
  const playerWins = categories.filter(c => c.winner === "player").length;
  const rivalWins = categories.filter(c => c.winner === "rival").length;
  const overallWinner = playerWins > rivalWins ? "player" as const : playerWins < rivalWins ? "rival" as const : "tie" as const;
  const legacyBonus = overallWinner === "player" ? 15 : overallWinner === "tie" ? 5 : -5 + (((state.rivalryIntensity ?? 0) >= 70) ? 5 : 0);
  
  return { playerWins, rivalWins, categories, overallWinner, legacyBonus };
}

/* ─── Totals ─── */
/** Both starts count the final academy year. Earlier development stays in the timeline. */
function careerTotalSeasons(seasons: SeasonRecord[]) {
  const opening = seasons[0];
  return opening?.type === "youth" && opening.age === 13
    ? seasons.filter(season => season.type !== "youth" || season.age >= 17)
    : seasons;
}

export function getCareerTotals(seasons: SeasonRecord[]) {
  const rows = careerTotalSeasons(seasons);
  const totals = rows.reduce((t, s) => ({
    apps: t.apps + s.apps, goals: t.goals + s.goals, assists: t.assists + s.assists,
    cleanSheets: t.cleanSheets + s.cleanSheets, yellowCards: t.yellowCards + s.yellowCards, redCards: t.redCards + s.redCards,
    leagueTitles: t.leagueTitles + (s.leagueTitle ? 1 : 0), domesticCups: t.domesticCups + (s.domesticCup ? 1 : 0),
    championsLeagues: t.championsLeagues + (s.championsLeague ? 1 : 0),
    worldCups: t.worldCups + (s.worldCup ? 1 : 0), ballonDors: t.ballonDors + (s.ballonDor ? 1 : 0),
    // Round 124: continental championships are counted, and counted separately
    // so a Euros never quietly reads as a World Cup in the cabinet.
    continentalCups: t.continentalCups + (s.continentalCup ? 1 : 0),
    nationsLeagues: t.nationsLeagues + (wonNationsLeague(s) ? 1 : 0),
    // Round 972: a continental club cup outside UEFA, never a Champions League.
    clubCups: t.clubCups + (s.clubCupTitle ? 1 : 0),
  }), { apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, leagueTitles: 0, domesticCups: 0, championsLeagues: 0, worldCups: 0, ballonDors: 0, continentalCups: 0, clubCups: 0, nationsLeagues: 0 });
  return { ...totals, communityShields: countCommunityShields(rows), germanSupercups: countGermanSupercups(rows), clubWorldCups: Number(rows.some(wonClubWorldCup)) };
}

/* ─── Legacy Calculation ─── */
/** Round 644: the most a TV career, or a club owner's run, adds to the legacy. */
export const POST_RETIREMENT_BONUS_CAP = 6;

/** Round 644: did this career play a senior season? Nothing after retirement
    counts toward the legacy of one that did not. */
export function playedSeniorSeason(state: CareerState): boolean {
  return state.seasons.some(s => s.type === "playing");
}

/** Round 644: what the studio will really add to the legacy right now, the
    number the TV screen shows: the prediction bonus up to the cap, and nothing
    for a career with no senior season. calculateLegacy pays the same. */
export function punditLegacyPaid(state: CareerState): number {
  if (!playedSeniorSeason(state)) return 0;
  const earned = state.punditState ? state.punditState.legacyBonus : (state.punditBonus ?? 0);
  return clamp(Math.round(earned), 0, POST_RETIREMENT_BONUS_CAP);
}

function getLegacyTier(score: number): LegacyTier {
  if (score >= 90) return "GOAT";
  if (score >= 80) return "LEGEND";
  if (score >= 70) return "GREAT";
  if (score >= 60) return "SOLID PRO";
  return "JOURNEYMAN";
}

// Fifteen winning seasons earn GOAT status. Twenty earn the full 100.
// This only raises the minimum for sustained individual dominance.
// Count senior seasons, never duplicate award entries or a runner-up.
function recogniseBallonDorRecord(seasons: SeasonRecord[], legacy: LegacyResult): LegacyResult {
  if (legacy.score >= 100 || !Array.isArray(seasons) || seasons.length < 15) return legacy;
  const years = new Set(seasons.filter(row => row?.type === 'playing' && row.ballonDor === true
    && (row.ballonDorRank == null || row.ballonDorRank === 1) && Number.isSafeInteger(row.year)).map(row => row.year));
  if (years.size < 15) return legacy;
  const score = Math.min(100, 90 + 2 * (years.size - 15));
  if (score <= legacy.score) return legacy;
  return { score, tier: getLegacyTier(score), breakdown: [...legacy.breakdown,
    { label: `Ballon d'Or record (${years.size} wins)`, points: score - legacy.score }] };
}

/* Exported in Round 644 for scripts/simScoreShown.mjs, which scores one
   finished career twice with only the starting overall changed. This is the
   number the retirement screen shows and, since that round, the number the
   leaderboard records. */
export function calculateLegacy(state: CareerState): LegacyResult {
  const totals = getCareerTotals(state.seasons);
  const breakdown: { label: string; points: number }[] = [];
  let score = 0;

  // Goals & assists relative to position
  const isAttacker = ["ST", "CAM", "LW", "RW"].includes(state.position);
  const isMid = ["CM", "CDM"].includes(state.position);
  const isDefender = ["CB", "LB", "RB"].includes(state.position);
  const isGK = state.position === "GK";
  
  let goalPoints = 0;
  if (isAttacker) goalPoints = Math.min(25, totals.goals * 0.08);
  else if (isMid) goalPoints = Math.min(20, totals.goals * 0.15);
  else if (isDefender) goalPoints = Math.min(15, totals.goals * 0.3);
  else if (isGK) goalPoints = Math.min(15, totals.cleanSheets * 0.15);
  breakdown.push({ label: isGK ? "Clean Sheets" : "Goals", points: Math.round(goalPoints) });
  score += goalPoints;

  const assistPoints = Math.min(10, totals.assists * 0.05);
  breakdown.push({ label: "Assists", points: Math.round(assistPoints) });
  score += assistPoints;

  // Trophies
  const uclPoints = Math.min(20, totals.championsLeagues * 8);
  breakdown.push({ label: "Champions League", points: Math.round(uclPoints) });
  score += uclPoints;

  /* Round 972: a continental club cup outside UEFA (a Copa Libertadores, a
     CONCACAF, Asian or African cup) has its own line at half the weight, and
     only for a career that won one. Before this round it counted as a
     Champions League. */
  if (totals.clubCups > 0) {
    const clubCupPoints = Math.min(10, totals.clubCups * 4);
    breakdown.push({ label: "Continental Club Cups", points: Math.round(clubCupPoints) });
    score += clubCupPoints;
  }

  const leaguePoints = Math.min(10, totals.leagueTitles * 3);
  breakdown.push({ label: "League Titles", points: Math.round(leaguePoints) });
  score += leaguePoints;

  const cupPoints = Math.min(5, totals.domesticCups * 1.5);
  breakdown.push({ label: "Domestic Cups", points: Math.round(cupPoints) });
  score += cupPoints;

  // Ballon d'Ors
  const bdorPoints = Math.min(15, totals.ballonDors * 5);
  breakdown.push({ label: "Ballon d'Or", points: Math.round(bdorPoints) });
  score += bdorPoints;

  /* International trophies. Round 124 raised this ceiling from 10 to 16 and
     added caps, because before this round two identical club careers scored
     the same whether one of them had a World Cup winner's medal or not, and
     that is not how anybody talks about a footballer. A World Cup is now the
     single biggest line a player can put on this list, and a hundred caps for
     a country is a legacy on its own even without a trophy. */
  const capPoints = Math.min(4, state.intStats.caps * 0.035);
  const intTrophyPoints = Math.min(16,
    (state.intStats.worldCupWins * 8) + (state.intStats.continentalWins * 4) + capPoints);
  breakdown.push({ label: "International", points: Math.round(intTrophyPoints) });
  score += intTrophyPoints;

  // Club loyalty (bonus for 5+ years at one club)
  const clubYears: Record<string, number> = {};
  state.seasons.filter(s => s.type === "playing").forEach(s => {
    clubYears[s.club] = (clubYears[s.club] || 0) + 1;
  });
  const maxYears = Math.max(0, ...Object.values(clubYears));
  const loyaltyPoints = maxYears >= 10 ? 8 : maxYears >= 7 ? 5 : maxYears >= 5 ? 3 : 0;
  breakdown.push({ label: "Club Loyalty", points: loyaltyPoints });
  score += loyaltyPoints;

  // Longevity
  const careerLength = state.seasons.filter(s => s.type === "playing").length;
  const longevityPoints = careerLength >= 18 ? 7 : careerLength >= 15 ? 5 : careerLength >= 12 ? 3 : 0;
  breakdown.push({ label: "Longevity", points: longevityPoints });
  score += longevityPoints;

  // Rivalry result
  if (state.rivalrySummary) {
    const rivalPoints = state.rivalrySummary.legacyBonus > 0 ? Math.min(5, state.rivalrySummary.legacyBonus / 3) : 0;
    breakdown.push({ label: "Rivalry", points: Math.round(rivalPoints) });
    score += rivalPoints;
  }

  /* After the boots come off. Round 644: this is the leaderboard score now,
     and a career could be retired in its first youth year, sent to the TV
     studio and walked through thirty bold predictions (true at 35 percent for
     3 each, no downside, no season limit) to a score of 20 with no football
     played. So none of it is paid to a career with no senior season, and the
     studio and the boardroom each earn a small capped line of their own. */
  if (careerLength > 0) {
    if (state.isPundit) {
      breakdown.push({ label: "TV Pundit", points: 5 });
      score += 5;
    }
    const punditPoints = clamp(Math.round(state.punditBonus ?? 0), 0, POST_RETIREMENT_BONUS_CAP);
    if (punditPoints > 0) {
      breakdown.push({ label: "Punditry", points: punditPoints });
      score += punditPoints;
    }
    const ownerPoints = clamp(Math.round(state.ownerBonus ?? 0), 0, POST_RETIREMENT_BONUS_CAP);
    if (ownerPoints > 0) {
      breakdown.push({ label: "Club Owner", points: ownerPoints });
      score += ownerPoints;
    }
  }

  /* Cover star bonus. Round 129 scrubbed the offer card itself of the real
     game's name and missed this label, which is on the retirement screen every
     player who took the deal reads. Same rule, so it says what it is. */
  if (state.coverAthleteAccepted) {
    breakdown.push({ label: "Cover Star", points: 10 });
    score += 10;
  }

  /* ─── Round 131: the climb ───

     He asked for the overall cap on the build screen to go, and it has gone,
     so somebody can now start a career at 99. Permitting that without
     answering it would be the lazy version: a 99 start with nothing left to
     chase is a worse game than a 62 start, and the game should say so rather
     than pretend the two are the same story.

     So the verdict knows where you began. A kid who came out of an academy at
     54 and finished at 91 climbed 37 points and that is most of what people
     will remember about him. A player handed 99 on the creation screen climbed
     nothing, and the same trophy haul reads differently because of it. Worth
     up to eight points on a hundred point score, and it can cost you six.

     Saves from before this round have no starting overall recorded and there
     is no honest way to work one out after the fact, so they simply do not get
     this line, and their score is exactly what it always was. */
  let climbPoints = 0;
  if (typeof state.startingOverall === "number" && state.startingOverall > 0) {
    const climb = Math.max(0, state.peakOverall - state.startingOverall);
    /* Two halves. What you climbed, against the dozen points a normal academy
       career picks up, and what you were HANDED, measured against 67, which is
       the highest overall the scouts can roll a sixteen year old at. Anything
       above 67 could not have come from a roll, so it came from the build
       screen, and the verdict knows the difference. */
    const handed = clamp(state.startingOverall - 67, 0, 32);
    climbPoints = clamp(Math.round((climb - 12) * 0.42 - handed * 0.34), -18, 8);
  }

  // Integrity bonus from moral dilemmas
  if (state.integrityBonus !== 0) {
    const intPts = clamp(state.integrityBonus, -30, 20);
    breakdown.push({ label: state.integrityBonus > 0 ? "Integrity" : "Scandal", points: intPts });
    score += intPts;
  }

  score = Math.round(clamp(score, 0, 100));
  /* The climb is applied AFTER the hundred point clamp, and that is not a
     detail. A career that wins everything sums to about a hundred and fifty
     before the clamp, so a climb line added in with the rest would have been
     swallowed whole and a player handed 99 on the creation screen would still
     have come out a flat GOAT. Applied here it actually lands: win the lot
     having been given your peak for free and the verdict says LEGEND rather
     than the greatest of all time, which is the honest read. */
  if (climbPoints !== 0) {
    breakdown.push({ label: "The Climb", points: climbPoints });
    score = Math.round(clamp(score + climbPoints, 0, 100));
  }
  return recogniseBallonDorRecord(state.seasons, { score, tier: getLegacyTier(score), breakdown });
}

/* ─── Manual Retirement ─── */
export function manualRetire(prev: CareerState): CareerState {
  if (readSoccerFarewell(prev) && prev.retired) return prev;
  const s = { ...prev };
  delete s.seasonAmbition;
  delete s.seasonPreparation;
  Object.assign(s, endCareerMentorForRetirement(s));
  Object.assign(s, closeLoyaltyForRetirement(s));
  cancelReducedRole(s);
  if (readSoccerFarewell(s) && s.loan) {
    const back = s.loan;
    s.currentClub = back.parentClub; s.currentClubTier = back.parentTier;
    s.currentLeague = back.parentLeague; s.currentClubCountry = back.parentCountry;
    s.currentClubColor = back.parentColor;
    s.loan = null;
    s.events = [...s.events, `🔙 The loan ends. You return to ${back.parentClub} before retiring.`];
  }
  s.retired = true;
  closeCoachPromiseRepair(s, 'retired');
  clearCupFirstRotation(s);
  s.events = [...s.events, "👋 Announced retirement from professional football"];
  endClubCaptaincy(s, "retirement");
  if (s.rival) s.rivalrySummary = generateRivalrySummary(s);
  s.legacy = calculateLegacy(s);
  s.phase = "retirement_ceremony";
  return s;
}

/** Newly listed Ligue 2, Serie B and Segunda clubs wait until their verified season. */
export function managerEntryClubInYear(club: Pick<ClubData, 'id'> | null | undefined, year: number): boolean {
  const pooled = club && CAREER_CLUB_POOL.find(row => row.id === club.id);
  if (pooled && !careerClubAllowed(pooled, year)) return false;
  return !club || year >= 2026 || !CAREER_CLUB_POOL.some(row =>
    row.id === club.id && (row.league === 'Ligue 2' || row.league === 'Serie B' || row.league === 'Segunda Division') && CAREER_POOL_SINCE[row.name] === 2026);
}

/* ─── Post-retirement choices ─── */
export function choosePostRetirement(prev: CareerState, choice: PostRetirementChoice, clubs: ClubData[], ownerClub?: string): CareerState {
  const s = { ...prev };
  s.postRetirementChoice = choice;
  
  if (choice === "retire") {
    s.phase = "retired";
    return s;
  }
  
  if (choice === "agent") {
    if (!prev.retired || (prev.phase !== "retirement_ceremony" && prev.phase !== "post_retirement") || prev.postRetirementChoice) return prev;
    s.phase = "agent_season";
    s.agentState = { season: 1, reputation: 50, completed: 0, fees: 0, clients: agencyClients(prev, 1, 50) };
    return s;
  }

  if (choice === "pundit") {
    s.isPundit = true;
    s.punditState = {
      season: 0,
      predictions: [],
      controversies: 0,
      legacyBonus: 0,
      followerGains: 0,
    };
    s.socialMediaFollowers = Math.round((s.socialMediaFollowers + 2) * 10) / 10;
    s.punditEvents = ["🎙️ Made your debut as a TV pundit!"];
    s.phase = "pundit_season";
    return s;
  }
  
  if (choice === "manager") {
    const firstYear = (s.seasons[s.seasons.length - 1]?.year ?? 2024) + 1;
    const managerClubs = clubs.filter(c => c.tier >= 3 && managerEntryClubInYear(c, firstYear));
    const club = managerClubs.length > 0 ? pick(managerClubs) : { name: "Unknown FC", tier: 3 };
    /* Round 1029: the first job's league, as every later job carries one */
    const listed = (club as Partial<ClubData>).league;
    /* Round 1037: before 2026-27, the league the club was really in */
    const firstLeague = listed ? leagueKeyInYear({ name: club.name, league: listed }, firstYear) ?? listed : undefined;
    s.managerState = {
      club: club.name,
      clubTier: club.tier,
      ...(firstLeague ? { league: firstLeague } : {}),
      season: 0,
      trophies: 0,
      promotions: 0,
      seasonResults: [],
      nationalTeamOffer: false,
      managingNationalTeam: false,
    };
    s.phase = "manager_season";
    return s;
  }
  
  if (choice === "owner") {
    /* Round 1524: he buys the club he picked off the list of clubs for sale
       (ownerClubsOnSale); a caller that names none gets the list's first,
       and a name that is not for sale buys nothing. Nothing is bought while
       the owner tail is not loaded (the page awaits loadOwnerTail first). */
    return ownerTail()?.ownerBuy(s, clubs, ownerClub) ?? prev;
  }
  
  return s;
}

/**
 * Round 437: the money keeps running after the boots go in the bag.
 *
 * The phone stays on screen for the whole retirement, and the two screens
 * inside it make a promise every season in shipped copy: the bank says savings
 * "pays 2.5% a season, never loses", the market says "Prices move every season
 * whether you look or not." Neither was true once the playing career ended,
 * because moneySeasonTick was reachable from exactly one place,
 * simulateSeasonFinances, and that only runs in a playing season. So savings
 * stopped compounding, every price froze to the penny, the anchor the price
 * labels are read against stopped drifting and the statement went quiet, while
 * the club owner path carried on paying revenue straight into the account.
 * Measured over 86 seeded tails of 25 seasons: the market ran 0 times out of
 * 25, and the worst vault, €18.5M at the ceremony, should have been €34.2M by
 * the end of the tail and was still €18.5M, €15.79M short of what the bank
 * screen had been promising it every one of those seasons.
 *
 * So every season in the dugout, the studio or the boardroom runs one season of
 * market, on the same calendar the manager's awards already use.
 */
export function applyRetirementMoneySeason(s: CareerState, seasonsSinceRetiring: number): void {
  const year = (s.seasons[s.seasons.length - 1]?.year ?? 2024) + Math.max(1, seasonsSinceRetiring);
  recordSoccerHistoricalArrivals(s, year);
  const tick = moneySeasonTick(s, year);
  if (tick.events.length > 0) s.events = [...s.events, ...tick.events];
}

/* ─── Retirement Suggestion, player can choose to continue or retire ─── */
export function acceptRetirementSuggestion(prev: CareerState): CareerState {
  if (readSoccerFarewell(prev) && (prev.retired || farewellSeasonComplete(prev))) return prev;
  const s = { ...prev };
  if (s.shieldKickAfterRetirement === true) delete s.shieldKickAfterRetirement;
  if (s.continentalFinalAfterRetirement === true) delete s.continentalFinalAfterRetirement;
  if (s.playedLeagueAfterRetirement === true) delete s.playedLeagueAfterRetirement;
  delete s.seasonAmbition;
  delete s.seasonPreparation;
  Object.assign(s, endCareerMentorForRetirement(s));
  Object.assign(s, closeLoyaltyForRetirement(s));
  cancelReducedRole(s);
  s.retired = true;
  closeCoachPromiseRepair(s, 'retired');
  clearCupFirstRotation(s);
  s.events = [...s.events, "👋 Announced retirement from professional football"];
  const lastYear = s.seasons[s.seasons.length - 1].year;
  archivePreviousCup(s);
  s.seasons = [...s.seasons, {
    year: lastYear + 1, age: s.age, club: s.currentClub, clubCountry: s.currentClubCountry, clubTier: s.currentClubTier,
    apps: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, rating: 0,
    leagueTitle: false, domesticCup: false, championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, type: "retired",
    intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  }];
  recordSoccerHistoricalArrivals(s, s.seasons[s.seasons.length - 1].year);
  endClubCaptaincy(s, "retirement");
  if (s.rival) s.rivalrySummary = generateRivalrySummary(s);
  s.legacy = calculateLegacy(s);
  s.phase = "retirement_ceremony";
  return s;
}

export function announceFarewellSeason(prev: CareerState, clubs: ClubData[]): CareerState {
  const announced = announceSoccerFarewell(prev);
  if (announced === prev) return prev;
  return prev.phase === "retirement_suggestion" ? declineRetirementSuggestion(announced, clubs) : announced;
}

export function declineRetirementSuggestion(prev: CareerState, clubs: ClubData[]): CareerState {
  if (readSoccerFarewell(prev) && (prev.retired || farewellSeasonComplete(prev))) return prev;
  /* Round 850: Keep Playing plays the season he just aged into. The year was
     already started when the suggestion came up (advanceProSeason ran up to
     it), so this resumes that same advance at the season and nothing above it
     runs twice. A save written while sitting on this screen, by any version,
     is in exactly that state, so declining on it plays the pending season
     once. Off this screen it keeps the old behaviour and plays nothing. */
  const s = repairCareer({ ...prev });
  s.events = [...s.events, "💪 Decided to push on, not ready to hang up the boots yet"];
  if (prev.phase !== "retirement_suggestion" || prev.retired) {
    /* Round 1519: a retirement the repair stood up keeps its screen, never retired on Next Season. */
    if (!s.retired) s.phase = "playing";
    return s;
  }
  const requestedKick = s.shieldKickAfterRetirement === true && s.pendingShieldKick === undefined;
  const requestedFinal = !requestedKick && s.continentalFinalAfterRetirement === true && s.pendingContinentalFinal === undefined;
  const requestedLeague = !requestedFinal && s.playedLeagueAfterRetirement === true && s.pendingPlayedLeague === undefined
    && (!requestedKick || (nextShieldYear(s) < 2027 && currentGermanQualification(s)?.status === 'ready'));
  if (s.shieldKickAfterRetirement === true) delete s.shieldKickAfterRetirement;
  if (s.continentalFinalAfterRetirement === true) delete s.continentalFinalAfterRetirement;
  if (s.playedLeagueAfterRetirement === true) delete s.playedLeagueAfterRetirement;
  return playPendingProSeason(s, clubs, requestedKick, undefined, requestedFinal, requestedLeague);
}

/* ─── Manager Career ─── */
/**
 * Round 111: rebuild the offer feed for an unemployed manager.
 *
 * Everything the job market judges you on comes from the save you have
 * already played: the trophies you won as a player, the caps, the level you
 * finished at, then what you have done in the dugout since. That is the
 * whole point of continuing in the same career rather than starting a new
 * manager game.
 */
export function refreshManagerOffers(s: CareerState, ms: ManagerState): void {
  const played = s.seasons.filter(x => x.type === "playing");
  const profile = managerProfileFromCareer({
    nationality: s.nationality,
    peakOverall: s.peakOverall,
    intCaps: s.intStats?.caps ?? 0,
    seasons: played.map(x => ({
      club: x.club, clubCountry: x.clubCountry, clubTier: x.clubTier,
      apps: x.apps, goals: x.goals, rating: x.rating,
      leagueTitle: x.leagueTitle, championsLeague: x.championsLeague,
      worldCup: x.worldCup, ballonDor: x.ballonDor, type: x.type,
    })),
  });
  // Fold in what has actually happened since he put the boots away.
  profile.seasonsManaged = ms.season;
  profile.managerTrophies = ms.trophies;
  profile.promotions = ms.promotions;
  profile.relegations = ms.relegations ?? 0;
  profile.lastTier = Math.max(1, Math.min(4, ms.clubTier)) as 1 | 2 | 3 | 4;
  profile.seasonsOut = ms.seasonsOut ?? 0;
  profile.seasonsSinceRetired = ms.season;
  profile.departure = ms.departure ?? "sacked";

  /* Round 273. If the market is not in memory yet the honest thing is to say
     so and try again, because an EMPTY offer list is a real game state here.
     It means nobody called, and the note under it is written to sting. Faking
     that because a file has not downloaded would be telling the player he is
     finished when he is not. So this says what is actually happening, starts
     the load, and leaves the career exactly where it was. Both screens that
     can reach this phase preload the market, so it should never be seen. */
  if (!MARKET) {
    void loadManagerMarket();
    ms.offers = [];
    ms.offerNote = "Still getting the phone lines up. Give it a second and go again.";
    return;
  }
  const year = managerNextSeasonYear({ ...s, managerState: ms });
  const clubs = MARKET.allOfferClubs().filter(club => year >= K_LEAGUE_2026.membershipYear || club.league !== K_LEAGUE_2026.label);
  const offers = MARKET.realJobOffers(profile, Math.random, [ms.club], clubs);
  ms.offers = offers.map(o => ({
    club: o.club, country: o.country, tier: o.tier, league: o.league,
    brief: o.brief, reason: o.reason, budget: o.budget,
  }));
  const standing = managerStanding(profile);
  ms.offerNote = offers.length === 0
    ? (standing < 25
        ? "Silence. Nobody is calling, and sitting here another season will only make it quieter."
        : "No offers this window. Boards move slowly. See who panics in the spring.")
    : offers.length === 1
      ? "One club came in."
      : `${offers.length} clubs want to talk.`;
}

/** Round 1037: the season (its start year) the next playing season is, and
 *  so the one an offer or a loan on the table now is played in: the one
 *  after the last on the record, as generateSeason counts it. */
export function nextSeasonYear(s: CareerState): number {
  return (s.seasons[s.seasons.length - 1]?.year ?? 0) + 1;
}

/** Round 1037: the season (its start year) a job taken now is first played
 *  in, the calYear advanceManagerSeason will give the next season. */
export function managerNextSeasonYear(s: CareerState): number {
  return (s.seasons[s.seasons.length - 1]?.year ?? 2024) + (s.managerState?.season ?? 0) + 1;
}

/** Round 111: take one of the jobs on the table. */
export function acceptManagerOffer(prev: CareerState, index: number): CareerState {
  const target = prev.managerState?.offers?.[index];
  const year = managerNextSeasonYear(prev);
  if (target?.league === K_LEAGUE_2026.label
    && (!careerClubAllowed({ name: target.club }, year) || year < K_LEAGUE_2026.membershipYear)) return prev;
  const s = { ...prev };
  if (!s.managerState) return s;
  const ms = { ...s.managerState };
  const offer = (ms.offers ?? [])[index];
  if (!offer) return s;
  ms.club = offer.club;
  ms.clubTier = offer.tier;
  /* Round 1037: a job taken before 2026-27 is played in the league the club
     was really in that season, the one its card showed; where the ledgers
     place it nowhere, the market's label is kept, unprinted */
  ms.league = leagueKeyInYear({ name: offer.club, league: offer.league }, managerNextSeasonYear(s)) ?? offer.league;
  ms.unemployed = false;
  ms.seasonsOut = 0;
  ms.offers = [];
  ms.offerNote = undefined;
  ms.seasonResults = [...ms.seasonResults, {
    year: ms.season, club: offer.club, tier: offer.tier,
    result: `Took the ${offer.club} job. ${offer.brief}`, trophy: false,
  }];
  s.managerState = ms;
  return s;
}

export function advanceManagerSeason(prev: CareerState, clubs: ClubData[]): CareerState {
  const s = { ...prev };
  if (!s.managerState) return s;
  const ms = { ...s.managerState };
  ms.season += 1;

  // Round 111: out of work means you sit through the season, and every
  // season you sit makes the next feed thinner.
  if (ms.unemployed) {
    ms.seasonsOut = (ms.seasonsOut ?? 0) + 1;
    refreshManagerOffers(s, ms);
    ms.seasonResults = [...ms.seasonResults, {
      year: ms.season, club: "Out of work", tier: ms.clubTier,
      result: ms.offers && ms.offers.length
        ? `A season out. ${ms.offers.length} club${ms.offers.length === 1 ? '' : 's'} interested.`
        : "Another season out of the game. The phone stayed quiet.",
      trophy: false,
    }];
    applyRetirementMoneySeason(s, ms.season);
    s.managerState = ms;
    return s;
  }
  
  /* ─── Round 227: the dugout season is simulated, not adjectives ───
     For a hundred rounds this was three independent coin flips: 15% sacked,
     maybe promoted, maybe a league trophy out of nowhere, else an adjective
     like "mid-table". A manager career next to a fully simulated playing
     career read like a slot machine. Now the season is a table: his club and
     the era clubs at his level each play the league out, every outcome below
     is DERIVED from where he actually finished, and the panel shows the
     table. Rules that fall out of that for free: the trophy exists only if
     he finished first, promotion only from the top two of a lower tier,
     the sack only from a finish a board genuinely acts on, and none of the
     three can contradict each other again. */

  /* awards elsewhere carry calendar years, so the dugout's do too */
  const calYear = (s.seasons[s.seasons.length - 1]?.year ?? 2024) + ms.season;

  /* Round 1029: the field is his club's own league, not every club in the
     world at his tier (an Arsenal manager used to finish behind Boca and
     Flamengo). managerLeagueField (soccerCareerLeague.ts) finds the league
     and its size; every position is played, but only clubs the game knows
     in that league carry a name, and the rest hold their place unnamed. */
  /* a saved league that is not a string (a hand edited save) is ignored */
  let savedLeague = typeof ms.league === "string" && ms.league.trim() ? ms.league : undefined;
  /* A save from before this round holds no league. A job he took off the
     market (its "Took the X job." line is in his results) is looked up in
     the market by its exact name, and never in the career's list, where a
     club of the same name can sit in another country (Nacional). */
  const marketJob = !savedLeague && ms.seasonResults.some(r => r.club === ms.club && typeof r.result === "string" && r.result.startsWith(`Took the ${ms.club} job.`));
  if (marketJob && MARKET) {
    const leagues = new Set(MARKET.allOfferClubs().filter(o => o.name === ms.club).map(o => o.league));
    if (leagues.size === 1) savedLeague = [...leagues][0];
  }
  /* Round 1037: the league last season's table moved his club out of, so a
     past season's real field gives up the seat of a club that made the
     same move for real */
  const prevRow = ms.seasonResults[ms.seasonResults.length - 1];
  const movedFrom = prevRow && prevRow.year === ms.season - 1 && prevRow.club === ms.club
    && typeof prevRow.league === "string" && prevRow.league !== savedLeague ? prevRow.league : undefined;
  /* Round 1037: the game itself put his club in this league only by a move
     of its own or a season it named at this club in this league; the first
     season of a job was put there by the job's label, which is today's */
  const placed = movedFrom !== undefined || (!!prevRow && prevRow.year === ms.season - 1 && prevRow.club === ms.club
    && typeof prevRow.league === "string" && prevRow.league === savedLeague && prevRow.lineupUnknown !== true);
  const lf: ReturnType<typeof managerLeagueField> = marketJob && !savedLeague
    ? { league: null, size: MANAGER_FIELD, sizeVerified: false, named: [] as string[], lineupUnknown: false }
    : managerLeagueField({ clubs, club: ms.club, league: savedLeague, year: calYear, from: movedFrom, placed }, Math.random);
  if (lf.league) ms.league = lf.league;
  const field: (string | null)[] = [...lf.named, ...Array<null>(Math.max(0, lf.size - 1 - lf.named.length)).fill(null)];

  /* His edge comes from what he has actually done: dugout honours, the
     playing legacy that gets boards dreaming, and time in the job. */
  const legacy = (s.awards ?? []).filter(a => a.name === "Ballon d'Or").length;
  const edge = Math.min(9,
    ms.trophies * 2 + ms.promotions + Math.min(2, legacy) + Math.min(3, ms.season - 1) * 0.5);

  /* Round 1524: the table itself is playDugoutTable (soccerCareerLeague.ts),
     which the club owner plays on too; moved there draw for draw. */
  const { table, me, record } = playDugoutTable(field, ms.club, edge, Math.random);
  const leagueSize = table.length;
  const relegationLine = leagueSize - 2;

  /* The domestic cup: a knockout run, each round a real toss shaded by the
     same edge, so a giant sometimes falls early and a small club sometimes
     goes all the way, which is what cups are for. */
  const CUP_ROUNDS = ["out in the 3rd round", "out in the 4th round", "out in the quarter-final", "out in the semi-final", "beaten in the final", "WON the cup"];
  let cupWins = 0;
  const winChance = 0.44 + edge * 0.03 + (2 - Math.min(2, ms.clubTier)) * 0.05;
  while (cupWins < 5 && Math.random() < winChance) cupWins += 1;
  const cup = CUP_ROUNDS[cupWins];
  const wonCup = cupWins === 5;

  const champion = me.pos === 1;
  const promoted = ms.clubTier > 1 && me.pos <= 2;
  const relegated = me.pos >= relegationLine && ms.clubTier < 4;
  /* The sack, from the finish: relegation usually does it, a bottom-half
     season at a big club sometimes does, a decent finish never does. */
  const sacked =
    (relegated && Math.random() < 0.6) ||
    (!relegated && ms.clubTier <= 2 && ms.season >= 2 && me.pos > Math.ceil(leagueSize * 0.6) && Math.random() < 0.35);

  let result = "";
  const posLabel = ordinal(me.pos);
  /* Round 1029: "of N" only where N is the league's verified size. In a
     named league whose size the game does not know, no position and no
     points either: the field is the dugout's own 20, and "18th" or 90
     points can be a place or a total that league does not have. */
  const ofSize = lf.sizeVerified ? ` of ${leagueSize}` : "";
  const sizeUnknown = lf.league !== null && !lf.sizeVerified;
  /* only the English pair moves a club between named divisions, and only
     from 2004/05, when the second tier took the Championship's name */
  const move = divisionMove(lf.league, me.pos, leagueSize, calYear);
  /* a season before 2026-27 still moves the club (it decides where he plays
     from then on) but names neither division: the game does not know which
     league his club was in that year */
  const dest = (to: string) => (lf.lineupUnknown ? "" : ` to the ${to}`);

  if (champion) {
    ms.trophies += 1;
    result = sizeUnknown ? "CHAMPIONS, top of the table. 🏆"
      : `CHAMPIONS. ${me.pts} points, ${lf.sizeVerified ? `${posLabel}${ofSize}` : "top of the table"}. 🏆`;
    s.awards = [...(s.awards ?? []), { year: calYear, name: "League Title (Manager)", emoji: "📋" }];
  } else {
    result = sizeUnknown ? `Finished ${finishZone(me.pos, leagueSize)}.` : `Finished ${posLabel}${ofSize} on ${me.pts} points.`;
  }
  if (wonCup) {
    ms.trophies += 1;
    result += " Won the cup. 🏆";
    s.awards = [...(s.awards ?? []), { year: calYear, name: "Domestic Cup (Manager)", emoji: "📋" }];
  }

  if (sacked) {
    // Round 111: no more instant rehire. You are out of work, and whether
    // anyone calls depends on what you did as a player, what you have won in
    // the dugout, how badly this ended and how long you sit.
    /* Round 1029: in a named league "Relegated" is said only where the club
       really leaves it (the Premier League); elsewhere the drop is a tier */
    result += !relegated ? " The board ran out of patience. Sacked."
      : move && !move.up ? ` Relegated${dest(move.to)}, and sacked on the spot.`
      : lf.league ? " Sacked on the spot." : " Relegated, and sacked on the spot.";
    ms.unemployed = true;
    ms.seasonsOut = 0;
    ms.departure = relegated ? 'relegated' : 'sacked';
    if (relegated) ms.relegations = (ms.relegations ?? 0) + 1;
    refreshManagerOffers(s, ms);
    result += ms.offers && ms.offers.length
      ? ` ${ms.offers.length} club${ms.offers.length === 1 ? '' : 's'} came in.`
      : ' Nobody has called.';
  } else if (relegated) {
    ms.clubTier += 1;
    result += move && !move.up ? ` Relegated${dest(move.to)}, but the board kept faith. Going down with the club.`
      : lf.league ? ` Down to Tier ${ms.clubTier}, but the board kept faith.`
      : " Relegated, but the board kept faith. Going down with the club.";
  } else if (promoted) {
    ms.promotions += 1;
    ms.clubTier -= 1;
    result += move && move.up ? ` Promoted with ${ms.club}${dest(move.to)}!`
      : lf.league ? ` ${ms.club} move up to Tier ${ms.clubTier}.`
      : ` Promoted with ${ms.club} to Tier ${ms.clubTier}!`;
  } else if (move) {
    /* the tier ladder left him where he was (a Tier 4 club has no tier
       below it), but the table still moves the club */
    result += move.up ? ` Promoted with ${ms.club}${dest(move.to)}!` : ` Relegated${dest(move.to)}. The board kept faith.`;
  } else if (!champion && ms.clubTier >= 2 && me.pos <= 4 && ms.season >= 2) {
    /* A top four finish down the pyramid gets noticed. Round 111 rule kept:
       a bigger club only MOVES if the record justifies it. */
    const biggerClubs = clubs.filter(c => c.tier < ms.clubTier && c.tier >= 1);
    if (biggerClubs.length > 0 && Math.random() < 0.35) {
      const offer = pick(biggerClubs);
      result += ` 👀 Scouts from ${offer.name} watching.`;
      const earned = ms.trophies + ms.promotions * 2 + Math.max(0, 4 - ms.clubTier);
      if (offer.tier <= 2 && earned >= 3 && Math.random() < 0.45) {
        ms.club = offer.name;
        ms.clubTier = offer.tier;
        /* Round 1037: next season's league, the ledgers' before 2026-27 */
        ms.league = leagueKeyInYear(offer, calYear + 1) ?? offer.league;
        ms.departure = 'poached';
        result += ` And HIRED by ${offer.name}.`;
      }
    }
  }
  /* Round 1029: next season is played in the division the table sent him */
  if (move && !sacked) ms.league = move.to;

  ms.seasonResults = [...ms.seasonResults, {
    year: ms.season, club: me.club,
    tier: ms.clubTier, result, trophy: champion || wonCup,
    table: table.slice(0, 5).some(r => r.you) ? table.slice(0, 5) : [...table.slice(0, 4), me],
    playerPos: me.pos, playerPts: me.pts, leagueSize, record, cup,
    ...(lf.league ? { league: lf.league } : {}),
    ...(lf.sizeVerified ? { sizeVerified: true } : {}),
    knownRivals: lf.named.length,
    ...(lf.lineupUnknown ? { lineupUnknown: true } : {}),
    ...(lf.leagueName && lf.leagueName !== lf.league ? { leagueName: lf.leagueName } : {}),
  }];

  // National team offer, now earned by the season rather than rolled blind:
  // a title, or a top three finish at a top two tier club.
  if (!ms.nationalTeamOffer && (champion || (me.pos <= 3 && ms.clubTier <= 2)) && ms.season >= 3 && Math.random() < 0.4) {
    ms.nationalTeamOffer = true;
    ms.managingNationalTeam = true;
    result += ` · 🇺🇳 Called to manage ${s.nationality} national team!`;
  }

  s.managerState = ms;
  s.events = [...s.events, `📋 Manager Season ${ms.season}: ${result}`];
  applyRetirementMoneySeason(s, ms.season);

  return s;
}

export function endManagerCareer(prev: CareerState): CareerState {
  const s = { ...prev };
  s.legacy = calculateLegacy(s);
  s.phase = "retired";
  return s;
}

/* ─── Pundit Career ─── */
export type PunditAction = "praise_player" | "criticise_manager" | "bold_prediction";

export function advancePunditSeason(prev: CareerState, action: PunditAction): CareerState {
  const s = { ...prev };
  if (!s.punditState) return s;
  const ps = { ...s.punditState };
  ps.season += 1;
  
  let eventText = "";
  switch (action) {
    case "praise_player": {
      s.socialMediaFollowers += 0.5;
      s.popularity = clamp(s.popularity + 3, 0, 100);
      ps.followerGains += 0.5;
      eventText = "🎙️ Praised a rising star. Fans loved your insight. Followers +500k";
      break;
    }
    case "criticise_manager": {
      if (Math.random() < 0.4) {
        // Controversy!
        ps.controversies += 1;
        s.socialMediaFollowers += 2;
        s.popularity = clamp(s.popularity - 5, 0, 100);
        ps.followerGains += 2;
        eventText = "🔥 Your criticism went viral! Controversy but +2M followers";
      } else {
        s.socialMediaFollowers += 0.8;
        s.popularity = clamp(s.popularity + 2, 0, 100);
        ps.followerGains += 0.8;
        eventText = "🎙️ Constructive criticism well received. Followers +800k";
      }
      break;
    }
    case "bold_prediction": {
      const cameTrue = Math.random() < 0.35;
      ps.predictions.push({ season: ps.season, prediction: "Bold prediction", cameTrue });
      if (cameTrue) {
        /* Round 644: the line says what the legacy really gains, which is
           nothing past the cap and nothing for a career with no senior season. */
        const counted = (b: number) => Math.min(b, POST_RETIREMENT_BONUS_CAP);
        const before = ps.legacyBonus;
        ps.legacyBonus += 3;
        const played = playedSeniorSeason(s);
        const gain = played ? counted(ps.legacyBonus) - counted(before) : 0;
        s.socialMediaFollowers += 1.5;
        s.popularity = clamp(s.popularity + 8, 0, 100);
        ps.followerGains += 1.5;
        eventText = !played
          ? "🎯 Your bold prediction came TRUE! Followers +1.5M. Your legacy only counts senior football, and you never played a senior season, so the studio adds nothing to it"
          : gain > 0
            ? `🎯 Your bold prediction came TRUE! Legacy +${gain}, Followers +1.5M`
            : `🎯 Your bold prediction came TRUE! Followers +1.5M, though the studio has already added its most, +${POST_RETIREMENT_BONUS_CAP}, to your legacy`;
      } else {
        s.socialMediaFollowers += 0.3;
        ps.followerGains += 0.3;
        eventText = "❌ Bold prediction was wrong, but people remember you said it. +300k followers";
      }
      break;
    }
  }
  
  // Build media empire milestones
  if (ps.season === 3) eventText += " · 📺 Offered your own weekly show!";
  if (ps.season === 5) eventText += " · 🏢 You've built a media empire!";
  
  s.punditState = ps;
  s.punditEvents = [...s.punditEvents, eventText];
  s.events = [...s.events, eventText];
  applyRetirementMoneySeason(s, ps.season);

  return s;
}

export function endPunditCareer(prev: CareerState): CareerState {
  const s = { ...prev };
  /* Round 644: its own field, capped in calculateLegacy, rather than added to
     integrityBonus where thirty lucky predictions filled the whole band. */
  s.punditBonus = s.punditState ? s.punditState.legacyBonus : 0;
  s.isPundit = true;
  s.legacy = calculateLegacy(s);
  s.phase = "retired";
  return s;
}

/* ─── Club Owner Career ─── */
/* Round 1524: the owner tail is soccerCareerOwner.ts (the list of clubs for
   sale and the season's call live there too); this is the season itself,
   which waits for the tail to be loaded. */
export function advanceOwnerSeason(prev: CareerState, clubs: readonly ClubData[] = []): CareerState {
  const s = ownerTail()?.ownerSeason(prev, clubs);
  if (!s) return prev;
  applyRetirementMoneySeason(s, s.ownerState!.season);
  return s;
}

export function endOwnerCareer(prev: CareerState): CareerState {
  const s = { ...prev };
  if (s.ownerState) {
    // Owner gets legacy bonus. Round 644: its own field, capped in calculateLegacy.
    s.ownerBonus = s.ownerState.promotions * 3 + s.ownerState.trophies * 5;
  }
  s.legacy = calculateLegacy(s);
  s.phase = "retired";
  return s;
}

/* ─── Share text ─── */
export function generateShareText(state: CareerState): string {
  const totals = getCareerTotals(state.seasons);
  const tier = state.legacy?.tier || "JOURNEYMAN";
  const totalTrophies = totals.leagueTitles + totals.domesticCups + totals.championsLeagues + totals.worldCups + totals.continentalCups + totals.nationsLeagues + totals.clubCups + totals.clubWorldCups + totals.communityShields + totals.germanSupercups;
  return `I finished my Soccer Career as a ${tier}: ${totals.goals} goals, ${totalTrophies} trophies, ${totals.ballonDors} Ballon d'Ors. Can you beat me? douknowball.com/soccer-career`;
}
