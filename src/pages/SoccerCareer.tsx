import { frenchDrawEdition } from '@/lib/soccerEuropeanQualifying';
import { latestItalianCup } from '@/lib/soccerCareerCoppaCalendar';
import { CareerClubBadge } from '@/components/soccer-career/CareerClubBadge';
import { OverallBreakdown } from "@/components/soccer-career/OverallBreakdown";
import { ClubCupReport } from '@/components/soccer-career/ClubCupReport';
import { LastSummer, OfferCupRoute, TournamentRoutes } from '@/components/soccer-career/TournamentRoutes';
import { SoccerTransferNoticeTarget } from "@/components/BrokenSaveRestore";
import { SoccerCareerFrame } from "@/components/soccer-career/SoccerCareerFrame";
import { CentreMountBoundary, keepTabInside, completedRecordsStorage, SaveMovedNotice, useSoccerPastCareers } from "@/components/soccer-career/SoccerCareerOverlays";
import { SAVE_KEY, adoptSoccerCareerSave } from "@/lib/soccerCareerSaveEntry";
import { SoccerCareerCreator, POSITIONS, FAMILY_COLORS, getPositionStatBars, StatBarGame, type CareerCreationSupport, type SoccerCareerDraft } from "@/components/soccer-career/SoccerCareerCreator";
import { acknowledgeChanceWheel, validChanceWheel } from '@/lib/careerChanceWheel';
import { closedPassport, isNationalDecision, nationalDecision } from '@/lib/soccerCareerRealismB';
import { soccerEventChoiceConsequence } from '@/lib/soccerCareerContracts';
import { Fragment, lazy, Suspense, useState, useCallback, useContext, useRef, useEffect, useLayoutEffect, useMemo, type ComponentType, type ComponentProps, type ReactNode, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { formatNumber } from '@/lib/formatNumber';
import { completedRecordCandidate, readCompletedRecords, retainCompletedRecord, recordRetentionStatus, type CompletedRecordCandidate, type RetainResult } from '@/lib/soccerCareerCompletedRecords';
import { focusDialogOnMount, escapeCloses } from '@/lib/dialogA11y';
import { useGameCompletion } from "@/hooks/useGameCompletion";
import { recordCompletion, recordActivity, recordStreakDay } from "@/lib/completions";
import VictoryMoment from '@/components/game/VictoryMoment';
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { getPersonalityDef, getAgentDef } from "@/lib/soccerCareerLife";
import { AgentReviewCard } from "@/components/soccer-career/AgentReviewCard";
import { agentReviewEligibility, changeCareerAgent } from "@/lib/soccerAgentReview";
import {
  type CareerState, type SeasonRecord, type ClubData, type ContractOffer, type TransferSituation,
  type RandomEvent, type EventChoice, type WorldCupResult, type WCMatch,
  type RivalPlayer, type RivalryEvent, type RivalrySummary,
  type LifestyleLevel, type FamilyStatus, type BallonDorResult,
  type UCLResult, type UCLKnockoutMatch, type Award,
  type LegacyResult, type LegacyTier, type PostRetirementChoice, type ManagerState,
  type PunditState, type OwnerState, type PunditAction,
  type NewsArticle, type SpendingItem, type SpendingCategory,
  type SocialMediaAction, type SponsorshipTier,
  type MoralDilemma, type MoralDilemmaChoice,
  initCareer, advanceYouthYear, acceptOffer, advanceProSeason,
  canOfferShieldKick, openingKickCompetition, canRecoverPendingShieldKick, readPendingShieldKick, resolvePendingShieldKick,
  canOfferContinentalFinal, canRecoverPendingContinentalFinal, readPendingContinentalFinal,
  resolvePendingContinentalFinal, readContinentalFinalKick,
  advanceCareerPlayedLeague, canOfferPlayedLeague, careerPlayedDivision, readPendingPlayedLeague, domesticFinalView, survivalMatchView, pokalMatchView, type PlayedCareerAction,
  setCupFirstRotation,
  dismissSummary, stayAtClub, signExtension, requestTransferDecision, applyEventChoice,
  dismissDebut, dismissWorldCup, retireFromInternational, dismissRivalryEvent,
  dismissBallonDor, giveBdorSpeech, bdorSpeechOpen, type BdorSpeechChoice, SOCCER_BALLON_DOR, SOCCER_BDOR_SPEECHES, SOCCER_WORLD_CUP_SPEECHES,
  giveWorldCupSpeech, type WorldCupSpeechChoice, manualRetire, choosePostRetirement, advanceManagerSeason, acceptManagerOffer, endManagerCareer, loadManagerMarket,
  acceptRetirementSuggestion, declineRetirementSuggestion, announceFarewellSeason,
  advancePunditSeason, endPunditCareer, punditLegacyPaid, playedSeniorSeason, POST_RETIREMENT_BONUS_CAP,
  advanceOwnerSeason, endOwnerCareer,
  dismissNewspaper, purchaseSpendingItem, SPENDING_ITEMS,
  applySocialMediaAction, handleCoverAthleteDecision, dismissSocialMediaPhase,
  applyMoralDilemmaChoice, dismissMoralDilemma, MORAL_DILEMMAS,
  applyRehabChoice,
  SOCIAL_MEDIA_ACTIONS, SPONSORSHIP_TIERS, SOCCER_COVER,
  dismissAppealResult,
  generateShareText, getYouthAcademyClub, spanishAcademyClubs, italianAcademyClubs, frenchAcademyClubs,
  getCareerTotals, calcOverall, effectivePotential, formatWage, formatNetWorth, formatFollowers,
  FALLBACK_CLUBS,
  answerPhoneText, unreadPhoneCount,
  applyTrainingResult, trainingAvailable, type TrainingDrill,
  repairCareer,
  applyMoneyAction,
  acceptLoan, projectLeagueApps,
  nextSeasonYear, managerNextSeasonYear, previousSeniorCall,
} from "@/lib/soccerCareerEngine";
import { DugoutTableBlock } from "@/components/soccer-career/DugoutTableBlock";
import { loadOwnerTail, ownerTail } from "@/lib/soccerOwnerGate";
import { careerBeforeBallonDorReveal, revealBallonDorResult, ballonDorAwaitingReveal } from "@/lib/soccerAwardReveal";
import { readChampionshipPromotion, readLeagueWorldSeason } from "@/lib/soccerCareerLeagueWorld";
import { readNationsLeagueCampaign, wonNationsLeague } from "@/lib/soccerNationsLeague";
import { wonClubWorldCup } from "@/lib/soccerClubWorldCup";
import { NationsLeagueHistory } from "@/components/soccer-career/NationsLeagueCampaign";
import { readCommunityShield, communityShieldWinningSeasons, communityShieldPlayerSide, readGermanSupercup, germanSupercupWinningSeasons, germanSupercupPlayerSide, type ShieldKickDirection } from '@/lib/soccerCareerExtraCups';
import { soccerExtensionQuote } from "@/lib/soccerCareerContracts";
import { loyaltyUncutWage } from "@/lib/soccerCareerLoyalty";
import { farewellEligibility, readSoccerFarewell } from "@/lib/soccerCareerFarewell";
import { retirementReason } from "@/lib/soccerCareerRetirementReason";
import { FarewellSeasonCard } from "@/components/soccer-career/FarewellSeasonCard";
import AgentBrief from '@/components/soccer-career/AgentBrief';
import { CoachPromiseRepair } from '@/components/soccer-career/CoachPromiseRepair';
import { CupFirstSeasonReview } from '@/components/soccer-career/CupFirstRotationCard';
import { HistoricalSupercupResult, ShieldKickCard, ShieldKickOffer, ShieldKickReview } from '@/components/soccer-career/ShieldKickCard';
import { ContinentalFinalCard, ContinentalFinalOffer, ContinentalFinalReview } from '@/components/soccer-career/ContinentalFinalCard';
import { readEuropeanFinal } from '@/lib/soccerCareerEuropeanFinal';
import { readPokalPlayer, savedQualifyingTie } from '@/lib/soccerSeasonCompetitions';
import { simulateNeutralFinal } from '@/lib/soccerCareerDomesticFinal';
import { CoppaMatchday } from '@/components/soccer-career/CoppaMatchday';
import { CopaMatchday } from '@/components/soccer-career/CopaCalendar';
import { copaDayText } from '@/lib/soccerCareerCopaCalendar';
import { DomesticFinalMatch, DomesticFinalOffer } from '@/components/soccer-career/DomesticFinalMatch';
import { PokalMatch } from '@/components/soccer-career/PokalMatch';
import { frenchPlayoffDates, frenchPlayoffVersion } from '@/lib/soccerLigue1Playoff';
import { usesFrenchCalendar } from '@/lib/soccerCareerFrenchCalendar';
import { usesSpanishCalendar } from '@/lib/soccerCareerSpanishCalendar';
import { hasBundesligaCalendar } from '@/lib/soccerBundesligaCalendar';
import { MatchdayQualifier, PlayedLeagueOffer, PlayedLeagueSeason, PlayedLeagueUnavailable } from '@/components/soccer-career/PlayedLeagueSeason';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';
import { isPlayedPremierDepth, PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V2 } from '@/lib/soccerCareerPlayedLeagueBook';
import { PLAYED_PREMIER_SCORING_2026_V2 } from '@/lib/soccerCareerPlayedLeague';
import { playedMatchdays } from '@/lib/soccerCareerPlayedFormats';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { CHAMPIONSHIP_SCORING_V1 } from '@/lib/soccerCareerChampionshipStrength';
import { PREMIER_CLOCK_V2 } from '@/lib/soccerCareerPremierMatchClock';
import { PREMIER_STRENGTH_V1 } from '@/lib/soccerCareerPremierStrength';
import type { ContinentalFinalDirection } from '@/lib/soccerCareerContinentalShootout';
import { acceptCoachPromiseRepair, coachPromiseRepairView, type CoachPromiseRepairView } from '@/lib/soccerCareerProgramme';
import { readTransferBrief, transferBriefResult } from '@/lib/soccerCareerTransferBrief';
/* Round 258, his ask alongside the net worth bug: "depending where u live
   ur currency will be diffrent". `money` rewrites the euro amounts inside
   any line the game draws, so a wage slip, an event consequence and a
   transfer fee all follow the same chosen currency. Display only: every
   number in the save stays in euros. */
import { localizeMoney as money, localizeMoneyGrouped as moneyLine, CURRENCIES, getCurrency, setCurrency, rateNote } from "@/lib/soccerCurrency";
/* Round 262: the squad you are actually in. Display only, and it renders
   nothing at all when we have no honest answer for that club and season. */
import { depthChart, GROUP_LABEL } from "@/lib/soccerClubSquad";
import { PlayerAgentPanel } from "@/components/soccer-career/PlayerAgentPanel";
import { ClubWageReview } from "@/components/soccer-career/ClubWageReview";
import { SquadTile } from "@/components/soccer-career/SquadTile";
import { ChampionshipPromotionPanel } from '@/components/soccer-career/ChampionshipPromotionPanel';
import { ReducedRolePlanNote, ReducedRoleSeasonNote } from "@/components/soccer-career/ReducedRoleNote";
import { personalGoalMilestone } from "@/lib/soccerCareerMilestone";
import { recordedClubGoals } from "@/lib/soccerCareerClubGoals";
import PressRoomTile from "@/components/soccer-career/PressRoomTile";
import type { TrophyCategory } from "@/components/soccer-career/TrophyCabinet";
import { CareerRecordsTile } from '@/components/soccer-career/CareerRecordsTile';
import { SeasonAmbitionTile, SeasonAmbitionResult } from '@/components/soccer-career/SeasonAmbitionTile';
import { DevelopmentReview } from '@/components/soccer-career/CareerGrowthForecast';
import { PreseasonPlanTile, PreseasonPlanResult } from '@/components/soccer-career/PreseasonPlanTile';
import { CareerMentorTile } from '@/components/soccer-career/CareerMentorTile';
import { coachingStartChoices, type CoachingStartQuote } from '@/lib/soccerCareerCoachingStart';
import { useSoccerCoachingStart } from '@/hooks/useSoccerCoachingStart';
import { useSoccerManagerJobReview } from '@/hooks/useSoccerManagerJobReview';
import { readManagerJobReview, type ManagerJobChoice, type ManagerJobQuote } from '@/lib/soccerCareerManagerJobReview';
import type { MoneyAction } from "@/lib/soccerMoney";
import { bankSummary } from "@/lib/soccerMoney";
const AttributesScreen = lazy(() => import("@/components/soccer-career/CareerAttributesScreen"));
const PhonePanel = lazy(() => import("@/components/soccer-career/PhonePanel"));
const CareerStory = lazy(() => import("@/components/soccer-career/CareerStory").catch(() => new Promise<never>(() => undefined)));
import { BAND_CLASS } from "@/lib/careerRatingBand";
import { soccerRatingRows, readMatchRating, readOvr, readSeasonRatingPath, ratingBand } from "@/lib/careerSeasonRatings";
import { applyDrillResult, type DrillKind } from "@/lib/careerDrills";
import { isSoccerDeckId, loadSoccerDeck, soccerDeckReady } from "@/lib/soccerDeckGate";
import { rollStartingOverall, rollPotential, potentialTier, adjustClubsForYear, allocOverall, normalizeAllocation, allocMax, ALLOC_MIN, playsLike, stepAllocation } from "@/lib/careerEras";
import { dugoutTableWords, ordinal, leagueWithArticle, readLeagueFinish, finishLeague, leagueInYear, leagueSeasonLine, namedInLeague } from "@/lib/soccerCareerLeague";
import { SeasonDerbyLines, DerbyChip, CareerDerbyTotals } from "@/components/soccer-career/DerbyLines";
import { SeasonCupExitLine, SeasonCupWinBlock } from "@/components/soccer-career/CupRunLines";
import { cupCabinetLabel, cupChipLabel } from "@/lib/soccerCareerCup";
import { derbyHeroSeasons } from "@/lib/soccerCareerDerby";
import type { WorldSeason } from "@/lib/soccerPhone";
import { soccerMoraleLine } from "@/lib/careerForm";
import {
  type PlayerAppearance, getCelebration,
} from "@/lib/soccerCareerAppearance";
import { seasonFamilySummary, type SeasonFamilyContext } from "@/lib/seasonFamilySummary";
import PlayerAvatar from "@/components/soccer-career/PlayerAvatar";
import { Confetti } from "@/components/soccer-career/CareerFx";
import { BallonVoteHistory, BallonVoteReview } from "@/components/soccer-career/BallonVoteReview";
import { AwardsNightCard, SpeechChoices, SpokenSpeech } from "@/components/career/AwardsNightCard";
import { availableSpeeches, givenSpeechOf } from "@/lib/careerAwardsNight";
import { CelebrationStyles, revealDelay } from "@/components/club-manager/Celebration";
import { SignedSlip } from "@/components/soccer-career/SignedSlip";
const SoccerOfferReview = lazy(() => import("@/components/soccer-career/SoccerOfferReview").then(m => ({ default: m.SoccerOfferReview })));
import { buildSoccerOfferReview } from "@/lib/soccerOfferReview";
import type { SignedNote } from "@/components/soccer-career/SignedSlip";
import { AcademyFocusPicker, AcademyPlacementRecord, AcademyReportCard } from "@/components/soccer-career/AcademyReportCard";
import { AcademyInvitations } from "@/components/soccer-career/AcademyInvitations";
import { InternationalReturnCard } from "@/components/soccer-career/InternationalReturnCard";
import { internationalReturnEligibility, makeInternationallyAvailable } from "@/lib/soccerInternationalReturn";
import { savedAcademyReport, academyFocusOf, academyPlacementOf, hasFirstTeamPlacement, PLACEMENT_SENIOR_GAMES, PLACEMENT_YOUTH_GAMES, withAcademyFocus, withFirstTeamTraining, type AcademyFocus } from "@/lib/soccerCareerAcademy";
import { playYouthInternational } from "@/lib/soccerCareerYouth";
import { YouthInternationals } from "@/components/soccer-career/YouthInternationals";
import { declinesShadyOffers, discloseOffFieldIncome, disclosureQuote, goldenBootDealClosed, heatLabel, setShadyOfferFilter } from "@/lib/soccerCareerCorruption";
import ShareButtons from "@/components/game/ShareButtons";
import { FlagImg, FlagFromEmoji, TextWithFlags } from "@/components/FlagImg";
import { shareResult } from "@/lib/share";
import { topInset, useRevealScroll } from "@/hooks/useRevealScroll";
import { saveFence } from '@/lib/saveFence';
import { browserStorage, SET_ASIDE_SLOT_KEY } from '@/lib/brokenSaveRecovery';
import { keepSoccerCareerBeforeImage } from '@/lib/soccerCareerMigration';
import { startCareerVisit, recordSoccerCareerSavedAt } from '@/lib/soccerCareerSaveReceipt';
import { keepSoccerCareerCheckpoint } from '@/lib/soccerCareerCheckpoint';
import { holdPendingSave } from '@/lib/safeStorage';
import { useSaveFenceWatch } from '@/hooks/useSaveFenceWatch';
import { useArrivalTop } from '@/hooks/useArrivalTop';
import { readProvisional } from "@/lib/soccerProvisionalSquad";
import { ProvisionalSquad } from "@/components/soccer-career/ProvisionalSquad";
import { TournamentCard, InternationalHistoryTile } from "@/components/soccer-career/InternationalPanel";
import { beatStyle, debutMomentKey, legacyMomentKey, rivalryMomentKey, settleLoadedMoments, useCareerMoment } from "@/components/soccer-career/careerMoments";
import { decodeSoccerCareerSave, isSoccerCareerSave, isSavedClubVerdictOffer, offersInIncompleteWindow, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION, UnsupportedSoccerCareerSaveVersion } from '@/lib/soccerCareerSave';
import type { SoccerProgressStep } from '@/lib/soccerProgressSummary';
import { registerSoccerProgressReport } from '@/lib/reportContext';
import { emptyDecision, needsDecisionCopy, optionalLoans, recoverEmptyDecision, soccerProgressReport } from '@/lib/soccerDecisionRecovery';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { readSeasonMoments } from '@/lib/season/momentsSave';
/* Round 1045: the Season Centre loads only when a person presses for it, and
   the Ratings dialog when it is opened (step 7 of the round: the weight it
   adds is paid here, never by a budget). */
const SoccerSeasonCentre = lazy(() => import("@/components/soccer-career/SoccerSeasonCentre"));
/* Round 1524: the club owner's screens ride with the owner tail in one lazy chunk (src/lib/soccerOwnerGate.ts) */
/* a chunk that fails, or resolves empty (freshBuild cancels the preload error), keeps its placeholder, as CareerStory's does */
const ownerScreens = () => import("@/components/soccer-career/OwnerTail").then(m => { if (!m?.OwnerPanel) throw new Error("owner screens"); return m; });
const OwnerClubSale = lazy(() => ownerScreens().then(m => ({ default: m.OwnerClubSale })).catch(() => new Promise<never>(() => undefined)));
const OwnerPanel = lazy(() => ownerScreens().then(m => ({ default: m.OwnerPanel })).catch(() => new Promise<never>(() => undefined)));
const CoachingStartChooser = lazy(() => import('@/components/soccer-career/CoachingStartChooser').catch(() => new Promise<never>(() => undefined)));
const SoccerManagerJobReview = lazy(() => import('@/components/soccer-career/SoccerManagerJobReview'));
const CoachingStartWait = ({ onBack }: { onBack: () => void }) => <div className="rounded-xl border border-border p-4 space-y-3"><Button onClick={onBack} variant="outline" className="h-11">Back</Button><p role="status" className="text-sm">Opening coaching options...</p></div>;
/* the sale list's placeholder keeps its Back where the list puts it, so a chunk that never lands cannot strand the doors */
const OwnerSaleWait = ({ onBack }: { onBack: () => void }) => <div className="min-h-[14rem]"><Button onClick={onBack} variant="ghost" className="h-8 px-2 text-xs font-bold">Back</Button></div>;
const OWNER_LOAD_FAILED = "The club owner side didn't load. Check your connection and try again.";
/* the owner panel's placeholder: the same box while the screens load, and if their chunk cannot load it says so
   with Retry (a reload, as the Season Centre's does: the save is already on disk), so a blank box never sits over
   a season button that waits for the panel's call */
const OwnerPanelWait = () => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    ownerScreens().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  return (
    <div className="min-h-[24rem] rounded-xl border border-border bg-card">
      {failed && (
        <div className="space-y-3 p-4 text-center">
          <p className="text-sm">Couldn't load your club's screen. Your career is safe.</p>
          <button type="button" onClick={() => { if (!reloadToRetryChunk()) toast(OWNER_LOAD_FAILED, PAGE_TOAST); }} className="h-10 w-full rounded-lg border border-border text-sm font-semibold">↻ Retry</button>
        </div>
      )}
    </div>
  );
};
const TrophyCabinet = lazy(() => import("@/components/soccer-career/TrophyCabinet"));
const SeasonRatings = lazy(() => import("@/components/soccer-career/SeasonRatings"));
const SoccerDerbyHistory = lazy(() => import("@/components/soccer-career/SoccerDerbyHistory"));
const CareerChanceWheel = lazy(() => import('@/components/soccer-career/CareerChanceWheel'));
const SoccerCareerProgramme = lazy(() => import("@/components/soccer-career/SoccerCareerProgramme"));
/* Round 1047: the training ground (its drills and its boards) loads when it
   is opened, not with the page; the page's budget came down by what it weighed. */
const TrainingPanel = lazy(() => import("@/components/soccer-career/TrainingPanel"));
/* ─── Constants ─── */
// Round 76: 131 nations (was 49), every one with a real flag in FlagImg,
// sorted alphabetically so yours is findable in the scroll.
/* Release BS fix: the trophy loading layer takes focus before the lazy cabinet mounts, so the cabinet would record
   the layer as its opener. This holds the real opener from the first render and hands focus back to it on close,
   the phone's rule. */
function ReturnFocusOnClose({ children }: { children: ReactNode }) {
  const opener = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  useLayoutEffect(() => () => queueMicrotask(() => {
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }), []);
  return <>{children}</>;
}
function PhoneSurface(props: ComponentProps<typeof PhonePanel>) {
  const opener = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  useLayoutEffect(() => () => queueMicrotask(() => {
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }), []);
  return (
    <CentreMountBoundary what="phone" onClose={props.onClose}>
      <Suspense fallback={
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" data-phone-loading>
          <div role="dialog" aria-modal="true" aria-label="Opening your phone" tabIndex={-1} ref={focusDialogOnMount}
            onKeyDown={event => {
              if (event.key === "Tab") { event.preventDefault(); event.stopPropagation(); event.currentTarget.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true }); }
              else escapeCloses(props.onClose)(event);
            }} className="w-full max-w-sm rounded-2xl border border-border bg-card p-4 text-center outline-none">
            <p role="status" className="text-sm">Opening your phone...</p>
            <button type="button" onClick={props.onClose} className="mt-3 min-h-11 min-w-11 rounded-lg border border-border px-4 text-sm font-bold">Close</button>
          </div>
        </div>
      }>
        <PhonePanel {...props} />
      </Suspense>
    </CentreMountBoundary>
  );
}
function hasRepresentedShield(row: SeasonRecord): boolean {
  const match = readCommunityShield(row);
  return match !== null && communityShieldPlayerSide(match) !== null;
}

function hasRepresentedGermanSupercup(row: SeasonRecord): boolean {
  const match = readGermanSupercup(row);
  return match !== null && germanSupercupPlayerSide(match) !== null;
}

/* Round 972: the cabinet tile for continental club cups won outside UEFA. One
   name when every win was the same cup, a plain label when the cup was renamed
   or the player won in two parts of the world. */
function clubCupTileLabel(seasons: SeasonRecord[]): string {
  const names = [...new Set(seasons.map(s => s.clubCupTitle).filter((n): n is string => !!n))];
  return names.length === 1 ? names[0] : "Club continental cups";
}

/* ─── Position-specific career stats display ─── */
function getPositionCareerStats(pos: string, totals: ReturnType<typeof getCareerTotals>, seasons: SeasonRecord[]): { l: string; v: number | null }[] {
  const trophies = totals.leagueTitles + totals.domesticCups + totals.championsLeagues + totals.worldCups + totals.continentalCups + totals.nationsLeagues + totals.clubCups + totals.clubWorldCups + totals.communityShields + totals.germanSupercups;
  const backLine = ["CB", "LB", "RB"].includes(pos);
  const missingSheets = backLine && soccerRatingRows(seasons, pos).some(row => row.stats.some(stat => stat.short === "CS" && stat.value === null));

  if (pos === "GK") return [
    { l: "Apps", v: totals.apps },
    { l: "Clean Sheets", v: totals.cleanSheets },
    { l: "Trophies", v: trophies },
  ];
  if (backLine) return [
    { l: "Apps", v: totals.apps },
    { l: "Goals", v: totals.goals },
    { l: "Clean Sheets", v: missingSheets ? null : totals.cleanSheets },
    { l: "Trophies", v: trophies },
  ];
  return [
    { l: "Apps", v: totals.apps },
    { l: "Goals", v: totals.goals },
    { l: "Assists", v: totals.assists },
    { l: "Trophies", v: trophies },
  ];
}

export function CareerStatsCard({ career, totals, onDerbyHistory }: { career: Pick<CareerState, "position" | "seasons">; totals: ReturnType<typeof getCareerTotals>; onDerbyHistory?: () => void }) {
  const stats = getPositionCareerStats(career.position, totals, career.seasons);
  return <div className="bg-card border border-border rounded-xl p-4" data-career-recorded-stats>
    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Career Stats</span>
    <p className="mt-1 text-xs text-muted-foreground">Only stats kept in your season records are shown.</p>
    <div className={`grid gap-3 mt-3 ${stats.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
      {stats.map(s => <div key={s.l} className="text-center" data-career-stat={s.l}>
        <div className="text-lg sm:text-xl font-black">{s.v === null ? <span aria-label="may not have been counted" title="May not have been counted in every season">-</span> : formatNumber(s.v)}</div>
        <div className="text-xs text-muted-foreground">{s.l}</div>
      </div>)}
    </div>
    {stats.some(s => s.v === null) && <p className="mt-2 text-xs text-muted-foreground">Clean sheets may not have been counted in older seasons.</p>}
    <CareerDerbyTotals seasons={career.seasons} />
    {onDerbyHistory && career.seasons.some(s => s.type === "playing") && <button type="button" onClick={onDerbyHistory} data-open-derby-history
      className="mt-2 min-h-11 rounded-lg px-3 text-xs font-bold text-orange-400 hover:bg-orange-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">🔥 Derby history</button>}
  </div>;
}

/* ─── Timeline Entry ─── */
function TimelineEntry({ season, goals, position, isCurrent, isLast, shieldWin = false, germanSupercupWin = false }: { season: SeasonRecord; goals: number; position: string; isCurrent: boolean; isLast: boolean; shieldWin?: boolean; germanSupercupWin?: boolean }) {
  const label = season.type === "youth" ? "A" : season.type === "retired" ? "R" : null;
  const trophies = [season.leagueTitle && "🏆", season.domesticCup && "🏆", season.championsLeague && "⭐", season.clubCupTitle && "⭐", season.worldCup && "🌍", season.continentalCup && "🌐", wonNationsLeague(season) && "🏆", wonClubWorldCup(season) && "🏆", shieldWin && "🛡️", germanSupercupWin && "🛡️", season.ballonDor && "🏅"].filter(Boolean);
  const finish = season.type === "playing" ? readLeagueFinish(season) : null;
  /* Round 1011: the season's match rating and the overall it was played at,
     read through the same rules as the Ratings screen. A season nobody played
     has no rating here (never a 0.0), and a row saved before the overall was
     kept simply shows none. The stats are the ones this position keeps. */
  const rated = season.type === "playing" ? readMatchRating(season) : null;
  const playedAt = rated !== null ? readOvr(season.ovr) : null;
  const statLine = season.type === "playing" ? soccerRatingRows([{ ...season, goals }], position)[0]?.stats ?? [] : [];

  return (
    <div className={`relative flex items-start gap-3 py-2 px-3 rounded-lg transition-colors ${isCurrent ? 'bg-emerald-500/15 border border-emerald-500/30' : ''}`} data-timeline-season={season.year}>
      {!isLast && <div className="absolute left-[1.65rem] top-9 w-0.5 h-[calc(100%-0.5rem)] bg-border" />}
      <div className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black z-10 ${
        label === "A" ? "bg-amber-500/80 text-amber-950" :
        label === "R" ? "bg-muted text-muted-foreground" :
        isCurrent ? "bg-emerald-500 text-black" : "bg-muted/60 text-muted-foreground"
      }`}>
        {label || (season.year % 100).toString().padStart(2, "0")}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{season.age}y</span>
          <span className="text-xs font-semibold truncate flex items-center gap-1"><FlagImg name={season.clubCountry} size={16} />{season.club}{season.onLoanFrom ? <span className="text-muted-foreground font-normal"> (loan)</span> : null}</span>
        </div>
        {season.type === "playing" && (
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {rated !== null && (
              <span className={`text-[10px] font-black px-1 rounded bg-muted/40 tabular-nums ${BAND_CLASS[ratingBand(rated)]}`} data-season-rating={rated.toFixed(1)} title={`Average match rating ${rated.toFixed(1)}`}>
                {rated.toFixed(1)}
              </span>
            )}
            {playedAt !== null && (
              <span className="text-[10px] text-muted-foreground tabular-nums" data-season-ovr={playedAt} title={`Played this season at OVR ${playedAt}`}>OVR {playedAt}</span>
            )}
            <span className="text-[10px] text-muted-foreground">
              {statLine.map((st, i) => (
                <Fragment key={st.label}>
                  {i > 0 && " · "}
                  {st.value === null
                    ? <span title={`${st.label} may not have been counted this season`} aria-label={`${st.label} may not have been counted`}>-{st.short}</span>
                    : `${st.value}${st.short}`}
                </Fragment>
              ))}
            </span>
            {/* Round 929: where the club finished. Absent on old saves and in
                leagues whose size is not verified, so it prints nothing there. */}
            {finish && (
              <span
                className={`text-[9px] font-bold px-1 rounded tabular-nums ${finish.finish === 1 ? "bg-amber-500/20 text-amber-400" : "bg-muted/60 text-muted-foreground"}`}
                title={finish.size ? `Finished ${ordinal(finish.finish)} of ${finish.size}` : `Finished ${ordinal(finish.finish)}`}
              >
                {ordinal(finish.finish)}
              </span>
            )}
            {/* Round 1012: your derby record that season, nothing on old saves. */}
            <DerbyChip season={season} />
            {trophies.length > 0 && <span className="text-[11px]">{trophies.join("")}</span>}
          </div>
        )}
        {season.type === "youth" && <span className="text-[10px] text-amber-400/70">Youth Academy</span>}
        <AcademyPlacementRecord season={season} />
        {season.type === "retired" && <span className="text-[10px] text-muted-foreground">Retired</span>}
      </div>
    </div>
  );
}

/* ─── Contract Offer Card ─── */
/* Round 267: an offer is not just money and a badge, it is a queue you are
   joining. Where the real squad for that club and season exists, the card says
   where you would slot into it and who would be in front of you, which is the
   difference between "Arsenal want me" and "Arsenal want me as a fourth
   choice". Display only, same as the squad card: it reads the same baked data
   and changes nothing about the offer or the simulation. No data for that club
   or year means no line, never a guess. */
function OfferFitLine({ offer, career }: { offer: ContractOffer; career: CareerState }) {
  const year = (career.seasons[career.seasons.length - 1]?.year ?? 0) + 1;
  const chart = depthChart(offer.club.name, year, career.position, career.overall, career.playerName);
  if (!chart) return null;
  const label = GROUP_LABEL[chart.group];
  return (
    <div data-offer-fit className="text-[11px] text-muted-foreground border-t border-border/50 pt-2">
      {chart.ahead === 0
        ? `👑 You would be their best of the ${label} on day one.`
        : `📋 You would be ${ordinalPlace(chart.ahead + 1)} of ${chart.men.length} ${label} there${chart.aheadOfMe ? `, behind ${chart.aheadOfMe.name}` : ""}.`}
    </div>
  );
}

/** Round 1037: the club card's league, for the season the card is labelled
 *  with: the ledgers' before 2026-27 (nothing when they place the club in
 *  no league that year), the saved label from then on. */
function clubCardLeague(career: CareerState, year: number): string {
  const name = leagueInYear({ name: career.currentClub, league: career.currentLeague }, year);
  return name ? `${name} · ` : "";
}

/** Round 1037: "Championship, 2005-06 · " in front of a loan's terms, the
 *  league the club is in the season of the loan, or nothing. */
function loanLeagueLine(club: ClubData, career: CareerState): string {
  const line = leagueSeasonLine(club, nextSeasonYear(career));
  return line ? `${line} · ` : "";
}

function OfferCard({ offer, onAccept, career }: { offer: ContractOffer; onAccept: () => void; career: CareerState }) {
  /* Round 1037: the league the club is in the season this contract starts */
  const firstItalianOffer = career.phase === 'contract_offer' && career.italianAcademyYear === nextSeasonYear(career)
    && offer.club.country === 'Italy';
  const leagueLine = leagueSeasonLine(offer.club, nextSeasonYear(career))
    ?? (firstItalianOffer ? `Outside Serie A in ${career.italianAcademyYear}. Quick sim only.` : null);
  const review = buildSoccerOfferReview(career, offer);
  const placement = career.phase === "contract_offer" ? academyPlacementOf(career.seasons[career.seasons.length - 1]) : undefined;
  const placementTerms = placement && (placement.club === offer.club.name
    ? `Your first-team training at ${placement.club} earns up to ${PLACEMENT_SENIOR_GAMES} extra planned league appearances here in your first senior season.`
    : `Signing here gives up the first-team place you trained for at ${placement.club}.`);
  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-3">
        <CareerClubBadge colour={offer.club.color} label={offer.club.name.slice(0, 2).toUpperCase()} />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm truncate flex items-center gap-1"><FlagImg name={offer.club.country} size={16} />{offer.club.name}</div>
          {leagueLine && <div className="text-[11px] text-muted-foreground">{leagueLine}</div>}
        </div>
        {offer.isDreamClub && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">⭐ Dream Club</span>}
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
        <span>📋 {offer.contractYears}yr</span>
        <span>💰 {formatWage(review.signedWage)}</span>
        {offer.transferFee > 0 && <span>🏷️ {money(`€${offer.transferFee.toFixed(1)}M`)} fee</span>}
        {offer.transferFee === 0 && offer.contractYears > 0 && <span className="text-emerald-400 font-semibold">Free transfer</span>}
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted/40">Tier {offer.club.tier}</span>
      </div>
      {review.wageDelta !== null && review.wageDelta < 0 && <div className="text-xs text-amber-400">Lower weekly wage than your current deal</div>}
      {review.loyaltyQuote && <p data-loyalty-offer className="text-xs text-emerald-400">Loyalty deal: {moneyLine('€' + review.loyaltyQuote.bonusEuros.toLocaleString('en-US'))} after {review.loyaltyQuote.years} recorded contract seasons. Leaving early forfeits it.</p>}
      {review.loyaltyForfeitEuros && <p data-loyalty-forfeit className="text-xs text-amber-400">A permanent move here forfeits {moneyLine('€' + review.loyaltyForfeitEuros.toLocaleString('en-US'))} of unpaid loyalty pay.</p>}
      <OfferCupRoute career={career} club={offer.club} />
      {career && <OfferFitLine offer={offer} career={career} />}
      <Suspense fallback={<div role="status" data-offer-review-loading className="flex h-11 items-center justify-center rounded-lg border border-border text-sm text-muted-foreground">Opening contract review...</div>}>
        <SoccerOfferReview club={offer.club.name} review={review} onAccept={onAccept} placementTerms={placementTerms} />
      </Suspense>
    </div>
  );
}

/* ─── Newspaper Card ─── */
function NewspaperCard({ articles, seasonKey, onContinue, continueRef }: { articles: NewsArticle[]; seasonKey: number; onContinue: () => void; continueRef: React.RefObject<HTMLButtonElement> }) {
  const typeColor = (t: string) => {
    switch (t) {
      case "positive": return "text-emerald-400";
      case "negative": return "text-red-400";
      case "transfer": return "text-blue-400";
      case "milestone": return "text-amber-400";
      default: return "text-foreground";
    }
  };
  const typeLabel = (t: string) => {
    switch (t) {
      case "positive": return "📰";
      case "negative": return "⚠️";
      case "transfer": return "💼";
      case "milestone": return "🏆";
      default: return "📰";
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-center py-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">📰 In The Headlines</span>
      </div>
      {articles.map((article, i) => (
        /* Round 530: the front pages tick in one at a time, keyed on the season
           plus index so a new edition re-runs the stagger and an unrelated
           re-render does not. A milestone edition glows gold; the glow sits on
           the inner card because the kit's classes share one animation slot. */
        <div key={`${seasonKey}-${i}`} className="cm-tick-in" style={{ animationDelay: revealDelay(i) }}>
        <div className={`bg-card border-2 rounded-xl overflow-hidden ${article.type === "milestone" ? "border-amber-400/50 cm-gold-glow" : "border-border"}`}>
          {/* Newspaper masthead */}
          <div className="bg-muted/30 border-b border-border px-4 py-2 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground italic">{article.newspaper}</span>
            <span className="text-[10px] text-muted-foreground">{typeLabel(article.type)}</span>
          </div>
          {/* Headline */}
          <div className="px-4 pt-4 pb-2">
            <h3 className={`text-base sm:text-lg font-black leading-tight ${typeColor(article.type)}`} style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
              {money(article.headline)}
            </h3>
          </div>
          {/* Separator */}
          <div className="mx-4 border-t border-border" />
          {/* Body */}
          <div className="px-4 pt-2 pb-4">
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed" style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
              {money(article.body)}
            </p>
          </div>
        </div>
        </div>
      ))}
      <Button ref={continueRef} onClick={onContinue} className="w-full h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-black">
        Continue to Season Summary →
      </Button>
    </div>
  );
}

/* ─── Season Summary Card ─── */
function SeasonSummaryCard({ tournament, season, goals, position, onContinue, continueRef, appearance, leagueOf, world, familyContext, goalMilestone, coachRepair, shieldWin = false, germanSupercupWin = false }: { tournament?: CareerState['pendingTournament']; season: SeasonRecord; goals: number; position: string; onContinue: () => void; continueRef: React.RefObject<HTMLButtonElement>; appearance?: PlayerAppearance | null; leagueOf?: { key: string; name: string } | null; world?: WorldSeason | null; familyContext?: SeasonFamilyContext; goalMilestone?: ReturnType<typeof personalGoalMilestone>; coachRepair?: CoachPromiseRepairView | null; shieldWin?: boolean; germanSupercupWin?: boolean }) {
  /* Round 1037: the finish is printed in the league the club was in that
     season (finishLeague), the phone's world is read by its key */
  const playedWorld = readLeagueWorldSeason(season);
  const promotion = readChampionshipPromotion(season);
  const continentalKick = readContinentalFinalKick(season);
  const liveCup = season.playedEuropeanFinal && readPokalPlayer(season) && readEuropeanFinal(season);
  const duty = season.programme?.choices?.set_pieces;
  const cornerReport = (duty === 'share_corners' || duty === 'lead_corners') && season.programme?.outcomes?.set_pieces;
  const league = playedWorld?.league ?? leagueOf?.key;
  const leagueName = playedWorld?.league ?? leagueOf?.name;
  const isGK = position === "GK";
  const selection = tournament?.year === season.year && tournament.provisional?.position === position
    ? readProvisional(tournament) : null;
  const trophies = [season.leagueTitle && "🏆 League", season.domesticCup && `🏆 ${cupChipLabel(season)}`, season.championsLeague && "⭐ UCL", season.clubCupTitle && `⭐ ${season.clubCupTitle}`, !selection && season.worldCup && "🌍 World Cup", !selection && season.continentalCup && "🌐 Continental", wonNationsLeague(season) && "🏆 Nations League", wonClubWorldCup(season) && "🏆 Club World Cup", shieldWin && "🛡️ Community Shield", germanSupercupWin && "🛡️ German Supercup", season.ballonDor && "🏅 Ballon d'Or"].filter(Boolean);
  /* Round 929: the champion is the one the phone's world already crowned for
     this season, so the card and the feed can never name two winners. */
  const finish = readLeagueFinish(season);
  const crowned = finish && finish.finish !== 1
    ? playedWorld?.champion ?? (league && world && world.year === season.year && world.leagues?.[league] !== season.club ? world.leagues?.[league] : null)
    : null;
  /* Round 1037: the phone's champion is named only if that club really was
     in the league that season */
  const champion = crowned && league && (playedWorld ? playedWorld.members.includes(crowned) : namedInLeague(crowned, league, season.year)) ? crowned : null;
  const celebration = appearance ? getCelebration(appearance.celebration) : null;
  const familySummary = appearance?.celebration === "cradle" ? seasonFamilySummary({ year: season.year, goals }, familyContext) : null;
  const summaryRating = readMatchRating(season);
  const summaryOvr = summaryRating !== null ? readOvr(season.ovr) : null;
  const path = readSeasonRatingPath(season.ratingPath);

  return (
    <div className="relative bg-card border-2 border-emerald-500/30 rounded-xl p-5 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {trophies.length > 0 && <Confetti pieces={trophies.length >= 2 ? 55 : 34} gold />}
      <div className="text-center">
        <h3 className="text-lg font-black">Season Summary</h3>
        <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><FlagImg name={season.clubCountry} size={14} />{season.club}{season.onLoanFrom ? ` (on loan from ${season.onLoanFrom})` : ""} · {season.year}/{(season.year + 1).toString().slice(-2)}</p>
        {finish && (
          <p className="text-xs font-semibold mt-1">
            {finish.finish === 1
              ? <>Champions{leagueName ? ` of ${leagueWithArticle(leagueName)}` : ""}{finish.size ? `, top of ${finish.size}` : ""}</>
              : <>Finished {ordinal(finish.finish)}{finish.size ? ` of ${finish.size}` : ""}{leagueName ? ` in ${leagueWithArticle(leagueName)}` : ""}</>}
            {champion && <span className="font-normal text-muted-foreground"> · {champion} won it</span>}
          </p>
        )}
      </div>

      {/* Round 530: the finals, printed in place. They used to count up from
          zero, which is Round 147's rule broken (a number passing through
          values that were never true). The card's own fade is the arrival. */}
      <div className="grid grid-cols-3 gap-3">
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className="text-xl font-black tabular-nums">{season.apps}</div>
          <div className="text-[10px] text-muted-foreground">Apps</div>
        </div>
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className="text-xl font-black tabular-nums">{isGK ? season.cleanSheets : goals}</div>
          <div className="text-[10px] text-muted-foreground">{isGK ? "Clean Sheets" : "Goals"}</div>
        </div>
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className="text-xl font-black tabular-nums">{season.assists}</div>
          <div className="text-[10px] text-muted-foreground">Assists</div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        {/* Round 1011: a ban, prison or doping year was never played, so it
            has no rating to show (it used to print 0.0). The overall the
            season was played at sits beside it when the row has one. */}
        <span data-summary-rating>
          Avg Rating: {summaryRating === null
            ? <strong className="text-muted-foreground" aria-label="no rating, no games played" title="No games played this season">-</strong>
            : <strong className="text-foreground">{summaryRating.toFixed(1)}</strong>}
          {summaryOvr !== null && <span data-summary-ovr> · {path ? 'Avg OVR' : 'Played at OVR'} <strong className="text-foreground">{summaryOvr}</strong></span>}
        </span>
        <span>
          {season.playedSpanishDisciplineSeal && season.playedLeague?.league === 'La Liga' && 'La Liga · '}
          {season.playedItalianDisciplineSeal && season.playedLeague?.league === 'Serie A' && 'Serie A · '}
          🟨 {season.yellowCards} 🟥 {season.redCards}
        </span>
      </div>
      {path && (
        <div data-soccer-rating-path className="rounded-lg bg-muted/20 p-2">
          <p className="mb-1 text-xs font-semibold">OVR through the season</p>
          <dl className="grid grid-cols-5 gap-1 text-center text-[10px]">
            {['Start', 'Early', 'Mid', 'Late', 'Finish'].map((label, index) => (
              <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="text-sm font-bold tabular-nums">{path[index]}</dd></div>
            ))}
          </dl>
        </div>
      )}

      {playedWorld && <p data-summary-league-world className="text-xs text-muted-foreground">{promotion ? "Promotion and relegation follow your career's simulated league results." : playedWorld.simulation === "simulated-partial" ? "Your career's simulated league world. The lower division uses a partial club pool." : "Your career's simulated league world. Promotion and relegation use a simplified two-division model."}</p>}
      {playedWorld?.movement && <p data-summary-club-movement className="text-xs font-semibold">
        {playedWorld.movement.kind === "relegated" ? "🔻" : "🟢"} {playedWorld.movement.club} {playedWorld.movement.kind} to {playedWorld.movement.to} for next season.
      </p>}
      {promotion && <ChampionshipPromotionPanel promotion={promotion} club={season.club} league={leagueName} />}
      {/* Round 1012: how each derby went, at most three lines, nothing on old saves. */}
      <SeasonDerbyLines season={season} />
      {/* Round 1041: a cup run that ended early, one line; nothing on old saves. */}
      <SeasonCupExitLine season={season} />
      <SeasonAmbitionResult season={season} />
      <DevelopmentReview season={season} />
      <PreseasonPlanResult season={season} />
      {typeof cornerReport === 'string' && <p data-corner-duty-result className="rounded-lg bg-muted/20 p-3 text-sm">{cornerReport}</p>}
      <CupFirstSeasonReview season={season} />
      <ShieldKickReview season={season} />
      {continentalKick && <ContinentalFinalReview kick={continentalKick} />}
      {liveCup && <section data-europe-final-review="" className="space-y-1 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
        <h3 className="font-bold">Champions League · {liveCup.row.won ? 'Winners' : 'Runners-up'}</h3>
        <p>{season.club} {liveCup.row.goalsFor}-{liveCup.row.goalsAgainst} {liveCup.row.opponent}</p>
        {liveCup.row.afterExtraTime && <p>{liveCup.row.decidedBy === 'penalties'
          ? 'Penalties · ' + liveCup.row.pensFor + '-' + liveCup.row.pensAgainst : 'After extra time'}</p>}
        <p>{liveCup.mark.minutes} min · {liveCup.mark.scored} G · {liveCup.mark.assists} A · Rating {liveCup.mark.value.toFixed(1)}</p>
      </section>}
      {coachRepair && coachRepair.reviewYear === season.year && coachRepair.club === season.club
        && coachRepair.status !== 'available' && coachRepair.status !== 'agreed' && <CoachPromiseRepair view={coachRepair} />}
      <ReducedRoleSeasonNote season={season} />
      <AcademyPlacementRecord season={season} />
      {goalMilestone && <p data-career-goal-milestone className="rounded-lg bg-emerald-500/10 p-3 text-xs">
        You reached {goalMilestone.threshold} senior club goals this season. Your recorded tally went from {goalMilestone.previous} to {goalMilestone.total}.
      </p>}

      {season.injury && (
        /* Round 530: one shake as it lands, nothing more. */
        <div className="cm-loss-shake bg-red-500/10 border border-red-500/20 rounded-lg p-2 text-center">
          <span className="text-xs font-bold text-red-400">🚑 {season.injury}, out {season.injuryWeeks} weeks</span>
        </div>
      )}

      {celebration && !isGK && goals > 0 && (
        <p data-summary-celebration className="text-[11px] text-muted-foreground text-center leading-snug animate-fade-in">
          {/* Round 129: "7 times this season you rip off toward the corner flag"
              was the shape he flagged. Goals are the thing being counted, so
              count goals, and let the celebration finish the sentence. */}
          {celebration.emoji} {familySummary ?? (goals === 1
            ? <>One goal this season, and you {celebration.line}.</>
            : <>{goals} goals this season, and every one of them you {celebration.line}.</>)}
        </p>
      )}

      {trophies.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-center text-amber-400">
          <VictoryMoment key={`${season.year}-${season.club}`}>
            <span className="text-sm font-bold text-foreground">{trophies.join(" · ")}</span>
            {/* Round 1041: the won cup's run, round by round */}
            <SeasonCupWinBlock season={season} />
          </VictoryMoment>
        </div>
      )}

      {selection && tournament && <ProvisionalSquad board={selection} nation={tournament.nation} tournament={tournament.name} />}
      <Button ref={continueRef} onClick={onContinue} className="w-full h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-black">
        Continue →
      </Button>
    </div>
  );
}

/** Lift fixed career controls above the end ad or footer, clearing controls that would
 * otherwise pass behind the top navigation on a short or enlarged viewport. */
function useCareerDock(mainRef: RefObject<HTMLElement>, active: boolean, phase?: CareerState["phase"]) {
  useLayoutEffect(() => {
    const main = mainRef.current;
    const footer = document.querySelector('footer[data-site-chrome]');
    if (!main || !footer || !active) return;
    const returnLink = footer.querySelector<HTMLAnchorElement>('[data-soccer-control-return]');
    let raf = 0;
    let lastLift = -1;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight;
      const endAd = document.querySelector<HTMLElement>('[data-public-footer-ad]');
      const endTop = Math.min(footer.getBoundingClientRect().top,
        endAd?.offsetHeight ? endAd.getBoundingClientRect().top : vh);
      const offset = endTop < vh ? topInset() : 0;
      const controls = [...main.querySelectorAll<HTMLElement>('[data-career-action-bar], [data-career-utility]')];
      const edges = endTop < vh ? controls.map(control => {
        const style = getComputedStyle(control);
        return style.position === 'fixed' ? vh - (parseFloat(style.bottom) || 0) : 0;
      }) : [];
      const lift = Math.max(0, Math.ceil(Math.max(0, ...edges) - Math.max(0, endTop)));
      if (lift !== lastLift) {
        main.style.setProperty('--career-footer-lift', `${-lift}px`);
        lastLift = lift;
      }
      for (const [index, control] of controls.entries()) {
        const edge = edges[index];
        const pastTop = edge > 0 && endTop < vh && (endTop <= 0 || (lift > 0 && edge - lift - control.offsetHeight < offset));
        if (pastTop && control.contains(document.activeElement)) returnLink?.focus();
        control.toggleAttribute('data-career-dock-parked', pastTop);
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    [main, footer, document.body, ...main.querySelectorAll('[data-career-action-bar], [data-career-utility]')].forEach(el => size?.observe(el));
    const consent = new MutationObserver(schedule);
    consent.observe(document.body, { attributes: true, attributeFilter: ['data-consent-pending', 'style'] });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      size?.disconnect();
      consent.disconnect();
    };
  }, [mainRef, active, phase]);
}
/* ─── Main Component ─── */
type CareerSaveAcknowledgement = { career: CareerState; raw: string; candidate: CompletedRecordCandidate | null };
/* Round 1330: the page's own toasts sit at the top centre, clear of the bar,
   the Training and Phone buttons and the choices a card reveals under them.
   Round 1568: on a phone (the toast library's own 600 px line) they start 44 px lower, under the site's bar
   (Round 1451's sticky bar is 44 px tall), so a toast never lies over "Open site menu" and the gap above it
   (the library's 15 px hover strip) stays below the bar too. On a phone a toast also fades in and out where it
   rests: the library slides a top toast in from one toast height above and back up on the way out, and that
   slide crossed the bar (scripts/playSoccerLanding.mjs reads the first frame). And on a phone a leaving toast
   drops the library's exit ghost (a ::before scaled to twice the toast's height, kept for 200 ms so a mouse
   hover is not lost): it reached half a toast's height above it, over the bottom of the menu button. Wider screens keep
   the narrow centred toast, its slide and its ghost. */
const PAGE_TOAST = {
  position: "top-center",
  className: "[@media(max-width:600px)]:top-11 [@media(max-width:600px)]:data-[mounted=false]:[--y:translateY(0)] [@media(max-width:600px)]:data-[removed=true]:data-[front=true]:[--y:translateY(0)] [@media(max-width:600px)]:data-[removed=true]:before:hidden",
} as const;
/* Round 1504: the longest a deck card's answer waits for the deck chunk before it says so (handleEventChoice).
   scripts/playSoccerDeck.mjs read the deck's first load (7 chunks, 30.1K gzipped) at 334 ms on a phone line of
   150 ms latency and 1.6 Mbps (rc r1504-s7); about 2.6 s on a 2G line of 250 Kbps and 800 ms by the same bytes. */
const DECK_WAIT_MS = 8000;

export function getCreationSupport(): CareerCreationSupport {
  return { clubs: FALLBACK_CLUBS, getYouthAcademyClub, adjustClubsForYear, spanishAcademyClubs, italianAcademyClubs, frenchAcademyClubs,
    rollStartingOverall, rollPotential, potentialTier, playsLike, leagueSeasonLine };
}

export function startSoccerCareer(draft: SoccerCareerDraft): CareerState {
  const { playerName, nationality, position, era, stats, overall, startYear, clubs, appearance, potential, physique, attrShape, academyPreview } = draft;
  // Only new French starts can replace a modern parent with the
  // archived one. Existing youth saves retain their original pool.
  const startAge: [13?, (boolean | 'from2004' | 'from2003')?] = nationality === 'France' && startYear >= 2000 && startYear < 2026
    ? [draft.academyStartAge === 13 ? 13 : undefined, 'from2003'] : draft.academyStartAge === 13 ? [13] : [];
  const career = initCareer(playerName, nationality, position, era, stats, overall, startYear, clubs,
    appearance, potential, physique, attrShape, academyPreview, ...startAge);
  career.growthCurveVersion = 1;
  if (startYear >= 1990 && startYear < 2026) {
    career.historicalLeagueFields = 1;
    career.historicalPremier = 1;
    career.historicalBundesliga = 1;
    career.historicalPokalPlayer = 1;
    career.historicalPokalPlay = 1;
    career.historicalPokalKicks = 1;
    career.historicalPokalExtraTime = 1;
    career.historicalPokalCalendar = 1;
    career.historicalPokalFrom = 2022;
    career.germanLeaguePhaseCalendar = 1;
    career.germanPhasePlans = 1;
    career.germanTiePlans = 1;
    career.germanLiveFinal = 1;
    career.germanOpeningEntry = 1;
    career.germanOpeningFrom = 2005;
    career.historicalBundesligaCalendar = 1;
    if (startYear <= 2025) career.germanCalendar2025 = 1;
    if (startYear <= 2024) career.germanCalendar2024 = 1;
    if (startYear <= 2023) {
      career.germanCalendar2022 = 1;
      career.germanGroups2023 = 1;
    }
    if (startYear <= 2022) career.germanGroupDrawFrom = startYear <= 2021 ? 2021 : 2022;
    if (startYear <= 2021) {
      career.germanLeagueThrough = 2021;
      career.germanPokalThrough = 2021;
      career.germanEurope2020 = 1;
    }
    if (startYear <= 2020) career.germanAwayGoalsFrom = 2020;
    if (startYear <= 2019) career.germanEuropeThrough = 2019;
    if (startYear <= 2006) career.germanCupCalendar = 1;
    if (startYear <= 2017) career.germanCupCalendarThrough = 2017;
    if (startYear <= 2014) career.earlyGermanEurope = 1;
    career.historicalLaLiga = 1;
    career.spanishCalendarEdition = 2;
    career.historicalCopaDraw = 10;
    career.historicalCopaCalendar = 1;
    career.historicalCopaLegs = 2;
    career.historicalLigue1 = 1;
    if (startYear + 18 - career.age <= 2025) career.frenchFourthEntry = 1;
    const seniorYear = startYear + 18 - career.age;
    if (seniorYear <= 2023) career.frenchGroupPots = frenchDrawEdition(seniorYear);
    if (career.frenchAcademyYear) career.frenchOpeningEntry = 1;
    if (startYear + 18 - career.age <= 2025) {
      career.frenchCalendar2025 = 1;
      career.historicalCoupe2025 = 1;
      career.frenchSurvival2025 = 1;
    }
    if (startYear + 18 - career.age <= 2024) {
      career.frenchCalendar2024 = 1;
      career.historicalCoupe2024 = 1;
      career.frenchSurvival2024 = 1;
    }
    if (startYear + 18 - career.age <= 2023) {
      career.frenchCalendar2023 = 1;
      career.historicalCoupe2023 = 1;
      career.frenchSurvival2023 = 1;
    }
    if (startYear + 18 - career.age <= 2022) {
      career.frenchCalendar2022 = 1;
      career.historicalCoupe2022 = 1;
    }
    if (startYear + 18 - career.age <= 2021) {
      career.frenchCalendar2021 = 1;
      career.historicalCoupe2021 = 1;
      career.frenchSurvival2021 = 1;
    }
    if (startYear + 18 - career.age <= 2020) {
      career.frenchCalendar2020 = 1;
      career.historicalCoupe2020 = 1;
      career.frenchSurvival2020 = 1;
    }
    if (startYear + 18 - career.age <= 2019) career.historicalCoupe2019 = 1;
    if (startYear + 18 - career.age <= 2003) {
      career.frenchCalendar2003 = 1;
      career.historicalCoupe2003 = 1;
    }
    if (startYear + 18 - career.age <= 2004) {
      career.frenchCalendar2004 = 1;
      career.historicalCoupe2004 = 1;
    }
    if (startYear + 18 - career.age <= 2005) {
      career.frenchCalendar2005 = 1;
      career.historicalCoupe2005 = 1;
    }
    if (startYear + 18 - career.age <= 2006) {
      career.frenchCalendar2006 = 1;
      career.historicalCoupe2006 = 1;
    }
    if (startYear + 18 - career.age <= 2007) {
      career.frenchCalendar2007 = 1;
      career.historicalCoupe2007 = 1;
    }
    if (startYear + 18 - career.age <= 2008) {
      career.frenchCalendar2008 = 1;
      career.historicalCoupe2008 = 1;
    }
    if (startYear + 18 - career.age <= 2009) {
      career.frenchCalendar2009 = 1;
      career.historicalCoupe2009 = 1;
    }
    if (startYear + 18 - career.age <= 2010) {
      career.frenchCalendar2010 = 1;
      career.historicalCoupe2010 = 1;
    }
    if (startYear + 18 - career.age <= 2011) {
      career.frenchCalendar2011 = 1;
      career.historicalCoupe2011 = 1;
    }
    if (startYear + 18 - career.age <= 2012) {
      career.frenchCalendar2012 = 1;
      career.historicalCoupe2012 = 1;
    }
    if (startYear + 18 - career.age <= 2013) {
      career.frenchCalendar2013 = 1;
      career.historicalCoupe2013 = 1;
    }
    if (startYear + 18 - career.age <= 2014) {
      career.frenchCalendar2014 = 1;
      career.historicalCoupe2014 = 1;
    }
    if (startYear + 18 - career.age <= 2015) {
      career.frenchCalendar2015 = 1;
      career.historicalCoupe2015 = 1;
    }
    if (startYear + 18 - career.age <= 2016) {
      career.frenchDiscipline = 1;
      career.frenchCalendar2016 = 1;
      career.frenchSurvival2016 = 1;
      career.historicalCoupe2016 = 1;
    }
    if (startYear + 18 - career.age <= 2017) {
      career.frenchCalendar2017 = 1;
      career.historicalCoupe2017 = 1;
    }
    if (startYear + 18 - career.age <= 2018) {
      career.frenchCalendar2018 = 1;
      career.historicalCoupe2018 = 1;
      career.frenchSurvival2018 = 1;
    }
    career.historicalSerieA = 1;
    if (startYear + 18 - career.age <= latestItalianCup) career.historicalCoppaThrough = latestItalianCup;
    if (startYear + 18 - career.age <= 2007) {
      career.historicalCoppa = 1;
      career.historicalCoppaPlay = 1;
    }
  }
  if (startYear >= 1990 && startYear <= 2022) {
    career.europeanAccess = 2;
    if (startYear <= 2019) {
      career.europeanKnockoutRules = 1;
      career.germanLisbonDraw = 1;
      if (startYear <= 2018) career.germanMadridDraw = 1;
      if (startYear <= 2017) career.germanKyivDraw = 1;
      if (startYear <= 2016) career.germanQualifyingDrawFrom = startYear <= 2015 ? 2015 : 2016;
      if (startYear <= 2014) {
        const editions = [2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014] as const;
        career.germanCoefficientDrawFrom = editions.find(year => year >= startYear);
      }
    }
  }
  if (draft.competitiveAwards) career.competitiveAwards = true;
  if (draft.preferPlayedLeague) career.preferPlayedLeague = true;
  career.englishMatchStats = 1;
  career.spanishMatchStats = 1;
  career.spanishDiscipline = 1;
  career.germanMatchModel = 1;
  career.frenchMatchModel = 1;
  career.italianMatchModel = 1;
  career.italianDiscipline = 1;
  career.internationalDiscipline = 1;
  if (startYear + 18 - career.age <= 2026) {
    career.nationsLeagueCalendar = 1;
    career.nationsLeagueRecovery = 1;
  }
  if (startYear >= 2025) {
    career.playedLeaguePreparation = PLAYED_LEAGUE_PREPARATION;
    career.playedLeagueBook = PLAYED_PREMIER_BOOK_V1;
    career.playedLeagueDepth = PLAYED_PREMIER_DEPTH_V2;
    career.playedLeagueScoring = PLAYED_PREMIER_SCORING_2026_V2;
    career.championshipPromotionRules = CHAMPIONSHIP_PROMOTION_2026;
    career.playedPremierStrength = PREMIER_STRENGTH_V1;
    career.playedPremierClock = PREMIER_CLOCK_V2;
    career.playedChampionshipScoring = CHAMPIONSHIP_SCORING_V1;
  }
  if (startYear < 2009) career.historicalArrivals = { version: 2, players: [] };
  else if (startYear === 2010 || startYear === 2015) career.historicalArrivals = { version: 3, startYear, players: [] };
  return career;
}

type SoccerCareerAdmission = ({ saved: string } | { started: CareerState }) & { saveKey?: string; savesPath?: string };

function savedSeasonCounts(career: CareerState | null) {
  return [career?.seasons.length ?? 0, career?.managerState?.season ?? 0,
    career?.punditState?.season ?? 0, career?.ownerState?.season ?? 0];
}

export default function SoccerCareer({ entry }: { entry?: SoccerCareerAdmission } = {}) {
  const saveKey = entry?.saveKey ?? SAVE_KEY;
  const navigate = useNavigate();
  /* Round 258: the display currency is a preference in its own storage key,
     not save data, so nothing here needs to know what it is. Bumping this
     counter is all that is needed to redraw every money figure after the
     picker changes, and it costs nothing when nobody touches it. */
  const [, setCurrencyTick] = useState(0);
  const [restoredSave] = useState(() => {
    if (entry && "started" in entry) return { career: entry.started, invalid: false, raw: null };
    const saved = entry && "saved" in entry ? entry.saved : adoptSoccerCareerSave(saveKey);
    if (saved === null) return { career: null, invalid: false, raw: null };
    try {
      const { value: parsed, version } = decodeSoccerCareerSave(saved);
      if (!isSoccerCareerSave(parsed)) return { career: null, invalid: true, raw: saved };
      /* Round 127's lesson, and Round 131 keeps learning it: repairing a save
         only inside the step function is not enough, because the player can
         open the training ground, the phone or the attributes screen before
         taking a single step. repairCareer fills every optional field this
         game has grown, including the primeType migration that used to live
         here, and it runs again at the top of both step functions. */
      const loaded = repairCareer(parsed as CareerState);
      /* Round 985: a moment this save already holds was seen; it never replays.
         Its own try, so an odd save can only cost a moment, never the save. */
      try { settleLoadedMoments(loaded); } catch { /* the card plays; nothing else changes */ }
      return { career: loaded, invalid: false, raw: saved, needsMigration: version < SOCCER_CAREER_SAVE_VERSION || needsDecisionCopy(loaded) };
    } catch (error) {
      return { career: null, invalid: true, raw: saved, unsupported: error instanceof UnsupportedSoccerCareerSaveVersion };
    }
  });
  const [career, setCareer] = useState<CareerState | null>(restoredSave.career);
  const expectedRaw = useRef(restoredSave.raw);
  const lastSavedCounts = useRef(savedSeasonCounts(restoredSave.career));
  const initialVisit = useMemo(() => restoredSave.career ? startCareerVisit(restoredSave.career) : null, [restoredSave]);
  const visitStart = useRef(initialVisit);
  const pendingMigration = useRef(restoredSave.needsMigration ?? false);
  const [migrationCopyFailed, setMigrationCopyFailed] = useState(false);
  const agentReviewAttempt = useRef<CareerState | null>(null);
  const [saveError, setSaveError] = useState(restoredSave.invalid);
  const [saveFailed, setSaveFailed] = useState(false);
  const [clubs, setClubs] = useState<ClubData[]>(entry && "started" in entry ? FALLBACK_CLUBS : []);
  // Round 80: the phone overlay
  const [phoneOpen, setPhoneOpen] = useState(false);
  // Round 81: the training ground overlay
  const [trainingOpen, setTrainingOpen] = useState(false);
  const trainingTriggerRef = useRef<HTMLButtonElement>(null);
  const trainingReturn = useRef<HTMLButtonElement | null>(null);
  const closeTraining = () => {
    setTrainingOpen(false);
    const origin = trainingReturn.current;
    trainingReturn.current = null;
    queueMicrotask(() => (origin?.isConnected ? origin : trainingTriggerRef.current)?.focus({ preventScroll: true }));
  };
  const [showNewCareerConfirm, setShowNewCareerConfirm] = useState(false);
  const acknowledgedCareer = useRef<CareerSaveAcknowledgement | null>(null);
  const discardRecordAcknowledgement = useRef<CareerSaveAcknowledgement | null>(null);
  const [recordOutcome, setRecordOutcome] = useState<RetainResult | null>(null);
  const [showRecordDiscard, setShowRecordDiscard] = useState(false);
  /* Round 530: the slip that lands under the toast when a deal is done. It
     remembers the career object it was written for, and every action in this
     game produces a new career object, so the next action of any kind
     dismisses it without anybody having to clear it. */
  const [signedNote, setSignedNote] = useState<SignedNote | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  useCareerDock(mainRef, !!career, career?.phase);
  const internationalReturnAttempt = useRef<CareerState | null>(null);
  const farewellAnnouncement = useRef<CareerState | null>(null);
  const farewellAdvance = useRef<CareerState | null>(null);
  const transferRequestInFlight = useRef<CareerState | null>(null);

  /* Score tracking on retirement. Round 644: the record is the legacy score
     the retirement screen and the share card show, out of 100. It used to be
     its own formula, 200 a Ballon d'Or, 150 a Champions League or a World
     Cup and 50 a league title, capped at 1000, which never looked at where a
     career began. The build editor lets anyone type a 99 starting overall, so
     a 99 build ran to that cap on most careers (4,060 of 7,048 rows in the 30
     days before this round sat exactly on it) while the screen showed a
     different number. The legacy score knows the start (The Climb, in the
     engine's calculateLegacy): the same career record handed 99 on the
     creation screen scores 16 to 24 points less than the same record climbed
     from 55. scripts/simScoreShown.mjs holds both halves. */
  const isRetired = career?.retired === true && career?.phase === "retired";
  const seasonDecisionOpen = career?.phase === 'shield_kick' || career?.phase === 'continental_final' || career?.phase === 'played_league';
  const playedLeague = useMemo(() => career?.phase === 'played_league' ? readPendingPlayedLeague(career) : null, [career]);
  const european = playedLeague?.europeanFinal;
  const europeanMatch = european?.started ? simulateNeutralFinal(european.game, 'ucl')?.view : null;
  const pokal = useMemo(() => career ? pokalMatchView(career) : null, [career]);
  const frenchLegs = playedLeague?.hasFrenchPlayoff && frenchPlayoffDates(playedLeague.year, playedLeague.frenchPlayoffMoved);
  const survivalKind = playedLeague?.hasFrenchPlayoff ? 'french-playoff' : 'german-playoff';
  const survival = useMemo(() => career ? survivalMatchView(career) : null, [career]);
  const domesticFinal = useMemo(() => career && (playedLeague?.state === 'finished' || playedLeague?.copa?.due) ? domesticFinalView(career, clubs) : null,
    [career, playedLeague, clubs]);
  const legacyScore = isRetired && career?.legacy ? career.legacy.score : 0;
  const canPostScore = isRetired && !career?.importedFromFile && !career?.restoredFromCheckpoint && !career?.restoredFromAccount
    && !career?.playedLeagueCareer && !career?.seasons.some(season => readContinentalFinalKick(season) !== null || season.playedLeague !== undefined);
  useGameCompletion('soccer-career', canPostScore, legacyScore);

  // Club roster comes from the bundled FALLBACK_CLUBS list, deliberately.
  //
  // 2026-07-22: this used to fetch a `soccer_career_clubs` table first and fall
  // back to the bundle, but that table does not exist in the database (checked
  // pg_class, no table, view, or matview; only its stale entry in types.ts
  // survives, which the `as any` cast on the old .from() call kept invisible to
  // the compiler). The fetch had therefore failed on EVERY page load since the
  // table was dropped: an error logged to console each visit, a loading state
  // that only ever resolved via the catch path, and a dead code branch that
  // could never run. The bundle IS the source of truth, so load it directly.
  // If a DB-backed roster is ever wanted, recreate the table first and restore
  // a typed (no `as any`) fetch here.
  /* Round 273: start pulling the manager job market the moment a career is
     anywhere near the dugout. Two phases matter: post_retirement, which is the
     screen where the choice is made, and manager_season itself, which is what a
     SAVED career reloads straight into. That second one is the case worth
     naming: without it, a player who closed the tab mid manager career would
     come back to a page that has never loaded the market at all. */
  useEffect(() => {
    const phase = career?.phase;
    if (phase === "post_retirement" || phase === "manager_season") {
      void loadManagerMarket().catch(() => { /* retried on demand, see the engine */ });
    }
  }, [career?.phase]);

  /* Round 1524: the owner tail (a lazy chunk) is fetched as soon as a career
     could open it: a career at its end with the €200M to buy a club, or one
     already in the boardroom. Buying and playing a season await it as well. */
  const ownerWanted = career?.phase === "owner_season"
    || ((career?.phase === "retirement_ceremony" || career?.phase === "post_retirement") && (career?.netWorth ?? 0) >= 200);
  useEffect(() => {
    if (ownerWanted) void loadOwnerTail().catch(() => { /* retried when he buys or plays a season */ });
  }, [ownerWanted]);

  /* Round 1504: the summer cards (src/lib/soccerDeckGate.ts) are a lazy chunk,
     fetched as soon as a live career is on screen so it is usually in memory
     long before a summer's deal. Nothing waits for it at a season end: a deal
     made before it lands simply has no deck card (the card is keyed, so a
     later deal is never a different one). Only answering a deck card already
     on screen waits for it (handleEventChoice). */
  const deckWanted = !!career && !career.retired;
  useEffect(() => {
    if (deckWanted && !soccerDeckReady()) void loadSoccerDeck().catch(() => { /* a pending deck card asks again, see handleEventChoice */ });
  }, [deckWanted, career?.phase]);

  useEffect(() => {
    setClubs(FALLBACK_CLUBS);
  }, []);

  /* Round 1330: true once another tab has played this career on. Every write
     is refused from then on and the page covers itself with a notice that
     asks for a reload. Never saveFailed for it: the browser is fine, the
     career is just newer somewhere else. */
  const { moved: fenceMoved, check: checkSaveMoved } = useSaveFenceWatch(saveKey);
  const [rawMoved, setRawMoved] = useState(false);
  const saveMoved = fenceMoved || rawMoved;
  const { openPastCareers, pastCareersTrigger, pastCareersOverlay } = useSoccerPastCareers(saveMoved, saveFailed);
  const sourceIsCurrent = useCallback((ack: CareerSaveAcknowledgement) => {
    try {
      return !!career && ack.career === career && !saveFence.moved(saveKey)
        && serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION) === ack.raw
        && localStorage.getItem(saveKey) === ack.raw;
    } catch { return false; }
  }, [career, saveKey]);
  const [admittedSave, setAdmittedSave] = useState(false);
  const saveCurrentCareer = useCallback((): CareerSaveAcknowledgement | null => {
    acknowledgedCareer.current = null;
    discardRecordAcknowledgement.current = null;
    setShowRecordDiscard(false);
    if (!career) { setSaveFailed(false); setRecordOutcome(null); return null; }
    let writtenRaw: string | null = null;
    let sourceChanged = false;
    const previousRaw = expectedRaw.current;
    const migrationSource = pendingMigration.current ? expectedRaw.current : null;
    let backupKey: string | null = null;
    if (migrationSource !== null) {
      const kept = keepSoccerCareerBeforeImage(saveKey, migrationSource, browserStorage());
      if (kept.status === 'moved') { setRawMoved(true); return null; }
      if (kept.status !== 'kept') {
        setMigrationCopyFailed(true);
        setSaveFailed(true);
        setRecordOutcome(null);
        return null;
      }
      backupKey = kept.backupKey;
      setMigrationCopyFailed(false);
    }
    const saved = saveFence.write(saveKey, function saveCareer() {
      try {
        const raw = serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION);
        if (backupKey !== null && localStorage.getItem(backupKey) !== migrationSource) {
          setMigrationCopyFailed(true);
          return false;
        }
        if (localStorage.getItem(saveKey) !== expectedRaw.current) { sourceChanged = true; return false; }
        localStorage.setItem(saveKey, raw);
        if (localStorage.getItem(saveKey) !== raw) return false;
        writtenRaw = expectedRaw.current = raw;
        return true;
      } catch { return false; }
    }, migrationSource !== null);
    if (saved === 'moved') { checkSaveMoved(); return null; }
    if (sourceChanged) { setRawMoved(true); return null; }
    if (saved === 'failed') { setSaveFailed(true); setRecordOutcome(null); return null; }
    if (migrationSource !== null) {
      pendingMigration.current = false;
      window.dispatchEvent(new Event(SET_ASIDE_SLOT_KEY));
    }
    const ack: CareerSaveAcknowledgement = { career, raw: writtenRaw ?? '', candidate: null };
    if (writtenRaw === null || !sourceIsCurrent(ack)) {
      if (saveFence.moved(saveKey)) checkSaveMoved();
      else setSaveFailed(true);
      setRecordOutcome(null);
      return null;
    }
    const savedCounts = savedSeasonCounts(career);
    if (previousRaw !== null && savedCounts.some((count, index) => count > lastSavedCounts.current[index])) {
      const storage = browserStorage();
      if (storage) keepSoccerCareerCheckpoint(storage, saveKey, previousRaw, writtenRaw);
    }
    lastSavedCounts.current = savedCounts;
    // Opening a slot can migrate or repair it. Count new play only after
    // creating the career or changing its state, once the write is verified.
    const played = visitStart.current && (career !== restoredSave.career || restoredSave.raw === null)
      ? { start: visitStart.current, career } : undefined;
    recordSoccerCareerSavedAt(localStorage, saveKey, writtenRaw, new Date(), { original: previousRaw, played });
    setSaveFailed(false);
    if (career.retired === true && career.phase === 'retired') {
      const totals = getCareerTotals(career.seasons);
      ack.candidate = completedRecordCandidate(career, {
        goals: totals.goals,
        trophies: totals.leagueTitles + totals.domesticCups + totals.championsLeagues + totals.worldCups + totals.continentalCups + totals.nationsLeagues + totals.clubCups + totals.clubWorldCups + totals.communityShields + totals.germanSupercups,
        ballonDors: totals.ballonDors,
        caps: career.intStats.caps,
      });
    }
    acknowledgedCareer.current = ack;
    // A manual retry or pending-save recovery can succeed without changing
    // the career object. Unlock match controls only after verifying the write.
    setAdmittedSave(true);
    if (career.retired === true && career.phase === 'retired') {
      setRecordOutcome(ack.candidate
        ? retainCompletedRecord(ack.candidate, completedRecordsStorage, () => sourceIsCurrent(ack))
        : { status: 'blocked', reason: 'unsupported-record' });
    } else setRecordOutcome(null);
    return ack;
  }, [career, saveKey, sourceIsCurrent, checkSaveMoved, restoredSave]);
  // An optional report can name the most recent progression step attempted
  // on this visit. This is transient and independent of the player's save.
  const lastStep = useRef<SoccerProgressStep | null>(null);
  const retryLeagueSave = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (playedLeague && saveFailed && !saveMoved) {
      retryLeagueSave.current?.focus({ preventScroll: true });
      retryLeagueSave.current?.scrollIntoView?.({ block: 'center' });
    }
  }, [playedLeague, saveFailed, saveMoved]);
  useLayoutEffect(() => {
    if (!career) return;
    return registerSoccerProgressReport(() => ({
      ...soccerProgressReport(career,
        saveMoved ? 'moved' : migrationCopyFailed ? 'backup failed' : saveFailed ? 'write failed' : admittedSave ? 'ready' : 'loading',
        clubs.length > 0),
      ...(lastStep.current && { lastStep: lastStep.current }),
    }));
  }, [career, saveMoved, migrationCopyFailed, saveFailed, admittedSave, clubs.length]);
  useEffect(() => { setAdmittedSave(!!saveCurrentCareer()); }, [saveCurrentCareer]);
  useEffect(() => {
    if (career && saveFailed && !saveMoved) {
      return holdPendingSave(() => saveCurrentCareer() !== null);
    }
  }, [career, saveCurrentCareer, saveFailed, saveMoved]);

  const retryRecord = () => {
    discardRecordAcknowledgement.current = null;
    setShowRecordDiscard(false);
    const ack = acknowledgedCareer.current;
    if (!ack || !sourceIsCurrent(ack)) {
      if (saveFence.moved(saveKey)) checkSaveMoved();
      else setSaveFailed(true);
      return;
    }
    setRecordOutcome(ack.candidate
      ? retainCompletedRecord(ack.candidate, completedRecordsStorage, () => sourceIsCurrent(ack))
      : { status: 'blocked', reason: 'unsupported-record' });
  };

  const openCareerSaves = () => {
    const ack = acknowledgedCareer.current;
    if (saveMoved || (career && (!ack || !sourceIsCurrent(ack)) && !saveCurrentCareer())) return;
    navigate(entry?.savesPath ?? '/soccer-career?view=saves');
  };
  useEffect(() => {
    if (!saveFailed) return;
    const warning = toast.error("Your latest progress could not be saved. Keep this tab open, then try again.", PAGE_TOAST);
    // A retry can succeed while the previous warning is still over the score.
    return () => { if (warning != null) toast.dismiss(warning); };
  }, [saveFailed]);
  /* Round 1330: a press can land before the other tab's storage event does, so
     a toast may already be up claiming something the save refused. */
  useEffect(() => { if (saveMoved) toast.dismiss(); }, [saveMoved]);

  useEffect(() => {
    if (career && timelineRef.current) {
      const timeline = timelineRef.current;
      timeline.scrollTop = timeline.scrollHeight;
      if (getComputedStyle(timeline).display === 'flex') timeline.scrollLeft = timeline.scrollWidth;
    }
  }, [career?.seasons.length]);

  /* Round 1330: Begin Career is a screen change the player did not scroll to,
     so the hub lands on his player card (useArrivalTop, keyed by this count). */
  const [arrivalCount, setArrivalCount] = useState(entry && "started" in entry ? 1 : 0);
  const handleBeginCareer = (draft: SoccerCareerDraft) => {
    setSaveError(false);
    setArrivalCount(n => n + 1);
    lastStep.current = null;
    const started = startSoccerCareer(draft);
    visitStart.current = startCareerVisit(started);
    setCareer(started);
  };

  /* Round 1047: the stars from this season's Season Centre moments bank before
     the season is left behind (its summary dismissed, or the next season
     played), so stepping out of the Centre early never drops them. Only a
     career holding an unbanked ledger takes this path; every other press runs
     `step` at once, exactly as before. The bank lives with the Season Centre,
     off the first download, so it is fetched here (already in memory when a
     moment was played this visit). It is fetched by its own name, never
     through the Season Centre's lazy entry: simFlagshipWeight reads a
     second dynamic import of that entry as leave to import it statically. If it cannot be fetched the career
     still moves on. The step is worked out once, outside the updater, and
     only lands on the career it was pressed on, so a second press in the
     gap cannot step twice. */
  const stepWithMomentsBanked = (step: (c: CareerState) => CareerState) => {
    if (!career) return;
    const ledger = readSeasonMoments(career.seasonMoments);
    if (!ledger || ledger.banked || ledger.m.length === 0) { setCareer(step(career)); return; }
    import('@/lib/season/soccerMoments')
      .then(m => m.closeSeasonMoments, () => null)
      .then(close => {
        const next = step(close ? close(career, clubs) : career);
        setCareer(prev => (prev === career ? next : prev));
      });
  };

  const matchDecisionPress = useRef<CareerState | null>(null);
  const advanceSeason = (moment: 'fast' | 'shield' | 'continental' | 'league') => {
    if (!career) return;
    if (readSoccerFarewell(career)) {
      if (farewellAdvance.current === career) return;
      farewellAdvance.current = career;
    }
    if (career.phase === "youth") {
      setCareer(advanceYouthYear(career, clubs, true));
    } else if (career.phase === "playing") {
      stepWithMomentsBanked(c => advanceProSeason(c, clubs, true, moment === 'shield', moment === 'continental',
        moment === 'league' || (moment === 'shield' && c.germanSupercupQualification?.status === 'ready'
          && c.germanSupercupQualification.historical?.v === 1 && canOfferPlayedLeague(c, clubs))));
    }
    /* Round 159: a played season counts as playing TODAY. The header's games
       played, points and rank only ever moved at retirement, so a whole
       evening deep in a career read as never having played (his screenshot,
       2026-08-18, showed 0/107 mid save). Unscored on purpose: the scored
       completion stays the retirement legacy, this one just marks the play.
       Round 392: an activity ping rather than a completion, so a season no
       longer writes a ranked row and a streak record (Round 301's shape). */
    recordActivity('/soccer-career');
    recordStreakDay('/soccer-career');
  };
  const handleNextSeason = () => {
    lastStep.current = 'fast';
    return advanceSeason('fast');
  };
  const handlePlayShieldKick = () => {
    if (!career || !canOfferShieldKick(career) || matchDecisionPress.current === career || saveMoved || saveFailed || !admittedSave || checkSaveMoved()) return;
    matchDecisionPress.current = career;
    lastStep.current = 'shield';
    advanceSeason('shield');
  };
  const handleResolveShieldKick = (id: string | null, choice: ShieldKickDirection | 'fast') => {
    if (!career || matchDecisionPress.current === career || saveMoved || saveFailed || !admittedSave || checkSaveMoved()) return;
    lastStep.current = 'shieldStep';
    const next = resolvePendingShieldKick(career, clubs, id, choice);
    if (next === career) return;
    matchDecisionPress.current = career;
    mainRef.current?.focus({ preventScroll: true });
    setCareer(prev => prev === career ? next : prev);
  };
  const handlePlayContinentalFinal = () => {
    if (!career || !canOfferContinentalFinal(career) || matchDecisionPress.current === career || saveMoved || saveFailed || checkSaveMoved()) return;
    matchDecisionPress.current = career;
    lastStep.current = 'continental';
    advanceSeason('continental');
  };
  const handleResolveContinentalFinal = (id: string | null, choice: ContinentalFinalDirection | 'fast') => {
    if (!career || matchDecisionPress.current === career || saveMoved || saveFailed || checkSaveMoved()) return;
    const saved = acknowledgedCareer.current;
    if (!saved || saved.career !== career) return;
    if (!sourceIsCurrent(saved)) { setRawMoved(true); return; }
    lastStep.current = 'finalStep';
    const next = resolvePendingContinentalFinal(career, clubs, id, choice);
    if (next === career) return;
    matchDecisionPress.current = career;
    mainRef.current?.focus({ preventScroll: true });
    setCareer(prev => prev === career ? next : prev);
  };

  const handlePlayPlayedLeague = () => {
    if (!career || !canOfferPlayedLeague(career, clubs) || matchDecisionPress.current === career || saveMoved || saveFailed || checkSaveMoved()) return;
    const saved = acknowledgedCareer.current;
    if (!saved || saved.career !== career) return;
    if (!sourceIsCurrent(saved)) { setRawMoved(true); return; }
    matchDecisionPress.current = career;
    mainRef.current?.focus({ preventScroll: true });
    lastStep.current = 'league';
    advanceSeason('league');
  };

  const handlePlayedLeagueAction = (action: PlayedCareerAction) => {
    if (!career || matchDecisionPress.current === career || saveMoved || saveFailed || checkSaveMoved()) return;
    const saved = acknowledgedCareer.current;
    if (!saved || saved.career !== career) return;
    if (!sourceIsCurrent(saved)) { setRawMoved(true); return; }
    lastStep.current = action.kind === 'kickoff' ? 'kickoff' : action.kind === 'match-call' ? 'matchCall'
      : action.kind === 'whistle' ? 'whistle' : 'leagueStep';
    const next = advanceCareerPlayedLeague(career, clubs, action);
    if (next === career) return;
    matchDecisionPress.current = career;
    if (action.kind === 'finish' || action.kind === 'cup-confirm'
      || (action.kind === 'european-final' && action.action.kind === 'cup-confirm')
      || ((action.kind === 'german-playoff' || action.kind === 'french-playoff') && action.action.kind === 'cup-confirm')) mainRef.current?.focus({ preventScroll: true });
    setCareer(previous => previous === career ? next : previous);
  };

  /* Round 973: pick or drop the academy focus. Only while the academy year
     is still to be played; dropping it removes the field from the save. */
  const handleAcademyFocus = (focus: AcademyFocus | null) => {
    if (!career || career.phase !== "youth") return;
    lastStep.current = 'academy';
    setCareer(withAcademyFocus(career, focus));
  };

  const handleRecoverDecision = () => {
    if (!career || saveMoved || saveFailed || checkSaveMoved()) return;
    const saved = acknowledgedCareer.current;
    if (!saved || saved.career !== career) return;
    if (!sourceIsCurrent(saved)) { setRawMoved(true); return; }
    lastStep.current = 'recover';
    const next = recoverEmptyDecision(career, clubs);
    if (next === career) {
      toast.error("This decision could not be restored. Check Career saves for an earlier copy.", PAGE_TOAST);
      return;
    }
    setCareer(prev => prev === career ? next : prev);
  };

  const handleAcceptOffer = (offer: ContractOffer) => {
    if (!career) return;
    lastStep.current = 'contract';
    const next = acceptOffer(career, offer);
    if (next === career) return;
    setCareer(next);
    // Round 530: the slip prints the engine's wage, after the agent's cut, never the offer's.
    setSignedNote({ kind: "transfer", club: next.currentClub, years: next.contractYearsLeft, wage: next.weeklyWage, forCareer: next });
    toast.success(`Signed with ${offer.club.name}!`, PAGE_TOAST);
  };

  const handleDismissSummary = () => {
    if (!career) return;
    lastStep.current = 'summary';
    stepWithMomentsBanked(c => dismissSummary(c, clubs));
  };

  const handleDismissNewspaper = () => {
    if (!career) return;
    lastStep.current = 'headlines';
    setCareer(dismissNewspaper(career));
  };

  const handleStay = () => {
    if (!career) return;
    lastStep.current = 'stay';
    setCareer(stayAtClub(career));
    /* Release AQ: on the card for a move the club arranged he is already at
       the new club and Continue is the only button, so "Staying at" plus the
       new club's name read as if nothing had happened. That card says where
       he went; it gets no toast. */
    if (career.transferSituation?.type !== "club_move") toast("Staying at " + career.currentClub, PAGE_TOAST);
  };

  const onAcceptLoan = (offer: ContractOffer) => {
    if (!career) return;
    lastStep.current = 'loan';
    const next = acceptLoan(career, offer);
    setCareer(next);
    /* Round 530 review: test the MOVE, not object identity. acceptLoan opens
       with a shallow copy and returns that copy on a refusal, so the old
       next !== career was true on every path and the comment beside it had the
       engine wrong. On the refusal that matters (a loan already running) the
       old guard would have printed "Loan agreed" with the club you are
       already at. No screen can reach that today, because determineLoanOffers
       and clubVerdict both return null while state.loan is set, so no loan
       button is drawn; this is the guard saying what it meant. The slip and
       the toast go together, so a refusal cannot announce a move either. */
    if (!career.loan && next.loan && next.currentClub === offer.club.name) {
      setSignedNote({ kind: "loan", club: next.currentClub, years: 1, wage: next.weeklyWage, from: next.loan.parentClub, forCareer: next });
      toast.success(`Off on loan to ${offer.club.name} for the season`, PAGE_TOAST);
    }
  };

  const handleSignExtension = () => {
    if (!career) return;
    lastStep.current = 'extend';
    const next = signExtension(career);
    setCareer(next);
    setSignedNote({ kind: "extension", club: next.currentClub, years: next.contractYearsLeft, wage: next.weeklyWage, forCareer: next });
    toast.success("Contract extended!", PAGE_TOAST);
  };

  const handleRequestTransfer = () => {
    if (!career) return;
    if (readTransferBrief(career, projectLeagueApps)) {
      if (transferRequestInFlight.current === career) return;
      transferRequestInFlight.current = career;
    }
    lastStep.current = 'request';
    const next = requestTransferDecision(career, clubs);
    if (next === career) {
      transferRequestInFlight.current = null;
      toast.error("No request sent. Check your transfer search or choose another option in this window.", PAGE_TOAST);
      return;
    }
    if (next.phase === "playing" && !next.transferSituation) {
      toast.error("No clubs are interested right now. You must stay.", PAGE_TOAST);
    }
    setCareer(next);
  };

  /* Round 1504: a deck card (ids 700 to 999) is answered only with the deck
     in memory. Without it the engine's Round 667 skip would drop the card
     while the toast still promised its effect (the lead's ruling 2 on Round
     1334). So that press waits for the chunk, at most DECK_WAIT_MS, then
     answers on the career on screen while that card is still first there (a
     session banked while it waited is the player's own move, review of
     2026-10-17); if the chunk cannot be had the card stays and a toast says
     so. After a load that failed the next press reloads the page when it can
     (a dynamic import that failed stays failed for the life of the page,
     src/lib/freshBuild.ts) and the save brings the card back; offline, or
     over a save the browser refused, it tries the import again, so the toast
     says retry, not reload. A second press while it waits does nothing. A
     deck card's toast prints what its season log line says landed (training
     at the ceiling, morale at 0 or 100, a cost for training that did not
     land), never the button's promise; no line means nothing landed.
     Every other card takes the path it always took. */
  const deckPress = useRef<{ at: CareerState | null; failed: boolean }>({ at: null, failed: false });
  const careerNow = useRef(career);
  careerNow.current = career;
  const answerEvent = (pressed: CareerState, choiceIndex: number) => {
    const event = pressed.pendingEvents[0];
    if (!event) return;
    lastStep.current = 'event';
    const result = applyEventChoice(pressed, choiceIndex, clubs);
    setCareer(result);
    if (goldenBootDealClosed(pressed, event.id)) return;
    if (isSoccerDeckId(event.id)) {
      const head = `${event.emoji} ${event.title}: `;
      const line = result.events.slice(pressed.events.length).find(l => l.startsWith(head));
      toast(line ? line.slice(head.length) : 'Nothing changes', PAGE_TOAST);
      return;
    }
    if (isNationalDecision(event.id)) {
      const outcome = result.events[pressed.events.length];
      toast(outcome ? moneyLine(outcome) : 'This offer has closed.', PAGE_TOAST);
      return;
    }
    const consequence = soccerEventChoiceConsequence(pressed, event.id, choiceIndex, event.choices[choiceIndex].consequence);
    toast(event.id === 16 && choiceIndex === 1 ? moneyLine(consequence) : consequence, PAGE_TOAST);
  };
  const handleEventChoice = (choiceIndex: number) => {
    if (!career) return;
    const event = career.pendingEvents[0];
    if (!event) return;
    if (!isSoccerDeckId(event.id) || soccerDeckReady()) { answerEvent(career, choiceIndex); return; }
    const press = deckPress.current;
    if (press.at === career) return;
    if (press.failed && reloadToRetryChunk()) return;
    const pressed = career;
    press.at = pressed;
    lastStep.current = 'cardLoading';
    const waiting = toast.loading('Loading this card...', PAGE_TOAST);
    const late = new Promise<'late'>(done => setTimeout(done, DECK_WAIT_MS, 'late'));
    void Promise.race([loadSoccerDeck().then(() => 'ready' as const, () => 'failed' as const), late]).then(outcome => {
      toast.dismiss(waiting);
      if (press.at === pressed) press.at = null;
      press.failed = outcome === 'failed';
      if (outcome === 'ready') { const now = careerNow.current; if (now?.pendingEvents[0]?.id === event.id) answerEvent(now, choiceIndex); return; }
      if (lastStep.current === 'cardLoading' && careerNow.current === pressed) {
        lastStep.current = press.failed ? 'cardFailed' : 'cardLate';
      }
      toast.error(press.failed ? 'This card could not load. Tap again to retry.' : 'Still loading. Tap again in a moment.', PAGE_TOAST);
    });
  };

  const handleDismissDebut = () => {
    if (!career) return;
    lastStep.current = 'debut';
    setCareer(dismissDebut(career, clubs));
  };

  /* Round 1023: the tournament speech is given on the card and the card stays
     up to show what it did; Continue is handleDismissWorldCup. */
  const handleWorldCupSpeech = (choice: WorldCupSpeechChoice) => {
    if (!career) return;
    lastStep.current = 'tournament';
    setCareer(giveWorldCupSpeech(career, choice));
  };

  const handleDismissWorldCup = () => {
    if (!career) return;
    lastStep.current = 'tournament';
    setCareer(dismissWorldCup(career, clubs));
  };

  const handleChangeAgent = (agentId: string) => {
    if (!career || agentReviewAttempt.current === career || !agentReviewEligibility(career).available
      || !getAgentDef(agentId) || agentId === career.agentId) return;
    agentReviewAttempt.current = career;
    setCareer(prev => prev === career ? changeCareerAgent(prev, agentId) : prev);
  };

  const handleRetireInternational = () => {
    if (!career) return;
    setCareer(retireFromInternational(career));
    toast("Retired from international football", PAGE_TOAST);
  };

  const handleReturnInternational = () => {
    if (!career || internationalReturnAttempt.current === career || !internationalReturnEligibility(career).available) return;
    internationalReturnAttempt.current = career;
    setCareer(prev => prev === career ? makeInternationallyAvailable(prev) : prev);
  };

  const handleDismissRivalryEvent = () => {
    if (!career) return;
    lastStep.current = 'rivalry';
    setCareer(dismissRivalryEvent(career, clubs));
  };

  const handleDismissBallonDor = () => {
    if (!career) return;
    lastStep.current = 'award';
    setCareer(dismissBallonDor(career, clubs));
  };
  /* Round 834: the speech is given on the ceremony card and the card stays up
     to show what it did; Continue is handleDismissBallonDor. */
  const handleBdorSpeech = (choice: BdorSpeechChoice) => {
    if (!career) return;
    lastStep.current = 'award';
    setCareer(giveBdorSpeech(career, choice));
  };

  const handleManualRetire = () => {
    if (!career) return;
    lastStep.current = 'retirement';
    setCareer(manualRetire(career));
  };

  /* Round 273: picking the dugout is the moment the job market is first
     needed, and it is a separate download now rather than something every
     player carries from the first screen. The effect below has almost always
     fetched it already by the time this runs, because the retirement screen
     is a page of reading; the await is here so that a fast click on a slow
     phone still lands in a manager career with a working offer feed. */
  const handlePostRetirement = async (choice: PostRetirementChoice, ownerClub?: string) => {
    if (!career) return;
    lastStep.current = 'nextRole';
    if (choice === "manager") {
      try { await loadManagerMarket(); } catch { /* the engine says so on screen and retries */ }
    }
    /* Round 1524: the owner tail is a lazy chunk; nothing is bought before it lands */
    if (choice === "owner") {
      try { await loadOwnerTail(); } catch { toast(OWNER_LOAD_FAILED, PAGE_TOAST); return; }
    }
    setCareer(choosePostRetirement(career, choice, clubs, ownerClub));
  };

  const handleCoachingStart = useSoccerCoachingStart(career, clubs, setCareer);
  const managerJobReview = useSoccerManagerJobReview(career, clubs, setCareer);

  const handleAdvanceManager = () => {
    if (!career) return;
    lastStep.current = 'manager';
    if (readManagerJobReview(career, clubs)?.enabled) { managerJobReview.advance(); return; }
    setCareer(advanceManagerSeason(career, clubs));
  };

  /* Round 111: take one of the jobs on the table after being sacked. */
  const handleAcceptManagerOffer = (index: number) => {
    if (!career) return;
    setCareer(acceptManagerOffer(career, index));
  };

  const handleEndManager = () => {
    if (!career || readManagerJobReview(career, clubs)?.pending) return;
    setCareer(endManagerCareer(career));
  };

  const handleShare = () => {
    if (!career) return;
    shareResult(generateShareText(career));
  };

  const handlePurchase = (itemId: string) => {
    if (!career) return;
    const result = purchaseSpendingItem(career, itemId);
    if (result !== career) {
      const item = SPENDING_ITEMS.find(i => i.id === itemId);
      setCareer(result);
      toast.success(item ? `${item.emoji} ${item.name} is yours` : "Done", PAGE_TOAST);
    } else {
      toast.error("You cannot buy that right now", PAGE_TOAST);
    }
  };

  /* Round 134: every money tap on the phone, on one handler. The engine runs
     the action once and hands back both the new state and the line to show,
     because asking twice would burn two draws of the money random stream and
     a hand of cards would be decided on a roll nobody ever saw. */
  const handleMoney = useCallback((action: MoneyAction, language?: 'pt-BR') => {
    setCareer(prev => {
      if (!prev) return prev;
      const res = applyMoneyAction(prev, action);
      if (res.state === prev) {
        toast.error(language ? "Não foi possível concluir a operação." : "That one will not go through", PAGE_TOAST);
        return prev;
      }
      if (language && (action.t === 'deposit' || action.t === 'withdraw' || action.t === 'buy' || action.t === 'sell')) {
        // Use the signed amount the game recorded, including sale fees.
        const entry = bankSummary(res.state).entries[0];
        const label = { deposit: 'Depósito', withdraw: 'Saque', buy: 'Compra', sell: 'Venda' }[action.t];
        toast.success(entry ? label + ' · ' + formatNetWorth(Math.abs(entry.a)) : label, PAGE_TOAST);
      } else if (res.toast) toast.success(moneyLine(res.toast.replace(/(€[\d.]+)bn\b/g, '$1B')), PAGE_TOAST);
      return res.state;
    });
  }, []);

  const handleSocialMediaAction = (actionId: string) => {
    if (!career) return;
    lastStep.current = 'social';
    const result = applySocialMediaAction(career, actionId);
    setCareer(result);
    const action = SOCIAL_MEDIA_ACTIONS.find(a => a.id === actionId);
    if (action) toast(action.emoji + " " + action.label, PAGE_TOAST);
  };

  const handleCoverAthlete = (accept: boolean) => {
    if (!career) return;
    setCareer(handleCoverAthleteDecision(career, accept));
  };

  const handleDismissSocialMedia = () => {
    if (!career) return;
    lastStep.current = 'social';
    setCareer(dismissSocialMediaPhase(career, clubs));
  };

  const handleMoralDilemmaChoice = (choiceIndex: number) => {
    if (!career) return;
    lastStep.current = 'dilemma';
    setCareer(applyMoralDilemmaChoice(career, choiceIndex));
  };

  const handleRehabChoice = (choiceIndex: number) => {
    if (!career) return;
    lastStep.current = 'rehab';
    const next = applyRehabChoice(career, choiceIndex, clubs);
    setCareer(prev => prev === career ? next : prev);
  };

  const handleDismissMoralDilemma = () => {
    if (!career) return;
    lastStep.current = 'dilemma';
    setCareer(dismissMoralDilemma(career, clubs));
  };

  const handleDismissAppeal = () => {
    if (!career) return;
    lastStep.current = 'appeal';
    setCareer(dismissAppealResult(career, clubs));
  };

  const handleAcceptRetirement = () => {
    if (!career) return;
    lastStep.current = 'retirement';
    setCareer(acceptRetirementSuggestion(career));
  };

  const handleDeclineRetirement = () => {
    if (!career) return;
    lastStep.current = 'retirement';
    setCareer(declineRetirementSuggestion({ ...career, inSeasonRatings: true }, clubs));
  };

  const handleAnnounceFarewell = () => {
    if (!career || farewellAnnouncement.current === career || !farewellEligibility(career).eligible) return;
    farewellAnnouncement.current = career;
    lastStep.current = 'retirement';
    setCareer(announceFarewellSeason({ ...career, inSeasonRatings: true }, clubs));
  };

  const handlePunditAction = (action: PunditAction) => {
    if (!career) return;
    setCareer(advancePunditSeason(career, action));
  };

  const handleEndPundit = () => {
    if (!career) return;
    setCareer(endPunditCareer(career));
  };

  const handleAdvanceOwner = async () => {
    if (!career) return;
    /* Round 1524: the season is played by the lazy owner tail */
    try { await loadOwnerTail(); } catch { toast(OWNER_LOAD_FAILED, PAGE_TOAST); return; }
    const owner = career.ownerState;
    if (career.phase !== "owner_season" || !owner?.plan || !ownerTail()?.ownerPlanOpen(owner, owner.plan)) {
      toast.error("Choose an available budget plan for this season.", PAGE_TOAST);
      return;
    }
    const next = advanceOwnerSeason(career, clubs);
    setCareer(prev => prev === career ? next : prev);
  };

  const handleEndOwner = () => {
    if (!career) return;
    setCareer(endOwnerCareer(career));
  };

  const handleNewCareer = () => {
    discardRecordAcknowledgement.current = null;
    setShowRecordDiscard(false);
    setShowNewCareerConfirm(true);
  };

  // Round 80: the phone
  const handlePhoneAnswer = useCallback((msgId: string, choiceIdx: number) => {
    lastStep.current = 'phone';
    setCareer(prev => (prev ? answerPhoneText(prev, msgId, choiceIdx) : prev));
  }, []);

  // Round 81: training mini games
  const handleTrainingComplete = useCallback((drill: TrainingDrill, score: number) => {
    lastStep.current = 'training';
    setCareer(prev => (prev ? applyTrainingResult(prev, drill, score) : prev));
  }, []);

  // Round 468: the position drill on the arcade engine banks through its own
  // rule, which respects the ceiling; the count is wins out of ten.
  const handleDrillComplete = useCallback((kind: DrillKind, count: number) => {
    lastStep.current = 'drill';
    setCareer(prev => (prev ? applyDrillResult(prev, kind, count) : prev));
  }, []);
  /* Round 1047: a Season Centre moment writes its ledger entry (and banks its
     stars) through this one pure update. An update that changes nothing hands
     back the same career, so nothing is saved. */
  const handleCareerPatch = useCallback((fn: (prev: CareerState) => CareerState) => {
    lastStep.current = 'update';
    setCareer(prev => (prev ? fn(prev) : prev));
  }, []);

  const confirmNewCareer = (discardRecord: boolean) => {
    const needsRecord = career?.retired === true && career.phase === 'retired';
    let ack = acknowledgedCareer.current;
    if (career && !needsRecord && (!ack || ack.career !== career) && !saveCurrentCareer()) return;
    if (needsRecord) {
      if (ack && ack.career === career && !sourceIsCurrent(ack)) {
        discardRecordAcknowledgement.current = null;
        setShowRecordDiscard(false);
        if (saveFence.moved(saveKey)) checkSaveMoved();
        else setSaveFailed(true);
        return;
      }
      if (!ack || ack.career !== career) ack = saveCurrentCareer();
      if (!ack || !sourceIsCurrent(ack)) {
        discardRecordAcknowledgement.current = null;
        setShowRecordDiscard(false);
        if (saveFence.moved(saveKey)) checkSaveMoved();
        else setSaveFailed(true);
        return;
      }
      if (discardRecord) {
        const refused = discardRecordAcknowledgement.current;
        if (!refused || refused.career !== ack.career || refused.raw !== ack.raw) return;
      } else {
        const outcome: RetainResult = ack.candidate
          ? retainCompletedRecord(ack.candidate, completedRecordsStorage, () => sourceIsCurrent(ack!))
          : { status: 'blocked', reason: 'unsupported-record' };
        setRecordOutcome(outcome);
        if (outcome.status === 'blocked') {
          const canDiscard = outcome.reason !== 'source-changed' && sourceIsCurrent(ack);
          discardRecordAcknowledgement.current = canDiscard ? ack : null;
          setShowRecordDiscard(canDiscard);
          return;
        }
      }
    }
    let recordBarrierRefused = false;
    let sourceChanged = false;
    let backupRefused = false;
    /* The fence checks staleness before this synchronous callback. Its own new
       generation is in storage here, so do not call moved() or nest a write. */
    const cleared = saveFence.write(saveKey, function clearCareer() {
      try {
        if (localStorage.getItem(saveKey) !== expectedRaw.current) { sourceChanged = true; return false; }
        if (needsRecord) {
          if (!ack || !career || ack.career !== career || serializeSoccerCareerSave(career, SOCCER_CAREER_SAVE_VERSION) !== ack.raw
            || localStorage.getItem(saveKey) !== ack.raw) return false;
          if (!discardRecord && (!ack.candidate
            || recordRetentionStatus(ack.candidate, readCompletedRecords(completedRecordsStorage)) === null)) {
            recordBarrierRefused = true;
            return false;
          }
          if (localStorage.getItem(saveKey) !== ack.raw) return false;
        }
        const raw = expectedRaw.current;
        if (raw !== null) {
          const backup = keepSoccerCareerBeforeImage(saveKey, raw, localStorage);
          if (backup.status === 'moved') { sourceChanged = true; return false; }
          if (backup.status !== 'kept' || localStorage.getItem(backup.backupKey) !== raw) { backupRefused = true; return false; }
          if (localStorage.getItem(saveKey) !== raw) { sourceChanged = true; return false; }
        }
        localStorage.removeItem(saveKey);
        return localStorage.getItem(saveKey) === null;
      } catch { return false; }
    }, true);
    if (cleared === 'moved') { checkSaveMoved(); return; }
    if (sourceChanged) { setRawMoved(true); return; }
    if (cleared === 'failed') {
      if (recordBarrierRefused) {
        setRecordOutcome({ status: 'blocked', reason: 'unsupported-store' });
        const canDiscard = !!ack && sourceIsCurrent(ack);
        discardRecordAcknowledgement.current = canDiscard ? ack : null;
        setShowRecordDiscard(canDiscard);
      }
      toast.error(backupRefused ? 'Could not keep a recovery copy. Your career is still in this slot.' : 'Could not clear the slot. Try again.', PAGE_TOAST);
      return;
    }
    window.dispatchEvent(new Event(SET_ASIDE_SLOT_KEY));
    expectedRaw.current = null;
    acknowledgedCareer.current = null;
    discardRecordAcknowledgement.current = null;
    setRecordOutcome(null);
    setShowRecordDiscard(false);
    setSaveError(false);
    visitStart.current = null;
    lastStep.current = null;
    setCareer(null);
    setPhoneOpen(false);
    setTrainingOpen(false);
    setShowNewCareerConfirm(false);
  };
  const handleConfirmNewCareer = () => confirmNewCareer(false);

  return (
    <>
      {admittedSave && career && !saveError && !saveFailed && !saveMoved && <span hidden data-no-prerender="" data-soccer-admitted="" />}
      <SoccerCareerFrame active={!!career} showPromotion={!career || career.championshipPromotionRules === CHAMPIONSHIP_PROMOTION_2026}
          reportGameContext={{
            careerRating: {
              phase: career?.phase ?? "creation",
              age: career?.age ?? null,
              position: career && POSITIONS.some(p => p.value === career.position) ? career.position : null,
              overall: career?.overall ?? null,
              derivedOverall: career && POSITIONS.some(p => p.value === career.position) ? calcOverall(career, career.position) : null,
              skills: career ? {
                pace: career.pace, shooting: career.shooting, passing: career.passing,
                dribbling: career.dribbling, defending: career.defending,
                physical: career.physical, reflexes: career.reflexes,
              } : null,
              seasonCount: career?.seasons.length ?? 0,
              lastSeason: career?.seasons.length ? {
                year: career.seasons[career.seasons.length - 1].year,
                ovr: career.seasons[career.seasons.length - 1].ovr ?? null,
              } : null,
              saveFailed, saveMoved, saveError,
            },
          }}
      >
        <main ref={mainRef} id="dukb-main" tabIndex={-1} className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-4 py-4">
          {saveMoved && <Suspense fallback={null}><SaveMovedNotice message={rawMoved
            ? "This slot changed. Reload to open the saved career."
            : "This career moved on in another tab. Reload to carry on."} /></Suspense>}
          {career && saveFailed && (
            <div role="alert" data-soccer-save-status="failed" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm sm:flex sm:items-center sm:gap-4">
              <p className="flex-1">{migrationCopyFailed
                ? 'We couldn’t keep a backup before updating this career. Your original save is still here. Free up some space, then try again.'
                : 'Your latest progress could not be saved. Keep this tab open, then try again.'}</p>
              <Button ref={retryLeagueSave} variant="outline" className="mt-2 min-h-11 shrink-0 sm:mt-0" onClick={saveCurrentCareer}>Retry save</Button>
            </div>
          )}
          {restoredSave.unsupported && (
            <div role="alert" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-sm">
              <p>This save needs a different version of Soccer Career. Your career is still in this slot. Try reloading for an update, or choose another slot.</p>
              <Button variant="outline" className="min-h-11" onClick={openCareerSaves}>Choose another slot</Button>
            </div>
          )}
          {saveError && !career && !restoredSave.unsupported && (
            <div role="alert" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-sm">
              <p>We couldn't open this save. You can create a new player below. Your old save stays here until you begin a new career or delete it.</p>
              <Button variant="outline" onClick={() => {
                let sourceChanged = false;
                const deleted = saveFence.write(saveKey, function deleteUnusableSave() {
                  try {
                    if (localStorage.getItem(saveKey) !== expectedRaw.current) { sourceChanged = true; return false; }
                    localStorage.removeItem(saveKey);
                    return localStorage.getItem(saveKey) === null;
                  } catch { return false; }
                });
                if (deleted === 'moved') checkSaveMoved();
                else if (sourceChanged) setRawMoved(true);
                else if (deleted === 'written') { expectedRaw.current = null; setSaveError(false); }
                else toast.error('Could not delete the save. Try again.', PAGE_TOAST);
              }}>Delete unusable save</Button>
            </div>
          )}
          {career && !seasonDecisionOpen && (
            <div data-career-utilities className="mb-3 flex gap-2 min-[1200px]:contents">
              {!career.retired && (
                <button type="button" ref={trainingTriggerRef} data-career-utility="training"
                  onClick={() => setTrainingOpen(true)} aria-label="Open the training ground"
                  className="relative min-h-11 flex-1 rounded-xl bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center gap-2 px-3 text-sm font-bold text-white min-[1200px]:fixed min-[1200px]:bottom-[5.5rem] min-[1200px]:[body[data-consent-pending]_&]:bottom-[calc(var(--dukb-consent-height,230px)_+_5.5rem)] min-[1200px]:right-4 min-[1200px]:z-40 min-[1200px]:w-14 min-[1200px]:h-14 min-[1200px]:flex-none min-[1200px]:px-0 min-[1200px]:text-2xl min-[1200px]:shadow-xl min-[1200px]:[translate:0_var(--career-footer-lift,0px)] data-[career-dock-parked]:invisible hover:bg-zinc-800 active:bg-zinc-700">
                  <span aria-hidden="true">🏋️</span><span className="min-[1200px]:hidden">Training</span>
                  {trainingAvailable(career) && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-zinc-900"><span className="sr-only">Drill ready</span></span>
                  )}
                </button>
              )}
              <button type="button" data-career-utility="phone" onClick={() => setPhoneOpen(true)} aria-label="Open your phone"
                className="relative min-h-11 flex-1 rounded-xl bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center gap-2 px-3 text-sm font-bold text-white min-[1200px]:fixed min-[1200px]:bottom-5 min-[1200px]:[body[data-consent-pending]_&]:bottom-[calc(var(--dukb-consent-height,230px)_+_1.25rem)] min-[1200px]:right-4 min-[1200px]:z-40 min-[1200px]:w-14 min-[1200px]:h-14 min-[1200px]:flex-none min-[1200px]:px-0 min-[1200px]:text-2xl min-[1200px]:shadow-xl min-[1200px]:[translate:0_var(--career-footer-lift,0px)] data-[career-dock-parked]:invisible hover:bg-zinc-800 active:bg-zinc-700">
                <span aria-hidden="true">📱</span><span className="min-[1200px]:hidden">Phone</span>
                {unreadPhoneCount(career) > 0 && (
                  <span className="min-w-5 h-5 px-1 rounded-full bg-red-500 text-[11px] font-black text-black flex items-center justify-center sm:absolute sm:-top-1.5 sm:-right-1.5">
                    {unreadPhoneCount(career)}<span className="sr-only"> unread</span>
                  </span>
                )}
              </button>
            </div>
          )}
          {isRetired && recordOutcome && (
            <div role={recordOutcome.status === 'blocked' ? 'alert' : 'status'} data-soccer-record-status={recordOutcome.status} className="mb-3 rounded-xl border border-border bg-card p-3 text-sm space-y-2">
              <p>{recordOutcome.status === 'kept'
                ? 'This completed record is kept in Past careers on this browser.'
                : recordOutcome.status === 'below-cutoff'
                  ? 'This record is outside the best 12 kept here. Starting over will not add a card for it.'
                  : 'This record could not be kept. Your current career has not been deleted.'}</p>
              {recordOutcome.status === 'blocked' && !showNewCareerConfirm && (
                <Button variant="outline" className="min-h-11" onClick={retryRecord}>Retry record</Button>
              )}
            </div>
          )}
          <div data-active-career-saves={career ? '' : undefined} className={`mb-3 grid gap-2 ${!career || isRetired ? 'grid-cols-2' : ''}`}>
            {!restoredSave.unsupported && <Button type="button" variant="outline" className="min-h-11 whitespace-normal" onClick={openCareerSaves}>Career saves</Button>}
            {(!career || isRetired) && (
              <Button ref={pastCareersTrigger} variant="outline" className="min-h-11 whitespace-normal" onClick={openPastCareers}>Past careers</Button>
            )}
          </div>
          {!career ? (
            !restoredSave.unsupported && <SoccerCareerCreator initialSupport={getCreationSupport()} onBegin={handleBeginCareer} />
          ) : career.phase === 'shield_kick' ? (
            <ShieldKickCard preview={readPendingShieldKick(career)} canRecover={canRecoverPendingShieldKick(career)}
              disabled={saveMoved || saveFailed || !admittedSave} onResolve={handleResolveShieldKick} />
          ) : career.phase === 'continental_final' ? (
            <ContinentalFinalCard preview={readPendingContinentalFinal(career)} canRecover={canRecoverPendingContinentalFinal(career)}
              disabled={saveMoved || saveFailed || !admittedSave} onResolve={handleResolveContinentalFinal} />
          ) : career.phase === 'played_league' ? (
            playedLeague?.qualifier?.due ? <MatchdayQualifier game={playedLeague.qualifier} disabled={saveMoved || saveFailed || !admittedSave} onAction={handlePlayedLeagueAction} />
            : pokal ? <PokalMatch view={pokal} disabled={saveMoved || saveFailed || !admittedSave} onAction={handlePlayedLeagueAction} />
            : europeanMatch && european ? <DomesticFinalMatch view={europeanMatch} club={career.currentClub}
              ground={european.venue + ' · ' + european.date} disabled={saveMoved || saveFailed || !admittedSave}
              onAction={action => handlePlayedLeagueAction({ kind: 'european-final', action })} />
            : survival ? <DomesticFinalMatch view={survival} club={career.currentClub}
              ground={playedLeague && frenchLegs ? (survival.match.home ? frenchLegs.home : frenchLegs.away)
                + ' ' + (playedLeague.year + 1) + (survival.match.home ? ' · Home' : ' · Away') : undefined}
              disabled={saveMoved || saveFailed || !admittedSave} onAction={action => handlePlayedLeagueAction({ kind: survivalKind, action })} />
            : domesticFinal?.kind === 'playing' ? <DomesticFinalMatch view={domesticFinal} club={career.currentClub}
              ground={playedLeague?.copa?.next && 'Neutral ground · ' + copaDayText(playedLeague.copa.next.date)}
              disabled={saveMoved || saveFailed || !admittedSave} onAction={handlePlayedLeagueAction} />
            : playedLeague?.coppaMatch?.due ? <CoppaMatchday view={playedLeague}
              disabled={saveMoved || saveFailed || !admittedSave}
              onAction={action => handlePlayedLeagueAction({ kind: 'coppa', action })} />
            : playedLeague?.copa?.live ? <DomesticFinalMatch view={playedLeague.copa.live} club={career.currentClub}
              ground={playedLeague.copa.pause && playedLeague.copa.next?.interruption
                ? playedLeague.copa.next.interruption.venue + ' · ' + copaDayText(playedLeague.copa.next.interruption.resumes)
                : playedLeague.copa.next && playedLeague.copa.next.ground + ' · ' + copaDayText(playedLeague.copa.next.date)}
              disabled={saveMoved || saveFailed || !admittedSave} onAction={action => handlePlayedLeagueAction(
                playedLeague.copa?.live?.playoff.interruptAt && action.kind === 'cup-confirm'
                  ? { kind: 'copa-suspend', fixture: action.fixture } : { kind: 'copa-leg', action })} />
            : playedLeague?.copa?.due ? <CopaMatchday view={playedLeague}
              liveFixture={domesticFinal?.kind === 'offer' ? domesticFinal.fixture : undefined}
              disabled={saveMoved || saveFailed || !admittedSave} onAction={handlePlayedLeagueAction} />
            : playedLeague ? <PlayedLeagueSeason view={playedLeague} seasons={career.seasons} disabled={saveMoved || saveFailed || !admittedSave}
              openingMatch={<HistoricalSupercupResult match={career.pendingPlayedLeague?.season.germanSupercup} />}
              onSurvival={fixture => handlePlayedLeagueAction({ kind: survivalKind, action: { kind: 'cup-start', fixture } })}
              cupOffer={european ? <DomesticFinalOffer cup={european.game.cup} fixture={european.game.fixture}
                championship={european} disabled={saveMoved || saveFailed || !admittedSave}
                onAction={action => handlePlayedLeagueAction({ kind: 'european-final', action })} />
                : domesticFinal?.kind === 'offer' && <DomesticFinalOffer cup={domesticFinal.cup} copa={domesticFinal.copa}
                fixture={domesticFinal.fixture} disabled={saveMoved || saveFailed || !admittedSave} onAction={handlePlayedLeagueAction} />}
              onLive={handlePlayedLeagueAction}
              onGroupPlan={handlePlayedLeagueAction}
              onAvailability={handlePlayedLeagueAction}
              onAdvance={() => handlePlayedLeagueAction({ kind: 'round' })}
              onNextDecision={() => handlePlayedLeagueAction({ kind: 'next-decision' })}
              onPrepare={choice => handlePlayedLeagueAction({ kind: 'prepare', choice })}
              onPreparationDecision={(id, choice) => handlePlayedLeagueAction({ kind: 'preparation-decision', id, choice })}
              onResolve={(id, choice) => handlePlayedLeagueAction({ kind: 'goal', id, choice })}
              onDefend={(id, choice) => handlePlayedLeagueAction({ kind: 'defense', id, choice })}
              onTiebreak={id => handlePlayedLeagueAction({ kind: 'tiebreak', id })}
              onFinish={() => handlePlayedLeagueAction(playedLeague.survivalOffer?.cupDate
                ? { kind: 'sim-barrage', fixture: playedLeague.survivalOffer.fixture } : { kind: 'finish' })} /> : <PlayedLeagueUnavailable />
          ) : (
            <GameScreen
              career={career}
              clubs={clubs}
              resumeGame={saveKey === SAVE_KEY ? 'soccer' : saveKey}
              arrival={arrivalCount > 0 ? `begin-${arrivalCount}` : null}
              signedNote={signedNote && signedNote.forCareer === career ? signedNote : null}
              onAcademyFocus={handleAcademyFocus}
              onCareerPatch={handleCareerPatch}
              onCurrencyChange={() => setCurrencyTick(t => t + 1)}
              onAgentChange={handleChangeAgent}
              onRecoverDecision={saveMoved || saveFailed || !admittedSave ? undefined : handleRecoverDecision}
              onNextSeason={handleNextSeason}
              onPlayShieldKick={handlePlayShieldKick}
              onPlayContinentalFinal={handlePlayContinentalFinal}
              onPlayPlayedLeague={handlePlayPlayedLeague}
              playedLeagueDisabled={saveMoved || saveFailed || !admittedSave}
              onAcceptOffer={handleAcceptOffer}
              onDismissSummary={handleDismissSummary}
              onDismissNewspaper={handleDismissNewspaper}
              onStay={handleStay}
              onAcceptLoan={onAcceptLoan}
              onSignExtension={handleSignExtension}
              onRequestTransfer={handleRequestTransfer}
              onEventChoice={handleEventChoice}
              onDismissDebut={handleDismissDebut}
              onDismissWorldCup={handleDismissWorldCup}
              onWorldCupSpeech={handleWorldCupSpeech}
              onRetireInternational={handleRetireInternational}
              onReturnInternational={handleReturnInternational}
              onDismissRivalryEvent={handleDismissRivalryEvent}
              onDismissBallonDor={handleDismissBallonDor}
              onBdorSpeech={handleBdorSpeech}
              onManualRetire={handleManualRetire}
              onPostRetirement={handlePostRetirement}
              onCoachingStart={handleCoachingStart}
              onAdvanceManager={handleAdvanceManager}
              onManagerReviewModeChange={managerJobReview.setEnabled}
              onManagerJobResolve={managerJobReview.resolve}
              onAcceptManagerOffer={handleAcceptManagerOffer}
              onEndManager={handleEndManager}
              onShare={handleShare}
              onNewCareer={handleNewCareer}
              onOpenSaves={openCareerSaves}
              onOpenTraining={button => { trainingReturn.current = button; setTrainingOpen(true); }}
              onOpenPhone={() => setPhoneOpen(true)}
              onSocialMediaAction={handleSocialMediaAction}
              onCoverAthlete={handleCoverAthlete}
              onDismissSocialMedia={handleDismissSocialMedia}
              onMoralDilemmaChoice={handleMoralDilemmaChoice}
              onRehabChoice={handleRehabChoice}
              onDismissMoralDilemma={handleDismissMoralDilemma}
              onDismissAppeal={handleDismissAppeal}
              onAcceptRetirement={handleAcceptRetirement}
              onDeclineRetirement={handleDeclineRetirement}
              onAnnounceFarewell={handleAnnounceFarewell}
              onPunditAction={handlePunditAction}
              onEndPundit={handleEndPundit}
              onAdvanceOwner={handleAdvanceOwner}
              onEndOwner={handleEndOwner}
              timelineRef={timelineRef}
            />
          )}
        </main>

        {/* The utilities open these existing panels without changing the save. */}
        {career && !seasonDecisionOpen && (
          <>
            {phoneOpen && (
              <PhoneSurface
                career={career}
                onAnswer={handlePhoneAnswer}
                onMoney={handleMoney}
                onBuyItem={handlePurchase}
                onCareerPatch={handleCareerPatch}
                onClose={() => setPhoneOpen(false)}
              />
            )}
            {trainingOpen && (
              <CentreMountBoundary what="training ground" onClose={closeTraining}>
                <Suspense fallback={
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-training-loading onClick={event => { if (event.target === event.currentTarget) closeTraining(); }}>
                    <div role="dialog" aria-modal="true" aria-label="Opening the training ground" tabIndex={-1} ref={focusDialogOnMount} onKeyDown={event => { if (!keepTabInside(event)) escapeCloses(closeTraining)(event); }} className="w-full max-w-sm rounded-2xl border border-border bg-card px-5 py-4 text-sm">
                      <p>🏋️ Opening the training ground...</p>
                      <Button onClick={closeTraining} variant="outline" className="mt-4 h-11 w-full font-bold">Back to career</Button>
                    </div>
                  </div>
                }>
                  <TrainingPanel
                    career={career}
                    available={trainingAvailable(career)}
                    onComplete={handleTrainingComplete}
                    onDrill={handleDrillComplete}
                    onClose={closeTraining}
                  />
                </Suspense>
              </CentreMountBoundary>
            )}
          </>
        )}
      </SoccerCareerFrame>
      {pastCareersOverlay}
      {/* New Career Confirmation Dialog */}
      {showNewCareerConfirm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowNewCareerConfirm(false)}>
          <div role="dialog" aria-modal="true" aria-label="Start a new career?" tabIndex={-1} ref={focusDialogOnMount} onKeyDown={escapeCloses(() => setShowNewCareerConfirm(false))} className="bg-card border-2 border-border rounded-xl p-6 max-w-sm w-full space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-black text-center">⚠️ Start New Career?</h3>
            <Button type="button" onClick={openCareerSaves} variant="outline" className="min-h-11 w-full whitespace-normal">Keep this career and choose a slot</Button>
            <p className="text-sm text-muted-foreground text-center">{saveFailed
              ? 'Your latest progress is not confirmed saved. Retry save before starting over.'
              : !isRetired
                ? 'Starting over keeps a playable recovery copy in this browser before clearing this slot.'
                : recordOutcome?.status === 'kept'
                  ? 'Your summary is in Past careers. Starting over also keeps a playable recovery copy.'
                  : recordOutcome?.status === 'below-cutoff'
                    ? 'This record is outside the best 12 in Past careers. Starting over keeps a playable recovery copy.'
                    : 'Your completed summary has not been kept. Retry the summary or start over with a playable recovery copy.'}</p>
            {saveFailed && <Button variant="outline" className="min-h-11 w-full" onClick={saveCurrentCareer}>Retry save</Button>}
            {isRetired && !saveFailed && recordOutcome?.status === 'blocked' && <Button variant="outline" className="min-h-11 w-full" onClick={retryRecord}>Retry record</Button>}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => setShowNewCareerConfirm(false)} variant="outline" className="flex-none sm:flex-1 h-10 font-bold">Cancel</Button>
              <Button onClick={handleConfirmNewCareer} className="flex-none sm:flex-1 min-h-11 whitespace-normal h-auto font-bold bg-red-600 hover:bg-red-500 text-black">Keep Copy &amp; Start Over</Button>
            </div>
            {isRetired && showRecordDiscard && !saveFailed && (
              <Button variant="outline" className="min-h-11 w-full whitespace-normal text-red-400" onClick={() => confirmNewCareer(true)}>Start over without the summary</Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/* ─── Overall tier info ─── */
function TransferWindowCard({ situation, career, clubs, onCareer, onAcceptOffer, onOpenSaves, onStay, onSignExtension, onRequestTransfer, onAcceptLoan }: {
  situation: TransferSituation;
  career: CareerState;
  clubs: ClubData[];
  onCareer?: (fn: (previous: CareerState) => CareerState) => void;
  onOpenSaves: () => void;
  onAcceptOffer: (offer: ContractOffer) => void;
  onStay: () => void;
  onSignExtension: () => void;
  onRequestTransfer: () => void;
  onAcceptLoan: (offer: ContractOffer) => void;
}) {
  const choices = useRef<HTMLHeadingElement>(null);
  const loans = optionalLoans(career);
  const isExpiring = career.contractYearsLeft <= 1;
  /* Round 217: the projection quoted here is drawn from the same band table
     the season simulation rolls from, so this line can never overpromise. */
  const seasonsHere = career.seasons.filter(ss => ss.club === career.currentClub && ss.type === "playing").length;
  const projHere = projectLeagueApps(career.overall, career.currentClubTier, career.currentClub, seasonsHere, { league: career.currentLeague, year: nextSeasonYear(career) });
  /* Release BS fix: quoted on the wage before a loyalty cut, as signExtension signs it */
  const uncutWage = loyaltyUncutWage(career);
  const extension = soccerExtensionQuote({ ...career, weeklyWage: uncutWage });
  const briefResult = transferBriefResult(career, projectLeagueApps);
  const coachRepair = coachPromiseRepairView(career);
  const hasRepairOffer = coachRepair?.status === 'available';
  const briefProjection = briefResult?.offer ? projectLeagueApps(career.overall, briefResult.offer.club.tier, briefResult.offer.club.name, 0, { league: briefResult.offer.club.league, year: nextSeasonYear(career) }) : briefResult?.projection;
  const reasons = (situation.type === 'club_move' || situation.type === 'frozen_out') && Array.isArray(situation.reasons)
    ? situation.reasons.filter(reason => typeof reason === 'string') : [];
  const listedOffers = situation.type === 'frozen_out' && Array.isArray(situation.offers)
    ? situation.offers.filter(offer => isSavedClubVerdictOffer(offer, situation.mode)) : [];
  if (situation.type === 'frozen_out' && !['released', 'transfer_listed', 'loan_listed'].includes(situation.mode)) return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <h3 className="font-bold">Club decision unavailable</h3>
      <p className="text-sm">The saved decision is missing. Check Career saves for an earlier season or an exported copy.</p>
      <Button className="min-h-11" onClick={onOpenSaves}>Open Career saves</Button>
    </div>
  );
  if (situation.type === "club_move") return <div data-club-move data-club-move-mode={situation.mode === 'loan' || situation.mode === 'sale' ? situation.mode : undefined} className="space-y-3 rounded-xl border border-border bg-card p-4">
    <h3 className="text-lg font-black">{situation.mode === "loan" ? "🛫 Your club arranged a loan" : situation.mode === "sale" ? "📤 Your club sold you" : "Your club move"}</h3>
    <p className="text-sm font-semibold">{typeof situation.fromClub === 'string' && situation.fromClub + ' → '}{career.currentClub}</p>
    <p className="text-xs text-muted-foreground">The club chose this move. Your next season is at {career.currentClub}.</p>
    <p className="text-sm">{formatWage(career.weeklyWage)} · {situation.mode === "loan" ? "Season-long loan. Your parent contract stays in place." : `${career.contractYearsLeft}-year contract`}</p>
    {situation.mode === "sale" && <p className="text-xs text-muted-foreground">{Number.isFinite(situation.transferFee) && situation.transferFee >= 0 ? `Transfer fee: ${money(`€${situation.transferFee.toFixed(1)}M`)}` : 'Transfer fee unavailable in this save.'}</p>}
    <ul className="space-y-1 text-xs text-muted-foreground">{reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
    <Button data-club-move-continue onClick={onStay} className="min-h-11 w-full whitespace-normal bg-emerald-600 text-sm font-bold text-black">Continue at {career.currentClub} →</Button>
  </div>;

  return (
    <div className="space-y-3">
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 text-center">
        <h3 className="text-lg font-black">🔄 Transfer Window</h3>
        <p className="text-xs text-muted-foreground mt-1">
          {isExpiring ? "⚠️ Your contract is expiring. Decide your future" : "End of season. Review your options"}
        </p>
        <div className="flex items-center justify-center gap-3 mt-2 text-xs text-muted-foreground">
          <span>📋 {career.contractYearsLeft}yr left</span>
          <span>💰 {formatWage(career.weeklyWage)}</span>
          <span>🏷️ {money(`€${career.marketValue >= 1 ? career.marketValue.toFixed(0) : career.marketValue.toFixed(1)}M`)} value</span>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Projected at {career.currentClub} next season: <span className="font-bold text-foreground">about {projHere.min} to {projHere.max} league games</span>
        </p>
        <div className="mt-2"><OfferCupRoute career={career} /></div>
        <p className="mt-2 text-xs font-semibold">Finish this transfer window to unlock Next Season.</p>
        <Button type="button" variant="link" className="min-h-11 h-auto whitespace-normal text-xs font-bold" onClick={() => {
          choices.current?.focus({ preventScroll: true });
          choices.current?.scrollIntoView?.({ block: 'start' });
        }}>Review your choices ↓</Button>
      </div>

      {coachRepair && (coachRepair.status === 'available' || coachRepair.status === 'agreed') && (
        <CoachPromiseRepair view={coachRepair} onAgree={onCareer ? () => onCareer(prev => prev === career ? acceptCoachPromiseRepair(prev) : prev) : undefined} />
      )}
      {onCareer && <AgentBrief career={career} clubs={clubs} onCareer={onCareer} />}
      <h4 ref={choices} tabIndex={-1} className="scroll-mt-24 text-sm font-bold">Choose your next step</h4>
      {briefResult && <div data-transfer-brief-result={briefResult.status} className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
        <p className="font-bold">{briefResult.status === 'offered' ? 'A club matched your brief' : briefResult.status === 'no_match' ? 'No clubs matched your brief' : 'No response this window'}</p>
        <p className="text-muted-foreground">{briefResult.status === 'offered'
          ? `${briefResult.offer?.club.name}${briefProjection ? ` projects about ${briefProjection.min} to ${briefProjection.max} league games` : ''}. Review the actual contract before signing.`
          : briefResult.status === 'no_match' ? 'Your priority found no destination among the eligible clubs. You are staying for now.'
            : 'The transfer request did not bring an offer. You are staying for now.'}</p>
        <p className="text-muted-foreground">This response is fixed for the window.</p>
        {briefResult.status !== 'offered' && <Button data-transfer-brief-stay onClick={onStay} className="min-h-11 w-full whitespace-normal text-xs">Stay at {career.currentClub}</Button>}
      </div>}
      {situation.type === 'request_result' && !situation.offer && !briefResult && <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
        <p>No offer is available in this saved window.</p>
        <Button data-transfer-brief-stay onClick={onStay} className="min-h-11 w-full whitespace-normal text-xs">Stay at {career.currentClub}</Button>
      </div>}

      {/* Round 217: the loan window. Only appears when the projection above
          says fringe and the player is young with contract to run. */}
      {loans.damaged && <p className="text-xs text-muted-foreground">Some loan details are missing. You can still choose from the options shown.</p>}
      {situation.type !== 'frozen_out' && !career.loan && loans.offers.length > 0 && (
        <div className="space-y-2">
          <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl p-3 text-center">
            <span className="text-sm font-bold">🛫 The loan window is open</span>
            <p className="text-xs text-muted-foreground mt-1">
              Clubs further down want to hand you the minutes {career.currentClub} will not. Contract and wage stay where they are, only the football moves. One season, then back.
            </p>
          </div>
          {loans.offers.map(offer => {
            const lp = projectLeagueApps(career.overall, offer.club.tier, offer.club.name, 0, { league: offer.club.league, year: nextSeasonYear(career) });
            return (
              <div key={offer.club.name} className="bg-card border border-border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate flex items-center gap-1"><FlagImg name={offer.club.country} size={16} />{offer.club.name}</div>
                    <div className="text-xs text-muted-foreground">{loanLeagueLine(offer.club, career)}season long loan</div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className="font-bold text-foreground">about {lp.min} to {lp.max}</div>
                    <div className="text-muted-foreground">league games</div>
                  </div>
                </div>
                <OfferCupRoute career={career} club={offer.club} />
                <Button onClick={() => onAcceptLoan(offer)} className="w-full h-9 text-sm bg-sky-500 hover:bg-sky-400 text-black">
                  Go on loan 🛫
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Round 257, his ask: "make it that if u play poorly enough. A team
          just drops u from the squad and ur a free agent or they list for
          transfers or loans." The club's verdict, with the facts it was
          built from printed underneath it, so a release can always be
          traced back to the season card that caused it. */}
      {situation.type === "frozen_out" && (
        <div className="space-y-3">
          <div className="bg-red-500/10 border-2 border-red-500/40 rounded-xl p-4 space-y-2">
            <div className="text-center space-y-1">
              <div className="text-3xl">{situation.mode === "released" ? "📄" : situation.mode === "loan_listed" ? "🛫" : "📤"}</div>
              <h3 className="text-base font-black">
                {situation.mode === "released"
                  ? `${career.currentClub} have released you`
                  : situation.mode === "loan_listed"
                    ? `${career.currentClub} want you out on loan`
                    : `${career.currentClub} have transfer listed you`}
              </h3>
              <p className="text-xs text-muted-foreground">
                {situation.mode === "released"
                  ? "Contract torn up. You are a free agent and the phone is quieter than it was."
                  : situation.mode === "loan_listed"
                    ? "You are not in the plans. Go and play somewhere, then we will talk."
                    : "You can stay. You will not play."}
              </p>
            </div>
            <div className="bg-background/40 rounded-lg p-2.5 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">What they said</div>
              {reasons.length === 0 && <p className="text-xs text-muted-foreground">No reasons were recorded in this save.</p>}
              {reasons.map((r, i) => (
                <div key={i} className="text-[11px] flex gap-1.5">
                  <span className="text-red-400 shrink-0">▪</span>
                  <span>{r}</span>
                </div>
              ))}
              {/* Round 263: the squad line, when we have the real squad for
                  that club and season. DISPLAY ONLY and deliberately kept out
                  of seasonStrikes, because that list decides the verdict and
                  a fourth entry in it would move the trigger rate that Round
                  257 measured and tuned. This just puts a name to the wall he
                  was up against. */}
              {(() => {
                const year = career.seasons[career.seasons.length - 1]?.year;
                if (!year) return null;
                const chart = depthChart(career.currentClub, year, career.position, career.overall, career.playerName);
                if (!chart || chart.ahead === 0) return null;
                return (
                  <div className="text-[11px] flex gap-1.5">
                    <span className="text-red-400 shrink-0">▪</span>
                    <span>
                      You were {ordinalPlace(chart.ahead + 1)} of {chart.men.length} {GROUP_LABEL[chart.group]} at {chart.club}
                      {chart.aheadOfMe ? `, behind ${chart.aheadOfMe.name}` : ""}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {(!Array.isArray(situation.offers) || listedOffers.length !== situation.offers.length) && (
            <p className="text-sm text-muted-foreground">Some offer details are missing from this save.</p>
          )}
          {listedOffers.map(offer => (
            offer.isLoan ? (
              <div key={offer.club.name} className="bg-card border border-border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate flex items-center gap-1"><FlagImg name={offer.club.country} size={16} />{offer.club.name}</div>
                    <div className="text-xs text-muted-foreground">{loanLeagueLine(offer.club, career)}season long loan</div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className="font-bold text-foreground">about {projectLeagueApps(career.overall, offer.club.tier, offer.club.name, 0, { league: offer.club.league, year: nextSeasonYear(career) }).min} to {projectLeagueApps(career.overall, offer.club.tier, offer.club.name, 0, { league: offer.club.league, year: nextSeasonYear(career) }).max}</div>
                    <div className="text-muted-foreground">league games</div>
                  </div>
                </div>
                <OfferCupRoute career={career} club={offer.club} />
                <Button onClick={() => onAcceptLoan(offer)} className="w-full h-9 text-sm bg-sky-500 hover:bg-sky-400 text-black">
                  Go on loan 🛫
                </Button>
              </div>
            ) : (
              <OfferCard
                key={offer.club.name}
                offer={offer}
                career={career}
                onAccept={() => onAcceptOffer(offer)}
              />
            )
          ))}

          {situation.mode === 'released' && !listedOffers.length && (
            <div className="space-y-2 rounded-xl border p-3 text-sm">
              <p>There is no saved contract you can sign. Check Career saves for an earlier season or an exported copy.</p>
              <Button className="min-h-11" onClick={onOpenSaves}>Open Career saves</Button>
            </div>
          )}
          {situation.mode !== 'released' && Array.isArray(situation.offers) && situation.offers.length === 0 && (
            <div className="bg-card border border-border rounded-xl p-4 text-center">
              <p className="text-sm">Nobody has come in for you. You are staying whether the club likes it or not.</p>
            </div>
          )}

          {situation.mode !== "released" && (
            <Button variant="outline" onClick={onStay} className="w-full h-9 text-sm">
              Refuse to leave {career.currentClub} 🧊
            </Button>
          )}
          {situation.mode !== "released" && (
            <p className="text-[11px] text-muted-foreground text-center">
              Staying means a season of reserve football: a quarter of the minutes, eight league games at the very most.
            </p>
          )}
        </div>
      )}

      {/* Situation: No Interest */}
      {situation.type === "no_interest" && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <p className="text-sm text-center">No clubs have made an offer. Your club wants to keep you.</p>
          <div className="flex gap-2">
            <Button onClick={onStay} className="min-h-11 h-auto flex-1 whitespace-normal px-2 text-sm bg-emerald-600 hover:bg-emerald-500 text-black">
              Stay and fight for place 💪
            </Button>
            <Button data-request-transfer variant="outline" onClick={onRequestTransfer} className="min-h-11 h-auto flex-1 whitespace-normal px-2 text-sm">
              {hasRepairOffer ? "Request transfer with guarantee" : "Request transfer 📤"}
            </Button>
          </div>
        </div>
      )}

      {/* Situation: One Offer */}
      {situation.type === "one_offer" && (
        <div className="space-y-3">
          <OfferCard offer={situation.offer} onAccept={() => onAcceptOffer(situation.offer)} career={career} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={onStay} className="min-w-0 min-h-11 h-auto whitespace-normal px-2 py-2 text-sm">
              Reject & Stay
            </Button>
            <Button data-request-transfer variant="outline" onClick={onRequestTransfer} className="min-w-0 min-h-11 h-auto whitespace-normal px-2 py-2 text-sm">
              {hasRepairOffer ? "Reject and request with guarantee" : "Reject & Request Transfer 📤"}
            </Button>
          </div>
        </div>
      )}

      {/* Situation: Bidding War */}
      {situation.type === "bidding_war" && (
        <div className="space-y-3">
          <section aria-labelledby="bidding-war-comparison" className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
            <h4 id="bidding-war-comparison" className="text-sm font-bold">Compare contract offers</h4>
            <ul className="grid grid-cols-2 gap-2">
              {[situation.offerA, situation.offerB].map(offer => {
                const { signedWage, years, season } = buildSoccerOfferReview(career, offer);
                const seasonsThere = career.seasons.filter(row => row.type === "playing" && row.club === offer.club.name).length;
                const { min, max } = projectLeagueApps(career.overall, offer.club.tier, offer.club.name, seasonsThere, { league: offer.club.league, year: season });
                return (
                  <li key={offer.club.name} className="min-w-0 space-y-1 rounded-lg bg-background/70 p-2 text-xs [overflow-wrap:anywhere]">
                    <h5 className="font-bold">{offer.club.name}</h5>
                    <p>{moneyLine(`€${signedWage}/wk`)} · {years} {years === 1 ? "year" : "years"}</p>
                    <p className="text-muted-foreground">{min} to {max} league games</p>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-muted-foreground">Estimated league games next season. {rateNote()}</p>
          </section>
          <OfferCard offer={situation.offerA} onAccept={() => onAcceptOffer(situation.offerA)} career={career} />
          <OfferCard offer={situation.offerB} onAccept={() => onAcceptOffer(situation.offerB)} career={career} />
          <Button variant="outline" onClick={onStay} className="w-full h-9 text-sm">
            Stay at {career.currentClub}
          </Button>
        </div>
      )}

      {/* Situation: Dream Club */}
      {situation.type === "dream_club" && (
        <div className="space-y-3">
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-center">
            <span className="text-sm font-bold">⭐ Dream Club Interest!</span>
            <p className="text-xs text-muted-foreground mt-1">A top club wants you, but they're offering below market value</p>
          </div>
          <OfferCard offer={situation.offer} onAccept={() => onAcceptOffer(situation.offer)} career={career} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={onStay} className="min-w-0 min-h-11 h-auto whitespace-normal px-2 py-2 text-sm">
              Stay at your club
            </Button>
            <Button data-request-transfer variant="outline" onClick={onRequestTransfer} className="min-w-0 min-h-11 h-auto whitespace-normal px-2 py-2 text-sm">
              {hasRepairOffer ? "Request with guarantee" : "Wait for better offer 🔍"}
            </Button>
          </div>
        </div>
      )}

      {/* Situation: Contract Expiry */}
      {situation.type === "contract_expiry" && (
        <div className="space-y-3">
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-center">
            <span className="text-sm font-bold">⚠️ Contract Expiring!</span>
            <p className="text-xs text-muted-foreground mt-1">You can sign an extension or leave on a free transfer</p>
          </div>
          <div className="rounded-xl border border-border bg-muted/20 p-3 text-sm">
            <p data-contract-extension-wage className="font-bold">Your club offers {formatWage(extension.weeklyWage)}{extension.contractYears !== null ? ` for ${extension.contractYears} year${extension.contractYears === 1 ? "" : "s"}` : ""}.</p>
            <p className="mt-1 text-xs text-muted-foreground">{extension.rationale}{uncutWage !== career.weeklyWage ? " Quoted on your full wage, without the 10% loyalty cut." : ""}</p>
          </div>
          <Button onClick={onSignExtension} className="w-full h-9 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-black">
            Sign Extension with {career.currentClub} 📝
          </Button>
          {situation.offers.map((offer) => (
            <OfferCard key={offer.club.name} offer={offer} onAccept={() => onAcceptOffer(offer)} career={career} />
          ))}
        </div>
      )}

      {/* Situation: Request Result */}
      {situation.type === "request_result" && situation.offer && (
        <div className="space-y-3">
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-center">
            <span className="text-sm font-bold">📩 A club has responded to your transfer request!</span>
          </div>
          <OfferCard offer={situation.offer} onAccept={() => onAcceptOffer(situation.offer)} career={career} />
          <Button data-transfer-brief-stay variant="outline" onClick={onStay} className="min-h-11 h-auto w-full whitespace-normal text-sm">
            Changed my mind, stay at {career.currentClub}
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─── Random Event Card ─── */
function RandomEventCard({ career, event: saved, remaining, onChoice }: { career: CareerState; event: RandomEvent; remaining: number; onChoice: (idx: number) => void }) {
  if (goldenBootDealClosed(career, saved.id)) {
    return (
      <section className="rounded-xl border bg-card p-5 text-center space-y-3" aria-label="Closed offer">
        <h3 className="font-black text-lg">The season’s over</h3>
        <p className="text-sm text-muted-foreground">That Golden Boot offer has expired. Your goals and match results stay as they were.</p>
        <button type="button" className="w-full rounded-xl py-3 bg-primary text-primary-foreground font-bold"
          onClick={() => onChoice(0)}>Continue</button>
      </section>
    );
  }
  const event = isNationalDecision(saved.id) ? nationalDecision(career, saved) ?? closedPassport : saved;
  const categoryColors: Record<string, string> = {
    positive: "border-emerald-500/40 bg-emerald-500/5",
    negative: "border-red-500/40 bg-red-500/5",
    international: "border-blue-500/40 bg-blue-500/5",
    life: "border-purple-500/40 bg-purple-500/5",
  };
  const categoryLabels: Record<string, string> = {
    positive: "⚡ Positive Event",
    negative: "⚠️ Challenge",
    international: "🌍 International",
    life: "🏠 Life Event",
  };
  return (
    <div className={`rounded-xl border-2 p-5 space-y-4 animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-500 ${categoryColors[event.category] || "border-border bg-card"}`}>
      <div className="text-center space-y-2">
        <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
          {categoryLabels[event.category]} · {remaining} event{remaining !== 1 ? "s" : ""} remaining
        </span>
        <div className="text-4xl">{event.emoji}</div>
        <h3 className="text-lg font-black">{event.title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{money(event.description)}</p>
        {event.id >= 300 && event.id < 340 && (
          <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-600 dark:text-amber-300">
            Heat {career.corruptionHeat ?? 0}/100. Hidden cash adds 6 heat each season it remains.
            At 70 you risk a raid. At 90 a trial and prison can cost two seasons.
            Declare hidden cash in Finances to keep 45% or block new offers there.
          </p>
        )}
      </div>
      <div className="space-y-2">
        {event.choices.map((choice, idx) => (
          <button
            key={idx}
            onClick={() => onChoice(idx)}
            className={`w-full rounded-xl p-3 text-left transition-all hover:scale-[1.02] active:scale-[0.98] border border-border/50 ${choice.color} text-white`}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{choice.emoji}</span>
              <span className="font-bold text-sm">{choice.label}</span>
            </div>
            <div className="text-[11px] mt-1 opacity-80 ml-8">{moneyLine(soccerEventChoiceConsequence(career, event.id, idx, choice.consequence))}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── International Debut Screen ─── */
/* Round 985: the call-up lands as a moment. The flag and the heading slam,
   the call-up line and the nation, age and OVR row rise, the last line ticks
   in, each on the kit's stagger. Only the first time the career steps onto
   this card (careerMoments.ts); a reload or a second mount draws it still.
   Every value is the save's own, final from its first frame. The last line
   used to promise a morale boost the call-up never applied (the engine's
   debut path sets the debut year and nothing else), so it says only what is
   true. The Continue button is never animated, so it can always be pressed. */
export function InternationalDebutCard({ career, onDismiss }: { career: CareerState; onDismiss: () => void }) {
  const m = useCareerMoment(debutMomentKey(career));
  const firstCapAfterCall = career.intStats.caps > 0 && career.intStats.debutYear != null
    && previousSeniorCall(career, career.intStats.debutYear) !== undefined;
  const fx = (cls: string) => (m.fresh ? ` ${cls}` : "");
  const at = (i: number) => beatStyle(m, revealDelay(i, 0.1, 0.2));
  /* A slam starts at 1.6 times its size, so it goes on a content wide child and
     its row clips across: a full width block scaled up would push past a
     phone's edge and widen the page for a moment. */
  return (
    <div ref={m.ref} className="rounded-xl border-2 border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-transparent p-6 space-y-4 text-center">
      <div className="flex justify-center overflow-x-clip"><span className={`inline-flex${fx("cm-slam")}`} style={at(0)} data-beat="flag"><FlagImg name={career.nationality} size={48} /></span></div>
      <h3 className="text-2xl font-black tracking-tight overflow-x-clip"><span className={`inline-block${fx("cm-slam")}`} style={at(1)} data-beat="heading">INTERNATIONAL DEBUT</span></h3>
      <p className={`text-sm text-muted-foreground${fx("cm-rise")}`} style={at(2)} data-beat="callup">
        {firstCapAfterCall
          ? <>{career.playerName} earned a first cap for <strong><FlagImg name={career.nationality} size={14} showLabel /></strong>!</>
          : <>{career.playerName} has been called up to the <strong><FlagImg name={career.nationality} size={14} showLabel /></strong> national team!</>}
      </p>
      <div className={`flex items-center justify-center gap-3 text-sm${fx("cm-rise")}`} style={at(3)} data-beat="row">
        <span><FlagImg name={career.nationality} size={24} /></span>
        <span className="font-bold">{career.nationality}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">Age {career.age}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">OVR {career.overall}</span>
      </div>
      <div className={`bg-amber-500/10 border border-amber-500/20 rounded-lg p-3${fx("cm-tick-in")}`} style={at(4)} data-beat="journey">
        <p className="text-xs text-amber-300">🎉 Your international journey begins.</p>
      </div>
      <Button onClick={onDismiss} className="w-full h-10 text-sm font-bold bg-amber-600 hover:bg-amber-500 text-black">
        Continue →
      </Button>
    </div>
  );
}

/* ─── World Cup Result Screen ─── */
function WorldCupResultCard({ wc, career, onDismiss, onSpeech }: { wc: WorldCupResult; career: CareerState; onDismiss: () => void; onSpeech: (choice: WorldCupSpeechChoice) => void }) {
  const isWinner = wc.result === "Winner";
  const given = givenSpeechOf(wc);
  const didNotQualify = wc.result === "Did Not Qualify";
  const borderColor = isWinner ? "border-amber-400/60" : didNotQualify ? "border-red-500/40" : "border-blue-500/40";
  const bgGrad = isWinner ? "from-amber-500/15 to-transparent" : didNotQualify ? "from-red-500/10 to-transparent" : "from-blue-500/10 to-transparent";
  return (
    <div className={`relative rounded-xl border-2 ${borderColor} bg-gradient-to-b ${bgGrad} p-5 space-y-4 animate-in fade-in zoom-in-95 duration-500`}>
      {isWinner && <Confetti pieces={70} gold />}
      <div className="text-center space-y-2">
        <div className="text-4xl">{isWinner ? "🏆" : didNotQualify ? "😞" : "🌍"}</div>
        <h3 className="text-xl font-black">{isWinner ? "WORLD CUP WINNER!" : didNotQualify ? "World Cup Qualifiers" : `World Cup ${wc.year}`}</h3>
        <p className="text-sm font-bold flex items-center justify-center gap-1"><FlagImg name={wc.nation} />{wc.nation}: {wc.result}</p>
        {didNotQualify && (
          <p className="text-xs text-muted-foreground">Your nation failed to qualify for the tournament this time.</p>
        )}
      </div>
      {!didNotQualify && (
        <>
          {/* Match results */}
          <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
            {wc.matches.map((m, i) => (
              <div key={i} className="flex items-center justify-between text-xs bg-muted/20 rounded-lg px-3 py-1.5">
                <span className="text-[10px] text-muted-foreground w-12">{m.round}</span>
                <span className={`font-semibold ${m.teamA === wc.nation ? "text-foreground" : "text-muted-foreground"}`}>
                  <FlagImg name={m.teamA} size={16} />{m.teamA}
                </span>
                <span className="font-black text-sm mx-2">{m.scoreA} - {m.scoreB}</span>
                <span className={`font-semibold ${m.teamB === wc.nation ? "text-foreground" : "text-muted-foreground"}`}>
                  {m.teamB} <FlagImg name={m.teamB} size={16} />
                </span>
              </div>
            ))}
          </div>
          {/* Player stats */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { l: "Apps", v: wc.playerApps },
              { l: "Goals", v: wc.playerGoals },
              { l: "Assists", v: wc.playerAssists },
              { l: "Avg Rating", v: wc.playerAvgRating.toFixed(1) },
            ].map(s => (
              <div key={s.l} className="text-center bg-muted/20 rounded-lg p-2">
                <div className="text-lg font-black">{s.v}</div>
                <div className="text-[9px] text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
          {wc.bestPlayer && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-center">
              <span className="text-sm font-bold">🌟 Named Best Player of the Tournament!</span>
            </div>
          )}
          {isWinner && (
            <div className="bg-amber-500/15 border border-amber-400/30 rounded-lg p-3 text-center">
              <span className="text-sm font-bold text-amber-300">🏆 WORLD CUP CHAMPION! Legacy cemented forever.</span>
            </div>
          )}
        </>
      )}
      {/* Round 1023: once given, the speech stays on the card with what it
          really moved, and Continue moves on. */}
      {isWinner && given && <SpokenSpeech speech={given} />}
      {isWinner && !given ? (
        /* Round 834: the buttons come from the shared speech options, the
           same list the tournament card draws. */
        <SpeechChoices prompt="The microphone is yours. The speech:" fadeIn roomy options={SOCCER_WORLD_CUP_SPEECHES} onChoose={onSpeech} />
      ) : (
        <Button onClick={onDismiss} className={`w-full h-10 text-sm font-bold text-black ${isWinner ? "bg-amber-600 hover:bg-amber-500" : "bg-emerald-600 hover:bg-emerald-500"}`}>
          Continue →
        </Button>
      )}
    </div>
  );
}

function careerAwardLabel(name: string) {
  // Keep the key used by existing years and votes. International awards
  // already carry the tournament name.
  return name === "Golden Boot" ? "League Golden Boot" : name;
}

/* ─── International Stats Panel ─── */
function InternationalStatsPanel({ career, onRetire, onReturn }: { career: CareerState; onRetire: () => void; onReturn: () => void }) {
  const is = career.intStats;
  const nationsLeague = career.seasons.map(readNationsLeagueCampaign).filter(campaign => campaign !== undefined);
  const hasHistory = (career.intlHistory ?? []).length > 0 || nationsLeague.length > 0;
  if (!career.internationalCareer && !is.isRetired && is.caps === 0 && !hasHistory) return null;
  const isLegend = is.caps >= 100;
  return (
    <div className={`bg-card border rounded-xl p-4 space-y-3 ${isLegend ? "border-amber-500/30" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <FlagImg name={career.nationality} size={16} /> International Career {isLegend && "⭐ LEGEND"}
        </span>
        {is.isCaptain && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">©️ Captain</span>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          { l: "Caps", v: is.caps },
          { l: "Goals", v: is.goals },
          { l: "Assists", v: is.assists },
        ].map(s => (
          <div key={s.l} className="text-center bg-muted/20 rounded-lg p-2">
            <div className="text-lg font-black">{s.v}</div>
            <div className="text-[9px] text-muted-foreground">{s.l}</div>
          </div>
        ))}
      </div>
      {(is.worldCups > 0 || is.continentals > 0) && (
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-muted-foreground">
          {is.worldCups > 0 && <span>🌍 {is.worldCups} World Cup{is.worldCups === 1 ? "" : "s"}, won {is.worldCupWins}</span>}
          {is.continentals > 0 && <span>🏆 {is.continentals} continental, won {is.continentalWins}</span>}
        </div>
      )}
      {/* Round 124: the summers that went against you are part of the story. */}
      {((is.squadSnubs ?? 0) > 0 || (is.failedQualifications ?? 0) > 0) && (
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] text-muted-foreground">
          {(is.failedQualifications ?? 0) > 0 && <span>😞 Missed out {is.failedQualifications} time{is.failedQualifications === 1 ? "" : "s"} on qualifying</span>}
          {(is.squadSnubs ?? 0) > 0 && <span>📋 Left out of {is.squadSnubs} squad{is.squadSnubs === 1 ? "" : "s"}</span>}
        </div>
      )}
      <LastSummer career={career} />
      <InternationalHistoryTile
        history={career.intlHistory ?? []}
        nation={career.nationality}
        last={career.lastTournament ?? null}
      />
      <NationsLeagueHistory campaigns={nationsLeague} />
      {is.isRetired && <div className="text-[11px] text-muted-foreground italic">Retired from international football</div>}
      <InternationalReturnCard career={career} onReturn={onReturn} />
      {career.internationalCareer && !is.isRetired && (
        <Button variant="outline" onClick={onRetire} className="w-full h-8 text-xs">
          Retire from International Football 🚶
        </Button>
      )}
    </div>
  );
}

/* ─── Rivalry Event Card ─── */
function RivalryEventCard({ event, rival, career, onDismiss }: { event: RivalryEvent; rival: RivalPlayer; career: CareerState; onDismiss: () => void }) {
  return (
    <div className="rounded-xl border-2 border-orange-500/40 bg-gradient-to-b from-orange-500/10 to-transparent p-5 space-y-4">
      <div className="text-center space-y-2">
        <span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">😤 Rivalry Event</span>
        <div className="text-4xl">{event.emoji}</div>
        <h3 className="text-lg font-black">{event.title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{money(event.description)}</p>
      </div>
      <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 text-center">
        <p className="text-xs text-orange-300">⚡ {event.consequence}</p>
      </div>
      <div className="flex items-center justify-between bg-muted/20 rounded-lg p-3">
        <div className="text-center flex-1">
          <div className="text-sm font-bold">{career.playerName}</div>
          <div className="text-2xl font-black text-emerald-400">{career.overall}</div>
        </div>
        <div className="text-lg font-black text-muted-foreground">VS</div>
        <div className="text-center flex-1">
          <div className="text-sm font-bold">{rival.name}</div>
          <div className="text-2xl font-black text-orange-400">{rival.overall}</div>
        </div>
      </div>
      <Button onClick={onDismiss} className="w-full h-10 text-sm font-bold bg-orange-600 hover:bg-orange-500 text-black">
        Continue →
      </Button>
    </div>
  );
}

/* ─── Rival Comparison Panel ─── */
function RivalComparisonPanel({ career }: { career: CareerState }) {
  const rival = career.rival;
  if (!rival) return null;
  const totals = getCareerTotals(career.seasons);
  const rivalSeason = rival.lastSeason;
  const playerSeason = rivalSeason && career.seasons.find(s => s.year === rivalSeason.year);

  const rows = [
    { l: "Overall", p: career.overall, r: rival.overall },
    { l: "Career Goals", p: totals.goals, r: rival.careerGoals },
    { l: "Career Assists", p: totals.assists, r: rival.careerAssists },
    { l: "League Titles", p: totals.leagueTitles, r: rival.leagueTitles },
    { l: "UCL", p: totals.championsLeagues, r: rival.championsLeagues },
    { l: "Ballon d'Or", p: totals.ballonDors, r: rival.ballonDors },
    { l: "Market Value", p: career.marketValue, r: rival.marketValue },
  ];
  
  const playerWins = rows.filter(r => r.p > r.r).length;
  const rivalWins = rows.filter(r => r.r > r.p).length;
  const leader = playerWins > rivalWins ? "player" : playerWins < rivalWins ? "rival" : "tie";

  return (
    <div className={`bg-card border rounded-xl p-4 space-y-3 ${leader === "player" ? "border-emerald-500/30" : leader === "rival" ? "border-orange-500/30" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">😤 Rivalry</span>
        {rival.retired && <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground">Retired</span>}
      </div>
      <div className="flex items-center justify-between text-xs mb-2">
        <span className="font-bold text-emerald-400">{career.playerName}</span>
        <span className="text-muted-foreground">vs</span>
        <span className="font-bold text-orange-400 inline-flex items-center gap-1"><FlagImg name={rival.nationality} size={16} />{rival.name}</span>
      </div>
      <div className="text-[10px] text-center text-muted-foreground mb-1">
        {rival.club} · OVR {rival.overall} · Age {rival.age}
      </div>
      {rivalSeason && playerSeason && (
        <details className="rounded-lg border border-border px-3 py-2 text-xs">
          <summary className="cursor-pointer font-semibold">Compare the {rivalSeason.year}/{String(rivalSeason.year + 1).slice(-2)} season</summary>
          <table className="mt-2 w-full text-center tabular-nums">
            <thead className="text-muted-foreground"><tr><th scope="col" className="text-left">Player</th><th scope="col">Apps</th><th scope="col">Goals</th><th scope="col">Assists</th></tr></thead>
            <tbody>
              <tr><th scope="row" className="py-1 text-left">{career.playerName}</th><td>{playerSeason.apps}</td><td>{playerSeason.goals}</td><td>{playerSeason.assists}</td></tr>
              <tr><th scope="row" className="text-left">{rival.name}</th><td>{rivalSeason.apps}</td><td>{rivalSeason.goals}</td><td>{rivalSeason.assists}</td></tr>
            </tbody>
          </table>
        </details>
      )}
      {rows.map(r => (
        <div key={r.l} className="flex items-center justify-between text-xs">
          <span className={`font-bold w-12 text-right ${r.p > r.r ? "text-emerald-400" : r.p < r.r ? "text-muted-foreground" : "text-foreground"}`}>
            {r.l === "Market Value" ? money(`€${(r.p as number).toFixed(0)}M`) : r.l === "Overall" ? r.p : formatNumber(r.p)}
          </span>
          <span className="text-[10px] text-muted-foreground flex-1 text-center">{r.l}</span>
          <span className={`font-bold w-12 text-left ${r.r > r.p ? "text-orange-400" : r.r < r.p ? "text-muted-foreground" : "text-foreground"}`}>
            {r.l === "Market Value" ? money(`€${(r.r as number).toFixed(0)}M`) : r.l === "Overall" ? r.r : formatNumber(r.r)}
          </span>
        </div>
      ))}
      <div className="text-center mt-2">
        <span className={`text-[11px] font-bold ${leader === "player" ? "text-emerald-400" : leader === "rival" ? "text-orange-400" : "text-muted-foreground"}`}>
          {leader === "player" ? "✅ You're ahead!" : leader === "rival" ? `❌ ${rival.name} leads` : "🤝 Dead even"}
        </span>
      </div>
    </div>
  );
}

/* ─── Rivalry Summary Card (End of Career) ─── */
/* Round 985: the verdict line rises the first time the career lands on it
   (careerMoments.ts), the same rise the debut card's row uses. The hook sits
   above the early return on purpose (React error #310). The card sits low in
   the right column, so the rise waits until the card is in view. */
export function RivalrySummaryCard({ summary, career }: { summary: RivalrySummary; career: CareerState }) {
  const m = useCareerMoment(rivalryMomentKey(career));
  const rival = career.rival;
  if (!rival) return null;
  const winnerColor = summary.overallWinner === "player" ? "border-emerald-500/50 from-emerald-500/10" : summary.overallWinner === "rival" ? "border-orange-500/50 from-orange-500/10" : "border-amber-500/50 from-amber-500/10";

  return (
    <div ref={m.ref} className={`rounded-xl border-2 ${winnerColor} bg-gradient-to-b to-transparent p-5 space-y-4`}>
      <div className="text-center space-y-2">
        <div className="text-4xl">{summary.overallWinner === "player" ? "👑" : summary.overallWinner === "rival" ? "😔" : "🤝"}</div>
        <h3 className={`text-xl font-black${m.fresh ? " cm-rise" : ""}`} style={beatStyle(m, revealDelay(0, 0.1))} data-beat="verdict">
          {summary.overallWinner === "player" ? "RIVALRY WON!" : summary.overallWinner === "rival" ? "RIVALRY LOST" : "RIVALRY TIED"}
        </h3>
        <p className="text-sm text-muted-foreground">{career.playerName} vs {rival.name}: Career Rivalry</p>
      </div>
      <div className="space-y-1.5">
        {summary.categories.map(c => (
          <div key={c.label} className="flex items-center justify-between text-xs bg-muted/20 rounded-lg px-3 py-1.5">
            <span className={`font-bold w-14 text-right ${c.winner === "player" ? "text-emerald-400" : "text-muted-foreground"}`}>{formatNumber(c.playerVal)}</span>
            <span className="text-[10px] text-muted-foreground flex-1 text-center">{c.label}</span>
            <span className={`font-bold w-14 text-left ${c.winner === "rival" ? "text-orange-400" : "text-muted-foreground"}`}>{formatNumber(c.rivalVal)}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-6 text-sm font-bold">
        <span className="text-emerald-400">{summary.playerWins} Won</span>
        <span className="text-muted-foreground">{summary.categories.length - summary.playerWins - summary.rivalWins} Tied</span>
        <span className="text-orange-400">{summary.rivalWins} Won</span>
      </div>
      <div className={`text-center text-xs ${summary.legacyBonus > 0 ? "text-emerald-400" : summary.legacyBonus < 0 ? "text-red-400" : "text-muted-foreground"}`}>
        Legacy bonus: {summary.legacyBonus > 0 ? "+" : ""}{summary.legacyBonus} points
      </div>
    </div>
  );
}

/* ─── Financial & Lifestyle Panel ─── */
/* ─── Round 262: your place in the squad ───
   Sign for Arsenal and the question that decides your whole season is who is
   ahead of you. The game used to answer it with a projected number of games
   and no names. Round 262 answered it with a card on this page, for the real
   squads only. Since Round 1115 the answer is the Squad tile
   (src/components/soccer-career/SquadTile.tsx): every club and every year,
   and it always says whether the squad is real, shown by role, or invented.
   The offer line and the verdict line on this page still read the real squads only,
   so they print nothing where there is no checked squad. */
/** 1st, 2nd, 3rd, 11th. Used by the verdict screen's squad line. */
function ordinalPlace(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suf = teen ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${suf}`;
}

function FinancialPanel({ career, onCurrencyChange, onAgentChange, onCareerPatch }: { career: CareerState; onCareerPatch?: (fn: (prev: CareerState) => CareerState) => void; onCurrencyChange?: () => void; onAgentChange?: (agentId: string) => void }) {
  const quote = disclosureQuote(career);
  const lifestyleEmoji: Record<string, string> = {
    "Humble": "🏚️", "Comfortable": "🏡", "Wealthy": "🏰", "Superstar": "✨", "Untouchable": "👑",
  };
  const lifestyleColor: Record<string, string> = {
    "Humble": "text-muted-foreground", "Comfortable": "text-blue-400", "Wealthy": "text-emerald-400", "Superstar": "text-amber-400", "Untouchable": "text-yellow-300",
  };
  const nwColor = career.netWorth >= 50 ? "text-yellow-300" : career.netWorth >= 10 ? "text-emerald-400" : career.netWorth >= 1 ? "text-blue-400" : career.netWorth < 0 ? "text-red-400" : "text-muted-foreground";

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">💰 Finances & Lifestyle</span>
      {/* Round 1330: retired, the grid has three tiles (no wage), so three
          columns from sm up and, on a phone, Followers takes the whole row
          rather than sitting alone beside an empty cell. */}
      <div className={`grid grid-cols-2 ${career.phase === "retired" ? "sm:grid-cols-3" : "sm:grid-cols-4"} gap-3`}>
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className={`text-lg font-black ${nwColor}`}>{formatNetWorth(career.netWorth)}</div>
          <div className="text-[9px] text-muted-foreground">Net Worth</div>
        </div>
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className={`text-sm font-black ${lifestyleColor[career.lifestyleLevel]}`}>
            {lifestyleEmoji[career.lifestyleLevel]} {career.lifestyleLevel}
          </div>
          <div className="text-[9px] text-muted-foreground">Lifestyle</div>
        </div>
        <div className={`text-center bg-muted/20 rounded-lg p-2 ${career.phase === "retired" ? "col-span-2 sm:col-span-1" : ""}`}>
          <div className="text-lg font-black text-blue-400">
            {formatFollowers(career.socialMediaFollowers)}
          </div>
          <div className="text-[9px] text-muted-foreground">📱 Followers</div>
        </div>
        {/* Round 1330: a retired man earns no wage, so the retired screen shows none. */}
        {career.phase !== "retired" && (
        <div className="text-center bg-muted/20 rounded-lg p-2">
          <div className="text-lg font-black text-emerald-400">{formatWage(career.weeklyWage)}</div>
          <div className="text-[9px] text-muted-foreground">Weekly Wage</div>
        </div>
        )}
      </div>

      {/* Round 258: the currency picker, and the line that keeps it honest.
          Every figure on this page is converted from the euro the engine
          actually stores, at published central bank rates for one stated day,
          so the note under it says which day rather than pretending to be
          live. Choosing euro removes the note because nothing is converted. */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] text-muted-foreground">Show money in</span>
        <select
          aria-label="Display currency"
          value={getCurrency().code}
          onChange={e => { setCurrency(e.target.value); onCurrencyChange?.(); }}
          className="bg-muted/30 border border-border rounded-md text-[10px] px-1.5 py-0.5 text-foreground"
        >
          {CURRENCIES.map(c => (
            <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>
          ))}
        </select>
        {rateNote() && <span className="text-[10px] text-muted-foreground">{rateNote()}</span>}
      </div>

      {/* Financial details row */}
      <div className="flex items-center gap-3 text-[10px] text-muted-foreground flex-wrap">
        {(career.totalAssetValue || 0) > 0 && <span>🏠 Assets: {money(`€${(career.totalAssetValue || 0).toFixed(1)}M`)}</span>}
        {career.sponsorshipIncome > 0 && <span>🤝 Sponsor: {money(`€${career.sponsorshipIncome.toFixed(1)}M`)}/yr</span>}
        {career.lifestyleCostPerYear > 0 && <span>💸 Costs: {money(`€${career.lifestyleCostPerYear.toFixed(1)}M`)}/yr</span>}
        {career.agentFeesPaid > 0 && <span>🕴️ Agent fees: {money(`€${career.agentFeesPaid.toFixed(1)}M`)} total</span>}
        {career.activeSponsorship && (() => {
          const tier = SPONSORSHIP_TIERS.find(t => t.tier === career.activeSponsorship);
          return tier ? <span className="text-blue-400">{tier.emoji} {tier.name}: {money(`€${tier.income}M`)}/yr</span> : null;
        })()}
      </div>

      {/* Properties & Investments */}
      {(career.properties.length > 0 || career.investments.length > 0) && (
        <div className="flex items-center gap-2 text-[10px] flex-wrap">
          {career.properties.map((p, i) => (
            <span key={`p${i}`} className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400">🏠 {p}</span>
          ))}
          {career.investments.map((inv, i) => (
            <span key={`i${i}`} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">📈 {inv}</span>
          ))}
        </div>
      )}

      {/* Family Status */}
      {(career.family.isMarried || career.family.isDivorced || career.family.children > 0) && (
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          {career.family.isMarried && <span className="text-pink-400">💍 Married</span>}
          {career.family.isDivorced && <span className="text-red-400">💔 Divorced</span>}
          {career.family.children > 0 && <span>👶 {career.family.children} child{career.family.children > 1 ? "ren" : ""}</span>}
        </div>
      )}

      {/* Persona & Agent (Round 49) */}
      {(career.personality || career.agentId) && (
        <div className="flex items-center gap-2 text-[10px] flex-wrap">
          {(() => {
            const p = getPersonalityDef(career.personality);
            return p ? (
              <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400" title={p.perk}>
                {p.emoji} {p.name}
              </span>
            ) : null;
          })()}
          {(() => {
            const a = getAgentDef(career.agentId);
            if (!a) return null;
            return a.id === "self" ? (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400" title={a.blurb}>🤝 Self-represented</span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400" title={a.blurb}>
                {a.emoji} Agent: {a.name}
              </span>
            );
          })()}
        </div>
      )}

      {onAgentChange && <AgentReviewCard career={career} onChange={onAgentChange} />}

      {/* Popularity & Morale bars */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-14">Morale</span>
          <div className="flex-1 h-1.5 rounded-full bg-muted/40 overflow-hidden">
            <div className={`h-full rounded-full transition-all ${career.morale >= 60 ? 'bg-emerald-500' : career.morale >= 30 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${career.morale}%` }} />
          </div>
          <span className="text-[10px] font-bold w-6 text-right">{career.morale}</span>
        </div>
        {/* Round 1523: what this season's morale is worth on the pitch, the same step the engine plays; not before a
            season a ban (one more to serve after this press) or a prison term skips */}
        {career.phase === "playing" && !career.retired && !(career.matchFixBanned > 1) && !career.prisonSeasons && (
          <p className="text-[10px] text-muted-foreground pl-16" data-morale-line>{soccerMoraleLine(career.morale)}</p>
        )}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-14">Popularity</span>
          <div className="flex-1 h-1.5 rounded-full bg-muted/40 overflow-hidden">
            <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${career.popularity}%` }} />
          </div>
          <span className="text-[10px] font-bold w-6 text-right">{career.popularity}</span>
        </div>
      </div>

      {/* Round 54: the heat meter. Only appears once you have something to hide. */}
      {((career.corruptionHeat ?? 0) > 0 || (career.dirtyMoney ?? 0) > 0) && (() => {
        const h = career.corruptionHeat ?? 0;
        const band = heatLabel(h);
        return (
          <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-2.5 space-y-1.5 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">🕶️ Heat {h}/100</span>
              <span className={`text-[10px] font-black ${band.tone}`}>{band.label}</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${h >= 70 ? "bg-red-500" : h >= 40 ? "bg-orange-500" : "bg-amber-500"}`}
                style={{ width: `${h}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground leading-snug">{band.blurb}</p>
            {(career.dirtyMoney ?? 0) > 0 && (
              <p className="text-[10px] text-red-400 font-bold">
                💼 {formatNetWorth(career.dirtyMoney ?? 0)} hidden. Any balance left adds 6 heat each season.
              </p>
            )}
            <p className="text-xs">
              At 70 heat a raid can take half your hidden cash and 20% of positive net worth.
              At 90 a conviction can take all hidden cash, 30% of positive net worth and two seasons.
            </p>
            {quote && onCareerPatch && (
              <div className="space-y-1">
                <p className="text-xs">
                  {(career.dirtyMoney ?? 0) > 0
                    ? `Declare everything and keep ${formatNetWorth(quote.keep)} after 55% tax.`
                    : `Settle the investigation for ${formatNetWorth(quote.fee)} (5% of positive net worth).`}
                  {" "}Heat falls to {quote.heatAfter}.
                </p>
                <Button size="sm" variant="outline" onClick={() => onCareerPatch(prev => prev === career ? discloseOffFieldIncome(prev) : prev)}>
                  {(career.dirtyMoney ?? 0) > 0 ? "Declare hidden cash" : "Settle investigation"}
                </Button>
              </div>
            )}
          </div>
        );
      })()}
      {career.phase === "playing" && onCareerPatch && (
        <label className="flex items-start gap-2 cursor-pointer text-xs">
          <input type="checkbox" className="mt-0.5" checked={declinesShadyOffers(career)}
            onChange={e => {
              const decline = e.currentTarget.checked;
              onCareerPatch(prev => prev === career ? setShadyOfferFilter(prev, decline) : prev);
            }} />
          <span>Have my agent decline new shady offers
            <span className="block text-muted-foreground">Previous deals can still have consequences.</span>
          </span>
        </label>
      )}
    </div>
  );
}

/* ─── Ballon d'Or Ceremony Screen ───
   Round 834: the card is the shared awards night card (AwardsNightCard), bound
   with the Ballon d'Or's copy and a soccer row: flag, position and club, points,
   goals and honours. The headline still lands after the countdown (Round 530).
   The winner's speech had no buttons here from Round 54 until Round 834: now
   a win offers the speeches this save may give, one pick, and the card shows
   what it did before Continue. */
function BallonDorCeremonyCard({ bdor, career, onDismiss, onSpeech, onReveal }: { bdor: BallonDorResult; career: CareerState; onDismiss: () => void; onSpeech: (choice: BdorSpeechChoice) => void; onReveal?: () => void }) {
  const copy = SOCCER_BALLON_DOR.copy;
  return (
    <AwardsNightCard
      key={bdor.year}
      night={bdor}
      resultDetail={<BallonVoteReview night={bdor} season={career.seasons.find(row => row.year === bdor.year)} />}
      reveal={{ complete: !!bdor.revealed || !!bdor.speech, onComplete: () => onReveal?.() }}
      confetti={false}
      award={SOCCER_BALLON_DOR.award}
      copy={{ ...copy, winnerLine: moved => money(copy.winnerLine(moved)) }}
      portrait={career.appearance
        ? won => <PlayerAvatar appearance={career.appearance!} clubColor={career.currentClubColor} size={won ? 88 : 64} animate />
        : undefined}
      badge={n => <FlagImg name={n.nationality} size={14} />}
      detail={n => `${n.position} · ${n.club}`}
      score={n => `${n.points}pts`}
      scoreDetail={n => <span className="block max-w-28">
        {`${n.goals}G${n.assists === undefined ? "" : ` · ${n.assists}A`}${n.trophies.length > 0 ? ` · ${n.trophies.join(", ")}` : ""}`}
        {n.performance && Number.isFinite(n.performance.rating) && Number.isInteger(n.performance.apps) && <span className="block">{n.performance.rating.toFixed(1)} avg · {n.performance.apps} apps
          {n.performance.cleanSheets !== undefined && <span className="block">{n.performance.cleanSheets} clean sheets</span>}
        </span>}
      </span>}
      onDismiss={onDismiss}
      speech={{
        open: bdorSpeechOpen(career),
        prompt: "The golden ball is yours. The speech:",
        options: availableSpeeches(SOCCER_BDOR_SPEECHES, career),
        onChoose: id => onSpeech(id as BdorSpeechChoice),
      }}
    />
  );
}

/* ─── Retirement Ceremony Card ─── */
function BallonRecordNote({ legacy }: { legacy: LegacyResult }) {
  if (!legacy.breakdown.some(b => b.label.startsWith("Ballon d'Or record ("))) return null;
  return <p className="text-xs text-muted-foreground">
    15 Ballon d'Or wins guarantee 90. Each win after that adds two to your minimum, up to 100.
  </p>;
}

function RetirementCeremonyCard({ career, clubs, totals, onPostRetirement, onCoachingStart }: { career: CareerState; clubs: ClubData[]; totals: ReturnType<typeof getCareerTotals>; onPostRetirement: (c: PostRetirementChoice, ownerClub?: string) => void; onCoachingStart?: (quote: CoachingStartQuote) => void }) {
  /* Round 1524: the club list opens in place of the four doors */
  const [buying, setBuying] = useState(false);
  const [coaching, setCoaching] = useState(false);
  const coachingButton = useRef<HTMLButtonElement>(null);
  const backFromCoaching = () => {
    setCoaching(false);
    requestAnimationFrame(() => coachingButton.current?.focus({ preventScroll: true }));
  };
  const legacy = career.legacy!;
  const reason = retirementReason(career);
  const tierColors: Record<LegacyTier, string> = { "GOAT": "text-amber-400", "LEGEND": "text-purple-400", "GREAT": "text-emerald-400", "SOLID PRO": "text-blue-400", "JOURNEYMAN": "text-muted-foreground" };
  const tierEmoji: Record<LegacyTier, string> = { "GOAT": "🐐", "LEGEND": "🏛️", "GREAT": "⭐", "SOLID PRO": "💪", "JOURNEYMAN": "🎒" };
  
  // All clubs played for
  const clubHistory = career.seasons.filter(s => s.type === "playing").reduce<string[]>((acc, s) => {
    if (!acc.includes(s.club)) acc.push(s.club);
    return acc;
  }, []);
  /* Round 530: one clock for the whole ceremony. The six grid cells tick in,
     then the clubs and the money rise, then the tier slams. Every number is
     its final from the frame it appears (Round 147). */
  const at = (i: number) => revealDelay(i);

  if (coaching) return <Suspense fallback={<CoachingStartWait onBack={backFromCoaching} />}><CoachingStartChooser career={career} clubs={clubs} onStart={onCoachingStart} onBack={backFromCoaching} /></Suspense>;
  return (
    <div className="relative rounded-xl border-2 border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-transparent p-5 space-y-4">
      {(legacy.tier === "GOAT" || legacy.tier === "LEGEND") && <Confetti pieces={60} gold />}
      <div className="text-center space-y-2">
        {career.appearance ? (
          <div className="flex justify-center">
            <div className="rounded-xl overflow-hidden border-2 border-amber-400/50 bg-muted/20">
              <PlayerAvatar appearance={career.appearance} clubColor={career.currentClubColor} size={96} />
            </div>
          </div>
        ) : (
          <div className="text-5xl">👋</div>
        )}
        <h3 className="text-xl font-black tracking-tight">RETIREMENT</h3>
        <p className="text-sm text-muted-foreground flex items-center justify-center gap-1"><FlagImg name={career.nationality} />{career.playerName} retires at age {career.age}</p>
        {/* Round 1519: the reason, in plain words, so an ending is never a mystery. */}
        {reason && <p data-retirement-reason className="text-xs text-muted-foreground">{reason}</p>}
      </div>

      {/* Career summary grid */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { l: "Apps", v: totals.apps }, { l: "Goals", v: totals.goals }, { l: "Assists", v: totals.assists },
          { l: "Trophies", v: totals.leagueTitles + totals.domesticCups + totals.championsLeagues + totals.worldCups + totals.continentalCups + totals.nationsLeagues + totals.clubCups + totals.clubWorldCups + totals.communityShields + totals.germanSupercups },
          { l: "Ballon d'Or", v: totals.ballonDors }, { l: "Int'l Caps", v: career.intStats.caps },
        ].map((s, i) => (
          <div key={s.l} className="cm-tick-in bg-muted/20 rounded-lg p-2" style={{ animationDelay: at(i) }}>
            <div className="text-lg font-black">{formatNumber(s.v)}</div>
            <div className="text-[9px] text-muted-foreground">{s.l}</div>
          </div>
        ))}
      </div>

      {/* Clubs played for */}
      <div className="cm-rise text-center" style={{ animationDelay: at(6) }}>
        <div className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Clubs</div>
        <div className="flex flex-wrap justify-center gap-1">
          {clubHistory.map(c => (
            <span key={c} className="text-[10px] px-2 py-0.5 rounded-full bg-muted/30 text-foreground">{c}</span>
          ))}
        </div>
      </div>

      {/* Financial summary */}
      <div className="cm-rise grid grid-cols-2 gap-2 text-center text-xs" style={{ animationDelay: at(7) }}>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="font-black text-emerald-400">{formatNetWorth(career.netWorth)}</div>
          <div className="text-[9px] text-muted-foreground">Net Worth</div>
        </div>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="font-black">{formatFollowers(career.socialMediaFollowers)}</div>
          <div className="text-[9px] text-muted-foreground">Followers</div>
        </div>
      </div>

      {/* Legacy score */}
      <div className="cm-slam text-center space-y-1 py-2" style={{ animationDelay: at(8) }}>
        <div className="text-3xl">{tierEmoji[legacy.tier]}</div>
        <div className={`text-2xl font-black ${tierColors[legacy.tier]}`}>{legacy.tier}</div>
        <div className="text-4xl font-black tabular-nums">{legacy.score}<span className="text-lg text-muted-foreground">/100</span></div>
        <BallonRecordNote legacy={legacy} />
      </div>

      {/* Post-retirement choices */}
      {buying ? (
        <Suspense fallback={<OwnerSaleWait onBack={() => setBuying(false)} />}><OwnerClubSale career={career} clubs={clubs} onBuy={name => onPostRetirement("owner", name)} onBack={() => setBuying(false)} /></Suspense>
      ) : (
      <div className="space-y-2">
        <div className="text-xs text-center text-muted-foreground font-bold uppercase">What's Next?</div>
        <Button onClick={() => onPostRetirement("retire")} className="w-full h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-black">
          🏖️ Retire and Enjoy Life
        </Button>
        <Button onClick={() => onPostRetirement("manager")} variant="outline" className="w-full h-11 text-sm font-bold">
          📋 Become a Manager
        </Button>
        {coachingStartChoices(career, clubs).length > 0 && (
          <Button ref={coachingButton} onClick={() => setCoaching(true)} variant="outline" className="w-full min-h-11 h-auto py-3 text-sm font-bold whitespace-normal">Use coaching coursework</Button>
        )}
        <Button onClick={() => onPostRetirement("agent")} variant="outline" className="w-full h-11 text-sm font-bold">Become a Player Agent</Button>
        <Button onClick={() => onPostRetirement("pundit")} variant="outline" className="w-full h-11 text-sm font-bold">
          🎙️ Become a TV Pundit
        </Button>
        {career.netWorth >= 200 && (
          <Button onClick={() => setBuying(true)} variant="outline" className="w-full h-11 text-sm font-bold">
            🏟️ Buy a Football Club ({formatNetWorth(career.netWorth)} net worth)
          </Button>
        )}
      </div>
      )}
    </div>
  );
}

/* ─── Post-Retirement Card (unused since choices are in ceremony, but kept for direct phase) ─── */
function PostRetirementCard({ career, clubs, onChoice, onCoachingStart }: { career: CareerState; clubs: ClubData[]; onChoice: (c: PostRetirementChoice, ownerClub?: string) => void; onCoachingStart?: (quote: CoachingStartQuote) => void }) {
  /* Round 1524: the club list, as on the ceremony */
  const [buying, setBuying] = useState(false);
  const [coaching, setCoaching] = useState(false);
  const coachingButton = useRef<HTMLButtonElement>(null);
  const backFromCoaching = () => {
    setCoaching(false);
    requestAnimationFrame(() => coachingButton.current?.focus({ preventScroll: true }));
  };
  if (coaching) return <Suspense fallback={<CoachingStartWait onBack={backFromCoaching} />}><CoachingStartChooser career={career} clubs={clubs} onStart={onCoachingStart} onBack={backFromCoaching} /></Suspense>;
  if (buying) {
    return (
      <div className="rounded-xl border border-border p-5">
        <Suspense fallback={<OwnerSaleWait onBack={() => setBuying(false)} />}><OwnerClubSale career={career} clubs={clubs} onBuy={name => onChoice("owner", name)} onBack={() => setBuying(false)} /></Suspense>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-border p-5 space-y-3 text-center">
      <h3 className="text-lg font-black">What's Next?</h3>
      <Button onClick={() => onChoice("retire")} className="w-full h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-black">🏖️ Retire and Enjoy Life</Button>
      <Button onClick={() => onChoice("manager")} variant="outline" className="w-full h-11 text-sm font-bold">📋 Become a Manager</Button>
      {coachingStartChoices(career, clubs).length > 0 && (
        <Button ref={coachingButton} onClick={() => setCoaching(true)} variant="outline" className="w-full min-h-11 h-auto py-3 text-sm font-bold whitespace-normal">Use coaching coursework</Button>
      )}
      <Button onClick={() => onChoice("agent")} variant="outline" className="w-full h-11 text-sm font-bold">Become a Player Agent</Button>
      <Button onClick={() => onChoice("pundit")} variant="outline" className="w-full h-11 text-sm font-bold">🎙️ Become a TV Pundit</Button>
      {career.netWorth >= 200 && (
        <Button onClick={() => setBuying(true)} variant="outline" className="w-full h-11 text-sm font-bold">🏟️ Buy a Football Club</Button>
      )}
    </div>
  );
}

/* ─── Manager Panel ─── */
function ManagerPanel({ manager, career, clubs, onAdvance, onEnd, onAcceptOffer, onReviewModeChange, onResolveJob }: { manager: ManagerState; career: CareerState; clubs: ClubData[]; onAdvance: () => void; onEnd: () => void; onAcceptOffer?: (i: number) => void; onReviewModeChange?: (enabled: boolean) => void; onResolveJob?: (quote: ManagerJobQuote, choice: ManagerJobChoice) => void }) {
  const review = readManagerJobReview(career, clubs);
  const [rules, setRules] = useState(false);
  const rulesTrigger = useRef<HTMLButtonElement>(null);
  const closeRules = () => { setRules(false); rulesTrigger.current?.focus({ preventScroll: true }); };
  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="text-center space-y-1">
        <h3 className="text-lg font-black">📋 Manager Career</h3>
        <p className="text-xs text-muted-foreground">Managing {manager.club} (Tier {manager.clubTier}) · Season {manager.season}</p>
      </div>
      {!manager.unemployed && <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button className="min-h-11 flex-1 rounded-lg border border-border p-2 text-xs font-bold" aria-pressed={!!review?.enabled} disabled={!!review?.pending || !onReviewModeChange} onClick={() => onReviewModeChange?.(!review?.enabled)}>Review job moves</button>
          <button className="min-h-11 min-w-11 rounded-lg border border-border p-2 text-xs" ref={rulesTrigger} aria-label="Job move rules" onClick={() => setRules(true)}>?</button>
        </div>
        <p className="text-[11px] text-muted-foreground">{review?.enabled ? "On: choose whether to take an earned job move." : "Off: earned job moves happen automatically."}</p>
      </div>}
      {(rules || review?.pending) && <Suspense fallback={<div className="space-y-2"><p role="status" className="min-h-11 text-xs">Opening job review...</p>{rules && <button className="min-h-11 w-full rounded-lg border border-border p-2 text-xs" onClick={closeRules}>Back</button>}</div>}>
        <SoccerManagerJobReview career={career} clubs={clubs} help={rules} onBack={closeRules} onResolve={onResolveJob} />
      </Suspense>}

      {/* Round 530: the results, then the final table under them, tick in on
          one clock, top to bottom. Keyed on the season plus index so a new
          season re-runs the stagger and an unrelated re-render does not. */}
      {manager.seasonResults.length > 0 && (
        <div className="space-y-1">
          {manager.seasonResults.slice(-5).map((r, i) => (
            <div key={`${r.year}-${i}`} className="cm-tick-in flex items-center justify-between text-xs bg-muted/20 rounded-lg px-3 py-1.5" style={{ animationDelay: revealDelay(i) }}>
              <span className="text-muted-foreground">S{r.year}</span>
              <span className="font-semibold">{r.club}</span>
              <span className={`text-[10px] ${r.trophy ? "text-amber-400" : "text-muted-foreground"}`}>{r.result}</span>
            </div>
          ))}
        </div>
      )}

      {/* Round 227: the season is a table now, so show it: the leaders plus
          your own row, the W-D-L line, and how the cup run ended. Round 1524:
          the block is DugoutTableBlock, which the owner's panel shows too. */}
      <DugoutTableBlock results={manager.seasonResults} />

      {/* Round 111: out of work, with a feed you had to earn. */}
      {manager.unemployed && (
        /* Round 530: the block shakes once when it lands, and once more for
           each further season out (the key moves with seasonsOut). The offers
           under it rise one at a time. */
        <div key={`out-${manager.seasonsOut ?? 0}`} className="cm-loss-shake rounded-xl border-2 border-amber-500/50 bg-amber-500/5 p-3 space-y-2">
          <div className="text-center">
            <div className="text-2xl">📪</div>
            <h4 className="text-sm font-black">OUT OF WORK</h4>
            <p className="text-[11px] text-muted-foreground">
              {(manager.seasonsOut ?? 0) === 0 ? 'Just sacked' : `${manager.seasonsOut} season${manager.seasonsOut === 1 ? '' : 's'} without a club`}
            </p>
          </div>
          {manager.offerNote && (
            <p className="text-[11px] text-center text-muted-foreground italic">{manager.offerNote}</p>
          )}
          {(manager.offers ?? []).map((o, i) => (
            <button
              key={`${o.club}-${i}`}
              onClick={() => onAcceptOffer?.(i)}
              className="cm-rise w-full text-left rounded-lg border border-border bg-card hover:border-primary p-2.5 transition-all"
              style={{ animationDelay: revealDelay(i) }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black truncate">{o.club}</span>
                <span className="text-[9px] text-muted-foreground shrink-0">Tier {o.tier}{(() => {
                  /* Round 1037: the league the club is in the season the job starts */
                  const line = leagueSeasonLine({ name: o.club, league: o.league }, managerNextSeasonYear(career));
                  return line ? ` · ${line}` : "";
                })()}</span>
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{o.brief}</div>
              <div className="text-[10px] text-amber-400/90 mt-0.5">{o.reason}</div>
            </button>
          ))}
          {(manager.offers ?? []).length === 0 && (
            <p className="text-[10px] text-center text-muted-foreground">
              Sit out another season and see who comes calling. It gets harder every year you wait.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="font-black">{manager.trophies}</div>
          <div className="text-[9px] text-muted-foreground">Trophies</div>
        </div>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="font-black">{manager.promotions}</div>
          <div className="text-[9px] text-muted-foreground">Promotions</div>
        </div>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="font-black">{manager.managingNationalTeam ? "Yes" : "No"}</div>
          <div className="text-[9px] text-muted-foreground">Nat'l Team</div>
        </div>
      </div>
    </div>
  );
}

/* ─── Legacy Card (shown on final retirement screen) ─── */
/* Round 985: the end of a career is a moment. The first time the career
   lands here (careerMoments.ts) the tier emoji and the tier slam, the score
   and the name rise, then the breakdown rows and the four stat tiles tick in
   on the kit's stagger. The score is its final value from its first frame
   (Round 147: no number ever rolls). Gold confetti only for GOAT and LEGEND,
   the rule the retirement ceremony already keeps. A reload or a second mount
   draws the card still. The hook sits above the early return (error #310).
   The card mounts at the foot of the retired screen, below the fold, so the
   beats wait until it is in view (careerMoments.ts) rather than play to
   nobody. The slams sit on content wide children inside rows that clip
   across, so the 1.6 times start never widens a phone's page; the confetti is
   the LAST child, because as the first it would take the space-y gap and push
   the header down the moment it appears (Round 926 found the same). */
export function LegacyCard({ career, totals, onShare }: { career: CareerState; totals: ReturnType<typeof getCareerTotals>; onShare: () => void }) {
  const m = useCareerMoment(legacyMomentKey(career));
  if (!career.legacy) return null;
  const legacy = career.legacy;
  const fx = (cls: string) => (m.fresh ? ` ${cls}` : "");
  const at = (i: number) => beatStyle(m, revealDelay(i, 0.1, 0.16));
  const tierColors: Record<LegacyTier, string> = { "GOAT": "text-amber-400", "LEGEND": "text-purple-400", "GREAT": "text-emerald-400", "SOLID PRO": "text-blue-400", "JOURNEYMAN": "text-muted-foreground" };
  const tierEmoji: Record<LegacyTier, string> = { "GOAT": "🐐", "LEGEND": "🏛️", "GREAT": "⭐", "SOLID PRO": "💪", "JOURNEYMAN": "🎒" };
  const tierBorder: Record<LegacyTier, string> = { "GOAT": "border-amber-400/50", "LEGEND": "border-purple-400/40", "GREAT": "border-emerald-400/40", "SOLID PRO": "border-blue-400/30", "JOURNEYMAN": "border-border" };

  const totalTrophies = totals.leagueTitles + totals.domesticCups + totals.championsLeagues + totals.worldCups + totals.continentalCups + totals.nationsLeagues + totals.clubCups + totals.clubWorldCups + totals.communityShields + totals.germanSupercups;
  const rows = legacy.breakdown.filter(b => b.points > 0);
  const deductions = legacy.breakdown.filter(b => b.points < 0);
  const tiles: { value: number; label: string }[] = [
    { value: totals.goals, label: "Goals" },
    { value: totalTrophies, label: "Trophies" },
    { value: totals.ballonDors, label: "Ballon d'Or" },
    { value: career.intStats.caps, label: "Caps" },
  ];
  /* The header takes beats 0 to 3, the rows follow it, the tiles follow the rows. */
  const rowBeat = 4;
  const tileBeat = rowBeat + rows.length;

  return (
    <div ref={m.ref} className={`relative rounded-xl border-2 ${tierBorder[legacy.tier]} bg-card p-5 space-y-4`}>
      <div className="text-center space-y-1">
        <div className="text-4xl overflow-x-clip"><span className={`inline-block${fx("cm-slam")}`} style={at(0)} data-beat="tier-emoji">{tierEmoji[legacy.tier]}</span></div>
        <div className={`text-2xl font-black ${tierColors[legacy.tier]} overflow-x-clip`}><span className={`inline-block${fx("cm-slam")}`} style={at(1)} data-beat="tier">{legacy.tier}</span></div>
        <div className={`text-4xl font-black${fx("cm-rise")}`} style={at(2)} data-beat="score">{legacy.score}<span className="text-base text-muted-foreground">/100</span></div>
        <p className={`text-xs text-muted-foreground flex items-center justify-center gap-1${fx("cm-rise")}`} style={at(3)} data-beat="name"><FlagImg name={career.nationality} size={16} />{career.playerName} · {career.position}</p>
      </div>

      {/* Breakdown */}
      <div className="space-y-1">
        {rows.map((b, i) => (
          <div key={b.label} className={`flex items-center justify-between text-xs${fx("cm-tick-in")}`} style={at(rowBeat + i)} data-beat="row">
            <span className="text-muted-foreground">{b.label}</span>
            <span className="font-bold text-foreground">+{b.points}</span>
          </div>
        ))}
      </div>

      {deductions.map(b => <p className="flex justify-between text-xs text-muted-foreground" key={b.label}>
        <span>{b.label}</span><span className="tabular-nums">{b.points}</span>
      </p>)}
      <BallonRecordNote legacy={legacy} />
      {/* Key stats */}
      <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
        {tiles.map((t, j) => (
          <div key={t.label} className={`bg-muted/20 rounded-lg p-1.5${fx("cm-tick-in")}`} style={at(tileBeat + j)} data-beat="tile">
            <div className="font-black text-sm">{formatNumber(t.value)}</div>
            <div className="text-muted-foreground">{t.label}</div>
          </div>
        ))}
      </div>

      {/* Rival result */}
      {career.rivalrySummary && (
        <div className="text-center text-xs">
          <span className="text-muted-foreground">Rivalry vs {career.rival?.name}: </span>
          <span className={`font-bold ${career.rivalrySummary.overallWinner === "player" ? "text-emerald-400" : career.rivalrySummary.overallWinner === "rival" ? "text-red-400" : "text-amber-400"}`}>
            {career.rivalrySummary.overallWinner === "player" ? "YOU WON" : career.rivalrySummary.overallWinner === "rival" ? "RIVAL WON" : "DRAW"}
          </span>
        </div>
      )}

      {/* Pundit bonus */}
      {career.isPundit && (
        <div className="text-center text-xs text-muted-foreground">
          🎙️ TV Pundit career{legacy.breakdown.some(b => b.label === "TV Pundit") ? " · Legacy +5" : ""}
        </div>
      )}

      {/* Manager results */}
      {career.managerState && career.managerState.seasonResults.length > 0 && (
        <div className="text-center text-xs text-muted-foreground">
          📋 Manager: {career.managerState.trophies} trophies, {career.managerState.promotions} promotions in {career.managerState.season} seasons
        </div>
      )}

      {/* Owner results */}
      {career.ownerState && career.ownerState.seasonResults.length > 0 && (
        <div className="text-center text-xs text-muted-foreground">
          🏟️ Owner: {career.ownerState.trophies} trophies, {career.ownerState.promotions} promotions in {career.ownerState.season} seasons
        </div>
      )}

      <ShareButtons
        score={`${legacy.tier}: ${legacy.score}/100`}
        gameName="Soccer Career"
        gamePath="/soccer-career"
        customText={generateShareText(career)}
      />
      {m.fresh && m.live && (legacy.tier === "GOAT" || legacy.tier === "LEGEND") && <Confetti pieces={60} gold />}
    </div>
  );
}

/* ─── Round 134: the door to the money ───
   What used to sit here was the whole shop: eight tabs, a hundred and ten
   rows, and a scroll a mile long in the middle of the season page. It is a
   phone app now. What is left is one card that tells you what you are worth
   and opens the phone, because the tile rule says a page is a set of doors and
   not a warehouse. */
function MoneyDoor({ career, onOpenPhone }: { career: CareerState; onOpenPhone: () => void }) {
  const bank = bankSummary(career);
  const owned = (career.purchasedItems ?? []).length;
  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">🏠 My Life & Money</span>
        <span className="text-[10px] text-muted-foreground">{owned} things owned</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="text-sm font-black">{formatNetWorth(bank.cash)}</div>
          <div className="text-[9px] text-muted-foreground">in the account</div>
        </div>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="text-sm font-black text-emerald-400">{formatNetWorth(bank.vault)}</div>
          <div className="text-[9px] text-muted-foreground">savings</div>
        </div>
        <div className="bg-muted/20 rounded-lg p-2">
          <div className="text-sm font-black text-blue-400">{formatNetWorth(bank.invested)}</div>
          <div className="text-[9px] text-muted-foreground">invested</div>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenPhone}
        className="w-full flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2.5 text-left active:scale-[0.99] transition-transform"
      >
        <span className="min-w-0">
          <span className="block text-xs font-bold">Open your phone</span>
          <span className="block text-[10px] text-muted-foreground truncate">
            Bank, market, everything you can buy, and the card school
          </span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
      </button>
    </div>
  );
}

/* ─── Moral Dilemma Card ─── */
function MoralDilemmaCard({ career, onChoice, onDismiss }: {
  career: CareerState;
  onChoice: (choiceIndex: number) => void;
  onDismiss: () => void;
}) {
  const dilemma = career.pendingMoralDilemma;

  /* Round 819: no pending dilemma on this screen means the choice is made.
     This used to wait on a local "chosen" flag as well, so a save reloaded
     between the choice and Continue drew nothing at all and could not move. */
  if (!dilemma) {
    /* Round 819 review: say what the choice did, right here. Every option
       writes its outcome as the last line of the season's events, and before
       this a caught fixer or a failed test only showed in the log at the
       bottom of the page. */
    const outcome = career.events.length > 0 ? career.events[career.events.length - 1] : null;
    return (
      <div className="rounded-xl border-2 border-red-500/40 bg-gradient-to-b from-red-500/10 to-transparent p-6 space-y-4">
        <div className="text-center space-y-2">
          <div className="text-3xl">⚠️</div>
          <h3 className="text-lg font-black">Decision Made</h3>
          {outcome
            ? <p data-dilemma-outcome className="text-sm text-foreground/80 leading-relaxed max-w-md mx-auto"><TextWithFlags text={money(outcome)} size={14} /></p>
            : <p className="text-xs text-muted-foreground">The consequences of your choice will unfold...</p>}
        </div>
        <Button onClick={onDismiss} className="w-full h-10 text-sm font-bold bg-red-600 hover:bg-red-500 text-black">
          Continue →
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-red-500/60 bg-gradient-to-b from-red-900/30 via-red-500/5 to-transparent p-6 space-y-5 shadow-[0_0_40px_rgba(239,68,68,0.15)]">
      {/* Warning header */}
      <div className="flex items-center justify-center gap-2">
        <div className="h-px flex-1 bg-red-500/30" />
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-400 px-2">⚠️ MORAL DILEMMA ⚠️</span>
        <div className="h-px flex-1 bg-red-500/30" />
      </div>

      <div className="text-center space-y-3">
        <div className="text-5xl">{dilemma.emoji}</div>
        <h3 className="text-xl font-black tracking-tight text-red-300">{dilemma.title}</h3>
        <p className="text-sm text-foreground/80 leading-relaxed max-w-md mx-auto">{dilemma.description}</p>
      </div>

      <div className="space-y-2.5">
        {dilemma.choices.map((choice, i) => (
          <button
            key={i}
            onClick={() => onChoice(i)}
            className="w-full rounded-xl border-2 border-red-500/20 bg-red-500/5 p-4 text-left hover:bg-red-500/15 hover:border-red-500/40 transition-all active:scale-[0.98] group"
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl shrink-0 mt-0.5">{choice.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-foreground group-hover:text-red-300 transition-colors">{choice.label}</div>
                <div className="text-[11px] text-muted-foreground mt-1">{money(choice.consequence)}</div>
                {choice.risk && (
                  <div className="text-[10px] text-red-400 font-bold mt-1.5 flex items-center gap-1">
                    <span>⚠️</span> {choice.risk}
                  </div>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="text-center text-[9px] text-red-400/60 font-semibold uppercase tracking-wider">
        Your choice will have lasting consequences
      </div>
    </div>
  );
}

/* ─── Social Media Action Card ─── */
function SocialMediaActionCard({ career, onAction, onCoverAthlete, onDismiss }: {
  career: CareerState;
  onAction: (actionId: string) => void;
  onCoverAthlete: (accept: boolean) => void;
  onDismiss: () => void;
}) {
  const hasActed = career.socialMediaActionUsedThisSeason;
  const showCoverAthlete = career.pendingCoverAthleteEvent && hasActed;
  const currentFollowers = career.socialMediaFollowers;
  const activeTier = career.activeSponsorship;
  const activeTierInfo = SPONSORSHIP_TIERS.find(t => t.tier === activeTier);
  const nextTier = SPONSORSHIP_TIERS.find(t => currentFollowers * 1_000_000 < t.minFollowers);

  // Cover athlete special event
  if (showCoverAthlete) {
    return (
      <div className="rounded-xl border-2 border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-transparent p-5 space-y-4">
        <div className="text-center space-y-2">
          <div className="text-5xl">🎮</div>
          <h3 className="text-xl font-black tracking-tight">THE COVER OFFER</h3>
          <p className="text-sm text-amber-300 font-bold">The world's biggest football video game wants YOU on the cover!</p>
          <p className="text-xs text-muted-foreground">With {formatFollowers(currentFollowers)} followers and {career.overall} OVR, you're the perfect choice.</p>
        </div>
        <div className="space-y-2">
          <button
            onClick={() => onCoverAthlete(true)}
            className="w-full rounded-lg border-2 border-amber-500/40 bg-amber-500/15 p-3 text-left hover:bg-amber-500/25 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-amber-300">✅ Accept: Become the Cover Star</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{money(`€${SOCCER_COVER.pay}M payment`)}{` · +${SOCCER_COVER.followers}M followers · Legacy +10`}</div>
              </div>
              <span className="text-lg">🌟</span>
            </div>
          </button>
          <button
            onClick={() => onCoverAthlete(false)}
            className="w-full rounded-lg border border-border bg-muted/20 p-3 text-left hover:bg-muted/40 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-foreground">❌ Decline: Stay Selective</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{`Reputation +${SOCCER_COVER.declineStanding} for being humble`}</div>
              </div>
              <span className="text-lg">🧘</span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  // After action chosen (no cover athlete offer), show continue button
  if (hasActed) {
    return (
      <div className="rounded-xl border border-blue-500/30 bg-gradient-to-b from-blue-500/10 to-transparent p-5 space-y-4">
        <div className="text-center space-y-2">
          <div className="text-3xl">📱</div>
          <h3 className="text-lg font-black">Social Media Update</h3>
          <div className="text-lg font-black text-blue-400">{formatFollowers(currentFollowers)} followers</div>
          {activeTierInfo && (
            <div className="text-xs text-emerald-400 font-bold">{activeTierInfo.emoji} {activeTierInfo.name}: {money(`€${activeTierInfo.income}M`)}/year</div>
          )}
        </div>
        <Button onClick={onDismiss} className="w-full h-10 text-sm font-bold bg-blue-600 hover:bg-blue-500 text-black">
          Continue →
        </Button>
      </div>
    );
  }

  // Show action choices
  return (
    <div className="rounded-xl border border-blue-500/30 bg-gradient-to-b from-blue-500/10 to-transparent p-5 space-y-4">
      <div className="text-center space-y-2">
        <div className="text-3xl">📱</div>
        <h3 className="text-lg font-black">Social Media</h3>
        <p className="text-xs text-muted-foreground">Choose one action this season to manage your online presence</p>
        <div className="text-sm font-black text-blue-400">{formatFollowers(currentFollowers)} followers</div>
        {activeTierInfo && (
          <div className="text-[10px] text-emerald-400 font-semibold">{activeTierInfo.emoji} Active: {activeTierInfo.name} ({money(`€${activeTierInfo.income}M`)}/yr)</div>
        )}
        {nextTier && (
          <div className="text-[10px] text-muted-foreground">Next unlock: {nextTier.emoji} {nextTier.name} at {(nextTier.minFollowers / 1_000_000).toFixed(0)}M followers</div>
        )}
      </div>

      {/* Sponsorship milestones */}
      <div className="flex flex-wrap gap-1 justify-center">
        {SPONSORSHIP_TIERS.map(t => {
          const unlocked = currentFollowers * 1_000_000 >= t.minFollowers;
          return (
            <span key={t.tier} className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${
              unlocked ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20" : "bg-muted/20 text-muted-foreground/50"
            }`}>
              {t.emoji} {(t.minFollowers / 1_000_000).toFixed(0)}M
            </span>
          );
        })}
      </div>

      <div className="space-y-2">
        {SOCIAL_MEDIA_ACTIONS.map(action => (
          <button
            key={action.id}
            onClick={() => onAction(action.id)}
            className="w-full rounded-lg border border-border bg-muted/20 p-3 text-left hover:bg-blue-500/10 hover:border-blue-500/30 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <span>{action.emoji}</span>
                  <span>{action.label}</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{action.description}</div>
                <div className="flex items-center gap-2 mt-1">
                  {action.followerGain[0] > 0 && (
                    <span className="text-[9px] text-blue-400 font-semibold">
                      +{action.followerGain[0] === action.followerGain[1]
                        ? `${(action.followerGain[0] / 1_000_000).toFixed(1)}M`
                        : `${(action.followerGain[0] / 1_000_000).toFixed(1)}-${(action.followerGain[1] / 1_000_000).toFixed(1)}M`
                      } followers
                    </span>
                  )}
                  {action.extraEffect && (
                    <span className={`text-[9px] font-semibold ${action.reputationChange < 0 ? "text-red-400" : "text-amber-400"}`}>
                      ⚡ {action.extraEffect}
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Game Screen ─── */
const SOCCER_VIEW_KEY = "dukb:soccer-career:view";

function GameScreen({ career, clubs, resumeGame, onRecoverDecision, onNextSeason, onPlayShieldKick, onPlayContinentalFinal, onPlayPlayedLeague, playedLeagueDisabled, onAcceptOffer, onDismissSummary, onDismissNewspaper, onStay, onSignExtension, onRequestTransfer, onAcceptLoan, onEventChoice, onDismissDebut, onDismissWorldCup, onWorldCupSpeech, onRetireInternational, onReturnInternational, onDismissRivalryEvent, onDismissBallonDor, onBdorSpeech, onManualRetire, onPostRetirement, onCoachingStart, onAdvanceManager, onManagerReviewModeChange, onManagerJobResolve, onAcceptManagerOffer, onEndManager, onShare, onNewCareer, onOpenSaves, onOpenPhone, onOpenTraining, onSocialMediaAction, onCoverAthlete, onDismissSocialMedia, onMoralDilemmaChoice, onRehabChoice, onDismissMoralDilemma, onDismissAppeal, onAcceptRetirement, onDeclineRetirement, onAnnounceFarewell, onPunditAction, onEndPundit, onAdvanceOwner, onEndOwner, onCurrencyChange, onAgentChange, timelineRef, signedNote, onAcademyFocus, onCareerPatch, arrival }: {
  /** Round 1330: set once per Begin Career ("begin-" and a count), null otherwise; the hub lands on the player card when it changes. */
  arrival?: string | null;
  career: CareerState;
  clubs: ClubData[];
  resumeGame: string;
  /** Round 530: the deal slip under the toast, already scoped to this career object by the page. */
  signedNote?: SignedNote | null;
  onAcademyFocus?: (focus: AcademyFocus | null) => void;
  onRecoverDecision?: () => void;
  /** Round 1047: the Season Centre's moments write through this. */
  onCareerPatch?: (fn: (prev: CareerState) => CareerState) => void;
  onNextSeason: () => void;
  onPlayShieldKick: () => void;
  onPlayContinentalFinal: () => void;
  onPlayPlayedLeague: () => void;
  playedLeagueDisabled: boolean;
  onAcceptOffer: (offer: ContractOffer) => void;
  onDismissSummary: () => void;
  onDismissNewspaper: () => void;
  onStay: () => void;
  onSignExtension: () => void;
  onRequestTransfer: () => void;
  onAcceptLoan: (offer: ContractOffer) => void;
  onEventChoice: (choiceIndex: number) => void;
  onDismissDebut: () => void;
  onDismissWorldCup: () => void;
  onWorldCupSpeech: (choice: WorldCupSpeechChoice) => void;
  onRetireInternational: () => void;
  onReturnInternational: () => void;
  onDismissRivalryEvent: () => void;
  onDismissBallonDor: () => void;
  onBdorSpeech: (choice: BdorSpeechChoice) => void;
  onManualRetire: () => void;
  onPostRetirement: (choice: PostRetirementChoice, ownerClub?: string) => void;
  onCoachingStart: (quote: CoachingStartQuote) => void;
  onAdvanceManager: () => void;
  onManagerReviewModeChange: (enabled: boolean) => void;
  onManagerJobResolve: (quote: ManagerJobQuote, choice: ManagerJobChoice) => void;
  onAcceptManagerOffer: (i: number) => void;
  onEndManager: () => void;
  onShare: () => void;
  onNewCareer: () => void;
  onOpenSaves: () => void;
  onOpenTraining: (origin: HTMLButtonElement) => void;
  onOpenPhone: () => void;
  onSocialMediaAction: (actionId: string) => void;
  onCoverAthlete: (accept: boolean) => void;
  onDismissSocialMedia: () => void;
  onMoralDilemmaChoice: (choiceIndex: number) => void;
  onRehabChoice: (choiceIndex: number) => void;
  onDismissMoralDilemma: () => void;
  onDismissAppeal: () => void;
  onAcceptRetirement: () => void;
  onDeclineRetirement: () => void;
  onAnnounceFarewell: () => void;
  onPunditAction: (action: PunditAction) => void;
  onEndPundit: () => void;
  onAdvanceOwner: () => void;
  onEndOwner: () => void;
  /* Round 258: bumping this re-renders every money figure on the page
     after the currency picker changes. */
  onCurrencyChange?: () => void;
  onAgentChange: (agentId: string) => void;
  timelineRef: React.RefObject<HTMLDivElement>;
}) {
  const [classicView, setClassicView] = useState(() => {
    try { return localStorage.getItem(SOCCER_VIEW_KEY) === "classic"; }
    catch { return false; }
  });
  const chooseView = (classic: boolean) => {
    setClassicView(classic);
    try { localStorage.setItem(SOCCER_VIEW_KEY, classic ? "classic" : "dashboard"); }
    catch { /* The current page still works when preferences cannot be saved. */ }
  };
  const planningRef = useRef<HTMLHeadingElement>(null);
  const isOverview = career.phase === "youth" || career.phase === "playing" || career.phase === "retired";
  const classic = classicView && isOverview;
  const jumpTo = (target: HTMLElement | null) => {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  };
  const visibleCareer = careerBeforeBallonDorReveal(career);
  const seasonGoals = useMemo(() => career.seasons.map(row => recordedClubGoals({ lastUCLResult: career.lastUCLResult }, row)), [career.seasons, career.lastUCLResult]);
  const totals = getCareerTotals(visibleCareer.seasons.map((row, index) => ({ ...row, goals: seasonGoals[index] })));
  const shieldWinningYears = new Set(communityShieldWinningSeasons(visibleCareer.seasons).map(row => row.year));
  const germanWinningYears = new Set(germanSupercupWinningSeasons(visibleCareer.seasons).map(row => row.year));
  // Round 61: the owner's no scroll rule. Every overlay (event, newspaper,
  // season summary, transfer window, ceremony) pulls itself into view when it
  // appears, instead of rendering below the fold on a phone.
  const revealRef = useRevealScroll<HTMLDivElement>(
    `${career.phase}:${career.pendingEvents[0]?.id ?? ''}:${career.seasons.length}`,
  );
  const setTransferNoticeTarget = useContext(SoccerTransferNoticeTarget);
  const currentSeason = visibleCareer.seasons[visibleCareer.seasons.length - 1];
  const missingDecision = emptyDecision(career);
  const remainingContracts = career.phase === 'transfer_window' ? offersInIncompleteWindow(career.transferSituation) : null;
  const academyReport = career.phase === "contract_offer" || career.phase === "youth" && career.academyStartAge === 13
    ? savedAcademyReport(career) : null;
  const youthInternationals = <YouthInternationals career={career} onPlay={onCareerPatch ? () => onCareerPatch(playYouthInternational) : undefined} />;

  const statBars = getPositionStatBars(career.position, career);

  const [showRetireConfirm, setShowRetireConfirm] = useState(false);
  // Round 974: the career story, every season kept, opened from Latest Events
  const [storyOpen, setStoryOpen] = useState(false);
  const [programmeOpen, setProgrammeOpen] = useState(false);
  // Round 1011: every season's rating and the overall it was played at
  const [overallOpen, setOverallOpen] = useState(false);
  const skillRating = calcOverall(career, career.position);
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const [derbyHistoryOpen, setDerbyHistoryOpen] = useState(false);
  const [trophyCategory, setTrophyCategory] = useState<TrophyCategory | null>(null);
  /* Round 1045: the Season Centre. centreFor is the row count when 📺 was
     pressed, so the overlay opens on exactly the row that press added;
     watchRow is a season opened from the summary card. Page state only. */
  const [centreFor, setCentreFor] = useState<number | null>(null);
  const playedDivision = careerPlayedDivision(career, clubs);
  const nextLeagueYear = (career.seasons.at(-1)?.year ?? 2024) + 1;
  const premier = playedDivision === 'Premier League' && nextLeagueYear >= 2026;
  const playedLeaguePreferred = !!playedDivision && career.preferPlayedLeague === true;
  const [watchRow, setWatchRow] = useState<SeasonRecord | null>(null);
  /* Round 1046: the list of seasons he can watch again, opened from Latest Events */
  const [replaysOpen, setReplaysOpen] = useState(false);
  const centreOpener = useRef<HTMLElement | null>(null);
  const centreReturnAction = useRef<HTMLButtonElement>(null);
  const returnCentreFocus = useRef(false);
  const onWeekByWeek = () => { const at = career.seasons.length; onNextSeason(); setCentreFor(at); };
  /* Round 1046: where he stopped watching a season is kept in this browser only, never in the save. The Resume chip
     (and the rule for whose season a kept place is) loads only when a place is kept at all: one storage read here. */
  const [Chip, setChip] = useState<typeof import("@/components/soccer-career/SeasonResumeChip").default | null>(null);
  const [chipAt, setChipAt] = useState(0);
  const peekResume = () => {
    setChipAt(n => n + 1);
    try {
      if (localStorage.getItem(`seasonCentre:v1:${resumeGame}`)) import("@/components/soccer-career/SeasonResumeChip").then(m => setChip(() => m.default), () => undefined);
    } catch { /* storage refused: no chip */ }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(peekResume, []);
  const closeCentre = () => { returnCentreFocus.current = true; setCentreFor(null); setWatchRow(null); setReplaysOpen(false); peekResume(); };
  useLayoutEffect(() => {
    if (!returnCentreFocus.current || centreFor !== null || watchRow !== null || replaysOpen) return;
    returnCentreFocus.current = false;
    const target = centreOpener.current?.isConnected ? centreOpener.current : centreReturnAction.current;
    centreOpener.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }, [centreFor, watchRow, replaysOpen]);
  useEffect(() => {
    /* a press that opened nothing (a ban year) is forgotten at the next
       season start, and a new career never inherits it */
    if (centreFor === null) return;
    const n = career.seasons.length;
    const added = n === centreFor + 1 ? career.seasons[centreFor] : null;
    if (added && added.type === "playing" && added.apps === 0 && !hasRepresentedShield(added) && !hasRepresentedGermanSupercup(added)) {
      /* Without an appearance or a saved opener for his club, there is nothing to watch. */
      setCentreFor(null);
      toast("📺 Nothing to watch week by week: you didn't play a game this season.", PAGE_TOAST);
      return;
    }
    if (n > centreFor + 1 || n < centreFor || (career.phase === "playing" && n > centreFor)) setCentreFor(null);
  }, [centreFor, career.seasons.length, career.phase]);
  // Round 131: the whole attribute tree on its own screen with a back button
  const [attrsOpen, setAttrsOpen] = useState(false);
  /* Release BS fix: no pundit_season here. The bar's Next Season runs handleNextSeason, which plays
     only youth and playing years, so in a pundit season it was a green button that did nothing (the
     10-28 reports). The three pundit actions in the panel are what move his year on. */
  const showActionButton = career.phase === "youth" || career.phase === "playing" || career.phase === "manager_season" || career.phase === "owner_season";
  const actionBarFloats = showActionButton || career.phase === "retired";
  // Coming back out of the attributes screen lands at the top of the career page.
  const screenRef = useRevealScroll<HTMLDivElement>(attrsOpen ? "attrs" : "career");
  /* Round 1330: Begin Career lands on the player card, once, before the first paint. */
  const playerCardRef = useArrivalTop<HTMLDivElement>(arrival ?? null);

  /* Tile rule: the whole attribute tree takes over the screen with a back
     button rather than stacking two dozen more bars under the six. */
  if (attrsOpen) {
    return <CentreMountBoundary what="attributes" onClose={() => setAttrsOpen(false)}>
      <Suspense fallback={
        <div ref={screenRef} className="max-w-xl mx-auto space-y-3 pb-20">
          <Button variant="ghost" size="sm" onClick={() => setAttrsOpen(false)} className="h-8 px-2 text-muted-foreground">← Back</Button>
          <p role="status" className="text-sm text-muted-foreground">Opening attributes...</p>
        </div>
      }>
        <AttributesScreen career={career} onBack={() => setAttrsOpen(false)} familyColors={FAMILY_COLORS} />
      </Suspense>
    </CentreMountBoundary>;
  }
  /* Round 1337: while the Ballon d'Or night counts down, Full attributes waits. Opening it
     unmounted the night's card, and the countdown started again from 10th on the way back.
     Held, nothing remounts and nothing is written. */
  const shownPotential = career.growthCurveVersion === 1 && ballonDorAwaitingReveal(career) === null
    ? effectivePotential(career) : career.potential;
  const nightHeld = career.phase === "ballon_dor" && ballonDorAwaitingReveal(career) !== null;

  // Keep one set of controls. In classic view the original club, attributes,
  // totals and trophy sequence comes first. Pending decisions always stay on top.
  const seasonTools = (
    <>
          {career.phase === "playing" && onCareerPatch && (
            <ClubWageReview career={career} onCareer={onCareerPatch} />
          )}

          {/* Round 973: one optional focus for the academy year about to be played. */}
          {(career.phase === "youth" || career.phase === "playing" || career.phase === "retired") && (
            <AcademyInvitations career={career} clubs={clubs} onCareer={onCareerPatch} />
          )}
          {career.phase === "youth" && onAcademyFocus && (
            <AcademyFocusPicker position={career.position} focus={academyFocusOf(career)} onPick={onAcademyFocus} />
          )}
          {career.phase === "youth" && academyReport && <AcademyReportCard report={academyReport} />}
          {career.phase === "youth" && youthInternationals}
          {career.phase === "youth" && career.age >= 16 && onCareerPatch && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={career.academyPlacementBooked === true}
                onChange={event => { const booked = event.currentTarget.checked; onCareerPatch(prev => withFirstTeamTraining(prev, booked)); }} />
              <span className="text-sm font-bold">Train with the first team
                <span className="mt-1 block text-xs font-normal text-muted-foreground">Give up {PLACEMENT_YOUTH_GAMES} academy matchdays. Sign for your academy club and you get up to {PLACEMENT_SENIOR_GAMES} extra league appearances in the coach's plans for your first senior season. You can still sign elsewhere.</span>
              </span>
            </label>
          )}

          {/* Round 262: your place in the squad, above the money because on a
              given season it matters more. Renders only while you are actually
              at a club. Round 1115: the Squad tile, every club and every
              year, and it says whether the squad is real, by role or invented. */}
          {career.phase === "playing" && (
            <SquadTile career={career} clubs={clubs}
              onSetCupFirst={onCareerPatch ? enabled => onCareerPatch(prev => prev === career ? setCupFirstRotation(prev, clubs, enabled) : prev) : undefined} />
          )}
          {career.phase === "playing" && onCareerPatch && <SeasonAmbitionTile career={career} onCareer={onCareerPatch} />}
          {career.phase === "playing" && onCareerPatch && <PreseasonPlanTile career={career} onCareer={onCareerPatch} />}
          {(career.phase === "playing" || career.phase === "retired") && <CareerMentorTile career={career} onCareer={onCareerPatch} />}
          {career.phase === "playing" && <ReducedRolePlanNote career={career} />}
          {career.phase === "playing" && hasFirstTeamPlacement(career) && (
            <p data-academy-first-team-plan className="rounded-xl border border-border bg-card p-3 text-sm">Your first season with {career.currentClub}: the coach has up to {PLACEMENT_SENIOR_GAMES} extra league appearances planned for you. Injuries and suspensions can cost you games.</p>
          )}
          {(career.phase === "playing" || career.phase === "transfer_window" || career.phase === "contract_offer") && onCareerPatch && (
            <button type="button" data-soccer-programme-open onClick={() => setProgrammeOpen(true)} className="min-h-[44px] w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-left">
              <span className="block text-sm font-bold">Your next season</span>
              <span className="block text-xs text-muted-foreground">Roles, contracts, playing time and your comeback</span>
            </button>
          )}
          {validChanceWheel(career.chanceWheel) && !career.chanceWheel.seen && onCareerPatch && (
            <CentreMountBoundary what="chance wheel" onClose={() => onCareerPatch(acknowledgeChanceWheel)}>
              <Suspense fallback={null}>
                <CareerChanceWheel key={`${career.chanceWheel.title}:${career.chanceWheel.roll}`} receipt={career.chanceWheel.title === 'Contract negotiation' ? { ...career.chanceWheel, hit: moneyLine(career.chanceWheel.hit), miss: moneyLine(career.chanceWheel.miss) } : career.chanceWheel} onClose={() => onCareerPatch(acknowledgeChanceWheel)} />
              </Suspense>
            </CentreMountBoundary>
          )}
          {programmeOpen && onCareerPatch && (
            <CentreMountBoundary what="season plans" onClose={() => setProgrammeOpen(false)}>
              <Suspense fallback={<p role="status" className="text-sm">Opening your season plans...</p>}>
                <SoccerCareerProgramme career={career} onChange={next => onCareerPatch(prev => prev === career ? next : prev)} onClose={() => setProgrammeOpen(false)} />
              </Suspense>
            </CentreMountBoundary>
          )}
          {onCareerPatch && <PressRoomTile career={career} onCareer={onCareerPatch} />}

          {/* Financial & Lifestyle Panel */}
          {(career.phase === "youth" && career.age >= 16 || career.phase === "playing" || career.phase === "retired") && (
            <FinancialPanel career={career} onCareerPatch={onCareerPatch} onCurrencyChange={onCurrencyChange} onAgentChange={onAgentChange} />
          )}

          {/* Round 134: My Life used to be a wall of eight tabs and a hundred
              and ten rows sitting in the middle of the season page. His note
              was "all those options that appear on your my life should be on ur
              phone instead", so it is a phone app now, and what is left here is
              a door to it. */}
          {(career.phase === "playing") && (
            <MoneyDoor career={career} onOpenPhone={onOpenPhone} />
          )}
    </>
  );

  return (
    <div ref={screenRef} className="space-y-3 pb-20">
      {/* Round 530: the shared celebration keyframes, mounted once for every
          card on this screen (headlines, ceremonies, the manager table). */}
      <CelebrationStyles />
      {/* Header */}
      {/* Round 330, the mobile depth walk: at 320 the Retire and New Career
          buttons plus the OVR block left the name about 30px, so it rendered
          as one letter, which is Round 257's "Can't even see my name" back
          again at a narrower width. Below 480 the identity now takes its own
          full line and the buttons drop underneath, right aligned; from 480
          up the single row is exactly what it was. */}
      <div ref={playerCardRef} data-career-player-row="" className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 w-full min-[480px]:w-auto min-[480px]:flex-1">
          {/* Round 54: your face, on your career, everywhere */}
          {career.appearance && (
            <div className="shrink-0 rounded-xl overflow-hidden border border-border bg-muted/20">
              <PlayerAvatar appearance={career.appearance} clubColor={career.currentClubColor} size={52} animate />
            </div>
          )}
          <div className="min-w-0 flex-1">
            {/* Round 257, owner report: "Can't even see my name". truncate on
                a flex CONTAINER does nothing for the text inside it, so the
                name was being crushed to two characters by the buttons on
                the right of the same row. The flag holds its size, the name
                takes the rest and truncates properly if it has to.
                Round 1330: the name wraps at every width (at any character,
                for a 40 letter name with no space) and is never cut. It keeps
                the truncate class, whose nowrap whitespace-normal overrides
                (Tailwind emits whitespace after text overflow), because
                simMobileChrome finds the name as span.truncate. */}
            <h1 className="text-xl sm:text-2xl font-black flex items-center gap-2 min-w-0">
              <FlagImg name={career.nationality} size={24} />
              <span className="truncate whitespace-normal [overflow-wrap:anywhere] min-w-0">{career.playerName}</span>
            </h1>
            <p className="text-xs text-muted-foreground">{career.position} · Age {career.age} · <FlagImg name={career.nationality} size={12} showLabel /></p>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {/* Round 159: his note, "the retire and new career buttons on my
              career are way too small". Real buttons now: bordered, readable,
              44px tall on touch, still quiet enough not to fight the OVR.
              Round 1330: h-11, the 44px this promised (h-10 was 40), now
              that this Retire is the only one on the hub.
              Round 1519: the player's Retire only while he still plays; a
              manager, pundit or owner season has its own, and this one sent
              that career back to the player's send off. */}
          {!career.retired && (
            <Button onClick={() => setShowRetireConfirm(true)} variant="outline" className="text-xs font-bold px-3 h-11 border-border text-muted-foreground hover:text-red-400 hover:border-red-400/60">
              🚪 Retire
            </Button>
          )}
          <Button onClick={onNewCareer} variant="outline" className="text-xs font-bold px-3 h-11 border-border text-muted-foreground hover:text-red-400 hover:border-red-400/60">
            🔄 New Career
          </Button>
          <button type="button" aria-expanded={overallOpen} aria-label={`Overall breakdown, ${career.overall} OVR`}
            onClick={() => setOverallOpen(open => !open)}
            className="min-h-11 min-w-11 text-center rounded-lg hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-primary">
            <div className={`text-3xl sm:text-4xl font-black ${career.overall >= 80 ? 'text-green-400' : career.overall >= 65 ? 'text-emerald-400' : career.overall >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
              {career.overall}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest">OVR</div>
            {/* Round 78: show the scouted ceiling so growth toward it reads as progress */}
            {typeof shownPotential === "number" && !career.retired && career.age < 30 && (
              <div className={`text-[10px] font-bold ${potentialTier(shownPotential).color}`}>POT {shownPotential}</div>
            )}
            <span aria-hidden="true" className="block text-xs leading-none text-primary">{overallOpen ? "▴" : "▾"}</span>
          </button>
        </div>
      </div>
      {!overallOpen && skillRating !== career.overall && (
        <button type="button" onClick={() => setOverallOpen(true)}
          className="min-h-11 w-full rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-foreground">
          Saved OVR {career.overall} · Skills give {skillRating} · See why
        </button>
      )}
      {overallOpen && <OverallBreakdown career={career} onTrain={onOpenTraining} />}

      {/* Finances Bar, always visible */}
      {!career.retired && (
        <div className="bg-card/90 backdrop-blur border border-border rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <div className="text-center flex-1">
            <div className={`text-sm sm:text-base font-black ${career.netWorth >= 50 ? "text-yellow-300" : career.netWorth >= 10 ? "text-emerald-400" : career.netWorth >= 1 ? "text-blue-400" : career.netWorth < 0 ? "text-red-400" : "text-muted-foreground"}`}>
              {formatNetWorth(career.netWorth)}
            </div>
            <div className="text-[9px] text-muted-foreground">Net Worth</div>
          </div>
          <div className="w-px h-6 bg-border" />
          <div className="text-center flex-1">
            <div className="text-sm sm:text-base font-black text-emerald-400">{formatWage(career.weeklyWage)}</div>
            <div className="text-[9px] text-muted-foreground">Wage</div>
          </div>
          <div className="w-px h-6 bg-border" />
          <div className="text-center flex-1">
            <div className="text-sm sm:text-base font-black text-blue-400">{money(`€${career.marketValue >= 1 ? career.marketValue.toFixed(0) : career.marketValue.toFixed(1)}M`)}</div>
            <div className="text-[9px] text-muted-foreground">Value</div>
          </div>
        </div>
      )}

      {isOverview && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div role="group" aria-label="Career layout" className="inline-flex rounded-xl border border-border bg-card p-1">
            {(["Dashboard", "Classic"] as const).map(view => {
              const selected = classic === (view === "Classic");
              return <button type="button" key={view} aria-pressed={selected} onClick={() => chooseView(view === "Classic")}
                className={`min-h-10 rounded-lg px-3 font-semibold ${selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                {view}
              </button>;
            })}
          </div>
          <div className="flex flex-wrap gap-1 font-semibold text-primary">
            {classic && <button type="button" className="min-h-11 px-2" onClick={() => jumpTo(planningRef.current)}>Season tools</button>}
            <button type="button" className="min-h-11 px-2" onClick={() => jumpTo(timelineRef.current)}>Timeline</button>
          </div>
        </div>
      )}

      {/* FINAL SEASON BANNER. Release AW fix pass: an announced farewell season has its own card right
          below (it names the year and holds the rules), and announcing is the only thing that sets this
          flag, so the two stacked boxes said one thing twice on every screen of that season and filled a
          320 by 568 phone's first screen. While a plan is held the card speaks alone. */}
      {career.isFinalSeason && !career.retired && !readSoccerFarewell(career) && (
        <div className="bg-amber-500/15 border-2 border-amber-500/40 rounded-xl p-3 text-center animate-pulse">
          <span className="text-sm font-black text-amber-400 uppercase tracking-widest">⚠️ FINAL SEASON</span>
          <p className="text-[10px] text-muted-foreground mt-0.5">This will be your last season as a professional footballer</p>
        </div>
      )}

      {/* Main panels */}
      {canOfferShieldKick(career) && <ShieldKickOffer german={openingKickCompetition(career) === 'german-supercup'} onStart={onPlayShieldKick}
        historical={career.germanSupercupQualification?.status === 'ready' ? career.germanSupercupQualification.historical && career.germanSupercupQualification : undefined}
        league={playedDivision ?? undefined} disabled={playedLeagueDisabled} />}
      <TournamentRoutes career={career} onPatch={onCareerPatch} />
      {canOfferContinentalFinal(career) && <ContinentalFinalOffer onStart={onPlayContinentalFinal} />}
      {playedDivision && !playedLeaguePreferred && <PlayedLeagueOffer league={playedDivision} roundCount={playedMatchdays(playedDivision, nextLeagueYear, career.currentClub)}
        historicalYear={nextLeagueYear < 2026 ? nextLeagueYear : undefined}
        frenchPlayoff={playedDivision === 'Ligue 1' && !!frenchPlayoffVersion(career, nextLeagueYear)}
        dated={playedDivision === 'Ligue 1' ? usesFrenchCalendar(career, nextLeagueYear)
          : playedDivision === 'La Liga' ? usesSpanishCalendar(career, nextLeagueYear)
          : playedDivision === 'Serie A' ? nextLeagueYear < 2026
          : playedDivision === 'Bundesliga' && career.historicalBundesligaCalendar === 1 && hasBundesligaCalendar(nextLeagueYear, career.germanLeagueThrough, career.germanCalendar2022, career.germanCalendar2024, career.germanCalendar2025)}
        disabled={playedLeagueDisabled} showBook={premier && career.playedLeagueBook === PLAYED_PREMIER_BOOK_V1}
        showDepth={premier && isPlayedPremierDepth(career.playedLeagueDepth)}
        showPromotion={playedDivision === 'Championship' || (premier && career.championshipPromotionRules === CHAMPIONSHIP_PROMOTION_2026)}
        showClubEstimates={premier && career.playedPremierStrength === PREMIER_STRENGTH_V1}
        showPreparation={premier && career.playedLeaguePreparation === PLAYED_LEAGUE_PREPARATION && !career.playedLeagueCareer}
        onStart={onPlayPlayedLeague} />}
      {(career.phase === "playing" || (career.phase !== "retirement_suggestion" && readSoccerFarewell(career))) && <FarewellSeasonCard career={career} onAnnounce={onAnnounceFarewell} />}
      <div data-career-panels="" className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3">
        {/* LEFT, Timeline. md:self-start (Release AM): the card ends where its
            list ends, where it used to stretch the full height of the hub beside
            it and stand mostly empty. */}
        <div className="bg-card border border-border rounded-xl overflow-hidden order-2 md:order-1 md:self-start">
          <div className="px-3 py-2 border-b border-border bg-muted/20">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Career Timeline</span>
          </div>

          <div ref={timelineRef} data-career-timeline-list="" role="region" aria-label="Career timeline"
            tabIndex={visibleCareer.seasons.length > 1 ? 0 : -1} className="max-h-[280px] md:max-h-[480px] overflow-y-auto p-2 space-y-0.5 scrollbar-thin">
            {visibleCareer.seasons.map((s, i) => (
              <TimelineEntry key={s.year + s.club} season={s} goals={seasonGoals[i]} position={career.position} isCurrent={i === career.seasons.length - 1} isLast={i === career.seasons.length - 1} shieldWin={shieldWinningYears.has(s.year) && readCommunityShield(s)?.player.title === true} germanSupercupWin={germanWinningYears.has(s.year) && readGermanSupercup(s)?.player.title === true} />
            ))}
          </div>
        </div>

        {/* RIGHT, Stats & Overlays */}
        <div className="space-y-3 order-1 md:order-2">

          <div ref={revealRef} className={classic ? "min-w-0 space-y-3" : undefined}>
          {/* Round 530: the deal slip. Under the toast, inside the reveal area
              so the page does not move, gone with the next action. */}
          {signedNote && career.phase === "playing" && (
            <SignedSlip note={signedNote} />
          )}
          {missingDecision && (
            <div className="space-y-3 rounded-xl border border-border bg-card p-4">
              <h2 className="font-bold">{missingDecision} unavailable</h2>
              <p className="text-sm text-muted-foreground">{career.phase === "contract_offer"
                ? "This save has no first contract offers. Request new offers for the same academy year, then pick a club to start your senior career."
                : career.phase === "red_card_appeal_result"
                  ? "We’ll check the saved appeal draw. If the ruling can’t be verified, your existing suspension stays unchanged and you can continue with the remaining decisions."
                  : "This save has no details for this screen. Continue from the same season or check Career saves for an earlier copy."}</p>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" disabled={!onRecoverDecision || !clubs.length} onClick={onRecoverDecision}>
                  {career.phase === "contract_offer" ? "Request new offers" : "Continue career"}
                </Button>
                <Button className="min-h-11" variant="outline" onClick={onOpenSaves}>Open Career saves</Button>
              </div>
            </div>
          )}

          {/* OVERLAY: Newspaper Articles */}
          {career.phase === "newspaper" && career.pendingNews.length > 0 && (
            <NewspaperCard articles={visibleCareer.pendingNews} seasonKey={career.seasons.length} onContinue={onDismissNewspaper} continueRef={centreReturnAction} />
          )}

          {/* OVERLAY: Season Summary */}
          {career.phase === "season_summary" && career.pendingSummary && (
            <SeasonSummaryCard tournament={career.pendingTournament?.nation === career.nationality ? career.pendingTournament : null}
              season={visibleCareer.pendingSummary!} goals={recordedClubGoals(career, visibleCareer.pendingSummary!)} position={career.position} onContinue={onDismissSummary} continueRef={centreReturnAction} appearance={career.appearance} coachRepair={coachPromiseRepairView(career)} shieldWin={shieldWinningYears.has(visibleCareer.pendingSummary!.year) && readCommunityShield(visibleCareer.pendingSummary)?.player.title === true} germanSupercupWin={germanWinningYears.has(visibleCareer.pendingSummary!.year) && readGermanSupercup(visibleCareer.pendingSummary)?.player.title === true}
              goalMilestone={personalGoalMilestone(career.seasons, career.seasons.find(row => row.year === career.pendingSummary!.year && row.club === career.pendingSummary!.club) ?? career.pendingSummary)}
              leagueOf={finishLeague({ name: career.pendingSummary.club, league: (career.spanishAcademyYear || career.italianAcademyYear || career.frenchAcademyYear) && career.pendingSummary.year < 2026 && career.pendingSummary.club === career.academyClubName
                ? (career.italianAcademyYear ? 'Serie A' : career.frenchAcademyYear ? 'Ligue 1' : 'La Liga') : clubs.find(c => c.name === career.pendingSummary?.club)?.league ?? "" }, career.pendingSummary.year, readLeagueFinish(career.pendingSummary)?.size ?? null)} world={career.phone?.world} familyContext={career} />
          )}

          {/* Round 1045: the season just summed up, match by match. Only a
              season he played: a ban, prison or doping year has nothing to watch. */}
          {career.phase === "season_summary" && career.pendingSummary && career.pendingSummary.type === "playing" && (career.pendingSummary.apps > 0 || hasRepresentedShield(career.pendingSummary) || hasRepresentedGermanSupercup(career.pendingSummary)) && (
            <Button variant="outline" onClick={event => { centreOpener.current = event.currentTarget; setWatchRow(career.pendingSummary); }} className="w-full h-10 text-sm font-semibold" data-watch-week-by-week>
              📺 Watch it week by week
            </Button>
          )}

          {/* OVERLAY: Contract Offers (youth → pro) */}
          {career.phase === "contract_offer" && career.pendingOffers.length > 0 && (
            <div className="space-y-3">
              {academyReport && <AcademyReportCard report={academyReport} />}
              <AcademyInvitations career={career} clubs={clubs} />
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-center">
                <h3 className="text-lg font-black">📩 Contract Offers</h3>
                <p className="text-xs text-muted-foreground mt-1">Choose a club to start your professional career</p>
              </div>
              {career.pendingOffers.map((offer) => (
                <OfferCard key={offer.club.name} offer={offer} onAccept={() => onAcceptOffer(offer)} career={career} />
              ))}
            </div>
          )}

          {/* OVERLAY: Random Events */}
          {career.phase === "random_events" && career.pendingEvents.length > 0 && (
            <RandomEventCard
              career={career}
              event={career.pendingEvents[0]}
              remaining={career.pendingEvents.length}
              onChoice={onEventChoice}
            />
          )}

          {/* OVERLAY: International Debut */}
          {career.phase === "international_debut" && (
            <InternationalDebutCard career={career} onDismiss={onDismissDebut} />
          )}

          {/* OVERLAY: International tournament (Round 124). pendingWorldCup is
              the pre Round 124 shape, still rendered so a save made mid World
              Cup before this round is not left with no way forward. */}
          {career.phase === "world_cup" && career.pendingTournament && (
            <TournamentCard t={career.pendingTournament} onDismiss={onDismissWorldCup} onSpeech={onWorldCupSpeech} />
          )}
          {career.phase === "world_cup" && !career.pendingTournament && career.pendingWorldCup && (
            <WorldCupResultCard wc={career.pendingWorldCup} career={career} onDismiss={onDismissWorldCup} onSpeech={onWorldCupSpeech} />
          )}

          {/* OVERLAY: Rivalry Event */}
          {career.phase === "rivalry_event" && career.pendingRivalryEvent && (
            <RivalryEventCard
              event={career.pendingRivalryEvent}
              rival={career.rival!}
              career={career}
              onDismiss={onDismissRivalryEvent}
            />
           )}

          {/* OVERLAY: Moral Dilemma */}
          {career.phase === "moral_dilemma" && (
            <MoralDilemmaCard
              career={career}
              onChoice={onMoralDilemmaChoice}
              onDismiss={onDismissMoralDilemma}
            />
          )}

          {/* OVERLAY: Rehab choice (Round 253). A serious injury stops the
              season and asks the one question a real footballer gets asked:
              how badly do you want to be back. */}
          {career.phase === "rehab_choice" && career.pendingRehab && (
            <div className="rounded-xl border-2 border-red-500/60 bg-gradient-to-b from-red-500/15 to-transparent p-5 space-y-4">
              <div className="text-center space-y-1">
                <div className="text-5xl">{"\u{1F691}"}</div>
                <h3 className="text-xl font-black tracking-tight">{career.pendingRehab.name.toUpperCase()}</h3>
                <p className="text-sm text-muted-foreground">
                  The scan is back. The club's medical team says {career.pendingRehab.weeks} weeks.
                </p>
                <p className="text-xs text-muted-foreground">How do you want to come back?</p>
              </div>

              <button
                ref={centreReturnAction}
                onClick={() => onRehabChoice(0)}
                className="w-full text-left rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 hover:bg-amber-500/20 transition-colors"
              >
                <div className="font-bold text-sm">{"\u{1F3C3}"} Rush it back</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Back in about {Math.max(2, Math.round(career.pendingRehab.weeks * 0.6))} weeks and into real matches.
                  Roughly half of players who do this break down again, and every shortcut leaves you carrying more risk for good.
                </div>
              </button>

              <button
                onClick={() => onRehabChoice(1)}
                className="w-full text-left rounded-lg border border-border bg-secondary/40 p-3 hover:bg-secondary/70 transition-colors"
              >
                <div className="font-bold text-sm">{"\u{1F3E5}"} Follow the club's plan</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  All {career.pendingRehab.weeks} weeks, no shortcuts. A long layoff takes its toll (Pace -2, Physical -1) but you walk back in whole.
                </div>
              </button>

              {career.pendingRehab.specialistCost !== null && career.netWorth >= career.pendingRehab.specialistCost && (
                <button
                  onClick={() => onRehabChoice(2)}
                  className="w-full text-left rounded-lg border border-emerald-500/50 bg-emerald-500/10 p-3 hover:bg-emerald-500/20 transition-colors"
                >
                  <div className="font-bold text-sm">{"\u{2708}\u{FE0F}"} Pay for the specialist ({"\u{20AC}"}{career.pendingRehab.specialistCost}M)</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    The best surgeon and your own rehab team for the full {career.pendingRehab.weeks} weeks. Costs real money, and you come back closest to yourself (Pace -1 only).
                  </div>
                </button>
              )}
              {career.pendingRehab.specialistCost !== null && career.netWorth < career.pendingRehab.specialistCost && (
                <p className="text-[10px] text-muted-foreground text-center">
                  A specialist abroad would cost {"\u{20AC}"}{career.pendingRehab.specialistCost}M. You cannot cover it.
                </p>
              )}
            </div>
          )}

          {/* OVERLAY: Red Card Appeal Result */}
          {career.phase === "red_card_appeal_result" && !missingDecision && career.pendingAppealResult && (
            <div className="rounded-xl border-2 border-red-500/60 bg-gradient-to-b from-red-500/15 to-transparent p-6 space-y-4 text-center">
              <div className="text-5xl">{career.pendingAppealResult.success ? "✅" : "❌"}</div>
              <h3 className="text-xl font-black tracking-tight">
                {career.pendingAppealResult.success ? "APPEAL SUCCESSFUL" : "APPEAL REJECTED"}
              </h3>
              <div className={`rounded-lg p-4 border ${career.pendingAppealResult.success ? "bg-emerald-500/10 border-emerald-500/30" : "bg-red-500/10 border-red-500/30"}`}>
                <p className="text-sm font-bold">
                  {career.pendingAppealResult.success
                    ? "🎉 Ban Overturned. You are free to play!"
                    : `⚠️ You must serve the ${career.pendingAppealResult.banLength}-match ban.`}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {career.pendingAppealResult.success
                    ? "The disciplinary committee reviewed the footage and decided the red card was unjust. No further action will be taken."
                    : "After reviewing all available evidence, the committee upheld the original decision. The ban remains in effect."}
                </p>
              </div>
              <p className="text-[10px] text-muted-foreground">Result delivered after 3-5 day review period</p>
              <Button onClick={onDismissAppeal} className="w-full h-10 text-sm font-bold">
                Continue →
              </Button>
            </div>
          )}

          {/* OVERLAY: Social Media Action */}
          {career.phase === "social_media_action" && (
            <SocialMediaActionCard
              career={career}
              onAction={onSocialMediaAction}
              onCoverAthlete={onCoverAthlete}
              onDismiss={onDismissSocialMedia}
            />
          )}

          {/* OVERLAY: Retirement Ceremony */}
          {career.phase === "retirement_ceremony" && career.legacy && (
            <RetirementCeremonyCard career={career} clubs={clubs} totals={totals} onPostRetirement={onPostRetirement} onCoachingStart={onCoachingStart} />
          )}

          {/* OVERLAY: Retirement Suggestion */}
          {career.phase === "retirement_suggestion" && (
            <div className="rounded-xl border-2 border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-transparent p-6 space-y-4 text-center">
              <div className="text-5xl">⚠️</div>
              <h3 className="text-xl font-black tracking-tight">YOUR BODY IS SHOWING SIGNS OF WEAR</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                At age {career.age}, your overall has dropped to <strong>{career.overall}</strong> (peak: {career.peakOverall}).
                {career.overall <= 75 ? " Many players retire at this level." : ` That's a ${career.peakOverall - career.overall}-point decline from your prime.`}
                <br/>Consider retirement?
              </p>
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="bg-muted/20 rounded-lg p-2"><div className="font-black text-lg">{career.peakOverall}</div><div className="text-muted-foreground">Peak OVR</div></div>
                <div className="bg-muted/20 rounded-lg p-2"><div className="font-black text-lg text-amber-400">{career.overall}</div><div className="text-muted-foreground">Current OVR</div></div>
              </div>
              <div className="space-y-2">
                <Button onClick={onAcceptRetirement} className="w-full h-11 text-sm font-bold bg-amber-600 hover:bg-amber-500 text-black">
                  👋 Hang Up the Boots: Retire
                </Button>
                <Button onClick={onDeclineRetirement} variant="outline" className="w-full h-11 text-sm font-bold">
                  💪 Not Done Yet: Keep Playing
                </Button>
                <FarewellSeasonCard career={career} onAnnounce={onAnnounceFarewell} />
              </div>
            </div>
          )}

          {/* OVERLAY: Post-Retirement Choice */}
          {career.phase === "post_retirement" && (
            <PostRetirementCard career={career} clubs={clubs} onChoice={onPostRetirement} onCoachingStart={onCoachingStart} />
          )}

          {/* OVERLAY: Manager Season */}
          {career.phase === "manager_season" && career.managerState && (
            <ManagerPanel manager={career.managerState} career={career} clubs={clubs} onAdvance={onAdvanceManager} onEnd={onEndManager} onAcceptOffer={onAcceptManagerOffer} onReviewModeChange={onManagerReviewModeChange} onResolveJob={onManagerJobResolve} />
          )}

          {career.phase === "agent_season" && onCareerPatch && (
            <PlayerAgentPanel career={career} onCareer={onCareerPatch} />
          )}

          {/* OVERLAY: Pundit Season */}
          {career.phase === "pundit_season" && career.punditState && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-black">🎙️ TV Pundit Career</h3>
                <p className="text-xs text-muted-foreground">Season {career.punditState.season} · {formatFollowers(career.socialMediaFollowers)} followers</p>
              </div>
              {career.punditEvents.length > 0 && (
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {career.punditEvents.slice(-4).map((e, i) => (
                    <div key={i} className="text-xs bg-muted/20 rounded-lg px-3 py-1.5">{money(e)}</div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-muted/20 rounded-lg p-2"><div className="font-black">{career.punditState.predictions.filter(p => p.cameTrue).length}</div><div className="text-[9px] text-muted-foreground">Predictions ✓</div></div>
                <div className="bg-muted/20 rounded-lg p-2"><div className="font-black">{career.punditState.controversies}</div><div className="text-[9px] text-muted-foreground">Controversies</div></div>
                {/* Round 644: what the legacy really gets, capped, and nothing
                    for a career that never played a senior season. */}
                <div className="bg-muted/20 rounded-lg p-2" data-testid="pundit-legacy-tile">
                  <div className="font-black">{playedSeniorSeason(career) ? `+${punditLegacyPaid(career)}` : "0"}</div>
                  <div className="text-[9px] text-muted-foreground">
                    {playedSeniorSeason(career) ? `Legacy Bonus (max +${POST_RETIREMENT_BONUS_CAP})` : "No legacy bonus, no senior career"}
                  </div>
                </div>
              </div>
              <div className="text-xs text-center text-muted-foreground font-bold uppercase mt-2">Choose your action this season</div>
              <p className="text-xs text-center text-muted-foreground" data-pundit-next>Pick one to play out this season on TV and move on to the next.</p>
              <div className="space-y-2">
                <Button onClick={() => onPunditAction("praise_player")} variant="outline" className="w-full h-10 text-sm font-bold">⭐ Praise a Rising Star</Button>
                <Button onClick={() => onPunditAction("criticise_manager")} variant="outline" className="w-full h-10 text-sm font-bold">🔥 Criticise a Manager</Button>
                <Button onClick={() => onPunditAction("bold_prediction")} variant="outline" className="w-full h-10 text-sm font-bold">🎯 Make a Bold Prediction</Button>
              </div>
              <Button onClick={onEndPundit} variant="ghost" className="w-full h-8 text-xs text-muted-foreground">🚪 Retire from Punditry</Button>
            </div>
          )}

          {/* OVERLAY: Owner Season */}
          {career.phase === "owner_season" && career.ownerState && (
            <Suspense fallback={<OwnerPanelWait />}><OwnerPanel owner={career.ownerState} onCareer={onCareerPatch} /></Suspense>
          )}
          {career.phase === "ballon_dor" && career.pendingBallonDor && (
            /* Release AQ: the night's headline slams in from 1.6 times its size. On a phone that block is as
               wide as the card, so for a quarter of a second it stuck out past the screen's edge and the page
               grew 37 px wider (the same 34 px came three seconds in before Round 1172 moved the slam to the
               start). This row clips across, the way the debut card's rows already do. It sits here and not
               inside the card so the card's own markup, which simCareerAwardsNight holds to a record, is as
               it was. */
            <div className="overflow-x-clip">
            {career.competitiveAwards && <p className="text-center text-xs text-muted-foreground">Competitive voting · Ranked on points, with no guaranteed places</p>}
            <BallonDorCeremonyCard bdor={career.pendingBallonDor} career={career} onDismiss={onDismissBallonDor} onSpeech={onBdorSpeech} onReveal={() => onCareerPatch?.(revealBallonDorResult)} />
            </div>
          )}

          {career.phase === "ballon_dor" && !career.pendingBallonDor && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <h2 className="font-bold">Ballon d'Or ballot unavailable</h2>
              <p className="text-sm text-muted-foreground">This save is missing the ballot for the ceremony.</p>
              <Button type="button" onClick={onDismissBallonDor} className="min-h-11">Continue career</Button>
            </div>
          )}

          {/* OVERLAY: Transfer Window */}
          {career.phase === "transfer_window" && career.transferSituation && remainingContracts === null && (
            <TransferWindowCard
              situation={career.transferSituation}
              career={career}
              clubs={clubs}
              onCareer={onCareerPatch}
              onOpenSaves={onOpenSaves}
              onAcceptOffer={onAcceptOffer}
              onStay={onStay}
              onSignExtension={onSignExtension}
              onRequestTransfer={onRequestTransfer}
              onAcceptLoan={onAcceptLoan}
            />
          )}

          {remainingContracts !== null && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3">
              <h2 className="font-bold">Transfer details unavailable</h2>
              <p className="text-sm text-muted-foreground">Some transfer details are missing from this save. You can continue with your current club.</p>
              {remainingContracts.map((contract, index) => <OfferCard key={index} offer={contract} career={career} onAccept={() => onAcceptOffer(contract)} />)}
              <Button type="button" onClick={career.transferSituation?.type === "contract_expiry" ? onSignExtension : onStay} className="min-h-11 h-auto whitespace-normal text-left">
                {career.contractYearsLeft <= 0 || career.transferSituation?.type === "contract_expiry" ? "Renew at current club" : "Stay at current club"}
              </Button>
            </div>
          )}
          {/* A fixed backup banner can cover a drill, a speech or the next decision. */}
          {career.phase === "transfer_window"
            ? <div ref={setTransferNoticeTarget} data-transfer-save-notice="" className="empty:hidden" />
            : <div ref={setTransferNoticeTarget} data-career-save-notice="" className="empty:hidden" />}

          {/* Club card */}
          {(career.phase === "youth" || career.phase === "playing" || career.phase === "retired") && (
            <div className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
              <CareerClubBadge large colour={career.currentClubColor} label={career.currentClub.includes("Youth") ? "YA" : career.currentClub.slice(0, 2).toUpperCase()} />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm truncate flex items-center gap-1"><FlagImg name={career.currentClubCountry} size={16} />{career.currentClub}{(career.isClubCaptain ?? false) && <span title="Club captain" className="text-gold shrink-0">©️</span>}</div>
                <div className="text-xs text-muted-foreground">
                  {career.retired ? "Retired" : career.phase === "youth" ? "Youth Academy" : `${clubCardLeague(career, currentSeason.year)}${career.contractYearsLeft}yr left · ${formatWage(career.weeklyWage)} · ${money(`€${career.marketValue >= 1 ? career.marketValue.toFixed(0) : career.marketValue.toFixed(1)}M`)}`}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-black" style={{ color: career.currentClubColor }}>{career.position}</div>
                <div className="text-[10px] text-muted-foreground">{currentSeason.year}/{(currentSeason.year + 1).toString().slice(-2)}</div>
              </div>
            </div>
          )}

          {!classic && seasonTools}

          {/* Stats. Round 131: six family bars on the page and the whole tree
              one tap away on its own screen, because two dozen bars stacked
              here is exactly the endless scroll the tile rule exists to stop. */}
          <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Attributes</span>
            {statBars.map(s => <StatBarGame key={s.l} label={s.l} value={s.v} color={s.c} top={s.top} />)}
            <button
              type="button"
              onClick={() => setAttrsOpen(true)}
              disabled={nightHeld}
              className="w-full mt-1 flex items-center justify-between rounded-lg border border-border bg-muted/20 px-3 py-2 text-left active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="block text-xs font-bold">Full attributes</span>
                <span className="block text-[10px] text-muted-foreground truncate">
                  {nightHeld ? "Opens once the Ballon d'Or result is in" : <>{career.physique?.heightCm ?? 180} cm · {career.physique?.weightKg ?? 76} kg · every number under the six</>}
                </span>
              </span>
              {!nightHeld && <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />}
            </button>
          </div>

          {/* Career totals, position-specific */}
          <CareerStatsCard career={career} totals={totals} onDerbyHistory={() => setDerbyHistoryOpen(true)} />
          {(career.phase === "playing" || career.phase === "retired" || visibleCareer.seasons.some(row => row.type === "playing")) && (
            <CareerRecordsTile career={visibleCareer} />
          )}

          {/* Trophies */}
          <div className="bg-card border border-border rounded-xl p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Trophy Cabinet</span>
            <p className="mt-1 text-[11px] text-muted-foreground">Tap a trophy to see the seasons behind it.</p>
            <div className={`grid grid-cols-3 gap-2 mt-3 ${totals.clubCups > 0 ? "sm:grid-cols-8" : "sm:grid-cols-7"}`}>
              {[
                { emoji: "🏆", l: "Leagues", v: totals.leagueTitles, category: "league" as const },
                { emoji: "🏆", l: cupCabinetLabel(career.seasons), v: totals.domesticCups, category: "domestic" as const },
                { emoji: "⭐", l: "UCL", v: totals.championsLeagues, category: "ucl" as const },
                // Round 972: a continental club cup won outside UEFA gets its
                // own tile under its own name, never the UCL one.
                ...(totals.clubCups > 0 ? [{ emoji: "⭐", l: clubCupTileLabel(career.seasons), v: totals.clubCups, category: "club" as const }] : []),
                { emoji: "🛡️", l: "Community Shield", v: totals.communityShields, category: "shield" as const },
                { emoji: "🛡️", l: "German Supercup", v: totals.germanSupercups, category: "german-supercup" as const },
                { emoji: "🌍", l: "World Cup", v: totals.worldCups, category: "world" as const },
                // Round 124: continental championships are a trophy too.
                { emoji: "🌐", l: "Continental", v: totals.continentalCups, category: "continental" as const },
                ...(totals.nationsLeagues > 0 ? [{ emoji: "🏆", l: "Nations League", v: totals.nationsLeagues, category: "nations-league" as const }] : []),
                ...(totals.clubWorldCups > 0 ? [{ emoji: "🏆", l: "Club World Cup", v: totals.clubWorldCups, category: "club-world-cup" as const }] : []),
                { emoji: "🏅", l: "Ballon d'Or", v: totals.ballonDors, category: "ballon" as const },
              ].map(t => (
                <button key={t.l} type="button" data-trophy-category={t.category} onClick={() => setTrophyCategory(t.category)} aria-label={`${t.l}: ${t.v}. View winning seasons`} className={`min-h-11 text-center rounded-lg p-2 hover:bg-amber-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${t.v > 0 ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-muted/20 opacity-40'}`}>
                  <div className="text-lg">{t.emoji}</div>
                  <div className="text-sm font-black">{t.v}</div>
                  <div className="text-[9px] text-muted-foreground">{t.l}</div>
                </button>
              ))}
            </div>
            {/* Individual Awards from career */}
            {(() => {
              const individualAwards = [
                { name: "Golden Boot", emoji: "👟" },
                { name: "Golden Glove", emoji: "🧤" },
                { name: "Puskás Award", emoji: "🎯" },
                { name: "UEFA Player of the Year", emoji: "🇪🇺" },
                { name: "Young Player of the Year", emoji: "⭐" },
                { name: "Comeback Player of the Year", emoji: "💪" },
                { name: "Club Legend", emoji: "🏛️" },
                { name: "All Time Top Scorer", emoji: "👑" },
                { name: "Fair Play Award", emoji: "🤝" },
              ];
              /* Round 1012: Derby Hero is counted from the seasons, never kept in
                 the awards list, so the Hall of Fame ballot and the trophy the
                 vote broker arc takes back read the list exactly as before. */
              const awardItems = [
                ...individualAwards.map(a => ({
                  ...a,
                  count: visibleCareer.awards.filter(ca => ca.name === a.name).length,
                })),
                { name: "Derby Hero", emoji: "🔥", count: derbyHeroSeasons(career.seasons) },
              ].filter(a => a.count > 0);
              if (awardItems.length === 0) return null;
              return (
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  {awardItems.map(a => (
                    <div key={a.name} className="text-center rounded-lg p-1.5 bg-amber-500/10 border border-amber-500/20">
                      <div className="text-base"><FlagFromEmoji emoji={a.emoji} size={16} /></div>
                      <div className="text-xs font-black">{a.count > 1 ? `×${a.count}` : ""}</div>
                      <div className="text-[8px] text-muted-foreground leading-tight">{careerAwardLabel(a.name)}</div>
                    </div>
                  ))}
                </div>
              );
            })()}
            <BallonVoteHistory career={visibleCareer} />
          </div>

          {classic && <>
            <h2 ref={planningRef} tabIndex={-1} className="scroll-mt-20 text-sm font-bold">Season tools</h2>
            {seasonTools}
          </>}

          <ClubCupReport career={career} />

          {/* Awards */}
          {(visibleCareer.awards.length > 0 || derbyHeroSeasons(career.seasons) > 0) && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">🏆 Awards</span>
              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  // Group awards by name and count them
                  const awardCounts: Record<string, { emoji: string; count: number }> = {};
                  visibleCareer.awards.forEach(a => {
                    if (!awardCounts[a.name]) awardCounts[a.name] = { emoji: a.emoji, count: 0 };
                    awardCounts[a.name].count += 1;
                  });
                  /* Round 1012: Derby Hero seasons, derived from the seasons. */
                  const heroes = derbyHeroSeasons(career.seasons);
                  if (heroes > 0) awardCounts["Derby Hero"] = { emoji: "🔥", count: heroes };
                  return Object.entries(awardCounts).map(([name, { emoji, count }]) => (
                    <span key={name} className="text-[10px] px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 font-semibold">
                      {emoji} {careerAwardLabel(name)} {count > 1 ? `×${count}` : ""}
                    </span>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* International Stats */}
          {career.phase !== "youth" && youthInternationals}
          <InternationalStatsPanel career={career} onRetire={onRetireInternational} onReturn={onReturnInternational} />

          {/* Rival Comparison */}
          <RivalComparisonPanel career={visibleCareer} />

          {/* Rivalry Summary (on retirement) */}
          {career.retired && career.rivalrySummary && (
            <RivalrySummaryCard summary={career.rivalrySummary} career={career} />
          )}
          </div>
        </div>
      </div>

      {/* Events log */}
      {(visibleCareer.events.length > 0 || (visibleCareer.story?.length ?? 0) > 0 || visibleCareer.seasons.some(r => r.type === "playing")) && (
        <div className="bg-card border border-border rounded-xl p-3">
          {/* Round 974: the whole career, season by season, one tap away */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Latest Events</span>
            <div className="flex flex-wrap items-center justify-end gap-1">
              <button type="button" onClick={() => setRatingsOpen(true)} data-open-season-ratings
                className="text-[11px] font-bold text-emerald-400 px-2 py-1 rounded hover:bg-white/5 min-h-11">📈 Ratings</button>
              <button type="button" onClick={() => setStoryOpen(true)} data-open-career-story
                className="min-h-11 text-[11px] font-bold text-sky-400 px-2 py-1 rounded hover:bg-white/5">📖 Career Story</button>
              {career.seasons.some(r => r.type === "playing" && (r.apps > 0 || hasRepresentedShield(r) || hasRepresentedGermanSupercup(r) || !!savedQualifyingTie(career, r))) && <button type="button" onClick={event => { centreOpener.current = event.currentTarget; setReplaysOpen(true); }} data-open-season-replays
                className="text-[11px] font-bold text-sky-400 px-2 py-1 rounded hover:bg-white/5 min-h-11">📺 Season replays</button>}
            </div>
          </div>
          {Chip && <Chip career={career} resumeGame={resumeGame} at={chipAt} onOpen={(row, opener) => { centreOpener.current = opener ?? null; setWatchRow(row); }} />}
          <div className="mt-2 space-y-1">
            {visibleCareer.events.slice(-3).map((e, i) => (
              <div key={i} className="text-xs text-foreground/80 flex items-start gap-2">
                <span className="shrink-0">›</span><span><TextWithFlags text={money(e)} size={14} /></span>
              </div>
            ))}
          </div>
        </div>
      )}
      {storyOpen && <Suspense fallback={null}><CareerStory career={visibleCareer} onClose={() => setStoryOpen(false)} /></Suspense>}
      {trophyCategory && <ReturnFocusOnClose><CentreMountBoundary what="trophy cabinet" onClose={() => setTrophyCategory(null)}><Suspense fallback={
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4" data-trophy-loading onClick={event => { if (event.target === event.currentTarget) setTrophyCategory(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Opening your trophies" tabIndex={-1} ref={focusDialogOnMount} onKeyDown={event => { if (!keepTabInside(event)) escapeCloses(() => setTrophyCategory(null))(event); }} className="w-full max-w-sm rounded-2xl border border-border bg-card px-5 py-4 text-sm">
            <p>Opening your trophies...</p>
            <Button onClick={() => setTrophyCategory(null)} variant="outline" className="mt-4 h-11 w-full font-bold">Back to career</Button>
          </div>
        </div>
      }><TrophyCabinet career={visibleCareer} category={trophyCategory} onClose={() => setTrophyCategory(null)} /></Suspense></CentreMountBoundary></ReturnFocusOnClose>}
      {ratingsOpen && <CentreMountBoundary what="season ratings" onClose={() => setRatingsOpen(false)}><Suspense fallback={null}><SeasonRatings career={visibleCareer} onClose={() => setRatingsOpen(false)} /></Suspense></CentreMountBoundary>}
      {derbyHistoryOpen && <CentreMountBoundary what="derby history" onClose={() => setDerbyHistoryOpen(false)}><Suspense fallback={null}><SoccerDerbyHistory seasons={visibleCareer.seasons} onClose={() => setDerbyHistoryOpen(false)} /></Suspense></CentreMountBoundary>}
      {(() => {
        const pressed = centreFor !== null && career.seasons.length === centreFor + 1 ? career.seasons[centreFor] : null;
        /* Round 1046: moments are offered only while the season's own screens are up; a way back in later is a way to watch */
        const offer = career.phase === "newspaper" || career.phase === "season_summary" || career.phase === "rehab_choice";
        const live = pressed && pressed.type === "playing" && (pressed.apps > 0 || hasRepresentedShield(pressed) || hasRepresentedGermanSupercup(pressed)) && offer ? pressed : null;
        const row = watchRow ?? (replaysOpen ? null : live);
        if (!row && !replaysOpen) return null;
        return (
          <div data-no-prerender>
            <CentreMountBoundary onClose={closeCentre}>
              <Suspense fallback={
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4" data-season-centre-loading onClick={event => { if (event.target === event.currentTarget) closeCentre(); }}>
                  <div role="dialog" aria-modal="true" aria-label="Getting your season ready" tabIndex={-1} ref={focusDialogOnMount} onKeyDown={event => { if (!keepTabInside(event)) escapeCloses(closeCentre)(event); }} className="w-full max-w-sm rounded-2xl border border-border bg-card px-5 py-4 text-sm">
                    <p>📺 Getting your season ready...</p>
                    <Button onClick={closeCentre} variant="outline" className="mt-4 h-11 w-full font-bold">Back to career</Button>
                  </div>
                </div>
              }>
                <SoccerSeasonCentre career={career} resumeGame={resumeGame} clubs={clubs} row={row} mode={watchRow || replaysOpen ? "watch" : "live"} onClose={closeCentre} onCareer={onCareerPatch} offer={offer} />
              </Suspense>
            </CentreMountBoundary>
          </div>
        );
      })()}

      {/* Action bar */}
      {/* Round 1330: every phase's bar fits a 320 screen with AGE on it. Under
          400 px (so 360 and 375 too, the commonest phones) the AGE tile is
          narrower, the gaps, the side padding and the labels step down one
          size and the decorative chevron goes. No label is cut or shortened
          and none changes its name, and the bar stays one row. */}
      <div
        data-career-action-bar={actionBarFloats ? 'floating' : 'inline'}
        className={`flex items-center gap-3 max-[399px]:gap-2 ${actionBarFloats ? 'fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border px-3 max-[399px]:px-2 sm:px-4 py-3 max-w-5xl mx-auto [translate:0_var(--career-footer-lift,0px)] data-[career-dock-parked]:invisible [body[data-consent-pending]_&]:bottom-[var(--dukb-consent-height,230px)]' : ''}`}
      >
        {career.phase === "retired" ? (
          <div className="flex-1 min-w-0 flex gap-2">
            <Button onClick={onShare} variant="outline" className="flex-1 min-w-0 h-12 whitespace-normal px-2 text-xs leading-tight font-bold sm:px-4 sm:text-sm">
              📤 Share Legacy
            </Button>
            <Button onClick={onNewCareer} className="flex-1 min-w-0 h-12 whitespace-normal px-2 text-xs leading-tight font-bold sm:px-4 sm:text-base bg-emerald-600 hover:bg-emerald-500 text-black">
              ⚽ New Career
            </Button>
          </div>
        ) : career.phase === "manager_season" ? (
          <div className="flex-1 flex gap-2">
            {/* Round 112: when you are out of work you are not managing a
                season, you are waiting for a phone call, and the button
                should say which one of those is happening. */}
            <Button onClick={onAdvanceManager} disabled={!!readManagerJobReview(career, clubs)?.pending} className="flex-1 h-12 text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-black gap-2 max-[399px]:px-3 max-[399px]:text-sm">
              {career.managerState?.unemployed ? "Sit Out A Season" : "Next Manager Season"} <ChevronRight className="w-5 h-5 max-[399px]:hidden" />
            </Button>
            {/* Release BS fix: no ending the career over a job decision still waiting on Accept or Stay */}
            <Button onClick={onEndManager} disabled={!!readManagerJobReview(career, clubs)?.pending} variant="outline" className="h-12 text-sm font-bold max-[399px]:px-3">
              {career.managerState?.unemployed ? "Walk Away" : "Retire"}
            </Button>
          </div>
        ) : career.phase === "owner_season" ? (
          <div className="flex-1 flex gap-2">
            {/* Round 1524: the season waits for the season's call (the panel asks
                for it); the label stays the base's, which fits a 320 bar */}
            <Button onClick={onAdvanceOwner} disabled={!career.ownerState?.plan} className="flex-1 h-12 text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-black gap-2 max-[399px]:px-3 max-[399px]:text-sm">
              Next Owner Season <ChevronRight className="w-5 h-5 max-[399px]:hidden" />
            </Button>
            <Button onClick={onEndOwner} variant="outline" className="h-12 text-sm font-bold max-[399px]:px-3">Sell Club</Button>
          </div>
        ) : showActionButton ? (
          <div className="flex-1 flex gap-2">
            <Button onClick={playedLeaguePreferred ? onPlayPlayedLeague : onNextSeason} disabled={playedLeaguePreferred && playedLeagueDisabled} className="flex-1 h-12 text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-black gap-2">
              {career.phase === "youth" ? "Next Year" : playedLeaguePreferred ? "Play league" : "Next Season"} <ChevronRight className="w-5 h-5" />
            </Button>
            {/* Round 1330: no Retire here. A rare and final action sits beside
                New Career in the header ("🚪 Retire", the one Round 159 made
                bigger), not beside Next Season, and the room it frees keeps AGE
                on a 320 screen. */}
            {/* Round 1045: the same press as Next Season, then the season opens
                match by match. Last in DOM order, so every test and walker that
                presses the bar's first button still presses Next Season. */}
            {playedLeaguePreferred ? <Button onClick={onNextSeason} variant="outline" className="h-12 px-2 text-xs font-bold sm:px-3 sm:text-sm">Fast season</Button> : career.phase === "playing" && (
              <Button onClick={event => { centreOpener.current = event.currentTarget; onWeekByWeek(); }} variant="outline" aria-label="Week by week: watch your season match by match" className="h-12 w-11 shrink-0 px-0 text-base font-bold sm:w-auto sm:px-3 sm:text-sm gap-1.5" data-week-by-week>
                <span aria-hidden="true">📺</span>
                <span className="hidden sm:inline">Week by week</span>
                <span className="hidden sm:inline rounded bg-emerald-500/20 px-1 text-[9px] font-black text-emerald-400">NEW</span>
              </Button>
            )}
          </div>
        ) : null}
        <div className="bg-card border border-border rounded-xl px-4 max-[399px]:px-2 py-2 text-center shrink-0">
          <div className="text-lg font-black">{career.age}</div>
          <div className="text-[9px] text-muted-foreground uppercase">Age</div>
        </div>
      </div>

      {/* Legacy card (shown when retired) */}
      {career.phase === "retired" && career.legacy && (
        <LegacyCard career={career} totals={totals} onShare={onShare} />
      )}
      {/* Round 974: the same story on the retirement screen, every season a tile */}
      {career.phase === "retired" && <Suspense fallback={null}><CareerStory career={visibleCareer} /></Suspense>}

      {/* Retire Confirmation Dialog */}
      {showRetireConfirm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowRetireConfirm(false)}>
          <div role="dialog" aria-modal="true" aria-label="Retire?" tabIndex={-1} ref={focusDialogOnMount} onKeyDown={escapeCloses(() => setShowRetireConfirm(false))} className="bg-card border-2 border-border rounded-xl p-6 max-w-sm w-full space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-black text-center">🚪 Retire?</h3>
            <p className="text-sm text-muted-foreground text-center">Are you sure you want to retire? Your career will end here.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => setShowRetireConfirm(false)} variant="outline" className="flex-1 h-10 font-bold">Cancel</Button>
              <Button onClick={() => { setShowRetireConfirm(false); onManualRetire(); }} className="flex-1 h-10 font-bold bg-red-600 hover:bg-red-500 text-black">Confirm Retirement</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
