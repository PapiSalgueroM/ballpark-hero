import { lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RotationCampContext } from './RotationCampContext';
import { toast } from 'sonner';
import { Crown, Dumbbell, RotateCcw, Sparkles } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
/* Round 900: the one board. The NFL, NBA, MLB and NHL careers were four copies
   of this file; what they really differed in is the `sport` this board is
   handed (src/lib/usCareerSport.ts), bound per sport in nflCareerSport.ts and
   its three siblings. This file imports no sport directly, and
   scripts/simUsCareerWeight.mjs holds it to that. It is not yet true that a
   route loads no other sport: the coach career (usCoachCareer.ts through
   usCareerToCoach.ts) still pulls in the NFL engine and the NBA, MLB and NHL
   conquest data on all four routes, as it did before this round.
   Wire a new screen here, once. */
import type { IntlSummerNotes, UsCareerCore, UsCareerEvent, UsCareerSeason, UsCareerSport, UsIntlSport, UsShopItem } from '@/lib/usCareerSport';
import type { IntlSummerEntry, IntlTournament } from '@/lib/careerIntl';
import UsCareerProgramme from '@/components/us-career/UsCareerProgramme';
import { expireUsCareerProgramme, prepareUsCareerProgramme, restoreUsCareerProgramme, settleUsCareerProgramme, type ProgrammeCareer } from '@/lib/usCareerProgramme';
// Round 179: real free agency, shared engine and shared screen.
import { applyFaSigning, faLeverage, oneYearWindow } from '@/lib/usCareerFreeAgency';
import type { FaWindow } from '@/lib/usCareerFreeAgency';
import FreeAgencyPanel from '@/components/us-career/FreeAgencyPanel';
/* Round 207: the extension talk, shared engine and shared card. */
import { extensionDue, type ExtensionTalk } from '@/lib/usCareerExtension';
import { acknowledgeMarketWheel, declineMarketExtension, extensionMarketProbabilities, freeAgencyMarketProbabilities, openMarketExtension, openMarketFreeAgency, pushMarketExtension, pushMarketFreeAgency, restoreMarketTalk, type UsCareerMarketTalk } from '@/lib/usCareerMarket';
import ExtensionCard from '@/components/us-career/ExtensionCard';
// Round 186: the season curtain, shared engine and shared card.
import { buildSeasonReveal, draftPressureLine, type SeasonReveal } from '@/lib/usCareerReveal';
import { usCareerChampionText } from '@/lib/usCareerChampion';
import { SeasonRevealCard } from '@/components/us-career/SeasonRevealCard';
import { UsSeasonCentreEntry } from '@/components/us-career/season/UsSeasonCentreEntry';
import { holdPendingSave } from '@/lib/safeStorage';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
import { classicUsCareerAthleteProfile } from '@/lib/simulationAthleteProfile';
/* Round 530: draft day as a moment, and the retirement card on the same
   celebration kit the season curtain uses. */
import DraftDayCard, { type DraftDayFacts } from '@/components/us-career/DraftDayCard';
import USCareerActionConfirm from '@/components/us-career/USCareerActionConfirm';
import UsCareerStartOver from '@/components/us-career/UsCareerStartOver';
import { noOfferWhy, seasonAheadIsLast } from '@/lib/usCareerNoOffer';
import UsCareerSaveNotice from '@/components/us-career/UsCareerSaveNotice';
import UsCareerHistoryRecovery from '@/components/us-career/UsCareerHistoryRecovery';
import SaveMovedNotice from '@/components/SaveMovedNotice';
import { readableUsCareerSeasonHistory } from '@/lib/usCareerSeasonHistory';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
import PlayerAvatar from '@/components/soccer-career/PlayerAvatar';
import UsCareerCreator, { emptyUsCareerDraft, type UsCareerDraft } from '@/components/us-career/UsCareerCreator';
import { clearUsCareerCreatorDraft, keepReturningCreatorDraft, readUsCareerCreatorDraft } from '@/lib/usCareerCreatorDraft';
import { useUsCareerCreatorDraftSave } from '@/hooks/useUsCareerCreatorDraftSave';
import { Confetti } from '@/components/soccer-career/CareerFx';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { markRestoredFinish } from '@/lib/restoredFinish';
import { recordActivity } from '@/lib/completions';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import CoachCareerPanel, { CoachStartCard } from '@/components/us-career/CoachCareerPanel';
import { startCoachCareer, ensureCoachCareer } from '@/lib/usCoachCareer';
import type { CoachCareerState } from '@/lib/usCoachCareer';
/* Round 208: the hub boxes, shared with the front offices and Club
   Manager, and the trophy case they now open onto. */
import { careerHubTiles } from '@/lib/careerHub';
import { HubTiles, HubPanelHeader } from '@/components/hub/HubTiles';
import type { HubTile } from '@/components/hub/HubTiles';
import TrophyCase from '@/components/us-career/TrophyCase';
/* Round 469: the money app, the gram, the rival card and the badges, on the
   same engines Soccer Career runs (careerMoney, careerSocial, careerBadges),
   bound per sport (nflCareerMoney.ts, nflCareerLoop.ts and their siblings). */
import MoneyApp from '@/components/us-career/MoneyApp';
import { SocialGram, RivalCard, BadgeGrid } from '@/components/us-career/SocialPanel';
import type { MoneyAction } from '@/lib/careerMoney';
import { fmtFollowers, pushHeadlines } from '@/lib/careerSocial';
/* Round 521: the inbox and the rivalry events, the same engines the
   flagship runs (careerInbox.ts, careerRivalryEvents.ts), bound per
   sport (nflCareerInbox.ts, nflCareerRivalryEvents.ts and their siblings). */
import { InboxPanel } from '@/components/us-career/InboxPanel';
import { RivalryEventCard } from '@/components/us-career/RivalryEventCard';
/* Round 796: the rival choice card, and the inbox on the sport's own calendar. */
import { RivalryChoiceCard } from '@/components/us-career/RivalryChoiceCard';
import type { RivalryChoiceCard as RivalryChoice } from '@/lib/careerRivalryChoices';
import { cn } from '@/lib/utils';
import ProspectJourney, { ProspectRecord } from '@/components/us-career/ProspectJourney';
import { createUsCareerProspect, loadUsCareerProspect, type UsCareerProspect } from '@/lib/usCareerProspect';
import { loadPreDraft, type PreDraftState } from '@/lib/careerPreDraft';
import { keyedRng } from '@/lib/keyedRng';
import { bankTrainingRating, readUsCareerPracticeResult, trainingBankNote, trainingScore, trainingSessionOpen } from '@/lib/careerTraining';
import { buildCareerDecisionOutcome, type CareerDecisionOutcomeData } from '@/lib/usCareerDecisionOutcome';
import CareerDecisionOutcome from '@/components/us-career/CareerDecisionOutcome';
import { answerSummerCard, newSummerSalt, repairSummerOnLoad, seekSummerCard, startSummer, summerCareerKey, summerOn, summerPlace } from '@/lib/usCareerSummer';
import { answerTalk, endsAfterSeason, manualRetire, pendingTalk, repairHallOnLoad, talkDeckFilter } from '@/lib/usCareerRetirementFlow';
import { stampOnRetirement } from '@/lib/usCareerRetirementFlow';
import { isFarewellSeason, type RetirementChoiceId } from '@/lib/careerRetirement';
import { hallRecordFor, type HallSpeechId } from '@/lib/careerHallOfFame';
/* Round 1570: the Hall wall. Only its two keys load with the board; the rules (src/lib/usCareerHallWall.ts) load
   when there is a wall to read or a retired career to put up, and the wall screen when it is opened. Loaded with
   the board the rules cost every US career route 2.02K (r1570-s5a, one runner), over the lead's 2K line. Neither
   file imports a sport (simUsCareerHallWall section 3). */
import { hallWallKey, wallKeyOf } from '@/lib/usCareerHallWallKey';
import type { HallWall } from '@/lib/usCareerHallWall';
import { DIRTY_SENTENCE_NO_WASHERS, canDealWithDirtyMoney, washersLeft } from '@/lib/careerDirtyMoney';

const UsCareerPractice = lazy(() => import('@/components/us-career/UsCareerPractice'));
const CareerSeasonReview = lazy(() => import('@/components/us-career/CareerSeasonReview'));
/* Round 1039: the retirement talk, the farewell banner and the Hall card load
   with the moment they belong to; the speech (careerAwardsNight) rides only
   with the Hall card. */
const FarewellCard = lazy(() => import('@/components/career/FarewellCard').then(m => ({ default: m.FarewellCard })));
const FarewellSeasonBanner = lazy(() => import('@/components/career/FarewellCard').then(m => ({ default: m.FarewellSeasonBanner })));
const HallOfFameCard = lazy(() => import('@/components/career/HallOfFameCard').then(m => ({ default: m.HallOfFameCard })));
/* Round 1570: the Hall wall's screen loads when it is opened. */
const UsCareerHallWall = lazy(() => import('@/components/us-career/UsCareerHallWall'));
/* Round 1500: the dirty money desk loads when "Deal with it" is pressed. */
const DirtyMoneyDesk = lazy(() => import('@/components/us-career/DirtyMoneyDesk'));
/* Round 1544: the national team's call and what the summer came to load with
   the moment they belong to, as the sport's whole intl face does. */
const IntlCallUpCard = lazy(() => import('@/components/us-career/IntlCallUpCard'));
const IntlSummerResult = lazy(() => import('@/components/us-career/IntlSummerResult'));
/* Round 1557: the International view behind the Trophy Case's tile, a named export of the result's own module,
   so the two share one lazy chunk. */
const IntlSummersView = lazy(() => import('@/components/us-career/IntlSummerResult').then(m => ({ default: m.IntlSummersView })));

/** Round 1544: holds the place of the national team's screens while their chunk
 *  or the sport's face is on its way, at about the call card's height, so the
 *  page does not jump when they land. */
function IntlHolding() {
  return (
    <div role="status" data-intl-holding style={{ minHeight: 300 }} className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
      One moment
    </div>
  );
}

/* Round 126: 'coach' is new. Retirement used to be the last screen in the
   game. Now it hands you to a job board and the save keeps going.
   Round 179: 'freeagency' is new. An expired deal now opens a real market
   window before the next season instead of a two-button card that the event
   deck might never draw. */
/* Round 207: 'extension' is new. The final year of a deal now opens a
   real fork: sign on, or play it out and reach free agency. */
type Phase = 'create' | 'prospect' | 'season' | 'event' | 'extension' | 'freeagency' | 'retired' | 'coach';

/* The board holds a career as the part every sport keeps. Each sport's own
   fields (its stats, its awards) ride along untouched and are read only by
   the sport's own functions. */
type RivalryOutcome = { card: RivalryChoice; choiceIdx: number; line: string };
type CareerState = ProgrammeCareer & { pendingRivalryOutcome?: RivalryOutcome };
type SeasonLine = UsCareerSeason;
type CareerEvent = UsCareerEvent<UsCareerCore>;

interface SaveShape { c: CareerState | null; phase: Phase; teamQuality: number | null; coach?: CoachCareerState | null; prospect?: UsCareerProspect; contractTalk?: UsCareerMarketTalk }

function validRivalryOutcome(outcome: RivalryOutcome | undefined): boolean {
  if (!outcome?.card || !Array.isArray(outcome.card.choices) || !Number.isInteger(outcome.choiceIdx)) return false;
  const { card, choiceIdx, line } = outcome;
  const choice = card.choices[choiceIdx];
  return typeof card.id === 'string' && typeof card.title === 'string' && typeof card.emoji === 'string'
    && typeof card.description === 'string' && typeof choice?.label === 'string' && typeof choice.emoji === 'string'
    && typeof line === 'string';
}

/** Round 1144: how long the toast that says a save was refused stays, with its Retry on it. */
const SAVE_TOAST_MS = 10_000;
/** A toast's button is 24 px tall as it comes (measured: 48 by 24). This one is the way to save a
 *  career from a phone, so it gets a thumb's room, the same 44 px the notice's Retry save has. */
const SAVE_TOAST_BUTTON = { height: 44, minWidth: 64, paddingLeft: 14, paddingRight: 14, fontSize: 13 } as const;

export interface UsCareerStart {
  draft: UsCareerDraft;
  mode: 'prospect' | 'draft';
  onSaved?: () => void;
}

export default function UsCareerBoard({ sport, entry, inSeasonRating = false }: { sport: UsCareerSport; entry?: UsCareerStart; inSeasonRating?: boolean }) {
  const rotation = useContext(RotationCampContext);
  const [campOpen, setCampOpen] = useState(false);
  const pendingCampSave = useRef<CareerState | null>(null);
  const campRevision = useRef<number | null>(null);
  const campRevisionRead = useRef<Promise<number | null> | null>(null);
  const campWriting = useRef(false);
  const campRetry = useRef(false);
  const pendingSave = useRef<{ key: string; value: string | null; onAccepted?: () => void } | null>(null);
  const pendingClaim = useRef<Promise<void> | null>(null);
  const actionClaim = useRef<Promise<void> | null>(null);
  const saveLockHeld = useRef(false);
  const loadedSaveKey = useRef<string | null>(null);
  const saveLock = localCareerSaveLockName(sport.saveKey);
  const savedBytes = useRef<string | null>(null);
  const viewedCareerBytes = savedBytes.current;
  const unconfirmedWrite = useRef<{ key: string; value: string | null } | null>(null);
  const saveOwnerLost = useRef(false);
  const [writeMoved, setWriteMoved] = useState(false);
  const [tradeSaveMoved, setTradeSaveMoved] = useState(false);
  const onEntrySaved = useRef(entry?.onSaved);
  const [saveFailure, setSaveFailure] = useState<'write' | 'remove' | null>(null);
  const [saveWriting, setSaveWriting] = useState(false);
  const saveFailed = saveFailure !== null;
  const [practiceOpen, setPracticeOpen] = useState(false);
  const practiceBankedRef = useRef(false);
  const practiceHasSave = practiceOpen && practiceBankedRef.current;
  useEffect(() => {
    if (!saveFailed || practiceHasSave) return;
    /* Round 1144: the toast carries a Retry of its own. With the Week by week
       viewer open the notice that holds Retry save is under the viewer's
       cover, and the toast was telling the player to use a button he could
       not reach until he closed the viewer. It says Retry, not Retry save, so
       the page never has two buttons of one name. The press keeps the toast
       (the cleanup below takes it back the moment the save goes through), and
       ten seconds instead of four gives him time to read it and press.
       The first sentence is kept word for word (the other lane's driver for
       Round 1084 reads it), so the second line is what makes the words match
       the button they sit next to. */
    const said = toast.error('Your latest changes could not be saved. Stay on this page and use Retry save.', {
      description: 'Retry here does the same thing.',
      duration: SAVE_TOAST_MS,
      action: { label: 'Retry', onClick: event => { event.preventDefault(); retrySave(); } },
      actionButtonStyle: SAVE_TOAST_BUTTON,
    });
    /* Release AN: the words are taken back the moment they stop being true.
       A Retry save that worked left them on screen for the rest of their few
       seconds, saying the changes could not be saved, and they followed the
       player to Home and back, where nothing is pending and there is no Retry
       button to use. */
    return () => { toast.dismiss(said); };
  }, [saveFailed, practiceHasSave]);
  const [phase, setPhase] = useState<Phase>('create');
  const [unreadableHistory, setUnreadableHistory] = useState<string | null>(null);
  const [prospect, setProspect] = useState<UsCareerProspect | null>(null);
  const prospectRef = useRef<UsCareerProspect | null>(null);
  const [prospectNotice, setProspectNotice] = useState('');
  const focusCareerEntry = useRef(false);
  const careerEntryButton = useRef<HTMLButtonElement>(null);
  // Round 85: the tile rule. The season hub is boxes; each opens its own screen.
  const [panel, setPanel] = useState<'none' | 'bank' | 'stats' | 'log' | 'trophies' | 'news' | 'inbox' | 'dirty'>('none');
  const [draftClassOpen, setDraftClassOpen] = useState(false);
  const draftClassOpener = useRef<HTMLButtonElement>(null);
  const DraftClassPanel = sport.historicalDraft?.Panel;
  const [retiredReview, setRetiredReview] = useState(false);
  const reviewReturn = useRef<'log' | 'news' | 'retired' | 'wallCreate' | 'wallRetired' | null>(null);
  const reviewHubIndex = useRef(0);
  const hubButtons = useRef<HTMLDivElement>(null);
  const retiredReviewButton = useRef<HTMLButtonElement>(null);
  /* Round 1570: the Hall wall as this browser holds it (null until read, and always with no Hall bound), the
     wall screen when it is open (where it opened from, and the plaque on its own screen), its two openers, and
     its reveal: keyed on the view, so opening the wall from the bottom of the tall create screen brings the
     wall's top in under the menu bar. All above the focus effect and every early return. */
  const [wall, setWall] = useState<HallWall | null>(null);
  const [wallView, setWallView] = useState<{ from: 'create' | 'retired'; plaque: string | null } | null>(null);
  /* The career whose plaque this browser refused (by its wall key), so the wall's honest line shows only after a
     real refusal, never while the rules are still on their way. */
  const [wallRefused, setWallRefused] = useState<string | null>(null);
  const createWallButton = useRef<HTMLButtonElement>(null);
  const retiredWallButton = useRef<HTMLButtonElement>(null);
  const wallTop = useRevealScroll<HTMLDivElement>(wallView ? (wallView.plaque === null ? 'grid' : `plaque:${wallView.plaque}`) : 'closed');
  useEffect(() => {
    if (!reviewReturn.current) return;
    const target = reviewReturn.current === 'retired' ? retiredReviewButton.current
      : reviewReturn.current === 'wallCreate' ? createWallButton.current
      : reviewReturn.current === 'wallRetired' ? retiredWallButton.current
      : hubButtons.current?.querySelectorAll<HTMLButtonElement>('button')[reviewHubIndex.current];
    target?.focus({ preventScroll: true });
    reviewReturn.current = null;
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const box = target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) target.scrollIntoView({
        block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [panel, retiredReview, wallView]);
  /* Round 469: the News box opens on three screens, the paper, the gram and
     the rival, so the hub keeps its five boxes (simCareerHub holds that). */
  const [newsTab, setNewsTab] = useState<'headlines' | 'fans' | 'rival'>('headlines');
  const [career, setCareer] = useState<CareerState | null>(null);
  const careerEntryScreen = useRevealScroll<HTMLDivElement>(career?.prospect?.seed, { enabled: phase === 'season' && !!career?.prospect && career.seasons.length === 0 });
  useEffect(() => {
    if (phase === 'season' && focusCareerEntry.current) {
      focusCareerEntry.current = false;
      careerEntryButton.current?.focus({ preventScroll: true });
    }
  }, [phase]);
  const practiceButtonRef = useRef<HTMLButtonElement>(null);
  const [teamQuality, setTeamQuality] = useState<number | null>(null);
  const creatorSport = sport.slug === 'nba' ? null : sport.slug;
  const [restoredCreator] = useState(() => creatorSport ? readUsCareerCreatorDraft(creatorSport, sport.create, sport.saveKey) : undefined);
  const [draft, setDraft] = useState(() => entry?.draft ?? restoredCreator?.draft ?? emptyUsCareerDraft(sport.create));
  const {
    initialDraft: initialCreator, storedDraft: storedCreator, status: creatorDraftStatus, retry: retryCreatorDraft,
  } = useUsCareerCreatorDraftSave(creatorSport, sport.saveKey, draft, restoredCreator?.raw ?? null,
    phase === 'create' && saveFailure !== 'remove');
  const [creatorReturnRefused, setCreatorReturnRefused] = useState(false);
  const consumedEntry = useRef(false);
  const { nameInput, eraId, pos, archetypeId, appearance } = draft;
  const [feed, setFeed] = useState<string[]>([]);
  const [pendingEvent, setPendingEvent] = useState<CareerEvent | null>(null);
  const [decisionOutcome, setDecisionOutcome] = useState<CareerDecisionOutcomeData | null>(null);
  /* Round 1544: the international summers, with the board's other state and above every early return (critic
     advice 21, the React error #310 rule). intlFace is the sport's whole face once it has loaded (the binding's
     static gate decides when: a call waiting, or a save that carries a summer), held with the sport it came from.
     intlResult is the screen of a call he just answered, transient like decisionOutcome: a reload does not show
     it again, and the summer row keeps the medal. */
  const [intlFace, setIntlFace] = useState<{ of: UsCareerSport; face: UsIntlSport<CareerState> } | null>(null);
  const [intlResult, setIntlResult] = useState<{ row: Extract<IntlSummerEntry, { went: true }>; tournament: IntlTournament | null; notes: IntlSummerNotes } | null>(null);
  const intlAnswered = useRef<string | null>(null);
  /* Round 1557: the Trophy Case's International view is open (a state of the trophies panel, with its own Back). */
  const [intlOpen, setIntlOpen] = useState(false);
  const consumedEvent = useRef<CareerEvent | null>(null);
  /* Round 1038: the summer slot ('year:at') the last answer spent, so a
     double tap can never apply two cards of one summer. */
  const consumedSlot = useRef<string | null>(null);
  const decisionReturn = useRef(false);
  useEffect(() => {
    if (phase !== 'season') {
      setDecisionOutcome(null);
      decisionReturn.current = false;
    }
  }, [phase]);
  useEffect(() => {
    if (decisionOutcome || !decisionReturn.current) return;
    decisionReturn.current = false;
    const target = careerEntryButton.current;
    target?.focus({ preventScroll: true });
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const box = target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) target.scrollIntoView({
        block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [decisionOutcome]);
  const [lastLine, setLastLine] = useState<SeasonLine | null>(null);
  /* Offers and negotiations are saved for this exact unplayed contract year. */
  const [faWindow, setFaWindow] = useState<FaWindow | null>(null);
  const [extTalk, setExtTalk] = useState<ExtensionTalk | null>(null);
  /* Set when you have turned an extension down, so the same season
     does not ask twice. Cleared the moment a season is actually played. */
  const extDeclinedRef = useRef(false);
  const [talkLine, setTalkLine] = useState<string | null>(null);
  const [marketTalk, setMarketState] = useState<UsCareerMarketTalk | null>(null);
  const marketRef = useRef<UsCareerMarketTalk | null>(null);
  const setMarketTalk = useCallback((next: UsCareerMarketTalk | null) => {
    marketRef.current = next;
    setMarketState(next);
    setExtTalk(next?.kind === 'extension' && !next.declined ? next.talk : null);
    setFaWindow(next?.kind === 'freeagency' ? next.window : null);
    setTalkLine(next?.reply ?? null);
  }, []);
  /* Round 186: the season curtain. Transient like the market window: never
     persisted, so a reload mid-reveal opens on the save's real screen. */
  const [reveal, setReveal] = useState<SeasonReveal | null>(null);
  /* Round 530: draft day. The same three strings create() pushes into the
     feed, held for the card until the first season is played. Transient
     like the curtain: a reload lands on the plain hub. */
  const [draftDay, setDraftDay] = useState<DraftDayFacts | null>(null);
  /* Round 530 review: which inbox rows this save has already shown. It lives
     here rather than in InboxPanel because the panel is mounted only while the
     inbox tab is open, so a set inside it started empty on every open and
     replayed the whole list with nothing new in it. */
  const inboxSeenRef = useRef<Set<string>>(new Set());
  // Hold both the answer and its acknowledgement before React rerenders.
  const consumedRivalryAction = useRef<RivalryChoice | RivalryOutcome | null>(null);
  /* Round 126: the coaching career. It lives in a ref as well as in state so
     persist can always write the current one without every existing call site
     having to learn about it. */
  const [coach, setCoach] = useState<CoachCareerState | null>(null);
  const [coachFeed, setCoachFeed] = useState<string[]>([]);
  const coachRef = useRef<CoachCareerState | null>(null);
  // Round 61: the owner's no scroll rule. When a new crossroads or a new
  // season result lands, it pulls itself into view instead of rendering
  // below the fold where a phone player never sees it.
  /* Release AX fix pass (the screens review, major 1): a push is a new step too. Since the saved talks a push
     swaps the whole offers window (850 to 1,100 px on a phone) for the chance wheel (375 to 430 px) in the same
     wrapper, and the key below did not move, so a push on a lower offer left the wheel wholly above the window:
     measured over 78 presses, off screen in 12 and under half in view in 32, and the player was left looking at
     the hub tiles. The count of pushes made in the held talk rises by one on a push and at no other time, so
     the wrapper pulls itself into view exactly then. It does NOT move on Continue: the offers window comes back
     at the same top and the panel itself brings the pushed offer back into view (FreeAgencyPanel), and a second
     scroll from here would fight that one. The hook does nothing when the wheel's top is already readable. */
  const pushesMade = !marketTalk ? 0 : marketTalk.kind === 'extension' ? (marketTalk.talk.pushed ? 1 : 0)
    : marketTalk.window.offers.filter(o => o.pushed).length;
  /* Round 1544: the summer whose call waits on an answer, from the binding's static gate (no ledger, no
     module): derived from the save, so a reload asks again until he answers. The whole face loads the first
     time a call waits (the load hunk loads it too for a save that carries a summer). */
  const intlCallYear = career && sport.intl && (phase === 'season' || phase === 'event') ? sport.intl.pendingYear(career) : null;
  const intl = intlFace?.of === sport ? intlFace.face : null;
  useEffect(() => {
    if (intl || !sport.intl || intlCallYear === null) return;
    let live = true;
    sport.intl.load().then(face => { if (live) setIntlFace({ of: sport, face }); })
      .catch(() => { /* a chunk that fails to load: the site's preloadError listener reloads once */ });
    return () => { live = false; };
  }, [sport, intl, intlCallYear]);
  /* A new call (or none) frees the double tap guard of answerIntlCall. */
  useEffect(() => { intlAnswered.current = null; }, [intlCallYear]);
  /* Round 1557 (1544's review, minor 6): the curtain closing is a screen change of its own, so whatever comes after
     it (the national team's call, the summer's card) arrives in view the way every other step does. Before this
     term the press changed the key once, for the curtain, and its Continue changed nothing. */
  const revealRef = useRevealScroll<HTMLDivElement>(
    `${phase}:${pendingEvent?.id ?? ''}:${career?.seasons.length ?? 0}:${pushesMade}:${intlCallYear ?? ''}:${intlResult ? 'intl' : ''}:${reveal ? 'curtain' : ''}`,
  );

  /* Round 470: opening a hub box is a new screen, so it obeys the owner's no
     scroll rule like every other one. Measured on a 390 by 844 phone before
     this line existed: tapping News from the bottom of the hub left the page
     at scrollY 443 with the panel's own back button 246px above the fold, so
     the player landed underneath the screen he had just opened. The hook does
     nothing when the top of the panel is already readable. */
  const panelRef = useRevealScroll<HTMLDivElement>(`${panel}:${newsTab}:${intlOpen ? 'intl' : ''}${draftClassOpen ? ':draft-class' : ''}`);
  /* Round 1557: leaving the trophies panel any way at all closes the International view, so the case opens on itself. */
  useEffect(() => { if (panel !== 'trophies') setIntlOpen(false); }, [panel]);
  useEffect(() => { if (panel !== 'stats') setDraftClassOpen(false); }, [panel]);

  /* Round 1569 (the lead's ruling R1, report A's own screen). A start or a
     restart swaps the whole board: Enter the draft swaps the tall create
     screen for the shorter hub, the road to the draft and its draft day do the
     same, and a confirmed Start over or New career swaps a hub or the retired
     card for the create screen. The page kept the old screen's scroll, so at
     1318 x 647 the hub's top sat above the viewport and the window was left on
     the guide below the board: the player saw no game. The count rises on
     those presses and at no other time (never on a load, a reload or a hub
     tile), and the board's own wrapper pulls its top in under the menu bar.
     Like every reveal it does nothing when that top is already readable. */
  const [careerStart, setCareerStart] = useState(0);
  const boardTop = useRevealScroll<HTMLDivElement>(careerStart);

  /* Round 643: the coaching career comes after retirement, so it is still a
     finished playing career. With done on the retired screen alone, every
     Resume coaching then Back went false then true and paid the whole legacy
     again. The same shape in all four My Career boards. */
  const lastFinish = useRef(false);
  const done = (phase === 'retired' || phase === 'coach') && !writeMoved && ((!saveFailure && !saveWriting) || lastFinish.current);
  useGameCompletion(sport.gameSlug, done, career ? sport.legacyOf(career).score : 0);
  useEffect(() => { lastFinish.current = done; }, [done]);
  /* Round 1039: the Hall record is derived (src/lib/careerHallOfFame.ts says
     why), so a retired save from before the bind gets its ballot on its next
     visit. hallLanded holds the Hall pill and the confetti until the card's
     last ballot has landed; hallFolded is Continue on that card. */
  const hallRecord = useMemo(
    () => (phase === 'retired' && career?.retired && sport.hall ? hallRecordFor(sport.hall, career) : null),
    [phase, career, sport],
  );
  const [hallLanded, setHallLanded] = useState(false);
  const [hallFolded, setHallFolded] = useState(false);
  useEffect(() => { setHallLanded(false); setHallFolded(false); }, [sport, career?.name, career?.retired]);

  /* Round 1570: the Hall wall, read after mount and never during render, so the saved page (drawn with empty
     storage) and the first paint agree. A bound Hall gates every piece of the wall: the parity replay binds
     none, and sees no read, no write and no element. Junk reads as an empty wall the next plaque replaces. */
  useEffect(() => {
    if (!sport.hall) return;
    try {
      const raw = localStorage.getItem(hallWallKey(sport.slug));
      if (!raw) { setWall({ entries: [], writable: true }); return; }
      const stored: unknown = JSON.parse(raw);
      let live = true;
      /* The keep effect's wall is newer than this read, so a read that lands after it changes nothing. */
      import('@/lib/usCareerHallWall').then(m => { if (live) setWall(w => w ?? m.sanitizeHallWall(stored, sport.slug)); })
        .catch(() => { /* a chunk that fails to load: the site's preloadError listener reloads once */ });
      return () => { live = false; };
    } catch { setWall({ entries: [], writable: true }); }
  }, [sport]);
  /* Round 1570: a retired career goes up on the wall, keyed by career: when it retires in this visit (after
     persist has stamped its calibration) and on the first load of a retired save from before this round,
     whose save is never written. It waits while a save write is refused: a refused retirement means the
     disk still holds the live career, and a plaque for it would be a ghost. The same plaque again writes
     nothing, and a changed record replaces its own plaque where it hangs (never a second one). A wall of a
     version this build does not know is never written over. A refused write throws past setWall, so the
     prompt never says the card stays when the browser did not keep it; until the rules have loaded and the
     plaque is up it says the card goes, which is then true. */
  /* Release BU (the lead's L3, the 1570 x 1557 seam): a loaded save that carries an international block waits
     for its repair (the load hunk loads the sport's intl face, repairs a copy and swaps it in). Writing before
     that put the unrepaired plaque up first, and a restart confirmed inside that window left it there. The hold
     lifts in the render that holds the face, with the repaired copy when the repair changed anything. */
  const intlRepairPending = !!sport.intl && (career as { intl?: unknown } | null)?.intl !== undefined && !intl;
  useEffect(() => {
    if (!sport.hall || !career?.retired || writeMoved || saveFailure || saveWriting || intlRepairPending) return;
    const retired = career, mine = wallKeyOf(career, sport.hall);
    let live = true;
    import('@/lib/usCareerHallWall').then(m => {
      if (!live) return;
      try {
        const entry = m.hallWallEntry(sport, retired);
        if (!entry) return;
        const key = hallWallKey(sport.slug);
        const raw = localStorage.getItem(key);
        let was: HallWall;
        try { was = m.sanitizeHallWall(raw ? JSON.parse(raw) : null, sport.slug); } catch { was = { entries: [], writable: true }; }
        if (!was.writable) { setWall(was); return; }
        const next = m.addToWall(was.entries, entry);
        if (next !== was.entries) localStorage.setItem(key, JSON.stringify({ v: 1, entries: next }));
        setWall({ entries: next, writable: true });
      } catch { setWallRefused(mine); /* the career is still on its save, and the prompt keeps saying the card goes */ }
    }).catch(() => { /* a chunk that fails to load: the site's preloadError listener reloads once */ });
    return () => { live = false; };
  }, [career, sport, writeMoved, saveFailure, saveWriting, intlRepairPending]);

  useEffect(() => {
    if (hasCareerSaveLock() && loadedSaveKey.current === sport.saveKey) return;
    loadedSaveKey.current = sport.saveKey;
    campRevision.current = null;
    campRevisionRead.current = null;
    campRetry.current = false;
    pendingSave.current = null;
    unconfirmedWrite.current = null;
    saveOwnerLost.current = false;
    setWriteMoved(false);
    setSaveFailure(null);
    setDecisionOutcome(null);
    consumedEvent.current = null;
    decisionReturn.current = false;
    let raw: string | null = null;
    try { raw = localStorage.getItem(sport.saveKey); } catch { /* The game can still play without saving. */ }
    savedBytes.current = raw;
    setTradeSaveMoved(false);
    setUnreadableHistory(null);
    if (!raw) {
      if (entry && !consumedEntry.current) {
        consumedEntry.current = true;
        if (entry.mode === 'prospect') beginProspect();
        else create();
      }
      return;
    }
    try {
      const s = JSON.parse(raw) as SaveShape;
      if (!s.c) {
        if (s.phase === 'prospect') {
          const pending = loadUsCareerProspect(sport, s.prospect);
          if (pending) {
            prospectRef.current = pending;
            setProspect(pending);
            setPhase('prospect');
          } else setProspectNotice('This prospect save is incomplete. Create a new prospect to play again.');
        }
        return;
      }
      if (!readableUsCareerSeasonHistory(s.c.seasons, sport.slug)) {
        setUnreadableHistory(raw);
        return;
      }
      /* Round 182, repair-on-load: a pre-182 career was a de facto starter. */
      if (!s.c.role) s.c.role = 'starter';
      if (s.c.prospect && (!loadPreDraft(s.c.prospect) || s.c.prospect.sport !== sport.slug)) delete s.c.prospect;
      /* Round 422: rebuild a balance the pre 422 bug drove below zero. Costs
         were charged every year against income that was never banked, so a
         negative number here is the defect and never a debt the player chose.
         A healthy save is returned untouched. */
      const loaded: CareerState = sport.repairNetWorth(s.c);
      if (loaded.pendingRivalryOutcome && !validRivalryOutcome(loaded.pendingRivalryOutcome)) {
        delete loaded.pendingRivalryOutcome;
      }
      /* Round 1038: the summer, the ledger and the salt are each checked
         alone, and a broken one is dropped alone. Old saves have none. */
      repairSummerOnLoad(loaded);
      /* Round 1039: the retirement answers, the speech and the recorded jersey,
         each checked alone. Old saves have none. */
      repairHallOnLoad(loaded);
      /* Round 1544: the international summers, each row checked alone (careerIntl.ts repairIntlOnLoad). The
         module loads only for a save that carries a block; the repair runs on a copy and the copy is taken only
         while the career on screen is still the one loaded. A save with no block loads nothing. */
      const intlGate = sport.intl;
      if (intlGate && (loaded as { intl?: unknown }).intl !== undefined) {
        intlGate.load().then(face => {
          setIntlFace({ of: sport, face });
          const copy: CareerState = JSON.parse(JSON.stringify(loaded));
          if (face.repairOnLoad(copy)) setCareer(prev => (prev === loaded ? copy : prev));
        }).catch(() => { /* a chunk that fails to load: the site's preloadError listener reloads once */ });
      }
      setCareer(loaded);
      setLastLine(loaded.seasons[loaded.seasons.length - 1] ?? null);
      setTeamQuality(s.teamQuality);
      /* Round 126, house pattern from ensureContracts and ensureAcademy in
         clubManager.ts: repair whatever is on disk instead of trusting it. A
         save written before this round has no coaching career at all, comes
         back null, and opens on the retirement screen with one new button. */
      const co = ensureCoachCareer(s.coach, sport.slug);
      coachRef.current = co;
      setCoach(co);
      const restoredPhase: Phase = !s.c.retired ? 'season' : s.phase === 'coach' && co ? 'coach' : 'retired';
      if (restoredPhase !== 'season') markRestoredFinish(sport.gameSlug);
      const heldTalk = restoreMarketTalk(s.contractTalk, loaded, sport.slug, sport.freeAgencyContact?.teams(loaded).map(t => t.id));
      setMarketTalk(heldTalk);
      extDeclinedRef.current = heldTalk?.kind === 'extension' && heldTalk.declined;
      if (heldTalk && !(heldTalk.kind === 'extension' && heldTalk.declined)) {
        setPhase(heldTalk.kind === 'extension' ? 'extension' : 'freeagency');
        return;
      }
      /* Round 1038: a save in the middle of a summer opens on the card it
         left, rebuilt from the save by the same computation that first showed
         it. A summer whose cards have all moved past ends here, and the team
         quality roll its last answer would have made is made now. */
      if (restoredPhase === 'season' && loaded.summer) {
        const card = seekSummerCard(loaded, sport, talkDeckFilter(loaded, sport.hall));
        if (card) {
          consumedSlot.current = null;
          setPendingEvent(card);
          setPhase('event');
          return;
        }
        const tq = sport.rollTeamQuality(s.teamQuality, Math.random, loaded);
        setTeamQuality(tq);
        persist(loaded, 'season', tq);
      }
      setPhase(restoredPhase);
    } catch { /* fresh */ }
  }, [sport, entry]);

  const ownsSave = useCallback((key: string, current: string | null) => {
    const unconfirmed = unconfirmedWrite.current;
    return current === savedBytes.current || (unconfirmed?.key === key && unconfirmed.value === current);
  }, []);

  const refuseMovedSave = useCallback(() => {
    pendingCampSave.current = null;
    saveOwnerLost.current = true;
    pendingSave.current = null;
    unconfirmedWrite.current = null;
    setSaveFailure(null);
    setWriteMoved(true);
  }, []);

  const finishInsideSaveLock = useCallback((write: () => void) => {
    saveLockHeld.current = true;
    try { write(); }
    finally { saveLockHeld.current = false; }
  }, []);

  const withCampRevision = useCallback((ready: () => boolean, write: () => void) => {
    const expected = campRevision.current;
    if (!rotation || expected === null || campWriting.current) return;
    campWriting.current = true;
    const commit = async () => {
      if (!ready()) return;
      const next = await rotation.saveRevision(expected);
      if (campRevision.current !== expected) return;
      if (next === null) { refuseMovedSave(); return; }
      campRevision.current = next;
      if (ready()) {
        finishInsideSaveLock(write);
        campRetry.current = !!pendingSave.current;
      }
    };
    const request = hasCareerSaveLock() ? withCareerSaveLock(saveLock, commit) : commit();
    return request.catch(() => { toast.error('Could not reserve this career save. Check browser storage and try again.'); })
      .finally(() => { campWriting.current = false; });
  }, [rotation, saveLock, refuseMovedSave, finishInsideSaveLock]);

  const writePendingSave = useCallback(() => {
    const pending = pendingSave.current;
    if (saveOwnerLost.current || !pending || pending.key !== sport.saveKey) return;
    try {
      const current = localStorage.getItem(pending.key);
      if (!ownsSave(pending.key, current)) { refuseMovedSave(); return; }
      const earlier = unconfirmedWrite.current;
      const acknowledged = earlier?.key === pending.key && earlier.value === current;
      savedBytes.current = current;
      unconfirmedWrite.current = null;
      if (!acknowledged || current !== pending.value) {
        if (pending.value === null) localStorage.removeItem(pending.key);
        else localStorage.setItem(pending.key, pending.value);
        /* If the receipt is refused, only this exact attempted value can be
           recognized as ours on a later press. */
        unconfirmedWrite.current = pending;
        if (localStorage.getItem(pending.key) !== pending.value) throw new Error('career save did not read back');
      }
      savedBytes.current = pending.value;
      if (pendingCampSave.current) {
        setCareer(pendingCampSave.current);
        pendingCampSave.current = null;
      }
      unconfirmedWrite.current = null;
      pendingSave.current = null;
      setSaveFailure(null);
    } catch {
      setSaveFailure(pending.value === null ? 'remove' : 'write');
      return;
    }
    pending.onAccepted?.();
    if (pending.value !== null && creatorSport) {
      clearUsCareerCreatorDraft(creatorSport, storedCreator.current);
      storedCreator.current = null;
    }
    if (pending.value !== null && onEntrySaved.current) {
      const onSaved = onEntrySaved.current;
      onEntrySaved.current = undefined;
      onSaved();
    }
  }, [sport.saveKey, creatorSport, ownsSave, refuseMovedSave]);
  const claimPendingSave = useCallback(() => {
    if (!pendingSave.current || saveOwnerLost.current) return;
    if (saveLockHeld.current || !hasCareerSaveLock()) return writePendingSave();
    if (pendingClaim.current) return pendingClaim.current;

    const stopWaiting = holdPendingSave(() => pendingSave.current === null);
    setSaveWriting(true);
    const claim = withCareerSaveLock(saveLock, writePendingSave).catch(() => {
      const pending = pendingSave.current;
      if (pending?.key === sport.saveKey) setSaveFailure(pending.value === null ? 'remove' : 'write');
    }).finally(() => {
      if (pendingClaim.current === claim) {
        pendingClaim.current = null;
        setSaveWriting(false);
      }
      stopWaiting();
    });
    pendingClaim.current = claim;
    return claim;
  }, [saveLock, sport.saveKey, writePendingSave]);

  const retrySave = useCallback(() => {
    const pending = pendingSave.current;
    if (campRetry.current && pending) {
      return withCampRevision(() => pendingSave.current === pending && !saveOwnerLost.current, writePendingSave);
    }
    return claimPendingSave();
  }, [withCampRevision, writePendingSave, claimPendingSave]);
  /* Round 1144: while a save is refused the storage seam knows one is
     waiting here, so a reload the app makes on its own account (a new build,
     a stale chunk, the Season Center tile's Reload) retries it once first and
     stays on the page while it is still refused. The retry is the one above,
     untouched; the answer is whether anything is still waiting after it. */
  useEffect(() => {
    if (!saveFailed) return;
    return holdPendingSave(() => { retrySave(); return pendingSave.current === null; });
  }, [saveFailed, retrySave]);
  const saveValue = useCallback((value: string | null, onAccepted?: () => void) => {
    if (saveOwnerLost.current) return;
    campRetry.current = false;
    pendingSave.current = { key: sport.saveKey, value, onAccepted };
    claimPendingSave();
  }, [sport.saveKey, claimPendingSave]);
  const persist = useCallback((c: CareerState, ph: Phase, tq: number | null, onAccepted?: () => void) => {
    expireUsCareerProgramme(c);
    if (sport.hall) stampOnRetirement(c, sport.saveKey); // Round 1051: the calibration stamp, on the write that retires a career
    /* Release AO: the stamp stays above the write. Round 1084's saveValue holds the write's try (and the retry
       of a refused one), so the stamped career is what gets serialised, first time and on every retry. */
    const heldTalk = restoreMarketTalk(marketRef.current, c, sport.slug, sport.freeAgencyContact?.teams(c).map(t => t.id));
    if (!heldTalk && marketRef.current) setMarketTalk(null);
    saveValue(JSON.stringify({ c, phase: ph, teamQuality: tq, coach: coachRef.current,
      ...(heldTalk ? { contractTalk: heldTalk } : {}) } satisfies SaveShape), onAccepted);
  }, [sport, saveValue, setMarketTalk]);

  // Keep read, simulation and write together for actions that inspect the active career.
  const withCareerAction = (action: () => void, prepared?: Promise<(() => void) | null>) => {
    const commit = (write: () => void) => {
      if (viewedCareerBytes === savedBytes.current) finishInsideSaveLock(write);
    };
    const run = () => prepared ? prepared.then(write => { if (write) commit(write); }) : commit(action);
    if (saveLockHeld.current || !hasCareerSaveLock()) return prepared ? run() : action();
    if (actionClaim.current) return actionClaim.current;
    const stopWaiting = holdPendingSave(() => false);
    const claim = withCareerSaveLock(saveLock, run).catch(() => {
      toast.error('Could not reserve this career save. Check browser storage and try again.');
    }).finally(() => {
      if (actionClaim.current === claim) actionClaim.current = null;
      stopWaiting();
    });
    actionClaim.current = claim;
    return claim;
  };

  const openPractice = () => {
    if (!career || phase !== 'season' || pendingSave.current) return;
    practiceBankedRef.current = false;
    setPracticeOpen(true);
  };
  const closePractice = () => {
    practiceBankedRef.current = true;
    setPracticeOpen(false);
    practiceButtonRef.current?.focus({ preventScroll: true });
  };
  const bankPractice = (drill: string, rawScore: number) => {
    if (!career || !practiceOpen || phase !== 'season' || career.retired || practiceBankedRef.current || pendingSave.current
      || !trainingSessionOpen(career.practice?.year, career.year)) return;
    // Consume the tap immediately, before a second event can use this render.
    practiceBankedRef.current = true;
    const score = trainingScore(rawScore);
    const bank = bankTrainingRating(career.ovr, career.pot, score);
    const c: CareerState = {
      ...career, ovr: bank.ovr,
      practice: { ...bank, year: career.year, drill, score, before: career.ovr },
    };
    persist(c, 'season', teamQuality, () => {
      setCareer(c);
      setFeed(f => [`Practice: ${trainingBankNote(bank)}`, ...f].slice(0, 8));
    });
  };

  const saveProspect = (next: UsCareerProspect) => {
    prospectRef.current = next;
    setProspect(next);
    setPhase('prospect');
    saveValue(JSON.stringify({ c: null, phase: 'prospect', teamQuality: null, coach: null, prospect: next } satisfies SaveShape));
  };
  const beginProspect = () => {
    if (prospectRef.current) return;
    setCareerStart(n => n + 1);
    saveProspect(createUsCareerProspect(sport, {
      name: nameInput.trim() || sport.create.defaultName, pos, archetypeId, eraId, appearance,
      seed: `${sport.slug}:${Math.floor(Math.random() * 0x100000000).toString(36)}`,
    }));
  };
  const advanceProspect = (next: PreDraftState) => {
    // The render that offered the choice can consume it only once.
    if (!prospect || prospectRef.current !== prospect || next === prospect.state) return;
    saveProspect({ ...prospect, state: next });
  };
  const joinCareer = () => {
    const pending = prospectRef.current;
    if (!pending || pending !== prospect || pending.state?.phase !== 'done' || !pending.state.draft) return;
    const state = pending.state;
    const outcome = pending.state.draft;
    const arch = sport.create.archetypes[pending.pos].find(a => a.id === pending.archetypeId)!;
    const rng = keyedRng(`${pending.seed}|career`);
    const c: CareerState = sport.startCareer(pending.name, pending.pos, arch, rng, pending.appearance, pending.eraId,
      { ...outcome, pot: state.pot, health: outcome.devSeasons.length ? 100 : state.health, prospect: state });
    const draftPolicy = sport.historicalDraft?.policyForEra(pending.eraId);
    if (draftPolicy && pending.draftClassPolicy === draftPolicy) sport.historicalDraft!.enableNewCareer(c);
    const tq = sport.rollTeamQuality(null, rng);
    const roleNote = sport.assignRole(c, tq, rng);
    /* Round 1038: the summer's salt, last off this career's own stream. */
    if (summerOn(sport.summer)) c.summerSalt = newSummerSalt(rng);
    if (c.draftPick > 0 && outcome.devSeasons.length === 0) sport.draftNightInbox(c);
    const team = sport.teamLabelOf(c.team, c.eraId);
    setFeed([
      c.draftPick > 0 ? `With pick ${c.draftPick}, the ${team} select ${c.name}.` : `${c.name} joins ${team} as an undrafted signing.`,
      draftPressureLine(c.draftPick, sport.preDraft(pending.eraId).teamIds().length), roleNote,
    ]);
    c.worldId = newSimulationWorldId();
    prospectRef.current = null;
    setProspect(null);
    setCareer(c);
    setTeamQuality(tq);
    setDraftDay(null);
    focusCareerEntry.current = true;
    setCareerStart(n => n + 1);
    setPhase('season');
    persist(c, 'season', tq);
  };

  const create = () => {
    const arch = sport.create.archetypes[pos].find(a => a.id === archetypeId) ?? sport.create.archetypes[pos][0];
    const c: CareerState = sport.startCareer(nameInput.trim() || sport.create.defaultName, pos, arch, Math.random, appearance, eraId);
    if (sport.historicalDraft?.policyForEra(eraId)) sport.historicalDraft.enableNewCareer(c);
    const tq = sport.rollTeamQuality(null, Math.random);
    /* Round 182: the depth chart is set the day you arrive. */
    const roleNote = sport.assignRole(c, tq, Math.random);
    /* Round 796: draft night's text lands before a down is played, drawn
       from the inbox's own keyed stream. */
    sport.draftNightInbox(c);
    /* Round 1038: the summer's salt, drawn after everything else the day
       you arrive draws. The one card knob draws nothing here. */
    if (summerOn(sport.summer)) c.summerSalt = newSummerSalt(Math.random);
    c.worldId = newSimulationWorldId();
    setCareer(c);
    setTeamQuality(tq);
    const pressureLine = draftPressureLine(c.draftPick, sport.firstRoundEnd);
    setFeed([
      `🎓 With pick ${c.draftPick}, the ${sport.teamLabelOf(c.team)} select ${c.name}.`,
      pressureLine,
      roleNote,
    ]);
    /* Round 530: the same facts, given a moment. */
    setDraftDay({ pick: c.draftPick, teamLabel: sport.teamLabelOf(c.team), playerName: c.name, lines: [pressureLine, roleNote], firstRoundEnd: sport.firstRoundEnd });
    setCareerStart(n => n + 1);
    setPhase('season');
    persist(c, 'season', tq);
  };

  /* Release AN: the career the last press of Play left a played season on,
     for the Week by week entry beside Play. The entry reads the season back
     from the save, and a browser whose storage is full refused that write and
     gave it nothing to open. This is the very object the save was asked to
     keep. Null after a press that played no season (a talk, the market, a
     banned year). */
  const playedRef = useRef<CareerState | null>(null);
  type RecordSeason = (career: CareerState, line: SeasonLine) => void;
  const replayClaim = useRef<Promise<void> | null>(null);
  const replayMounted = useRef(false);
  const replayContext = useRef({ career, phase, practiceOpen, tradeSaveMoved });
  replayContext.current = { career, phase, practiceOpen, tradeSaveMoved };
  const [preparingReplay, setPreparingReplay] = useState(false);
  useEffect(() => {
    replayMounted.current = true;
    return () => { replayMounted.current = false; };
  }, []);

  const withSeasonRecorder = (play: (record?: RecordSeason) => void) => {
    if (replayClaim.current) return replayClaim.current;
    if (actionClaim.current) return actionClaim.current;
    const ready = career && sport.loadSeasonRecorder?.(career);
    if (!ready) return withCareerAction(play);
    setPreparingReplay(true);
    const expected = savedBytes.current;
    const prepared = ready.then(recorder => () => {
      const current = replayContext.current;
      if (replayMounted.current && current.career === career && current.phase === phase
        && current.practiceOpen === practiceOpen && current.tradeSaveMoved === tradeSaveMoved && savedBytes.current === expected) {
        play(recorder);
      }
    }, () => {
      if (replayMounted.current) toast.error('The season replay could not load. Try playing again.');
      return null;
    });
    const claim = Promise.resolve(withCareerAction(play, prepared)).finally(() => {
      if (replayClaim.current === claim) replayClaim.current = null;
      if (replayMounted.current) setPreparingReplay(false);
    });
    replayClaim.current = claim;
    return claim;
  };

  const teamPlanSaveChanged = (requesting: boolean) => {
    const trade = sport.tradeRequest;
    const priority = sport.rosterPriority;
    const bullpen = sport.bullpenRole;
    const tandem = sport.goalieTandem;
    const passingDown = sport.passingDownRole;
    const qbRun = sport.qbRunPlan;
    const batting = sport.battingApproach;
    const restPlan = sport.restPlan;
    if (!career || (!trade && !priority && !bullpen && !tandem && !passingDown && !qbRun && !batting && !restPlan) || pendingSave.current) return false;
    const currentBullpen = bullpen?.current(career);
    const currentTandem = tandem?.current(career);
    const currentPassingDown = passingDown?.current(career);
    const currentQbRun = qbRun?.current(career);
    const currentBatting = batting?.current(career);
    const currentRest = restPlan?.current(career);
    try {
      const raw = localStorage.getItem(sport.saveKey);
      if (raw === savedBytes.current) return false;
      const stored = raw ? JSON.parse(raw) as SaveShape : null;
      if (stored?.c && (passingDown?.completed(stored.c, career.year, career.team) || qbRun?.completed(stored.c, career.year, career.team) || batting?.completed(stored.c, career.year, career.team)
        || restPlan?.completed(stored.c, career.year, career.team))
        && summerCareerKey(stored.c) === summerCareerKey(career)) {
        setTradeSaveMoved(true);
        return true;
      }
      if (stored && (stored.phase === 'season' || stored.phase === 'freeagency') && stored.c && stored.teamQuality != null
        && (trade?.receipt(stored.c) || priority?.receipt(stored.c) || bullpen?.current(stored.c) || currentBullpen
          || tandem?.current(stored.c) || currentTandem || passingDown?.current(stored.c) || currentPassingDown
          || qbRun?.current(stored.c) || currentQbRun
          || batting?.current(stored.c) || currentBatting || restPlan?.current(stored.c) || currentRest)
        && stored.c.year === career.year && summerCareerKey(stored.c) === summerCareerKey(career)) {
        const held = restoreMarketTalk(stored.contractTalk, stored.c, sport.slug, sport.freeAgencyContact?.teams(stored.c).map(t => t.id));
        if (stored.phase === 'season' || held?.kind === 'freeagency') {
          savedBytes.current = raw;
          setCareer(stored.c);
          setTeamQuality(stored.teamQuality);
          setMarketTalk(held);
          setPhase(stored.phase);
          return true;
        }
      }
    } catch { /* An unreadable career cannot safely accept a request. */ }
    if (requesting || currentBullpen || currentTandem || currentPassingDown || currentQbRun || currentBatting || currentRest) setTradeSaveMoved(true);
    return requesting || Boolean(currentBullpen || currentTandem || currentPassingDown || currentQbRun || currentBatting || currentRest);
  };

  const playSeason = (record?: RecordSeason) => {
    playedRef.current = null;
    if (pendingCampSave.current || (career && teamQuality != null && rotation?.held(career)
      && !rotation.view(career, teamQuality)?.roleAfter)) return;
    if (!career || teamQuality == null || practiceOpen || tradeSaveMoved || teamPlanSaveChanged(false) || careerSaveMoved(true)) return;
    /* Round 195: a played season counts as playing TODAY, the Round 159
       soccer rule reaching the American careers. Unscored on purpose: the
       scored completion stays the retirement legacy. */
    recordActivity(`/${sport.gameSlug}`);
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const practice = readUsCareerPracticeResult(c.practice, c.year);

    // Round 56: an indefinite suspension costs the whole season. It still
    // counts as a year of your life, so you age, decline and lose the money.
    if ((c.suspendedSeasons ?? 0) > 0) {
      c.suspendedSeasons = (c.suspendedSeasons ?? 0) - 1;
      const banned: SeasonLine = sport.suspendedLine(c);
      if (practice) banned.practice = practice;
      c.seasons.push(banned);
      c.headlines = pushHeadlines(c.headlines, sport.headlinesFor(c, banned));
      const banNotes = sport.progress(c, Math.random);
      settleUsCareerProgramme(c, banned, sport.slug);
      setLastLine(banned);
      setCareer(c);
      setFeed([sport.suspendedNote, ...banNotes]);
      /* Round 186: even a banned year gets its card, muted on purpose. */
      setReveal(buildSeasonReveal({
        year: banned.year,
        subHeader: `${sport.teamLabelOf(banned.team, c.eraId)} · age ${banned.age} · ${c.pos}`,
        teamResult: 'SUSPENDED', statLine: '', campNote: null, notes: [], progressNotes: banNotes,
      }));
      if (sport.shouldRetire(c) || endsAfterSeason(c, banned.year)) {
        c.retired = true;
        setPhase('retired');
        persist(c, 'retired', teamQuality);
        return;
      }
      setPhase('season');
      persist(c, 'season', teamQuality);
      return;
    }

    /* Round 179: no deal, no kickoff. The window is guaranteed here, which
       also closes the old hole where the event deck could skip the contract
       card and let you play years on an expired contract. */
    /* Round 207: the last year of a deal is a decision, not just another
       season. Offered before the season is played, because that is when a
       club and a player actually have this conversation. */
    /* Round 1039: never in an announced farewell season. That season ends
       the career, so the card's "play the year out and reach free agency" is
       false, and signing would pay the last year at a rate for years that
       never come (MLB's deck farewell leaves exactly one year on the deal). */
    const existingTalk = restoreMarketTalk(marketRef.current, c, sport.slug, sport.freeAgencyContact?.teams(c).map(t => t.id));
    if (existingTalk && !(existingTalk.kind === 'extension' && existingTalk.declined)) {
      setPhase(existingTalk.kind === 'extension' ? 'extension' : 'freeagency');
      return;
    }
    if (extensionDue(c) && !isFarewellSeason(c.retirement, c.year) && !extDeclinedRef.current) {
      setMarketTalk(openMarketExtension(c, sport.slug, sport.buildExtension(c, Math.random)));
      setPhase('extension');
      persist(c, 'extension', teamQuality);
      return;
    }
    extDeclinedRef.current = false;

    if (c.contractYears <= 0) {
      /* Round 1039: a farewell season's market offers one year. Cut after the
         build, so the draws are the same ones. */
      const fa = sport.buildFaWindow(c, teamQuality, Math.random);
      setMarketTalk(openMarketFreeAgency(c, sport.slug, isFarewellSeason(c.retirement, c.year) ? oneYearWindow(fa) : fa));
      setPhase('freeagency');
      persist(c, 'freeagency', teamQuality);
      return;
    }

    /* Round 182: every season starts with a camp, and camps have losers. */
    const campNote = rotation?.held(c) ? rotation.annual(c, teamQuality, Math.random) : sport.campBattle(c, teamQuality, Math.random);
    const programmePreparation = prepareUsCareerProgramme(c, sport.slug);
    const { line, notes } = sport.simSeason(c, teamQuality, Math.random, inSeasonRating, programmePreparation);
    if (practice) line.practice = practice;
    record?.(c, line);
    playedRef.current = c;
    restoreUsCareerProgramme(c, programmePreparation);
    const progressNotes = sport.progress(c, Math.random, line.seasonRating);
    settleUsCareerProgramme(c, line, sport.slug, programmePreparation);
    /* Round 469: the paper writes the season up, position aware, and the
       lines stay on the save so the News screen survives a reload. */
    c.headlines = pushHeadlines(c.headlines, sport.headlinesFor(c, line));
    setLastLine(line);
    /* Round 186: the curtain. Every string in it is one the engine already
       wrote; the true stat line is on screen from frame one. */
    /* Round 1544: the national team's call, from the binding's static gate, closes the curtain (critic advice
       22: it is shown after the season, so it says what comes next). The feed below is unchanged. */
    const intlCurtain = sport.intl?.curtainLine(c) ?? null;
    const champion = usCareerChampionText(sport, line, c.eraId);
    setReveal(buildSeasonReveal({
      year: line.year,
      subHeader: `${sport.teamLabelOf(line.team, c.eraId)} · age ${line.age} · ${c.pos}`,
      teamResult: line.teamResult, statLine: statLine(line, c.pos),
      seasonRating: line.seasonRating,
      /* Round 1039: the last season of an announced farewell says so. */
      campNote, notes: [
        ...(isFarewellSeason(c.retirement, line.year) ? ['Farewell season'] : []),
        ...(champion ? [champion] : []),
        ...notes,
      ],
      progressNotes: intlCurtain ? [...progressNotes, intlCurtain] : progressNotes,
    }));
    const newFeed = [...(campNote ? [campNote] : []), ...notes, ...progressNotes];
    /* Round 1039: a farewell he announced (on the talk or on a deck card) ends
       the career after its season, exactly as the hard stop does. */
    if (sport.shouldRetire(c) || endsAfterSeason(c, line.year)) {
      c.retired = true;
      setCareer(c);
      setFeed(newFeed);
      setPhase('retired');
      persist(c, 'retired', teamQuality);
      return;
    }
    /* Round 1038: the summer. On the one card knob this is exactly the old
       sport.drawEvent(c, Math.random) and writes nothing onto c. */
    /* Round 1039: while the retirement talk is pending, the deck's own
       retirement cards are held out of this offseason, so it never asks twice
       (src/lib/usCareerRetirementFlow.ts). With no Hall bound nothing is held. */
    const ev = startSummer(c, sport, Math.random, talkDeckFilter(c, sport.hall));
    if (!ev) {
      /* Only a summer can deal nothing (every card it dealt has already moved
         past); the offseason then ends as an answered one does. */
      const tq = sport.rollTeamQuality(teamQuality, Math.random, c);
      setTeamQuality(tq);
      setCareer(c);
      setFeed(newFeed);
      setPhase('season');
      persist(c, 'season', tq);
      return;
    }
    consumedEvent.current = null;
    consumedSlot.current = null;
    setPendingEvent(ev);
    setCareer(c);
    setFeed(newFeed);
    setPhase('event');
    persist(c, 'event', teamQuality);
  };

  /* Round 1544: his answer to the national team. The face plays the tournament on the career's own keyed
     stream (never Math.random) on a copy, and the save keeps the phase it had, so the summer's card (dealt at
     the press, never touched here) or the hub comes next, after the result. One answer a summer: a double tap
     is held by the summer it answered. */
  const answerIntlCall = (choice: 'go' | 'rest') => {
    if (!career || !intl || intlCallYear === null) return;
    const slot = `${career.seasons.length}:${intlCallYear}`;
    if (intlAnswered.current === slot) return;
    intlAnswered.current = slot;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const res = intl.answer(c, choice);
    if (!res) return;
    setCareer(c);
    persist(c, phase, teamQuality);
    if (res.row.went) setIntlResult({ row: res.row, tournament: res.tournament, notes: intl.summerNotes(res.row.edition, res.row.age) });
  };

  /* Round 1038: an answer inside a summer. The card applies (card 1 on the
     season's stream, later cards on their own), the save moves to the next
     card, and the outcome screen shows; its Continue opens that card. Team
     quality is rolled once, after the last card. */
  const chooseSummerOption = (idx: number) => {
    if (!career?.summer || !pendingEvent) return;
    const slot = `${career.summer.year}:${career.summer.at}`;
    if (consumedSlot.current === slot) return;
    consumedSlot.current = slot;
    consumedEvent.current = pendingEvent;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const { line, next } = answerSummerCard(c, sport, pendingEvent, idx, Math.random, talkDeckFilter(c, sport.hall));
    const tq = next ? teamQuality : sport.rollTeamQuality(teamQuality, Math.random, c);
    setTeamQuality(tq);
    setCareer(c);
    setDecisionOutcome(buildCareerDecisionOutcome({
      title: pendingEvent.title, choice: pendingEvent.options[idx].label,
      before: career, after: c, teamLabel: sport.teamLabelOf,
    }));
    setFeed(f => [line, ...f].slice(0, 6));
    setPendingEvent(null);
    if (next) {
      persist(c, 'event', tq);
      return;
    }
    setPhase('season');
    persist(c, 'season', tq);
  };

  /* Round 1038: Continue on an outcome inside a summer opens the card the
     save already stands on, rebuilt from the save. */
  const openNextSummerCard = () => {
    if (!career?.summer) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const card = seekSummerCard(c, sport, talkDeckFilter(c, sport.hall));
    if (!card) return;
    consumedEvent.current = null;
    setPendingEvent(card);
  };

  const chooseOption = (idx: number) => {
    if (!career || !pendingEvent || phase !== 'event' || consumedEvent.current === pendingEvent || !pendingEvent.options[idx]) return;
    if (career.summer) { chooseSummerOption(idx); return; }
    consumedEvent.current = pendingEvent;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const outcome = pendingEvent.options[idx].apply(c, Math.random);
    const tq = sport.rollTeamQuality(teamQuality, Math.random, c);
    setTeamQuality(tq);
    setCareer(c);
    setDecisionOutcome(buildCareerDecisionOutcome({
      title: pendingEvent.title, choice: pendingEvent.options[idx].label,
      before: career, after: c, teamLabel: sport.teamLabelOf,
    }));
    setFeed(f => [outcome, ...f].slice(0, 6));
    setPendingEvent(null);
    setPhase('season');
    persist(c, 'season', tq);
  };

  /* Round 179: the market handlers. Signing writes the offer onto the career
     and the offer's roster quality becomes the real teamQuality the sim runs
     on, so the choice is the consequence. */
  /* Round 207: the three answers to an extension. Signing writes the deal
     onto the career (the year being played plus the new years); pushing
     spends the one negotiation; turning it down plays the season out, which
     is what sends you to free agency next summer. */
  /* Release AX fix pass (the engine review, finding 1): ONE push, in every tab. The board reads the save once, on
     load, so a second tab opened before a push still held the talk unpushed: it pushed again on fresh draws and
     wrote over the save, and a withdrawn offer could come back (measured in a real browser: withdrawn in tab A,
     then held with the offer back on the table from tab B). Before a push, a sign or a decline this asks the
     save. When it holds a talk for this same unplayed year that is not the one in memory, another tab has moved
     it: this tab takes the saved talk (its wheel, its spent push, its withdrawn offer) and the press does
     nothing else. It never reads a talk the reader refuses, and it stands aside while a write of this tab is
     still refused (pendingSave), because then the save is BEHIND this tab and must not win. One tab, the save
     in step: the two are byte equal and nothing changes. */
  const talkMovedElsewhere = (): boolean => {
    const held = marketRef.current;
    if (!career || !held || pendingSave.current) return false;
    try {
      const raw = localStorage.getItem(sport.saveKey);
      if (!raw || !savedBytes.current || raw === savedBytes.current) return false;
      const { contractTalk, phase: _phase, ...core } = JSON.parse(raw) as SaveShape;
      const { contractTalk: _oldTalk, phase: _oldPhase, ...oldCore } = JSON.parse(savedBytes.current) as SaveShape;
      /* A market can be picked up in another tab while the career itself stays put. */
      if (JSON.stringify(core) !== JSON.stringify(oldCore)) return false;
      const stored = restoreMarketTalk(contractTalk, career, sport.slug, sport.freeAgencyContact?.teams(career).map(t => t.id));
      if (!stored || JSON.stringify(stored) === JSON.stringify(held)) return false;
      savedBytes.current = raw;
      setMarketTalk(stored);
      setPhase(stored.kind === 'freeagency' ? 'freeagency' : stored.declined ? 'season' : 'extension');
      return true;
    } catch { return false; }
  };

  const contactFaTeam = (team: string) => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    const contact = sport.freeAgencyContact;
    if (!career || !contact || teamQuality == null || pendingSave.current || held?.kind !== 'freeagency' || (held.wheel && !held.wheel.seen)) return;
    // A completed signing in another tab is no longer a market to contact.
    try {
      if (localStorage.getItem(sport.saveKey) !== savedBytes.current) return;
    } catch { return; }
    const window = contact.contact(career, held.window, team, teamQuality);
    if (window === held.window) return;
    setMarketTalk({ ...held, window });
    persist(career, 'freeagency', teamQuality);
  };

  const requestTrade = (kind: 'trade' | 'release', preferredTeam?: string) => {
    const trade = sport.tradeRequest;
    if (!career || !trade || (kind === 'release' && !trade.allowRelease) || phase !== 'season' || teamQuality == null || practiceOpen || pendingSave.current
      || marketRef.current || !trade.available(career) || trade.receipt(career) || teamPlanSaveChanged(true)) return;
    const next: CareerState = JSON.parse(JSON.stringify(career));
    const settled = trade.settle(next, kind, preferredTeam);
    if (!settled) return;
    const { teamQuality: incoming, note, freeAgency } = settled;
    const quality = incoming ?? (freeAgency ? sport.rosterPriority?.cancel(next, teamQuality) ?? teamQuality : teamQuality);
    if (incoming !== null) sport.rosterPriority?.cancel(next, null);
    next.headlines = pushHeadlines(next.headlines, [note]);
    setCareer(next);
    setTeamQuality(quality);
    setFeed(f => [note, ...f].slice(0, 6));
    if (freeAgency) {
      const rng = keyedRng(`release-market:${summerCareerKey(next)}:${next.year}`);
      const window = sport.buildFaWindow(next, quality, rng);
      setMarketTalk(openMarketFreeAgency(next, sport.slug, window));
      setPhase('freeagency');
    }
    persist(next, freeAgency ? 'freeagency' : 'season', quality);
  };

  const requestRosterInvestment = () => {
    const plan = sport.rosterPriority;
    if (!career || !plan || phase !== 'season' || teamQuality == null || practiceOpen || pendingSave.current
      || marketRef.current || teamPlanSaveChanged(true)) return;
    const next: CareerState = JSON.parse(JSON.stringify(career));
    const quality = plan.request(next, teamQuality);
    if (quality == null) return;
    setCareer(next);
    setTeamQuality(quality);
    persist(next, 'season', quality);
  };

  const signExt = () => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    if (!career || held?.kind !== 'extension' || held.declined || !held.talk.offer || (held.wheel && !held.wheel.seen)) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const o = held.talk.offer;
    setMarketTalk(null);
    c.contractYears = 1 + o.years;
    c.salary = o.salary;
    setCareer(c);
    setFeed(f => [`\u{1F58A}\uFE0F Extension signed: ${o.years} more year${o.years === 1 ? '' : 's'} at $${o.salary}M a year.`, ...f].slice(0, 6));
    setExtTalk(null);
    setPhase('season');
    persist(c, 'season', teamQuality);
  };

  const pushExt = () => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    if (!career || held?.kind !== 'extension' || held.declined || held.talk.pushed || !held.talk.offer) return;
    const next = pushMarketExtension(held, sport.extPushArgs(career, Math.random));
    if (next === held) return;
    setMarketTalk(next);
    persist(career, 'extension', teamQuality);
  };

  const declineExt = () => withSeasonRecorder(record => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    if (!career || held?.kind !== 'extension' || held.declined || (held.wheel && !held.wheel.seen)) return;
    extDeclinedRef.current = true;
    setMarketTalk(declineMarketExtension(held));
    setPhase('season');
    persist(career, 'season', teamQuality);
    playSeason(record);
  });

  const signFa = (idx: number) => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    if (!career || held?.kind !== 'freeagency' || (held.wheel && !held.wheel.seen)) return;
    const offer = held.window.offers[idx];
    if (!offer || offer.gone) return;
    setMarketTalk(null);
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const line = applyFaSigning(c, offer);
    /* Round 182: the new locker room has its own depth chart. A star walks
       in as the starter; a 78 joining a 91 contender can find out the ring
       chase costs him the huddle. */
    const roleNote = sport.campBattle(c, offer.quality, Math.random);
    setCareer(c);
    setTeamQuality(offer.quality);
    setFeed(f => [line, ...(roleNote ? [roleNote] : []), ...f].slice(0, 6));
    setFaWindow(null);
    setTalkLine(null);
    setPhase('season');
    persist(c, 'season', offer.quality);
  };
  const pushFa = (idx: number) => {
    if (talkMovedElsewhere()) return;
    const held = marketRef.current;
    if (!career || held?.kind !== 'freeagency' || !held.window.offers[idx] || held.window.offers[idx].pushed || held.window.offers[idx].gone || (held.wheel && !held.wheel.seen)) return;
    const args = sport.faPushArgs(career, Math.random);
    const next = pushMarketFreeAgency(held, idx, isFarewellSeason(career.retirement, career.year) ? { ...args, maxYears: 1 } : args);
    if (next === held) return;
    setMarketTalk(next);
    persist(career, 'freeagency', teamQuality);
  };
  const acknowledgeMarket = () => {
    const held = marketRef.current;
    if (!career || !held) return;
    const next = acknowledgeMarketWheel(held);
    if (next === held) return;
    setMarketTalk(next);
    persist(career, held.kind === 'extension' ? 'extension' : 'freeagency', teamQuality);
  };

  /* Round 469: every money tap rides on one handler, the way the soccer
     phone's does. The engine refuses rather than throws when the numbers do
     not work, so a refused tap changes nothing and writes nothing. Persisted
     as 'season' because the money app only opens from the hub. */
  const handleMoney = (action: MoneyAction) => {
    if (!career) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const res = sport.moneyAct(c, action);
    if (!res.ok) return;
    setCareer(c);
    const line = res.event ?? (res.toast ? `💰 ${res.toast}.` : null);
    if (line) setFeed(f => [line, ...f].slice(0, 8));
    persist(c, 'season', teamQuality);
  };

  /* Round 521: the inbox's one write path, the same shape the flagship's
     phone uses. Refuses rather than throws when the message is already
     answered or does not exist, so a double tap changes nothing. */
  const handleInboxAnswer = (msgId: string, choiceIdx: number) => {
    if (!career) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    const line = sport.answerInbox(c, msgId, choiceIdx);
    if (line === null) return;
    setCareer(c);
    setFeed(f => [line, ...f].slice(0, 8));
    persist(c, phase, teamQuality);
  };

  /* Round 521: dismissing a pending rivalry beat applies its effect and
     clears the card, the same {state, log} shape the shop's buy already
     returns. */
  const dismissRivalry = () => {
    if (!career) return;
    const { state, lines } = sport.dismissRivalryEvent(career);
    setCareer(state);
    if (lines.length) setFeed(f => [...lines, ...f].slice(0, 8));
    persist(state, phase, teamQuality);
  };

  const careerSaveMoved = (showConflict = false) => {
    if (saveOwnerLost.current || tradeSaveMoved) return true;
    try {
      if (ownsSave(sport.saveKey, localStorage.getItem(sport.saveKey))) return false;
    } catch { return false; /* The existing save retry will handle storage refusal. */ }
    if (showConflict) refuseMovedSave();
    else setTradeSaveMoved(true);
    return true;
  };

  /* Round 796: answering a rival choice writes it to the save at once and
     keeps the card up to show what happened. A second tap finds nothing
     pending and changes nothing. */
  const chooseRivalry = (choiceIdx: number) => {
    if (!career?.pendingRivalryChoice) return;
    const card = career.pendingRivalryChoice;
    if (consumedRivalryAction.current === card || careerSaveMoved()) return;
    const res = sport.resolveRivalryChoice(career, choiceIdx, Math.random);
    if (!res) return;
    const next = { ...res.state, pendingRivalryOutcome: { card, choiceIdx, line: res.line } };
    consumedRivalryAction.current = card;
    setCareer(next);
    setFeed(f => [res.line, ...f].slice(0, 8));
    persist(next, phase, teamQuality);
  };

  const continueRivalry = () => {
    const outcome = career?.pendingRivalryOutcome;
    if (!career || !outcome || consumedRivalryAction.current === outcome || careerSaveMoved()) return;
    consumedRivalryAction.current = outcome;
    const next = { ...career };
    delete next.pendingRivalryOutcome;
    setCareer(next);
    persist(next, phase, teamQuality);
  };

  /* Round 1039: the answer to the retirement talk. Retire now ends the career
     on the season just played, and the offseason's card is dropped unapplied
     (its draw already happened, so no stream moves). One more year and the
     farewell go on to the card, or to the hub. */
  const answerRetirementTalk = (choice: RetirementChoiceId) => {
    if (!career || !pendingTalk(career, sport.hall)) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    answerTalk(c, choice);
    if (choice === 'retireNow') {
      c.retired = true;
      delete c.summer;
      setPendingEvent(null);
      setCareer(c);
      setPhase('retired');
      persist(c, 'retired', teamQuality);
      return;
    }
    setCareer(c);
    persist(c, phase === 'event' ? 'event' : 'season', teamQuality);
  };

  /* Round 1039: the induction speech, given once. The speech module rides
     with the Hall card, so it is fetched on the press (already loaded). */
  const giveSpeech = (id: HallSpeechId) => {
    const hall = sport.hall;
    if (!career || !hallRecord || !hall || career.hallSpeech?.speechId) return;
    const base = career;
    const rec = hallRecord;
    void import('@/lib/careerHallSpeech').then(({ giveHallSpeech }) => {
      const c: CareerState = JSON.parse(JSON.stringify(base));
      c.hallSpeech = giveHallSpeech(base.hallSpeech, rec, hall.key(base), id);
      setCareer(c);
      persist(c, 'retired', teamQuality);
    });
  };

  const retireNow = () => {
    if (!career) return;
    const c: CareerState = JSON.parse(JSON.stringify(career));
    /* Round 1039: 'Hang them up now' writes the last season played as the last.
       With no Hall bound (the parity replay) the save stays the old one. */
    if (sport.hall) manualRetire(c);
    c.retired = true;
    setCareer(c);
    setPhase('retired');
    persist(c, 'retired', teamQuality);
  };

  /* Round 1569: the market and the extension talk with no offer are never a
     dead end. A veteran (the six seasons Hang them up now waits for) can
     retire from either, through the same confirmation, and the retirement
     is the full one: the card, the Hall ballot and the coaching start. The
     talk is dropped first so the save carries no market for a retired man. */
  const retireFromMarket = (label: string): ReactNode => (!career || career.seasons.length < 6) ? null : (
    <div data-career-market-retire="" className="mt-2 flex justify-center">
      <USCareerActionConfirm action="retire" sport={sport.label} onConfirm={() => { setMarketTalk(null); extDeclinedRef.current = false; retireNow(); }}>
        <button type="button" className="min-h-11 min-w-11 rounded-full px-4 text-xs font-semibold text-muted-foreground hover:text-destructive">{label}</button>
      </USCareerActionConfirm>
    </div>
  );

  const reset = () => withCareerAction(() => {
    if (careerSaveMoved(true)) return;
    pendingCampSave.current = null;
    setCampOpen(false);
    setMarketTalk(null);
    extDeclinedRef.current = false;
    setCreatorReturnRefused(false);
    if (creatorSport) {
      clearUsCareerCreatorDraft(creatorSport, storedCreator.current);
      storedCreator.current = null;
      const next = emptyUsCareerDraft(sport.create);
      initialCreator.current = next;
      setDraft(next);
    }
    saveValue(null);
    setCareer(null);
    prospectRef.current = null;
    setProspect(null);
    setProspectNotice('');
    setCareerStart(n => n + 1);
    setPhase('create');
    setFeed([]);
    setLastLine(null);
    setPendingEvent(null);
    setDecisionOutcome(null);
    consumedEvent.current = null;
    decisionReturn.current = false;
    setFaWindow(null);
    setTalkLine(null);
    setDraftDay(null);
    consumedRivalryAction.current = null;
    setPanel('none');
    setRetiredReview(false);
    /* Since Round 1569 Start over is drawn on every screen, so two transient
       screens that render after the create check can be on screen here: the
       season curtain and the national team result. Leaving either set opened
       the NEXT career on the old career's screen (Release BT review). */
    setReveal(null);
    setIntlResult(null);
    setWallView(null);
    reviewReturn.current = null;
    coachRef.current = null;
    setCoach(null);
    setCoachFeed([]);
    setPracticeOpen(false);
    practiceBankedRef.current = false;
  });

  /* Round 126: the second life. */
  const startCoaching = () => {
    if (!career) return;
    const co = startCoachCareer(sport.slug, career, career.year, Math.random);
    coachRef.current = co;
    setCoach(co);
    setCoachFeed([co.offerNote]);
    setPhase('coach');
    persist(career, 'coach', teamQuality);
  };
  const openCoaching = () => {
    if (!career) return;
    setPhase('coach');
    persist(career, 'coach', teamQuality);
  };
  const onCoachChange = (next: CoachCareerState, notes: string[]) => {
    if (!career) return;
    coachRef.current = next;
    setCoach(next);
    setCoachFeed(f => [...notes, ...f].slice(0, 6));
    persist(career, 'coach', teamQuality);
  };
  const leaveCoaching = () => {
    if (!career) return;
    setPhase('retired');
    persist(career, 'retired', teamQuality);
  };

  /* Round 126: a suspended season carries no stat fields at all, so this used
     to print "undefined yds, undefined TD, undefined INT" straight onto the
     retirement screen. Caught by the browser sweep for this round. It was
     already there before the coaching career was, in three of the four games.
     Round 833: and a linebacker, corner, edge rusher or kicker fell through to
     the receiver's line here and read "undefined rec, undefined yds, undefined
     TD" in all four places this prints. The line lives in usCareerStatLine.ts
     now, one branch per position the career deals. */
  const statLine: (s: SeasonLine, p: string) => string = sport.statLine;
  /* Round 1569: every screen after the create screen opens with Start over
     (src/components/us-career/UsCareerStartOver.tsx says why), the prospect's
     road to the draft and the coaching career included. The board is one
     element so that a sticky control inside it is held to the board and never
     floats over the guide below it (it was a fragment, and the page's main was
     the sticky parent). */
  const startOver = phase !== 'create' && (!!career || (phase === 'prospect' && !!prospect));
  /* Round 1569 (the lead's ruling R3): a retired career's Hall card is drawn from this one save, so both
     restart prompts say what happens to it (the coaching career after retirement included). Round 1570: it
     stays when its plaque is up on the Hall wall, and goes when this browser did not keep the plaque. */
  const hallOnRestart = !!career?.retired && !!sport.hall;
  const hallWallKeyNow = career?.retired && sport.hall ? wallKeyOf(career, sport.hall) : null;
  const hallKept = hallWallKeyNow !== null && !!wall?.entries.some(e => e.key === hallWallKeyNow);
  /* The wall's "did not keep" line: this career's write was refused (or its save was, which holds the plaque
     back). Not while the rules load, and not for a plaque never built (a key past the bound refuses nothing). */
  const hallRefused = hallWallKeyNow !== null && !hallKept && (wallRefused === hallWallKeyNow || !!saveFailure);
  const camp = career && teamQuality != null && rotation?.held(career) ? rotation.view(career, teamQuality) : null;
  const campHeld = !!career && !!rotation?.held(career);
  const campReady = !!rotation && !!career && phase === 'season' && teamQuality != null && !practiceOpen
    && (!marketTalk || (marketTalk.kind === 'extension' && marketTalk.declined))
    && (!extensionDue(career) || extDeclinedRef.current) && rotation.available(career, teamQuality);
  const campBytes = savedBytes.current;
  const readCampRevision = useCallback(() => {
    if (!campRevisionRead.current) {
      campRevisionRead.current = rotation.saveRevision().then(revision => {
        campRevision.current = revision;
        return revision;
      }).catch(() => {
        campRevisionRead.current = null;
        return null;
      });
    }
    return campRevisionRead.current;
  }, [rotation]);
  useEffect(() => {
    if (campReady || campHeld) void readCampRevision();
  }, [campReady, campHeld, readCampRevision]);
  const openCamp = async () => {
    if (await readCampRevision() === null) {
      toast.error('Allow site storage in this browser and reopen rotation camp. Your career is still saved.');
    } else if (!careerSaveMoved(true)) setCampOpen(true);
  };
  const withCampSave = (action: () => void) => {
    return withCampRevision(() => campBytes === savedBytes.current && !pendingSave.current && !careerSaveMoved(true), action);
  };
  const playFromHub = () => {
    if (!campReady || typeof indexedDB === 'undefined') return withSeasonRecorder(playSeason);
    return readCampRevision().then(revision => {
      if (revision === null) return withSeasonRecorder(playSeason);
      return withCampSave(playSeason);
    });
  };
  const closeCamp = () => {
    setCampOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-rotation-camp-open]')?.focus({ preventScroll: true }));
  };
  const savingCareer = saveWriting && <p role="status" className="mb-2 text-sm text-muted-foreground">Saving career…</p>;
  const saveError = saveFailure && <UsCareerSaveNotice operation={saveFailure} onRetry={retrySave} />;
  const withSaveStatus = (content: ReactNode) => <div ref={boardTop}>
    {!practiceHasSave && <>{savingCareer}{saveError}</>}
    {startOver && <UsCareerStartOver sport={sport.label} onConfirm={reset} hallCard={hallOnRestart} hallKept={hallKept} />}
    {content}
    {campOpen && rotation && career && phase === 'season' && teamQuality != null && <rotation.Panel view={camp}
      year={career.year} position={career.pos} disabled={!!saveFailure || tradeSaveMoved} onBack={closeCamp} onRetry={saveFailure ? retrySave : undefined}
      onPlay={() => withCampSave(() => { setCampOpen(false); playSeason(); })}
      onAction={action => withCampSave(() => {
        const next: CareerState = structuredClone(career);
        const changed = action.kind === 'open' ? campReady && rotation.open(next, teamQuality, Math.random)
          : action.kind === 'choose' ? rotation.choose(next, teamQuality, action.index, action.id) : rotation.finish(next, teamQuality);
        if (changed) {
          pendingCampSave.current = next;
          persist(next, 'season', teamQuality);
        }
      })} />}
  </div>;

  if (writeMoved) return <SaveMovedNotice message="This career changed in another tab. Reload to continue." />;
  if (unreadableHistory !== null) return <UsCareerHistoryRecovery path={`/${sport.gameSlug}`} saveKey={sport.saveKey} raw={unreadableHistory} />;

  if (phase === 'prospect' && prospect) {
    return withSaveStatus(<>
      {creatorReturnRefused && <p role="alert" className="mb-2 text-sm text-destructive">Your setup could not be saved. Try Back to player again.</p>}
      <ProspectJourney sport={sport} prospect={prospect} onChange={advanceProspect} onJoin={joinCareer} onBack={() => withCareerAction(() => {
        if (prospect.state || careerSaveMoved(true)) return;
        const next = { nameInput: prospect.name, pos: prospect.pos, archetypeId: prospect.archetypeId, eraId: prospect.eraId, appearance: prospect.appearance };
        if (creatorSport) {
          const bytes = JSON.stringify(next);
          if (!keepReturningCreatorDraft(creatorSport, storedCreator.current, bytes)) {
            setCreatorReturnRefused(true);
            return;
          }
          storedCreator.current = bytes;
          setCreatorReturnRefused(false);
        }
        setDraft(next);
        prospectRef.current = null;
        setProspect(null);
        setPhase('create');
        saveValue(null);
      })} />
    </>);
  }

  /* ---------------------- Round 1570: the Hall wall ---------------------
     A screen swap like Review seasons, opened from the create screen (career null) or the retirement screen.
     The board owns the wrapper the reveal measures, and the fallback has a real height, so the first, cold
     open (the chunk still loading) is brought into view too. */
  if (wallView && sport.hall && wall) {
    const view = wallView;
    return withSaveStatus(
      <div ref={wallTop}>
        <Suspense fallback={<div role="status" style={{ minHeight: 300 }} className="text-center text-xs text-muted-foreground">Loading the Hall wall...</div>}>
          <UsCareerHallWall sport={sport} wall={wall} from={view.from} plaque={view.plaque} missing={view.from === 'retired' && hallRefused}
            onOpen={key => setWallView({ from: view.from, plaque: key })}
            onClosePlaque={() => setWallView({ from: view.from, plaque: null })}
            onBack={() => { reviewReturn.current = view.from === 'create' ? 'wallCreate' : 'wallRetired'; setWallView(null); }} />
        </Suspense>
      </div>,
    );
  }

  /* ------------------------------ create ------------------------------ */
  if (phase === 'create' || !career) {
    return withSaveStatus(
      <UsCareerCreator
        sport={sport.slug}
        create={sport.create}
        draft={draft}
        setDraft={setDraft}
        onBeginProspect={beginProspect}
        onEnterDraft={create}
        prospectNotice={prospectNotice}
        creatorSaveNote={creatorSport ? 'Your setup stays in this browser if you leave before starting.' : undefined}
        setupSaveStatus={creatorDraftStatus}
        onRetrySetupSave={retryCreatorDraft}
      >
        {/* Round 1570: below the last control on purpose. The wall is read after mount, so this row arrives
            one paint late, and below everything it moves nothing a player is reading. */}
        {sport.hall && wall && wall.entries.length > 0 && (
          <button ref={createWallButton} type="button" data-career-hall-wall-opener="create" onClick={() => setWallView({ from: 'create', plaque: null })}
            className="min-h-11 w-full rounded-xl border border-primary/40 bg-primary/10 px-3 py-3 text-sm font-semibold text-foreground">
            🏛️ Hall wall ({wall.entries.length})
          </button>
        )}
      </UsCareerCreator>
    );
  }

  const legacy = sport.legacyOf(career);

  /* ------------------- Round 186: the season curtain -------------------
     Rendered ahead of every other screen so the season's story lands
     before the crossroads, the market or the retirement card. Transient:
     a reload skips straight to whichever of those the save is really on. */
  if (reveal) {
    return withSaveStatus(
      <div ref={revealRef}>
        <SeasonRevealCard reveal={reveal} onContinue={() => setReveal(null)} />
      </div>
    );
  }

  if (decisionOutcome && phase === 'season') {
    return withSaveStatus(<CareerDecisionOutcome outcome={decisionOutcome} onContinue={() => {
      decisionReturn.current = true;
      setDecisionOutcome(null);
    }} />);
  }
  /* Round 1038: the same outcome between two cards of one summer; its
     Continue opens the next card. */
  if (decisionOutcome && phase === 'event' && career.summer) {
    return withSaveStatus(<CareerDecisionOutcome outcome={decisionOutcome} onContinue={() => {
      setDecisionOutcome(null);
      openNextSummerCard();
    }} />);
  }

  /* ------------------- Round 521: a pending rivalry beat -------------------
     Shown right after the season curtain and before the crossroads deck,
     the same place in the flow the flagship's own rivalry card interrupts.
     Persisted on the save (unlike reveal), so a reload mid-beat still shows
     it rather than losing it. */
  if (career.pendingRivalryEvent) {
    return withSaveStatus(
      <div ref={revealRef}>
        <RivalryEventCard
          event={career.pendingRivalryEvent}
          onContinue={dismissRivalry}
          headToHead={career.rival ? {
            myName: career.name, myRating: career.ovr,
            rivalName: career.rival.name, rivalRating: career.rival.ovr,
          } : undefined}
        />
      </div>
    );
  }

  /* ------------------- Round 796: a rival choice -------------------
     Same place in the flow as the beat card above, which a season never
     stacks with this one. A reload restores the pending choice or its
     saved outcome until Continue. */
  const rivalryOutcome = career.pendingRivalryOutcome;
  const rivalryChoice = career.pendingRivalryChoice ?? rivalryOutcome?.card ?? null;
  if (rivalryChoice) {
    return withSaveStatus(
      <div ref={revealRef}>
        <RivalryChoiceCard
          card={rivalryChoice}
          onChoose={chooseRivalry}
          outcome={career.pendingRivalryChoice ? null : rivalryOutcome}
          onContinue={continueRivalry}
          headToHead={career.rival ? {
            myName: career.name, myRating: career.ovr,
            rivalName: career.rival.name, rivalRating: career.rival.ovr,
          } : undefined}
        />
        {tradeSaveMoved && <p className="mt-2 text-sm text-muted-foreground" role="status">
          Your career changed in another tab. Reload to resume.
        </p>}
      </div>
    );
  }

  /* ------------------- Round 1039: the retirement talk -------------------
     After the curtain and the rivalry beats, before the offseason's card or
     the hub. Derived from the career, so a reload asks it again until it is
     answered, and an old save already inside the rule is asked on its first
     load. With no Hall bound there is never a talk. */
  const talk = phase === 'season' || phase === 'event' ? pendingTalk(career, sport.hall) : null;
  if (talk) {
    return withSaveStatus(
      <div ref={revealRef}>
        <Suspense fallback={<p role="status" className="text-center text-xs text-muted-foreground">Loading...</p>}>
          <FarewellCard talk={talk} age={career.age} onChoose={answerRetirementTalk} />
        </Suspense>
      </div>
    );
  }

  /* ------------------- Round 1544: the national team's call -------------------
     After the talk, before the summer's card or the hub. The static gate says a call waits; the card draws
     once the face has loaded, in a holding box until then. Go shows what the summer came to (transient), and
     its Continue goes on to the summer's card or the hub, whichever the save is on. */
  if (intlResult) {
    const n = intlResult.notes;
    return withSaveStatus(
      <div ref={revealRef}>
        <Suspense fallback={<IntlHolding />}>
          <IntlSummerResult
            editionLabel={n.label} row={intlResult.row} tournament={intlResult.tournament} nation={n.nation}
            happened={n.happened} fieldNote={n.fieldNote} playedAsNote={n.playedAsNote} statWords={n.statWords}
            hurtCost={n.hurtCost} continueLabel="Continue" onContinue={() => setIntlResult(null)}
          />
        </Suspense>
      </div>
    );
  }
  const intlCall = intlCallYear !== null && intl ? intl.pending(career) : null;
  if (intlCallYear !== null && (!intl || intlCall)) {
    const n = intlCall && intl ? intl.summerNotes(intlCall.edition.id, career.age) : null;
    return withSaveStatus(
      <div ref={revealRef}>
        {!n ? <IntlHolding /> : (
          <Suspense fallback={<IntlHolding />}>
            <IntlCallUpCard
              editionLabel={n.label} age={career.age} knockPct={n.knockPct} hurtCost={n.hurtCost}
              fieldNote={n.fieldNote} playedAsNote={n.playedAsNote} onAnswer={answerIntlCall}
            />
          </Suspense>
        )}
      </div>
    );
  }

  if ((phase === 'retired' && retiredReview) || (phase !== 'retired' && phase !== 'coach' && phase !== 'freeagency' && panel === 'log')) {
    return withSaveStatus(<Suspense fallback={<p role="status">Loading season review...</p>}>
      <CareerSeasonReview career={career} sport={sport} campReview={rotation?.review} backLabel={phase === 'retired' ? 'Back to retirement' : 'Back to career'} onBack={() => {
        reviewReturn.current = phase === 'retired' ? 'retired' : 'log';
        if (phase === 'retired') setRetiredReview(false);
        else setPanel('none');
      }} />
    </Suspense>);
  }

  /* ------------------- Round 126: the coaching career ------------------- */
  if (phase === 'coach' && coach) {
    return withSaveStatus(
      <CoachCareerPanel
        state={coach}
        playerName={career.name}
        feed={coachFeed}
        onChange={onCoachChange}
        onBack={leaveCoaching}
      />
    );
  }

  /* ------------------------------ retired ------------------------------ */
  if (phase === 'retired') {
    return withSaveStatus(
      <div className="space-y-4">
        {/* Round 530: the retirement is a reveal. The verdict slams, the
            bullets tick in one at a time, the badges rise after them, and
            the legacy score is its final value from frame one (Round 147:
            never a number through values that were never true). Reduced
            motion lands every piece on its final frame (CelebrationStyles). */}
        <div className="relative rounded-2xl border border-gold/50 bg-card p-5 text-center">
          <CelebrationStyles />
          {/* Round 1039: with a Hall bound, the confetti waits for the ballot. */}
          {legacy.hof && (!hallRecord || hallLanded) && <Confetti pieces={60} gold />}
          {sport.retirementAvatar && career.appearance && (
            <div className="mb-2 flex justify-center">
              <span className="overflow-hidden rounded-xl border-2 border-gold/50 bg-secondary">
                <PlayerAvatar appearance={career.appearance} clubColor="#D4AF37" size={88} />
              </span>
            </div>
          )}
          <Crown className="mx-auto h-10 w-10 text-gold" />
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.1s' }}>{career.name} retires</p>
          <p className="cm-slam mt-1 text-sm font-semibold text-gold" style={{ animationDelay: '0.3s' }}>{legacy.verdict}</p>
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            {legacy.bullets.map((b, i) => <p key={i} className="cm-tick-in" style={{ animationDelay: revealDelay(i) }}>{b}</p>)}
            {/* Round 469: the badges the career earned, on the retirement card. */}
            {(() => {
              const earned = sport.earnedBadges(career);
              return earned.length > 0
                ? <p className="cm-rise pt-1 text-gold" style={{ animationDelay: revealDelay(legacy.bullets.length, 0.75) }}>{earned.map(b => `${b.emoji} ${b.label}`).join(' · ')}</p>
                : null;
            })()}
          </div>
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: revealDelay(legacy.bullets.length, 0.95) }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Legacy <b className="text-gold">{legacy.score}</b></span>
            {/* Round 1039: and so does the Hall pill, so the ballot is not spoiled. */}
            {(!hallRecord || hallLanded) && (
              <span className={cn('rounded-full border border-border bg-background px-3 py-1.5', hallRecord && 'cm-rise')}>{sport.hallLine(legacy.hof)}</span>
            )}
          </div>
          <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <USCareerActionConfirm action="restart" sport={sport.label} onConfirm={reset} hallCard={hallOnRestart} hallKept={hallKept}>
              <button className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-border px-6 py-2.5 text-sm font-semibold text-foreground">
                <RotateCcw className="h-4 w-4" /> New career
              </button>
            </USCareerActionConfirm>
            <ShareButtons
              gameName={sport.gameName}
              gamePath={`/${sport.gameSlug}`}
              score={`legacy ${legacy.score}`}
              customText={sport.shareText(career, legacy)}
            />
          </div>
        </div>
        {/* Round 1039: the wait, the ballot years, the jersey and the speech. */}
        {hallRecord && sport.hall && (
          <Suspense fallback={<p role="status" className="text-center text-xs text-muted-foreground">Counting the Hall votes...</p>}>
            <HallOfFameCard
              record={hallRecord}
              rules={sport.hall.rules}
              speech={career.hallSpeech}
              onSpeech={giveSpeech}
              folded={hallFolded}
              onDismiss={() => setHallFolded(true)}
              onLanded={() => setHallLanded(true)}
            />
          </Suspense>
        )}
        {/* Round 126: the save does not end here any more. */}
        <CoachStartCard sport={sport.slug} existing={coach} onStart={startCoaching} onResume={openCoaching} />
        <button ref={retiredReviewButton} data-career-review-opener="" onClick={() => setRetiredReview(true)} className="min-h-[44px] w-full rounded-xl border border-primary/40 bg-primary/10 px-3 py-3 text-sm font-semibold text-foreground">Review seasons</button>
        {/* Round 1570: drawn whenever a Hall is bound, so it never arrives late and moves the block under it; held
            shut until the Hall card has landed or been folded, so a tile cannot spoil the ballot. */}
        {sport.hall && (
          <button ref={retiredWallButton} type="button" data-career-hall-wall-opener="retired" disabled={!(hallLanded || hallFolded || !hallRecord)}
            onClick={() => setWallView({ from: 'retired', plaque: null })}
            className="min-h-[44px] w-full rounded-xl border border-primary/40 bg-primary/10 px-3 py-3 text-sm font-semibold text-foreground disabled:opacity-50">🏛️ Hall wall</button>
        )}
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Season by season</p>
          <div className="max-h-72 space-y-0.5 overflow-y-auto">
            {career.seasons.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded px-2 py-1 text-[11px] odd:bg-background">
                <span className="text-muted-foreground">{s.year} · {s.team} · age {s.age}</span>
                <span className="text-foreground">{statLine(s, career.pos)}{s.awards.length ? ` · ${s.awards.join(', ')}` : ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- Round 85: tile drill-in screens (the tile rule) ----------------
     Round 179: freeagency joins event in the guard, so an open panel can
     never hide the market screen. */
  if (phase !== 'freeagency' && (panel === 'news' || (panel !== 'none' && phase !== 'event'))) {
    /* Round 796: karma joins the meters. The inbox has moved it since Round 521
       and the rival choice buttons now print it, so it has to be somewhere the
       player can see it move. A save that never answered a text reads 50. */
    const profile = panel === 'stats' ? classicUsCareerAthleteProfile(career, sport.create) : null;
    const meters: [string, number][] = [['Morale', career.morale], ['Fanbase', career.fanbase], ['Health', career.health], ['Karma', career.karma ?? 50]];
    return withSaveStatus(
      <div ref={panelRef} className="space-y-3">
        <HubPanelHeader
          title={panel === 'bank' ? '\u{1F4B0} The Bank' : panel === 'stats' ? '\u{1F4CA} My Player' : panel === 'log' ? '\u{1F4DC} Career Log' : panel === 'trophies' ? '\u{1F3C6} Trophy Case' : panel === 'inbox' ? '\u{1F4F1} Inbox' : panel === 'dirty' ? '\u{1F4BC} Dirty money' : '\u{1F4F0} News Feed'}
          onBack={() => {
            if (panel === 'news') reviewReturn.current = 'news';
            setPanel('none');
          }}
        />
        {panel === 'bank' && (
          /* Round 469: the money app. Savings, the market, the statement and
             the card school on the engine the flagship's phone runs, with the
             Round 56 shop as its fourth tab. */
          <MoneyApp
            host={career}
            sport={sport.money}
            incomeLine={`$${career.salary}M a year, ${Math.max(0, career.contractYears)} year${Math.max(0, career.contractYears) === 1 ? '' : 's'} left on the deal`}
            onMoney={handleMoney}
            shop={<UsShopPanel stock={sport.shopItems} career={career} onBuy={id => { const res = sport.buyItem(career, id); if (!res) return; setCareer(res.state); setFeed(f => [res.log, ...f].slice(0, 8)); persist(res.state, 'season', teamQuality); }} />}
          />
        )}
        {/* Round 1500: the dirty money desk. Only in a playing season (the button under the heat meter is drawn
            only then); the desk applies the choice by the shared rule in its own lazy chunk, and the board writes
            it to the feed and saves it like a buy. The desk hands back dealWithDirtyMoney of this career: this
            career spread with its money fields changed, so it is this career's type. */}
        {panel === 'dirty' && phase === 'season' && (
          <Suspense fallback={null}>
            <DirtyMoneyDesk career={career} onClose={() => setPanel('none')} onDealt={(dealt, line) => {
              const next = dealt as typeof career;
              setCareer(next); setFeed(f => [line, ...f].slice(0, 8)); persist(next, 'season', teamQuality);
            }} />
          </Suspense>
        )}
        {profile && (draftClassOpen && DraftClassPanel && sport.historicalDraft?.available(career) ? (
          <Suspense fallback={<p role="status">Opening draft class...</p>}>
            <DraftClassPanel career={career} onBack={() => {
              setDraftClassOpen(false);
              requestAnimationFrame(() => draftClassOpener.current?.focus({ preventScroll: true }));
            }} />
          </Suspense>
        ) : (
          <div className="space-y-3">
            {career.prospect && <ProspectRecord sport={sport} state={career.prospect} />}
            {sport.historicalDraft?.available(career) && <button ref={draftClassOpener} onClick={() => setDraftClassOpen(true)}
              className="min-h-11 w-full rounded-xl border border-primary/40 bg-card px-3 py-3 text-left text-sm font-bold">
              {sport.historicalDraft.label}
            </button>}
            <div className="rounded-2xl border border-border bg-card p-4 text-center">
              <p className="text-4xl font-black text-primary">{profile.overall}</p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">overall</p>
              <p className="mt-1 text-xs text-muted-foreground">{profile.name} · {profile.position} · age {profile.age}</p>
              {profile.playingStyle && <p className="mt-1 text-xs text-muted-foreground">Playing style · {profile.playingStyle}</p>}
            </div>
            <div className="space-y-2">
              {meters.map(([lbl, v]) => (
                <div key={lbl} className="rounded-xl border border-border bg-card px-3 py-2">
                  <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">{lbl}</span><b className="text-foreground">{v}</b></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className={cn('h-full rounded-full', v > 60 ? 'bg-primary' : v > 35 ? 'bg-gold' : 'bg-destructive')} style={{ width: `${v}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
              <div className="rounded-xl border border-border bg-card px-2 py-2"><p className="text-lg font-black text-foreground">{career.seasons.length}</p><p className="text-muted-foreground">seasons</p></div>
              <div className="rounded-xl border border-border bg-card px-2 py-2"><p className="text-lg font-black text-foreground">{sport.ringsOf(career)}</p><p className="text-muted-foreground">{sport.ringsLabel}</p></div>
            </div>
          </div>
        ))}
        {/* Round 1557: the medals of the summers with the national team sit on the shelf as rows of their own
            (the sport's face, loaded with the save that carries a summer), and the International tile opens every
            summer he was called, one tile each, in its own view with Back: never a list above the badges. */}
        {panel === 'trophies' && intlOpen && intl ? (
          <Suspense fallback={<IntlHolding />}>
            <IntlSummersView
              summers={intl.summersOf(career)} editionLabel={intl.editionLabel}
              resultOf={row => ({ tournament: intl.tournamentOf(career, row.year), notes: intl.summerNotes(row.edition, row.age) })}
              onBack={() => setIntlOpen(false)}
            />
          </Suspense>
        ) : panel === 'trophies' && (
          <div className="space-y-3">
            <TrophyCase
              seasons={career.seasons} rings={sport.ringsOf(career)} ringWord={sport.ringWord}
              extra={intl?.trophyRows(career)}
              intlTile={intl && intl.summersOf(career).length > 0
                ? { sub: `Called up by the national team ${intl.summersOf(career).length === 1 ? 'once' : `${intl.summersOf(career).length} times`}`, onOpen: () => setIntlOpen(true) }
                : undefined}
            />
            {/* Round 469: the peaks between the trophies. Evaluated on every
                render off the save, so a badge can never be stale. */}
            <BadgeGrid defs={sport.badges} earned={sport.earnedBadges(career)} />
          </div>
        )}
        {panel === 'news' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1">
              {([['headlines', '📰 Paper'], ['fans', '📸 SocialGram'], ['rival', '🪞 Rival']] as const).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setNewsTab(k)}
                  /* Round 470: py-2, not py-1.5. Measured at 390 by 844
                     these three came out 117 by 29px, a shade under the 30px
                     floor every tap target on this site is held to, and they
                     are the only way between the News box's three screens. */
                  className={cn('rounded-lg px-1 py-2 text-[11px] font-bold transition-all', newsTab === k ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground hover:text-foreground')}
                >
                  {label}
                </button>
              ))}
            </div>
            {newsTab === 'headlines' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-border bg-card p-3">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">This week</p>
                  {feed.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">Quiet week. Play a season and the headlines write themselves.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs text-muted-foreground">
                      {feed.map((n, i) => <p key={i} className="rounded-lg bg-background px-2 py-1.5">{n}</p>)}
                    </div>
                  )}
                </div>
                {(career.headlines ?? []).length > 0 && (
                  <div className="rounded-2xl border border-border bg-card p-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Back pages</p>
                    <div className="space-y-1.5 text-xs text-foreground">
                      {(career.headlines ?? []).map((n, i) => <p key={i} className="rounded-lg bg-background px-2 py-1.5">📰 {n}</p>)}
                    </div>
                  </div>
                )}
              </div>
            )}
            {newsTab === 'fans' && (
              <SocialGram
                followers={fmtFollowers(sport.followers(career))}
                standing={career.fanbase}
                standingLabel="Fanbase"
                comments={sport.fanComments(career)}
                headlines={(career.headlines ?? []).slice(0, 3)}
              />
            )}
            {newsTab === 'rival' && (
              <RivalCard rival={career.rival} myName={career.name} teamLabel={sport.teamLabelOf(career.rival?.team ?? '', career.eraId)} ringWord={sport.ringWord} />
            )}
          </div>
        )}
        {panel === 'inbox' && (
          /* Round 521: the Round 80 half of the flagship's phone, on the
             engine careerInbox.ts, bound per sport (sport.calendar, sport.answerInbox). */
          <InboxPanel messages={[...(career.phoneInbox ?? [])].reverse()} onAnswer={handleInboxAnswer} seen={inboxSeenRef.current} calendar={sport.calendar} />
        )}
      </div>
    );
  }

  /* Round 208: what the boxes say. Decided in src/lib/careerHub.ts so the
     wording is harnessed rather than eyeballed, and shared by four games. */
  const hubTiles = careerHubTiles({
    ovr: career.ovr,
    age: career.age,
    pos: career.pos,
    morale: career.morale,
    health: career.health,
    fanbase: career.fanbase,
    /* Round 469: everything you have, cash plus savings plus holdings, the
       number the money app's headline prints. */
    netWorth: Math.round(((career.netWorth ?? 0) + sport.moneyWealth(career)) * 10) / 10,
    salary: career.salary,
    yearlyCosts: career.yearlyCosts ?? 0,
    contractYears: Math.max(0, career.contractYears),
    teamLabel: sport.teamLabelOf(career.team),
    seasonsPlayed: career.seasons.length,
    /* Read off the SEASONS, not the transient lastLine state: that state
       is empty after a reload, and a box that forgets your career the
       moment you refresh is worse than no box. */
    lastLine: career.seasons.length
      ? statLine(career.seasons[career.seasons.length - 1], career.pos)
      : null,
    rings: sport.ringsOf(career),
    ringWord: sport.ringWord,
    honours: sport.honours(career),
    /* The week's feed while there is one; after a reload, the paper kept on
       the save, so the box does not forget the career. */
    headlines: feed.length ? feed : (career.headlines ?? []),
  });
  /* Round 521: a sixth box for the inbox, appended here rather than folded
     into careerHub.ts's shared five. When this was written only the NFL had
     an inbox; since Round 796 every sport does, and this board draws the box
     for all four through the binding's unreadInboxCount. */
  const unread = sport.unreadInboxCount(career);
  const hubTilesWithInbox: HubTile[] = [
    ...hubTiles,
    {
      key: 'inbox',
      icon: '📱',
      title: 'Inbox',
      value: unread === 0 ? 'All caught up' : `${unread} unread`,
      sub: unread === 0 ? 'Texts show up between seasons' : 'Somebody is waiting on a reply',
      accent: unread > 0,
    },
  ];
  /* Round 1038: where the event card stands in its summer, counted over the
     cards you actually get (a skipped card is never shown). */
  const place = career.summer ? summerPlace(career.summer) : null;
  const trade = sport.tradeRequest;
  const tradeReceipt = trade?.receipt(career);
  const priority = sport.rosterPriority;
  const priorityReceipt = priority?.receipt(career);
  const rosterBoost = teamQuality == null ? 0 : priority?.boost(career, teamQuality) ?? 0;
  const bullpen = sport.bullpenRole;
  const bullpenOptions = bullpen?.options(career) ?? [];
  const goalieTandem = sport.goalieTandem;
  const passingDownRole = sport.passingDownRole;
  const qbRunPlan = sport.qbRunPlan;
  const battingApproach = sport.battingApproach;
  const restPlan = sport.restPlan;

  /* ------------------------------ season hub ------------------------------ */
  if (phase === 'season' && campHeld) return withSaveStatus(
    <section className="space-y-2 rounded-xl border border-border bg-card p-3">
      <h2 className="font-bold">Rotation camp · {career.year}</h2>
      {camp ? <>
        <p className="text-sm">{career.name} · {career.pos}. {camp.status === 'playing' ? `${camp.index} of 4 possessions recorded.` : 'Your camp decision is ready for the season.'}</p>
        <button type="button" data-rotation-camp-open="" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground" onClick={openCamp}>
          {camp.status === 'playing' ? 'Resume rotation camp' : 'View camp decision'}
        </button>
      </> : <p role="alert" className="text-sm">This saved camp could not be read. Your career is preserved in this browser.</p>}
    </section>
  );
  return withSaveStatus(
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        {career.appearance && (
          <span className="overflow-hidden rounded-xl border border-border bg-card">
            <PlayerAvatar appearance={career.appearance} clubColor={sport.create.clubColor} size={44} animate />
          </span>
        )}
        <span className="rounded-full border border-border bg-card px-3 py-1 font-bold text-foreground">{career.name} · {career.pos}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{sport.teamLabelOf(career.team)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{career.year} · age {career.age}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">OVR <b className="text-primary">{career.ovr}</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">${career.salary}M x{Math.max(0, career.contractYears)}</span>
        {/* Round 182: the depth chart, on the shirt. */}
        <span className={cn('rounded-full border px-3 py-1 font-bold', career.role === 'backup' ? 'border-border bg-card text-muted-foreground' : 'border-gold/40 bg-card text-gold')}>
          {sport.roleBadge(career)}
        </span>
      </div>

      {/* Round 56: the heat meter, only once you have something to hide */}
      {((career.heat ?? 0) > 0 || (career.dirtyMoney ?? 0) > 0) && (() => {
        const h = career.heat ?? 0;
        const band = sport.heatLabel(h);
        return (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold uppercase tracking-wider text-muted-foreground">{`🕶️ ${sport.heatTitle}`}</span>
              <span className={cn('font-black', band.tone)}>{band.label}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className={cn('h-full rounded-full transition-all duration-700', h >= 65 ? 'bg-destructive' : h >= 40 ? 'bg-orange-500' : 'bg-gold')} style={{ width: `${h}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{band.blurb}</p>
            {(career.dirtyMoney ?? 0) > 0 && (washersLeft(sport.shopItems, career.purchased) > 0 ? (
              <p className="mt-1 text-[11px] font-bold text-destructive">
                💼 ${(career.dirtyMoney ?? 0).toFixed(1)}M unexplained. Wash it in the Shady aisle or it keeps burning.
              </p>
            ) : (
              /* Round 1500: every washer in the Shady aisle is owned, so the sentence no longer points at it. */
              <p className="mt-1 text-[11px] font-bold text-destructive">
                {`💼 $${(career.dirtyMoney ?? 0).toFixed(1)}M unexplained. ${DIRTY_SENTENCE_NO_WASHERS}`}
              </p>
            ))}
            {/* Round 1500: the way out, in a playing season only. The fixture walk leaves this element out of what
                it compares and presses (src/test/usBoardFixture.test.tsx). */}
            {phase === 'season' && canDealWithDirtyMoney(career) && (
              <div data-dirty-money-desk="" className="mt-2">
                <button onClick={() => setPanel('dirty')}
                  className="min-h-11 w-full rounded-xl border border-destructive/40 bg-card px-3 text-xs font-bold text-destructive hover:bg-destructive/10">
                  Deal with it
                </button>
              </div>
            )}
          </div>
        );
      })()}




      {/* Round 1039: the announced last season carries its banner. */}
      {isFarewellSeason(career.retirement, career.year) && (
        <Suspense fallback={null}><FarewellSeasonBanner year={career.year} /></Suspense>
      )}

      {phase === 'extension' && extTalk ? (
        <div ref={revealRef}>
          <ExtensionCard talk={extTalk} seasonWord={sport.seasonWord} onPush={pushExt} onSign={signExt} onDecline={declineExt} wheel={marketTalk?.wheel} onWheelContinue={acknowledgeMarket} odds={extensionMarketProbabilities(sport.extPushArgs(career, Math.random))}
            why={extTalk.offer || extTalk.pulled ? null : noOfferWhy({ age: career.age, ovr: career.ovr, cliffAge: sport.extPushArgs(career, Math.random).cliffAge, market: extTalk.market })}
            lastSeason={seasonAheadIsLast(career, sport.shouldRetire)}
            retire={retireFromMarket('Retire now')} />
        </div>
      ) : phase === 'freeagency' && faWindow ? (
        <div ref={revealRef}>
          {tradeReceipt && <p className="mb-2 rounded-lg border border-border px-3 py-2 text-sm" role="status">{tradeReceipt}</p>}
          <FreeAgencyPanel window={faWindow} sportNoun={sport.faSportNoun} talkLine={talkLine} onPush={pushFa} onSign={signFa} wheel={marketTalk?.wheel} onWheelContinue={acknowledgeMarket} compare reviewSigning={sport.slug === 'nba' || sport.slug === 'nfl'} odds={faWindow.offers.map((_, index) => freeAgencyMarketProbabilities(faWindow, index, sport.faPushArgs(career, Math.random)))}
            contact={sport.freeAgencyContact ? { teams: sport.freeAgencyContact.teams(career), chance: faLeverage(sport.faPushArgs(career, Math.random)), onContact: contactFaTeam } : undefined} />
          {!(marketTalk?.wheel && !marketTalk.wheel.seen) && retireFromMarket('Retire instead')}
        </div>
      ) : phase === 'event' && pendingEvent ? (
        <div ref={revealRef} data-career-event={pendingEvent.id} data-career-decision-event={pendingEvent.id} className={career.summer ? 'cm-rise rounded-2xl border border-gold/40 bg-card p-4' : 'rounded-2xl border border-gold/40 bg-card p-4'}>
          {/* Round 1038: where you are in the summer. Drawn only on a summer,
              so the one card knob's markup is exactly what it was. */}
          {place && (
            <div data-career-summer-step={place.n} className="mb-2 flex items-center justify-center gap-2">
              <CelebrationStyles />
              <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Offseason, card {place.n} of {place.of}</span>
              <span className="flex gap-1" aria-hidden="true">
                {Array.from({ length: place.of }, (_, i) => (
                  <span key={i} className={cn('h-1.5 w-1.5 rounded-full', i < place.done ? 'bg-gold' : i === place.done ? 'bg-gold/50' : 'bg-border')} />
                ))}
              </span>
            </div>
          )}
          <p className="text-center text-sm font-bold text-foreground"><Sparkles className="mr-1 inline h-4 w-4 text-gold" />{pendingEvent.title}</p>
          <p className="mt-1 text-center text-xs text-muted-foreground">{pendingEvent.body}</p>
          <div className="mt-3 grid gap-1.5">
            {pendingEvent.options.map((o, i) => (
              <button
                key={i}
                data-career-decision-option={i}
                onClick={() => chooseOption(i)}
                className="rounded-xl border border-border bg-background px-3 py-2 text-left hover:border-primary/60"
              >
                <span className="block text-sm font-bold text-foreground">{o.label}</span>
                <span className="block text-[10px] text-muted-foreground">{o.effect}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div ref={careerEntryScreen} className="rounded-2xl border border-gold/40 bg-card p-4 text-center">
          {/* Round 530: draft day sits inside the Play card until the first
              season is played, so the hub does not grow a new box and the
              page does not jump. The feed keeps its copy of the lines. */}
          {draftDay && career.seasons.length === 0 && (
            <div className="mb-3">
              <DraftDayCard {...draftDay} />
            </div>
          )}
          {lastLine && (
            <p className="mb-2 text-xs text-muted-foreground">
              Last season: {statLine(lastLine, career.pos)} · {lastLine.teamResult}
            </p>
          )}
          <button
            ref={careerEntryButton}
            onClick={playFromHub}
            disabled={tradeSaveMoved || preparingReplay}
            aria-busy={preparingReplay || undefined}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Dumbbell className="h-4 w-4" /> Play the {career.year} season
          </button>
          <UsSeasonCentreEntry sport={sport} career={career} busy={practiceOpen || tradeSaveMoved || preparingReplay} onPlay={playFromHub} played={() => playedRef.current} />
          {campReady && <button type="button" data-rotation-camp-open="" disabled={!!saveFailure || tradeSaveMoved}
            className="mt-2 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-bold hover:border-primary" onClick={openCamp}>
            Play rotation camp
          </button>}
          <p className="mt-2 text-xs text-muted-foreground">
            Career so far: {sport.careerSoFar(career)}
          </p>
          {(tradeReceipt || trade?.available(career)) && <div className="mt-2">
            <div className="flex flex-wrap justify-center gap-2">
              <USCareerActionConfirm action="tradeRequest" sport={sport.label} tradeDestinations={trade?.destinations(career)} tradeOnly={!trade?.allowRelease}
                onConfirm={team => requestTrade('trade', team)}>
                <button type="button" disabled={!!tradeReceipt || !!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
                  className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Request a trade</button>
              </USCareerActionConfirm>
              {trade?.allowRelease && <USCareerActionConfirm action="releaseRequest" sport={sport.label} onConfirm={() => requestTrade('release')}>
                <button type="button" disabled={!!tradeReceipt || !!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
                  className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Request a release</button>
              </USCareerActionConfirm>}
            </div>
            {tradeReceipt && <p className="mt-1 text-xs font-semibold" role="status">{tradeReceipt}</p>}
          </div>}
          {rosterBoost > 0 && teamQuality != null && <div className="mt-2">
            <USCareerActionConfirm action="rosterPriority" sport={sport.label} onConfirm={requestRosterInvestment}
              description={`Bring roster quality from ${teamQuality} to ${teamQuality + rosterBoost} for this season. If you stay with this team, roster quality will be up to ${rosterBoost} points lower than it would have been next offseason.`}>
              <button type="button" disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Request roster investment</button>
            </USCareerActionConfirm>
          </div>}
          {priorityReceipt && <p className="mt-2 text-xs font-semibold" role="status">
            Roster quality rose from {priorityReceipt.before} to {priorityReceipt.before + priorityReceipt.boost}. Up to {priorityReceipt.boost} points less next offseason with this team.
          </p>}
          {tradeSaveMoved && <p className="mt-1 text-xs text-muted-foreground" role="status">Your career changed in another tab. Reopen it before making this decision.</p>}
          {bullpen && bullpenOptions.length > 0 && <label className="mt-3 block text-left text-xs font-semibold">
            Bullpen role for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={bullpen.current(career) ?? 'usual'} onChange={event => {
                const role = event.target.value;
                if (role !== 'usual' && role !== 'setup' && role !== 'closer') return;
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = bullpen.set(career, role);
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="usual">{bullpenOptions.includes('setup') ? 'Usual role (closer)' : 'Usual role (setup)'}</option>
              {bullpenOptions.includes('setup') && <option value="setup">Setup for holds</option>}
              {bullpenOptions.includes('closer') && <option value="closer">Close for saves</option>}
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Setup relievers pitch for holds. Closing opens at 80 OVR or with the Closer build.</span>
          </label>}
          {goalieTandem?.available(career) && <label className="mt-3 block text-left text-xs font-semibold">
            Goalie workload for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={goalieTandem.current(career) ? 'tandem' : 'normal'} onChange={event => {
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = goalieTandem.set(career, event.target.value === 'tandem');
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="normal">Normal starts</option>
              <option value="tandem">Share the crease</option>
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Sharing means about 20% fewer planned starts and a 20% lower simulated injury chance. Camp still decides your role. Season Plan targets stay the same.</span>
          </label>}
          {passingDownRole?.available(career) && <label className="mt-3 block text-left text-xs font-semibold">
            Backfield role for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={passingDownRole.current(career) ? 'passing' : 'usual'} onChange={event => {
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = passingDownRole.set(career, event.target.value === 'passing');
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="usual">Usual role</option>
              <option value="passing">Take more passing downs</option>
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Trade some regular-season rushing yards and touchdown chances for more catches and receiving yards. Camp still decides your role.</span>
          </label>}
          {qbRunPlan?.available(career) && <label className="mt-3 block text-left text-xs font-semibold">
            Quarterback plan for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={qbRunPlan.current(career) ? 'runs' : 'usual'} onChange={event => {
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = qbRunPlan.set(career, event.target.value === 'runs');
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="usual">Usual playbook</option>
              <option value="runs">Call designed runs</option>
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Trade some regular-season passing yards and touchdowns for rushing production. Fewer throws can mean fewer interceptions. The extra contact costs up to four health points. Camp still decides who starts.</span>
          </label>}
          {battingApproach?.available(career) && <label className="mt-3 block text-left text-xs font-semibold">
            Batting approach for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={battingApproach.current(career) ? 'contact' : 'usual'} onChange={event => {
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = battingApproach.set(career, event.target.value === 'contact');
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="usual">Usual swing</option>
              <option value="contact">Shorten your swing</option>
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Trade up to five regular-season home runs and some RBI for more hits at the same number of at-bats. Shorter seasons trade fewer. Camp still decides your role.</span>
          </label>}
          {restPlan?.available(career) && <label className="mt-3 block text-left text-xs font-semibold">
            Rest plan for this season
            <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
              disabled={!!marketTalk || practiceOpen || !!saveFailure || tradeSaveMoved}
              value={restPlan.current(career) ? 'rest' : 'usual'} onChange={event => {
                if (pendingSave.current || marketRef.current || teamPlanSaveChanged(true)) return;
                const next = restPlan.set(career, event.target.value === 'rest');
                if (next === career) return;
                setCareer(next);
                persist(next, 'season', teamQuality);
              }}>
              <option value="usual">Usual schedule</option>
              <option value="rest">Schedule {restPlan.games(career)} rest games</option>
            </select>
            <span className="mt-1 block font-normal text-muted-foreground">Cut your simulated injury chance by 30%. Sitting out gives you fewer games for season totals and awards. Camp still decides your role.</span>
          </label>}
          <UsCareerProgramme career={career} sport={sport.slug} saveMoved={tradeSaveMoved} onChange={next => {
            if (next === career) return;
            if (phase !== 'season' || careerSaveMoved()) return false;
            setCareer(next);
            persist(next, 'season', teamQuality);
          }} />
          <section data-career-practice aria-label="Season practice" className="mt-4 rounded-xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card p-3 text-left">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="mt-1 text-sm font-black">{sport.practiceLabel}</h3>
                <p className="mt-1 text-xs text-muted-foreground">Play a drill. Earn up to +2 OVR for camp.</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-2xl font-black text-primary">{career.ovr}<span className="ml-1 text-[10px] text-muted-foreground">OVR</span></p>
                <p className="text-[10px] text-muted-foreground">Ceiling {Math.min(99, career.pot)}</p>
              </div>
            </div>
            {career.practice?.year === career.year && <p className="mt-2 text-xs font-bold" data-practice-receipt>{trainingBankNote(career.practice)} OVR {career.practice.before} to {career.practice.ovr}. Session banked for {career.year}.</p>}
            <button ref={practiceButtonRef} onClick={openPractice} disabled={saveWriting || saveFailed} className="mt-3 min-h-11 w-full rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">
              {trainingSessionOpen(career.practice?.year, career.year) ? 'Start practice' : 'View practice'}
            </button>
            <p className="mt-2 text-[10px] text-muted-foreground">One banked session each season. Your ceiling still applies.</p>
            {phase === 'season' && sport.PracticeRoom && <Suspense fallback={null}><sport.PracticeRoom career={career} /></Suspense>}
            {practiceOpen && <Suspense fallback={<p role="status">Opening practice...</p>}>
              <UsCareerPractice sport={sport} pos={career.pos}
                available={trainingSessionOpen(career.practice?.year, career.year)}
                result={career.practice?.year === career.year ? career.practice : undefined}
                saveStatus={practiceHasSave ? saveError || savingCareer : null}
                onComplete={bankPractice} onClose={closePractice} />
            </Suspense>}
          </section>
          {career.seasons.length >= 6 && (
            <USCareerActionConfirm action="retire" sport={sport.label} onConfirm={retireNow}>
              <button className="mt-2 min-h-11 min-w-11 text-[11px] text-muted-foreground hover:text-destructive">Hang them up now</button>
            </USCareerActionConfirm>
          )}
        </div>
      )}

      {/* Round 208: the same boxes the rest of the site opens on, and every
          one of them now carries the fact you used to have to tap for. */}
      <div ref={hubButtons} data-career-hub-buttons=""><HubTiles tiles={hubTilesWithInbox} onOpen={k => {
        if (k === 'log' || k === 'news') reviewHubIndex.current = hubTilesWithInbox.findIndex(tile => tile.key === k);
        setPanel(k as typeof panel);
      }} /></div>

    </div>
  );
}

/* ─── Round 56: the money panel ───
   Seven aisles of things to spend it on, plus a Shady aisle that only shows up
   once you actually have something to hide. Gates mirror each sport's buy function exactly so
   a button never lies about what it will do. The aisles are the same in every
   sport; what is on the shelves is the sport's own (sport.shopItems). */
type ShopAisle = 'home' | 'ride' | 'invest' | 'body' | 'flex' | 'family' | 'shady';
function UsShopPanel({ stock, career, onBuy }: { stock: UsShopItem[]; career: CareerState; onBuy: (id: string) => void }) {
  const [tab, setTab] = useState<ShopAisle>('home');
  const cats: { key: ShopAisle; label: string; emoji: string }[] = [
    { key: 'home', label: 'Home', emoji: '🏡' },
    { key: 'ride', label: 'Rides', emoji: '🏎️' },
    { key: 'invest', label: 'Invest', emoji: '📈' },
    { key: 'body', label: 'Body', emoji: '💪' },
    { key: 'flex', label: 'Flex', emoji: '💎' },
    { key: 'family', label: 'Family', emoji: '❤️' },
    { key: 'shady', label: 'Shady', emoji: '🕶️' },
  ];
  const hasDirt = (career.heat ?? 0) > 0 || (career.dirtyMoney ?? 0) > 0;
  const visible = cats.filter(c => c.key !== 'shady' || hasDirt);
  const owned = career.purchased ?? [];
  const net = career.netWorth ?? 0;
  const items = stock.filter(i => i.category === tab);

  return (
    <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold uppercase tracking-wider text-muted-foreground">💰 Your money</span>
        <span className="text-muted-foreground">
          Banked <b className="text-primary">${net.toFixed(1)}M</b>
          {(career.yearlyCosts ?? 0) > 0 && <> · Upkeep <b className="text-destructive">${(career.yearlyCosts ?? 0).toFixed(2)}M/yr</b></>}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {visible.map(c => (
          <button
            key={c.key}
            onClick={() => setTab(c.key)}
            className={cn(
              'rounded-lg px-1 py-1.5 text-[11px] font-bold transition-all',
              tab === c.key
                ? c.key === 'shady' ? 'bg-destructive/20 text-destructive' : 'bg-primary/15 text-primary'
                : 'bg-secondary text-muted-foreground hover:text-foreground',
            )}
          >
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {items.map(item => {
          const isOwned = item.oneTime && owned.includes(item.id);
          const needsNet = item.minNetWorth && net < item.minNetWorth;
          const needsFame = item.minFanbase && career.fanbase < item.minFanbase;
          const needsDirty = item.requiresDirty && (career.dirtyMoney ?? 0) <= 0;
          const tooPoor = item.cost > net;
          const disabled = !!(isOwned || needsNet || needsFame || needsDirty || tooPoor);
          const lock = needsFame ? `Needs ${item.minFanbase} fanbase`
            : needsDirty ? 'Needs untraceable money to move'
            : needsNet ? `Needs $${item.minNetWorth}M banked`
            : tooPoor ? 'Cannot afford it yet' : null;
          return (
            <div key={item.id} className={cn('rounded-lg border p-2', isOwned ? 'border-primary/30 bg-primary/5' : disabled ? 'border-border/50 bg-secondary/40 opacity-60' : 'border-border bg-secondary/60')}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <span>{item.emoji}</span>
                    <span className="truncate">{item.name}</span>
                    {isOwned && <span className="rounded bg-primary/20 px-1 py-0.5 text-[9px] font-bold text-primary">OWNED</span>}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{item.desc}</p>
                  {item.effect && <p className="mt-0.5 text-[11px] text-gold">⚡ {item.effect}</p>}
                  {!isOwned && lock && <p className="mt-0.5 text-[11px] text-destructive/80">🔒 {lock}</p>}
                  {item.yearly ? <p className="mt-0.5 text-[10px] text-muted-foreground">+ ${item.yearly.toFixed(2)}M a year upkeep</p> : null}
                </div>
                {!isOwned && (
                  <button
                    onClick={() => onBuy(item.id)}
                    disabled={disabled}
                    className={cn(
                      'shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all',
                      disabled ? 'cursor-not-allowed bg-secondary text-muted-foreground' : 'bg-primary text-primary-foreground hover:opacity-90 active:scale-95',
                    )}
                  >
                    {item.cost > 0 ? `$${item.cost}M` : 'Hire'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
