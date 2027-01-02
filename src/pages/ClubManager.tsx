import { readCupReply } from '@/lib/clubManagerCupReply';
import { fundSecondYouthPlace } from '@/lib/clubManagerYouthTeam';
import { startMentoring } from '@/lib/clubManagerMentoring';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { outsideCoppaField } from '@/lib/clubManagerItalianCup';
import type { MidSeasonEntry } from '@/lib/clubManagerCalendar';
import { ChevronRight, ChevronLeft, Trophy, Briefcase } from 'lucide-react';
import { CAREER_RULES, useClubManager } from '@/hooks/useClubManager';
import { DEFAULT_STARTING_FUNDS, openFoundingMarket, type FoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { clubManagerSeasonReport } from '@/lib/clubManagerSeasonReport';
import type { ClubSearchTarget } from '@/lib/clubPlayerSearch';
import { readSaleApproach } from '@/lib/clubManagerBuyerFinder';
import { registerClubManagerReport } from '@/lib/reportContext';
import type { HubTab } from '@/hooks/useClubManager';
import {
  TIER_INFO, clubDefFor, clubPreviewRating, careerLeagueOf, money, livePenaltyEligible,
  isAvailable, xiAverageRating, sortedTable,
  CLUB_MANAGER_START_NATIONS as NATIONS, CLUB_MANAGER_START_LEAGUES as REAL_LEAGUES,
  playableClubs, cupBoardMeeting, objectiveStatuses, CM_ROSTER_META, isPartialClub, ordinaryClubAllowed, usesGeneratedOpeningSquad, isScopedStartLeague, setHalftimePlan,
  isHistoricEra, historicalUclPlace, leagueRulesOf, eraLeaguesFor, eraPlayableClubs, boardWantLabel,
  openingGermanField, germanOpeningRating, openingEnglishField, englishOpeningBoard,
  developingPlayers, INTENSITY_INFO, FOCUS_INFO, academyFamilyOffer,
  brokenPromises, DEFAULT_ERA_ID, eraById, projectedXIAvg, CM_BASE_YEAR,
  worldSeasonLabel, pressOf, pressHeadline, preMatchRead, cabinetTrophyLabel,
  nationOfferFor, SHOOTOUT_MAX_ORDER, shootoutOrderOf, cupSatOutBy, leagueStarted, uclProgressRank,
} from '@/lib/clubManager';
// Round 1035: the A-League Men's squads come from their own generated file.
import { generatedLeagueCountClauses, generatedLeagueMonthClause } from '@/data/clubManagerWorldRosters';
import { K_LEAGUE_2026, kLeagueMember } from '@/data/kLeague2026';
import { J1_LEAGUE_2026 } from '@/data/j1League2026';
import { CSL_LEAGUE_2026 } from '@/data/cslLeague2026';
import { FACILITY_IDS, facilitiesOf } from '@/lib/clubManagerFacilities';
import { projectFinances } from '@/lib/clubManagerFinances';
import { expiringDealsLine, inboxTile, kittyChange, leagueTileValue, recordLine, treatmentTile } from '@/lib/clubManagerHubLines';
import { myClubFirst, pitchName } from '@/lib/cmMatchDisplay';
import { BOARD_EDGE, boardMeter } from '@/lib/clubManagerMeters';
import { STAFF_POST_IDS, STAFF_POST_INFO, staffOf } from '@/lib/clubManagerStaff';
import { deskOf } from '@/lib/clubManagerDecisions';
import type { NationDef, CupRound, CustomClubSpec, ManagerSpec } from '@/lib/clubManager';
import { latestSquads, eraHonestyLine, eraRostersLoaded, ensureEraRosters } from '@/lib/clubManagerEras';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { FlagImg } from '@/components/FlagImg';
import { ClubManagerClubList } from '@/components/club-manager/ClubManagerClubList';
import { ClubManagerFrame, ClubManagerStartup } from '@/components/club-manager/ClubManagerFrame';
import { ClubHeading, ClubStatus, LeagueSeasonNotice } from '@/components/club-manager/ClubManagerHubHeader';
import { ClubEraComparison } from '@/components/club-manager/ClubEraComparison';
import { ClubManagerEraPicker, ClubManagerPickerHeading } from '@/components/club-manager/ClubManagerEraPicker';
import { CURRENCIES, STRICTNESS_DEFAULT, STRICTNESS_INFO, currencySymbol, levelFrom, noSackFrom, startOptionsOf } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';
import { DIFFICULTY_INFO } from '@/lib/managerDifficulty';
import { POINTS_CAP, readPointsIndex } from '@/lib/cmSavePointsStore';
import type { CareerSetup } from '@/lib/clubManagerStart';
import type { ClubManagerSlotRequest } from '@/lib/clubManagerSaveKeys';
import { hasClubManagerBootData } from '@/lib/clubManagerOpening';
import { withWorldEdit, worldEditMoves, realLeagueIdOf } from '@/lib/clubManagerWorldEdit';
import type { WorldEdit } from '@/lib/clubManagerWorldEdit';
import { levelFor, pointsFree, xpOf, MAX_LEVEL } from '@/lib/clubManagerXp';
import { bottomInset, GAP, topInset, useRevealScroll } from '@/hooks/useRevealScroll';
import { useArrivalTop } from '@/hooks/useArrivalTop';
/* Round 1593: the hub's Week X of Y counts the weeks a season charges, never a night. */
import { tickingWeeksDone, tickingWeeksIn } from '@/lib/worldNights';

const Tabs = lazy(() => import('@/components/ui/tabs').then(m => ({ default: m.Tabs })));
const TabsContent = lazy(() => import('@/components/ui/tabs').then(m => ({ default: m.TabsContent })));
const TabsList = lazy(() => import('@/components/ui/tabs').then(m => ({ default: m.TabsList })));
const TabsTrigger = lazy(() => import('@/components/ui/tabs').then(m => ({ default: m.TabsTrigger })));
const loadDeferredViews = () => import('@/components/club-manager/ClubManagerDeferredViews');
const EraLoadFailedView = lazy(() => loadDeferredViews().then(m => ({ default: m.EraLoadFailed })));
const KLeagueCupNotice = lazy(() => loadDeferredViews().then(m => ({ default: m.KLeagueCupNotice })));
const OverviewIntro = lazy(() => loadDeferredViews().then(m => ({ default: m.OverviewIntro })));
const HubTiles = lazy(() => loadDeferredViews().then(m => ({ default: m.HubTiles })));

const ClubManagerTreatmentPanel = lazy(() => import('@/components/club-manager/ClubManagerTreatmentPanel'));
const ClubManagerBoardPanel = lazy(() => import('@/components/club-manager/ClubManagerBoardPanel'));
const ClubManagerCareerPanel = lazy(() => import('@/components/club-manager/ClubManagerCareerPanel'));
const ConfettiBurst = lazy(() => import('@/components/club-manager/Celebration').then(m => ({ default: m.ConfettiBurst })));
const ManagerSlotsScreen = lazy(() => import('@/components/club-manager/ManagerSlotsScreen'));
/* Round 1323 review: lazy, for this page's weight (593.6K against its 593K row
   once Release BB joined). Fetched only once another tab has moved the career
   on. If the fetch fails (a deploy since this tab opened took the old file
   away), the page reloads itself the site's way, which is all the notice
   asks: the reload makes this tab the newest. Offline it stays put, never on
   a crash screen. Its writes are refused either way (saveCareer's fence). */
const SaveMovedNotice = lazy(() => import('@/components/SaveMovedNotice').catch(() => { reloadToRetryChunk(); return new Promise<never>(() => undefined); }));
const ClubManagerSeasonSummary = lazy(() => import('@/components/club-manager/ClubManagerSeasonSummary'));
const PreseasonFriendlyResults = lazy(() => import('@/components/club-manager/PreseasonFriendlies').then(m => ({ default: m.PreseasonFriendlyResults })));
// Resuming between jobs must not load the season review or its budget stylesheet.
const SackedCareerSummary = lazy(() => import('@/components/club-manager/SackedCareerSummary').then(m => ({ default: m.SackedCareerSummary })));
/* Round 1343: the farewell loads only for a career that retires; the door starts loading it when its confirm opens. */
const ClubManagerFarewell = lazy(() => import('@/components/club-manager/ClubManagerFarewell'));
const CmRetireDoor = lazy(() => import('@/components/club-manager/CmRetireDoor'));
const preloadFarewell = () => { void import('@/components/club-manager/ClubManagerFarewell'); };
const WorldEditorScreen = lazy(() => import('@/components/club-manager/WorldEditorScreen'));
const FoundingMarketScreen = lazy(() => import('@/components/club-manager/FoundingMarketScreen'));
const CustomClubForm = lazy(() => import('@/components/club-manager/CustomClubForm').then(m => ({ default: m.CustomClubForm })));
const CrestBadge = lazy(() => import('@/components/club-manager/CustomClubForm').then(m => ({ default: m.CrestBadge })));
const FacilitiesScreen = lazy(() => import('@/components/club-manager/FacilitiesScreen').then(m => ({ default: m.FacilitiesScreen })));
const StaffScreen = lazy(() => import('@/components/club-manager/StaffScreen').then(m => ({ default: m.StaffScreen })));
const FinancesScreen = lazy(() => import('@/components/club-manager/FinancesScreen').then(m => ({ default: m.FinancesScreen })));
const ManagerForm = lazy(() => import('@/components/club-manager/ManagerForm').then(m => ({ default: m.ManagerForm })));
const ClubManagerTeamPicker = lazy(() => import('@/components/club-manager/ClubManagerTeamPicker'));
const WorldTablesCard = lazy(() => import('@/components/club-manager/WorldTablesCard').then(m => ({ default: m.WorldTablesCard })));
const MetersStrip = lazy(() => import('@/components/club-manager/MetersStrip').then(m => ({ default: m.MetersStrip })));
const UclBracketCard = lazy(() => import('@/components/club-manager/UclBracketCard').then(m => ({ default: m.UclBracketCard })));
const UclGroupsCard = lazy(() => import('@/components/club-manager/UclGroupsCard').then(m => ({ default: m.UclGroupsCard })));
const CupBracketCard = lazy(() => import('@/components/club-manager/CupBracketCard').then(m => ({ default: m.CupBracketCard })));
const CupsPanel = lazy(() => import('@/components/club-manager/WorldCompScreen').then(m => ({ default: m.CupsPanel })));
const StatsScreen = lazy(() => import('@/components/club-manager/StatsScreen').then(m => ({ default: m.StatsScreen })));
const CalendarScreen = lazy(() => import('@/components/club-manager/CalendarScreen').then(m => ({ default: m.CalendarScreen })));
const InboxCard = lazy(() => import('@/components/club-manager/InboxCard').then(m => ({ default: m.InboxCard })));
const ClubDetailScreen = lazy(() => import('@/components/club-manager/ClubDetailScreen').then(m => ({ default: m.ClubDetailScreen })));
/* Round 1601: the player card (lazy) and the page's stack of cards (small, static). */
const PlayerCardScreen = lazy(() => import('@/components/club-manager/PlayerCardScreen').then(m => ({ default: m.PlayerCardScreen })));
import { CmCardsProvider, useCmCards } from '@/components/club-manager/CmCards';
const SquadScreen = lazy(() => import('@/components/club-manager/SquadScreen').then(m => ({ default: m.SquadScreen })));
const ContractsCard = lazy(() => import('@/components/club-manager/ContractsCard').then(m => ({ default: m.ContractsCard })));
const HistoricalArrivals = lazy(() => import('@/components/club-manager/HistoricalArrivals').then(m => ({ default: m.HistoricalArrivals })));
const PremierLeagueReserves = lazy(() => import('@/components/club-manager/PremierLeagueReserves').then(m => ({ default: m.PremierLeagueReserves })));
const TacticsScreen = lazy(() => import('@/components/club-manager/TacticsScreen').then(m => ({ default: m.TacticsScreen })));
const TransferScreen = lazy(() => import('@/components/club-manager/TransferScreen').then(m => ({ default: m.TransferScreen })));
const HalftimeScreen = lazy(() => import('@/components/club-manager/HalftimeScreen').then(m => ({ default: m.HalftimeScreen })));
const MatchReportCard = lazy(() => import('@/components/club-manager/MatchReportCard').then(m => ({ default: m.MatchReportCard })));
const AcademyScreen = lazy(() => import('@/components/club-manager/AcademyScreen').then(m => ({ default: m.AcademyScreen })));
const YouthTeamPanel = lazy(() => import('@/components/club-manager/YouthTeamPanel'));
const AcademyMentoringCard = lazy(() => import('@/components/club-manager/AcademyMentoringCard'));
const SecondClubPanel = lazy(() => import('@/components/club-manager/SecondClubPanel'));
const TrainingScreen = lazy(() => import('@/components/club-manager/TrainingScreen').then(m => ({ default: m.TrainingScreen })));
const RolesScreen = lazy(() => import('@/components/club-manager/RolesScreen').then(m => ({ default: m.RolesScreen })));
const XpScreen = lazy(() => import('@/components/club-manager/XpScreen').then(m => ({ default: m.XpScreen })));
const StartOptionsScreen = lazy(() => import('@/components/club-manager/StartOptionsScreen').then(m => ({ default: m.StartOptionsScreen })));
/* Round 1512 review: the Difficulty row on the sacked screen, which has no Options tile. */
const DifficultyOption = lazy(() => import('@/components/club-manager/StartOptionsScreen').then(m => ({ default: m.DifficultyOption })));
/* Round 1513: the save points, with lz-string, load when the tile opens. */
const SavePointsScreen = lazy(() => import('@/components/club-manager/SavePointsScreen').then(m => ({ default: m.SavePointsScreen })));
const PressScreen = lazy(() => import('@/components/club-manager/PressScreen').then(m => ({ default: m.PressScreen })));
const MatchCentre = lazy(() => import('@/components/club-manager/MatchCentre').then(m => ({ default: m.MatchCentre })));
const LiveSimScreen = lazy(() => import('@/components/club-manager/LiveSimScreen').then(m => ({ default: m.LiveSimScreen })));
const LiveShootoutPanel = lazy(() => import('@/components/club-manager/LiveShootoutPanel').then(m => ({ default: m.LiveShootoutPanel })));

function WorldEditorTile({ movedCount, onOpen, historic }: { movedCount: number; onOpen: () => void; historic: boolean }) {
  return (
    <button
      onClick={onOpen}
      data-testid="cm-world-editor-tile"
      className={cn(
        'w-full rounded-xl border p-3 text-left transition-all hover:border-primary',
        movedCount ? 'bg-primary/10 border-primary' : 'bg-card border-dashed border-primary/50',
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="text-xl leading-none">🌍</span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-foreground">World editor{movedCount ? `: ${movedCount} clubs moved` : ''}</div>
          <div className="text-[10px] text-muted-foreground">
            {movedCount ? 'Your world is edited. Tap to change it or put it back.' : historic ? 'Swap clubs across five historical leagues before choosing your job.' : 'Optional. Move any club to any league first: Celtic in the Premier League, your own super league.'}
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
      </div>
    </button>
  );
}

function ScreenLoading({ children, compact = false, setup = false, hub = false }: { children: ReactNode; compact?: boolean; setup?: boolean; hub?: boolean }) {
  return (
    <Suspense fallback={compact ? <span role="status" className="text-xs text-muted-foreground">Loading...</span> : <div role="status" data-cm-hub-loading={hub || undefined} className={cn("py-12 text-center text-sm text-muted-foreground", setup ? "min-h-[max(12rem,65svh)]" : "min-h-48")}>Loading screen...</div>}>
      {children}
    </Suspense>
  );
}

// A deep team grid can leave even the loading message above the screen.
// Move only on entry, before paint. The form handles its controls on mount.
function ManagerSetupLoading({ club, onBack, onSkip }: { club?: string | null; onBack: () => void; onSkip: () => void }) {
  const notice = useArrivalTop<HTMLDivElement>('manager-setup');
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="min-h-[max(12rem,65svh)] py-12 text-center">
      <div ref={notice} className="space-y-1 [overflow-wrap:anywhere]">
        <p className="font-bold">Manager setup{club && ` · ${club}`}</p>
        <p role="status" className="text-sm text-muted-foreground">
          {slow ? 'Still loading. You can wait or start on Normal without a manager name.' : 'Loading screen...'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3">
          <button type="button" className="min-h-11 px-2 text-sm font-bold underline" onClick={onBack}>Go back</button>
          {slow && <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground"
            onClick={onSkip}>Start on Normal</button>}
        </div>
      </div>
    </div>
  );
}

/** Round 1597 review fix: the hub's deals line says "Open the contracts desk", and the Squad tab opened at the top
 *  of the squad list with the desk about 1,400 px further down. Mounted inside the desk's own Suspense boundary, so
 *  it runs once the desk is there, and it brings the desk's top into view once per press (served remembers the last
 *  press it answered, so opening the tab any other way never moves the page). One press, one scroll: no cleanup
 *  cancels it, unlike useRevealScroll, whose re-run on a re-render would. */
function DeskInView({ jump, served, children }: { jump: number; served: MutableRefObject<number>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (jump <= served.current) return;
    served.current = jump;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const node = ref.current;
      if (!node) return;
      node.querySelector<HTMLElement>('[data-contracts-desk]')?.focus({ preventScroll: true });
      node.style.scrollMarginTop = `${topInset() + GAP}px`;
      const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      node.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start', inline: 'nearest' });
    }));
  }, [jump, served]);
  return <div ref={ref}>{children}</div>;
}

/** Round 832: a past era's squads did not arrive (offline, a dropped
 *  connection, a new deploy). Says so and offers the fetch again. */
function EraLoadFailed({ label, noun = 'squads', onRetry, onBack, backLabel = 'Pick another season' }: { label: string; noun?: string; onRetry: () => void; onBack?: () => void; backLabel?: string }) {
  return <ScreenLoading><EraLoadFailedView label={label} noun={noun} onRetry={onRetry} onBack={onBack} backLabel={backLabel} /></ScreenLoading>;
}


type HubPanel = 'board' | 'inbox' | 'calendar' | 'manager' | 'treatment' | 'cups' | 'trophies' | 'academy' | 'training' | 'roles' | 'press' | 'matchCentre' | 'stats' | 'finance' | 'facilities' | 'staff' | 'xp' | 'options' | 'points';

const ClubManager = ({ initialEra, requestedSlot }: { initialEra?: string | null; requestedSlot?: ClubManagerSlotRequest }) => {
  const g = useClubManager(requestedSlot);
  // Round 65: the owner's no scroll rule. Full time and season end screens are
  // what you were waiting for after pressing Play, so they pull themselves into
  // view rather than rendering below where your thumb just was.
  const revealRef = useRevealScroll<HTMLDivElement>(`${g.phase}:${g.career?.week ?? 0}`);
  /* Round 1328: every entry into the hub (a new job, a Resume, a new season)
     opens the club's home screen at its top before the first paint, instead of
     at the scroll offset the screen before it left behind. */
  const hubTopRef = useArrivalTop<HTMLDivElement>(g.phase === 'hub' && g.career ? 'hub' : null);
  /* Round 1343: the farewell opens at its top too. On the RETIRED heading, which has height before the lazy
     farewell lands. */
  const retiredTopRef = useArrivalTop<HTMLDivElement>(g.phase === 'retired' && g.career ? 'retired' : null);
  // Round 70: the nation -> league -> team picker. Each step change pulls the
  // new step into view (skipFirst so landing on the page stays put).
  // Round 72: nations can hold more than one league (England, the USA).
  /* Round 132: the era comes first, because it decides what every later screen
     is looking at: which squads, which players, how good each club is. Same
     idea as the era choice on the My Career create screen, laid out as tiles
     because this game is tiles. */
  const [pickStep, setPickStep] = useState<'era' | 'nation' | 'world' | 'league' | 'team' | 'custom' | 'manager'>('era');
  const [pickEra, setPickEra] = useState<string>(DEFAULT_ERA_ID);
  const [englishSeed, setEnglishSeed] = useState(0);
  const [pickNation, setPickNation] = useState<NationDef | null>(null);
  const [pickLeagueId, setPickLeagueId] = useState<string | null>(null);
  /* Round 303: a founded club waits here while the dugout step runs, so the
     manager spec and the club spec land in startCareer together. */
  const [foundingFunds, setFoundingFunds] = useState<number>();
  const [founding, setFounding] = useState<{ market: FoundingMarket; setup?: CareerSetup }>();
  const [foundingError, setFoundingError] = useState('');
  const [pendingCustomSpec, setPendingCustomSpec] = useState<CustomClubSpec | null>(null);
  // Each era has its own draft until the job starts. A club can appear in
  // several historical editions, each with different teammates and rivals.
  const [drafts, setDrafts] = useState<Record<string, WorldEdit | null>>({});
  const worldEdit = drafts[pickEra] ?? null;
  const eraReady = eraRostersLoaded(pickEra);
  /* Round 964 review: the edited world's club lists and board asks, worked
     out once per edit inside ONE registration. Each registration rebuilds the
     club def map, and wrapping every list and every league tile on every
     render rebuilt it a couple of dozen times a render. Skipped on the editor
     screen itself, where the edit changes with every tap and none of this is
     drawn. */
  const onWorldStep = pickStep === 'world';
  const editedPicker = useMemo(() => {
    if (!worldEdit || onWorldStep || !eraReady) return null;
    return withWorldEdit(worldEdit, () => {
      const past = isHistoricEra(pickEra);
      const leagues = past ? eraLeaguesFor(pickEra) : REAL_LEAGUES;
      const teamsBy = new Map(leagues.map(l => [l.id, past ? eraPlayableClubs(pickEra, l.id) : playableClubs(l.id)] as const));
      const wants = new Map([...teamsBy.values()].flat().map(c => [c.name, boardWantLabel(c.name, past ? pickEra : undefined)] as const));
      return { teamsBy, wants };
    });
  }, [worldEdit, onWorldStep, pickEra, eraReady]);
  /* Round 832: a past era's squads are fetched when its tile is picked, while
     the nation step (which needs none of them) is on screen. This records a
     fetch still running or one that failed, so the league and team steps can
     wait for it or offer a retry. Null when nothing is pending. */
  const [eraLoad, setEraLoad] = useState<{ id: string; failed: boolean } | null>(null);
  const loadPickedEra = useCallback((id: string, retry = false) => {
    if (eraRostersLoaded(id)) { setEraLoad(null); return; }
    setEraLoad({ id, failed: false });
    ensureEraRosters(id).then(
      () => setEraLoad(cur => (cur && cur.id === id ? null : cur)),
      () => {
        /* Round 832 review: Try again reloads the page when the import fails
           again, because Chromium never refetches a failed chunk in the same
           page (see reloadToRetryChunk). */
        if (retry && reloadToRetryChunk()) return;
        setEraLoad(cur => (cur && cur.id === id ? { id, failed: true } : cur));
      },
    );
  }, []);
  const pickEraAndContinue = useCallback((id: string) => {
    setPickEra(id);
    // Hold this draw while browsing teams, going back and completing setup.
    if (isHistoricEra(id)) setEnglishSeed(Date.now() >>> 0);
    setPickStep('nation');
    loadPickedEra(id);
    // The current-world tile used to warm this chunk for the career hub.
    if (!isHistoricEra(id)) void loadDeferredViews().catch(() => {});
  }, [loadPickedEra]);
  const pendingInitialEra = useRef(initialEra);
  useLayoutEffect(() => {
    const id = pendingInitialEra.current;
    if (!id || g.phase === 'boot') return;
    pendingInitialEra.current = null;
    if (g.phase === 'clubSelect') pickEraAndContinue(id);
  }, [g.phase, pickEraAndContinue]);
  const pickKey = `pick:${pickStep}:${pickEra}:${pickNation?.id ?? ''}:${pickLeagueId ?? ''}`;
  const waitingForEra = isHistoricEra(pickEra) && !eraReady && pickStep !== 'era' && pickStep !== 'nation';
  const hasChoices = !waitingForEra && (pickStep === 'nation' || pickStep === 'league' || pickStep === 'team');
  // The dugout and custom form measure their first inputs after loading.
  // Avoid starting a smooth scroll against the shorter loading placeholder.
  const pickRef = useRevealScroll<HTMLDivElement>(pickKey, { enabled: !hasChoices && pickStep !== 'manager' && pickStep !== 'custom' });
  // The lazy team grid measures its own first button only once it has loaded.
  const choiceRef = useRevealScroll<HTMLButtonElement>(pickKey, {
    enabled: hasChoices && pickStep !== 'team', skipFirst: false, context: '[data-cm-picker]',
  });
  const era = eraById(pickEra);
  const eraYearsOn = Math.max(0, era.startYear - CM_BASE_YEAR);
  // Round 74: the tile rule. Boxes on the home screen open their own
  // screens, and any club anywhere opens the rival viewer.
  const [hubPanel, setHubPanel] = useState<HubPanel | null>(null);
  useLayoutEffect(() => registerClubManagerReport(() => ({
    ...clubManagerSeasonReport(g), ...(g.phase === 'hub' && hubPanel ? { panel: hubPanel } : {}),
    ...(g.phase === 'clubSelect' && { step: pickStep }),
  })), [g, hubPanel, pickStep]);
  /* Round 1601: the club page rides the page's stack of cards with the player cards; this shim keeps every
     caller's setClubView(club) and the swap reset's setClubView(null) as they were. */
  const cards = useCmCards();
  const card = cards?.top ?? null;
  const setClubView = useCallback((club: string | null) => { if (club) cards?.open({ k: 'club', club }); else cards?.reset(); }, [cards]);
  /* Round 158: watching the match live instead of jumping between screens.
     While this is on, the halftime and full time phases render inside the
     animated viewer; turning it off drops back to the classic screens.
     Round 472: Play Live turns it on and Quick Sim turns it off, both of
     them, every time. Before that the quick sim only ever set the phase, so
     a live match that ended somewhere other than the full report (a January
     window landing on the same tap) left this on, and the next quick sim
     animated ninety minutes at a player who had asked not to watch. */
  const [watchMode, setWatchMode] = useState(false);
  /* Round 782: the pre match card's shortcut to the shootout order asks the
     tactics tab to open that tile on arrival; the tab hands the request back. */
  const [tacticsTile, setTacticsTile] = useState<'shootout' | 'setpieces' | null>(null);
  const [transferSearch, setTransferSearch] = useState<ClubSearchTarget | 'sell' | null>(null);
  useEffect(() => {
    if (g.activeTab !== 'transfers' || g.phase !== 'hub') setTransferSearch(null);
  }, [g.activeTab, g.phase]);
  /* Round 1597 review fix: each press of the hub's deals line, and the last one the desk has answered (DeskInView). */
  const [deskJump, setDeskJump] = useState(0);
  const deskServed = useRef(0);
  const [arrivalsJump, setArrivalsJump] = useState(0);
  const arrivalsServed = useRef(0);
  const reviewArrivals = () => {
    setArrivalsJump(n => n + 1);
    g.setActiveTab('squad');
  };
  const panelRef = useRevealScroll<HTMLDivElement>(`hub:${hubPanel ?? ''}:${cards?.pushes ?? 0}`, { skipFirst: true });
  /* Round 928 review: the managers screen is where one career is swapped for
     another, so the hub's open panel, rival view, live viewer switch and
     tactics request belong to the career being left, not the one coming in. */
  useEffect(() => {
    if (g.phase !== 'resume') return;
    setHubPanel(null);
    setClubView(null);
    setWatchMode(false);
    setTacticsTile(null);
  }, [g.phase]);

  /* Round 154: clubDefFor, not clubByName, because a custom club has no
     entry in any static table and resolves through the save's registered
     spec instead (color, tier, expectation all correct, never null). */
  const club = g.career ? clubDefFor(g.career.clubName) : null;
  const unavailable = useMemo(
    () => (g.career ? g.career.squad.filter(p => !isAvailable(p)) : []),
    [g.career],
  );
  // Round 116: the academy and the training ground feed their own hub tiles.
  const academy = g.career?.academy ?? null;
  const prospectCount = academy ? academy.prospects.length : 0;
  const familyOffer = academy?.familyTrial && g.career ? academyFamilyOffer(g.career) : null;
  const growingCount = useMemo(
    () => (g.career ? developingPlayers(g.career).length : 0),
    [g.career],
  );
  const trainingLabel = g.career?.training
    ? `${INTENSITY_INFO[g.career.training.intensity].label} · ${FOCUS_INFO[g.career.training.focus].label}`
    : 'Not set';
  // Round 127: who you are letting down, and who has already asked to go.
  const letDown = useMemo(
    () => (g.career ? brokenPromises(g.career) : []),
    [g.career],
  );
  const wantAway = useMemo(
    () => (g.career ? g.career.squad.filter(p => p.wantsOut) : []),
    [g.career],
  );
  // Round 135: the press room and the team talk.
  const press = g.career ? pressOf(g.career) : null;
  const matchRead = useMemo(
    () => (g.career && !g.career.live ? preMatchRead(g.career) : null),
    [g.career],
  );

  // An immediate appointment can leave the manager panel several screens
  // below the write warning. Reveal it once, without moving later hub actions.
  const saveWarning = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const notice = saveWarning.current;
    const retry = notice?.querySelector('button');
    if (!g.saveFailed || g.saveMoved || !notice || !retry) return;
    const bounds = notice.getBoundingClientRect();
    if (!bounds.height) return;
    const top = topInset() + GAP;
    const bottom = window.innerHeight - bottomInset() - GAP;
    if (bounds.top < top || bounds.bottom > bottom) {
      const target = bounds.height <= bottom - top ? notice : retry;
      target.style.scrollMarginTop = top + 'px';
      target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    }
    retry.focus({ preventScroll: true });
  }, [g.saveFailed, g.saveMoved]);

  const shell = (inner: ReactNode) => (
    <>
      {/* Round 634: the save was refused and the player is told, in plain
          words, once per phase screen and only while it stays refused.
          Before this a full or blocked browser store dropped the career
          silently, which is the first live report of 2026-09-13. */}
      {g.saveFailed && (
        <div ref={saveWarning} role="alert" data-testid="cm-save-failed" className="mb-4 rounded-xl border border-destructive/60 bg-destructive/10 px-4 py-3 text-sm text-foreground">
          <div className="font-bold">Your career is not being saved right now.</div>
          <div className="mt-1 text-muted-foreground">
            Keep this tab open. Make space or allow site storage in this browser, then retry here to keep your progress.
            Clearing this site's data deletes its saved careers.
          </div>
          <button type="button" className="mt-2 min-h-11 rounded-lg border border-current px-3 font-semibold" onClick={g.retrySave}>
            Retry saving
          </button>
        </div>
      )}
      {/* Round 1522 review: this career's tactics did not load (a dropped connection, or a deploy since the
          page opened), so no match of it can be played until the page loads them again. */}
      {g.tacticsFailed && (
        <div role="alert" data-testid="cm-tactics-failed" className="mb-4 rounded-xl border border-destructive/60 bg-destructive/10 px-4 py-3 text-sm text-foreground">
          Your tactics did not load, so the next match cannot start yet.{' '}
          <button type="button" onClick={g.retryTactics} className="font-bold underline">Reload the page</button> to carry on.
        </div>
      )}
      {/* Round 1323: another tab has played this career on, so this one
          writes nothing more and covers itself until it is reloaded. */}
      {g.saveMoved && <Suspense fallback={null}><SaveMovedNotice message="This career moved on in another tab. Reload to carry on." /></Suspense>}
      {g.positionNotice && <div role="alert" data-testid="cm-position-blocked" className="mb-4 rounded-xl border border-destructive/60 bg-destructive/10 px-4 py-3 text-sm text-foreground">{g.positionNotice}</div>}
      {g.career && g.phase !== 'boot' && g.phase !== 'resume' && <span hidden data-cm-playing="" />}
      {inner}
    </>
  );

  /* ================= BOOT ================= */
  if (g.phase === 'boot') {
    /* Round 832: an era save waits for its era's squads, and a failed fetch
       says so with a way to try again, never a blank page and never a fresh
       start offered over the career. */
    if (g.bootError) {
      /* Round 928 review: opening an era slot moves the index first, so a
         failed fetch used to leave the player stuck here, away from managers
         that would open fine. The way back to them is right beside the retry. */
      return shell(<EraLoadFailed label={g.bootError} noun={g.bootNoun} onRetry={g.retryBoot} onBack={g.showSlots} backLabel="Back to your managers" />);
    }
    /* Round 1225 review: a new career waiting for its league's real fixture
       list. The wait says what it is waiting for, and it pulls itself into
       view: the picker leaves the page scrolled to its last button, and the
       review measured a bare "Loading…" sitting a whole screen above where the
       player was looking for all eight seconds. A list that failed or ran out
       of time says so and asks, rather than starting a generated season
       under a promise of the real one. */
    if (g.startWait) {
      return shell(
        <div ref={revealRef}>
          {g.startWait.failed
            ? <EraLoadFailed label={g.startWait.label} noun="fixture list" onRetry={g.retryStart} onBack={g.startWithoutList} backLabel="Start on generated fixtures" />
            : <div role="status" data-testid="cm-start-wait" className="space-y-1 py-16 text-center">
              {g.pendingClub && <p className="font-bold [overflow-wrap:anywhere]">Getting {g.pendingClub} ready</p>}
              <p className="text-sm text-muted-foreground">Loading the {g.startWait.label} fixture list…</p>
            </div>}
        </div>,
      );
    }
    const loadingPublicSetup = Boolean(initialEra) && requestedSlot === undefined && !hasClubManagerBootData();
    return shell(<ClubManagerStartup readingSave={!loadingPublicSetup} className="animate-pulse">Loading…</ClubManagerStartup>);
  }

  /* ================= MANAGER SLOTS (Round 928, where the resume prompt was) ================= */
  if (g.phase === 'resume') {
    const c = g.career;
    return shell(
      <Suspense fallback={<ClubManagerStartup>Loading screen...</ClubManagerStartup>}>
        <ManagerSlotsScreen
          slots={g.slots}
          activeDetail={c && !c.retired ? `Week ${Math.min(tickingWeeksDone(c.calendar, c.week) + 1, tickingWeeksIn(c.calendar))} of ${tickingWeeksIn(c.calendar)} · Board ${Math.round(c.boardConfidence)}/100` : null}
          note={g.slotNote}
          onContinue={g.openSlot}
          onNew={g.newInSlot}
          onDelete={g.removeSlot}
          onImported={g.refreshSlots}
        />
      </Suspense>
    );
  }

  /* ================= CLUB SELECT (Round 70: nation -> league -> team) ================= */
  if (g.phase === 'clubSelect') {
    /* Round 303: the dugout step hands in null (skip) or a manager spec, and
       either way the picker resets for the next career. */
    const resetPicker = () => {
      setFoundingFunds(undefined);
      setFounding(undefined);
      setFoundingError('');
      setDrafts({});
      setPickStep('era');
      setPickEra(DEFAULT_ERA_ID);
      setPickNation(null);
      setPickLeagueId(null);
      setPendingCustomSpec(null);
    };
    const confirmAndReset = (manager: ManagerSpec | null, entry?: MidSeasonEntry, setup?: CareerSetup) => {
      if (pendingCustomSpec && foundingFunds !== undefined) {
        const market = openFoundingMarket(pendingCustomSpec, pickEra, foundingFunds, manager ?? undefined, CAREER_RULES);
        if (!market) setFoundingError('Couldn’t open this market. Go back and check your club and budget.');
        else setFounding({ market, setup });
        return;
      }
      if (pendingCustomSpec) g.confirmCustomClub(pickEra, pendingCustomSpec, manager ?? undefined, entry, setup);
      else g.confirmClub(pickEra, manager ?? undefined, entry, worldEdit, setup, englishSeed);
      resetPicker();
    };
    const leaveSetup = () => {
      setFounding(undefined);
      setFoundingError('');
      // Keep club details while revising the budget. Drop the draft on return to the team list.
      setPickStep(pendingCustomSpec ? 'custom' : 'team');
    };
    if (founding) return shell(<ScreenLoading><FoundingMarketScreen initial={founding.market}
      onBack={leaveSetup} onStart={market => {
        if (!g.confirmFoundingMarket(market, founding.setup)) return false;
        resetPicker();
        return true;
      }} /></ScreenLoading>);
    /* Round 146: a historic era swaps the whole picker world: its nations,
       its leagues, its clubs, its stature. The modern path is untouched. */
    const historicPick = isHistoricEra(pickEra);
    /* Round 832: every step past the nations reads the era's squads, so a
       past era holds those steps on a loading line (or a retry) until they
       are here. Today's world is always ready. */
    // Second-tier appointments are available only when the starting
    // memberships are intact. Keep the world editor's original draft.
    const germanField = historicPick && !worldEdit ? openingGermanField(pickEra) : undefined;
    const englishField = historicPick && !worldEdit ? openingEnglishField(pickEra) : undefined;
    const selectable = worldEdit ?? (germanField || englishField ? { ...germanField, ...englishField } : null);
    const historicalLeagues = historicPick
      ? withWorldEdit(selectable, () => eraLeaguesFor(pickEra)) : [];
    const leaguesIn = (nation: typeof NATIONS[number]) =>
      historicalLeagues.filter(l => leagueRulesOf(l.id).nationId === nation.id);
    const league = pickLeagueId
      ? (historicPick ? historicalLeagues : REAL_LEAGUES).find(l => l.id === pickLeagueId)
      : null;
    const zweite = 'zweite' + pickEra.slice(3);
    const championship = 'championship' + pickEra.slice(3);
    const germanJob = !!germanField && league?.id === zweite;
    const englishJob = !!englishField && league?.id === championship;
    const secondJob = germanJob || englishJob;
    const englishBoard = englishField && !waitingForEra && (englishJob || (pickStep === 'league' && pickNation?.id === 'england'))
      ? englishOpeningBoard(pickEra, englishSeed) : undefined;
    // The editor uses the five original leagues. After selecting a job,
    // show only the divisions this particular career will open.
    const fieldShown = historicalLeagues.filter(l => {
      if (pickStep === 'world') return l.id !== zweite && l.id !== championship;
      if (!league) return true;
      if (l.id === zweite) return germanJob;
      if (l.id === championship) return englishJob || league.id === 'premier' + pickEra.slice(3);
      return true;
    });
    /* The picker lists and board asks read the edited world
       for the length of one synchronous call, and nothing stays registered. */
    const editing = worldEdit !== null;
    const edited = editing ? editedPicker : null;
    const inWorld = <T,>(fn: () => T): T => (historicPick || editing ? withWorldEdit(selectable, fn) : fn());
    const pickerTeams = (id: string) => {
      const clubs = edited?.teamsBy.get(id) ?? inWorld(() => historicPick ? eraPlayableClubs(pickEra, id) : playableClubs(id));
      return id === championship && englishBoard
        ? [...clubs].sort((a, b) => englishBoard.get(a.name)!.rank - englishBoard.get(b.name)!.rank) : clubs;
    };
    const teams = league && !waitingForEra
      ? pickerTeams(league.id)
      : [];
    const teamWants = englishJob && englishBoard
      ? new Map(teams.map(c => [c.name, englishBoard.get(c.name)!.label] as const))
      : edited
      ? new Map(teams.map(c => [c.name, edited.wants.get(c.name) ?? ''] as const))
      : new Map(inWorld(() => teams.map(c => [c.name, boardWantLabel(c.name, historicPick ? pickEra : undefined)] as const)));
    const movedCount = editing ? worldEditMoves(worldEdit, pickEra).length : 0;
    const homeNationOf = (club: string) => {
      const home = editing ? realLeagueIdOf(club, pickEra) : null;
      return home ? NATIONS.find(n => n.id === leagueRulesOf(home).nationId)?.name ?? null : null;
    };

    return shell(
      <div data-cm-picker="" ref={pickRef}>
        <ClubManagerPickerHeading step={pickStep}>
          {historicPick && pickStep !== 'era'
            ? <>{era.label} · {fieldShown.length} leagues · {fieldShown.reduce((n, l) => n + l.clubs.length, 0)} clubs</>
            : <details className="text-xs">
                <summary className="cursor-pointer py-2 text-sm font-semibold">Squad details</summary>
                {REAL_LEAGUES.length} league tables and {REAL_LEAGUES.reduce((s, l) => s + l.clubs.length, 0)} member clubs today. The existing 27 leagues use roster snapshots from {CM_ROSTER_META.asOf}{generatedLeagueMonthClause() ? ` (${generatedLeagueMonthClause()})` : ''}. K League 1, J1 League and the Chinese Super League use generated opening squads. Four historical starts remain available.
              </details>}
        </ClubManagerPickerHeading>

        {pickStep === 'era' && <ClubManagerEraPicker onPick={pickEraAndContinue}
          onBackToManagers={g.slots.some(v => v.summary && !v.active) ? g.showSlots : undefined} />}

        {/* -------- Step 1: nation -------- */}
        {pickStep === 'nation' && (
          <div className="max-w-2xl mx-auto mb-2.5">
            <button
              onClick={() => setPickStep('era')}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> {era.emoji} Starting {era.label}
            </button>
          </div>
        )}
        {pickStep === 'nation' && (
          <div className="max-w-2xl mx-auto mb-2.5">
            <WorldEditorTile historic={historicPick} movedCount={movedCount} onOpen={() => setPickStep('world')} />
          </div>
        )}
        {pickStep === 'world' && !waitingForEra && (
          <ScreenLoading><WorldEditorScreen
            edit={worldEdit}
            historicEra={historicPick ? pickEra : undefined}
            onChange={next => setDrafts(current => ({ ...current, [pickEra]: next }))}
            onBack={() => setPickStep('nation')}
            onDone={() => setPickStep('nation')}
          /></ScreenLoading>
        )}
        {pickStep === 'nation' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto">
            {NATIONS.filter(n => n.leagueIds.some(isScopedStartLeague)
              ? pickEra === DEFAULT_ERA_ID && !editing
              : !historicPick || leaguesIn(n).length > 0).map((n, index) => {
              // Offer only the competitions available in the selected era.
              const leagues = historicPick
                ? leaguesIn(n)
                : n.leagueIds
                  .map(id => REAL_LEAGUES.find(l => l.id === id))
                  .filter((l): l is typeof REAL_LEAGUES[number] => !!l);
              const clubCount = leagues.reduce((s, l) => s + l.clubs.length, 0);
              // Round 106: his note, in his words: "dont be saying teams. just
              // the leagues". A nation card is a nation and what you can manage
              // in it, so it names the leagues rather than three arbitrary clubs.
              const top = leagues.map(l => l.name).join(' · ');
              return (
                <button
                  key={n.id}
                  ref={index === 0 ? choiceRef : undefined}
                  onClick={() => { setPickNation(n); setPickLeagueId(null); setPickStep('league'); }}
                  className="rounded-xl border bg-card border-border hover:border-primary p-4 text-left transition-all"
                >
                  <div className="flex items-center gap-2.5">
                    <FlagImg name={n.name} size={34} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground">{n.name}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {leagues.length > 1 ? `${leagues.length} leagues` : '1 league'} · {clubCount} clubs{!historicPick && n.leagueIds.includes(K_LEAGUE_2026.id) ? ` · ${leagues.reduce((s, l) => s + pickerTeams(l.id).length, 0)} available jobs` : ''}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-2 truncate">{top}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Round 832: the past era's squads are still on their way, or did not come. */}
        {waitingForEra && (
          eraLoad?.id === pickEra && eraLoad.failed
            ? <EraLoadFailed label={era.label} onRetry={() => loadPickedEra(pickEra, true)} onBack={() => { setPickStep('era'); setPickNation(null); setPickLeagueId(null); }} />
            : <div className="text-center py-16 text-muted-foreground animate-pulse">Loading the {era.label} squads…</div>
        )}

        {/* -------- Step 2: league -------- */}
        {pickStep === 'league' && pickNation && !waitingForEra && (
          <div className="max-w-2xl mx-auto space-y-2.5">
            <button
              onClick={() => { setPickStep('nation'); setPickNation(null); }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> All nations
            </button>
            {(historicPick
              ? leaguesIn(pickNation).map(l => l.id)
              : pickNation.leagueIds
            ).map((id, index) => {
              const lg = (historicPick ? historicalLeagues : REAL_LEAGUES).find(l => l.id === id);
              if (!lg) return null;
              const lgTeams = pickerTeams(lg.id);
              return (
                <button
                  key={lg.id}
                  ref={index === 0 ? choiceRef : undefined}
                  onClick={() => { setPickLeagueId(lg.id); setPickStep('team'); }}
                  className="w-full rounded-xl border bg-card border-border hover:border-primary p-4 text-left transition-all"
                >
                  <div className="flex items-center gap-2.5">
                    <FlagImg name={pickNation.name} size={34} />
                    <div className="min-w-0">
                      <div className="text-base font-bold text-foreground">{lg.name}{lg.id === CSL_LEAGUE_2026.id ? ' · 2026 start' : ''}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {lg.clubs.length} clubs · {lg.id === K_LEAGUE_2026.id ? `${lgTeams.length} available jobs · Korea Cup not played` : lg.cupName !== null ? `domestic cup: ${lg.cupName}` : 'no domestic cup'}{lg.euro ? ' · Champions League spots' : ''}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-2 truncate">
                    {lg.id === K_LEAGUE_2026.id || isScopedStartLeague(lg.id) ? 'Club options' : 'Strongest sides'}: {lgTeams.slice(0, 4).map(c => c.name).join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* -------- Step 3: team -------- */}
        {pickStep === 'team' && pickNation && league && !waitingForEra && (
          <div className={cn(g.pendingClub && (historicPick ? 'pb-32' : 'pb-24'))}>
            <button
              onClick={() => { g.chooseClub(''); setPickStep('league'); }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-3"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> <FlagImg name={pickNation.name} size={14} /> {league.name}
            </button>
            {englishJob && <div data-cm-championship-start="" className="text-xs leading-relaxed text-muted-foreground mb-3 space-y-1">
              <p>Play 46 games. The top two go up and third to sixth enter the playoffs. The FA Cup starts in the last 16.</p>
              <p>These are the real clubs from {era.label}. Each squad has 24 generated players marked (EFL). The rating uses your best 11. Budgets are estimates.</p>
              {era.startYear === 2020 && <p className="text-foreground">Sheffield Wednesday start six points down.</p>}
            </div>}
            {germanJob && <p className="text-xs leading-relaxed text-muted-foreground mb-3">
              Play 34 rounds and chase promotion. The DFB-Pokal starts in the last 16.
              We have part of each opening squad. Ratings, budgets and some positions are estimates.
            </p>}
            {league.id === K_LEAGUE_2026.id && <p data-cm-kleague-access className="text-xs text-muted-foreground mb-3">The current K League 1 catalogue has {K_LEAGUE_2026.clubs.length} members; your world offers {teams.length} ordinary jobs here. {K_LEAGUE_2026.clubs.filter(c => !ordinaryClubAllowed(c.name)).map(c => c.name).join(', ')} remains in the league world as an opponent. Managing or joining the real club is not supported here yet.</p>}
            {league.id === J1_LEAGUE_2026.id && <p data-cm-j1-access className="text-xs text-muted-foreground mb-3">Choose from all {teams.length} J1 clubs. Opening squads are generated and ratings and budgets are game estimates. The first season can use the verified 2026/27 fixture order on Club Manager's simulated calendar.</p>}
            {league.id === CSL_LEAGUE_2026.id && <p data-cm-csl-access className="text-xs text-muted-foreground mb-3">2026 start with all {teams.length} clubs and the real opening point deductions. Squads, ratings, budgets, fixtures, dates and results are simulated.</p>}
            {(() => {
              const rows = teams.map(c => {
                const sel = g.pendingClub === c.name;
                const partial = secondJob || isPartialClub(c.name, historicPick ? pickEra : undefined, latestSquads(pickEra));
                return {
                  name: c.name,
                  color: c.color,
                  selected: sel,
                  flagName: leagueRulesOf(league.id).clubCountry?.[c.name] ?? homeNationOf(c.name) ?? pickNation.name,
                  tierEmoji: TIER_INFO[c.tier].emoji,
                  tierLabel: TIER_INFO[c.tier].label,
                  openingGroup: historicPick && !englishJob ? historicalUclPlace(pickEra, c.name) : null,
                  ...(germanJob ? { secondDivisionYear: era.startYear } : {}),
                  partial,
                  ...(englishJob || (!historicPick && usesGeneratedOpeningSquad(c.name)) ? { modelOnlyRoster: true } : {}),
                  rating: englishJob && englishBoard ? englishBoard.get(c.name)!.displayRating : Math.round((germanJob ? germanOpeningRating(pickEra, c.name) : projectedXIAvg(c.name, eraYearsOn, pickEra, undefined, editing ? undefined : latestSquads(pickEra)))
                    ?? clubPreviewRating(c.name)),
                  budgetLabel: money(c.budget),
                  boardTitle: teamWants.get(c.name) ?? '',
                  boardText: teamWants.get(c.name) ?? '',
                };
              });
              return (
                <ScreenLoading setup><ClubManagerTeamPicker
                  rows={rows}
                  editing={editing}
                  wrapNames={historicPick || league.id === CSL_LEAGUE_2026.id}
                  historicalEra={historicPick ? era : undefined}
                  onPick={name => g.chooseClub(name, pickEra)}
                  onCreate={secondJob || isScopedStartLeague(league.id) ? undefined : startEmpty => {
                    g.chooseClub('');
                    setFoundingFunds(startEmpty ? DEFAULT_STARTING_FUNDS : undefined);
                    setPickStep('custom');
                  }}
                /></ScreenLoading>
              );
            })()}
            {!secondJob && !isScopedStartLeague(league.id) && <p className="text-[9px] text-muted-foreground text-center mt-3">
              {historicPick ? (
                <>{eraHonestyLine(era)}</>
              ) : (
                <>{teams.some(c => kLeagueMember(c.name)) ? <>K League member clubs have no verified opening roster here: their starting players are generated, and ratings and budgets are game estimates. Any other clubs on this screen keep their stated roster coverage.</> : <>Squads, ratings and values from market data plus the verified summer window: {CM_ROSTER_META.players} players as of {CM_ROSTER_META.asOf}, refreshed {CM_ROSTER_META.generated}, and {generatedLeagueCountClauses().join(', and ')}.</>}</>
              )}
              {eraYearsOn > 0 && (
                <> Starting {era.label}, so those squads have been aged {eraYearsOn} years: {eraHonestyLine(era)}</>
              )}
            </p>}

            {/* Round 70: no scrolling to confirm. The confirm bar pins to the
                bottom of the screen the moment a club is picked. */}
            {g.pendingClub && (
              <div data-game-rail-dock="full" data-game-entry-dock="" className="fixed bottom-[var(--dukb-game-bottom,0px)] left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm [body[data-consent-pending]_&]:bottom-[max(var(--dukb-consent-height,230px),var(--dukb-game-bottom,0px))]">
                <div data-cm-job-row="" className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Your club<span className="hidden sm:inline"> · Manager setup next</span></div>
                    <div className={cn('text-sm font-bold text-foreground', englishJob ? 'leading-tight break-words' : 'truncate')}>{g.pendingClub}</div>
                    {historicPick && <ClubEraComparison key={pickEra + g.pendingClub}
                      club={g.pendingClub} eraId={pickEra} edited={id => !!drafts[id]}
                      onSelect={next => {
                        if (worldEdit || drafts[next.id] || !eraRostersLoaded(next.id)) return;
                        setEraLoad(null);
                        setPickEra(next.id);
                        setPickLeagueId(next.leagueId);
                        g.chooseClub(next.name, next.id);
                      }} />}
                  </div>
                  <button
                    type="button"
                    onClick={() => { setPendingCustomSpec(null); setPickStep('manager'); }}
                    className="shrink-0 inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                  >
                    <Briefcase className="w-4 h-4" /> Take the job
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* -------- Step 4 (optional): found your own club (Round 154) -------- */}
        {pickStep === 'custom' && pickNation && league && !waitingForEra && (
          <ScreenLoading><CustomClubForm
            leagueName={league.name}
            leagueId={league.id}
            eraId={historicPick ? pickEra : undefined}
            initialClub={pendingCustomSpec ?? undefined}
            initialFunds={foundingFunds}
            onBack={() => { setFoundingFunds(undefined); setPendingCustomSpec(null); setPickStep('team'); }}
            onCreate={spec => { setFoundingFunds(undefined); setPendingCustomSpec(spec); setPickStep('manager'); }}
            onBuild={(spec, funds) => { setFoundingFunds(funds); setPendingCustomSpec(spec); setPickStep('manager'); }}
          /></ScreenLoading>
        )}

        {/* -------- Step 5 (Round 303): who is in the dugout -------- */}
        {foundingError && <p role="alert" className="text-sm text-red-400">{foundingError}</p>}
        {pickStep === 'manager' && !waitingForEra && (
          <Suspense fallback={<ManagerSetupLoading club={pendingCustomSpec?.name || g.pendingClub}
            onBack={leaveSetup} onSkip={() => confirmAndReset(null)} />}><ManagerForm
            foundingMarket={foundingFunds !== undefined}
            clubName={pendingCustomSpec?.name || g.pendingClub || 'Back'}
            defaultNation={pickNation?.name ?? 'England'}
            onBack={leaveSetup}
            onConfirm={confirmAndReset}
          /></Suspense>
        )}
      </div>
    );
  }

  /* ================= MATCH RESULT ================= */
  /* ================= LIVE SIM (Round 158) ================= */
  /* The animated viewer owns both match phases while watch mode is on: the
     first half plays out, the interval is the real dressing room embedded,
     the second half replays the report's own timeline, and Full report
     hands over to the classic full time card. A second half that has been
     drawn is always watched here, watch mode or not: the classic dressing
     room below settles its talk at the whistle, after the football it was
     meant to change, so leaving the viewer mid second half must land back
     in the viewer. */
  if (g.phase === 'halftime' && g.career?.live?.penaltyCalls) {
    return shell(<div ref={revealRef}><ScreenLoading><LiveShootoutPanel career={g.career}
      onKick={g.choosePenaltyTaker} onFinish={() => g.secondHalf(true)} /></ScreenLoading></div>);
  }
  if (g.career && (watchMode || g.career.live?.h2Drawn) && (g.phase === 'halftime' || g.phase === 'matchResult')) {
    const liveClub = clubDefFor(g.career.clubName);
    return shell(
      <div ref={revealRef}>
        <header className="text-center mb-3">
          <h1 className="text-2xl md:text-3xl font-bold text-primary font-display">MATCH LIVE</h1>
        </header>
        <ScreenLoading><LiveSimScreen
          career={g.career}
          live={g.career.live ?? null}
          report={g.phase === 'matchResult' ? g.report : null}
          positionNotice={g.positionNotice}
          clubColor={liveClub.color}
          onSub={g.subAtHalftime}
          onShape={g.shapeAtHalftime}
          onTalk={g.halftimeTalk}
          onSecondHalf={() => g.secondHalf()}
          onPenaltyMode={livePenaltyEligible(g.career) ? g.choosePenaltyMode : undefined}
          onStartSecondHalf={g.startSecondHalfLive}
          onStartExtraTime={g.startExtraTimeLive}
          onChange={g.changeAt}
          onDismissal={g.chooseDismissalResponse}
          onFitnessBench={g.chooseFitnessSubstitution}
          onLateEqualizer={g.chooseLateEqualizer}
          onMark={g.markMinute}
          onExit={() => setWatchMode(false)}
        /></ScreenLoading>
      </div>
    );
  }

  /* ================= HALF TIME (Round 119) ================= */
  if (g.phase === 'halftime' && g.career?.live) {
    return shell(
      <div ref={revealRef}>
        <header className="text-center mb-4">
          <h1 className="text-2xl md:text-3xl font-bold text-primary font-display">HALF TIME</h1>
        </header>
        <ScreenLoading><HalftimeScreen
          career={g.career}
          onSub={g.subAtHalftime}
          onShape={g.shapeAtHalftime}
          onChange={g.changeAtHalftime}
          onTalk={g.halftimeTalk}
          onSecondHalf={() => g.secondHalf()}
        /></ScreenLoading>
      </div>
    );
  }

  if (g.phase === 'matchResult' && g.report && g.career) {
    return shell(
      <div ref={revealRef}>
        <header className="text-center mb-4">
          <h1 className="text-2xl md:text-3xl font-bold text-primary font-display">FULL TIME</h1>
        </header>
        <ScreenLoading><MatchReportCard report={g.report} career={g.career} clubName={g.career.clubName} onContinue={g.continueFromReport} noSack={noSackFrom(g.career) !== null} /></ScreenLoading>
      </div>
    );
  }

  /* ================= SEASON END ================= */
  if (g.phase === 'seasonEnd' && g.summary && g.career) {
    const sm = g.summary;
    /* Round 541: this block's own career binding, exactly like the resume
       block and the sacked block below. The transfer business list reads it
       for the currency symbol, and the only other binding sits at function
       body level BELOW this early return, so reaching for that one put the
       screen in the temporal dead zone and threw ReferenceError the moment a
       player finished a season having signed or sold anybody. Round 514 fixed
       the identical trap for the `money` identifier and moved it onto `c` at
       this one call site, which is the argument for the scope check in
       scripts/simEarlyReturnScope.mjs rather than another careful read. */
    const c = g.career;
    // Round 66: same treatment as full time. Only one phase screen renders at a
    // time, so the shared ref is safe here too.
    return shell(
      <div ref={revealRef} className="text-center relative">
        {/* Round 147: a season that ends with silverware rains on the summary. */}
        {sm.trophies.length > 0 && <Suspense fallback={null}><ConfettiBurst seed={sm.season * 13 + sm.trophies.length} count={40} /></Suspense>}
        <h1 className="text-3xl md:text-5xl font-bold text-primary font-display mb-1">SEASON {sm.season} COMPLETE</h1>
        <p className="text-muted-foreground text-sm mb-5">{sm.club} · finished <span className="text-foreground font-bold">#{sm.position}</span> with {sm.points} pts</p>
        <ScreenLoading><ClubManagerSeasonSummary sm={sm} c={c} g={g} /></ScreenLoading>
        {c.seniorClub && <ScreenLoading><SecondClubPanel career={c} /></ScreenLoading>}
        {/* Round 1343: retire here, before the summer. */}
        <div className="mt-4 mx-auto max-w-sm"><Suspense fallback={<div className="min-h-11" />}><CmRetireDoor c={c} retire={g.retire} onOpen={preloadFarewell} /></Suspense></div>
        {/* Round 928 review: the managers are a tap away here too, not only on the hub. */}
        <button onClick={g.showSlots} data-testid="cm-show-slots-end" className="mt-4 text-xs text-muted-foreground underline underline-offset-2 hover:text-primary transition-colors">
          Your managers
        </button>
      </div>
    );
  }

  /* ================= SACKED ================= */
  if (g.phase === 'sacked' && g.career) {
    const c = g.career;
    return shell(
      <div data-cm-dismissal="" className="text-center">
        {/* Round 530: the headline shakes once, the way a front office firing
            does. ResultScreen below mounts CelebrationStyles, and the rules
            are document wide once mounted, so the class is live up here. */}
        <h1 className="cm-loss-shake text-3xl md:text-5xl font-bold text-destructive font-display mb-5">SACKED!</h1>
        <ScreenLoading><SackedCareerSummary c={c} g={g} /></ScreenLoading>
        {/* Round 1343: or stop waiting for the phone. */}
        <div className="mt-4 mx-auto max-w-sm"><Suspense fallback={<div className="min-h-11" />}><CmRetireDoor c={c} retire={g.retire} onOpen={preloadFarewell} /></Suspense></div>
        {/* Round 1512 review: the level, changeable while out of work too (the brief and the help say so). */}
        <div className="mt-4 mx-auto max-w-sm text-left" data-cm-sacked-level><Suspense fallback={<div className="min-h-[11rem]" />}><DifficultyOption career={c} onDifficulty={g.setDifficulty} /></Suspense></div>
        <button onClick={g.showSlots} data-testid="cm-show-slots-sacked" className="mt-4 text-xs text-muted-foreground underline underline-offset-2 hover:text-primary transition-colors">
          Your managers
        </button>
      </div>
    );
  }

  /* ================= RETIRED ================= */
  /* Round 1343: a retired career's only screen. Its own career binding (Round 541, simEarlyReturnScope). */
  if (g.phase === 'retired' && g.career) {
    const c = g.career;
    return shell(
      <div className="text-center">
        <div ref={retiredTopRef}>
          <h1 data-cm-retired className="text-3xl md:text-5xl font-bold text-primary font-display mb-5">RETIRED</h1>
        </div>
        <ScreenLoading><ClubManagerFarewell c={c} g={g} /></ScreenLoading>
      </div>
    );
  }

  /* ================= HUB ================= */
  if (!g.career || !club) {
    return shell(<div className="text-center py-24 text-muted-foreground animate-pulse">Loading…</div>);
  }
  const c = g.career;
  /* Round 202: does a federation want him this season? Recomputed on every
     render because it depends on the record, which moves every week. */
  const nationOffer = nationOfferFor(c);
  const contact = readSaleApproach(c);
  const saleReply = contact && contact.result !== 'pending' && contact.result !== 'cancelled'
    && (contact.result === 'declined' || contact.result === 'unavailable'
      || c.incomingBids?.some(b => b.playerId === contact.playerId)) ? contact : null;
  const fx = g.nextFx;
  const objStatuses = objectiveStatuses(c);
  const cupMeeting = cupBoardMeeting(c, objStatuses);
  const cupResponse = readCupReply(c);
  // Round 74: tile summaries.
  const objBehind = objStatuses.filter(s => s.status === 'behind' || s.status === 'failed').length;
  const objDone = objStatuses.filter(s => s.status === 'done').length;
  /* Round 979: an open appeal or decision counts as unread on the tile.
     Round 1328: the count and the line come from one rule, the panel's own. */
  const inboxLine = inboxTile(c);
  /* Round 1597: the deals that run out this summer, named in the season's last weeks. */
  const dealsLine = expiringDealsLine(c);
  const lastRes = (c.resultLog ?? []).slice(-1)[0];
  const rivalName = c.boardObjectives?.find(o => o.id === 'rival')?.rivalName ?? null;
  const rivalIdx = rivalName ? g.tableRows.findIndex(r => r.club === rivalName) : -1;
  const leaguePoints = g.tableRows.find(row => row.club === c.clubName)?.pts;
  const bidsCount = (c.incomingBids ?? []).length;
  /* Round 832: null in a league with no domestic cup; every cup line below
     then says there is none rather than "Knocked out". */
  const cupName = careerLeagueOf(c).cupName;
  /* Round 1035: the cup a club of a cup league sits out (Auckland FC and the
     Australia Cup), so the cupless lines name it instead of denying it exists. */
  const cupSatOut = cupSatOutBy(c);
  const outsideLast16 = outsideCoppaField(c);
  const cupAlive = cupName !== null && c.cupRound !== 'out' && c.cupRound !== 'won';
  const uclAlive = uclProgressRank(c).alive;
  const kLeagueModel = careerLeagueOf(c).id === K_LEAGUE_2026.id;
  const j1Model = careerLeagueOf(c).id === J1_LEAGUE_2026.id;
  const cslModel = careerLeagueOf(c).id === CSL_LEAGUE_2026.id;

  /* ---- Round 74: the rival viewer takes over the whole screen ---- */
  if (card) {
    return shell(
      <div ref={panelRef}>
        <ScreenLoading>{card.k === 'club'
          ? <ClubDetailScreen clubName={card.club} career={c} onBack={() => cards?.back()} />
          : <PlayerCardScreen card={card} career={c} onBack={() => cards?.back()} />}</ScreenLoading>
      </div>
    );
  }

  return shell(
    <div ref={hubTopRef} data-cm-hub className="has-[[data-cm-hub-loading]]:min-h-svh">
      {/* Header */}
      <header className="mb-4">
        {/* Round 1328: px-12 on both sides keeps the help button's corner clear
            of the club name and the pills, and the row centred. */}
        <ClubHeading
          crest={c.customClub && c.customClub.name === c.clubName
            ? <Suspense fallback={<span aria-hidden="true" className="inline-block leading-none" style={{ width: 22, height: 26 }} />}>
                <CrestBadge crest={c.customClub.crest} size={22} />
              </Suspense>
            : <span className="w-3 h-3 rounded-full" style={{ backgroundColor: club.color }} />}
          clubName={c.clubName}
          seasonLabel={cslModel && c.season === 1 ? '2026 start' : worldSeasonLabel(c)}
          season={c.season}
          difficulty={levelFrom(c) !== 'normal' ? { id: levelFrom(c), label: DIFFICULTY_INFO[levelFrom(c)].label } : null}
          noSack={noSackFrom(c) !== null}
          midSeason={!!(c.midSeasonStart && c.season === 1)}
        />
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground flex-wrap">
          <ClubStatus
            positionLabel={!leagueStarted(c) ? 'Season not started' : `#${g.myPosition || '-'} in league`}
            stadium={c.customClub && c.customClub.name === c.clubName ? { name: c.customClub.stadium, capacity: c.customClub.capacity ? Math.round(c.customClub.capacity / 1000) : null } : null}
            budgetLabel={money(c.budget, c)}
            form={c.form}
            trophyCount={c.trophies.length > 0 ? c.trophies.length : 0}
          />
          {/* Round 928: back to the three manager slots, this career saved first. */}
          <button onClick={g.showSlots} data-testid="cm-show-slots" className="inline-flex min-h-[44px] items-center underline underline-offset-2 hover:text-primary transition-colors">
            Managers
          </button>
        </div>
        {/* Round 465: the board and the fans, on every tab, words by default
            and the number on tap. */}
        {/* Round 1328: the strip is a lazy chunk, so its slot holds the drawn
            height while it loads, and the hub does not shift when it lands:
            8px of margin over a 44px meter. flow-root keeps that margin inside
            the slot; without it the margin escaped when the strip landed and
            pushed the hub down 8px. The board's last band ("One bad week from
            the sack") wraps to two lines at 320, 390 and 1280, which makes the
            strip 60px, so the slot holds 60 then. */}
        <div className={cn('flow-root', boardMeter(c).value > 0 && boardMeter(c).value < BOARD_EDGE ? 'min-h-[60px]' : 'min-h-[52px]')}><ScreenLoading compact><MetersStrip career={c} /></ScreenLoading></div>
      </header>
      {(kLeagueModel || cslModel || j1Model) && <LeagueSeasonNotice
        league={kLeagueModel ? 'k' : cslModel ? 'csl' : 'j1'}
        leagueGames={c.calendar.filter(entry => entry.type === 'league').length}
      />}

      <ScreenLoading hub><Tabs value={g.activeTab} onValueChange={(v) => g.setActiveTab(v as HubTab)}>
        <TabsList data-cm-main-tabs="" className="grid grid-cols-5 w-full mb-4">
          <TabsTrigger value="overview" className="text-[10px] md:text-xs">Home</TabsTrigger>
          <TabsTrigger value="squad" className="text-[10px] md:text-xs">Squad</TabsTrigger>
          <TabsTrigger value="tactics" className="text-[10px] md:text-xs">Tactics</TabsTrigger>
          <TabsTrigger value="table" className="text-[10px] md:text-xs">Table</TabsTrigger>
          <TabsTrigger value="transfers" className="text-[10px] md:text-xs">Market</TabsTrigger>
        </TabsList>

        {/* -------- Overview -------- */}
        <TabsContent value="overview" className="space-y-4">
          {/* Round 157: the Match Centre takes the whole overview when open:
              facts, form, head to head, engine odds, the optional team talk,
              and both ways to play. */}
          {hubPanel === 'matchCentre' && g.facts ? (
            <div ref={panelRef}>
              <ScreenLoading><MatchCentre
                key={JSON.stringify([c.clubName, c.season, c.week, g.facts.opponent])}
                career={c}
                facts={g.facts}
                clubColor={club.color}
                tone={c.teamTalk ?? null}
                onTone={g.talk}
                talkRead={matchRead}
                talkStale={!!press && press.lastTone === c.teamTalk && press.toneRun >= 3}
                onChangeLineup={() => { setTacticsTile(null); g.setActiveTab('tactics'); }}
                onOpenCups={() => setHubPanel('cups')}
                onQuickSim={(order, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan, markingPlan, faCupBench) => {
                  setHubPanel(null); setWatchMode(false); g.quickPlay(order, flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan, markingPlan, faCupBench);
                }}
                onLive={(flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan, markingPlan, faCupBench) => {
                  setHubPanel(null); setWatchMode(true); g.play(flankPlan, phaseOrder, analystMode, defensiveCorner, dismissalPlan, fitnessBenchPlan, lateEqualizerPlan, markingPlan, faCupBench);
                }}
                onBack={() => setHubPanel(null)}
              /></ScreenLoading>
            </div>
          ) : (
          <>
          {saleReply && <button type="button" onClick={() => { setTransferSearch('sell'); g.setActiveTab('transfers'); }}
            className="block min-h-11 w-full rounded-xl border border-primary/40 bg-primary/5 p-3 text-left text-xs leading-relaxed [overflow-wrap:anywhere]">
            <span className="block font-bold text-primary">Buyer finder · {saleReply.playerName}</span>
            {saleReply.result === 'declined' ? `${saleReply.buyer} declined.`
              : saleReply.result === 'unavailable' ? `The deal with ${saleReply.buyer} fell through.`
                : saleReply.result === 'other' ? 'Another offer came in first.' : `${saleReply.buyer} made an offer.`}
            <span className="ml-1 font-bold underline">Review in Sell</span>
          </button>}
          <ScreenLoading hub><OverviewIntro
            summerBudget={!leagueStarted(c) && c.summerBudget?.club === c.clubName ? {
              ...c.summerBudget, format: n => `${currencySymbol(c)}${formatNumber(Math.round(n * 1_000_000))}`,
            } : null}
            summerContracts={!leagueStarted(c) ? c : undefined}
            retired={!leagueStarted(c) && (c.retiredLastSummer ?? []).length > 0 ? (c.retiredLastSummer ?? []).map(r => `${r.name} (${r.age}, rated ${r.rating})`).join(' · ') : null}
            freeRetired={!leagueStarted(c) && (c.freeAgentsRetired ?? []).length > 0 ? (c.freeAgentsRetired ?? []).map(r => `${r.name} (${r.age}, rated ${r.rating})`).join(' · ') : null}
            freeLeft={!leagueStarted(c) && (c.freeAgentsLeft ?? []).length > 0 ? (c.freeAgentsLeft ?? []).map(r => `${r.name} (${r.age}, rated ${r.rating})`).join(' · ') : null}
            deals={dealsLine ? { onClick: () => { g.setActiveTab('squad'); setDeskJump(n => n + 1); }, text: dealsLine.text, real: dealsLine.real } : null}
            transfer={c.transferWindow !== null ? { onClick: () => g.setActiveTab('transfers'), summer: c.transferWindow === 'summer' } : null}
            match={fx && fx.kind === 'match' ? {
              compLabel: fx.compLabel,
              neutral: fx.home === null,
              homeFirst: myClubFirst(fx.home),
              clubName: c.clubName,
              opponent: fx.opponent,
              venue: fx.home === null ? 'Neutral venue' : fx.home ? 'Home' : 'Away',
              opponentStrength: fx.oppStrength,
              xiAverage: xiAverageRating(c),
              onLive: () => { setWatchMode(true); g.play(); },
              resume: !!(c.live && c.live.week === c.week),
              onQuick: () => { setWatchMode(false); g.quickPlay(); },
              onCentre: g.facts ? () => setHubPanel('matchCentre') : null,
              shootout: (fx.competition === 'cup' || fx.competition === 'uclKo' || fx.competition === 'oneOff' || (fx.competition === 'promotion' && !c.spanishPlayoffs) || (fx.competition === 'uel' && !fx.compLabel.includes('League phase'))) ? {
                onClick: () => { setTacticsTile('shootout'); g.setActiveTab('tactics'); },
                label: (() => { const n = shootoutOrderOf(c)?.length ?? 0; return n ? `${n} of ${SHOOTOUT_MAX_ORDER} listed` : 'not set, tap to pick your takers'; })(),
              } : null,
            } : null}
            marketClose={fx?.kind === 'window' ? fx.marketClose : undefined}
            windowAction={fx && fx.kind === 'window' ? () => g.play() : null}
            seasonAction={fx && fx.kind === 'seasonOver' ? () => g.play() : null}
          /></ScreenLoading>
          {hubPanel === null && c.offseasonFriendlies?.afterSeason === c.season - 1 && (
            <Suspense fallback={null}><PreseasonFriendlyResults career={c} /></Suspense>
          )}
          {/* Round 74: the tile rule. Everything below the next match is a
              box; tapping one opens its own screen instead of one long page
              (his words: "make it smaller and with boxes and when they open
              it takes u to see something different"). */}
          {hubPanel === null && (
            <ScreenLoading hub><HubTiles rows={[
              {
                accent: objBehind > 0,
                value: objBehind > 0 ? `${objBehind} behind` : `${objDone}/${objStatuses.length} done`,
                sub: cupMeeting ? 'Reply to the board'
                  : cupResponse && !cupResponse.swing ? `Board promise · ${cupResponse.reply.results.length}/3`
                  : TIER_INFO[club.tier].label + ' patience',
                onClick: () => setHubPanel('board'),
              },
              {
                accent: inboxLine.count > 0,
                value: inboxLine.value,
                sub: inboxLine.sub,
                onClick: () => setHubPanel('inbox'),
              },
              {
                value: lastRes ? `${lastRes.res} ${lastRes.score}` : 'Season start',
                sub: fx && fx.kind === 'match' ? `Next: ${fx.opponent}` : 'See the schedule',
                onClick: () => setHubPanel('calendar'),
              },
              {
                value: leagueTileValue(leagueStarted(c) ? c.week : 0, g.myPosition, leaguePoints),
                sub: c.form.length ? `Form: ${c.form.join(' ')}` : careerLeagueOf(c).name,
                onClick: () => g.setActiveTab('table'),
              },
              {
                accent: cupAlive && !!c.cupDraw[c.cupRound as CupRound],
                value: kLeagueModel ? 'Korea Cup not played' : cupName === null ? (cupSatOut ? 'Not entered' : 'No domestic cup') : outsideLast16 ? 'Outside the last 16' : cupAlive ? 'Still alive' : c.cupRound === 'won' ? 'CUP WINNERS' : 'Knocked out',
                sub: uclAlive ? (cupName === null ? 'UCL alive' : 'UCL alive too') : (cupName ?? careerLeagueOf(c).name),
                onClick: () => setHubPanel('cups'),
              },
              {
                value: (() => {
                  const goals = c.squad.reduce((n, p) => n + p.seasonGoals, 0);
                  return `${goals} ${goals === 1 ? 'goal' : 'goals'}`;
                })(),
                sub: (() => {
                  const ts = [...c.squad].sort((a, b) => b.seasonGoals - a.seasonGoals)[0];
                  return ts && ts.seasonGoals > 0 ? `${pitchName(ts.name)}: ${ts.seasonGoals}` : 'Goals, assists, ratings';
                })(),
                onClick: () => setHubPanel('stats'),
              },
              {
                value: (() => {
                  /* Round 1328: what the kitty is on course to do this season
                     (the result plus the running costs the board covers), by
                     Round 1326's rule for the Finances desk, not the red loss
                     the board never asks the kitty to pay. It is the desk's
                     projection (no more deals, only the cup ties drawn), so
                     the line says so. */
                  const k = kittyChange(projectFinances(c)).projected;
                  return `${k < 0 ? '-' : '+'}${money(Math.abs(k), c)}`;
                })(),
                onClick: () => setHubPanel('finance'),
              },
              {
                value: (() => {
                  const f = facilitiesOf(c);
                  return `Level ${FACILITY_IDS.map(id => f[id]).join(' · ')}`;
                })(),
                onClick: () => setHubPanel('facilities'),
              },
              {
                accent: !!staffOf(c).poach,
                value: (() => {
                  const st = staffOf(c);
                  if (st.poach) return `📞 ${st.poach.club} calling`;
                  const empty = STAFF_POST_IDS.filter(p => !st[p]);
                  return empty.length ? `${empty.length} post${empty.length === 1 ? '' : 's'} open` : `Level ${STAFF_POST_IDS.map(p => st[p]?.level ?? 0).join(' · ')}`;
                })(),
                sub: (() => {
                  const st = staffOf(c);
                  if (st.poach) return `They want your ${STAFF_POST_INFO[st.poach.postId].short.toLowerCase()} man`;
                  const empty = STAFF_POST_IDS.filter(p => !st[p]);
                  if (empty.length > 2) return 'Hire them on the staff desk';
                  return empty.length ? `Nobody on ${empty.map(p => STAFF_POST_INFO[p].short.toLowerCase()).join(', ')}` : 'Attack, defence, keepers, scouts';
                })(),
                onClick: () => setHubPanel('staff'),
              },
              {
                accent: pointsFree(xpOf(c)) > 0,
                value: (() => {
                  const free = pointsFree(xpOf(c));
                  return free > 0 ? `${free} point${free === 1 ? '' : 's'} to spend` : `Level ${levelFor(xpOf(c).xp)}`;
                })(),
                sub: (() => {
                  const level = levelFor(xpOf(c).xp);
                  if (pointsFree(xpOf(c)) > 0) return `Level ${level} · seven trees open`;
                  return level >= MAX_LEVEL ? 'Every tree filled' : 'Seven skill trees to grow';
                })(),
                onClick: () => setHubPanel('xp'),
              },
              {
                value: (() => {
                  const o = startOptionsOf(c);
                  /* Round 1501: a career off Medium shows its level here, never the haggle's Normal, and
                     after it the haggle's word whenever that is not the default, so no setting hides. */
                  const lv = levelFrom(c);
                  const haggle = STRICTNESS_INFO[o.strictness]?.label ?? 'Normal';
                  if (lv === 'normal') return `${CURRENCIES[o.currency].symbol} · ${haggle}`;
                  return `${CURRENCIES[o.currency].symbol} · ${DIFFICULTY_INFO[lv].label}${o.strictness !== STRICTNESS_DEFAULT ? ` · ${haggle}` : ''}`;
                })(),
                sub: (() => {
                  const o = startOptionsOf(c);
                  if (c.sandbox) return 'Sandbox on · Unranked';
                  return o.nationJobs ? 'Currency, haggling, sandbox' : 'International job off · Sandbox';
                })(),
                onClick: () => setHubPanel('options'),
              },
              (() => {
                const slot = g.pointsSlot();
                const held = slot === null ? [] : readPointsIndex(slot)?.points ?? [];
                return (
                  {
                value: held.length ? `${held.length} of ${POINTS_CAP} made` : 'None yet',
                sub: held.length ? held[held.length - 1].name : 'Go back after a mistake',
                onClick: () => setHubPanel('points'),
              }
                );
              })(),
              {
                accent: !!c.approach || !!nationOffer || c.jobHunt?.open?.status === 'accepted',
                value: c.jobHunt?.open?.status === 'accepted' ? '✅ A club said yes' : c.approach ? '📞 A club is calling'
                  : nationOffer?.source === 'application' ? '🌐 National team offer' : nationOffer ? '🌐 Your country is calling' : recordLine(c.careerStats),
                sub: c.jobHunt?.open?.status === 'accepted'
                  ? `${c.jobHunt.open.club}: now or in the summer`
                  : c.approach
                  ? `${c.approach.club} want you`
                  : nationOffer
                    ? nationOffer.source === 'application' ? `${nationOffer.nation} accepted your application` : `${nationOffer.nation} want you for the summer`
                    : c.nationJob
                      ? `${c.nationJob.nation} manager · ${recordLine(c.careerStats)}`
                      : c.careerStats.played > 0 ? `${Math.round((c.careerStats.wins / c.careerStats.played) * 100)}% win rate` : 'New in the job',
                onClick: () => setHubPanel('manager'),
              },
              {
                accent: unavailable.length > 0,
                ...treatmentTile(unavailable),
                onClick: () => setHubPanel('treatment'),
              },
              {
                value: rivalName ?? 'Scout clubs',
                sub: rivalName && rivalIdx >= 0 ? `They sit #${rivalIdx + 1}` : 'Tap any club in the table',
                onClick: rivalName ? () => setClubView(rivalName) : () => g.setActiveTab('table'),
              },
              {
                accent: !!press?.pending,
                value: pressHeadline(c),
                sub: press?.pending ? 'One question, one tap' : `${press?.answered ?? 0} fronted up this career`,
                onClick: () => setHubPanel('press'),
              },
              {
                accent: wantAway.length > 0 || letDown.length > 2,
                value: wantAway.length > 0
                  ? `${wantAway.length} want${wantAway.length === 1 ? 's' : ''} out`
                  : letDown.length > 0 ? `${letDown.length} unhappy` : 'Word kept',
                sub: wantAway[0] ? wantAway[0].name : letDown[0] ? letDown[0].name : 'Set everyone a role',
                onClick: () => setHubPanel('roles'),
              },
              {
                accent: !!familyOffer || prospectCount > 0,
                value: familyOffer ? 'Academy request' : prospectCount > 0 ? `${prospectCount} on the books` : 'Nobody yet',
                sub: familyOffer ? `${familyOffer.kid.name} wants a place` : academy ? `Recruitment ${academy.recruitment}/20 · ${academy.scouts.length} scouting` : 'Build a youth setup',
                onClick: () => setHubPanel('academy'),
              },
              {
                value: trainingLabel,
                sub: growingCount > 0 ? `${growingCount} player${growingCount === 1 ? '' : 's'} still improving` : 'Nobody left to develop',
                onClick: () => setHubPanel('training'),
              },
              {
                accent: c.transferWindow !== null,
                value: c.transferWindow !== null ? 'Window OPEN' : 'Window shut',
                sub: bidsCount > 0 ? `${bidsCount} bid${bidsCount > 1 ? 's' : ''} for your players` : 'Latest transfers inside',
                onClick: () => g.setActiveTab('transfers'),
              },
              c.trophies.length > 0 ? {
                value: `${c.trophies.length} troph${c.trophies.length > 1 ? 'ies' : 'y'}`,
                sub: cabinetTrophyLabel(c.history, c.trophies[c.trophies.length - 1]),
                onClick: () => setHubPanel('trophies'),
              } : null,
            ]} /></ScreenLoading>
          )}

          {/* Round 74: drill-in screens, one per box. */}
          {hubPanel !== null && (
            <div ref={panelRef} className="space-y-3">
              <button
                onClick={() => setHubPanel(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Club home
              </button>

              {hubPanel === 'board' && objStatuses.length > 0 && (
                <ScreenLoading><ClubManagerBoardPanel club={club} objStatuses={objStatuses} career={c} commit={g.commitClubAction} /></ScreenLoading>
              )}

              {/* Round 783: the job hunt's status, readable here as well as on
                  the Manager panel, because the inbox is where the answer lands. */}
              {hubPanel === 'inbox' && (c.jobHunt?.open || c.jobHunt?.summerMove) && (
                <div data-job-hunt-status className="bg-card border border-gold/40 rounded-xl p-3 text-xs text-foreground">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">📨 Job hunt</div>
                  {c.jobHunt?.summerMove
                    ? <p>Agreed: you take over at <span className="font-bold">{c.jobHunt.summerMove.club}</span> when the season ends.</p>
                    : c.jobHunt?.open?.status === 'accepted'
                      ? <p><span className="font-bold">{c.jobHunt.open.club}</span> said yes. Answer them from the message below or the Manager panel: join now, or in the summer.</p>
                      : <p>Application in at <span className="font-bold">{c.jobHunt?.open?.club}</span>. They answer within about {c.jobHunt?.open?.matchesLeft ?? 0} more match day{(c.jobHunt?.open?.matchesLeft ?? 0) === 1 ? '' : 's'}.</p>}
                  <button
                    onClick={() => setHubPanel('manager')}
                    className="mt-2 text-[11px] font-bold text-primary hover:underline"
                  >
                    Open the Manager panel
                  </button>
                </div>
              )}
              {hubPanel === 'inbox' && <ScreenLoading><InboxCard career={c} onAnswer={g.answer} /></ScreenLoading>}
              {hubPanel === 'inbox' && (c.inbox ?? []).length === 0 && deskOf(c).length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">Nobody has texted you yet. Play some matches, the drama finds you.</p>
              )}

              {/* Round 158: the season as a real month calendar, with training
                  cones, window markers and the long fast forward. Round 466:
                  any day can be tapped and simmed to, through the same loop
                  the fast forwards use. */}
              {hubPanel === 'calendar' && (
                <ScreenLoading><CalendarScreen career={c} onSimTo={g.simToWeek} onSetTraining={g.setTraining}
                  onSetMidweekRecovery={enabled => g.setMidweekRecovery(c, enabled)} /></ScreenLoading>
              )}

              {hubPanel === 'academy' && (
                <ScreenLoading><AcademyScreen
                  career={c}
                  onCommit={g.commitClubAction}
                  onUpgrade={g.upgradeFacility}
                  onHire={g.sendScout}
                  onRecall={g.callScoutHome}
                  onPromote={g.promote}
                  onRelease={g.release}
                /><AcademyMentoringCard career={c} onStart={(graduate, mentor) => g.commitClubAction(current => startMentoring(current, c.clubName, c.season, graduate, mentor))} />
                  <YouthTeamPanel career={c} onFound={g.openYouthTeam} onEnter={g.fundYouthTeam} onRotate={g.rotateYouth} onSecondPlace={(club, season, id) => g.commitClubAction(c => fundSecondYouthPlace(c, club, season, id))} /></ScreenLoading>
              )}

              {hubPanel === 'training' && (
                <ScreenLoading><TrainingScreen career={c} onSetPlan={g.setTraining} onRetrain={g.retrain} onStopRetrain={g.stopRetrain}
                  onSetMidweekRecovery={enabled => g.setMidweekRecovery(c, enabled)}
                  cornerActions={{ onBook: g.bookCornerTraining, onCancel: g.cancelCornerTraining,
                    onChooseTaker: () => { setTacticsTile('setpieces'); g.setActiveTab('tactics'); } }} /></ScreenLoading>
              )}

              {hubPanel === 'roles' && <ScreenLoading><RolesScreen career={c} onSetRole={g.setRole}
                onOfferAgreement={g.offerAgreement} onReviseAgreement={g.reviseAgreement} /></ScreenLoading>}

              {hubPanel === 'press' && (
                <ScreenLoading><PressScreen career={c} onAnswer={g.sayIt} onDuck={g.sendAssistant} /></ScreenLoading>
              )}

              {hubPanel === 'treatment' && (
                <ScreenLoading><ClubManagerTreatmentPanel career={c} unavailable={unavailable} onCommit={g.commitClubAction} /></ScreenLoading>
              )}

              {/* Round 1503: two tiles, the domestic cup and the Champions League, each opening a view of its own
                  (WorldCompScreen.tsx, lazy). The cards this panel has always mounted are handed in, in its old
                  order: the cup summary, the cup bracket, the Champions League heading, the groups and the bracket
                  (scripts/simClubManagerEraMidSeason.mjs section 6 reads that order). Round 312: two clearly
                  separated competitions. Round 832: a league with no domestic cup says so, once, and shows no
                  bracket. */}
              {hubPanel === 'cups' && (
                <ScreenLoading><CupsPanel
                  career={c}
                  onCommit={g.commitClubAction}
                  onClubClick={setClubView}
                  cupTitle={kLeagueModel ? 'Korea Cup' : 'Domestic cup'}
                  cupValue={kLeagueModel || j1Model || cslModel ? 'Not played' : cupName ?? cupSatOut ?? 'No domestic cup'}
                  cupSub={kLeagueModel || j1Model || cslModel ? 'League-only model' : cupName === null ? (cupSatOut ? 'Not entered' : undefined) : outsideLast16 ? 'Outside the last 16' : cupAlive ? `Still alive. Next up: ${c.cupDraw[c.cupRound as CupRound] ?? 'to be drawn'}` : c.cupRound === 'won' ? 'Cup winners' : 'Knocked out'}
                  cupLine={kLeagueModel ? <KLeagueCupNotice /> : undefined}
                  /* Round 102 built this bracket; Round 312 mounted it. */
                  cupBracket={cupName === null ? undefined : <CupBracketCard career={c} onClubClick={setClubView} />}
                  uclHeading={<div className="text-xs text-muted-foreground uppercase tracking-wider">⭐ Champions League</div>}
                  /* Round 163: every group in the draw; Round 95: the knockouts as a real bracket. In the
                     Champions League view for the club in it (the club watching reads clubManagerWorldView.ts). */
                  groupsCard={<UclGroupsCard career={c} onClubClick={setClubView} />}
                  bracketCard={<UclBracketCard career={c} onClubClick={setClubView} />}
                /></ScreenLoading>
              )}

              {/* Round 171: the finance desk, his CM-8. Round 200: the sponsor.
                  Round 467: the projection, food prices, the push and the bad
                  brand, all in FinancesScreen. */}
              {hubPanel === 'finance' && (
                <ScreenLoading><FinancesScreen
                  career={c}
                  onCommit={g.commitClubAction}
                  onTickets={g.setTickets}
                  onConcessions={g.setConcessions}
                  onBuyWageRoom={g.addWageRoom}
                  onSponsor={g.takeSponsor}
                  onPush={g.pushSponsorOffer}
                /><SecondClubPanel career={c} onCommit={g.commitClubAction} /></ScreenLoading>
              )}

              {/* Round 467: the facilities desk. The ground card that lived on
                  the finance desk is the stadium level here now. */}
              {hubPanel === 'facilities' && <ScreenLoading><FacilitiesScreen career={c} onUpgrade={g.buyFacility} /></ScreenLoading>}

              {/* Round 471: the staff desk. Four generated men, the rival on
                  the phone, and the promotion out of the academy. */}
              {hubPanel === 'staff' && (
                <ScreenLoading><StaffScreen
                  career={c}
                  onHire={g.appointStaff}
                  onSack={g.payOffStaff}
                  onMatch={g.matchStaff}
                  onLetGo={g.letStaffGo}
                /></ScreenLoading>
              )}
              {hubPanel === 'stats' && <ScreenLoading><StatsScreen career={c} /></ScreenLoading>}

              {/* Round 513: the manager's own trees, spec section 28. */}
              {hubPanel === 'xp' && <ScreenLoading><XpScreen career={c} onSpendPoint={g.spendPoint} /></ScreenLoading>}

              {/* Round 514: his three start options. */}
              {hubPanel === 'options' && (
                <ScreenLoading><StartOptionsScreen
                  career={c}
                  onCurrency={g.setCurrency}
                  onNationJobs={g.setNationJobs}
                  onStrictness={g.setStrictness}
                  onNoSack={g.turnOnNoSack}
                  onDifficulty={g.setDifficulty}
                  onSandbox={g.applySandboxEdit}
                /></ScreenLoading>
              )}

              {hubPanel === 'points' && (() => {
                const slot = g.pointsSlot();
                return slot === null
                  ? <p className="text-sm text-muted-foreground">Reload the page to use your save points.</p>
                  : <ScreenLoading><SavePointsScreen career={c} slot={slot} allowCheckpointRestore={!g.saveFailed && !g.saveMoved} /></ScreenLoading>;
              })()}

              {hubPanel === 'trophies' && (
                <div className="bg-card border border-border rounded-xl p-3">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Trophy cabinet</div>
                  {c.trophies.length === 0 && <p className="text-xs text-muted-foreground">Empty. For now.</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {c.trophies.map((t, i) => (
                      <span key={i} className="text-[10px] bg-gold/10 border border-gold/30 text-gold rounded-full px-2 py-1 font-semibold">
                        {t.emoji} {cabinetTrophyLabel(c.history, t)} · S{t.season}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {hubPanel === 'manager' && (
                <ScreenLoading><ClubManagerCareerPanel c={c} g={g} nationOffer={nationOffer} onRetireOpen={preloadFarewell} /></ScreenLoading>
              )}
            </div>
          )}
          </>
          )}
        </TabsContent>

        {/* -------- Squad -------- */}
        <TabsContent value="squad">
          <div className="space-y-3">
            <button type="button" className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:border-primary"
              onClick={() => setDeskJump(n => n + 1)}>Contracts · Renew or extend a deal</button>
            {isHistoricEra(c.eraId) && <ScreenLoading><HistoricalArrivals career={c} onCommit={g.commitClubAction}
              jump={arrivalsJump} served={arrivalsServed}
              onSearch={query => { setTransferSearch({ mode: 'buy', query }); g.setActiveTab('transfers'); }} /></ScreenLoading>}
            {c.premierLeagueReserves && <ScreenLoading><PremierLeagueReserves career={c} onCommit={g.commitClubAction} /></ScreenLoading>}
            <ScreenLoading><SquadScreen market={g.market}
              onReviewArrivals={reviewArrivals}
              onSearchTransfers={target => { setTransferSearch(target); g.setActiveTab('transfers'); }}
              squad={c.squad} xiIds={c.xiIds} eraId={c.eraId} captainId={c.setPieces?.captain ?? null} career={c} onShirtNumber={g.setShirtNumber} /></ScreenLoading>
            {/* Round 193: the contracts desk, built in Round 105 and never
               mounted until now, so renewals were unreachable for 88 rounds.
               Plain renewal or the cheaper clause deal, and every clause you
               have granted stays in view with its bargain warning. */}
            <ScreenLoading><DeskInView jump={deskJump} served={deskServed}><ContractsCard career={c} onRelease={g.terminate} onSignFreeAgent={g.signFree} onRenew={g.renew} onRenewWithClause={g.renewWithClause} onCommit={g.commitClubAction} /></DeskInView></ScreenLoading>
          </div>
        </TabsContent>

        {/* -------- Tactics -------- */}
        <TabsContent value="tactics">
          <ScreenLoading><TacticsScreen
            career={c}
            onFormation={g.setFormationIndex}
            onCustomShape={g.setCustomShape}
            onMentality={g.setMentality}
            onInstructions={g.setTeamInstructions}
            theirOpponent={g.facts?.opponent ?? null}
            onSlot={g.setXiSlot}
            onSwap={g.swapXiSlots}
            onRestoreLineup={(expected, xiIds) => g.commitClubAction(current =>
              current === expected && !current.live ? { ...current, xiIds } : null)}
            onAutoPick={g.autoPick}
            onDuty={g.setSlotDuty}
            onSetPiece={g.assignSetPiece}
            onKickOrder={g.assignKickOrder}
            onAutoSetPieces={g.autoPickSetPieces}
            onShootoutOrder={g.setShootoutOrder}
            onSaveMatchPlan={g.saveMatchPlan}
            onRenameMatchPlan={g.renameMatchPlan}
            onApplyMatchPlan={g.applyMatchPlan}
            onDeleteMatchPlan={g.deleteMatchPlan}
            onHalftimePlan={plan => g.commitClubAction(current => setHalftimePlan(current, plan))}
            openTileRequest={tacticsTile}
            onOpenTileRequestDone={() => setTacticsTile(null)}
          /></ScreenLoading>
        </TabsContent>

        {/* -------- Table -------- */}
        <TabsContent value="table">
          {/* Round 95: every league in the world, not just mine. */}
          <ScreenLoading><WorldTablesCard career={c} myRows={g.tableRows} onClubClick={setClubView} /></ScreenLoading>
        </TabsContent>

        {/* -------- Transfers -------- */}
        <TabsContent value="transfers">
          <ScreenLoading><TransferScreen
            career={c}
            market={g.market}
            initialSearch={transferSearch === 'sell' ? null : transferSearch}
            initialSell={transferSearch === 'sell'}
            onReviewArrivals={reviewArrivals}
            onSignFreeAgent={g.signFree}
            onNegotiate={g.negotiate}
            onOffer={g.offer}
            onWalk={g.walk}
            onDismissNegotiation={g.dismissNegotiation}
            onClause={g.clause}
            onLoan={g.loan}
            onAcceptBid={g.acceptIncomingBid}
            onStartBuybackNegotiation={g.negotiateBuyback}
            onRejectBid={g.rejectIncomingBid}
            onSetStatus={g.setStatus}
            onCommitSale={g.commitClubAction}
            onLoanOut={g.loanOut}
            onCommitLoanPlan={g.commitLoanPlan}
            onCommitRecruitment={g.commitRecruitment}
            onProposeTerms={g.proposeTerms}
            onBuyLoanee={g.buyLoanee}
            onExtendLoan={g.extendLoan}
            onEndLoanEarly={g.endLoanEarly}
            onRecallLoanee={g.recallLoanee}
            deskNote={g.deskNote}
            onClearNote={g.clearDeskNote}
          /></ScreenLoading>
        </TabsContent>
      </Tabs></ScreenLoading>
    </div>
  );
};

/* Round 1601: the page always mounts the stack of cards, so the two page tests that import this get it too. */
export function ClubManagerContents({ initialEra, requestedSlot }: { initialEra?: string | null; requestedSlot?: ClubManagerSlotRequest }) {
  return <CmCardsProvider><ClubManager initialEra={initialEra} requestedSlot={requestedSlot} /></CmCardsProvider>;
}

export default function ClubManagerWithCards() {
  return <ClubManagerFrame catalogue={<ClubManagerClubList />}><ClubManagerContents /></ClubManagerFrame>;
}
