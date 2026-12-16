import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NbaRotationPanel } from './NbaRotationPanel';
import { nbaSetRotationSlot, nbaAutoRotation } from '@/lib/nbaRotation';
import { DraftNightCard } from '@/components/front-office-shared/DraftNightCard';
import { DraftProspectPositionFilter } from '@/components/front-office-shared/DraftProspectPositionFilter';
import { buildDraftNight } from '@/lib/draftNight';
import type { DraftNight } from '@/lib/draftNight';
import { Briefcase, Crown, RotateCcw, ShieldHalf } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import { NBA_TEAMS, NBA_TEAM_MAP } from '@/data/conquestDataNba';
import {
  initNbaLeague, simRound, nbaStandings, runNbaPlayoffs, nbaOffseason,
  nbaDraftClass, nbaProspectToPlayer, nbaStrength, nbaCapUsed, nbaCapRoom,
  nbaRelease, nbaSign, nbaTrade, nbaTradeValue, EAST,
  NBA_ROUNDS,
  nbaRestCandidates, nbaRestPlan, nbaRestPreview, readNbaRestReceipt, setNbaRestPlan, type NbaRestReceipt,
  type NbaLeague, type NbaGmPlayer, type NbaProspect, type NbaDraftSigner, type SeriesResult, nbaExecuteTalksTrade,
  ensureNbaLeagueIds, NBA_ROSTER_MIN, NBA_ROSTER_MAX,
  /* Round 722: the luxury tax, the aprons and the fourteen man tip off floor. */
  nbaTipOff, nbaTipOffRefusal, nbaAssessTax, nbaTaxView, nbaApronNote, NBA_TIPOFF_MIN, nbaTipOffPayroll, nbaTaxBill,
  /* Round 824: new deals are priced in the money of the season they start in. */
  nbaMinContract, nbaDraftSigning, nbaDraftCapital, nbaConsumeDraftPick, nbaAiDraftPicks,
} from '@/lib/nbaFrontOffice';
import { appendFoRoundHistory, foCompletedRounds, foRatingChanges, readFoRoundHistory, readFoRoundInjuryReceipt,
  type FoRoundHistory, type FoRoundInjuryReceipt } from '@/lib/foRoundHistory';
import { FoRoundResults } from '@/components/front-office-shared/FoRoundResults';
import { FoRoundWindow } from '@/components/front-office-shared/FoRoundWindow';
import { createFoRegularCalendar, foRegularRoundWindow, readFoRegularCalendar } from '@/lib/foRegularCalendar';
import { shortDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import { archiveNbaFoRounds, readNbaFoRoundArchive } from '@/lib/nbaFoRoundArchive';
import { appendNbaEarnedDraftArchive, appendNbaOrdinaryDraftArchive, readNbaEarnedDraftArchive, readNbaOrdinaryDraftArchive,
  type NbaOrdinaryPickReceipt } from '@/lib/nbaFoDraftArchive';
import { FoCapPanel } from '@/components/front-office-shared/FoCapPanel';
import { FoAwardBadge } from '@/components/front-office-shared/FoAwardBadge';
/* Round 824: the season's lines and awards, engine in nbaSeasonStats.ts, box shared. */
import {
  nbaCleanAwardHistory, nbaCleanStats, nbaCloseSeasonStats, nbaLeaders, nbaTeamLines, NBA_AWARD_LABEL, NBA_AWARD_RULE,
  type NbaAwardKey, type NbaAwardPick, type NbaSeasonAwards,
} from '@/lib/nbaSeasonStats';
import { FoSeasonStatsCard, type FoStatsAward } from '@/components/front-office-shared/FoSeasonStatsCard';
/* Round 631: waiving a man costs dead money and he cannot come back this season. */
import { deadMoneyFor, deadCapUsed, signRefusal, cutRefusal, rosterFullRefusal, tradeRefusal } from '@/lib/frontOfficeCuts';
/* Round 531: the cap on screen says which day its figure was read. */
import { capNote } from '@/lib/leagueCaps';
import { leagueNames } from '@/lib/foNames';
import { findTrades, type FinderFilters, type FinderOffer } from '@/lib/tradeFinder';
import { TradeFinderFilters, TradeFinderOfferDetails } from '@/components/front-office-shared/TradeFinderFilters';
/* Round 190: true negotiations, shared engine and shared card. The direct
   propose is a phone call now, not a coin flip. */
import { openTalks, standFirm, type TalksState } from '@/lib/foTradeTalks';
import { TradeTalksCard } from '@/components/front-office-shared/TradeTalksCard';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { recordActivity } from '@/lib/completions';
import { cn } from '@/lib/utils';
// Round 180: the owner upstairs, shared engine and card.
import {
  buildOwnerMandate, strengthRank, mandatePace, gradeSeason, applyMandateResult,
  firedLine, seriesPostseason, FO_TRUST_START, ownerTaxReaction, type OwnerMandate, type FoSportWords,
} from '@/lib/foOwnerMandate';
import OwnerMandateCard from '@/components/front-office-shared/OwnerMandateCard';
/* Round 187: the verdict curtain. stageVerdict decides the presentation
   facts (confetti only for the champion GM, fired kills it outright) so
   the rule lives in the harnessed engine, not in this JSX. */
import { stageVerdict } from '@/lib/usCareerReveal';
/* Round 192: the GM faces the room. Shared engine and card; answers move
   trust and can tilt next season's mandate one tier. */
import { buildGmPresser, applyGmPressChoice, type GmPresser } from '@/lib/foGmPress';
import { GmPressCard } from '@/components/front-office-shared/GmPressCard';
import { ConfettiBurst, CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
/* Round 204: the hub is boxes now, the same boxes Club Manager has had
   since Round 74. What each box says lives in the engine, not here. */
import { foHubTiles, type FoHubFacts, type FoPanelKey } from '@/lib/foHub';
import { FoHubTiles, FoPanelHeader } from '@/components/front-office-shared/FoHubTiles';
/* Round 1018: the GM desk (staff, the re-sign desk, the pick ledger, packages
   and the deadline). One optional `gm` field on the save; absent, the board
   plays exactly as it did until the GM opens a desk box. */
import { GmDeskMount } from '@/components/front-office-shared/GmDeskMount';
import { type GmDesk, gmPanelFor, readGmDesk, withGmBlock } from '@/lib/gmDesk';
import { gmStaffLevel } from '@/lib/gmStaff';
import { holdPendingSave } from '@/lib/safeStorage';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { isSimulationWorldId, newSimulationWorldId } from '@/lib/simulationWorldId';
import { isSavedFrontOfficePostseason } from '@/lib/frontOfficeSave';
import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import SaveMovedNotice from '@/components/SaveMovedNotice';
import {
  nbaDeadlineRefusal, nbaDeskAfterRound, nbaDeskEdges, nbaDeskOffseason, nbaDeskRoundOptions, nbaMirrorPickMove,
  nbaMirrorPickRefusal, nbaNoteArrivals, nbaPicksOf, nbaScoutRead, nbaSignDraftee, nbaStaffOf, nbaTradeWindow, openNbaDesk, syncNbaPicks, NBA_DESK_KEYS,
  nbaGamePickRules,
} from '@/lib/nbaGmDesk';
/* Round 1540: the earned draft night, through its library, the shared screen and the shared glue. With the desk
   on and the playoff field on hand, every club picks where its record put it, and the old draft below runs for
   every other save exactly as before. */
import {
  draftRulesFor, nbaDraftByStaff, nbaDraftChances, nbaDraftContinue, nbaDraftHeading, nbaDraftHelp, nbaDraftNightOf,
  nbaDraftPick, nbaDraftTileLabel, nbaEarnedDraftClass, openNbaDraftNight, slotsLeftFor, type NbaDraftPress,
} from '@/lib/nbaEarnedDraft';
import { GmEarnedDraftScreen } from '@/components/front-office-shared/GmEarnedDraftScreen';
import { useGmEarnedDraft } from '@/components/front-office-shared/useGmEarnedDraft';
import { NBA_DESK_PANELS, NBA_RECAP_PANELS, type NbaDeskFacts } from '@/components/nba-front-office/NbaGmDesk';
import { NbaEarnedDraftHistory } from './NbaEarnedDraftHistory';
import { NbaOrdinaryDraftHistory } from './NbaOrdinaryDraftHistory';

/* Round 180: 'fired' is new. Zero trust upstairs ends the save. */
type Phase = 'pick' | 'hub' | 'draft' | 'recap' | 'fired';
type Tab = 'team' | 'market' | 'trade' | 'round' | 'standings';

const SAVE_KEY = 'nba-front-office-save-v1';
const SAVE_LOCK = localCareerSaveLockName(SAVE_KEY);
/* Round 631: what the market and the trade screen say about a man you let go this season. */
const CUT_SAID = 'You waived him this season.';

const NBA_WORDS: FoSportWords = { title: 'the Finals', playoffs: 'the playoffs', round: 'a series', games: 80 };

/* Round 824: what the close screen and the history say about the season's
   lines. The rosters carry real names, so every one of them says it is this
   save's sim season. */
const SIM_NOTE = "Sim season: every line and award here comes from this save's games, not real NBA stats.";
function openingEvidence(p: NbaGmPlayer) {
  const e = p.openingRatingEvidence;
  return e && e.modelVersion === 'nba894-review-v0.4' && Number.isInteger(e.openingOvr)
    && e.openingOvr >= 0 && e.openingOvr <= 99 && e.partial === true
    && ['box-score-proxy', 'prior-only', 'unmeasured-prior'].includes(e.basis) ? e : null;
}
function ratingNote(p: NbaGmPlayer) {
  if (!p.openingRatingEvidence) return null;
  const e = openingEvidence(p);
  const basis = e?.basis === 'box-score-proxy' ? 'retained-season box scores'
    : e?.basis === 'prior-only' ? 'prior season only, reduced confidence' : 'unmeasured game prior';
  return <span data-rating-evidence className="block text-[10px] text-muted-foreground">
    {e ? `Opening estimate ${e.openingOvr}: ${basis}. Limited defense and role evidence.` : 'Opening rating evidence unavailable.'}
  </span>;
}
function ratingMarker(p: NbaGmPlayer) {
  return openingEvidence(p) ? <span data-rating-partial title="Limited opening evidence" className="ml-0.5 text-[9px] text-muted-foreground">e</span> : null;
}
const AWARD_ORDER: NbaAwardKey[] = ['mvp', 'allLeague', 'roy', 'dpoy', 'sixth'];
const unreadableAwardHistory = 'Some saved award details could not be read.';
const awardDetail = (k: NbaAwardKey, m: NbaAwardPick): string => k === 'dpoy'
  ? `${m.spg} stl, ${m.bpg} blk, ${m.rpg} reb a game`
  : `${m.ppg} pts, ${m.rpg} reb, ${m.apg} ast a game`;
function awardRows(a: NbaSeasonAwards, myTeam: string): FoStatsAward[] {
  return AWARD_ORDER.map(k => {
    const men = k === 'allLeague' ? a.allLeague : a[k] ? [a[k]!] : [];
    return {
      label: NBA_AWARD_LABEL[k],
      rule: NBA_AWARD_RULE[k],
      winners: men.map(m => ({ id: m.id, name: m.name, team: m.team, detail: awardDetail(k, m), mine: m.team === myTeam })),
    };
  });
}

/* Round 722: the tax at season close, drawn on the recap beside the results.
   Optional on the postseason so a save written before the round draws without it. */
type TaxClose = {
  bill: number; payroll: number; line: number; over: number; repeater: boolean;
  trustDelta: number; payers: number; biggest: { team: string; bill: number } | null;
};
type Postseason = { series: SeriesResult[]; champion: string; gradeLine: string | null; tax?: TaxClose | null };
type LastRound = { team: string; season: number; round: number; wins: number; losses: number; notes: string[];
  rest?: NbaRestReceipt; injuryReport?: FoRoundInjuryReceipt };

function lastNbaDateAdvanceRound(league: NbaLeague, team: string, desk: GmDesk | null): number {
  if (!desk) return NBA_ROUNDS - 1;
  if (nbaStaffOf(desk, league, team).block.poach) return league.round;
  const market = nbaTradeWindow(league);
  return market.open ? market.deadlineAfter : NBA_ROUNDS - 1;
}

function classicDraftScope(league: NbaLeague, world: string | undefined) {
  return league.draftRngVersion === 1 && world ? `nba-draft-v1-${world}-${league.season + 1}` : undefined;
}

function classicDraftClassSource(scope: string | undefined, kind: string) {
  if (!scope) return { rng: Math.random, mint: undefined };
  let next = 0;
  const classKey = `${scope}-${kind}`;
  return { rng: keyedRng(classKey), mint: () => `${classKey}-${++next}` };
}

function classicDraftSigner(scope: string | undefined): NbaDraftSigner | undefined {
  if (scope) return (prospect, signing) => nbaProspectToPlayer(prospect,
    keyedRng(JSON.stringify([scope, 'sign', prospect.id])), signing, `nba-rookie-${prospect.id}`);
}

function readLastRound(value: unknown, league: NbaLeague, team: string): LastRound | null {
  if (!value || typeof value !== 'object') return null;
  const result = value as Partial<LastRound>;
  const club = league.teams[team];
  const finished = league.champions.some(row => row.season === league.season);
  if (!club || result.team !== team || result.season !== league.season || typeof result.round !== 'number'
    || result.round < 1 || result.round !== league.round - (finished ? 0 : 1)
    || typeof result.wins !== 'number' || !Number.isInteger(result.wins) || result.wins < 0 || result.wins > club.wins
    || typeof result.losses !== 'number' || !Number.isInteger(result.losses) || result.losses < 0 || result.losses > club.losses
    || !Array.isArray(result.notes) || result.notes.length > 4
    || result.notes.some(line => typeof line !== 'string' || line.length > 640)) return null;
  const rest = readNbaRestReceipt(result.rest);
  const injuryReport = readFoRoundInjuryReceipt(result.injuryReport, 'nba');
  return { team, season: league.season, round: result.round, wins: result.wins, losses: result.losses, notes: result.notes,
    ...(rest ? { rest } : {}), ...(injuryReport ? { injuryReport } : {}) };
}

function restReports(rest: NbaRestReceipt | undefined): string[] {
  if (!rest) return [];
  if ('unavailable' in rest) return ['The saved rest choice was unavailable. The usual rotation played.'];
  const reports = [`${rest.player} rested this round. The usual rotation resumes next round.`];
  if (rest.lineup) {
    const { cover, usualStrength, restingStrength } = rest.lineup;
    reports.push(`${cover ? `${cover} moved into the starting five.` : 'No available player moved into the starting five.'} Team strength ${usualStrength.toFixed(2)} usual · ${restingStrength.toFixed(2)} with rest.`);
  }
  return reports;
}

function roundHeadlines(result: LastRound): string[] {
  return [`Round ${result.round}: you went ${result.wins}-${result.losses}.`, ...restReports(result.rest), ...result.notes];
}

interface SaveShape {
  worldId?: string;
  league: NbaLeague; myTeam: string; phase: Phase; titles: number; seasonsPlayed: number;
  draftClass: NbaProspect[] | null; picksLeft: number; draftAiBatchesLeft?: number;
  /* Round 180. Optional so pre-180 saves keep loading; repaired on load. */
  mandate?: OwnerMandate | null; trust?: number; fired?: boolean;
  /* Round 192. The presser itself is transient (a reload ends the scrum,
     same rule as trade talks), but an ANSWERED tilt and the season's
     headline deal survive, so the next mandate honors what was said. */
  pressTilt?: -1 | 0 | 1; seasonTradeLine?: string | null;
  /* Round 431. Present on a save written from the recap screen, so the recap
     can be drawn again after a reload. Absent on older saves. */
  postseason?: Postseason | null;
  lastRound?: LastRound;
  roundHistory?: FoRoundHistory;
  /* Round 1018: the GM desk (src/lib/gmDesk.ts). Absent on every save written
     before it, and on those the board plays exactly as it did until the GM
     opens a desk box. Each block inside is validated alone. */
  gm?: unknown;
}

export default function NbaFrontOfficeBoard() {
  const [phase, setPhase] = useState<Phase>('pick');
  const [starting, setStarting] = useState<string | null>(null);
  const startPending = useRef(false);
  const [startError, setStartError] = useState('');
  const alive = useRef(true);
  const saveJob = useRef<object | null>(null);
  const saveHold = useRef<(() => void) | null>(null);
  const resetHold = useRef<(() => void) | null>(null);
  const releaseSaveHold = useCallback(() => {
    saveHold.current?.();
    saveHold.current = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      saveJob.current = null;
      releaseSaveHold();
      resetHold.current?.();
      resetHold.current = null;
    };
  }, [releaseSaveHold]);
  /* Round 204: the hub is tiles now, so null means the hub itself and a
     tab key means you have opened that box. Club Manager's Round 74 rule,
     brought to the four GM games. */
  const [tab, setTab] = useState<Tab | null>(null);
  const [throughRound, setThroughRound] = useState<number | null>(null);
  const [dateAdvanceNote, setDateAdvanceNote] = useState<string | null>(null);
  const [myTeam, setMyTeam] = useState('');
  const [league, setLeague] = useState<NbaLeague | null>(null);
  const [unreadableAwards, setUnreadableAwards] = useState(false);
  const pendingSave = useRef<string | null>(null);
  const saveAcceptance = useRef<(() => void) | null>(null);
  const confirmedBytes = useRef<string | null>();
  const worldId = useRef<string>();
  const namedStatsBytes = useRef<string | null>(null);
  const [saveMoved, setSaveMoved] = useState(false);
  const [saveWriteFailed, setSaveWriteFailed] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);
  const [rotationOpen, setRotationOpen] = useState(false);
  const rotationOpener = useRef<HTMLButtonElement>(null);
  const rotationReturn = useRef(false);
  const [feed, setFeed] = useState<string[]>([]);
  const lastRound = useRef<LastRound | null>(null);
  const roundHistory = useRef<FoRoundHistory | null>(null);
  /* Round 530: a done deal or a signing slams in at the top of the feed the
     moment it happens. Matched on the line's text, never its index, so the
     moment anything else is prepended it reads as an ordinary row. Transient
     like the reveal, never persisted. */
  const [feedSlam, setFeedSlam] = useState<{ text: string; n: number } | null>(null);
  const [series, setSeries] = useState<SeriesResult[]>([]);
  const [champion, setChampion] = useState('');
  const [draftClass, setDraftClass] = useState<NbaProspect[] | null>(null);
  const [draftPosition, setDraftPosition] = useState('');
  useEffect(() => { if (phase !== 'draft') setDraftPosition(''); }, [phase]);
  /* Round 515: draft night. Transient on the board and never persisted,
     the Round 186 rule for reveals. */
  const [draftNight, setDraftNight] = useState<DraftNight | null>(null);
  const [picksLeft, setPicksLeft] = useState(0);
  const [draftAiBatchesLeft, setDraftAiBatchesLeft] = useState<number | null>(null);
  const [draftError, setDraftError] = useState('');
  const draftPending = useRef(false);
  useEffect(() => { draftPending.current = false; }, [phase, draftClass, picksLeft, draftAiBatchesLeft]);
  const [tradePartner, setTradePartner] = useState('');
  const [myTradePiece, setMyTradePiece] = useState('');
  /* Round 631: the man whose Waive button has been tapped once. The second
     tap is only offered once the dead money is on screen. Transient. */
  const [cutArmed, setCutArmed] = useState<string | null>(null);
  /* Round 190: the live phone call. Transient like the market window:
     never persisted, a reload simply ends the call. */
  const [talks, setTalks] = useState<{ state: TalksState; partner: string; myPieceId: string; wantId: string } | null>(null);
  // Round 82: trade finder
  const [shopOffers, setShopOffers] = useState<FinderOffer[]>([]);
  const [shopTried, setShopTried] = useState(false);
  const [shopFilters, setShopFilters] = useState<FinderFilters>({});
  const [titles, setTitles] = useState(0);
  const [seasonsPlayed, setSeasonsPlayed] = useState(0);
  const [wonNow, setWonNow] = useState(false);
  /* Round 180: the owner upstairs. */
  const [mandate, setMandate] = useState<OwnerMandate | null>(null);
  const [trust, setTrust] = useState(FO_TRUST_START);
  const [fired, setFired] = useState(false);
  const [gradeLine, setGradeLine] = useState<string | null>(null);
  /* Round 722: the GM's tax line at the last close, persisted with the postseason. */
  const [taxClose, setTaxClose] = useState<TaxClose | null>(null);
  /* Round 192: the room. Presser transient; tilt and trade line persist. */
  const [presser, setPresser] = useState<GmPresser | null>(null);
  const [pressTilt, setPressTilt] = useState<-1 | 0 | 1>(0);
  const [seasonTradeLine, setSeasonTradeLine] = useState<string | null>(null);
  /* Round 1018: the GM desk. null is a save the desk has never been opened on. */
  const [gm, setGmState] = useState<GmDesk | null>(null);
  /* Every save reads the desk from here, so a handler that has just changed
     it saves the new one without waiting for a render. */
  const gmLive = useRef<GmDesk | null>(null);
  const setGm = (d: GmDesk | null) => { gmLive.current = d; setGmState(d); };
  const [gmOpen, setGmOpen] = useState<string | null>(null);
  /* Round 1540: the earned night's transient state (the lottery playing, the run card, the closing screen, the
     press guard), and its chances before the draw, worked out once a night: they walk every run of the lottery. */
  const earnedUi = useGmEarnedDraft([gm, phase, league]);
  const earnedNight = gm && league ? nbaDraftNightOf(gm, league) : null;
  const archivedRounds = useMemo(() => league ? readNbaFoRoundArchive(league) : [], [league]);
  const archivedDrafts = useMemo(() => league ? readNbaEarnedDraftArchive(league) : [], [league]);
  const ordinaryDrafts = useMemo(() => league ? readNbaOrdinaryDraftArchive(league) : [], [league]);
  const earnedChances = useMemo(
    () => (earnedNight ? nbaDraftChances(earnedNight, myTeam) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [earnedNight?.order, earnedNight?.slots, myTeam],
  );

  useGameCompletion('nba-front-office', wonNow, titles * 100 + seasonsPlayed * 5);

  /* Round 180: rank my roster against the league and let ownership set the ask. */
  const mandateFor = (lg: NbaLeague, team: string, defendingChamp: boolean, tilt: -1 | 0 | 1 = 0): OwnerMandate => {
    const strengths = Object.fromEntries(Object.entries(lg.teams).map(([a, tm]) => [a, nbaStrength(tm)]));
    return buildOwnerMandate(strengthRank(strengths, team), Object.keys(lg.teams).length, defendingChamp, NBA_WORDS, lg.season, tilt);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      confirmedBytes.current = raw;
      if (!raw) return;
      const s = JSON.parse(raw) as SaveShape;
      if (!s.league || !s.myTeam) return;
      if (s.worldId !== undefined && !isSimulationWorldId(s.worldId)) {
        setStartError('Could not restore this front office. Your saved career has not changed.');
        return;
      }
      if (s.league.regularRngVersion !== undefined && (s.league.regularRngVersion !== 1 || !s.worldId)) {
        setStartError('This save uses an unsupported regular-season random stream. Your saved career has not changed.');
        return;
      }
      if (s.league.postseasonRngVersion !== undefined && (s.league.postseasonRngVersion !== 1 || !s.worldId)) {
        setStartError('This save uses an unsupported postseason format. Your saved career has not changed.');
        return;
      }
      if (s.league.draftRngVersion !== undefined && (s.league.draftRngVersion !== 1 || !s.worldId)) {
        setStartError('This save uses an unsupported draft format. Your saved career has not changed.');
        return;
      }
      if (s.league.offseasonRngVersion !== undefined && (s.league.offseasonRngVersion !== 1 || !s.worldId)) {
        setStartError('This save uses an unsupported offseason format.');
        return;
      }
      if (!isSavedFrontOfficePostseason(s.postseason, s.league, 'NBA')) {
        setStartError('This save has inconsistent postseason results. It is still stored.');
        return;
      }
      const savedDesk = s.gm === undefined ? null : readGmDesk(s.gm);
      if (s.phase === 'draft') {
        const draftTeam = s.league.teams?.[s.myTeam];
        const capital = draftTeam ? nbaDraftCapital(draftTeam) : null;
        const scope = classicDraftScope(s.league, s.worldId);
        const night = savedDesk && nbaDraftNightOf(savedDesk, s.league);
        const completedDraft = !!scope && s.league.champions.some(row => row.season === s.league.season)
          && (night ? night.made === night.slots.length : capital === 0);
        const completedLegacy = s.picksLeft === 0 && s.draftAiBatchesLeft === undefined
          && s.league.round === 1 && s.league.champions.some(c => c.season === s.league.season - 1);
        if (capital == null || !Number.isInteger(s.picksLeft) || s.picksLeft < 0 || s.picksLeft > 60
          || (s.draftAiBatchesLeft !== undefined && (!Number.isInteger(s.draftAiBatchesLeft)
            || s.draftAiBatchesLeft < 0 || s.draftAiBatchesLeft > 2))
          || !Array.isArray(s.draftClass)
          || s.draftClass.length > 70 || s.draftClass.some(p => !p || typeof p.name !== 'string'
            || !p.name.trim() || !['G', 'F', 'C'].includes(p.pos) || !Number.isInteger(p.age) || p.age <= 0
            || !Number.isFinite(p.grade) || p.grade < 0 || p.grade > 99
            || !Number.isFinite(p.trueOvr) || p.trueOvr < 0 || p.trueOvr > 99)
          || (scope && (s.draftClass.some(p => typeof p.id !== 'string' || !p.id.startsWith(scope + '-') || p.id.length > 128)
            || new Set(s.draftClass.map(p => p.id)).size !== s.draftClass.length))
          || (!completedLegacy && s.league.round !== NBA_ROUNDS)
          || (s.picksLeft === 0 && !completedLegacy && s.draftAiBatchesLeft === 0 && !completedDraft)) {
          setStartError('Could not restore this draft. Your saved career has not changed. Start another front office to replace it.');
          return;
        }
      }
      /* Round 568: FIRST, above every setState below, because everything
         past this line reads the league by id and a save written before the
         id fix can hold two men under one. The draft class is passed too: it
         is minted from the same counter, so it shares the id space. */
      ensureNbaLeagueIds(s.league, s.draftClass);
      /* Round 1566: the season's lines in the shared save shape; a save of named rows is turned into it here, before
         anything reads the league, so its next save writes the new shape. */
      if (nbaCleanStats(s.league) === 'converted') namedStatsBytes.current = raw;
      if (nbaCleanAwardHistory(s.league)) setUnreadableAwards(true);
      if (!nbaRestPlan(s.league, s.myTeam)) delete s.league.restPlan;
      worldId.current = s.worldId;
      setLeague({ ...s.league, inSeasonRatings: true }); setMyTeam(s.myTeam);
      lastRound.current = readLastRound(s.lastRound, s.league, s.myTeam);
      roundHistory.current = readFoRoundHistory(s.roundHistory, s.league, s.myTeam, NBA_ROUNDS, undefined, 'nba');
      if (lastRound.current) setFeed(roundHeadlines(lastRound.current));
      setTitles(s.titles ?? 0); setSeasonsPlayed(s.seasonsPlayed ?? 0);
      setDraftClass(s.draftClass ?? null); setPicksLeft(s.picksLeft ?? 0);
      setDraftAiBatchesLeft(s.draftAiBatchesLeft ?? null);
      /* Round 180, repair-on-load: a pre-180 save gets an owner today. */
      setMandate(s.mandate ?? mandateFor(s.league, s.myTeam, false));
      setTrust(s.trust ?? FO_TRUST_START);
      setFired(s.fired ?? false);
      setPressTilt(s.pressTilt ?? 0);
      setSeasonTradeLine(s.seasonTradeLine ?? null);
      /* Round 1018: no `gm` on the save means the desk stays off until it is opened. */
      setGm(savedDesk);
      /* Round 431: a reload on the recap screen used to replay the season.
         The save carried phase 'recap' with the league still at the final
         round and no postseason, this effect mapped it back to 'hub', the
         play box offered the final stretch again, and one click ran it and
         the whole postseason a second time on a season that was already
         closed: seasonsPlayed and titles advanced twice, every team played
         an extra round of games, and the mandate was graded twice. The save
         now carries the postseason, so the recap is simply drawn again. A
         save from before this round has nothing to draw, so it opens on the
         draft, which is where the recap's only button leads. */
      if (s.postseason) { setSeries(s.postseason.series); setChampion(s.postseason.champion); setGradeLine(s.postseason.gradeLine ?? null); setTaxClose(s.postseason.tax ?? null); }
      if (s.fired) setPhase('fired');
      else if (s.phase !== 'recap') setPhase(s.phase);
      else if (s.postseason) setPhase('recap');
      else openDraft(s.league, s.myTeam, s);
    } catch { /* fresh */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markSaveMoved = useCallback(() => {
    pendingSave.current = null;
    saveAcceptance.current = null;
    setSaveWriteFailed(false);
    setSaveMoved(true);
    return false;
  }, []);

  const writeFranchiseSave = useCallback(() => {
    const bytes = pendingSave.current;
    if (bytes === null) return true;
    setResetFailed(false);
    const refuse = () => {
      setSaveWriteFailed(true);
      return false;
    };
    try {
      const expected = confirmedBytes.current;
      if (expected === undefined) return refuse();
      if (localStorage.getItem(SAVE_KEY) !== expected) return markSaveMoved();
      const legacy = namedStatsBytes.current;
      if (legacy !== null && legacy === expected) {
        const entry = routeSaveEntry('/nba-front-office');
        if (!entry) return refuse();
        let backupKey = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === legacy);
        if (backupKey === undefined) {
          const copy = copyAside(entry, localStorage, undefined, false, { raw: legacy, slot: 1 });
          if (copy.ok && copy.backupKey) backupKey = copy.backupKey;
        }
        const kept = backupKey !== undefined && localStorage.getItem(backupKey) === legacy;
        if (localStorage.getItem(SAVE_KEY) !== legacy) return markSaveMoved();
        if (!kept) return refuse();
      }
      localStorage.setItem(SAVE_KEY, bytes);
      confirmedBytes.current = bytes;
      if (localStorage.getItem(SAVE_KEY) !== bytes) {
        confirmedBytes.current = expected;
        return refuse();
      }
      namedStatsBytes.current = null;
      pendingSave.current = null;
      setSaveWriteFailed(false);
    } catch {
      setSaveWriteFailed(true);
      return false;
    }
    const accept = saveAcceptance.current;
    saveAcceptance.current = null;
    accept?.();
    return true;
  }, [markSaveMoved]);

  const retrySave = useCallback(function retrySave(): boolean {
    if (pendingSave.current === null) return true;
    if (!hasCareerSaveLock()) return writeFranchiseSave();
    if (saveJob.current) return false;
    const job = {};
    saveJob.current = job;
    saveHold.current ??= holdPendingSave(retrySave);
    setSavePending(true);
    const finish = (written: boolean) => {
      saveJob.current = null;
      setSavePending(false);
      if (written || pendingSave.current === null) releaseSaveHold();
    };
    void withCareerSaveLock(SAVE_LOCK, () => {
      if (saveJob.current === job) finish(writeFranchiseSave());
    }).catch(() => {
      if (saveJob.current !== job) return;
      setSaveWriteFailed(true);
      finish(false);
    });
    return false;
  }, [releaseSaveHold, writeFranchiseSave]);

  useEffect(() => {
    if (saveWriteFailed && !hasCareerSaveLock()) return holdPendingSave(retrySave);
  }, [saveWriteFailed, retrySave]);

  const persist = useCallback((patch: Partial<SaveShape>, lg: NbaLeague | null, team: string, afterSave?: () => void) => {
    if (!lg) return;
    const result = patch.lastRound ?? lastRound.current;
    const history = patch.roundHistory ?? roundHistory.current;
    const desk = patch.gm ?? gmLive.current;
    saveAcceptance.current = afterSave ?? null;
    pendingSave.current = JSON.stringify({
      ...(worldId.current === undefined ? {} : { worldId: worldId.current }),
      league: lg, myTeam: team, phase, titles, seasonsPlayed, draftClass, picksLeft,
      ...(draftAiBatchesLeft == null ? {} : { draftAiBatchesLeft }),
      mandate, trust, fired, pressTilt, seasonTradeLine,
      postseason: champion ? { series, champion, gradeLine, tax: taxClose } : null,
      ...(result?.team === team && result.season === lg.season ? { lastRound: result } : {}),
      ...(history?.team === team && history.season === lg.season ? { roundHistory: history } : {}),
      ...(desk ? { gm: desk } : {}), ...patch,
    } satisfies SaveShape);
    retrySave();
  }, [retrySave, phase, titles, seasonsPlayed, draftClass, picksLeft, draftAiBatchesLeft, mandate, trust, fired, pressTilt, seasonTradeLine, champion, series, gradeLine, taxClose]);

  useEffect(() => {
    if (!rotationOpen && rotationReturn.current) {
      rotationReturn.current = false;
      rotationOpener.current?.focus({ preventScroll: true });
    }
  }, [rotationOpen]);

  const updateRotation = (slot?: number, id?: string): boolean => {
    const current = league;
    if (!current || phase !== 'hub' || !current.teams[myTeam]) return false;
    const next = JSON.parse(JSON.stringify(current)) as NbaLeague;
    const changed = slot === undefined
      ? nbaAutoRotation(next.teams[myTeam])
      : nbaSetRotationSlot(next.teams[myTeam], slot, id ?? '');
    if (!changed) return false;
    setLeague(next);
    persist({}, next, myTeam);
    return true;
  };

  const label = (abbr: string) => {
    const t = NBA_TEAM_MAP.get(abbr);
    return t ? `${t.city} ${t.name}` : abbr;
  };

  const start = async (abbr: string) => {
    if (startPending.current) return;
    startPending.current = true; setStarting(abbr); setStartError('');
    try {
    const { NBA_OPENING_RATINGS } = await import('@/data/nbaOpeningRatings');
    if (!alive.current) return;
    const lg = initNbaLeague(Math.random, NBA_OPENING_RATINGS);
    lg.regularCalendar = createFoRegularCalendar('nba', lg.season);
    if (lg.regularCalendar) {
      lg.regularRngVersion = 1;
      lg.postseasonRngVersion = 1;
      lg.draftRngVersion = 1;
      lg.offseasonRngVersion = 1;
    }
    worldId.current = newSimulationWorldId();
    lg.inSeasonRatings = true;
    lastRound.current = null;
    roundHistory.current = null;
    setUnreadableAwards(false);
    const m = mandateFor(lg, abbr, false);
    setLeague(lg); setMyTeam(abbr); setPhase('hub'); setTab(null);
    setFeed([
      `Welcome to the ${label(abbr)} front office. The ${lg.season} season tips off now.`,
      `🏛️ The ownership mandate: ${m.text}`,
    ]);
    setChampion(''); setSeries([]); setTitles(0); setSeasonsPlayed(0);
    setMandate(m); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null);
    /* Round 192: the introduction presser. First day, full room. */
    setPresser(buildGmPresser(NBA_WORDS, {
      justHired: true, teamLabel: label(abbr), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed: 0,
    }));
    setPressTilt(0); setSeasonTradeLine(null);
    /* Round 1018: a new front office opens with the desk on. Only a save from
       before it waits for the GM to open a desk box. */
    setGm(openNbaDesk(lg, abbr)); setGmOpen(null);
    persist({ phase: 'hub', titles: 0, seasonsPlayed: 0, mandate: m, trust: FO_TRUST_START, fired: false, pressTilt: 0, seasonTradeLine: null }, lg, abbr);
    } catch {
      if (alive.current) setStartError('Could not load the opening ratings. Your existing save has not changed. Try your team again.');
    } finally {
      startPending.current = false;
      if (alive.current) setStarting(null);
    }
  };

  /* Round 192: one answer, three registers. Trust moves now, the tilt
     waits for the next mandate build. */
  const answerPress = (i: 0 | 1 | 2) => {
    if (!presser || !league) return;
    const res = applyGmPressChoice(trust, presser.options[i], Math.random);
    setTrust(res.trust);
    setPressTilt(res.tilt);
    setFeed(f => [res.line, ...f].slice(0, 6));
    setPresser(null);
    persist({ trust: res.trust, pressTilt: res.tilt }, league, myTeam);
  };

  /* Round 530: the feed ticks in a row at a time. Rows are keyed on the
     period stamp plus their index, so a new round remounts them and they
     re-animate, while a re-render for anything else leaves them still. The
     slam row carries its own key, so a deal landing remounts that one row
     and nothing under it moves. The rows land on the kit's stagger from
     0.2s, so the feed reads before the tiles under it settle. */
  const feedRows = (lines: string[], stamp: string) => lines.map((n, i) => {
    const slamKey = feedSlam && i === 0 && feedSlam.text === n ? `slam:${feedSlam.n}` : null;
    return (
      <p
        key={slamKey ?? `${stamp}:${i}`}
        className={slamKey ? 'cm-slam font-semibold text-foreground' : 'cm-tick-in'}
        style={{ animationDelay: slamKey ? '0s' : revealDelay(i, 0.2) }}
      >
        {n}
      </p>
    );
  });
  const slamFeed = (line: string) => {
    setFeed(f => [line, ...f].slice(0, 6));
    setFeedSlam(s => ({ text: line, n: (s?.n ?? 0) + 1 }));
  };

  const my = league?.teams[myTeam];
  /* Round 1018: with the desk on, the grade the draft board shows is your
     scouting director's read (his level sets the miss); the CPU clubs keep
     the engine's own. */
  const scoutLevel = gm && league ? gmStaffLevel(nbaStaffOf(gm, league, myTeam).block, 'scouting') : null;
  const gradeOf = (pr: NbaProspect): number => scoutLevel !== null && league
    ? nbaScoutRead(pr, myTeam, league.season, scoutLevel)
    : pr.grade;

  const playThrough = (target?: number) => {
    if (!league || !my || pendingSave.current !== null) return;
    if (target !== undefined && (!Number.isInteger(target) || target <= league.round
      || target > lastNbaDateAdvanceRound(league, myTeam, gm)
      || !readFoRegularCalendar(league.regularCalendar, 'nba', league.season))) return;
    /* Round 431: a season's postseason runs once. The record carries an entry
       for this season the moment its playoffs are played, so a league that
       already has one is a closed season being clicked again, and the answer
       is to do nothing rather than play an extra round. */
    if (league.champions.some(c => c.season === league.season)) return;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    const savedWorld = worldId.current;
    const seededWorld = lg.regularRngVersion === 1 ? savedWorld : undefined;
    const roundRng = () => seededWorld
      ? keyedRng(JSON.stringify(['nba-front-office', 'regular-round', 1, seededWorld, lg.season, lg.round]))
      : Math.random;
    const firstRoundRng = roundRng();
    /* Round 722: the first round of a season is tip off. A club above fifteen
       cannot start (the Play button is greyed with the reason; this is the belt
       to its braces), and every club short of fourteen is filled by the league
       on minimum deals, which the feed reports so the GM knows who he is paying. */
    const tipLines: string[] = [];
    if (lg.round === 1) {
      const why = nbaTipOffRefusal(lg.teams[myTeam]);
      if (why) { setFeed(f => [why, ...f].slice(0, 6)); return; }
      const before = lg.teams[myTeam].players.length;
      let reserve = 0;
      const mintReserveId = seededWorld ? () => `nba-tipoff-${seededWorld}-${lg.season}-${++reserve}` : undefined;
      const tip = nbaTipOff(lg, firstRoundRng, myTeam, mintReserveId);
      const mine = tip.filled[myTeam];
      if (mine?.length) tipLines.push(`📋 You tipped off with ${before} under contract, so the league filled you to ${NBA_TIPOFF_MIN} on minimum deals: ${mine.map(p => p.name).join(', ')}, $${nbaMinContract(lg.cap)}M each.`);
    }
    const regular = league.round < NBA_ROUNDS;
    let nextGm = gm;
    const settleRound = (rng: () => number) => {
      const round = lg.round;
      const openingRatings = new Map(lg.teams[myTeam].players.map(player => [player.id, player.ovr]));
      const report = simRound(lg, myTeam, rng,
        { ...(nextGm ? nbaDeskRoundOptions(nextGm, lg, myTeam) : {}), recordInjuries: true });
      const changes = foRatingChanges(lg.teams[myTeam].players, openingRatings);
      const tick = nextGm ? nbaDeskAfterRound(nextGm, lg, myTeam) : null;
      if (tick) nextGm = tick.desk;
      const wasOpen = nextGm && nbaTradeWindow(lg).open;
      if (regular) lg.round += 1;
      const news = [
        `Round ${round}: you went ${report.myWins}-${report.myLosses}.`,
        ...(round === 1 ? tipLines : []),
        ...(tick?.line ? [tick.line] : []),
        ...report.notes,
      ];
      if (wasOpen && !nbaTradeWindow(lg).open) news.splice(1, 0, '🔒 The trade deadline has passed. Deals open again once the season is over.');
      return { round, report, changes, news };
    };
    const keepRound = ({ round, report, changes, news }: ReturnType<typeof settleRound>,
      previous: LastRound | null, history: FoRoundHistory | null) => {
      const result: LastRound = {
        team: myTeam, season: lg.season, round, wins: report.myWins, losses: report.myLosses,
        notes: news.slice(1, 5).map(line => line.slice(0, 640)), ...(report.rest ? { rest: report.rest } : {}),
        ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}),
      };
      const reports = restReports(result.rest);
      return {
        result,
        history: appendFoRoundHistory(history,
          previous ? { ...previous, reports: restReports(previous.rest) } : null, { ...result, reports }, changes),
        feed: [news[0], ...reports, ...news.slice(1)],
      };
    };
    const commitRound = (played: ReturnType<typeof keepRound>, patch: Partial<SaveShape> = {}, finish?: () => void) => {
      persist({ lastRound: played.result, roundHistory: played.history, ...(nextGm ? { gm: nextGm } : {}), ...patch }, lg, myTeam, () => {
        lastRound.current = played.result;
        roundHistory.current = played.history;
        if (nextGm !== gm) setGm(nextGm);
        setLeague(lg); setFeed(played.feed); setFeedSlam(null);
        setThroughRound(null);
        const staffOffer = nextGm && nbaStaffOf(nextGm, lg, myTeam).block.poach;
        setDateAdvanceNote(target !== undefined && played.result.round < target
          ? `Stopped after Round ${played.result.round} for ${staffOffer ? 'a staff offer' : 'an injury'}.` : null);
        recordActivity('/nba-front-office');
        finish?.();
      });
    };

    const first = settleRound(firstRoundRng);
    if (regular) {
      let played = keepRound(first, lastRound.current, roundHistory.current);
      while (target !== undefined && lg.round <= target && !played.result.injuryReport
        && !(nextGm && nbaStaffOf(nextGm, lg, myTeam).block.poach)) {
        played = keepRound(settleRound(roundRng()), played.result, played.history);
      }
      commitRound(played);
    } else {
      const newFeed = first.news;
      const postseasonRng = lg.postseasonRngVersion === 1 && savedWorld
        ? keyedRng(JSON.stringify(['nba-front-office', 'postseason', 1, savedWorld, lg.season]))
        : Math.random;
      const { series: sr, champion: champ } = runNbaPlayoffs(lg, postseasonRng, nextGm ? nbaDeskEdges(nextGm, lg, myTeam) : undefined);
      lg.champions.push({ season: lg.season, team: champ });
      /* Round 722: the tax is assessed on every club at close, once. The GM's
         own bill moves trust upstairs and the recap draws it beside the results. */
      const taxes = nbaAssessTax(lg);
      /* Round 824: the season's awards, named once from its lines and written
         on the winners' cards. The feed says so when one of yours won. */
      const closed = nbaCloseSeasonStats(lg);
      if (closed) {
        for (const k of AWARD_ORDER) {
          const men = k === 'allLeague' ? closed.allLeague : closed[k] ? [closed[k]!] : [];
          for (const m of men) if (m.team === myTeam) newFeed.push(`🏅 ${m.name} takes ${NBA_AWARD_LABEL[k]} in this save's ${closed.season} season.`);
        }
      }
      const myTax = taxes.find(x => x.team === myTeam);
      const reaction = ownerTaxReaction(myTax?.bill ?? 0);
      const payers = taxes.filter(x => x.bill > 0).sort((a, b) => b.bill - a.bill);
      const tax: TaxClose | null = myTax ? {
        bill: myTax.bill, payroll: myTax.payroll, line: myTax.line, over: Math.round((myTax.payroll - myTax.line) * 10) / 10,
        repeater: myTax.repeater, trustDelta: reaction.trustDelta, payers: payers.length,
        biggest: payers[0] ? { team: payers[0].team, bill: payers[0].bill } : null,
      } : null;
      const won = champ === myTeam;
      const nt = titles + (won ? 1 : 0);
      const ns = seasonsPlayed + 1;
      /* Round 180: ownership grades the season. Play-in games do not count
         as playoff appearances or wins. */
      let newTrust = trust, nowFired = fired;
      let gradeResult: ReturnType<typeof gradeSeason>['result'] | null = null;
      let gradeVerdict: string | null = null;
      if (mandate) {
        const post = seriesPostseason(sr, myTeam, 'Play-In');
        const grade = gradeSeason(mandate, { wins: lg.teams[myTeam].wins, ...post, wonTitle: won });
        /* Round 722: the tax cheque lands on the same ledger as the mandate. */
        const applied = applyMandateResult(trust, { ...grade, trustDelta: grade.trustDelta + reaction.trustDelta });
        newTrust = applied.trust; nowFired = applied.fired;
        gradeResult = grade.result;
        gradeVerdict = grade.verdict;
      }
      /* Round 192: the room reacts to the season that actually happened.
         A fired GM gets no presser, and a quiet, mandate-met, no-news
         summer gets provably nothing. */
      const seasonPresser = buildGmPresser(NBA_WORDS, {
        justHired: false, teamLabel: label(myTeam), fired: nowFired, wonTitle: won,
        gradeResult, tradeLine: seasonTradeLine, seasonsPlayed: ns,
      });
      commitRound(keepRound(first, lastRound.current, roundHistory.current),
        { phase: nowFired ? 'fired' : 'recap', titles: nt, seasonsPlayed: ns, trust: newTrust, fired: nowFired,
          postseason: { series: sr, champion: champ, gradeLine: gradeVerdict, tax } }, () => {
          setTaxClose(tax); setSeries(sr); setChampion(champ); setWonNow(won);
          setTitles(nt); setSeasonsPlayed(ns);
          if (mandate) { setTrust(newTrust); setFired(nowFired); setGradeLine(gradeVerdict); }
          setPresser(seasonPresser); setPhase('recap');
        });
    }
  };
  const playRound = () => playThrough();

  const writeDraft = (patch: Partial<SaveShape>, lg: NbaLeague, team: string, show: () => void) => {
    if (lg.draftRngVersion === 1) persist(patch, lg, team, show);
    else {
      show();
      persist(patch, lg, team);
    }
  };

  /* Round 431: the step after the recap, a draft class for the season just
     closed. Shared by the recap's button and by the restore of an older save
     written on the recap screen, which has no postseason to draw. That restore
     passes the save's own fields as the patch, because persist's closure still
     holds the first render's defaults while the load effect runs. */
  /* Round 1540: the earned night. It opens only with the desk on and the playoff field on hand: the patch's
     postseason first, because the load path runs with the first render's closure, where `series` is still empty
     (and a save from before Round 431 carries none, so it keeps the old draft). Null from the library writes
     nothing and the old draft runs. The class and its desk share one save. */
  const openEarnedDraft = (lg: NbaLeague, team: string, patch: Partial<SaveShape>): boolean => {
    const desk = gmLive.current;
    if (!desk) return false;
    const opened = openNbaDraftNight(desk, lg, patch.postseason?.series ?? series, team);
    if (!opened) return false;
    draftPending.current = true;
    const source = classicDraftClassSource(classicDraftScope(lg, worldId.current), 'earned');
    const cls = nbaEarnedDraftClass(source.rng, opened.night.slots.length, leagueNames(lg), source.mint);
    const slots = slotsLeftFor(opened.night.slots, opened.night.made, team).length;
    writeDraft({ ...patch, phase: 'draft', draftClass: cls, picksLeft: slots, draftAiBatchesLeft: 2, gm: opened.desk }, lg, team, () => {
      setGm(opened.desk);
      setDraftClass(cls); setPicksLeft(slots); setDraftAiBatchesLeft(2);
      earnedUi.opened();
      setDraftNight(null); setDraftError(''); setPhase('draft');
    });
    return true;
  };

  const openDraft = (lg: NbaLeague, team: string, patch: Partial<SaveShape> = {}) => {
    if (draftPending.current || (lg.draftRngVersion === 1 && pendingSave.current !== null)) return;
    if (openEarnedDraft(lg, team, patch)) return;
    const capital = nbaDraftCapital(lg.teams[team]);
    if (capital == null) { setDraftError('Draft rights are unavailable. Your save has not changed.'); return; }
    draftPending.current = true;
    const rivalCapital = Object.values(lg.teams).filter(t => t.abbr !== team)
      .reduce((total, t) => total + (nbaDraftCapital(t) ?? 0), 0);
    const source = classicDraftClassSource(classicDraftScope(lg, worldId.current), 'ordinary');
    const cls = nbaDraftClass(source.rng, Math.max(24, capital + Math.min(10, rivalCapital)), leagueNames(lg), source.mint);
    writeDraft({ ...patch, phase: 'draft', draftClass: cls, picksLeft: capital, draftAiBatchesLeft: 2 }, lg, team, () => {
      setDraftClass(cls); setPicksLeft(capital); setDraftAiBatchesLeft(2);
      setDraftNight(null); setDraftError(''); setPhase('draft');
    });
  };

  const startDraft = () => {
    if (!league) return;
    openDraft(league, myTeam);
  };

  const finishDraft = (lg: NbaLeague, showPick: boolean, deskNow: GmDesk | null = gm) => {
    /* Round 722: the GM's club is named so the summer leaves it to him.
       Round 1018: with the desk on, the summer runs through the re-sign desk:
       nobody of yours leaves on the engine's coin flip. */
    const roundArchive = archiveNbaFoRounds(lg, myTeam, roundHistory.current, lastRound.current, champion ? { series, champion } : undefined);
    const world = worldId.current;
    const scope = lg.offseasonRngVersion === 1 && world ? `nba-offseason-v1-${world}-${lg.season + 1}` : undefined;
    const rng = scope ? keyedRng(scope) : Math.random;
    let nextReserve = 0;
    const mintReserveId = scope ? () => `${scope}-reserve-${++nextReserve}` : undefined;
    let nextDesk = deskNow;
    let notes: string[];
    if (deskNow) {
      const summer = nbaDeskOffseason(lg, deskNow, myTeam, rng, mintReserveId);
      if (!summer.ok) { draftPending.current = false; setFeed(f => [...summer.lines, ...f].slice(0, 6)); return; }
      notes = [...summer.lines, ...summer.notes];
      nextDesk = summer.desk;
    } else notes = nbaOffseason(lg, rng, myTeam, mintReserveId ? { mintReserveId } : undefined);
    lg.regularCalendar = createFoRegularCalendar('nba', lg.season);
    if (roundArchive) lg.roundArchive = roundArchive;
    /* Round 180: ownership re-reads the roster and sets next season's ask. */
    /* Round 192: what you said at the podium tilts the ask, then the
       tilt is spent. */
    const m = mandateFor(lg, myTeam, champion === myTeam, pressTilt);
    const showSummer = () => {
      if (nextDesk) setGm(nextDesk);
      lastRound.current = null;
      roundHistory.current = null;
      setMandate(m);
      setFeed([
        `🏛️ The new mandate: ${m.text}`,
        ...(pressTilt === 1 ? ['🎙️ Your season-end answer raised the bar upstairs.']
          : pressTilt === -1 ? ['🎙️ Your ask for patience was heard. The bar sits softer.'] : []),
        ...notes,
      ].slice(0, 6));
      setPressTilt(0); setSeasonTradeLine(null);
      setSeries([]); setChampion(''); setWonNow(false); setTaxClose(null);
      /* Earlier drafts still show the last pick until leaveDraft runs. */
      setFeedSlam(null); setTab(null);
      setLeague(lg); setPicksLeft(0); setDraftAiBatchesLeft(0);
      if (!showPick) { setPhase('hub'); setDraftClass(null); setDraftNight(null); }
    };
    const patch: Partial<SaveShape> = {
      phase: 'hub', draftClass: null, picksLeft: 0, draftAiBatchesLeft: 0, mandate: m, pressTilt: 0,
      seasonTradeLine: null, postseason: null, ...(nextDesk ? { gm: nextDesk } : {}),
    };
    if (scope) persist(patch, lg, myTeam, showSummer);
    else {
      showSummer();
      persist(patch, lg, myTeam);
    }

  };

  const draftComplete = league?.draftRngVersion === 1 && league.round === NBA_ROUNDS
    && picksLeft === 0 && draftAiBatchesLeft === 0;
  const startDraftOffseason = () => {
    if (!draftComplete || !league || draftPending.current || pendingSave.current !== null) return;
    draftPending.current = true;
    finishDraft(JSON.parse(JSON.stringify(league)), false);
  };

  const draftPick = (id: string) => {
    if (draftPending.current || !league || !draftClass || picksLeft <= 0) return;
    const pr = draftClass.find(p => p.id === id);
    if (!pr) return;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    const team = lg.teams[myTeam];
    const capital = nbaDraftCapital(team);
    if (capital == null || capital === 0) return;
    if (capital > picksLeft) team.picks = team.picks.slice(-picksLeft);
    const pickRound = team.picks[0];
    if (!nbaConsumeDraftPick(team)) return;
    draftPending.current = true;
    setDraftError('');
    const sign = classicDraftSigner(classicDraftScope(lg, worldId.current));
    const terms = nbaDraftSigning(lg);
    const drafted = sign ? sign(pr, terms) : nbaProspectToPlayer(pr, Math.random, terms);
    /* Round 1018: with the desk on a first round pick signs the rookie scale,
       and the re-sign desk learns he is a draft pick, with his round. */
    if (gm) nbaSignDraftee(drafted, pickRound);
    team.players.push(drafted);
    const deskNow = gm ? nbaNoteArrivals(gm, lg, myTeam, [drafted.id], 'draft', pickRound) : null;
    let nextClass = draftClass.filter(p => p.id !== id);
    let batches = draftAiBatchesLeft ?? Math.min(2, picksLeft);
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    const signings: NbaOrdinaryPickReceipt[] = [{ team: myTeam, prospectId: pr.id, playerId: drafted.id,
      name: drafted.name, position: drafted.pos, rightRound: pickRound }];
    const nextPicks = Math.min(picksLeft - 1, team.picks.length);
    do {
      if (batches === 0) break;
      const order = nbaStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const result = nbaAiDraftPicks(lg, nextClass, order, Math.random, sign);
      nextClass = result.remaining; rivalPicks.push(...result.picks); signings.push(...result.signings); batches--;
    } while (nextPicks === 0 && batches > 0);
    /* Round 1018: with the desk on, every grade on the card is your scout's
       read, the rivals' picks too (names are unique in a league, Round 211).
       Round 1305: the read is written onto the captured list itself, the NFL
       board's shape, so the list the engine filled is the list the card gets. */
    if (gm) {
      const scouted = new Map(draftClass.map(p => [p.name, p]));
      rivalPicks.splice(0, rivalPicks.length, ...rivalPicks.map(x => { const p = scouted.get(x.playerName); return p ? { ...x, grade: gradeOf(p) } : x; }));
    }
    const reveal = buildDraftNight(
      { team: myTeam, playerName: pr.name, pos: String(pr.pos), grade: gradeOf(pr) }, rivalPicks,
    );
    const show = () => {
      if (deskNow) setGm(deskNow);
      setDraftNight(reveal);
      setDraftClass(nextClass); setPicksLeft(nextPicks); setDraftAiBatchesLeft(batches);
      setFeed(f => [`📥 Drafted ${pr.name} (${pr.pos}), true rating ${pr.trueOvr} vs scouted ${gradeOf(pr)}.`, ...f].slice(0, 6));
    };
    if (sign) appendNbaOrdinaryDraftArchive(lg, signings);
    if (nextPicks === 0 && !sign) { show(); finishDraft(lg, true, deskNow); return; }
    writeDraft({ draftClass: nextClass, picksLeft: nextPicks, draftAiBatchesLeft: batches, ...(deskNow ? { gm: deskNow } : {}) }, lg, myTeam,
      () => { show(); setLeague(lg); });
  };

  const draftWithoutPicks = () => {
    if (draftPending.current || draftComplete || !league || picksLeft > 0 && (nbaDraftCapital(league.teams[myTeam]) ?? 0) > 0) return;
    draftPending.current = true;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    if (lg.round === 1 && lg.champions.some(c => c.season === lg.season - 1)) {
      setPhase('hub'); setDraftClass(null); setDraftAiBatchesLeft(0); setPicksLeft(0);
      persist({ phase: 'hub', draftClass: null, picksLeft: 0, draftAiBatchesLeft: 0, postseason: null }, lg, myTeam);
      return;
    }
    lg.teams[myTeam].picks = [];
    const sign = classicDraftSigner(classicDraftScope(lg, worldId.current));
    let remaining = draftClass ?? [];
    const signings: NbaOrdinaryPickReceipt[] = [];
    for (let batches = draftAiBatchesLeft ?? Math.min(2, picksLeft); batches > 0; batches--) {
      const order = nbaStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const result = nbaAiDraftPicks(lg, remaining, order, Math.random, sign);
      remaining = result.remaining;
      signings.push(...result.signings);
    }
    if (sign) {
      appendNbaOrdinaryDraftArchive(lg, signings);
      writeDraft({ draftClass: remaining, picksLeft: 0, draftAiBatchesLeft: 0 }, lg, myTeam, () => {
        setLeague(lg); setDraftClass(remaining); setPicksLeft(0); setDraftAiBatchesLeft(0);
      });
    } else finishDraft(lg, false);
  };

  const recoverDraftClass = () => {
    if (draftPending.current || !league || picksLeft <= 0) return;
    draftPending.current = true;
    const source = classicDraftClassSource(classicDraftScope(league, worldId.current), `replacement-${picksLeft}-${draftAiBatchesLeft ?? 0}`);
    const cls = nbaDraftClass(source.rng, Math.max(24, picksLeft + 10), leagueNames(league), source.mint);
    writeDraft({ draftClass: cls }, league, myTeam, () => { setDraftClass(cls); setDraftError(''); });
  };

  const leaveDraft = () => { setPhase('hub'); setTab(null); };

  /* Round 1540: the earned night's three presses (Continue, his pick, his staff). Each hands the library a copy of
     the league (the presses mutate what they are handed), saves the night where it now stands, and runs the summer
     when the answer says no slot is left, whichever press that was. A refused press changes nothing. */
  const earnedPress = (go: (lg: NbaLeague, desk: GmDesk, cls: NbaProspect[], sign?: NbaDraftSigner) => NbaDraftPress | null) => {
    const desk = gmLive.current;
    if (!league || !desk || !draftClass || draftComplete
      || (league.draftRngVersion === 1 && pendingSave.current !== null) || !earnedUi.begin()) return;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    const sign = classicDraftSigner(classicDraftScope(lg, worldId.current));
    const press = go(lg, desk, draftClass, sign);
    if (!press) { earnedUi.refused(); return; }
    const night = nbaDraftNightOf(press.desk, lg);
    if (sign && night) appendNbaEarnedDraftArchive(lg, press.previousSlots, night, press.selections);
    const slots = night ? slotsLeftFor(night.slots, night.made, myTeam).length : 0;
    const byName = new Map(draftClass.map(p => [p.name, p]));
    const announcements = press.steps.flatMap(step => {
      const player = step.mine ? byName.get(step.playerName) : undefined;
      return player ? [`📥 Drafted ${player.name} (${player.pos}), true rating ${player.trueOvr} vs scouted ${gradeOf(player)}.`] : [];
    }).reverse();
    const batches = sign && press.done ? 0 : 2;
    writeDraft({ draftClass: press.left, picksLeft: slots, draftAiBatchesLeft: batches, gm: press.desk }, lg, myTeam, () => {
      setGm(press.desk);
      earnedUi.answered(press);
      if (announcements.length) setFeed(f => [...announcements, ...f].slice(0, 6));
      setDraftClass(press.left); setPicksLeft(slots);
      if (sign) setDraftAiBatchesLeft(batches);
      setLeague(lg);
    });
    if (!sign && press.done && night) {
      earnedUi.finished({
        year: night.order.draftYear,
        lines: [...nbaDraftHeading(night, myTeam), 'That is your draft done. The offseason has run and the new season is set up on the hub.'],
        help: nbaDraftHelp(night, myTeam, earnedChances),
      });
      finishDraft(lg, true, press.desk);
    }
  };
  const pressContinue = () => earnedPress((lg, desk, cls, sign) => nbaDraftContinue(lg, desk, myTeam, cls, Math.random, sign));
  const pressPick = (id: string) => earnedPress((lg, desk, cls, sign) => nbaDraftPick(lg, desk, myTeam, cls, id, Math.random, sign));
  const pressStaff = () => earnedPress((lg, desk, cls, sign) => nbaDraftByStaff(lg, desk, myTeam, cls, Math.random, sign));
  const leaveEarned = () => { earnedUi.clear(); leaveDraft(); };

  const doRelease = (pid: string) => {
    if (!league) return;
    setCutArmed(null);
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    if (nbaRelease(lg.teams[myTeam], lg.freeAgents, pid)) { setLeague(lg); persist({}, lg, myTeam); }
  };
  const doSign = (pid: string) => {
    if (!league) return;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    if (nbaSign(lg.teams[myTeam], lg.freeAgents, pid, lg.cap)) {
      /* Round 530: the signing lands in the feed as a slam. The man and the
         number are read off the roster he just joined, so the line can only
         say what the engine did. */
      const signed = lg.teams[myTeam].players.find(p => p.id === pid);
      if (signed) slamFeed(`✍️ ${signed.name} (${signed.pos}) signs, $${signed.salary}M a year.`);
      /* Round 1018: the re-sign desk learns he came from the pool, so his Bird clock starts at zero. */
      const deskNow = gm ? nbaNoteArrivals(gm, lg, myTeam, [pid], 'signing') : null;
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({}, lg, myTeam);
    }
  };
  /* Round 190: the direct deal is a phone call now. The instant verdict
     that lived here is exactly the three-button haggle the owner banned
     from Club Manager, so the same negotiation engine answers instead. */
  const talksArgsFor = (partner: string, myPieceId: string, wantId: string) => {
    if (!league) return null;
    const mySide = league.teams[myTeam];
    const their = league.teams[partner];
    const mine = mySide.players.find(p => p.id === myPieceId);
    const want = their.players.find(p => p.id === wantId);
    if (!mine || !want) return null;
    return {
      mine, want, theirRoster: their.players,
      myPickCount: mySide.picks.length, pickValue: 12, value: nbaTradeValue,
      theirCoverAtMyPos: their.players.filter(p => p.pos === mine.pos && p.ovr >= mine.ovr - 2).length,
      openPremium: 1.07,
    };
  };
  /* Round 1018: with the desk on, every trade path asks the deadline first. */
  const deadlineBlock = (): boolean => {
    const why = gm && league ? nbaDeadlineRefusal(league) : null;
    if (why) setFeed(f => [`🔒 ${why}`, ...f].slice(0, 6));
    return !!why;
  };
  /* Round 1018: an old trade path with the desk on. The pick it moved (the
     last on the list) moves in the ledger too, and the man who came in is
     written down as a trade, so his Bird rights come with him. */
  const deskAfterTrade = (lg: NbaLeague, partner: string, arrivedId: string, pickRound: number | null): GmDesk | null => {
    if (!gm) return null;
    let d = gm;
    if (pickRound !== null) {
      const ledger = nbaMirrorPickMove(nbaPicksOf(d, lg), myTeam, partner, pickRound, lg.season);
      d = withGmBlock(d, NBA_DESK_KEYS.picks, ledger);
      syncNbaPicks(lg, ledger);
    }
    return nbaNoteArrivals(d, lg, myTeam, [arrivedId], 'trade');
  };
  const lastPickRound = (lg: NbaLeague, moving: boolean): number | null => {
    const list = lg.teams[myTeam].picks;
    return moving && list.length ? list[list.length - 1] : null;
  };
  /* Round 1018: with the desk on, the pick an old path sends answers to the
     same pick rules as a package (never a first in two drafts running). */
  const pickRuleBlock = (lg: NbaLeague, partner: string, moving: boolean): boolean => {
    const round = gm ? lastPickRound(lg, moving) : null;
    const why = gm && round !== null ? nbaMirrorPickRefusal(nbaPicksOf(gm, lg), myTeam, partner, round, lg.season) : null;
    if (why) setFeed(f => [`🔒 ${why}`, ...f].slice(0, 6));
    return !!why;
  };
  const openTradeTalks = (theirPid: string) => {
    if (!tradePartner || !myTradePiece || deadlineBlock()) return;
    const args = talksArgsFor(tradePartner, myTradePiece, theirPid);
    if (!args) return;
    setTalks({ state: openTalks(args), partner: tradePartner, myPieceId: myTradePiece, wantId: theirPid });
  };
  const standFirmTalks = () => {
    if (!talks) return;
    const args = talksArgsFor(talks.partner, talks.myPieceId, talks.wantId);
    if (!args) return;
    setTalks({ ...talks, state: standFirm(talks.state, args, Math.random) });
  };
  const acceptTalks = () => {
    if (!league || !talks || !talks.state.pkg) return;
    if (deadlineBlock()) { setTalks(null); return; }
    if (pickRuleBlock(league, talks.partner, talks.state.pkg.addPick)) { setTalks(null); return; }
    const pkg = talks.state.pkg;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, pkg.addPick);
    const res = nbaExecuteTalksTrade(lg.teams[myTeam], lg.teams[talks.partner], talks.myPieceId, pkg.theirPlayerId, pkg.addPick, lg.cap, lg.taxScale);
    if (res === 'done') {
      slamFeed(`🤝 Deal done with ${label(talks.partner)}: ${pkg.theirPlayerName} arrives${pkg.addPick ? ', and a pick goes the other way' : ''}.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${pkg.theirPlayerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, talks.partner, pkg.theirPlayerId, pickRound);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ The agreed deal no longer fits (cap or roster rules).', ...f].slice(0, 6));
    }
    setTalks(null);
  };

  // Round 82: shop a player league-wide with the real trade rules
  const selectTradePlayer = (id: string) => {
    setMyTradePiece(id);
    setShopOffers([]);
    setShopTried(false);
  };
  const changeShopFilters = (filters: FinderFilters) => {
    setShopFilters(filters);
    setShopOffers([]);
    setShopTried(false);
  };
  const doShop = () => {
    if (!league || !myTradePiece || deadlineBlock()) return;
    const offers = findTrades(league.teams, myTeam, myTradePiece, league.cap, (m, t, a, b, s, c) => nbaTrade(m, t, a, b, s, c, league.taxScale), nbaTradeValue, { filters: shopFilters });
    setShopOffers(offers); setShopTried(true);
  };
  const acceptShopOffer = (o: FinderOffer) => {
    if (!league || !myTradePiece || deadlineBlock() || pickRuleBlock(league, o.teamId, o.sweeten)) return;
    const lg: NbaLeague = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, o.sweeten);
    const res = nbaTrade(lg.teams[myTeam], lg.teams[o.teamId], myTradePiece, o.playerId, o.sweeten, lg.cap, lg.taxScale);
    if (res === 'accepted') {
      slamFeed(`🤝 Trade finder deal done with ${label(o.teamId)}: ${o.playerName} arrives.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${o.playerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, o.teamId, o.playerId, pickRound);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ That offer went stale, shop him again.', ...f].slice(0, 6));
      setShopOffers([]); setShopTried(false);
    }
  };

  const resetCareer = () => {
    try {
      if (confirmedBytes.current === undefined) { setResetFailed(true); return; }
      if (localStorage.getItem(SAVE_KEY) !== confirmedBytes.current) {
        markSaveMoved();
        releaseSaveHold();
        return;
      }
      localStorage.removeItem(SAVE_KEY);
    } catch {
      setResetFailed(true);
      return;
    }
    confirmedBytes.current = null;
    setResetFailed(false);
    pendingSave.current = null;
    saveAcceptance.current = null;
    releaseSaveHold();
    namedStatsBytes.current = null;
    lastRound.current = null;
    roundHistory.current = null;
    setSaveWriteFailed(false);
    setRotationOpen(false); rotationReturn.current = false;
    setDraftClass(null); setDraftNight(null); setPicksLeft(0); setDraftAiBatchesLeft(null); setDraftError(''); draftPending.current = false;
    earnedUi.clear();
    setPhase('pick'); setLeague(null); setMyTeam(''); setThroughRound(null); setDateAdvanceNote(null);
    setMandate(null); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null); setTaxClose(null);
    setPresser(null); setPressTilt(0); setSeasonTradeLine(null);
    setGm(null); setGmOpen(null);
  };

  const reset = () => {
    if (!hasCareerSaveLock()) { resetCareer(); return; }
    if (resetHold.current) return;
    const release = holdPendingSave(() => false);
    resetHold.current = release;
    void withCareerSaveLock(SAVE_LOCK, () => {
      if (resetHold.current === release) resetCareer();
    }).catch(() => {
      if (resetHold.current === release) setResetFailed(true);
    }).finally(() => {
      if (resetHold.current === release) resetHold.current = null;
      release();
    });
  };

  /* Round 1018: the desk boxes. The first tap on one, on a save from before
     the desk, switches it on: the ledgers are opened from the league as it
     stands (every pick on the old lists kept) and saved with it. */
  const openDesk = (key: string | null) => {
    if (key !== null && !gm && league) {
      const desk = openNbaDesk(league, myTeam);
      const lg: NbaLeague = JSON.parse(JSON.stringify(league));
      syncNbaPicks(lg, nbaPicksOf(desk, lg));
      setGm(desk); setLeague(lg);
      persist({}, lg, myTeam);
    }
    setGmOpen(key);
  };
  const changeDesk = (next: GmDesk) => {
    setGm(next);
    persist({}, league, myTeam);
  };
  const deskFacts = (hub: FoHubFacts): NbaDeskFacts | null => league ? {
    teamId: myTeam, teamLabel: label(myTeam), seasonsPlayed, phase, hub, league,
    seasonOver: phase === 'recap', deskOn: gm !== null, clubName: label,
    say: line => setFeed(f => [line, ...f].slice(0, 6)),
    commit: (lg, desk, line) => {
      setGm(desk); setLeague(lg); slamFeed(line);
      persist({}, lg, myTeam);
    },
  } : null;

  if (saveMoved) return <SaveMovedNotice message="This franchise changed in another tab. Reload to continue." />;

  const saveNotice = (saveWriteFailed || resetFailed) && (
    <div role="alert" data-no-prerender className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
      {resetFailed && <p>Could not abandon the franchise on this device. Try again.</p>}
      {saveWriteFailed && <>
        <p>Franchise progress is not saved on this device. Keep this page open and retry.</p>
        <button type="button" onClick={retrySave} disabled={savePending} className="mt-2 min-h-11 min-w-11 rounded-full border border-destructive/50 px-3 font-bold">Retry save</button>
      </>}
    </div>
  );

  if (saveAcceptance.current && (savePending || saveWriteFailed)) {
    return <div className="space-y-4">
      {saveNotice}
      {savePending && <p role="status" data-no-prerender className="text-center text-sm text-muted-foreground">Saving franchise</p>}
    </div>;
  }

  if (phase === 'pick' || !league || !my) {
    return (
      <div className="space-y-4">
        {saveNotice}
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">Take over a front office</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Curated NBA roster snapshot with original simulation ratings. Run the cap, work the phones,
            survive the play-in, draft the future. Ages and contracts are simulated. Saves automatically.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Opening estimates use 2024-25 and 2025-26 regular seasons. Box scores only partly measure defense and roles; missing matches use a marked game prior.</p>
        </div>
        {startError && <p role="alert" className="text-xs text-destructive">{startError}</p>}
        {starting && <p role="status" className="text-xs text-muted-foreground">Loading opening ratings for {label(starting)}...</p>}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {NBA_TEAMS.map(t => (
            <button key={t.id} disabled={!!starting} onClick={() => void start(t.id)} className="rounded-lg border border-border bg-card px-2 py-2 text-left transition-all hover:scale-[1.02] hover:border-primary/60 disabled:opacity-50">
              <span className="block h-1.5 w-full rounded-full" style={{ background: t.color }} />
              <span className="mt-1.5 block truncate text-xs font-bold text-foreground">{t.city} {t.name}</span>
              <span className="block truncate text-[10px] text-muted-foreground">{EAST.includes(t.id) ? 'East' : 'West'}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const room = nbaCapRoom(my, league.cap);
  const strength = Math.round(nbaStrength(my));
  const last = lastRound.current;
  const playoffSeries = (season: number) => {
    const postseason = archivedRounds.find(row => row.season === season)?.postseason;
    if (!postseason) return null;
    return <details key={season} className="rounded-lg border border-border px-2">
      <summary className="cursor-pointer py-2.5 font-semibold">Playoff series</summary>
      <ul aria-label="Playoff series" className="grid max-h-64 gap-1 overflow-y-auto pb-2 sm:grid-cols-2">
        {postseason.series.map(row => (
          <li key={row.name + row.home} className="rounded-lg bg-muted/30 p-2 text-muted-foreground">
            <span className="block font-medium text-foreground">{row.name}</span>
            <span className={row.winner === row.home ? 'font-semibold text-foreground' : undefined}>{label(row.home)} {row.homeWins}</span>
            {' · '}
            <span className={row.winner === row.away ? 'font-semibold text-foreground' : undefined}>{label(row.away)} {row.awayWins}</span>
          </li>
        ))}
      </ul>
    </details>;
  };
  const regularCalendar = readFoRegularCalendar(league.regularCalendar, 'nba', league.season);
  const roundResults = <FoRoundResults completed={foCompletedRounds(league, NBA_ROUNDS)} history={roundHistory.current}
    lastRound={last ? { ...last, reports: restReports(last.rest) } : null}
    calendar={regularCalendar} archived={{ season: league.season, entries: archivedRounds, playoffSeries }} />;
  /* Round 722: the tax as it stands today, shown all season as a projection. */
  const view = nbaTaxView(my, league);

  /* Round 204: the facts each box carries, decided in src/lib/foHub.ts so
     the wording is harnessed rather than eyeballed. Ten of each conference
     reach the play-in bracket, so ten is the cut the table box warns
     about: eighth place is a seeding problem, eleventh is a season over.
     Round 1018: built here, above the recap, because the recap mounts the
     re-sign desk too. */
  const myConfName = EAST.includes(myTeam) ? 'East' : 'West';
  const confTable = nbaStandings(league, myConfName);
  const hubFacts: FoHubFacts = {
    roster: my.players.map(p => ({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    freeAgents: league.freeAgents.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    capRoom: room,
    /* Round 631: the box offers only men the sign path would take. */
    ledger: my,
    rosterMax: NBA_ROSTER_MAX,
    /* Round 722: the tax projection and the tip off floor, so the boxes can say so. */
    tax: { bill: view.bill, over: view.over },
    /* Round 1537: the floor only until tip off, the same gate as tipShort below. The
       league fills a short roster once, before round 1, and Waive stays open down to
       NBA_ROSTER_MIN all season, so passing it every round left a man waived after tip
       off reading "Filled on minimum deals at tip off" for the rest of the season, the
       box lit and a hurt star never named. */
    rosterFloor: league.round === 1 ? NBA_TIPOFF_MIN : undefined,
    wins: my.wins,
    losses: my.losses,
    period: league.round,
    periods: NBA_ROUNDS,
    playWord: 'Play',
    periodWord: 'round',
    /* A round here is a stretch of the whole league, not one fixture. */
    hasFixtures: false,
    nextOpponent: null,
    lastResult: null,
    place: confTable.findIndex(x => x.abbr === myTeam) + 1,
    cut: 10,
    tableName: myConfName,
    tradeLine: seasonTradeLine,
    titles,
  };

  /* ---------------- Round 180: the reload path after a firing ---------------- */
  if (phase === 'fired') {
    return (
      <div className="space-y-4">
        {saveNotice}
        {/* Round 187: the door shuts with one honest shake, nothing more. */}
        <div className="cm-loss-shake rounded-2xl border border-destructive/50 bg-card p-5 text-center">
          <CelebrationStyles />
          <p className="text-3xl">🪑</p>
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.1s' }}>Fired by {label(myTeam)}</p>
          <p className="cm-rise mt-2 text-sm text-muted-foreground" style={{ animationDelay: '0.35s' }}>{firedLine(seasonsPlayed, titles)}</p>
          <button onClick={reset} className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
            <RotateCcw className="h-4 w-4" /> Take another front office
          </button>
        </div>
        {roundResults}
      </div>
    );
  }

  if (phase === 'recap') {
    const finals = series.find(s => s.name === 'NBA Finals');
    const myConf = EAST.includes(myTeam) ? 'East' : 'West';
    const myRank = nbaStandings(league, myConf as 'East' | 'West').findIndex(t => t.abbr === myTeam) + 1;
    /* Round 187: the verdict curtain. Every string below is exactly what
       Round 180 wrote; stageVerdict only decides confetti and tone. */
    const staging = stageVerdict({ iAmChampion: champion === myTeam, fired });
    /* Round 824: the closed season's lines and awards. */
    const leaders = nbaLeaders(league, 3);
    const seasonAwards = (league.awards ?? []).find(a => a.season === league.season) ?? null;
    /* Round 1018: the season is over and the summer runs after the draft, so
       the re-sign desk is a box here, under the verdict. Open, it takes the
       screen, with a back button to the recap. */
    const recapDesk = gm && !fired ? deskFacts(hubFacts) : null;
    if (gm && recapDesk && gmPanelFor(NBA_RECAP_PANELS, gmOpen)) {
      return (
        <div className="space-y-4">
          {saveNotice}
          <GmDeskMount sport="nba" desk={gm} facts={recapDesk} panels={NBA_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {saveNotice}
        <div
          data-verdict-reveal
          className={cn(
            'relative overflow-hidden rounded-2xl border bg-card p-5 text-center',
            staging.cardTone === 'fired' ? 'border-destructive/50' : 'border-gold/50',
            staging.cardTone === 'title' && 'cm-win-pulse',
          )}
        >
          <CelebrationStyles />
          {staging.confetti && <ConfettiBurst seed={13} count={34} />}
          <Crown className="mx-auto h-10 w-10 text-gold" />
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.05s' }}>{label(champion)} win the {league.season} title</p>
          <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.3s' }}>
            {champion === myTeam
              ? 'Your roster. Your banner. Raise it.'
              : `Your ${label(myTeam)} finished ${my.wins}-${my.losses}, No. ${myRank} in the ${myConf}.`}
          </p>
          {/* Round 180: ownership's verdict on the mandate. */}
          {gradeLine && (
            <p className={cn('cm-slam mt-2 text-sm font-bold', fired ? 'text-destructive' : 'text-gold')} style={{ animationDelay: '0.5s' }}>{gradeLine}</p>
          )}
          {mandate && !fired && (
            <p className="cm-rise mt-1 text-[11px] text-muted-foreground" style={{ animationDelay: '0.7s' }}>Trust upstairs: {trust} of 100{trust <= 25 ? '. The seat is hot.' : '.'}</p>
          )}
          {/* Round 722: the tax, assessed at close, beside the results. */}
          {taxClose && (
            <p data-tax-close className={cn('cm-rise mt-2 text-[11px]', taxClose.bill > 0 ? 'text-destructive' : 'text-muted-foreground')} style={{ animationDelay: '0.75s' }}>
              {taxClose.bill > 0
                ? `💸 Luxury tax $${taxClose.bill}M: your $${taxClose.payroll}M payroll sat $${taxClose.over}M over the $${taxClose.line}M line${taxClose.repeater ? ' at repeater rates' : ''}. Ownership wrote the cheque and trust fell ${Math.abs(taxClose.trustDelta)}.`
                : `✅ Under the $${taxClose.line}M tax line by $${Math.abs(taxClose.over)}M. No cheque upstairs.`}
              {' '}
              {taxClose.payers > 0 && taxClose.biggest
                ? `${taxClose.payers} ${taxClose.payers === 1 ? 'club' : 'clubs'} paid tax this season, the biggest bill $${taxClose.biggest.bill}M (${label(taxClose.biggest.team)}).`
                : 'Nobody in the league paid tax this season.'}
            </p>
          )}
          {finals && (
            <p className="cm-tick-in mt-2 text-xs text-muted-foreground" style={{ animationDelay: '0.8s' }}>
              Finals: {label(finals.winner)} beat {label(finals.winner === finals.home ? finals.away : finals.home)} {Math.max(finals.homeWins, finals.awayWins)}-{Math.min(finals.homeWins, finals.awayWins)}
            </p>
          )}
          <div className="cm-rise mt-2 max-h-40 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground" style={{ animationDelay: '0.95s' }}>
            {series.filter(s => s.name !== 'NBA Finals').map((s, i) => (
              <p key={i}>{s.name}: {label(s.winner)} {s.winner === s.home ? s.homeWins : s.awayWins}-{s.winner === s.home ? s.awayWins : s.homeWins}</p>
            ))}
          </div>
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: '1.2s' }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Titles <b className="text-gold">{titles}</b></span>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Seasons <b className="text-primary">{seasonsPlayed}</b></span>
          </div>
          {/* Round 180: zero trust ends the save here instead of a draft. */}
          {fired ? (
            <div className="cm-loss-shake mt-4 rounded-2xl border border-destructive/50 bg-destructive/5 p-4">
              <p className="text-sm font-bold text-destructive">🪑 {firedLine(seasonsPlayed, titles)}</p>
              <button onClick={reset} className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <RotateCcw className="h-4 w-4" /> Take another front office
              </button>
            </div>
          ) : presser ? (
            /* Round 192: the room stands between the season and the draft.
               Answer it (or reload, which ends the scrum) to move on. */
            <div className="cm-rise mt-4 text-left" style={{ animationDelay: '1.35s' }}>
              {/* Round 530: the wrapper lands first and the card's own rise runs
                  from the same mark, so the box and its content arrive together. */}
              <GmPressCard presser={presser} onAnswer={answerPress} delay={1.35} />
            </div>
          ) : (
            <div className="cm-rise mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center" style={{ animationDelay: '1.35s' }}>
              <button onClick={startDraft} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <Briefcase className="h-4 w-4" /> Go to the draft
              </button>
              <ShareButtons
                gameName="NBA Front Office"
                gamePath="/nba-front-office"
                score={`${titles} titles in ${seasonsPlayed} seasons`}
                customText={`NBA Front Office 🏀 ${champion === myTeam ? `My ${label(myTeam)} just won it all!` : `${label(champion)} took the title.`} ${titles} banners in ${seasonsPlayed} seasons. douknowball.com/nba-front-office`}
              />
            </div>
          )}
        </div>
        {lastRound.current && (
          <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {roundHeadlines(lastRound.current).map((line, index) => <p key={index}>{line}</p>)}
          </div>
        )}
        {roundResults}
        {/* Round 824: the season in numbers, one box with three tabs. A save
            from before the round has no lines for this season and says so. */}
        {leaders ? (
          <FoSeasonStatsCard
            season={league.season}
            note={SIM_NOTE}
            qualifyLine={`To lead a table or win an award a man needs ${leaders.minGames} games this season, four in five of an average club's.`}
            awards={seasonAwards ? awardRows(seasonAwards, myTeam) : []}
            emptyAwards={unreadableAwards ? unreadableAwardHistory : 'No awards this season.'}
            leaders={([['Points', 'pts'], ['Rebounds', 'reb'], ['Assists', 'ast']] as const).map(([lab, col]) => ({
              label: lab,
              rows: leaders[col].map(r => ({ id: r.id, name: r.name, team: r.team, value: r.value, mine: r.team === myTeam })),
            }))}
            teamName={label(myTeam)}
            columns={['PPG', 'RPG', 'APG']}
            teamLines={nbaTeamLines(league, myTeam).map(l => ({
              id: l.id, name: l.name, g: l.g, values: [l.ppg, l.rpg, l.apg],
              tag: l.rookie ? '(rookie)' : l.gs * 2 < l.g ? '(bench)' : undefined,
            }))}
          />
        ) : (
          <p data-season-stats-pending className="rounded-2xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
            This save started before season lines were kept, so this season has none. Lines and awards start with next season's tip off.
          </p>
        )}
        {gm && recapDesk && (
          <GmDeskMount sport="nba" desk={gm} facts={recapDesk} panels={NBA_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        )}
      </div>
    );
  }

  if (phase === 'draft' && draftClass) {
    /* Round 1540: a night on the desk for this season, or one just finished whose summer has rolled the season,
       draws the earned screen; a block that breaks mid draft answers null with the round still 20, and the old
       screen below runs the draft the old way. */
    const earnedStage = earnedUi.stage(earnedNight, league.round === 1);
    const matchingProspects = draftPosition ? draftClass.filter(prospect => prospect.pos === draftPosition) : draftClass;
    const orderedProspects = earnedStage || gm
      ? [...matchingProspects].sort((a, b) => gradeOf(b) - gradeOf(a) || a.id.localeCompare(b.id))
      : matchingProspects;
    const board = draftPosition ? orderedProspects : orderedProspects.slice(0, 14);
    const positionFilter = draftClass.length > 0 ? {
      positions: draftClass.map(prospect => prospect.pos), value: draftPosition, onChange: setDraftPosition,
      matches: matchingProspects.length, labels: { C: 'Center', F: 'Forward', G: 'Guard' },
    } : undefined;
    if (earnedStage) {
      const left = earnedNight ? slotsLeftFor(earnedNight.slots, earnedNight.made, myTeam).length : 0;
      const done = earnedUi.done;
      return (
        <div className="space-y-4">
          {saveNotice}
          <CelebrationStyles />
          <GmEarnedDraftScreen
            year={earnedNight ? earnedNight.order.draftYear : done?.year ?? league.season}
            stage={earnedStage}
            lotteryLine="Lottery night first."
            chances={earnedChances}
            lines={earnedNight ? nbaDraftHeading(earnedNight, myTeam) : done?.lines ?? []}
            help={earnedNight ? nbaDraftHelp(earnedNight, myTeam, earnedChances) : done?.help ?? []}
            lottery={earnedNight && earnedStage === 'lottery' ? {
              order: earnedNight.order, myClub: myTeam, labelOf: nbaDraftTileLabel,
              rules: draftRulesFor('nba', earnedNight.order.draftYear), lottery: nbaGamePickRules().lottery,
              seen: earnedUi.seen(earnedNight), onContinue: pressContinue, continueLabel: 'Continue to the draft',
            } : null}
            run={earnedUi.run}
            choices={board.map(pr => ({ id: pr.id, name: pr.name, sub: `${pr.pos} · age ${pr.age}`, grade: gradeOf(pr) }))}
            positionFilter={positionFilter}
            onPick={pressPick}
            staff={left > 0 ? { label: `Let your staff make your ${left === 1 ? 'pick' : `${left} picks`}`, onPress: pressStaff } : null}
            finish={earnedNight && left === 0 ? {
              label: draftComplete ? 'Start offseason' : league.draftRngVersion === 1 ? 'Finish the draft' : 'Finish the draft and the summer',
              onPress: draftComplete ? startDraftOffseason : pressStaff,
            } : null}
            finishLine={draftComplete ? 'The draft is saved. The offseason is ready.' : 'Every pick of the draft is in. The summer still has to run.'}
            onLeave={leaveEarned}
            error={earnedUi.error}
          />
          {feed.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
              {feedRows(feed.slice(0, 4), `${league.season}:e${picksLeft}`)}
            </div>
          )}
        </div>
      );
    }
    /* Round 530: after the last pick the offseason has run and the season
       has rolled, so the heading reads the season as it stands rather than
       one on from it, and the board is put away: no picks, no grid, just the
       card and its Continue button. */
    const draftDone = picksLeft <= 0 && league.round === 1;
    const noRights = (nbaDraftCapital(my) ?? 0) === 0;
    const availablePicks = Math.min(picksLeft, nbaDraftCapital(my) ?? 0);
    const needsExit = draftComplete || (!draftNight && (picksLeft <= 0 || noRights));
    return (
      <div className="space-y-4">
        {saveNotice}
        <CelebrationStyles />
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">The {draftDone ? league.season : league.season + 1} Draft</p>
          {draftDone ? (
            <p className="mt-1 text-xs text-muted-foreground">
              That is your draft done. The offseason has run and the new season is set up on the hub.
            </p>
          ) : !draftComplete && (
            <p className="mt-1 text-xs text-muted-foreground">
              You hold <b className="text-gold">{availablePicks}</b> pick{availablePicks === 1 ? '' : 's'}. Scout grades carry error.
            </p>
          )}
        </div>
        {draftNight && <DraftNightCard night={draftNight} onContinue={draftDone ? leaveDraft : undefined} />}
        {draftError && <p role="alert" className="text-xs text-destructive">{draftError}</p>}
        {needsExit && <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="text-xs text-muted-foreground">{draftDone ? 'Your new season is ready.'
            : draftComplete ? 'The draft is saved. The offseason is ready.'
            : league.draftRngVersion === 1 ? 'You have no selections remaining. Finish the league draft.'
            : 'You have no selections remaining. Finish the league draft and offseason to start the next season.'}</p>
          <button onClick={draftComplete ? startDraftOffseason : draftWithoutPicks}
            className="mt-3 min-h-11 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">
            {draftDone ? 'Continue to the hub' : draftComplete ? 'Start offseason'
              : league.draftRngVersion === 1 ? 'Finish the draft' : 'Finish draft and offseason'}
          </button>
        </div>}
        {!draftDone && !noRights && draftClass.length === 0 && <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p role="alert" className="text-xs text-muted-foreground">This saved draft has no prospects left. Generate a new simulated class to use your remaining rights.</p>
          <button onClick={recoverDraftClass} className="mt-3 min-h-11 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">Generate replacement class</button>
        </div>}
        {!draftDone && !noRights && positionFilter && <DraftProspectPositionFilter {...positionFilter} />}
        {!draftDone && !noRights && <div key={draftPosition} className="grid max-h-96 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {board.map(pr => (
            <button key={pr.id} onClick={() => draftPick(pr.id)} className="flex min-h-11 items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-left hover:border-primary/60">
              <span>
                <span className="block text-sm font-bold text-foreground">{pr.name}</span>
                <span className="block text-[10px] text-muted-foreground">{pr.pos} · age {pr.age}</span>
              </span>
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-sm font-black text-primary">{gradeOf(pr)}</span>
            </button>
          ))}
        </div>}
        {feed.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {/* Keyed on the pick count so each pick's news ticks in, and on the
                season so the offseason lines after the last pick do too. */}
            {feedRows(feed.slice(0, 4), `${league.season}:d${picksLeft}`)}
          </div>
        )}
      </div>
    );
  }

  const t = NBA_TEAM_MAP.get(myTeam)!;

  const tiles = foHubTiles(hubFacts);
  /* Round 1018: the desk's boxes sit under the board's own; a desk panel open hides the board's boxes. */
  const hubDesk = deskFacts(hubFacts);
  const deskPanelOpen = gmPanelFor(NBA_DESK_PANELS, gmOpen) !== null;
  const openPanel = (key: FoPanelKey) => { setCutArmed(null); setGmOpen(null); setTab(key === 'play' ? 'round' : key); };
  /* Round 631: dead money on the payroll line, only when there is any. */
  const dead = deadCapUsed(my);
  /* Round 631: at the engine's floor every Waive waits, at its ceiling every Sign does, and both say why. */
  const cutBlock = cutRefusal(my, NBA_ROSTER_MIN);
  const fullBlock = rosterFullRefusal(my, NBA_ROSTER_MAX);
  /* Round 722: the season tips off on fourteen to fifteen men. Above fifteen
     the first round waits on a waiver; below fourteen the league fills in. */
  const tipBlock = league.round === 1 ? nbaTipOffRefusal(my) : null;
  const restPlan = tab === 'round' ? nbaRestPlan(league, myTeam) : null;
  const restChoices = tab === 'round' ? nbaRestCandidates(league, myTeam) : [];
  const restPreview = restPlan ? nbaRestPreview(league, myTeam) : null;
  const tipShort = league.round === 1 ? Math.max(0, NBA_TIPOFF_MIN - my.players.length) : 0;
  const dateChoices = regularCalendar && tab === 'round'
    ? Array.from({ length: Math.max(0, lastNbaDateAdvanceRound(league, myTeam, gm) - league.round) }, (_, index) => league.round + index + 1)
      .flatMap(round => {
        const window = foRegularRoundWindow(regularCalendar, round);
        return window ? [{ round, label: shortDate(window.end) }] : [];
      })
    : [];
  const selectedDate = dateChoices.find(option => option.round === throughRound);
  const tipPayroll = nbaTipOffPayroll(my, league.cap);
  const tipTax = view.pending ? null : nbaTaxBill(tipPayroll, league.cap, view.repeater, league.taxScale);
  const apronNote = nbaApronNote(my, league.cap, league.taxScale);
  const panelTitle = tiles.find(x => (x.key === 'play' ? 'round' : x.key) === tab)?.title ?? '';

  return (
    <div className="space-y-4">
      {saveNotice}
      <CelebrationStyles />
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="rounded-full px-3 py-1 font-bold text-white" style={{ background: t.color }}>{label(myTeam)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{league.season} · Round {league.round}/{NBA_ROUNDS}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Record <b className="text-foreground">{my.wins}-{my.losses}</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Strength <b className="text-primary">{strength}</b></span>
        <span className={cn('rounded-full border border-border bg-card px-3 py-1', room < 5 ? 'text-destructive' : 'text-muted-foreground')}>Cap room <b>${room}M</b></span>
        {/* Round 722: the projected bill, all season. */}
        <span data-tax-chip className={cn('rounded-full border border-border bg-card px-3 py-1', view.bill > 0 ? 'text-destructive' : 'text-muted-foreground')}>{view.pending ? 'Tax inactive' : 'Current tax est.'} <b>{view.pending ? 'this season' : view.bill > 0 ? `$${view.bill}M` : 'none'}</b></span>
      </div>
      {regularCalendar && <div className="text-center text-xs"><FoRoundWindow calendar={regularCalendar} round={league.round} label="Upcoming modeled round window" /></div>}

      {/* Round 180: the owner card, always visible on the hub. */}
      {mandate && (
        <OwnerMandateCard
          mandate={mandate}
          trust={trust}
          pace={league.round > 1 && league.round <= NBA_ROUNDS
            ? mandatePace(mandate, my.wins, (league.round - 1) / NBA_ROUNDS,
                nbaStandings(league, EAST.includes(myTeam) ? 'East' : 'West').slice(0, 8).some(x => x.abbr === myTeam))
            : null}
        />
      )}

      {/* Round 192: the introduction presser waits on the hub until answered. */}
      {presser && <GmPressCard presser={presser} onAnswer={answerPress} />}

      {/* Round 204: boxes, not pills. Each one already tells you the thing
          you used to have to tap to find out. */}
      {tab === null
        ? !deskPanelOpen && <FoHubTiles tiles={tiles} onOpen={openPanel} />
        : <FoPanelHeader title={panelTitle} onBack={() => setTab(null)} />}
      {tab === null && hubDesk && (
        <GmDeskMount sport="nba" desk={gm ?? readGmDesk(undefined)} facts={hubDesk} panels={NBA_DESK_PANELS}
          open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
      )}

      {feed.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
          {feedRows(feed.slice(0, 5), `${league.season}:r${league.round}`)}
        </div>
      )}

      {tab === 'team' && (
        rotationOpen ? <NbaRotationPanel
          team={my}
          onPick={(slot, id) => updateRotation(slot, id)}
          onAuto={() => updateRotation()}
          onBack={() => { rotationReturn.current = true; setRotationOpen(false); }}
        /> :
        <div className="rounded-2xl border border-border bg-card p-3">
          {/* Round 722: the shared cap panel, the NBA's tax and tip off floor passed as its descriptor. */}
          <FoCapPanel
            headline={`Payroll $${nbaCapUsed(my)}M of $${league.cap}M (current)`}
            dead={dead}
            note={capNote()}
            tax={view}
            roster={{ count: my.players.length, floor: NBA_TIPOFF_MIN, max: NBA_ROSTER_MAX, minContract: nbaMinContract(league.cap) }}
          />
          {tipShort > 0 && (
            <div data-nba-tipoff-forecast className="mb-3 rounded-lg border border-border bg-background p-2 text-center text-[11px] text-muted-foreground">
              <p>No other moves: {tipShort} minimum contract{tipShort === 1 ? '' : 's'} at ${nbaMinContract(league.cap)}M add{tipShort === 1 ? 's' : ''} ${Math.round((tipPayroll - view.payroll) * 10) / 10}M at tip-off.</p>
              <p>Tip-off payroll <b className="text-foreground">${tipPayroll}M</b>. {tipTax == null ? 'No tax this season; starts next season.' : <>Tax estimate <b className="text-foreground">${tipTax}M</b>.</>}</p>
            </div>
          )}
          <button ref={rotationOpener} type="button" onClick={() => setRotationOpen(true)} className="mb-3 min-h-[44px] w-full rounded-lg border border-primary/50 bg-primary/10 px-3 text-xs font-bold text-primary">Set rotation</button>
          <p data-rating-legend className="mb-3 text-[11px] text-muted-foreground">
            OVR, ages, potential and contracts are simulated. {my.players.some(p => openingEvidence(p))
              ? 'Opening estimates use 2024-25 and 2025-26 regular-season inputs. e means limited defense and role evidence. Later changes come from this save.'
              : 'Existing save ratings and progression are kept. Generated players use game ratings.'}
          </p>
          {cutBlock && <p data-cut-block className="mb-2 text-center text-[10px] text-destructive">{cutBlock}</p>}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => {
              /* Round 631: the cost is on screen before the second tap. */
              const cost = deadMoneyFor(p);
              const arming = cutArmed === p.id;
              return (
              <div key={p.id} data-roster-row={p.id} className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <div className="flex items-center justify-between">
                <span className="min-w-0">
                  <span className={cn('block truncate font-bold', p.out > 0 ? 'text-destructive' : 'text-foreground')}>{p.name} {p.out > 0 ? `(out ${p.out}r)` : ''}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · ${p.salary}M x{p.years}</span>
                  {ratingNote(p)}
                  {/* Round 824: this save's awards, on his card. The names are
                      real, so each one says it is a sim award, never the real one.
                      Round 1566: the shared badge, the NFL roster's (12 px, wraps). */}
                  <FoAwardBadge awards={p.awards ?? []} league="NBA" />
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}{ratingMarker(p)}</b>
                  <button
                    onClick={() => setCutArmed(arming ? null : p.id)}
                    disabled={!!cutBlock}
                    title={cutBlock ?? `Waive him and $${cost.now}M stays on this season's cap`}
                    className={cn('rounded-full border border-border px-2 py-0.5 text-[10px] disabled:opacity-40',
                      arming ? 'text-foreground' : 'text-muted-foreground hover:border-destructive hover:text-destructive')}
                  >
                    {arming ? 'Keep' : `Waive, $${cost.now}M dead`}
                  </button>
                </span>
                </div>
                {arming && (
                  <div className="mt-1.5 rounded-lg border border-destructive/50 bg-destructive/10 p-2 space-y-1.5" data-cut-confirm>
                    <p className="text-[10px] text-foreground">
                      Waive {p.name}? ${cost.now}M of his ${p.salary}M stays on this season's cap as dead money
                      {cost.next > 0 ? `, and $${cost.next}M lands on next season's` : ''}. He goes to the pool and you cannot sign him back until the offseason.
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => doRelease(p.id)}
                        className="flex-1 rounded-lg bg-destructive px-2 py-1 text-[10px] font-bold text-destructive-foreground hover:opacity-90"
                      >
                        Waive him
                      </button>
                      <button
                        onClick={() => setCutArmed(null)}
                        className="flex-1 rounded-lg bg-secondary px-2 py-1 text-[10px] font-bold text-foreground hover:opacity-90"
                      >
                        Keep him
                      </button>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'market' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">Free agents (cap room ${room}M). A man you waived waits until next season.</p>
          {fullBlock && <p data-sign-block className="mb-2 text-center text-[10px] text-destructive">{fullBlock}</p>}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...league.freeAgents].sort((a, b) => b.ovr - a.ovr).map(p => {
              /* Round 631: the engine's own refusal, so the button is never
                 live when pressing it would do nothing. */
              const refusal = signRefusal(my, p.id, CUT_SAID);
              return (
              <div key={p.id} data-fa-row={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="block truncate font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · wants ${p.salary}M</span>
                  {ratingNote(p)}
                  {refusal && <span className="block text-[10px] text-destructive">{refusal}</span>}
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}{ratingMarker(p)}</b>
                  <button onClick={() => doSign(p.id)} disabled={p.salary > room || !!refusal || !!fullBlock} title={refusal ?? fullBlock ?? undefined} className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40">Sign</button>
                </span>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'trade' && (
        <div className="rounded-2xl border border-border bg-card p-3 space-y-2">
          {/* Round 722: the apron rule, when it binds on this club. */}
          {apronNote && <p data-apron-note className="text-center text-[10px] text-destructive">{apronNote}</p>}
          {/* Round 1018: with the desk on, the deadline shuts this screen too. */}
          {gm && nbaDeadlineRefusal(league) && <p data-nba-deadline className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-center text-xs font-semibold">🔒 {nbaDeadlineRefusal(league)}</p>}
          {gm && !nbaDeadlineRefusal(league) && <p data-nba-deadline className="text-center text-[11px] text-muted-foreground">Trade deadline: the break after round {nbaTradeWindow(league).deadlineAfter} is the last chance, and deals shut once round {nbaTradeWindow(league).deadlineAfter + 1} is played. Packages with picks are on the Trade desk box.</p>}
          {/* Round 82: Trade Finder, shop a player and let the league bid */}
          <div className="rounded-xl border border-gold/30 bg-gold/5 p-2.5 space-y-2">
            <p className="text-center text-[11px] font-bold text-foreground">🔍 Trade Finder</p>
            <p className="text-center text-[10px] text-muted-foreground">Pick one of your players and shop him. Only deals the AI genuinely accepts show up, cap checked.</p>
            {/* Round 851: every man, not the top 8, in a list that scrolls inside the
                card (the same shape the NHL board takes in Round 830). */}
            <div data-trade-shop-list className="grid max-h-60 grid-cols-2 gap-1 overflow-y-auto">
              {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => (
                <button key={p.id} onClick={() => selectTradePlayer(p.id)} className={cn('flex items-center justify-between rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                  <span className="min-w-0 text-left"><span className="block truncate text-foreground">{p.name} ({p.pos})</span>{ratingNote(p)}</span><b className="shrink-0 text-primary">{p.ovr}{ratingMarker(p)}</b>
                </button>
              ))}
            </div>
            <TradeFinderFilters teams={league.teams} myTeam={myTeam} filters={shopFilters} onChange={changeShopFilters} />
            <button onClick={doShop} disabled={!myTradePiece} className="w-full rounded-full bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground disabled:opacity-40">
              Shop him around the league
            </button>
            {shopTried && shopOffers.length === 0 && (
              <p role="status" className="text-center text-[10px] text-muted-foreground">
                {shopFilters.position || shopFilters.noSalaryIncrease || shopFilters.keepPicks
                  ? 'No offers match your filters. Try changing them or shop another player.'
                  : 'Nobody bit. Shop another player or build a deal below.'}
              </p>
            )}
            {shopOffers.map(o => (
              <div key={o.teamId + o.playerId} className="flex items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-[11px]">
                <span className="min-w-0">
                  <span className="block truncate text-foreground"><b>{o.teamId}</b> offer: {o.playerName} ({o.playerPos}) <b className="text-primary">{o.playerOvr}</b></span>
                  <TradeFinderOfferDetails offer={o} outgoingSalary={my.players.find(p => p.id === myTradePiece)?.salary ?? o.playerSalary} />
                </span>
                <button onClick={() => acceptShopOffer(o)} className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[9px] font-bold text-primary-foreground">Accept</button>
              </div>
            ))}
          </div>
          <p className="text-center text-[10px] font-bold uppercase text-muted-foreground pt-1">Or build your own deal</p>
          <div className="flex flex-wrap items-center justify-center gap-1">
            {NBA_TEAMS.filter(x => x.id !== myTeam).map(x => (
              <button key={x.id} onClick={() => setTradePartner(x.id)} className={cn('rounded-full border px-2 py-0.5 text-[10px] font-bold', tradePartner === x.id ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                {x.id}
              </button>
            ))}
          </div>
          {/* Round 190: an open call takes over the desk until it ends. */}
          {talks && (() => {
            const minePiece = my.players.find(p => p.id === talks.myPieceId);
            return minePiece ? (
              <TradeTalksCard
                talks={talks.state}
                partnerLabel={label(talks.partner)}
                mine={minePiece}
                onAccept={acceptTalks}
                onStandFirm={standFirmTalks}
                onWalkAway={() => setTalks(null)}
              />
            ) : null;
          })()}
          {tradePartner && !talks && (
            <>
              <p className="text-center text-[10px] text-muted-foreground">1. Pick who YOU send. 2. Tap who you want back and open talks. The other GM counters like a person: a pick to close the gap, a lesser man instead, or the dial tone.</p>
              <div className="grid grid-cols-2 gap-2">
                <div data-trade-send-list className="max-h-80 space-y-1 overflow-y-auto">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You send</p>
                  {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => (
                    <button key={p.id} onClick={() => selectTradePlayer(p.id)} className={cn('flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                      <span className="min-w-0 text-left"><span className="block truncate text-foreground">{p.name} ({p.pos})</span>{ratingNote(p)}</span><b className="shrink-0 text-primary">{p.ovr}{ratingMarker(p)}</b>
                    </button>
                  ))}
                </div>
                <div data-trade-get-list className="max-h-80 space-y-1 overflow-y-auto">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You get ({tradePartner})</p>
                  {[...league.teams[tradePartner].players].sort((a, b) => b.ovr - a.ovr).map(p => {
                    /* Round 631: the trade paths refuse a man you let go this season, so the screen says so. */
                    const back = tradeRefusal(my, p.id, CUT_SAID);
                    return (
                    <div key={p.id} data-trade-row={p.id} className="flex items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1 text-[11px]">
                      <span className="min-w-0">
                        <span className="block truncate text-foreground">{p.name} ({p.pos}) <b className="text-primary">{p.ovr}{ratingMarker(p)}</b></span>
                        {ratingNote(p)}
                        {back && <span className="block text-[9px] text-destructive">{back}</span>}
                      </span>
                      <button onClick={() => openTradeTalks(p.id)} disabled={!myTradePiece || !!back} title={back ?? undefined} className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-bold text-primary-foreground disabled:opacity-40">Open talks</button>
                    </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'round' && (
        <>
          <div className="rounded-2xl border border-gold/40 bg-card p-4 text-center">
          <p className="mb-2 text-sm text-foreground">Each round simulates a stretch of games across the league.</p>
          {/* Round 722: tip off waits on a legal roster, and says what the league will do about a short one. */}
          {tipBlock && <p data-tipoff-block className="mb-2 text-[11px] text-destructive">{tipBlock}</p>}
          {!tipBlock && tipShort > 0 && (
            <p data-tipoff-short className="mb-2 text-[11px] text-muted-foreground">
              {tipShort} short of the {NBA_TIPOFF_MIN} man floor. At tip off the league fills the gap on minimum deals (${nbaMinContract(league.cap)}M each), so sign who you want first.
            </p>
          )}
          {(restChoices.length > 0 || restPlan) && (
            <div className="mx-auto mb-3 max-w-sm text-left">
              <label className="block text-xs font-semibold">
                Rest a starter
                <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={restPlan?.playerId ?? ''} onChange={event => {
                    const next = setNbaRestPlan(league, myTeam, event.target.value);
                    if (next === league) return;
                    setLeague(next);
                    persist({}, next, myTeam);
                  }}>
                  <option value="">Usual rotation</option>
                  {restPlan && !restChoices.some(player => player.id === restPlan.playerId) && (
                    <option value={restPlan.playerId} disabled>Saved choice unavailable</option>
                  )}
                  {restChoices.map(player => <option key={player.id} value={player.id}>{player.name} · {player.ovr} OVR</option>)}
                </select>
              </label>
              <p className="mt-1 text-xs text-muted-foreground">A rested starter sits out this round and avoids a new simulated injury. Your usual rotation resumes after the round.</p>
              {restPreview ? <p className="mt-1 text-xs text-muted-foreground" data-nba-rest-preview>
                {restPreview.cover.name} moves into the starting five after scheduled injury returns. Estimated team strength {restPreview.usualStrength.toFixed(2)} usual · {nbaStrength(restPreview.lineup).toFixed(2)} with rest. New injuries{tipShort > 0 ? ' or minimum signings' : ''} can change the lineup.
              </p> : restPlan && <p className="mt-1 text-xs text-muted-foreground">The saved choice is unavailable. Your usual rotation will play.</p>}
            </div>
          )}
          <button onClick={playRound} disabled={!!tipBlock || savePending || saveWriteFailed} aria-busy={savePending} title={tipBlock ?? undefined} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40">
            <ShieldHalf className="h-4 w-4" /> {savePending ? 'Saving franchise' : league.round >= NBA_ROUNDS ? 'Final stretch + playoffs' : `Play Round ${league.round}`}
          </button>
          {dateChoices.length > 0 && (
            <div className="mx-auto mt-3 max-w-sm space-y-2 text-left">
              <label className="block text-xs font-semibold">
                Advance through date
                <select value={selectedDate?.round ?? ''} onChange={event => setThroughRound(Number(event.target.value) || null)}
                  disabled={!!tipBlock || savePending || saveWriteFailed}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="">Choose a modeled date</option>
                  {dateChoices.map(option => <option key={option.round} value={option.round}>{option.label} · Round {option.round}</option>)}
                </select>
              </label>
              <p className="text-xs text-muted-foreground">Stops after a new injury or staff offer. A rest choice applies only to the first round.</p>
              <button type="button" disabled={!selectedDate || !!tipBlock || savePending || saveWriteFailed}
                onClick={() => { if (selectedDate) playThrough(selectedDate.round); }}
                className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold disabled:opacity-50">Play through date</button>
            </div>
          )}
          {dateAdvanceNote && <p role="status" className="mt-2 text-xs text-muted-foreground">{dateAdvanceNote}</p>}
          <p className="mt-2 text-[10px] text-muted-foreground">The season ends with the play-in for seeds 7 to 10, then best-of-7 rounds to the Finals.</p>
          </div>
          {roundResults}
        </>
      )}

      {tab === 'standings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['East', 'West'] as const).map(conf => (
              <div key={conf}>
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{conf}</p>
                {nbaStandings(league, conf).map((x, i) => (
                  <div key={x.abbr} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', x.abbr === myTeam ? 'bg-gold/10' : '')}>
                    <span className={cn(i < 6 ? 'font-semibold text-foreground' : i < 10 ? 'text-foreground' : 'text-muted-foreground')}>
                      {i + 1}. {label(x.abbr)}{i >= 6 && i < 10 ? ' (play-in)' : ''}
                    </span>
                    <span className="text-muted-foreground">{x.wins}-{x.losses}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {/* Round 824: the league's history in this save, newest first: the
              champion and the season's awards, with what your club won. */}
          {unreadableAwards && <p role="status" className="text-center text-xs text-muted-foreground">{unreadableAwardHistory}</p>}
          {(league.awards ?? []).length > 0 && (() => {
            const history = [...(league.awards ?? [])].reverse();
            const ours = history.reduce((n, a) => n + AWARD_ORDER.reduce((m, k) => m + (k === 'allLeague' ? a.allLeague : a[k] ? [a[k]!] : []).filter(x => x.team === myTeam).length, 0), 0);
            return (
              <div data-award-history className="mt-3 border-t border-border pt-2">
                <p className="text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Award history, this save</p>
                <p className="mb-1 text-center text-[10px] text-muted-foreground">
                  {ours > 0 ? `Your club has won ${ours} award${ours === 1 ? '' : 's'} here.` : 'Your club has not won an award here yet.'} Sim seasons, not real NBA history.
                </p>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {history.slice(0, 8).map(a => {
                    const champ = league.champions.find(c => c.season === a.season)?.team;
                    const bits = [
                      champ ? `Champions ${champ}` : null,
                      a.mvp ? `MVP ${a.mvp.name} (${a.mvp.team})` : null,
                      a.roy ? `Rookie ${a.roy.name} (${a.roy.team})` : null,
                      a.dpoy ? `Defense ${a.dpoy.name} (${a.dpoy.team})` : null,
                      a.sixth ? `Sixth man ${a.sixth.name} (${a.sixth.team})` : null,
                    ].filter(Boolean);
                    return (
                      <p key={a.season} className="text-[10px] text-muted-foreground">
                        <b className="text-foreground">{a.season}</b> · {bits.join(' · ')}
                        {a.allLeague.length > 0 && <> · All-League {a.allLeague.map(m => m.name).join(', ')}</>}
                      </p>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          <NbaEarnedDraftHistory entries={archivedDrafts} clubName={label} />
          <NbaOrdinaryDraftHistory entries={ordinaryDrafts} clubName={label} />
        </div>
      )}

      <div className="text-center">
        <button onClick={reset} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-destructive">
          <RotateCcw className="h-3 w-3" /> Abandon franchise and restart
        </button>
      </div>
    </div>
  );
}
