import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { UCL_COVER_NOTICE } from '@/lib/clubManagerUclRegistration';
import { recordCompletion, recordActivity, recordStreakDay } from '@/lib/completions';
import { saveMatchPlan as savePlan, applyMatchPlan as applyPlan, deleteMatchPlan as deletePlan } from '@/lib/clubManagerMatchPlansCore';
import {
  CareerState, MatchWeekReport, SeasonSummary, MarketPlayer, Mentality, type BenchOrder,
  FORMATIONS, startCareer, playNextEntry, finishSeason, startNextSeason, beginLeagueCoachSeason,
  marketForScreen, buyPlayer, autoPickXI, nextFixture, sortedLeagueTable,
  leaguePosition, currentSeasonScore, saveCareer, loadCareer, clearCareer, savedCareerEraId, savedCareerFixtureKey, leagueOf,
  startNegotiation, startBuybackNegotiation, buybackOptionsOf, makeOffer, offerTerms, exerciseLoanOption, breakLoan, recallLoanedPlayer, walkAway, respondApproach, expandGround, buyWageRoom, wageCapOf,
  enterWilderness, wildernessWeek, acceptWildernessJob, takeNationJob, applyForNationJob, leaveNationJob, setNationMentality, startReleaseClauseNegotiation, loanIn, acceptBid, rejectBid, playPreseasonFriendly,
  answerMessage, setTransferStatus, loanOutPlayer, renewContract, renewContractWithClause,
  offerPlayingTimeAgreement, revisePlayingTimeAgreement,
  upgradeAcademy, hireScout, recallScout, promoteProspect, releaseProspect, setTrainingPlan, setShortTurnaroundRecovery,
  resumeMatch, makeHalftimeSub, setHalftimeMentality, setSquadRole,
  setTeamTalk, giveHalftimeTalk, answerPress, duckPress,
  matchFacts,
  changeLive, startSecondHalf, startExtraTime, markLiveMinute, setInstructions, resolveDismissalPlan, resolveFitnessBench, resolveLateEqualizer,
  setDuty, setSetPiece, autoSetPieces, ensureSetPieces, startRetraining, stopRetraining,
  setShootoutOrder, startLivePenaltyCalls, callLivePenalty, livePenaltyEligible,
  DEFAULT_ERA_ID, OPENING_CONTRACT_EDITION, PL_OPENING_RESERVES_2026, PREMIER_LEAGUE_SCORING_2026_V1, PREMIER_LEAGUE_AVAILABILITY_2026_V1, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, ordinaryClubAllowed, isScopedStarterClub, withUpcomingMatchAvailability,
  releasePlayer, signFreeAgent,
  doorRefusal, loanOutRefusal,
  applyForJob, joinClubInSummer,
  editManager, engineRegistrations, restoreEngineRegistrations,
} from '@/lib/clubManager';
import type { MarketDoor } from '@/lib/clubManager';
import type { MatchFacts, LiveChange, Duty, SetPieceKey, Formation } from '@/lib/clubManager';
import type { FlankPlan } from '@/lib/clubManagerFlank';
import type { DefensiveCornerOrder } from '@/lib/clubManagerDefensiveCorners';
import type { DismissalPlan } from '@/lib/clubManagerDismissalPlan';
import type { FitnessBenchPlan } from '@/lib/clubManagerFitnessBench';
import type { LateEqualizerChoice, LateEqualizerPlan } from '@/lib/clubManagerLateEqualizer';
import type { PhaseOrder } from '@/lib/clubManagerPhaseShapes';
import type { AnalystMode } from '@/lib/clubManagerAnalyst';
import { bookCornerRoutine, cancelCornerRoutine, type CornerRoutine } from '@/lib/clubManager';
import { tacticsImpl, type TeamInstructions } from '@/lib/clubManagerTacticsCore';
import { carryShape } from '@/lib/clubManagerCarry';
import type { Position } from '@/types/game';
import { readCustomShape, type CustomShapePoint } from '@/lib/clubManagerPositions';
import type { TransferStatus, FacilityKind, TrainingPlan, SquadRole, TalkTone, DealExtras } from '@/lib/clubManager';
import type { NextFixtureInfo, TableRow, CustomClubSpec, ManagerSpec, ManagerEdit, BoardObjective } from '@/lib/clubManager';
import { usesClubManagerLeagueReceipts } from '@/lib/clubManagerLeagueReceipt';
import { clubManagerCupReceiptInRange } from '@/lib/clubManagerCupReceipt';
import { simToDate as runSimToDate, simToWeek as runSimToWeek, startMidSeason, joinClubNow } from '@/lib/clubManagerCalendar';
import type { CalDate } from '@/lib/calDate';
import { CM_VAR_LIVE } from '@/lib/clubManagerVarLive';
import { cmVarGameAsk } from '@/lib/clubManagerVar';
import { eraById, eraRostersLoaded, ensureEraRosters, isHistoricEra } from '@/lib/clubManagerEras';
import { ensureRealLeagueFixtures, realLeagueFixturesLoaded, realLeagueFixtureKeyFor } from '@/lib/clubManagerFixtures';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { kLeagueMember } from '@/data/kLeague2026';
import { readSlotSave, readSlots, summarize as summarizeSlotSave, switchSlot, deleteSlot, activeSlot, activeResumeSlot, type SlotView } from '@/lib/clubManagerSlots';
import type { ClubManagerSlotRequest } from '@/lib/clubManagerSaveKeys';
import { clearSlotPoints, noteSeasonCredited, seasonPosts } from '@/lib/cmSavePointsStore';
import { holdPendingSave } from '@/lib/safeStorage';
import { CLUB_MANAGER_SAVE_LOCK, hasCareerSaveLock, withCareerSaveLock } from '@/lib/careerSaveLock';
import { afterClubManagerSave, type ClubManagerSaveResult } from '@/lib/clubManagerSaveResult';
import { readClubManagerClock, rememberClubManagerClock } from '@/lib/clubManagerLiveClockResume';
import {
  captureClubManagerCheckpoint, checkpointClaimIsCurrent, checkpointSourceIsCurrent, keepClubManagerCheckpoint, type ClubManagerCheckpointSource,
} from '@/lib/clubManagerCheckpoint';
import type { MidSeasonEntry } from '@/lib/clubManagerCalendar';
import { foundYouthTeam, enterYouthCampaign, rotateYouthProspect } from '@/lib/clubManagerYouthTeam';
import { upgradeFacility as upgradeClubFacility } from '@/lib/clubManagerFacilities';
import type { FacilityId } from '@/lib/clubManagerFacilities';
import type { PersonalTerms } from '@/lib/clubManagerDeals';
import { acceptSponsor, pushSponsor, setConcessionTier, setTicketPolicy } from '@/lib/clubManagerFinances';
import type { ConcessionTier } from '@/lib/clubManagerFinances';
import { hireStaff, matchStaffOffer, releaseToPoacher, sackStaff } from '@/lib/clubManagerStaff';
import type { StaffPostId } from '@/lib/clubManagerStaff';
import { spendSkillPoint } from '@/lib/clubManagerXp';
import { postsScore as careerPostsScore, setDifficulty as setDifficultyFor, setStartOption, turnOnNoSack as turnOnNoSackFor } from '@/lib/clubManagerStart';
import { editSandbox, type SandboxEdit } from '@/lib/clubManagerSandbox';
import type { DifficultyLevel } from '@/lib/managerDifficulty';
/* Round 1501: the level, applied with No sacking on the Dugout step's choice, and the market listed to you. */
import { marketForMe, setUpCareer } from '@/lib/clubManagerDifficulty';
import { buildBoardAsks, isBoardAsk } from '@/lib/clubManagerBoardAsks';
import { validWorldEdit } from '@/lib/clubManagerWorldEdit';
import type { CareerSetup, CurrencyCode } from '@/lib/clubManagerStart';
import type { SkillTree } from '@/lib/clubManagerXp';
import { assignShirtNumber } from '@/lib/clubManagerShirtNumbers';
import { newSimulationWorldId } from '@/lib/simulationWorldId';

export type CMPhase = 'boot' | 'resume' | 'clubSelect' | 'hub' | 'halftime' | 'matchResult' | 'seasonEnd' | 'sacked' | 'retired';

/** Round 1343: where a saved career opens: a retired career on its farewell (the only phase it can reach), then a
 *  sacked one out of work, then a finished season's summary, then the hub. */
export function phaseFor(c: CareerState): CMPhase {
  return c.retired ? 'retired' : c.sacked ? 'sacked' : c.pendingSummary ? 'seasonEnd' : c.live?.penaltyCalls ? 'halftime' : 'hub';
}
export type HubTab = 'overview' | 'squad' | 'tactics' | 'table' | 'transfers';

const CAREER_RULES = {
  historicalDebuts: 'historical-debuts-v1',
  historicalIntercontinental: true,
  intercontinentalEdition: 'intercontinental-cup-2026-v1',
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true, worldRatingTiming: true,
  opening2026Loans: true, opening2026Transfers: true, premierLeagueScoring: PREMIER_LEAGUE_SCORING_2026_V1,
  premierLeagueAvailability: PREMIER_LEAGUE_AVAILABILITY_2026_V1,
  premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
  openingContractTerms: OPENING_CONTRACT_EDITION,
  premierLeagueReserves: PL_OPENING_RESERVES_2026,
} as const;

function beginClubManagerSeason(state: CareerState): CareerState {
  return beginLeagueCoachSeason({ ...state, worldRatingSeason: state.season });
}

function readActiveRaw(): string | null | undefined {
  try { return browserStorage()?.getItem(SAVE_KEY); } catch { return undefined; }
}

/**
 * Round 505: a new shape keeps the eleven you picked. Until this round a
 * formation change threw the whole XI away and auto picked a fresh one, so a
 * manager who had put ten defenders out on purpose (the owner's own example)
 * lost the lot the moment he tried a different shape. Now every man carries
 * across to the first free slot wearing his old slot's label (RB to RB, CM to
 * CM, ST to ST), and his slot's duty travels with him because the label is
 * the line. Whatever is still empty is filled by the engine's own auto pick
 * over the men not already placed, so a fresh save still gets the best
 * winger for a shape that grew a wing. Pure, no draw.
 *
 * The label pass alone was not enough (the Round 505 review): a man whose
 * label the new shape does not have at all (the CDM going to a 4-4-2, the
 * tenth defender going anywhere) fell through to the auto pick and was
 * quietly benched, duty and all. So every man the labels did not place gets
 * a still free slot before the auto pick runs: one on his old slot's duty
 * line first, then one on the same band of the pitch, then any that is left,
 * and his duty rides along wherever the new slot's line offers it.
 */
/* Round 1522: the rule itself now lives in clubManagerCarry.ts (carryShape), so the live sheet's reshape and this
   tab move an eleven the same way. */
function carryAcross(state: CareerState, from: Formation, to: Formation): { xiIds: (string | null)[]; xiDuties: (Duty | null)[] } {
  return carryShape(state.xiIds, state.xiDuties ?? [], from, to, state.squad);
}

/* Round 1522: the tactics module (clubManagerTactics.ts) loads apart from the engine, so the page and the dailies
   do not carry it until it is wanted. A career with instructions, or a live match whose log or shape changed,
   needs it before any match of it is played; until it is in, every match action below waits (does nothing), and
   the effect in the hook loads it. The screens that set instructions import it themselves. */
const needsTactics = (c: CareerState | null | undefined): boolean =>
  !!c && (!!c.instructions || !!c.live?.flankPlan || !!c.live?.phaseOrder || !!c.live?.phaseHistory?.length || !!c.live?.analystWatch ||
    !!c.live?.returnPress || c.live?.returnPressUsed === true || !!c.live?.instrLog?.length || !!c.live?.formChanges?.length ||
    !!c.live?.dismissalPlan || !!c.live?.fitnessBenchPlan);
const tacticsWait = (c: CareerState | null | undefined): boolean => needsTactics(c) && tacticsImpl() === null;
const loadTactics = (): Promise<unknown> => import('@/lib/clubManagerTactics');

/** Round 1225: the key of the real fixture list a new career at this club would open on, or null. */
function startFixtureKey(clubName: string, eraId: string): string | null {
  return isHistoricEra(eraId) ? null : realLeagueFixtureKeyFor(leagueOf(clubName).id, eraById(eraId).startYear);
}
/** Round 1225 review: a new career held back while its league's fixture list is out. */
type StartHold = { key: string; begin: () => void; settle: () => void; over: boolean; timer: ReturnType<typeof setTimeout> | null };

/* Round 1323: the save fence, imported here beside the hook that uses it. */
import { saveFence, fenceKeyOf } from '@/lib/saveFence';
import { setNationalSquad, setNationalXI, type NationalSquad, type NationalXI } from '@/lib/clubManagerNationalXI';
import { playNationalQualifier } from '@/lib/clubManagerNationalQualifiers';
import { playNationalFinal } from '@/lib/clubManagerNationalFinals';
import { SAVE_KEY } from '@/lib/clubManager';
import { setAsideSave, browserStorage, SET_ASIDE_SLOT_KEY } from '@/lib/brokenSaveRecovery';
import { CONTINUE_SAVES } from '@/data/continueSaves';
import { takeLandOnHub } from '@/lib/clubManagerLanding';

/* Round 1501: the board's card for a career set up off Medium (Round 1512: any of the other four levels) before a ball is kicked. Everything
   that is not one of the board's asks stays; the asks are built again for the smaller cheque and the
   market as it is listed to you. Draws nothing (buildBoardAsks picks by a hash). */
function rebuildBoardAsks(s: CareerState): BoardObjective[] {
  return [...(s.boardObjectives ?? []).filter(o => !isBoardAsk(o.id)), ...buildBoardAsks(s)];
}

/* Round 1513: a season posts its score once per career. The record sits
   outside the save (src/lib/cmSavePointsStore.ts), so going back to a save
   point cannot post a season twice; a career with no points has no record.
   Every scored ping below asks this, the engine's rule (No sacking, the easy
   mark) and then the record; creditSeason notes a season as it finishes. */
function postsScore(s: CareerState): boolean {
  return careerPostsScore(s) && seasonPosts(activeSlot(), s.season);
}
function creditSeason(s: CareerState): void {
  if (s.restoredFromCheckpoint !== true) noteSeasonCredited(activeSlot(), s.season);
}

export function useClubManager(requestedSlot?: ClubManagerSlotRequest) {
  const [phase, setPhase] = useState<CMPhase>('boot');
  const [career, setCareer] = useState<CareerState | null>(null);
  const [report, setReport] = useState<MatchWeekReport | null>(null);
  const [summary, setSummary] = useState<SeasonSummary | null>(null);
  const [activeTab, setActiveTab] = useState<HubTab>('overview');
  const [pendingClub, setPendingClub] = useState<string | null>(null);

  /* Round 832: the label of an era whose squads would not load at boot, or
     null. An era save cannot be played without its squads. loadCareer can
     still hand one back without them (the review opened a 2005, a 2010 and a
     2015 save that way: its repairs did not happen to read the squads), and
     the first screen or match that does read them then throws; a repair that
     does read them makes loadCareer answer "no save". Either way the career
     must not open early, so the page holds on a plain notice with a retry
     instead of a crash or a fresh start over the career. */
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootTry, setBootTry] = useState(0);
  /* Round 1225: what would not load, the season's squads or its real fixture list. */
  const [bootNoun, setBootNoun] = useState<'squads' | 'fixture list'>('squads');
  const retryBoot = useCallback(() => setBootTry(n => n + 1), []);

  /* Round 928: the three manager slots, as read off the store without opening
     a save, and a note when a swap was refused. slotEpoch reruns the boot
     below after a swap, so the incoming career opens through the very same
     path a page load takes (its era's squads first). goStraightIn is set by
     Continue on a parked slot, so that career opens on its hub rather than
     back on the slots screen. */
  const [slots, setSlots] = useState<SlotView[]>([]);
  const [slotNote, setSlotNote] = useState<string | null>(null);
  const [slotEpoch, setSlotEpoch] = useState(0);
  const goStraightIn = useRef(false);
  const incomingSlot = useRef(requestedSlot);
  /* Round 928 review: the slot whose career this page holds. Another tab can
     switch managers under it, and then the index names another slot and
     SAVE_KEY holds that slot's career, whose parked copy the swap has already
     dropped. Every write this page makes (the effect, pagehide, unmount, a
     tab switch, a swap of its own) checks the index against this first, and
     a page whose slot has moved writes nothing over the other career. */
  const ownSlot = useRef(1);
  const holdsActiveSlot = useCallback(() => activeSlot() === ownSlot.current, []);
  const careerRef = useRef<CareerState | null>(null);
  const activeRaw = useRef<string | null | undefined>(undefined);
  const heldPhase = useRef(phase);
  const mounted = useRef<symbol | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  useLayoutEffect(() => {
    const visit = Symbol();
    mounted.current = visit;
    return () => { if (mounted.current === visit) mounted.current = null; };
  }, []);
  useLayoutEffect(() => {
    heldPhase.current = phase;
    if (hasCareerSaveLock()) careerRef.current = career;
  }, [career, phase]);
  const lockWrite = useCallback(<T,>(work: () => T, refused: T): ClubManagerSaveResult<T> => {
    if (!hasCareerSaveLock()) return work();
    const visit = mounted.current;
    const slot = ownSlot.current;
    if (!visit) return refused;
    const release = holdPendingSave(() => false);
    return withCareerSaveLock(CLUB_MANAGER_SAVE_LOCK, () =>
      mounted.current === visit && ownSlot.current === slot ? work() : refused,
    ).catch(() => {
      if (mounted.current === visit) setSaveFailed(true);
      return refused;
    }).finally(release);
  }, []);
  const actionWrite = useCallback(<T,>(work: () => T, refused: T): ClubManagerSaveResult<T> => {
    const expected = careerRef.current;
    const expectedPhase = heldPhase.current;
    return lockWrite(() => {
      if (careerRef.current !== expected || heldPhase.current !== expectedPhase) return refused;
      if (hasCareerSaveLock() && (!holdsActiveSlot() || readActiveRaw() !== activeRaw.current || saveFence.moved(SAVE_KEY))) {
        setSaveMoved(true);
        return refused;
      }
      return work();
    }, refused);
  }, [holdsActiveSlot, lockWrite]);

  /* Round 1323: one tab wins (src/lib/saveFence.ts). True once another tab
     has written this career since this page read it: every write this page
     tries is refused by saveCareer from then on, and the page covers itself
     with a notice that asks for a reload. Never saveFailed for it, because
     the browser is fine; the career is just newer somewhere else. */
  const [saveMoved, setSaveMoved] = useState(false);
  const movedOn = useCallback((): boolean => {
    const moved = saveFence.moved(SAVE_KEY);
    if (moved) setSaveMoved(true);
    return moved;
  }, []);

  // Boot: look for a saved career and offer to resume it.
  useEffect(() => {
    let alive = true;
    const request = incomingSlot.current;
    const activeOnly = request === 'active';
    const requested = activeOnly ? activeResumeSlot() : request;
    const showUnavailableSlot = (message: string) => {
      incomingSlot.current = undefined;
      ownSlot.current = activeSlot();
      setSaveMoved(false);
      setSlots(readSlots());
      setSlotNote(message);
      setPhase('resume');
    };
    const unavailableSlot = 'That manager slot could not be opened. Choose one of your saved managers.';
    /* Adopt before reading the destination so a save written while its data
       loads cannot be overwritten by this visit. */
    if (requested !== undefined) {
      takeLandOnHub();
      saveFence.adopt(SAVE_KEY);
    }
    const target = typeof requested === 'number' ? readSlotSave(requested) : null;
    if (requested !== undefined && (!target || !summarizeSlotSave(target))) {
      showUnavailableSlot(unavailableSlot);
      return;
    }
    const open = () => {
      let saved: CareerState | null;
      let heldRaw: string | null | undefined;
      if (typeof requested === 'number' && target) {
        const requestStillCurrent = () =>
          (!activeOnly || activeResumeSlot() === requested) && !saveFence.moved(SAVE_KEY) && readSlotSave(requested) === target;
        if (!requestStillCurrent()) {
          saveFence.adopt(SAVE_KEY);
          showUnavailableSlot(unavailableSlot);
          return;
        }
        const registrations = engineRegistrations();
        saved = loadCareer(target);
        if (!saved) {
          restoreEngineRegistrations(registrations);
          showUnavailableSlot(unavailableSlot);
          return;
        }
        if (activeOnly ? !requestStillCurrent() : !switchSlot(requested)) {
          restoreEngineRegistrations(registrations);
          showUnavailableSlot(activeOnly ? unavailableSlot : 'This browser would not save the switch, so nothing moved. Choose a manager to try again.');
          return;
        }
        incomingSlot.current = undefined;
        dispatchEvent(new Event(SET_ASIDE_SLOT_KEY));
        goStraightIn.current = true;
        heldRaw = readActiveRaw();
      } else {
        /* Round 1323: adopt before reading, so a write between the two reads
           leaves this page stale, never the other tab. */
        saveFence.adopt(SAVE_KEY);
        /* Hot Seat's carry on opens its career on the hub. */
        if (takeLandOnHub()) goStraightIn.current = true;
        heldRaw = readActiveRaw();
        saved = heldRaw ? loadCareer(heldRaw) : null;
      }
      ownSlot.current = activeSlot();
      activeRaw.current = heldRaw;
      if (saved?.live && activeRaw.current) {
        const storage = browserStorage();
        if (storage) {
          try {
            const clock = readClubManagerClock(storage, ownSlot.current, {
              raw: activeRaw.current, generation: storage.getItem(fenceKeyOf(SAVE_KEY)),
            }, saved.live);
            if (clock) saved = markLiveMinute(saved, clock.minute, clock.plus);
          } catch { /* The saved career can still open without a clock receipt. */ }
        }
      }
      const views = readSlots();
      setSlots(views);
      if (saved) {
        saved.inSeasonRatings = true;
        setCareer(saved);
        if (saved.pendingSummary) setSummary(saved.pendingSummary);
        if (goStraightIn.current) {
          goStraightIn.current = false;
          setPhase(phaseFor(saved));
          setActiveTab('overview');
        } else {
          setPhase('resume');
        }
      } else if (views.some(v => v.summary || v.damaged)) {
        /* Round 1323: a slot holding a save that cannot be read lands here
           too, on its damaged tile, never on the picker without a word (the
           next pick used to write over it). */
        /* Round 928: nothing playable in the active slot, but another slot
           holds a career, so the slots screen, never a picker over them. A
           career the player just asked for that would not open says so,
           rather than dropping him back on the tiles without a word. */
        if (goStraightIn.current) setSlotNote('That career would not open on this version of the game. It is still saved in its slot, and your other managers are fine.');
        goStraightIn.current = false;
        setPhase('resume');
      } else {
        goStraightIn.current = false;
        setPhase('clubSelect');
      }
    };
    const openAfterLoad = () => {
      if (typeof requested !== 'number' || activeOnly || !hasCareerSaveLock()) { open(); return; }
      void afterClubManagerSave(lockWrite(() => {
        if (!alive) return false;
        open();
        return true;
      }, false), opened => {
        if (alive && !opened) showUnavailableSlot(unavailableSlot);
      });
    };
    /* Round 832: an era save fetches its era's squads first. Today's world
       and an era already here open exactly as before, in this same pass. */
    const eraId = savedCareerEraId(target ?? undefined) ?? undefined;
    /* Round 1225: and a save whose first season plays a real fixture list
       fetches that list first, in the same wait. The Premier League's list
       rides with the engine, so nothing changes for it. */
    const fixtureKey = savedCareerFixtureKey(target ?? undefined);
    if (eraRostersLoaded(eraId) && realLeagueFixturesLoaded(fixtureKey)) {
      openAfterLoad();
      return () => { alive = false; };
    }
    setBootError(null);
    Promise.all([ensureEraRosters(eraId), ensureRealLeagueFixtures(fixtureKey)]).then(
      () => { if (alive) openAfterLoad(); },
      () => {
        if (!alive) return;
        /* Round 832 review: a retry the player asked for reloads the page,
           because Chromium never fetches a failed chunk again in the same
           page (see reloadToRetryChunk). The first failure only shows the
           notice; offline, the notice stays. */
        if (bootTry > 0 && reloadToRetryChunk()) return;
        setBootNoun(eraRostersLoaded(eraId) ? 'fixture list' : 'squads');
        setBootError(eraById(eraId).label);
      },
    );
    return () => { alive = false; };
  }, [bootTry, slotEpoch, lockWrite]);

  /* Round 634: whether the last write was refused. saveCareer swallowed every
     throw until this round, so a browser out of storage for this site, or one
     blocking it, dropped the career on the floor and the player was told
     nothing ("Manager career doesnt save if you leave the website", filed
     2026-09-13). True from the first refused write until one succeeds, and
     the page shows a plain banner while it is true. */
  const rollover = useRef<{ next: CareerState; source: ClubManagerCheckpointSource; release?: () => void } | null>(null);
  const forgetRollover = useCallback(() => {
    rollover.current?.release?.();
    rollover.current = null;
  }, []);
  const lastWritten = useRef<CareerState | null>(null);
  const note = useCallback((ok: boolean) => setSaveFailed(!ok), []);
  /* Round 1323: the write, reported: a refusal because another tab moved the
     career on raises the notice and leaves saveFailed as it was. */
  const persist = useCallback((c: CareerState): boolean => {
    const locked = hasCareerSaveLock();
    if (locked && (!holdsActiveSlot() || readActiveRaw() !== activeRaw.current || movedOn())) {
      setSaveMoved(true);
      return false;
    }
    const pending = rollover.current;
    const source = pending && pending.source.slot === ownSlot.current && c.season === pending.next.season
      && c.worldSeed === pending.next.worldSeed && c.startYear === pending.next.startYear && c.eraId === pending.next.eraId
      ? pending.source : null;
    const storage = source ? browserStorage() : null;
    if (storage && source && !checkpointSourceIsCurrent(storage, source)) {
      pending?.release?.();
      setSaveMoved(true);
      return false;
    }
    const ok = source ? !!storage && saveCareer(c, {
      ownsClaim: () => checkpointClaimIsCurrent(storage, source),
      acknowledge: raw => { keepClubManagerCheckpoint(storage, source, raw); },
    }) : locked ? saveCareer(c, {
      ownsClaim: () => holdsActiveSlot() && readActiveRaw() === activeRaw.current,
      acknowledge: raw => { activeRaw.current = raw; },
    }) : saveCareer(c);
    if (ok) {
      activeRaw.current = readActiveRaw();
      lastWritten.current = c;
      if (source) forgetRollover();
    }
    if (!ok && storage && source && !checkpointSourceIsCurrent(storage, source)) {
      pending?.release?.();
      setSaveMoved(true);
      return false;
    }
    if (!ok && pending && source && !pending.release && !locked) {
      pending.release = holdPendingSave(() => {
        const latest = careerRef.current;
        return !!latest && holdsActiveSlot() && persist(latest);
      });
    }
    if (ok || !movedOn()) note(ok);
    return ok;
  }, [note, movedOn, forgetRollover, holdsActiveSlot]);
  const queued = useRef<{ career: CareerState; outcome: Promise<boolean> } | null>(null);
  const ordinaryHold = useRef<(() => void) | null>(null);
  const releaseOrdinaryHold = useCallback(() => {
    ordinaryHold.current?.();
    ordinaryHold.current = null;
  }, []);
  const queueCareerSave = useCallback(function queueCareerSave(c: CareerState): ClubManagerSaveResult {
    if (!hasCareerSaveLock()) return persist(c);
    if (queued.current?.career === c) return queued.current.outcome;
    if (lastWritten.current === c && holdsActiveSlot() && readActiveRaw() === activeRaw.current && !movedOn()) {
      releaseOrdinaryHold();
      return true;
    }
    ordinaryHold.current ??= holdPendingSave(() => {
      const latest = careerRef.current;
      if (!latest || !holdsActiveSlot() || movedOn()) return true;
      return queueCareerSave(latest) === true;
    });
    const request = lockWrite(() => careerRef.current === c && persist(c), false);
    if (!(request instanceof Promise)) return request;
    const outcome = request.then(saved => {
      if (queued.current?.career === c) {
        queued.current = null;
        if (saved || movedOn()) releaseOrdinaryHold();
      }
      return saved;
    });
    queued.current = { career: c, outcome };
    return outcome;
  }, [holdsActiveSlot, lockWrite, movedOn, persist, releaseOrdinaryHold]);
  const managedMatchDraft = useRef<{
    source: CareerState;
    next: CareerState;
    publish: () => void;
    release?: () => void;
  } | null>(null);
  const clearManagedMatchDraft = useCallback(() => {
    managedMatchDraft.current?.release?.();
    managedMatchDraft.current = null;
  }, []);
  const writeManagedMatch = useCallback((draft: NonNullable<typeof managedMatchDraft.current>) => {
    if (careerRef.current !== draft.source || !holdsActiveSlot() || movedOn()) return false;
    if (!persist(draft.next)) {
      if (!managedMatchDraft.current && !movedOn()) {
        managedMatchDraft.current = { ...draft, release: holdPendingSave(() => false) };
      }
      return false;
    }
    clearManagedMatchDraft();
    careerRef.current = draft.next;
    draft.publish();
    return true;
  }, [clearManagedMatchDraft, holdsActiveSlot, movedOn, persist]);
  const publishMatchAdvance = useCallback((source: CareerState, next: CareerState, publish: () => void) => {
    const fencedLeague = usesClubManagerLeagueReceipts(source);
    const fencedCup = clubManagerCupReceiptInRange(source, next.week);
    const cupWeek = fencedCup ? source.calendar.findIndex(entry => entry.type === 'cup' && entry.cupRound === 'R16') : -1;
    if ((fencedLeague || fencedCup) && next.resultLog?.some(result => result.week >= source.week && result.week < next.week
      && ((fencedLeague && result.competition === 'league') || (fencedCup && result.competition === 'cup' && result.week === cupWeek)))) {
      return writeManagedMatch({ source, next, publish });
    }
    publish();
    return true;
  }, [writeManagedMatch]);
  const retrySave = useCallback(() => {
    const draft = managedMatchDraft.current;
    if (draft) return actionWrite(() => writeManagedMatch(draft), false);
    const current = careerRef.current;
    return !current || !holdsActiveSlot() || movedOn() || queueCareerSave(current);
  }, [actionWrite, holdsActiveSlot, movedOn, queueCareerSave, writeManagedMatch]);
  useEffect(() => {
    if (managedMatchDraft.current && (saveMoved || managedMatchDraft.current.source !== career)) clearManagedMatchDraft();
  }, [career, clearManagedMatchDraft, saveMoved]);
  useEffect(() => clearManagedMatchDraft, [clearManagedMatchDraft]);
  useEffect(() => {
    // Rollover holds its checkpoint immediately. Ordinary writes use the same reload protection while refused.
    if (saveFailed && !saveMoved && !rollover.current?.release && !hasCareerSaveLock()) return holdPendingSave(() => retrySave() === true);
  }, [saveFailed, saveMoved, retrySave]);
  useEffect(() => { if (saveMoved) releaseOrdinaryHold(); }, [saveMoved, releaseOrdinaryHold]);
  useEffect(() => releaseOrdinaryHold, [releaseOrdinaryHold]);
  /* Round 634 review: why the last press on the transfer desk did nothing, in
     the engine's own words (doorRefusal, loanOutRefusal), or null when it went
     through. A refused press used to be a dead button. */
  const [deskNote, setDeskNote] = useState<string | null>(null);
  const [positionBlock, setPositionBlock] = useState<{ career: CareerState; message?: string } | null>(null);
  const positionNotice = career && positionBlock?.career === career
    ? positionBlock.message ?? 'This match could not continue. Its saved positioning data needs review. Your saved data has been kept.'
    : null;

  // Persist the career on every change.
  useLayoutEffect(() => {
    if (career && hasCareerSaveLock() && holdsActiveSlot()) void queueCareerSave(career);
  }, [career, queueCareerSave, holdsActiveSlot]);
  useEffect(() => {
    if (!career) return;
    if (!holdsActiveSlot()) {
      /* Round 928 review: another tab switched managers. This career was
         parked by that switch, as it stood at its last write, so nothing is
         lost by not writing it; writing it would put it over the other one.
         The page goes back to the slots, as read now, and says why. */
      setCareer(null);
      setReport(null);
      setSummary(null);
      setPendingClub(null);
      setDeskNote(null);
      setSlots(readSlots());
      setSlotNote('You switched managers in another tab, so this one has stepped back to your managers. Pick one to carry on.');
      setPhase('resume');
      return;
    }
    if (!hasCareerSaveLock()) persist(career);
  }, [career, persist, holdsActiveSlot]);

  /* ---------- Round 567: and persist it when the page goes away ---------- */

  /*
   * The effect above is the ordinary write and it is reliable for everything
   * done while the page is up: measured across 23 transitions (a club chosen,
   * a shape, an XI, a training plan, a role, a transfer status, a ticket
   * price, a negotiation, a signing, a match, a half time, a quick sim, a run
   * of weeks) the save on disk was byte identical to the career in memory
   * after every single one.
   *
   * What it cannot do is write a change that is decided at the moment the page
   * is going. A setCareer from a pagehide listener, a visibilitychange
   * listener or an unmount cleanup is a state update on a tree React is
   * tearing down: it never commits, so the effect keyed on `career` never
   * runs, so nothing reaches localStorage.
   *
   * That is not hypothetical. Round 543 added exactly such a handler to the
   * live match viewer for the clock, for the case it names in its own comment,
   * "tapping Back, or the DoUKnowBall logo, or any nav link". Measured on the
   * shipped code: the viewer on screen in the 19th minute, the save still at
   * minute 0, and still at 0 after the route unmounted, so the half was
   * replayed from the start. It worked only when the viewer alone unmounted
   * and the page stayed, which is the one case it was not written for.
   *
   * Keep the last career readable during teardown. The legacy path saves it
   * directly. The lock-backed path remembers only the reached clock, paired
   * with the last confirmed active save.
   */
  useEffect(() => { if (!hasCareerSaveLock()) careerRef.current = career; }, [career]);
  const recruitmentCurrent = useRef<CareerState | null>(null);
  const penaltyCurrent = useRef<CareerState | null>(null);
  useLayoutEffect(() => {
    recruitmentCurrent.current = phase === 'hub' ? career : null;
    penaltyCurrent.current = phase === 'halftime' ? career : null;
    return () => { recruitmentCurrent.current = null; penaltyCurrent.current = null; };
  }, [career, phase]);

  useEffect(() => {
    /* Round 634: the same write, and it reports. A refused write at pagehide
       cannot reach the screen (the page is going), but one at a tab switch
       can, and the banner is there when the tab comes back. Same career,
       same bytes, so a write that repeats the effect's own is harmless. */
    /* Round 928 review: and never once another tab has switched managers
       (holdsActiveSlot): closing this page must not write its career over
       the one that tab switched in. */
    /* Round 1323: and never once another tab has played this career on since
       (the fence inside saveCareer refuses it), which is the clobber that
       wiped three matches when an old tab was closed. */
    const write = () => {
      const c = careerRef.current;
      if (c && !managedMatchDraft.current && holdsActiveSlot() && !hasCareerSaveLock()) persist(c);
    };
    const onHidden = () => { if (document.visibilityState === 'hidden') write(); };
    window.addEventListener('pagehide', write);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', write);
      document.removeEventListener('visibilitychange', onHidden);
      /* Leaving the route is the same event as leaving the site as far as this
         hook is concerned: both end with no render left to run. Writing the
         career it is holding costs one localStorage write and closes the gap
         between a commit and the passive effect that would have saved it. */
      write();
      forgetRollover();
      /* Round 1323: the last write is done, so this page holds nothing now.
         Review: except a page another tab has moved on. React runs this
         cleanup before its children's, and the live viewer's own unmount
         write (Round 543's onMark, through markMinute) comes after it:
         released, that write is a claim and puts this stale career back over
         the other tab's (a stale tab left by Back mid match wiped three
         matches). Held, saveCareer refuses it. The release waits for the end
         of this commit, and is dropped if a page has adopted the save since. */
      if (!saveFence.moved(SAVE_KEY)) saveFence.release(SAVE_KEY);
      else queueMicrotask(() => { if (saveFence.moved(SAVE_KEY)) saveFence.release(SAVE_KEY); });
    };
  }, []);

  /* ---------- derived ---------- */
  const market: MarketPlayer[] = useMemo(
    /* Round 1344: the screen's market also lists a man another club bought this season at his new club (refused
       until the summer), so the search finds him where he went. */
    /* Round 1501: the market as it is listed to you, marked by the level (the same array on Normal). */
    () => (career ? marketForMe(career, marketForScreen(career)) : []),
    [career],
  );
  const nextFx: NextFixtureInfo | null = useMemo(
    () => (career ? nextFixture(career) : null),
    [career],
  );
  const tableRows: TableRow[] = useMemo(
    () => (career ? sortedLeagueTable(career) : []),
    [career],
  );
  const myPosition = useMemo(
    () => (career ? leaguePosition(career) : 0),
    [career],
  );
  /* Round 157: everything the pre-match facts screen shows, derived from the
     save itself: real form, real head-to-head, the engine's own odds. */
  /* Round 1522: the tactics module, loaded when this career needs it (the odds read the instructions through it,
     so the facts are worked out again once it is in). */
  const [tacticsIn, setTacticsIn] = useState(() => tacticsImpl() !== null);
  const [tacticsFailed, setTacticsFailed] = useState(false);
  useEffect(() => {
    if (tacticsIn || !needsTactics(career)) return;
    let live = true;
    loadTactics().then(() => { if (live) setTacticsIn(true); }, () => { if (live) setTacticsFailed(true); });
    return () => { live = false; };
  }, [career, tacticsIn]);
  /* Round 1522 review: a tap on Play, Quick Sim, the calendar or Second half made while the module is still on its
     way is held and played the moment it lands (the last one wins, and only on the career it was made on), and a
     module that cannot load says so on the page instead of leaving the tap dead. The live and dressing room actions
     need no hold: only the live screen and the dressing room call them, and both import the module. */
  const tacticsHeld = useRef<{ c: CareerState; run: () => void } | null>(null);
  const heldForTactics = useCallback((run: () => void, kickoffOrder = false): boolean => {
    const c = careerRef.current;
    if (!c || (kickoffOrder ? tacticsImpl() !== null : !tacticsWait(c))) return false;
    tacticsHeld.current = { c, run };
    loadTactics().then(() => setTacticsIn(true), () => setTacticsFailed(true));
    return true;
  }, []);
  useEffect(() => {
    const h = tacticsHeld.current;
    if (!tacticsIn || !h) return;
    tacticsHeld.current = null;
    if (careerRef.current === h.c) h.run();
  }, [tacticsIn]);
  const facts: MatchFacts | null = useMemo(
    () => (career && !career.live ? matchFacts(career) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [career, tacticsIn],
  );

  /* ---------- lifecycle actions ---------- */
  const resume = useCallback(() => {
    if (!career) { setPhase('clubSelect'); return; }
    const next = phaseFor(career);
    if (next === 'seasonEnd') setSummary(career.pendingSummary);
    setPhase(next);
    setActiveTab('overview');
  }, [career]);

  /** Round 1343: retire. The write comes first: only a retired career the disk holds moves the page to the
   *  farewell. Refused (another tab moved the career on, or no room) the page stays where it was, the notice or the
   *  banner already up. True when it retired. The rule comes in from the door (retireCareer in
   *  clubManagerRetire.ts), so the hook's first load does not carry that module. */
  const retire = useCallback((make: (c: CareerState) => CareerState | null) => actionWrite(() => {
    const now = careerRef.current;
    if (!now || !holdsActiveSlot()) return false;
    const next = make(now);
    if (next && !next.retired) return false;
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    setPhase('retired');
    setActiveTab('overview');
    return true;
  }, false), [actionWrite, holdsActiveSlot, persist]);

  /* ---------- Round 928: the manager slots ---------- */

  /* The career in memory is written before anything moves, and handed to the
     swap as the copy to park, so the parked career is the freshest one. Then
     careerRef is emptied synchronously, for Round 567's reason: the pagehide
     write must never put the outgoing career back over the incoming one.
     Review: a page whose slot another tab has moved hands nothing in, so the
     swap parks what SAVE_KEY really holds (that tab's career) under the slot
     it really belongs to. */
  const leaveActive = useCallback((slot: number): boolean => {
    /* Round 1323: a stale page swaps nothing; the notice says why. */
    if (movedOn()) return false;
    const out = holdsActiveSlot() ? careerRef.current : null;
    const expectingCheckpoint = rollover.current !== null;
    const pendingSaveFailed = out && expectingCheckpoint ? !persist(out) : false;
    if (out && !expectingCheckpoint) {
      if (hasCareerSaveLock()) persist(out);
      else saveCareer(out);
    }
    if (pendingSaveFailed || !switchSlot(slot, out)) {
      setSlotNote('This browser would not save the switch, so nothing moved. Your managers are all where they were. Free up some site storage and try again.');
      setSlots(readSlots());
      return false;
    }
    ownSlot.current = slot;
    activeRaw.current = readActiveRaw();
    lastWritten.current = null;
    forgetRollover();
    /* Round 1515: the kept aside card asks its offer again, for this slot (the slot marks key is the event's name). */
    dispatchEvent(new Event(SET_ASIDE_SLOT_KEY));
    setSlotNote(null);
    careerRef.current = null;
    setCareer(null);
    setReport(null);
    setSummary(null);
    setPendingClub(null);
    /* Review: the transfer desk's last refusal was about the outgoing club. */
    setDeskNote(null);
    return true;
  }, [holdsActiveSlot, movedOn, persist, forgetRollover]);

  /* Review: once another tab has switched managers, the career this page
     holds sits parked in its slot as of its last write, so the copy in memory
     is let go. Kept, its week and board were shown on the other career's tile. */
  const letGoIfStale = useCallback(() => {
    if (!careerRef.current || holdsActiveSlot()) return;
    forgetRollover();
    careerRef.current = null;
    setCareer(null);
    setReport(null);
    setSummary(null);
  }, [holdsActiveSlot, forgetRollover]);

  /* Review: the managers screen follows a change another tab makes to the
     slots, so its tiles never offer what is no longer there. Only while it is
     on screen, since every career write in another tab fires this. */
  useEffect(() => {
    if (phase !== 'resume') return;
    const onStorage = () => { letGoIfStale(); setSlots(readSlots()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [phase, letGoIfStale]);

  /* Round 1323: and in EVERY phase, a write another tab makes to this career
     puts the notice up at once (the fence key moves on every game write; a
     person or a walk editing the save by hand moves nothing). A page back from
     the back forward cache missed the events, and a tab coming back into view
     is the moment the player looks, so both check as well. */
  useEffect(() => {
    const fenceKey = fenceKeyOf(SAVE_KEY);
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === fenceKey) movedOn(); };
    const onShow = () => { movedOn(); };
    const onVisible = () => { if (document.visibilityState === 'visible') movedOn(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [movedOn]);

  /** Continue a slot's career. The active one opens straight away; a parked
   *  one is swapped in and opened through the boot, era squads first. */
  const openSlot = useCallback((slot: number) => actionWrite(() => {
    if (slot === activeSlot() && holdsActiveSlot() && career) { resume(); return; }
    if (!leaveActive(slot)) return;
    goStraightIn.current = true;
    setPhase('boot');
    setSlotEpoch(n => n + 1);
  }, undefined), [actionWrite, career, resume, leaveActive, holdsActiveSlot]);

  /** A new manager in an empty slot: the current career is parked, and the
   *  picker starts a fresh one that lands in this slot. */
  const newInSlot = useCallback((slot: number) => actionWrite(() => {
    /* Only ever an empty or unreadable slot: a career is deleted on purpose,
       behind the screen's confirm, never by starting over it. */
    if (readSlots()[slot - 1]?.summary) {
      /* Review: only a tile drawn before another tab filled this slot gets
         here. Show the slots as they are now and say why nothing happened. */
      setSlots(readSlots());
      setSlotNote('That slot holds a career now, so nothing was started over it. Here are your managers as they stand.');
      return;
    }
    /* Round 1323: a stale page clears nothing; the notice says why. */
    if (movedOn()) return;
    const damaged = !!readSlots()[slot - 1]?.damaged;
    if (slot !== activeSlot() && !leaveActive(slot)) return;
    /* Round 1323: an unreadable save is never thrown away. Its bytes are set
       aside to a backup first, the error boundary's own fresh start, so the
       restore card offers it back; with no room for the copy nothing is
       cleared and the managers screen says so. */
    if (damaged) {
      const entry = CONTINUE_SAVES.find(e => e.saveKey === SAVE_KEY);
      if (!entry || !setAsideSave(entry, browserStorage()).ok) {
        setSlots(readSlots());
        setSlotNote('This browser had no room to keep a copy of that save, so nothing was cleared. Free up some site storage and try again.');
        setPhase('resume');
        return;
      }
    }
    /* Clears the engine's registrations; SAVE_KEY is already empty for a
       slot just switched to, and a damaged active one is cleared for good
       (the screen asks first). The career the picker starts is this slot's. */
    clearCareer();
    activeRaw.current = readActiveRaw();
    lastWritten.current = null;
    if (hasCareerSaveLock() && activeRaw.current !== null) {
      setSlotNote('This browser could not clear the slot. Your manager is still saved there.');
      return;
    }
    /* Round 1513: a new career never finds an old one's save points. */
    clearSlotPoints(slot);
    forgetRollover();
    ownSlot.current = slot;
    careerRef.current = null;
    setCareer(null);
    setDeskNote(null);
    setSlots(readSlots());
    setPhase('clubSelect');
  }, undefined), [actionWrite, leaveActive, movedOn, forgetRollover]);

  /** Delete one slot's career for good (the screen asks first). */
  const removeSlot = useCallback((slot: number) => {
    const expected = readSlotSave(slot);
    return actionWrite(() => {
      const locked = hasCareerSaveLock();
      if (locked && readSlotSave(slot) !== expected) {
        setSlots(readSlots());
        setSlotNote('That manager changed before it could be removed. Check your slots and try again.');
        return;
      }
      if (slot === activeSlot()) {
        clearCareer();
        activeRaw.current = readActiveRaw();
        lastWritten.current = null;
        if (locked && activeRaw.current !== null) {
          setSlotNote('This browser could not remove that manager. The save is still in its slot.');
          return;
        }
        forgetRollover();
        ownSlot.current = slot;
        careerRef.current = null;
        setCareer(null);
        setReport(null);
        setSummary(null);
      } else {
        deleteSlot(slot);
        if (locked && readSlotSave(slot) !== null) {
          setSlotNote('This browser could not remove that manager. The save is still in its slot.');
          return;
        }
      }
      /* Round 1513: the career's save points and its score record go with it. */
      clearSlotPoints(slot);
      const views = readSlots();
      setSlots(views);
      setSlotNote(null);
      if (!views.some(v => v.summary || v.damaged)) setPhase('clubSelect');
    }, undefined);
  }, [actionWrite, forgetRollover]);

  /** Back to the slots screen from inside a career, or from an era whose
   *  squads would not load (review: that screen had no way back). */
  const refreshSlots = useCallback(() => setSlots(readSlots()), []);

  const showSlots = useCallback(() => actionWrite(() => {
    incomingSlot.current = undefined;
    const write = rollover.current || hasCareerSaveLock() ? persist : saveCareer;
    if (careerRef.current && holdsActiveSlot() && !write(careerRef.current)) movedOn();
    letGoIfStale();
    setBootError(null);
    setSlots(readSlots());
    setSlotNote(null);
    setPhase('resume');
  }, undefined), [actionWrite, holdsActiveSlot, letGoIfStale, movedOn, persist]);

  /* Start a new manager: from the season's end, from Start New Career once
     sacked, and from the farewell. Before Round 928 the first two wiped the
     career in one tap; the review found they still did after the slots came
     in, which is exactly what the round promised would stop. Now the career
     stays in its slot (Delete on the managers screen is the only way to remove
     one, and since Round 1343 retire above is the way to end one) and the new
     one starts in an empty slot. With all three taken, the managers screen
     says so. */
  const startNew = useCallback(() => {
    const empty = readSlots().find(v => !v.summary && !v.damaged);
    if (empty) { newInSlot(empty.slot); return; }
    showSlots();
    setSlotNote('All three slots hold a career. Delete one you are done with to make room for a new manager.');
  }, [newInSlot, showSlots]);

  /* Round 1225: a league with a real first season fixture list keeps it in a
     small file of its own. The page asks for it when a club is tapped (it
     passes the picked era), while the dugout step is on screen, so the career
     starts on it without a wait. fixtureFetch is that fetch while it is out.
     Round 1225 review: what a file that will not load does, said as it is.
     The first failed chunk in a tab, online, meets the site's stale chunk rule
     (reloadOnceForStaleChunk in src/lib/freshBuild.ts): the page reloads to
     pick up the new build, the picker starts over and the next pick gets its
     list. Only after that, offline, or with session storage blocked does the
     failure reach confirmClub below, which then says so and asks. */
  const fixtureFetch = useRef<{ key: string; done: Promise<void> } | null>(null);
  /* Round 1225 review: a career whose start is waiting for its list. startWait
     is what the page shows (the season's label, and whether the list has
     failed or run out of time); startHold is the start itself, kept so the
     player's answer can finish it. Leaving the page drops it: the review found
     the first version began the career up to eight seconds later whatever
     page was on screen by then. */
  const [startWait, setStartWait] = useState<{ label: string; failed: boolean } | null>(null);
  const startHold = useRef<StartHold | null>(null);
  const dropStartHold = useCallback(() => {
    const hold = startHold.current;
    if (hold?.timer) clearTimeout(hold.timer);
    startHold.current = null;
    return hold;
  }, []);
  useEffect(() => () => { dropStartHold(); }, [dropStartHold]);
  const chooseClub = useCallback((clubName: string, eraId?: string) => {
    if (clubName && (!ordinaryClubAllowed(clubName) || (eraId && isHistoricEra(eraId) && kLeagueMember(clubName)))) return;
    if (eraId && eraId !== DEFAULT_ERA_ID && isScopedStarterClub(clubName)) return;
    setPendingClub(clubName);
    const key = clubName && eraId ? startFixtureKey(clubName, eraId) : null;
    fixtureFetch.current = key && !realLeagueFixturesLoaded(key) ? { key, done: ensureRealLeagueFixtures(key).catch(() => undefined) } : null;
  }, []);

  /* Round 132: the era rides in from the picker. Nothing passed means the
     current era, which is the world this game has always started in.
     Round 303: the optional manager spec rides the same way; absent means
     the second person career this has always been. */
  /* Round 964: and so does a world editor edit, null or absent for the real world.
     It passes validWorldEdit on the way in, so an edit the editor could not
     have made (a club in two leagues, a league the wrong size) starts the
     real world rather than a broken one. */
  /* Round 1342: and the Dugout step's career options (No sacking), applied
     after the takeover; absent is the career startCareer made, untouched. */
  const confirmClub = useCallback((eraId?: string, manager?: ManagerSpec, entry?: MidSeasonEntry, worldEdit?: Record<string, string[]> | null, setup?: CareerSetup) => {
    if (!pendingClub) return;
    const club = pendingClub, era = eraId ?? DEFAULT_ERA_ID, edit = validWorldEdit(worldEdit ?? null);
    if (!ordinaryClubAllowed(club) || (isHistoricEra(era) && kLeagueMember(club))) return;
    if (isScopedStarterClub(club) && (era !== DEFAULT_ERA_ID || edit)) return;
    const begin = () => {
      const fresh = startCareer(club, era, undefined, manager, undefined, edit, CAREER_RULES);
      fresh.worldId = newSimulationWorldId();
      /* Round 549: a mid season takeover plays the run-in first, under the
         manager before you, and hands the club over where it stands. */
      const s = setUpCareer(entry ? startMidSeason(fresh, entry) : beginLeagueCoachSeason(fresh), setup, rebuildBoardAsks);
      clearSlotPoints(activeSlot());
      setCareer(s);
      setActiveTab('overview');
      setPhase('hub');
    };
    /* Round 1225: startCareer opens a career on its league's real list only
       when that list is here. It nearly always is (the club tap asked for
       it). When that fetch is still out, wait for it on a screen that says
       what it is waiting for. A caller that never asked for the list (a test
       that drives this hook taps a club with no era) starts at once, on
       generated fixtures, exactly as before this round.
       Round 1225 review: a list that failed, or is still out after eight
       seconds, no longer starts the career on generated fixtures without a
       word. Help and What's New promise the real list, so the page says the
       list did not load and the player picks: try again, or start on
       generated fixtures (retryStart and startWithoutList below). A list
       that turns up while the notice is on screen starts the career on it. */
    const fixtureKey = edit ? null : startFixtureKey(club, era);
    const fetching = fixtureFetch.current;
    if (!fixtureKey || realLeagueFixturesLoaded(fixtureKey) || !fetching || fetching.key !== fixtureKey) { begin(); return; }
    const label = eraById(era).label;
    dropStartHold();
    const hold: StartHold = {
      key: fixtureKey,
      begin,
      over: false,
      timer: null,
      settle: () => {
        if (startHold.current !== hold) return;   /* answered already, or the page was left */
        if (hold.timer) { clearTimeout(hold.timer); hold.timer = null; }
        if (realLeagueFixturesLoaded(fixtureKey)) { startHold.current = null; setStartWait(null); begin(); }
        else setStartWait({ label, failed: true });
      },
    };
    startHold.current = hold;
    setStartWait({ label, failed: false });
    setPhase('boot');
    fetching.done.then(() => { hold.over = true; hold.settle(); });
    hold.timer = setTimeout(hold.settle, 8000);
  }, [pendingClub, dropStartHold]);

  /* Round 1225 review: Try again on that notice. A fetch that failed stays
     failed for the life of the page in Chromium (see reloadToRetryChunk), so
     asking again means a new page: the picker starts over there, and nothing
     had been saved yet. Offline that reload is refused and the notice stays.
     A fetch that is only slow is still out, so it gets another eight seconds. */
  const retryStart = useCallback(() => {
    const hold = startHold.current;
    if (!hold) return;
    if (realLeagueFixturesLoaded(hold.key)) { hold.settle(); return; }
    if (hold.over) { reloadToRetryChunk(); return; }
    setStartWait(w => (w ? { ...w, failed: false } : w));
    if (hold.timer) clearTimeout(hold.timer);
    hold.timer = setTimeout(hold.settle, 8000);
  }, []);

  /* And the other answer: start now, on the game's own generated fixtures.
     startCareer gives no key while the list is not here, so the Calendar
     claims nothing it cannot show. */
  const startWithoutList = useCallback(() => {
    const hold = dropStartHold();
    if (!hold) return;
    setStartWait(null);
    hold.begin();
  }, [dropStartHold]);

  /* Round 154: founding your own club skips the pending-club dance, because
     the create form is its own confirmation. */
  const confirmCustomClub = useCallback((eraId: string | undefined, spec: CustomClubSpec, manager?: ManagerSpec, entry?: MidSeasonEntry, setup?: CareerSetup) => {
    const fresh = startCareer(spec.name, eraId ?? DEFAULT_ERA_ID, spec, manager, undefined, undefined, CAREER_RULES);
    fresh.worldId = newSimulationWorldId();
    const s = setUpCareer(entry ? startMidSeason(fresh, entry) : beginLeagueCoachSeason(fresh), setup, rebuildBoardAsks);
    clearSlotPoints(activeSlot());
    setCareer(s);
    setPendingClub(null);
    setActiveTab('overview');
    setPhase('hub');
  }, []);

  const setCustomShape = useCallback((formationIndex: number, points: readonly CustomShapePoint[] | null) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.live || now.retired || now.sacked || now.wilderness) return false;
    if (!Number.isSafeInteger(formationIndex) || formationIndex < 0 || formationIndex !== now.formationIndex) return false;
    const formation = FORMATIONS[formationIndex];
    if (!formation || formation.slots.length !== 11) return false;
    const hasShape = Object.prototype.hasOwnProperty.call(now, 'customShape');
    if (hasShape && !readCustomShape(now.customShape, formationIndex, formation.slots)) return false;
    let next: CareerState;
    if (points === null) {
      if (!hasShape) return false;
      next = { ...now };
      delete next.customShape;
    } else {
      const shape = readCustomShape({ v: 1, formationIndex, points }, formationIndex, formation.slots);
      if (!shape) return false;
      next = { ...now, customShape: { v: 1, formationIndex, points: shape.points.map(point => ({ x: point.x, y: point.y })) } };
    }
    if (!persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  /* ---------- tactics ---------- */
  const saveMatchPlan = useCallback((slot: number, name: string) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.retired) return false;
    const next = savePlan(now, slot, name);
    if (next === now || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const applyMatchPlan = useCallback((slot: number) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.retired) return false;
    const hasShape = Object.prototype.hasOwnProperty.call(now, 'customShape');
    if (hasShape) {
      const formation = Number.isSafeInteger(now.formationIndex) && now.formationIndex >= 0 ? FORMATIONS[now.formationIndex] : undefined;
      if (!formation || !readCustomShape(now.customShape, now.formationIndex, formation.slots)) return false;
    }
    const next = applyPlan(now, slot);
    if (next === now) return false;
    if (!persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const deleteMatchPlan = useCallback((slot: number) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.retired) return false;
    const next = deletePlan(now, slot);
    if (next === now || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const setFormationIndex = useCallback((idx: number) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.retired || now.sacked || now.wilderness) return false;
    if (!Number.isSafeInteger(idx) || idx < 0) return false;
    const to = FORMATIONS[idx];
    if (!to || idx === now.formationIndex) return false;
    const from = FORMATIONS[now.formationIndex] ?? FORMATIONS[0];
    const hasShape = Object.prototype.hasOwnProperty.call(now, 'customShape');
    if (hasShape && (now.live || !Number.isSafeInteger(now.formationIndex) || now.formationIndex < 0
      || FORMATIONS[now.formationIndex] !== from || !readCustomShape(now.customShape, now.formationIndex, from.slots))) return false;
    const { xiIds, xiDuties } = carryAcross(now, from, to);
    const next = { ...now, formationIndex: idx, xiIds, xiDuties };
    if (hasShape) delete next.customShape;
    if (!persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  /* ---------- Round 505: duties, set pieces and the second position ---------- */
  /** The duty on a slot of the current shape, or null to clear it. The engine refuses one the slot's line does not offer. */
  const setSlotDuty = useCallback((slotIdx: number, duty: Duty | null) => {
    setCareer(prev => (prev ? setDuty(prev, slotIdx, duty) ?? prev : prev));
  }, []);

  /** Hand a set piece job (or the armband) to a man; null hands it back to the auto pick. */
  const assignSetPiece = useCallback((key: SetPieceKey, playerId: string | null) => {
    setCareer(prev => (prev ? setSetPiece(prev, key, playerId) ?? prev : prev));
  }, []);

  const autoPickSetPieces = useCallback(() => {
    setCareer(prev => (prev ? autoSetPieces(prev) : prev));
  }, []);

  const setShirtNumber = useCallback((playerId: string, number: number | null, swapWith?: string) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now) return false;
    const next = assignShirtNumber(now, playerId, number, swapWith);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  /** Round 782: the shootout order, player ids in kicking order; an empty list clears it. A bad id leaves the save alone. */
  const setShootoutOrderIds = useCallback((ids: string[], expected?: CareerState) => {
    if (expected && (phase !== 'hub' || !holdsActiveSlot())) return;
    setCareer(prev => (prev && (!expected || prev === expected) ? setShootoutOrder(prev, ids) ?? prev : prev));
  }, [phase, holdsActiveSlot]);

  /** Put an outfielder to work on a second position. A refusal leaves the save alone; the screen prints why. */
  const retrain = useCallback((playerId: string, to: Position, paused?: boolean, replace?: Position) => {
    setCareer(prev => (prev ? (replace === undefined
      ? startRetraining(prev, playerId, to, paused)
      : startRetraining(prev, playerId, to, paused, replace)) ?? prev : prev));
  }, []);

  const stopRetrain = useCallback((playerId: string) => {
    setCareer(prev => (prev ? stopRetraining(prev, playerId) : prev));
  }, []);

  const setMentality = useCallback((m: Mentality) => {
    setCareer(prev => (prev ? { ...prev, mentality: m } : prev));
  }, []);

  /* Round 1522: the four standing instructions, between matches (the engine refuses with a match on, and drops
     the field when all four are back on balanced). */
  const setTeamInstructions = useCallback((i: TeamInstructions, expected?: CareerState) => {
    setCareer(prev => (prev && (!expected || prev === expected) ? setInstructions(prev, i) ?? prev : prev));
  }, []);

  const setXiSlot = useCallback((slotIdx: number, playerId: string | null) => {
    setCareer(prev => {
      if (!prev) return prev;
      const xi = [...prev.xiIds];
      // Round 114: picking someone who is already in the XI now SWAPS the two
      // rather than leaving an empty hole where he used to stand, which is
      // what the drag on the pitch does and what everyone expects anyway.
      const at = playerId === null ? -1 : xi.findIndex(id => id === playerId);
      if (at >= 0 && at !== slotIdx) xi[at] = xi[slotIdx];
      xi[slotIdx] = playerId;
      return { ...prev, xiIds: xi };
    });
  }, []);

  /** Round 114: drag a player onto another spot and the two trade places. */
  const swapXiSlots = useCallback((a: number, b: number) => {
    setCareer(prev => {
      if (!prev) return prev;
      if (a === b) return prev;
      const xi = [...prev.xiIds];
      if (a < 0 || b < 0 || a >= xi.length || b >= xi.length) return prev;
      const held = xi[a];
      xi[a] = xi[b];
      xi[b] = held;
      return { ...prev, xiIds: xi };
    });
  }, []);

  const autoPick = useCallback((fresh = false) => {
    setCareer(prev => {
      if (!prev) return prev;
      return { ...prev, xiIds: autoPickXI(withUpcomingMatchAvailability(prev).squad, FORMATIONS[prev.formationIndex], fresh) };
    });
  }, []);

  /* ---------- season progression ---------- */
  const canSettle = useCallback((source: CareerState) =>
    !managedMatchDraft.current && careerRef.current === source && holdsActiveSlot() && !movedOn(), [holdsActiveSlot, movedOn]);

  const settleSeason = useCallback((source: CareerState, finished: CareerState) => {
    if (!canSettle(source)) return;
    const { state, summary: review } = finishSeason(finished);
    publishMatchAdvance(source, state, () => {
      careerRef.current = state;
      if (postsScore(state)) recordCompletion('/club-manager', review.seasonScore);
      else recordCompletion('/club-manager');
      creditSeason(state);
      setCareer(state);
      setSummary(review);
      setPhase('seasonEnd');
    });
  }, [canSettle, publishMatchAdvance]);

  const showMatchResult = useCallback((state: CareerState, result: MatchWeekReport) => {
    // A played match counts toward today. Only the season review posts a completion.
    if (postsScore(state)) recordActivity('/club-manager', currentSeasonScore(state));
    else recordActivity('/club-manager');
    recordStreakDay('/club-manager');
    setReport(result);
    setPhase('matchResult');
  }, []);

  const runEntry = useCallback((skipHalftime: boolean, benchOrder?: BenchOrder, flankPlan?: FlankPlan, phaseOrder?: PhaseOrder,
    analystMode?: AnalystMode, defensiveCorner?: DefensiveCornerOrder, dismissalPlan?: DismissalPlan, fitnessBenchPlan?: FitnessBenchPlan,
    lateEqualizerPlan?: LateEqualizerPlan) => {
    if (!career || !canSettle(career)) return;
    if (heldForTactics(() => { runEntry(skipHalftime, benchOrder, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan); },
      !!(flankPlan || phaseOrder || analystMode || dismissalPlan || fitnessBenchPlan || lateEqualizerPlan) && !career.live)) return;
    const advance = () => {
      if (!canSettle(career)) return;
      const res = playNextEntry(career, { skipHalftime, benchOrder, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan, ...cmVarGameAsk(CM_VAR_LIVE) });
      if (res.blocked === 'position-state-invalid') { setPositionBlock({ career }); return; }
      if (res.blocked === 'ucl-registration-cover') {
        setCareer(res.state);
        setPositionBlock({ career: res.state, message: UCL_COVER_NOTICE });
        return;
      }
      if (res.blocked === 'phase-order-unavailable') {
        setPositionBlock({ career, message: 'Your phase shapes could not start with this lineup. Check the team sheet, then choose a shape order again in Match Centre.' });
        return;
      }
      if (res.blocked === 'dismissal-plan-unavailable') {
        setPositionBlock({ career, message: 'Your red-card response needs an available starting attacker and, for a defensive change, a fit defender on the bench. Check the team sheet and try again.' });
        return;
      }
      if (res.blocked === 'fitness-bench-unavailable') {
        setPositionBlock({ career, message: 'Check your fitness substitution. It needs a starter and an eligible substitute for his position. Use one bench order per match.' });
        return;
      }
      if (res.blocked === 'late-equalizer-unavailable') {
        setPositionBlock({ career, message: 'This response needs the upcoming first-team match. Reopen Match Centre and try again.' });
        return;
      }
      if (res.blocked === 'defensive-corner-unavailable') {
        setPositionBlock({ career, message: 'Your corner assignment needs an available outfielder in the starting eleven. Reopen Match Centre to choose again.' });
        return;
      }
      if (res.blocked === 'analyst-unavailable') {
        setPositionBlock({ career, message: 'The analyst could not start a watch for this fixture. Reopen Match Centre for the current opponent.' });
        return;
      }
      if (res.kind === 'seasonOver') {
        settleSeason(career, res.state);
        return;
      }
      publishMatchAdvance(career, res.state, () => {
        careerRef.current = res.state;
        setCareer(res.state);
        if (res.kind === 'halftime') setPhase('halftime');
        else if (res.kind === 'window') {
          setActiveTab('transfers');
          setPhase('hub');
        } else if (res.kind === 'match' && res.report) showMatchResult(res.state, res.report);
      });
    };
    const fenced = usesClubManagerLeagueReceipts(career) || clubManagerCupReceiptInRange(career);
    return skipHalftime && fenced ? actionWrite(advance, undefined) : advance();
  }, [actionWrite, career, canSettle, heldForTactics, publishMatchAdvance, settleSeason, showMatchResult]);

  const play = useCallback((flankPlan?: FlankPlan, phaseOrder?: PhaseOrder, analystMode?: AnalystMode,
    defensiveCorner?: DefensiveCornerOrder, dismissalPlan?: DismissalPlan, fitnessBenchPlan?: FitnessBenchPlan, lateEqualizerPlan?: LateEqualizerPlan) =>
    runEntry(false, undefined, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan), [runEntry]);
  /** Round 157: the quick sim. One tap, full result, no dressing room stop. */
  const quickPlay = useCallback((order?: BenchOrder, flankPlan?: FlankPlan, phaseOrder?: PhaseOrder,
    analystMode?: AnalystMode, defensiveCorner?: DefensiveCornerOrder, dismissalPlan?: DismissalPlan, fitnessBenchPlan?: FitnessBenchPlan,
    lateEqualizerPlan?: LateEqualizerPlan) =>
    runEntry(true, order, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan), [runEntry]);

  /* Round 93: his calendar complaint. "u can click through and sim much
     faster... simulate through date or play match or whatever." Quick sim
     plays a run of fixtures back to back and only stops early for the things
     that genuinely need you: the transfer window, or the end of the season.
     The final match still surfaces its report so the run has a payoff.
     Round 399: a sacking ends the run too.
     Round 466: the loop itself now lives in src/lib/clubManagerCalendar.ts
     (simToWeek), because a tap on any day of the calendar runs the very same
     loop to that day, and it also stops when a club's approach lands. This
     runs it to a week and does what the screens need with how it stopped. */
  const simToWeek = useCallback((targetWeek: number, date?: CalDate) => {
    if (!career) return;
    if (heldForTactics(() => { simToWeek(targetWeek, date); })) return;
    const fenced = usesClubManagerLeagueReceipts(career) || clubManagerCupReceiptInRange(career, targetWeek);
    const advance = () => {
      if (managedMatchDraft.current || (fenced && !canSettle(career))) return;
      const options = cmVarGameAsk(CM_VAR_LIVE);
      const run = date ? runSimToDate(career, date, options) : runSimToWeek(career, targetWeek, options);
      if (!run) return;
      if (run.halt === 'position-state-invalid') { setPositionBlock({ career }); return; }
      if (run.halt === 'seasonOver') {
        settleSeason(career, run.state);
        return;
      }
      publishMatchAdvance(career, run.state, () => {
        setCareer(run.state);
        if (run.halt === 'ucl-registration-cover') {
          setPositionBlock({ career: run.state, message: UCL_COVER_NOTICE });
          setActiveTab('overview');
          setPhase('hub');
        } else if (run.halt === 'window') {
          setActiveTab('transfers');
          setPhase('hub');
        } else if (run.lastReport) showMatchResult(run.state, run.lastReport);
      });
    };
    return fenced ? actionWrite(advance, undefined) : advance();
  }, [actionWrite, career, canSettle, heldForTactics, publishMatchAdvance, settleSeason, showMatchResult]);

  const continueFromReport = useCallback(() => {
    if (!career) return;
    if (career.sacked) {
      if (career.wilderness || !canSettle(career)) return;
      /* Round 201: the sack opens the wilderness rather than closing the save. */
      const next = enterWilderness(career);
      careerRef.current = next;
      if (postsScore(career)) recordCompletion('/club-manager', currentSeasonScore(career));
      else recordCompletion('/club-manager');
      creditSeason(career);
      setCareer(next);
      setPhase('sacked');
      return;
    }
    if (career.week >= career.calendar.length) {
      settleSeason(career, career);
      return;
    }
    setReport(null);
    setActiveTab('overview');
    setPhase('hub');
  }, [career, canSettle, settleSeason]);

  const nextSeason = useCallback((acceptOfferClub?: string) => actionWrite(() => {
    if (!career || movedOn()) return;
    const source = !movedOn() && career.pendingSummary
      ? captureClubManagerCheckpoint(browserStorage(), ownSlot.current, career)
      : null;
    const s = startNextSeason(career, acceptOfferClub);
    if (s === career) return;
    const next = beginClubManagerSeason(s);
    forgetRollover();
    rollover.current = source && next.season === source.season + 1 ? { next, source } : null;
    if (hasCareerSaveLock()) {
      careerRef.current = next;
      void queueCareerSave(next);
    }
    setCareer(next);
    setSummary(null);
    setReport(null);
    setActiveTab('overview');
    setPhase('hub');
  }, undefined), [actionWrite, career, movedOn, forgetRollover, queueCareerSave]);

  const playNextNationalQualifier = useCallback((fixtureId: string) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'seasonEnd' || !holdsActiveSlot() || !now) return false;
    const next = playNationalQualifier(now, fixtureId);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const playNextNationalFinal = useCallback((fixtureId: string, mentality: Mentality) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'seasonEnd' || !holdsActiveSlot() || !now) return false;
    const next = playNationalFinal(now, fixtureId, mentality);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  /* ---------- transfers ---------- */
  /* Round 634 review: read off the career the player is looking at (the last
     commit), which is the one his press was made against. */
  const explain = useCallback((mp: MarketPlayer, door: MarketDoor) => {
    const now = careerRef.current;
    setDeskNote(now ? doorRefusal(now, mp, door) : null);
  }, []);

  const buy = useCallback((mp: MarketPlayer) => {
    explain(mp, 'buy');
    setCareer(prev => {
      if (!prev) return prev;
      const next = buyPlayer(prev, mp);
      return next ?? prev;
    });
  }, [explain]);

  /* Round 141: the instant sell action is gone. Selling is: transfer list
     him (setTransferStatus), let bids arrive, accept one (acceptBid below).
     The owner asked for exactly this: offers or nothing. */

  /* ---------- Round 71: negotiations, clauses, loans, incoming bids ---------- */
  const negotiate = useCallback((mp: MarketPlayer) => {
    explain(mp, 'talk');
    setCareer(prev => (prev ? startNegotiation(prev, mp) ?? prev : prev));
  }, [explain]);

  /* Round 161: an offer can be a package: cash plus add-ons plus a sell-on
     plus a part-exchange player. Extras default to nothing, which is the
     exact deal this hook has always sent. */
  const offer = useCallback((amount: number, extras?: DealExtras) => {
    setCareer(prev => (prev ? makeOffer(prev, amount, extras) ?? prev : prev));
  }, []);

  const walk = useCallback(() => {
    setCareer(prev => (prev ? walkAway(prev) : prev));
  }, []);

  /* Round 506: the second table. A fee being agreed no longer signs anybody,
     so this is the call that actually finishes a transfer. */
  const proposeOrdinaryTerms = useCallback((terms: PersonalTerms) => {
    setCareer(prev => (prev ? offerTerms(prev, terms) ?? prev : prev));
  }, []);

  /* Round 506: the two loan figures agreed when he arrived. */
  const buyLoanee = useCallback((playerId: string) => {
    setCareer(prev => (prev ? exerciseLoanOption(prev, playerId) ?? prev : prev));
  }, []);

  const endLoanEarly = useCallback((playerId: string) => {
    setCareer(prev => (prev ? breakLoan(prev, playerId) ?? prev : prev));
  }, []);

  /* Round 508: bring one of MY loans back early, at the recall figure. */
  const recallLoanee = useCallback((playerId: string) => {
    setCareer(prev => (prev ? recallLoanedPlayer(prev, playerId) ?? prev : prev));
  }, []);

  /* Round 168: answer the mid-season approach from the Manager panel. */
  const answerApproach = useCallback((commit: boolean) => {
    setCareer(prev => (prev ? respondApproach(prev, commit) : prev));
  }, []);

  /* Round 171: the finance desk. Round 467: a price change carries the fans'
     and the board's reaction with it, and food has a price of its own. */
  const addWageRoom = useCallback((steps: number, listedBudget: number, listedWageCap: number) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now || now.budget !== listedBudget || wageCapOf(now) !== listedWageCap) return false;
    const next = buyWageRoom(now, steps);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);
  const expandStadium = useCallback(() => {
    setCareer(prev => (prev ? expandGround(prev) ?? prev : prev));
  }, []);
  const commitClubAction = useCallback((make: (c: CareerState) => CareerState | null) => actionWrite(() => {
    if (phase !== 'hub' || !holdsActiveSlot() || movedOn()) return false;
    const now = careerRef.current;
    if (!now) return false;
    const next = make(now);
    if (!next) return false;
    if (next === now) return true;
    if (!persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    setDeskNote(null);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, movedOn, persist]);

  const setTickets = useCallback((tier: 0 | 1 | 2) =>
    commitClubAction(c => setTicketPolicy(c, tier)), [commitClubAction]);
  const setConcessions = useCallback((tier: ConcessionTier) =>
    commitClubAction(c => setConcessionTier(c, tier)), [commitClubAction]);
  /* Round 200: the commercial desk. Round 467: it negotiates, and it signs
     the offer as it stands on the desk, pushes and bad brands included. */
  const takeSponsor = useCallback((offerId: string) =>
    commitClubAction(c => acceptSponsor(c, offerId)), [commitClubAction]);
  const pushSponsorOffer = useCallback((offerId: string) =>
    commitClubAction(c => pushSponsor(c, offerId)), [commitClubAction]);

  /* Round 467: the facilities desk. */
  const buyFacility = useCallback((id: FacilityId) =>
    commitClubAction(c => upgradeClubFacility(c, id)), [commitClubAction]);
  /* Round 514: the three start options. Each one returns null when it would
     change nothing, so `?? prev` leaves the save alone. */
  const setCurrency = useCallback((code: CurrencyCode) => {
    setCareer(prev => (prev ? setStartOption(prev, 'currency', code) ?? prev : prev));
  }, []);
  const setNationJobs = useCallback((on: boolean) => {
    setCareer(prev => (prev ? setStartOption(prev, 'nationJobs', on) ?? prev : prev));
  }, []);
  const setStrictness = useCallback((level: number) => {
    setCareer(prev => (prev ? setStartOption(prev, 'strictness', level) ?? prev : prev));
  }, []);
  /* Round 1342: No sacking, one way. Null (already on, sacked, out of work) leaves the save alone. */
  const turnOnNoSack = useCallback(() => {
    setCareer(prev => (prev ? turnOnNoSackFor(prev) ?? prev : prev));
  }, []);
  /* Round 1512: the level, changed between matches from Options. Null (the same level, a match at halftime)
     leaves the save alone; anything else moves only the level and the one way easy mark. */
  const setDifficulty = useCallback((level: DifficultyLevel) => {
    setCareer(prev => (prev ? setDifficultyFor(prev, level) ?? prev : prev));
  }, []);
  /* Round 513: a point into a tree. One way only, so it never needs a refund
     path, and null when there is nothing free to spend. */
  /* Round 965: the Edit manager sheet. editManager returns null on a refused
     edit (a real name, a country the engine does not run, a new background),
     and ?? prev leaves the save alone, the shape every action here uses. */
  const updateManager = useCallback((edit: ManagerEdit) => {
    setCareer(prev => (prev ? editManager(prev, edit) ?? prev : prev));
  }, []);
  const spendPoint = useCallback((tree: SkillTree) => {
    setCareer(prev => (prev ? spendSkillPoint(prev, tree) ?? prev : prev));
  }, []);
  /* Round 471: the staff desk. Four posts, and the rival on the phone. */
  const appointStaff = useCallback((post: StaffPostId, candidateId: string) =>
    commitClubAction(c => hireStaff(c, post, candidateId)), [commitClubAction]);
  const payOffStaff = useCallback((post: StaffPostId) =>
    commitClubAction(c => sackStaff(c, post)), [commitClubAction]);
  const matchStaff = useCallback(() => commitClubAction(matchStaffOffer), [commitClubAction]);
  const letStaffGo = useCallback(() => commitClubAction(releaseToPoacher), [commitClubAction]);
  /* Round 202: the country. */
  const acceptNation = useCallback(() => {
    setCareer(prev => (prev ? takeNationJob(prev) : prev));
  }, []);
  const resignNation = useCallback(() => {
    setCareer(prev => (prev ? leaveNationJob(prev) : prev));
  }, []);

  const saveNationalXI = useCallback((plan: NationalXI | null) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now) return false;
    const next = setNationalXI(now, plan);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const saveNationalSquad = useCallback((plan: NationalSquad | null) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now) return false;
    const next = setNationalSquad(now, plan);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  const setNationalTactics = useCallback((mentality: Mentality) => actionWrite(() => {
    const now = careerRef.current;
    if (phase !== 'hub' || !holdsActiveSlot() || !now) return false;
    const next = setNationMentality(now, mentality);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, persist]);

  /* Round 201: out of work. Waiting is a move, and taking a job is the
     ordinary season rollover with a different club at the end of it. */
  const waitAWeek = useCallback(() => {
    setCareer(prev => (prev ? wildernessWeek(prev.wilderness ? prev : enterWilderness(prev)) : prev));
  }, []);
  const takeJob = useCallback((club: string) => {
    setCareer(prev => {
      if (!prev) return prev;
      const next = acceptWildernessJob(prev, club);
      if (!next) return prev;
      setPhase('hub');
      return beginClubManagerSeason(next);
    });
  }, []);

  const dismissNegotiation = useCallback(() => {
    setCareer(prev => (prev ? { ...prev, negotiation: null } : prev));
  }, []);

  const clause = useCallback((mp: MarketPlayer) => {
    void afterClubManagerSave(commitClubAction(now => startReleaseClauseNegotiation(now, mp)), saved => {
      if (saved) return;
      const now = careerRef.current;
      setDeskNote((now && doorRefusal(now, mp, 'clause')) ?? 'The release-clause talks could not be opened. Check the current deal and try again.');
    });
  }, [commitClubAction]);

  const loan = useCallback((mp: MarketPlayer) => {
    explain(mp, 'loan');
    setCareer(prev => (prev ? loanIn(prev, mp) ?? prev : prev));
  }, [explain]);

  const acceptCashBid = useCallback((playerId: string) => {
    /* Round 634 review: a loan approach goes through loanOutPlayer, so it is
       refused on the same one-a-season rule and says so. */
    const now = careerRef.current;
    const bid = now?.incomingBids?.find(b => b.playerId === playerId);
    setDeskNote(now && bid?.loan ? loanOutRefusal(now, playerId) : null);
    setCareer(prev => (prev ? acceptBid(prev, playerId) ?? prev : prev));
  }, []);

  const rejectIncomingBid = useCallback((playerId: string) => {
    setCareer(prev => (prev ? rejectBid(prev, playerId) : prev));
  }, []);

  /* ---------- Round 94: transfer list, loan list, block ---------- */
  const setStatus = useCallback((playerId: string, status: TransferStatus | null) => {
    setCareer(prev => (prev ? setTransferStatus(prev, playerId, status) : prev));
  }, []);

  const loanOut = useCallback((playerId: string) => {
    const now = careerRef.current;
    setDeskNote(now ? loanOutRefusal(now, playerId) : null);
    setCareer(prev => (prev ? loanOutPlayer(prev, playerId) ?? prev : prev));
  }, []);

  const applyNation = useCallback(() => commitClubAction(applyForNationJob), [commitClubAction]);
  const playFriendly = useCallback((opponent: string) => commitClubAction(c => playPreseasonFriendly(c, opponent)), [commitClubAction]);

  const acceptIncomingBid = useCallback((playerId: string, structure?: 'buyback') => {
    if (structure === undefined) {
      acceptCashBid(playerId);
      return;
    }
    void afterClubManagerSave(commitClubAction(now => acceptBid(now, playerId, structure)), saved => {
      if (!saved) setDeskNote('The sale could not be saved. Check the current bid and try again.');
    });
  }, [acceptCashBid, commitClubAction]);

  const negotiateBuyback = useCallback((id: string) => {
    void afterClubManagerSave(commitClubAction(now => startBuybackNegotiation(now, id)), saved => {
      if (saved) return;
      const now = careerRef.current;
      const option = now && buybackOptionsOf(now).find(row => row.id === id);
      setDeskNote(option?.refusal ?? 'The buyback terms could not be opened. Check the current option and try again.');
    });
  }, [commitClubAction]);

  const proposeTerms = useCallback((terms: PersonalTerms) => {
    const negotiation = careerRef.current?.negotiation;
    if (negotiation?.releaseClauseFee !== undefined || terms.releaseClause === true) {
      void afterClubManagerSave(commitClubAction(now => now.negotiation === negotiation ? offerTerms(now, terms) : null), saved => {
        if (!saved) setDeskNote('The release-clause offer could not be saved. Try these terms again.');
      });
      return;
    }
    const optionId = negotiation?.buybackId;
    if (optionId === undefined) {
      proposeOrdinaryTerms(terms);
      return;
    }
    void afterClubManagerSave(commitClubAction(now => now.negotiation?.buybackId === optionId ? offerTerms(now, terms) : null), saved => {
      if (!saved) setDeskNote('The buyback could not be saved. Check the option and try again.');
    });
  }, [commitClubAction, proposeOrdinaryTerms]);

  const bookCornerTraining = useCallback((order: CornerRoutine, expected: CareerState) =>
    commitClubAction(c => c === expected ? bookCornerRoutine(c, order) : null), [commitClubAction]);
  const cancelCornerTraining = useCallback((expected: CareerState) =>
    commitClubAction(c => c === expected ? cancelCornerRoutine(c) : null), [commitClubAction]);

  const commitRecruitment = useCallback((make: (c: CareerState) => CareerState | null) => actionWrite(() => {
    if (phase !== 'hub' || !holdsActiveSlot() || movedOn()) return false;
    const now = recruitmentCurrent.current;
    if (!now) return false;
    const next = make(now);
    if (!next) return false;
    if (next === now) return true;
    if (!persist(next)) return false;
    recruitmentCurrent.current = next;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, phase, holdsActiveSlot, movedOn, persist]);

  /* ---------- Round 105: contracts ---------- */
  const renew = useCallback((playerId: string) =>
    commitClubAction(c => renewContract(c, playerId)), [commitClubAction]);

  /* Round 619: end a deal early. The settlement is written on the save and
     keeps counting against the wage cap, so this is not a delete button. */
  const terminate = useCallback((playerId: string) =>
    commitClubAction(c => {
      const next = releasePlayer({ ...c }, playerId);
      if (next) ensureSetPieces(next);
      return next;
    }), [commitClubAction]);

  /* Round 619: sign a man with no club. The only signing that works with the
     transfer window shut. */
  const signFree = useCallback((name: string) =>
    commitClubAction(c => signFreeAgent({ ...c }, name)), [commitClubAction]);

  /* Round 193: the clause renewal, cheaper wage for an exit door. */
  const renewWithClause = useCallback((playerId: string) =>
    commitClubAction(c => renewContractWithClause(c, playerId)), [commitClubAction]);

  /* ---------- Round 127: squad roles and playing time promises ---------- */
  const setRole = useCallback((playerId: string, role: SquadRole) => {
    setCareer(prev => (prev ? setSquadRole(prev, playerId, role) ?? prev : prev));
  }, []);
  const offerAgreement = useCallback((playerId: string) =>
    commitClubAction(state => offerPlayingTimeAgreement(state, playerId)), [commitClubAction]);
  const reviseAgreement = useCallback((agreementId: string) =>
    commitClubAction(state => revisePlayingTimeAgreement(state, agreementId)), [commitClubAction]);

  /* ---------- Round 116: the academy and the training ground ---------- */
  const upgradeFacility = useCallback((kind: FacilityKind) => {
    setCareer(prev => (prev ? upgradeAcademy(prev, kind) ?? prev : prev));
  }, []);

  const openYouthTeam = useCallback(() => {
    setCareer(prev => prev && foundYouthTeam(prev));
  }, []);
  const fundYouthTeam = useCallback((id: string) => {
    setCareer(prev => prev && enterYouthCampaign(prev, id));
  }, []);

  const rotateYouth = useCallback((season: number, after: 2 | 4, id: string) => {
    setCareer(prev => prev && rotateYouthProspect(prev, season, after, id));
  }, []);

  const sendScout = useCallback((candidateId: string, regionId: string, weeks: number) => {
    setCareer(prev => (prev ? hireScout(prev, candidateId, regionId, weeks) ?? prev : prev));
  }, []);

  const callScoutHome = useCallback((scoutId: string) => {
    setCareer(prev => (prev ? recallScout(prev, scoutId) : prev));
  }, []);

  const promote = useCallback((prospectId: string) =>
    commitClubAction(c => promoteProspect(c, prospectId)), [commitClubAction]);

  const release = useCallback((prospectId: string) => {
    setCareer(prev => (prev ? releaseProspect(prev, prospectId) : prev));
  }, []);

  const setTraining = useCallback((plan: TrainingPlan) => {
    setCareer(prev => (prev ? setTrainingPlan(prev, plan) : prev));
  }, []);

  const setMidweekRecovery = useCallback((expected: CareerState, enabled: boolean) =>
    commitClubAction(current => current === expected ? setShortTurnaroundRecovery(current, enabled) : null), [commitClubAction]);

  /* ---------- Round 119: the dressing room ---------- */
  const subAtHalftime = useCallback((outId: string, inId: string) => {
    setCareer(prev => (prev && !tacticsWait(prev) ? makeHalftimeSub(prev, outId, inId) ?? prev : prev));
  }, []);

  const shapeAtHalftime = useCallback((m: Mentality) => {
    setCareer(prev => (prev && !tacticsWait(prev) ? setHalftimeMentality(prev, m) : prev));
  }, []);

  /* Round 1522: instructions, a formation or a duty in the dressing room, for tonight only (the restart, 46). */
  const changeAtHalftime = useCallback((change: LiveChange) => {
    setCareer(prev => (prev && !tacticsWait(prev) ? changeLive(prev, 46, change) ?? prev : prev));
  }, []);

  /* Round 504: secondHalf is the FINISH of a live match now. The classic half
     time screen still calls it straight from the break (the whistle draws the
     second half itself), and the live viewer calls it when its clock reaches
     90 on a second half that startSecondHalfLive already drew. */
  const commitLivePenalty = useCallback((make: (c: CareerState) => CareerState | null) => {
    if (!career?.live || penaltyCurrent.current !== career || !canSettle(career)) return false;
    const next = make(career);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, [career, canSettle, persist]);

  const choosePenaltyMode = (enabled: boolean) => actionWrite(() => commitLivePenalty(c => {
    if (!c.live || c.live.penaltyCalls || !livePenaltyEligible(c)) return null;
    const live = { ...c.live };
    if (enabled) live.callPenalties = true; else delete live.callPenalties;
    return { ...c, live };
  }), false);
  const choosePenaltyTaker = (id: string) => actionWrite(() => commitLivePenalty(c => callLivePenalty(c, id)), false);

  const secondHalf = useCallback((finishPenalties = false) => actionWrite(() => {
    if (!career || managedMatchDraft.current) return;
    const fencedCup = clubManagerCupReceiptInRange(career, career.week + 1);
    if ((usesClubManagerLeagueReceipts(career) || fencedCup) && !canSettle(career)) return;
    if (heldForTactics(() => { secondHalf(finishPenalties); })) return;
    const live = career.live;
    if (finishPenalties && !live?.penaltyCalls) return;
    if (live?.callPenalties || live?.penaltyCalls) {
      if (penaltyCurrent.current !== career || !canSettle(career)) return;
      if (!live.penaltyCalls && !finishPenalties) {
        const pending = startLivePenaltyCalls(career);
        if (pending) { commitLivePenalty(() => pending); return; }
      }
      if (live.penaltyCalls && !finishPenalties) return;
    }
    const res = resumeMatch(career, finishPenalties);
    if (res.blocked === 'position-state-invalid') { setPositionBlock({ career }); return; }
    if ((live?.callPenalties || live?.penaltyCalls) && !fencedCup) {
      if (!persist(res.state)) return;
      careerRef.current = res.state;
    }
    publishMatchAdvance(career, res.state, () => {
      setCareer(res.state);
      if (res.report) showMatchResult(res.state, res.report);
      else setPhase('hub');
    });
  }, undefined), [actionWrite, career, canSettle, commitLivePenalty, persist, publishMatchAdvance, showMatchResult]);

  /* Round 504: the second half is drawn when you send them back out, so the
     viewer walks football that is already decided and a change in the 70th
     minute has something to redraw. */
  const startSecondHalfLive = useCallback(() => {
    setCareer(prev => (prev && !tacticsWait(prev) ? startSecondHalf(prev) ?? prev : prev));
  }, []);

  /* Round 670: extra time, drawn by the engine when the viewer's clock
     reaches 90 on a level decider, so the viewer walks thirty minutes that are
     already football. The engine refuses (null) when it is not due.
     Round 670 review: the viewer asks at every 90 and this answers on the
     latest save (prev), so a change still on its way when the clock got
     there is part of the answer; the viewer reads it off live.et. */
  const startExtraTimeLive = useCallback(() => {
    setCareer(prev => (prev && !tacticsWait(prev) ? startExtraTime(prev) ?? prev : prev));
  }, []);

  /* Round 504: a sub or a shape change at any minute of a live match. The
     engine keeps everything at or before that minute and redraws the rest of
     the half off the eleven and the shape you just chose. */
  const changeAt = useCallback((minute: number, change: LiveChange, plus?: number) => {
    /* Round 781: and how far into the board it was made, for the line's label. */
    setCareer(prev => (prev && !tacticsWait(prev) ? changeLive(prev, minute, change, plus) ?? prev : prev));
  }, []);

  const chooseDismissalResponse = useCallback((minute: number, plus: number | undefined, action: 'apply' | 'keep') => actionWrite(() => {
    const now = careerRef.current;
    if (!now?.live || !canSettle(now) || tacticsWait(now)) return false;
    const next = resolveDismissalPlan(now, minute, plus, action);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, canSettle, persist]);

  const chooseFitnessSubstitution = useCallback((minute: number, action: 'apply' | 'keep') => actionWrite(() => {
    const now = careerRef.current;
    if (!now?.live || !canSettle(now) || tacticsWait(now)) return false;
    const next = resolveFitnessBench(now, minute, action);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, canSettle, persist]);

  const chooseLateEqualizer = useCallback((minute: number, choice: LateEqualizerChoice) => actionWrite(() => {
    const now = careerRef.current;
    if (!now?.live || !canSettle(now) || tacticsWait(now)) return false;
    const next = resolveLateEqualizer(markLiveMinute(now, minute), minute, choice);
    if (!next || !persist(next)) return false;
    careerRef.current = next;
    setCareer(next);
    return true;
  }, false), [actionWrite, canSettle, persist]);

  /* Round 504: where the clock stands, so a save closed in the 30th minute
     opens again in the 30th rather than at the last change. The viewer calls
     it at the interval and when the page is hidden, never on a tick, because
     every career write goes to localStorage. The engine hands back the same
     object when nothing moves, so React skips the write.

     Round 567: and the write happens HERE rather than in the persist effect,
     because three of the four moments this is called are moments the page is
     going away (a pagehide, a tab hidden, the viewer's own unmount cleanup)
     and a state update made then never commits. The state update is still
     made, from the latest state and through the engine's own pure function,
     so nothing about the in-page behaviour changes. Native locks protect the
     active save and a separate receipt preserves the clock during teardown. */
  const markMinute = useCallback((minute: number, plus?: number) => {
    const now = careerRef.current;
    if (!now || managedMatchDraft.current) return;
    const next = markLiveMinute(now, minute, plus);
    if (next === now) return;
    careerRef.current = next;
    /* Round 928 review: the live clock of a page whose slot another tab has
       switched must not write over the career that tab switched in. */
    if (holdsActiveSlot()) {
      if (!hasCareerSaveLock()) {
        const write = rollover.current ? persist : saveCareer;
        write(next);
      } else {
        const storage = browserStorage();
        if (storage && next.live && activeRaw.current) {
          try {
            // Use the observed generation before the last stale check, even if another tab writes afterward.
            const generation = storage.getItem(fenceKeyOf(SAVE_KEY));
            if (readActiveRaw() === activeRaw.current && !movedOn()) {
              rememberClubManagerClock(storage, ownSlot.current, { raw: activeRaw.current, generation }, next.live);
            }
          } catch { /* Keep the authoritative save when the clock cannot be stored. */ }
        }
      }
    }
    setCareer(prev => prev === now ? next : prev ? markLiveMinute(prev, minute, plus) : prev);
  }, [holdsActiveSlot, movedOn, persist]);

  /* ---------- Round 135: the microphone and the dressing room ---------- */
  /* Tapping the tone you already picked takes it back, so a mis-tap is not a
     decision you are stuck with for ninety minutes. */
  const talk = useCallback((tone: TalkTone) => {
    setCareer(prev => (prev ? setTeamTalk(prev, tone) : prev));
  }, []);

  const halftimeTalk = useCallback((tone: TalkTone) => {
    setCareer(prev => (prev ? giveHalftimeTalk(prev, tone) : prev));
  }, []);

  const sayIt = useCallback((optionIdx: number) => {
    setCareer(prev => (prev ? answerPress(prev, optionIdx) : prev));
  }, []);

  const sendAssistant = useCallback(() => {
    setCareer(prev => (prev ? duckPress(prev) : prev));
  }, []);

  /* ---------- Round 73: the inbox ---------- */
  const answer = useCallback((messageId: string, optionIdx: number) => {
    setCareer(prev => {
      if (!prev) return prev;
      /* Round 783: joining the club that said yes, today, is the mid season
         takeover in clubManagerCalendar.ts rather than an inbox effect, so
         that one answer is routed there. Everything else is the inbox's. */
      const msg = (prev.inbox ?? []).find(m => m.id === messageId);
      if (msg && !msg.resolved && msg.options[optionIdx]?.effect === 'joinNow') return joinClubNow(prev) ?? prev;
      return answerMessage(prev, messageId, optionIdx);
    });
  }, []);

  /* ---------- Round 783: the job hunt ---------- */
  const applyJob = useCallback((club: string) => {
    setCareer(prev => (prev ? applyForJob(prev, club) ?? prev : prev));
  }, []);
  const joinSummer = useCallback(() => {
    setCareer(prev => (prev ? joinClubInSummer(prev) ?? prev : prev));
  }, []);
  const joinNow = useCallback(() => {
    setCareer(prev => (prev ? joinClubNow(prev) ?? prev : prev));
  }, []);

  return {
    simToWeek,
    saveFailed, saveMoved, retrySave,
    deskNote, clearDeskNote: () => setDeskNote(null), positionNotice,
    tacticsFailed, retryTactics: () => { reloadToRetryChunk(); },
    bootError, bootNoun, retryBoot,
    startWait, retryStart, startWithoutList,
    slots, slotNote, openSlot, newInSlot, removeSlot, refreshSlots, showSlots,
    /* Round 1513: the slot whose save points this page may touch; null on a page another tab has moved on from. */
    pointsSlot: (): number | null => (holdsActiveSlot() ? ownSlot.current : null),
    phase, career, report, summary, activeTab, setActiveTab, pendingClub,
    market, nextFx, tableRows, myPosition, facts,
    resume, startNew, retire, chooseClub, confirmClub, confirmCustomClub,
    setCustomShape, setFormationIndex, setMentality, setTeamInstructions, setXiSlot, swapXiSlots, autoPick, setShirtNumber,
    saveMatchPlan, applyMatchPlan, deleteMatchPlan,
    setSlotDuty, assignSetPiece, autoPickSetPieces, setShootoutOrder: setShootoutOrderIds, retrain, stopRetrain,
    play, quickPlay, continueFromReport, nextSeason, playNextNationalQualifier, playNextNationalFinal,
    buy,
    negotiate, offer, walk, proposeTerms, buyLoanee, endLoanEarly, recallLoanee, answerApproach, setTickets, setConcessions, addWageRoom, expandStadium, takeSponsor, pushSponsorOffer, buyFacility, waitAWeek, takeJob, acceptNation, applyNation, resignNation, setNationalTactics, saveNationalXI, saveNationalSquad, dismissNegotiation, clause, loan,
    appointStaff, payOffStaff, matchStaff, letStaffGo, spendPoint, updateManager,
    setCurrency, setNationJobs, setStrictness, turnOnNoSack, setDifficulty,
    applySandboxEdit: (expected: CareerState, edit: SandboxEdit) =>
      commitClubAction(current => current === expected ? editSandbox(current, edit) : null),
    acceptIncomingBid, rejectIncomingBid, negotiateBuyback,
    setStatus, loanOut, commitLoanPlan: commitClubAction, commitClubAction, commitRecruitment, bookCornerTraining, cancelCornerTraining, renew, renewWithClause, terminate, signFree, setRole, offerAgreement, reviseAgreement, playFriendly,
    upgradeFacility, openYouthTeam, fundYouthTeam, rotateYouth, sendScout, callScoutHome, promote, release, setTraining, setMidweekRecovery,
    subAtHalftime, shapeAtHalftime, changeAtHalftime, secondHalf, choosePenaltyMode, choosePenaltyTaker, startSecondHalfLive, startExtraTimeLive, changeAt, chooseDismissalResponse, chooseFitnessSubstitution, chooseLateEqualizer, markMinute,
    talk, halftimeTalk, sayIt, sendAssistant,
    answer,
    applyJob, joinSummer, joinNow,
  };
}

export type ClubManagerGame = ReturnType<typeof useClubManager>;
