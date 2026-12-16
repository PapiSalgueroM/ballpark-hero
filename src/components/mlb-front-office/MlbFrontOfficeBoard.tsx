import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DraftNightCard } from '@/components/front-office-shared/DraftNightCard';
import { DraftProspectPositionFilter } from '@/components/front-office-shared/DraftProspectPositionFilter';
import { buildDraftNight } from '@/lib/draftNight';
import type { DraftNight } from '@/lib/draftNight';
import { Briefcase, Crown, RotateCcw, ShieldHalf } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import { CareerSaveGate } from '@/components/CareerSaveGate';
import { keepFrontOfficeRecap } from '@/components/front-office-shared/keepFrontOfficeRecap';
import { useLocalCareerSave, type LocalCareerSave } from '@/hooks/useLocalCareerSave';
import { MLB_TEAMS, MLB_TEAM_MAP } from '@/data/conquestDataMlb';
import {
  initMlbLeague, simMlbRound, mlbStandings, runMlbPlayoffs, mlbOffseason,
  mlbDraftClass, mlbProspectToPlayer, mlbStrength, mlbCapUsed, mlbCapRoom,
  mlbRelease, mlbSign, mlbTrade, mlbTradeValue, mlbAiMoves, AL, NL, MLB_DIVISIONS, MLB_PLAYER_POSITIONS,
  MLB_ROUNDS, MLB_GAMES_PER_ROUND, MLB_PROTECTED_STARTERS, MLB_ROTATION_RISK_REDUCTION, mlbRotationChoices, mlbRotationPlanned, setMlbRotationPlan,
  MLB_OCTOBER_REST_GAMES, mlbOctoberPlanMode, mlbOctoberRotationPlanned, mlbOctoberShortRestRating,
  mlbStrengthUnits, readMlbOctoberReceipt, setMlbOctoberRotation,
  mlbBullpenPreview, setMlbBullpenCall, type MlbBullpenCall,
  mlbDevelopmentChoices, mlbDevelopmentPlan, mlbDevelopmentPreview, mlbDevelopmentUsed, readMlbDevelopmentReceipt, setMlbDevelopmentStart,
  type MlbDevelopmentReceipt,
  type MlbLeague, type MlbProspect, type MlbSeriesResult, type MlbRotationReceipt, mlbExecuteTalksTrade,
  ensureMlbLeagueIds, mlbRosterMin, mlbRosterMax, mlbSimReads, isPitcher, mlbOverLimit, mlbSalaryFor,
  type MlbGmPlayer,
  mlbDraftCapital, mlbConsumeDraftPick, mlbAiDraftPicks, mlbActivePlayers, mlbIsInTripleA, mlbFarmChoice, mlbMoveFarmPlayer,
} from '@/lib/mlbFrontOffice';
import { appendFoRoundHistory, foCompletedRounds, foRatingChanges, readFoRoundGameOutcomes, readFoRoundHistory, readFoRoundInjuryReceipt, type FoRoundHistory, type FoRoundRecord } from '@/lib/foRoundHistory';
import { archiveMlbFoRounds, readMlbFoRoundArchive } from '@/lib/mlbFoRoundArchive';
import { appendMlbDraftArchive, readMlbDraftArchive, type MlbDraftSigning } from '@/lib/mlbFoDraftArchive';
import { mlbSeasonRuns, readMlbRoundScoredMatches } from '@/lib/mlbFoRoundRuns';
import { MlbOctoberScores } from './MlbOctoberScores';
import { MlbDraftHistory } from './MlbDraftHistory';
import { FoRoundResults } from '@/components/front-office-shared/FoRoundResults';
import { FoRoundWindow } from '@/components/front-office-shared/FoRoundWindow';
import { createFoRegularCalendar, foRegularRoundWindow, readFoRegularCalendar } from '@/lib/foRegularCalendar';
import { shortDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import { FoRoundOpponents } from '@/components/front-office-shared/FoRoundOpponents';
/* Round 631: a DFA costs dead money and the man cannot come back this season. */
import { deadMoneyFor, deadCapUsed, signRefusal, cutRefusal, rosterFullRefusal, tradeRefusal } from '@/lib/frontOfficeCuts';
/* Round 531: the tax line on screen says which day its figure was read. */
import { capNote } from '@/lib/leagueCaps';
import { leagueNames } from '@/lib/foNames';
import { foldName } from '@/lib/careerGuess';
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
  firedLine, seriesPostseason, FO_TRUST_START, type OwnerMandate, type FoSportWords,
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
import { foHubTiles, type FoPanelKey } from '@/lib/foHub';
import { FoHubTiles, FoPanelHeader } from '@/components/front-office-shared/FoHubTiles';
import { mlbLeagueSeeds } from '@/lib/mlbFrontOffice';
import tradeRosterStyles from './MlbTradeRoster.module.css';
/* Round 1020: the GM desk (staff, the re-sign desk, the pick ledger, packages
   and the deadline), the shape Round 987 gave the NHL. One optional `gm`
   field on the save; absent, the board plays exactly as before. */
import { GmDeskMount } from '@/components/front-office-shared/GmDeskMount';
import { type GmDesk, gmPanelFor, readGmDesk } from '@/lib/gmDesk';
import { gmStaffLevel } from '@/lib/gmStaff';
import {
  MLB_NO_PICK_TRADES, mlbContractsOf, mlbDeadlineRefusal, mlbDeskAfterRound, mlbDeskEdges, mlbDeskFinderTrade, mlbDeskOffseason,
  mlbDeskRoundOptions, mlbNoteArrivals, mlbPicksOf, mlbScoutRead, mlbStaffOf, mlbTradeWindow, openMlbDesk, syncMlbPicks,
} from '@/lib/mlbGmDesk';
import { MLB_DESK_PANELS, MLB_RECAP_PANELS, MlbDeskHelp, type MlbDeskFacts } from '@/components/mlb-front-office/MlbGmDesk';
import { isSimulationWorldId, newSimulationWorldId } from '@/lib/simulationWorldId';
import { isSavedFrontOfficePostseason } from '@/lib/frontOfficeSave';

/* Round 180: 'fired' is new. Zero trust upstairs ends the save. */
type Phase = 'pick' | 'hub' | 'draft' | 'recap' | 'fired';
type Tab = 'team' | 'market' | 'trade' | 'round' | 'standings';

const SAVE_KEY = 'mlb-front-office-save-v1';
const FREE_AGENT_PAGE_SIZE = 20;
/* Round 631: what the market and the trade screen say about a man you let go this season. */
const CUT_SAID = 'You designated him for assignment this season.';

const MLB_WORDS: FoSportWords = { title: 'the World Series', playoffs: 'October', round: 'a series', games: 162 };

type Postseason = { series: MlbSeriesResult[]; champion: string; gradeLine: string | null; octoberUnavailable?: true };
type LastRound = FoRoundRecord & {
  team: string; season: number; notes: string[];
  rotation?: MlbRotationReceipt; development?: MlbDevelopmentReceipt; bullpen?: string;
};
type PlayedRounds = { result: LastRound; history: FoRoundHistory };

function winterScope(league: MlbLeague, world: string | undefined) {
  return league.winterRngVersion === 1 && world ? `mlb-winter-v1-${world}-${league.season + 1}` : undefined;
}

function draftClassFor(league: MlbLeague, world: string | undefined, size: number, command: string) {
  const scope = winterScope(league, world);
  const taken = leagueNames(league);
  if (!scope) return mlbDraftClass(Math.random, size, taken);
  const classKey = `${scope}-class-${command}`;
  let next = 0;
  return mlbDraftClass(keyedRng(classKey), size, taken, () => `${classKey}-${++next}`);
}

function draftSigner(scope: string | undefined) {
  if (scope) return (prospect: MlbProspect) => mlbProspectToPlayer(prospect,
    keyedRng(JSON.stringify([scope, 'sign', prospect.id])), `mlb-rookie-${prospect.id}`);
}

function lastDateAdvanceRound(league: MlbLeague, team: string, desk: GmDesk | null) {
  if (!desk) return MLB_ROUNDS - 1;
  if (mlbStaffOf(desk, league, team).block.poach) return league.round;
  const market = mlbTradeWindow(league);
  return market.open ? Math.min(market.deadlineAfter, MLB_ROUNDS - 1) : MLB_ROUNDS - 1;
}

function readLastRound(value: unknown, league: MlbLeague, team: string): LastRound | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<LastRound>;
  const club = league.teams[team];
  const closed = league.champions?.some(champion => champion.season === league.season);
  if (!club || row.team !== team || row.season !== league.season || typeof row.round !== 'number'
    || !Number.isInteger(row.round) || row.round < 1 || row.round !== league.round - (closed ? 0 : 1)
    || typeof row.wins !== 'number' || !Number.isInteger(row.wins) || row.wins < 0 || row.wins > club.wins
    || typeof row.losses !== 'number' || !Number.isInteger(row.losses) || row.losses < 0 || row.losses > club.losses
    || !Array.isArray(row.notes) || row.notes.length > 4
    || row.notes.some(line => typeof line !== 'string' || line.length > 640)) return null;
  const receipt = row.rotation;
  let rotation: MlbRotationReceipt | undefined;
  if (receipt && typeof receipt === 'object') {
    if ('unavailable' in receipt && receipt.unavailable === true) rotation = { unavailable: true };
    else if ('available' in receipt && Number.isInteger(receipt.available)
      && receipt.available >= 0 && receipt.available <= MLB_PROTECTED_STARTERS) rotation = { available: receipt.available };
  }
  const development = readMlbDevelopmentReceipt(row.development);
  const record = { team, season: league.season, round: row.round, wins: row.wins, losses: row.losses, notes: row.notes };
  const gameOutcomes = readFoRoundGameOutcomes(row.gameOutcomes, league, team, record, 'winner-only');
  const injuryReport = readFoRoundInjuryReceipt(row.injuryReport, 'mlb');
  return { ...record, ...(gameOutcomes ? { gameOutcomes } : {}), ...(injuryReport ? { injuryReport } : {}),
    ...(rotation ? { rotation } : {}), ...(development ? { development } : {}),
    ...(typeof row.bullpen === 'string' && row.bullpen.length > 0 && row.bullpen.length <= 640 ? { bullpen: row.bullpen } : {}) };
}

function rotationHeadline(row: MlbRotationReceipt): string {
  return 'unavailable' in row ? 'Usual rotation played. Five healthy starters were needed to protect it.'
    : `Protected rotation: ${row.available} of ${MLB_PROTECTED_STARTERS} planned starters stayed available.`;
}

function roundPlanReports(result: LastRound): string[] {
  const development = result.development;
  const lineup = development && ('unavailable' in development ? 'The development start did not count. It is still available this season.'
    : `${development.player} played in place of ${development.replaced} and gained 1 OVR (${development.before} to ${development.after}).`);
  const reports = [...(lineup ? [lineup] : []), ...(result.rotation ? [rotationHeadline(result.rotation)] : [])];
  return result.bullpen ? [...(reports.length ? [reports.join(' ')] : []), result.bullpen] : reports;
}

function roundHeadlines(result: LastRound): string[] {
  return [`Round ${result.round}: you went ${result.wins}-${result.losses}.`, ...roundPlanReports(result), ...result.notes];
}

function OctoberRecap({ rows, team, unavailable, label }: {
  rows: MlbSeriesResult[];
  team: string;
  unavailable: boolean;
  label: (team: string) => string;
}) {
  const october = rows.flatMap(row => {
    const receipt = readMlbOctoberReceipt(row, team);
    return receipt ? [{ name: row.name, opponent: row.home === team ? row.away : row.home, games: receipt.games, mode: receipt.mode }] : [];
  });
  return (
    <>
      {unavailable && <p className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground" data-october-fallback>Usual rotation played in October. The saved plan needed three healthy starters.</p>}
      {october.length > 0 && (
        <section aria-label="October starters" className="rounded-2xl border border-border bg-card p-3 text-xs">
          <h2 className="font-semibold">October starters</h2>
          {october.some(row => row.mode === 'elimination') && <p className="mt-1 text-muted-foreground">Elimination plan used. Ratings shown include any short-rest drop.</p>}
          {october.map(({ name, opponent, games }) => (
            <details key={opponent} className="mt-2 rounded-lg border border-border px-2">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{name} vs {label(opponent)}</summary>
              <ol className="space-y-1 pb-2 text-muted-foreground">
                {games.map((game, index) => <li key={index}>Game {index + 1} · {game.pitcher} · {game.rating} OVR · {game.won ? 'Win' : 'Loss'}{game.aceOverride ? ' · Ace switched in' : ''}{game.shortRest ? ' · Short rest' : ''}</li>)}
              </ol>
            </details>
          ))}
        </section>
      )}
    </>
  );
}

interface SaveShape {
  worldId?: string;
  league: MlbLeague; myTeam: string; phase: Phase; titles: number; seasonsPlayed: number;
  draftClass: MlbProspect[] | null; picksLeft: number;
  /** Remaining ordinary rival batches, absent on older active drafts. */
  draftBatchesLeft?: number;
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
  /* Round 1020: the GM desk (src/lib/gmDesk.ts). Absent on every save written
     before it, and on those the board plays exactly as it did until the GM
     opens a desk box. Each block inside is validated alone. */
  gm?: unknown;
}

export default function MlbFrontOfficeBoard() {
  const save = useLocalCareerSave(SAVE_KEY);
  return <CareerSaveGate save={save}><MlbFranchise save={save} /></CareerSaveGate>;
}

function MlbFranchise({ save }: { save: LocalCareerSave }) {
  const { confirmed, write: writeSave } = save;
  const worldId = useRef<string>();
  const [phase, setPhase] = useState<Phase>('pick');
  /* Round 204: the hub is tiles now, so null means the hub itself and a
     tab key means you have opened that box. Club Manager's Round 74 rule,
     brought to the four GM games. */
  const [tab, setTab] = useState<Tab | null>(null);
  const [throughRound, setThroughRound] = useState<number | null>(null);
  const [dateAdvanceNote, setDateAdvanceNote] = useState<string | null>(null);
  const [myTeam, setMyTeam] = useState('');
  const [league, setLeague] = useState<MlbLeague | null>(null);
  const archivedRounds = useMemo(() => league ? readMlbFoRoundArchive(league) : [], [league]);
  const archivedDrafts = useMemo(() => league ? readMlbDraftArchive(league) : [], [league]);
  const [rotationSaveError, setRotationSaveError] = useState(false);
  const [farmSaveError, setFarmSaveError] = useState(false);
  const [developmentSaveError, setDevelopmentSaveError] = useState(false);
  const [bullpenSaveError, setBullpenSaveError] = useState(false);
  const [octoberSaveError, setOctoberSaveError] = useState(false);
  const [octoberUnavailable, setOctoberUnavailable] = useState(false);
  const [feed, setFeed] = useState<string[]>([]);
  const lastRound = useRef<LastRound | null>(null);
  const roundHistory = useRef<FoRoundHistory | null>(null);
  /* Round 530: a done deal or a signing slams in at the top of the feed the
     moment it happens. Matched on the line's text, never its index, so the
     moment anything else is prepended it reads as an ordinary row. Transient
     like the reveal, never persisted. */
  const [feedSlam, setFeedSlam] = useState<{ text: string; n: number } | null>(null);
  const [series, setSeries] = useState<MlbSeriesResult[]>([]);
  const [champion, setChampion] = useState('');
  const [draftClass, setDraftClass] = useState<MlbProspect[] | null>(null);
  const [draftPosition, setDraftPosition] = useState('');
  useEffect(() => { if (phase !== 'draft') setDraftPosition(''); }, [phase]);
  /* Round 515: draft night. Transient on the board and never persisted,
     the Round 186 rule for reveals. */
  const [draftNight, setDraftNight] = useState<DraftNight | null>(null);
  const [picksLeft, setPicksLeft] = useState(0);
  const [draftBatchesLeft, setDraftBatchesLeft] = useState<number | null>(null);
  const [draftCompleted, setDraftCompleted] = useState(false);
  const [saveError, setSaveError] = useState<'draft' | 'postseason' | 'regular-rng' | 'postseason-rng' | 'winter-rng' | null>(null);
  const legacyRecap = useRef<string | null>(null);
  const draftAction = useRef(false);
  useEffect(() => { draftAction.current = false; }, [league, draftClass, picksLeft, draftBatchesLeft]);
  const [tradePartner, setTradePartner] = useState('');
  // Round 82: trade finder
  const [shopOffers, setShopOffers] = useState<FinderOffer[]>([]);
  const [shopTried, setShopTried] = useState(false);
  const [shopFilters, setShopFilters] = useState<FinderFilters>({});
  const [myTradePiece, setMyTradePiece] = useState('');
  const [tradeOwnVisible, setTradeOwnVisible] = useState(8);
  const [tradePartnerVisible, setTradePartnerVisible] = useState(8);
  const [marketQuery, setMarketQuery] = useState('');
  const [marketPosition, setMarketPosition] = useState('');
  const [marketPage, setMarketPage] = useState(0);
  /* Round 631: the man whose DFA button has been tapped once. The second tap
     is only offered once the dead money is on screen. Transient. */
  const [cutArmed, setCutArmed] = useState<string | null>(null);
  /* Round 190: the live phone call. Transient like the market window:
     never persisted, a reload simply ends the call. */
  const [talks, setTalks] = useState<{ state: TalksState; partner: string; myPieceId: string; wantId: string } | null>(null);
  const [titles, setTitles] = useState(0);
  const [seasonsPlayed, setSeasonsPlayed] = useState(0);
  const [wonNow, setWonNow] = useState(false);
  /* Round 180: the owner upstairs. */
  const [mandate, setMandate] = useState<OwnerMandate | null>(null);
  const [trust, setTrust] = useState(FO_TRUST_START);
  const [fired, setFired] = useState(false);
  const [gradeLine, setGradeLine] = useState<string | null>(null);
  /* Round 192: the room. Presser transient; tilt and trade line persist. */
  const [presser, setPresser] = useState<GmPresser | null>(null);
  const [pressTilt, setPressTilt] = useState<-1 | 0 | 1>(0);
  const [seasonTradeLine, setSeasonTradeLine] = useState<string | null>(null);
  /* Round 1020: the GM desk. null is a save the desk has never been opened on. */
  const [gm, setGmState] = useState<GmDesk | null>(null);
  /* Every save reads the desk from here, so a handler that has just changed
     it saves the new one without waiting for a render (Round 987's ref). */
  const gmLive = useRef<GmDesk | null>(null);
  const setGm = (d: GmDesk | null) => { gmLive.current = d; setGmState(d); };
  const [gmOpen, setGmOpen] = useState<string | null>(null);

  useGameCompletion('mlb-front-office', wonNow, titles * 100 + seasonsPlayed * 5);

  /* Round 180: rank my roster against the league and let ownership set the ask. */
  const mandateFor = (lg: MlbLeague, team: string, defendingChamp: boolean, tilt: -1 | 0 | 1 = 0): OwnerMandate => {
    const strengths = Object.fromEntries(Object.entries(lg.teams).map(([a, tm]) => [a, mlbStrength(tm)]));
    return buildOwnerMandate(strengthRank(strengths, team), Object.keys(lg.teams).length, defendingChamp, MLB_WORDS, lg.season, tilt);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      confirmed.current = raw;
      if (!raw) return;
      const s = JSON.parse(raw) as SaveShape;
      if (!s.league || !s.myTeam) return;
      if (s.worldId !== undefined && !isSimulationWorldId(s.worldId)) { setSaveError('draft'); return; }
      if (s.league.regularRngVersion !== undefined && (s.league.regularRngVersion !== 1 || !s.worldId)) {
        setSaveError('regular-rng'); return;
      }
      if (s.league.postseasonRngVersion !== undefined && (s.league.postseasonRngVersion !== 1 || !s.worldId)) {
        setSaveError('postseason-rng'); return;
      }
      if (s.league.winterRngVersion !== undefined && (s.league.winterRngVersion !== 1 || !s.worldId)) {
        setSaveError('winter-rng'); return;
      }
      if (!isSavedFrontOfficePostseason(s.postseason, s.league, 'MLB')) { setSaveError('postseason'); return; }
      const mine = s.league.teams?.[s.myTeam];
      const oldFinished = s.phase === 'draft' && s.draftBatchesLeft === undefined && (s.picksLeft ?? 0) === 0
        && s.league.round === 1 && s.league.champions?.some(row => row.season === s.league.season - 1);
      if (!mine || mlbDraftCapital(mine) === null
        || (s.phase === 'draft' && !Number.isInteger(s.picksLeft))
        || (s.picksLeft !== undefined && (!Number.isInteger(s.picksLeft) || s.picksLeft < 0 || s.picksLeft > 60))
        || (s.draftBatchesLeft !== undefined && (!Number.isInteger(s.draftBatchesLeft) || s.draftBatchesLeft < 0 || s.draftBatchesLeft > 2))
        || (s.phase === 'draft' && !oldFinished && (s.league.round !== MLB_ROUNDS || (s.draftBatchesLeft === 0 && (s.picksLeft ?? 0) <= 0)))
        || (s.draftClass != null && (!Array.isArray(s.draftClass) || !s.draftClass.every(p => p && typeof p.id === 'string'
          && typeof p.name === 'string' && MLB_PLAYER_POSITIONS.includes(p.pos) && Number.isFinite(p.age)
          && Number.isFinite(p.grade) && Number.isFinite(p.trueOvr))))) { setSaveError('draft'); return; }
      const scope = winterScope(s.league, s.worldId);
      if (scope && s.phase === 'draft' && s.draftClass?.length
        && (s.draftClass.some(p => !p.id.startsWith(`${scope}-class-`) || p.id.length > 128)
          || new Set(s.draftClass.map(p => p.id)).size !== s.draftClass.length)) { setSaveError('draft'); return; }
      /* Round 568: FIRST, above every setState below, because everything
         past this line reads the league by id and a save written before the
         id fix can hold two men under one. The draft class is passed too: it
         is minted from the same counter, so it shares the id space. */
      ensureMlbLeagueIds(s.league, s.draftClass);
      if (!mlbRotationPlanned(s.league, s.myTeam)) delete s.league.rotationPlan;
      if (!mlbOctoberRotationPlanned(s.league, s.myTeam)) delete s.league.octoberRotation;
      if (!mlbDevelopmentPlan(s.league, s.myTeam)) delete s.league.developmentStart;
      if (!mlbDevelopmentUsed(s.league, s.myTeam)) delete s.league.developmentStartUsed;
      worldId.current = s.worldId;
      setLeague({ ...s.league, inSeasonRatings: true }); setMyTeam(s.myTeam);
      lastRound.current = readLastRound(s.lastRound, s.league, s.myTeam);
      roundHistory.current = readFoRoundHistory(s.roundHistory, s.league, s.myTeam, MLB_ROUNDS, 'winner-only', 'mlb');
      if (lastRound.current) setFeed(roundHeadlines(lastRound.current));
      setTitles(s.titles ?? 0); setSeasonsPlayed(s.seasonsPlayed ?? 0);
      setDraftClass(s.draftClass ?? (s.phase === 'draft' ? [] : null)); setPicksLeft(s.picksLeft ?? 0);
      setDraftBatchesLeft(s.draftBatchesLeft ?? null);
      setDraftCompleted(Boolean(oldFinished));
      /* Round 180, repair-on-load: a pre-180 save gets an owner today. */
      setMandate(s.mandate ?? mandateFor(s.league, s.myTeam, false));
      setTrust(s.trust ?? FO_TRUST_START);
      setFired(s.fired ?? false);
      setPressTilt(s.pressTilt ?? 0);
      setSeasonTradeLine(s.seasonTradeLine ?? null);
      /* Round 1020: no `gm` on the save means the desk stays off until it is opened. */
      setGm(s.gm === undefined ? null : readGmDesk(s.gm));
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
      if (s.postseason) {
        setSeries(s.postseason.series); setChampion(s.postseason.champion); setGradeLine(s.postseason.gradeLine ?? null);
        setOctoberUnavailable(s.postseason.octoberUnavailable === true);
      }
      if (!s.fired && s.phase === 'recap' && !s.postseason) legacyRecap.current = raw;
      if (s.fired) setPhase('fired');
      else if (s.phase !== 'recap') setPhase(s.phase);
      else if (s.postseason) setPhase('recap');
      else openDraft(s.league, s.myTeam, s);
    } catch { setSaveError('draft'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback((patch: Partial<SaveShape>, lg: MlbLeague | null, team: string,
    finish?: (saved: boolean) => void, played?: PlayedRounds, retainOnFailure = false) => {
    try {
      if (!lg) { finish?.(false); return; }
      const result = played?.result ?? lastRound.current;
      const history = played?.history ?? roundHistory.current;
      const bytes = JSON.stringify({
        ...(worldId.current === undefined ? {} : { worldId: worldId.current }),
        league: lg, myTeam: team, phase, titles, seasonsPlayed, draftClass, picksLeft, draftBatchesLeft: draftBatchesLeft ?? undefined,
        mandate, trust, fired, pressTilt, seasonTradeLine,
        postseason: champion ? { series, champion, gradeLine, ...(octoberUnavailable ? { octoberUnavailable: true } : {}) } : null,
        ...(result?.team === team && result.season === lg.season ? { lastRound: result } : {}),
        ...(gmLive.current ? { gm: gmLive.current } : {}), ...patch,
        roundHistory: history?.team === team && history.season === lg.season ? history : undefined,
      } satisfies SaveShape);
      const legacy = legacyRecap.current;
      writeSave(bytes, {
        ...(legacy !== null ? {
          prepare: current => keepFrontOfficeRecap('/mlb-front-office', legacy, current),
          failureMessage: 'Your season recap is still saved. Keep this page open and retry saving the draft.',
        } : { retry: Boolean(played) || retainOnFailure || !finish }),
        finish: result => {
          if (result === 'written') legacyRecap.current = null;
          finish?.(result === 'written');
        },
      });
    } catch { finish?.(false); }
  }, [phase, titles, seasonsPlayed, draftClass, picksLeft, draftBatchesLeft, mandate, trust, fired, pressTilt, seasonTradeLine, champion, series, gradeLine, octoberUnavailable, writeSave]);

  const label = (abbr: string) => {
    const t = MLB_TEAM_MAP.get(abbr);
    return t ? `${t.city} ${t.name}` : abbr;
  };

  const start = (abbr: string) => {
    const lg = initMlbLeague();
    lg.regularCalendar = createFoRegularCalendar('mlb', lg.season);
    lg.roundRuns = { v: 1, season: lg.season, team: abbr, rounds: [] };
    lg.octoberScoring = 1;
    worldId.current = newSimulationWorldId();
    if (lg.regularCalendar) {
      lg.regularRngVersion = 1;
      lg.postseasonRngVersion = 1;
      lg.winterRngVersion = 1;
    }
    lg.inSeasonRatings = true;
    const m = mandateFor(lg, abbr, false);
    setLeague(lg); setMyTeam(abbr); setPhase('hub'); setTab(null);
    lastRound.current = null;
    roundHistory.current = null;
    setFeed([
      `Welcome to the ${label(abbr)} front office. Opening Day of the ${lg.season} season is here.`,
      `🏛️ The ownership mandate: ${m.text}`,
    ]);
    setChampion(''); setOctoberUnavailable(false); setSeries([]); setTitles(0); setSeasonsPlayed(0);
    setMandate(m); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null);
    /* Round 192: the introduction presser. First day, full room. */
    setPresser(buildGmPresser(MLB_WORDS, {
      justHired: true, teamLabel: label(abbr), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed: 0,
    }));
    setPressTilt(0); setSeasonTradeLine(null);
    /* Round 1020: a new front office opens with the desk on. Only a save from
       before it waits for the GM to open a desk box. */
    const desk = openMlbDesk(lg, abbr);
    setGm(desk); setGmOpen(null);
    persist({ phase: 'hub', titles: 0, seasonsPlayed: 0, mandate: m, trust: FO_TRUST_START, fired: false, pressTilt: 0, seasonTradeLine: null, gm: desk }, lg, abbr);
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
  /* Round 1020: with the desk on, the grade the draft board shows is your
     scouting director's read (his level sets the miss); the CPU clubs keep
     the engine's own. */
  const scoutLevel = gm && league ? gmStaffLevel(mlbStaffOf(gm, league, myTeam).block, 'scouting') : null;
  const gradeOf = (pr: MlbProspect): number => scoutLevel !== null && league
    ? mlbScoutRead(pr, myTeam, league.season, scoutLevel)
    : pr.grade;

  const playRounds = (target?: number) => {
    if (!league || !my) return;
    if (target !== undefined && (save.status !== 'idle' || !Number.isInteger(target) || target <= league.round
      || target > lastDateAdvanceRound(league, myTeam, gm)
      || !readFoRegularCalendar(league.regularCalendar, 'mlb', league.season))) return;
    /* Round 195: a played round counts as playing TODAY, the same per-session mark
       Club Manager has had since Round 157. Unscored on purpose: the
       scored completion stays the title. */
    if (target === undefined) recordActivity('/mlb-front-office');
    /* Round 431: a season's postseason runs once. The record carries an entry
       for this season the moment its playoffs are played, so a league that
       already has one is a closed season being clicked again, and the answer
       is to do nothing rather than play an extra round. */
    if (league.champions.some(c => c.season === league.season)) return;
    // Finish the cut-down before starting the regular season.
    if (mlbOverLimit(my) > 0) return;
    setRotationSaveError(false);
    setDevelopmentSaveError(false);
    setBullpenSaveError(false);
    setOctoberSaveError(false);
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    const regular = lg.round < MLB_ROUNDS;
    const seededWorld = regular && lg.regularRngVersion === 1 ? worldId.current : undefined;
    const roundRng = () => seededWorld
      ? keyedRng(JSON.stringify(['mlb-front-office', 'regular-round', 1, seededWorld, lg.season, lg.round]))
      : Math.random;
    let nextGm = gm;
    /* Round 1020: with the desk on, the staff's edge and the trainer ride on
       the round; with it off the round is called exactly as before. */
    const prepareRound = (rng: () => number, prior: LastRound | null, history: FoRoundHistory | null): PlayedRounds => {
      const marketWasOpen = regular && nextGm && mlbTradeWindow(lg).open;
      const openingRatings = new Map(lg.teams[myTeam].players.map(player => [player.id, player.ovr]));
      const report = simMlbRound(lg, myTeam, rng, {
        ...(nextGm ? mlbDeskRoundOptions(nextGm, lg, myTeam) : undefined), recordGameOutcomes: true, recordInjuries: true,
      });
      const changes = foRatingChanges(lg.teams[myTeam].players, openingRatings);
      mlbAiMoves(lg, myTeam, rng);
      const tick = nextGm ? mlbDeskAfterRound(nextGm, lg, myTeam) : null;
      if (tick) nextGm = tick.desk;
      const result: LastRound = { team: myTeam, season: lg.season, round: lg.round, wins: report.myWins, losses: report.myLosses,
        notes: [...(tick?.line ? [tick.line] : []), ...report.notes].slice(0, 4), ...(report.rotation ? { rotation: report.rotation } : {}),
        ...(report.development ? { development: report.development } : {}), ...(report.bullpen ? { bullpen: report.bullpen } : {}),
        ...(report.gameOutcomes ? { gameOutcomes: report.gameOutcomes } : {}),
        ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}) };
      if (regular) lg.round += 1;
      if (regular && marketWasOpen && !mlbTradeWindow(lg).open) {
        result.notes = ['🔒 The trade deadline has passed. Deals open again once the season is over.', ...result.notes].slice(0, 4);
      }
      return { result, history: appendFoRoundHistory(
        history, prior ? { ...prior, reports: roundPlanReports(prior) } : null,
        { ...result, reports: roundPlanReports(result) }, changes,
      ) };
    };
    let played = prepareRound(roundRng(), lastRound.current, roundHistory.current);
    const rememberRound = (snapshot: PlayedRounds) => {
      lastRound.current = snapshot.result;
      roundHistory.current = snapshot.history;
    };
    if (target !== undefined) {
      const staffOffer = () => nextGm && mlbStaffOf(nextGm, lg, myTeam).block.poach;
      while (lg.round <= target && !played.result.injuryReport && !staffOffer()) {
        played = prepareRound(roundRng(), played.result, played.history);
      }
      persist(nextGm ? { gm: nextGm } : {}, lg, myTeam, saved => {
        if (!saved) return;
        rememberRound(played);
        if (nextGm !== gm) setGm(nextGm);
        setLeague(lg); setFeed(roundHeadlines(played.result)); setFeedSlam(null);
        setThroughRound(null);
        setDateAdvanceNote(played.result.round < target
          ? `Stopped after Round ${played.result.round} for ${staffOffer() ? 'a staff offer' : 'an injury'}.` : null);
        recordActivity('/mlb-front-office');
      }, played);
      return;
    }
    setThroughRound(null);
    setDateAdvanceNote(null);
    const { result } = played;
    const newFeed = roundHeadlines(result);
    if (nextGm !== gm) setGm(nextGm);
    if (!regular) {
      const unavailable = mlbOctoberRotationPlanned(lg, myTeam) && mlbStrengthUnits(lg.teams[myTeam]).rot.length !== 3;
      const world = worldId.current;
      const octoberRng = lg.postseasonRngVersion === 1 && world
        ? keyedRng(JSON.stringify(['mlb-front-office', 'postseason', 1, world, lg.season]))
        : Math.random;
      const { series: sr, champion: champ } = runMlbPlayoffs(lg, octoberRng, nextGm ? mlbDeskEdges(nextGm, lg, myTeam) : undefined, myTeam);
      const octoberFallback = unavailable && sr.some(row => row.home === myTeam || row.away === myTeam);
      setOctoberUnavailable(octoberFallback);
      lg.champions.push({ season: lg.season, team: champ });
      setSeries(sr);
      setChampion(champ);
      const won = champ === myTeam;
      setWonNow(won);
      const nt = titles + (won ? 1 : 0);
      const ns = seasonsPlayed + 1;
      setTitles(nt); setSeasonsPlayed(ns);
      /* Round 180: ownership grades the season against the mandate. */
      let newTrust = trust, nowFired = fired;
      let gradeResult: ReturnType<typeof gradeSeason>['result'] | null = null;
      let gradeVerdict: string | null = null;
      if (mandate) {
        const post = seriesPostseason(sr, myTeam);
        const grade = gradeSeason(mandate, { wins: lg.teams[myTeam].wins, ...post, wonTitle: won });
        const applied = applyMandateResult(trust, grade);
        newTrust = applied.trust; nowFired = applied.fired;
        gradeResult = grade.result;
        setTrust(applied.trust); setFired(applied.fired); setGradeLine(grade.verdict);
        gradeVerdict = grade.verdict;
      }
      /* Round 192: the room reacts to the season that actually happened.
         A fired GM gets no presser, and a quiet, mandate-met, no-news
         summer gets provably nothing. */
      setPresser(buildGmPresser(MLB_WORDS, {
        justHired: false, teamLabel: label(myTeam), fired: nowFired, wonTitle: won,
        gradeResult, tradeLine: seasonTradeLine, seasonsPlayed: ns,
      }));
      setPhase('recap');
      setLeague(lg);
      rememberRound(played);
      setFeed(newFeed); setFeedSlam(null);
      persist({ phase: nowFired ? 'fired' : 'recap', titles: nt, seasonsPlayed: ns, trust: newTrust, fired: nowFired, postseason: { series: sr, champion: champ, gradeLine: gradeVerdict, ...(octoberFallback ? { octoberUnavailable: true } : {}) } }, lg, myTeam);
      return;
    }
    rememberRound(played);
    setLeague(lg);
    setFeed(roundHeadlines(result)); setFeedSlam(null);
    persist({}, lg, myTeam);
  };

  /* Round 431: the step after the recap, a draft class for the season just
     closed. Shared by the recap's button and by the restore of an older save
     written on the recap screen, which has no postseason to draw. That restore
     passes the save's own fields as the patch, because persist's closure still
     holds the first render's defaults while the load effect runs. */
  const commitDraft = (patch: Partial<SaveShape>, lg: MlbLeague, team: string, show: () => void) => {
    if (winterScope(lg, worldId.current)) {
      persist(patch, lg, team, saved => { if (saved) show(); }, undefined, true);
    } else {
      show();
      persist(patch, lg, team);
    }
  };

  const openDraft = (lg: MlbLeague, team: string, patch: Partial<SaveShape> = {}) => {
    if (draftAction.current) return;
    const count = mlbDraftCapital(lg.teams[team]);
    if (count === null) { setSaveError('draft'); return; }
    draftAction.current = true;
    const cls = draftClassFor(lg, worldId.current, Math.max(24, count + 10), 'opening');
    commitDraft({ ...patch, phase: 'draft', draftClass: cls, picksLeft: count, draftBatchesLeft: 2 }, lg, team, () => {
      setDraftClass(cls); setPicksLeft(count); setDraftBatchesLeft(2); setDraftCompleted(false); setDraftNight(null); setPhase('draft');
    });
  };

  const startDraft = () => {
    if (!league) return;
    openDraft(league, myTeam);
  };

  const draftPick = (id: string) => {
    if (!league || !draftClass || picksLeft <= 0 || draftAction.current || draftCompleted) return;
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    const pr = draftClass.find(p => p.id === id);
    if (!pr) return;
    const mine = lg.teams[myTeam];
    if (draftBatchesLeft === null && mine.picks.length > picksLeft) mine.picks = mine.picks.slice(-picksLeft);
    const pickRound = mine.picks[0];
    if (!mlbConsumeDraftPick(mine)) return;
    draftAction.current = true;
    const scope = winterScope(lg, worldId.current);
    const sign = draftSigner(scope);
    const drafted = sign ? sign(pr) : mlbProspectToPlayer(pr, Math.random);
    if (lg.teams[myTeam].depth) drafted.draftedBy = { team: myTeam, season: lg.season };
    lg.teams[myTeam].players.push(drafted);
    const signings: MlbDraftSigning[] | undefined = scope ? [{
      team: myTeam, prospectId: pr.id, playerId: drafted.id, name: drafted.name, position: drafted.pos, rightRound: pickRound,
    }] : undefined;
    /* Round 1020: the re-sign desk learns he is a draft pick, so his club
       control is counted from tonight. */
    const deskNow = gm ? mlbNoteArrivals(gm, lg, myTeam, [drafted.id], 'draft', pickRound) : null;
    if (deskNow && !scope) setGm(deskNow);
    let nextClass = draftClass.filter(p => p.id !== id);
    /* Round 515: the rival picks were applied and thrown away, so real
       decisions the engine made happened where nobody could see them.
       Captured here for the reveal, from the same objects the engine used. */
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    const nextPicks = Math.min(picksLeft - 1, mlbDraftCapital(mine) ?? 0);
    const beforeBatches = draftBatchesLeft ?? Math.min(2, picksLeft);
    const batches = nextPicks <= 0 ? beforeBatches : Math.min(1, beforeBatches);
    for (let i = 0; i < batches; i++) {
      const order = mlbStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const byName = new Map(nextClass.map(p => [p.name, p]));
      const resolved = mlbAiDraftPicks(lg, nextClass, order, Math.random, sign, signings);
      nextClass = resolved.remaining;
      /* Round 1020: with the desk on, the card shows your scout's read of every pick. */
      rivalPicks.push(...resolved.picks.map(r => { const at = byName.get(r.playerName); return at ? { ...r, grade: gradeOf(at) } : r; }));
    }
    if (signings) appendMlbDraftArchive(lg, signings);
    /* Round 530: every pick builds its reveal, the last one included. Round
       519 had named the final pick as not narrated: it left for the hub in
       this same handler, so its card never reached a render. The screen now
       stays on the draft after the last pick (no setPhase below) and leaves
       when the player presses Continue under the card. The offseason still
       runs right here, in the same order, drawing the same randomness. */
    const reveal = buildDraftNight(
      { team: myTeam, playerName: pr.name, pos: String(pr.pos), grade: gradeOf(pr) },
      rivalPicks,
    );
    const showPick = () => {
      setDraftNight(reveal);
      setDraftClass(nextClass); setPicksLeft(nextPicks); setDraftBatchesLeft(beforeBatches - batches);
      setFeed(f => [`📥 Drafted ${pr.name} (${pr.pos}), true rating ${pr.trueOvr} vs scouted ${gradeOf(pr)}.`, ...f].slice(0, 6));
    };
    if (nextPicks <= 0) {
      if (!scope) showPick();
      finishDraft(lg, undefined, deskNow, scope ? showPick : undefined);
      return;
    }
    commitDraft({ draftClass: nextClass, picksLeft: nextPicks, draftBatchesLeft: beforeBatches - batches,
      ...(deskNow ? { gm: deskNow } : {}) }, lg, myTeam, () => {
      showPick();
      if (deskNow && scope) setGm(deskNow);
      setLeague(lg);
    });
  };

  const finishDraft = (lg: MlbLeague, draftNote?: string, deskNow: GmDesk | null = gmLive.current, showPick?: () => void) => {
      /* Round 829 review: every CPU club is cut down to 28 in here; yours is
         your own call, on the roster box, before Round 1.
         Round 1020: with the desk on, the winter runs through the re-sign
         desk: nobody of yours leaves on the engine's coin flip. */
      const roundArchive = archiveMlbFoRounds(lg, myTeam, roundHistory.current, lastRound.current, champion ? { series, champion } : undefined);
      const scoredSeason = mlbSeasonRuns(lg.roundRuns, lg.season, myTeam);
      const scope = winterScope(lg, worldId.current);
      const rng = scope ? keyedRng(`${scope}-rollover`) : Math.random;
      let reserve = 0;
      const mintReserveId = scope ? () => `${scope}-reserve-${++reserve}` : undefined;
      let nextDesk = deskNow;
      let notes: string[];
      if (deskNow) {
        const summer = mlbDeskOffseason(lg, deskNow, myTeam, rng, mintReserveId);
        if (!summer.ok) {
          if (scope) draftAction.current = false;
          setFeed(f => [...summer.lines, ...f].slice(0, 6)); return;
        }
        notes = [...summer.lines, ...summer.notes];
        nextDesk = summer.desk;
      } else notes = mlbOffseason(lg, rng, myTeam, mintReserveId ? { mintReserveId } : undefined);
      lg.regularCalendar = createFoRegularCalendar('mlb', lg.season);
      if (scoredSeason) lg.roundRuns = { v: 1, season: lg.season, team: myTeam, rounds: [] };
      if (roundArchive) lg.roundArchive = roundArchive;
      /* Round 180: ownership re-reads the roster and sets next season's ask. */
      /* Round 192: what you said at the podium tilts the ask, then the
         tilt is spent. */
      const m = mandateFor(lg, myTeam, champion === myTeam, pressTilt);
      const over = mlbOverLimit(lg.teams[myTeam]);
      const news = [
        ...(over > 0 ? [`✂️ You are carrying ${mlbActivePlayers(lg.teams[myTeam]).length} active players, ${over} over the limit of ${mlbRosterMax(lg.teams[myTeam])}. Use Roster to option eligible prospects to Triple-A or DFA down before Round 1.`] : []),
        `🏛️ The new mandate: ${m.text}`,
        ...(draftNote ? [draftNote] : []),
        ...(pressTilt === 1 ? ['🎙️ Your season-end answer raised the bar upstairs.']
          : pressTilt === -1 ? ['🎙️ Your ask for patience was heard. The bar sits softer.'] : []),
        ...notes,
      ].slice(0, 6);
      /* Round 530: the phase stays 'draft' so the last pick's card is seen;
         leaveDraft moves it on. The save says 'hub' as it always did, so a
         reload skips the reveal and opens where it opened before. */
      commitDraft({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0, mandate: m, pressTilt: 0,
        seasonTradeLine: null, postseason: null, ...(nextDesk ? { gm: nextDesk } : {}) }, lg, myTeam, () => {
        showPick?.();
        if (nextDesk) setGm(nextDesk);
        lastRound.current = null;
        roundHistory.current = null;
        setMandate(m); setFeed(news);
        setPressTilt(0); setSeasonTradeLine(null);
        setSeries([]); setChampion(''); setOctoberUnavailable(false); setWonNow(false);
        setFeedSlam(null); setTab(null);
        setPicksLeft(0); setDraftBatchesLeft(0); setDraftCompleted(true);
        setLeague(lg);
      });
  };

  const finishWithoutPick = () => {
    if (!league || !draftClass || draftCompleted || draftAction.current
      || (picksLeft > 0 && (mlbDraftCapital(league.teams[myTeam]) ?? 0) > 0)) return;
    draftAction.current = true;
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    if (draftBatchesLeft === null && picksLeft === 0) lg.teams[myTeam].picks = [];
    const scope = winterScope(lg, worldId.current);
    const sign = draftSigner(scope);
    const signings: MlbDraftSigning[] | undefined = scope ? [] : undefined;
    let remaining = draftClass, rivals = 0;
    for (let i = 0; i < (draftBatchesLeft ?? Math.min(2, picksLeft)); i++) {
      const order = mlbStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const resolved = mlbAiDraftPicks(lg, remaining, order, Math.random, sign, signings);
      remaining = resolved.remaining; rivals += resolved.picks.length;
    }
    if (signings) appendMlbDraftArchive(lg, signings);
    const showDraft = () => { setDraftClass(remaining); setDraftNight(null); };
    if (!scope) showDraft();
    finishDraft(lg, `📥 Your draft is finished. The remaining rival draft added ${rivals} players.`, gmLive.current, scope ? showDraft : undefined);
  };

  const replaceDraftBoard = () => {
    if (!league || !draftClass || draftClass.length > 0 || picksLeft <= 0 || draftAction.current || draftCompleted) return;
    const capital = mlbDraftCapital(league.teams[myTeam]);
    if (!capital) return;
    draftAction.current = true;
    const batches = draftBatchesLeft ?? Math.min(2, picksLeft);
    const cls = draftClassFor(league, worldId.current, Math.max(24, Math.min(capital, picksLeft) + batches * 5), `replacement-${picksLeft}-${batches}`);
    commitDraft({ draftClass: cls }, league, myTeam, () => setDraftClass(cls));
  };

  /* Round 530: the Continue button under the final pick's card. Nothing to
     persist: the last pick already wrote the hub. */
  const leaveDraft = () => {
    if (draftCompleted && draftBatchesLeft === null) {
      persist({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0 }, league, myTeam);
      setDraftBatchesLeft(0);
    }
    setPhase('hub');
    setTab(null);
  };

  const draftArrivals = league && gm && tab === 'team' ? mlbContractsOf(gm, league, myTeam).men : undefined;
  const rookieRights = (player: MlbGmPlayer) => {
    const arrival = draftArrivals?.[player.id];
    return player.draftedBy ?? (arrival?.how === 'draft' ? { team: myTeam, season: arrival.since } : undefined);
  };

  const doFarmMove = (pid: string, move: 'option' | 'recall') => {
    if (!league || phase !== 'hub') return;
    const lg = structuredClone(league);
    const player = lg.teams[myTeam].players.find(p => p.id === pid);
    if (!player) return;
    player.draftedBy = rookieRights(player);
    if (!mlbMoveFarmPlayer(lg, myTeam, pid, move)) return;
    persist({}, lg, myTeam, saved => {
      setFarmSaveError(!saved);
      if (saved) { setCutArmed(null); setLeague(lg); }
    });
  };

  const doRelease = (pid: string) => {
    if (!league) return;
    setCutArmed(null);
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    if (mlbRelease(lg.teams[myTeam], lg.freeAgents, pid)) { setLeague(lg); persist({}, lg, myTeam); }
  };
  const doSign = (pid: string) => {
    if (!league) return;
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    if (mlbSign(lg.teams[myTeam], lg.freeAgents, pid, lg.cap)) {
      /* Round 530: the signing lands in the feed as a slam. The man and the
         number are read off the roster he just joined, so the line can only
         say what the engine did. */
      const signed = lg.teams[myTeam].players.find(p => p.id === pid);
      if (signed) slamFeed(`✍️ ${signed.name} (${signed.pos}) signs, $${signed.salary}M a year.`);
      const deskNow = gm ? mlbNoteArrivals(gm, lg, myTeam, [pid], 'signing') : null;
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
    const theirRoster = mlbActivePlayers(their);
    const mine = mlbActivePlayers(mySide).find(p => p.id === myPieceId);
    const want = theirRoster.find(p => p.id === wantId);
    if (!mine || !want) return null;
    return {
      mine, want, theirRoster,
      /* Round 1020: with the desk on, MLB's own rule: no pick goes into a deal. */
      myPickCount: gm ? 0 : mySide.picks.length, pickValue: 13, value: mlbTradeValue,
      theirCoverAtMyPos: theirRoster.filter(p => p.pos === mine.pos && p.ovr >= mine.ovr - 2).length,
      openPremium: 1.07,
    };
  };
  /* Round 1020: with the desk on, every trade path asks the deadline first. */
  const deadlineBlock = (): boolean => {
    const why = gm && league ? mlbDeadlineRefusal(league) : null;
    if (why) setFeed(f => [`🔒 ${why}`, ...f].slice(0, 6));
    return !!why;
  };
  /* Round 1020: an old trade path with the desk on. The man who came in is
     written down as a trade (so no qualifying offer for him this winter). */
  const deskAfterTrade = (lg: MlbLeague, arrivedId: string): GmDesk | null =>
    gm ? mlbNoteArrivals(gm, lg, myTeam, [arrivedId], 'trade') : null;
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
    const pkg = talks.state.pkg;
    if (gm && pkg.addPick) { setFeed(f => [`❌ ${MLB_NO_PICK_TRADES}`, ...f].slice(0, 6)); setTalks(null); return; }
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    const res = mlbExecuteTalksTrade(lg.teams[myTeam], lg.teams[talks.partner], talks.myPieceId, pkg.theirPlayerId, pkg.addPick, lg.cap);
    if (res === 'done') {
      slamFeed(`🤝 Deal done with ${label(talks.partner)}: ${pkg.theirPlayerName} arrives${pkg.addPick ? ', and a pick goes the other way' : ''}.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${pkg.theirPlayerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, pkg.theirPlayerId);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ The agreed deal no longer fits (payroll or roster rules).', ...f].slice(0, 6));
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
    /* Round 1020: with the desk on, a sweetened offer is off the table (ordinary MLB picks cannot be traded). */
    const offers = findTrades(league.teams, myTeam, myTradePiece, league.cap, gm ? mlbDeskFinderTrade : mlbTrade, mlbTradeValue, { filters: shopFilters });
    setShopOffers(offers); setShopTried(true);
  };
  const acceptShopOffer = (o: FinderOffer) => {
    if (!league || !myTradePiece || deadlineBlock()) return;
    const lg: MlbLeague = JSON.parse(JSON.stringify(league));
    const res = (gm ? mlbDeskFinderTrade : mlbTrade)(lg.teams[myTeam], lg.teams[o.teamId], myTradePiece, o.playerId, o.sweeten, lg.cap);
    if (res === 'accepted') {
      slamFeed(`🤝 Trade finder deal done with ${label(o.teamId)}: ${o.playerName} arrives.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${o.playerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, o.playerId);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ That offer went stale, shop him again.', ...f].slice(0, 6));
      setShopOffers([]); setShopTried(false);
    }
  };

  const reset = () => {
    writeSave(null, { finish: result => {
      if (result !== 'written') return;
      setDevelopmentSaveError(false);
      lastRound.current = null;
      roundHistory.current = null;
      setPhase('pick'); setLeague(null); setMyTeam(''); setThroughRound(null); setDateAdvanceNote(null);
      setMandate(null); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null);
      setPresser(null); setPressTilt(0); setSeasonTradeLine(null);
      setDraftClass(null); setPicksLeft(0); setDraftBatchesLeft(null); setDraftCompleted(false); setSaveError(null); draftAction.current = false;
      setGm(null); setGmOpen(null);
    } });
  };

  /* Round 1020: the desk boxes. The first tap on one, on a save from before
     the desk, switches it on: the ledgers are opened from the league as it
     stands (every pick on the old lists kept) and saved with it. */
  const openDesk = (key: string | null) => {
    if (key !== null && !gm && league) {
      const desk = openMlbDesk(league, myTeam);
      const lg: MlbLeague = JSON.parse(JSON.stringify(league));
      syncMlbPicks(lg, mlbPicksOf(desk, lg));
      setGm(desk); setLeague(lg);
      persist({}, lg, myTeam);
    }
    setGmOpen(key);
  };
  const changeDesk = (next: GmDesk) => {
    setGm(next);
    persist({}, league, myTeam);
  };
  const deskFacts = (hub: MlbDeskFacts['hub']): MlbDeskFacts | null => league ? {
    teamId: myTeam, teamLabel: label(myTeam), seasonsPlayed, phase, hub, league,
    seasonOver: phase === 'recap', deskOn: gm !== null, clubName: label,
    say: line => setFeed(f => [line, ...f].slice(0, 6)),
    commit: (lg, desk, line) => {
      setGm(desk); setLeague(lg); slamFeed(line);
      persist({}, lg, myTeam);
    },
  } : null;

  if (save.status === 'failed' && save.failureMessage) return null;

  if (saveError) return (
    <div role="alert" className="rounded-2xl border border-border bg-card p-4 text-center space-y-3">
      <p className="text-sm text-foreground">{saveError === 'postseason'
        ? 'This save has inconsistent postseason results. It is still stored.'
        : saveError === 'regular-rng' ? 'This save uses an unsupported regular-season format. It is still stored.'
          : saveError === 'postseason-rng' ? 'This save uses an unsupported October format. It is still stored.'
            : saveError === 'winter-rng' ? 'This save uses an unsupported winter format. It is still stored.'
              : 'This save has invalid draft information. It is still stored.'}</p>
      <button type="button" onClick={reset} className="min-h-[44px] rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Delete this save and choose a team</button>
    </div>
  );

  if (phase === 'pick' || !league || !my) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">Take over a baseball front office</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Every club&apos;s real 26 from MLB&apos;s own data, as they stood on the last day of the
            2026 regular season, rated off their 2026 numbers. Manage the payroll under the tax
            line, survive the 162, then October: Wild Card, Division Series, LCS, World Series.
            Saves automatically.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {MLB_TEAMS.map(t => (
            <button key={t.id} onClick={() => start(t.id)} className="rounded-lg border border-border bg-card px-2 py-2 text-left transition-all hover:scale-[1.02] hover:border-primary/60">
              <span className="block h-1.5 w-full rounded-full" style={{ background: t.color }} />
              <span className="mt-1.5 block truncate text-xs font-bold text-foreground">{t.city} {t.name}</span>
              <span className="block truncate text-[10px] text-muted-foreground">{AL.includes(t.id) ? 'American League' : 'National League'}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const room = mlbCapRoom(my, league.cap);
  const strength = Math.round(mlbStrength(my));
  const rotation = tab === 'round' ? mlbRotationChoices(league, myTeam) : null;
  const development = tab === 'round' ? mlbDevelopmentChoices(league, myTeam) : null;
  const developmentPlan = tab === 'round' ? mlbDevelopmentPlan(league, myTeam) : null;
  const bullpen = tab === 'round' ? mlbBullpenPreview(league, myTeam) : null;
  const developmentPreview = developmentPlan ? mlbDevelopmentPreview(league, myTeam) : null;
  const developmentRotation = rotation && mlbRotationPlanned(league, myTeam) ? MLB_PROTECTED_STARTERS : 3;
  const showOctoberChoice = tab === 'round' && league.round === MLB_ROUNDS && !!my.depth;
  const octoberStarters = showOctoberChoice ? mlbStrengthUnits(my).rot : [];
  const octoberBooked = showOctoberChoice ? mlbOctoberPlanMode(league, myTeam) : null;
  const last = lastRound.current;
  const playoffSeries = (season: number) => {
    const past = archivedRounds.find(row => row.season === season);
    if (!past?.postseason) return null;
    const rows = past.postseason.series;
    return <details key={season} className="rounded-lg border border-border px-2">
      <summary className="cursor-pointer py-2.5 font-semibold">Playoff series</summary>
      <ul aria-label="Playoff series" className="grid max-h-64 gap-1 overflow-y-auto pb-2 sm:grid-cols-2">
        {rows.map(row => (
          <li key={row.name + row.home} className="rounded-lg bg-muted/30 p-2 text-muted-foreground">
            <span className="block font-medium text-foreground">{row.name}</span>
            <span className={row.winner === row.home ? 'font-semibold text-foreground' : undefined}>{label(row.home)} {row.homeWins}</span>
            {' · '}
            <span className={row.winner === row.away ? 'font-semibold text-foreground' : undefined}>{label(row.away)} {row.awayWins}</span>
          </li>
        ))}
      </ul>
      {save.status === 'idle' && <MlbOctoberScores rows={rows} season={season} team={past.team} worldId={worldId.current} label={label} />}
      <OctoberRecap rows={rows} team={past.team} unavailable={false} label={label} />
    </details>;
  };
  const regularCalendar = readFoRegularCalendar(league.regularCalendar, 'mlb', league.season);
  const dateChoices = regularCalendar && tab === 'round'
    ? Array.from({ length: Math.max(0, lastDateAdvanceRound(league, myTeam, gm) - league.round) }, (_, index) => league.round + index + 1)
      .flatMap(round => {
        const window = foRegularRoundWindow(regularCalendar, round);
        return window ? [{ round, label: shortDate(window.end) }] : [];
      })
    : [];
  const selectedDate = dateChoices.find(option => option.round === throughRound);
  const roundResults = <FoRoundResults completed={foCompletedRounds(league, MLB_ROUNDS)} history={roundHistory.current}
    lastRound={last ? { ...last, reports: roundPlanReports(last) } : null}
    gameClubs={{ edition: {
      sport: 'baseball', competition: 'mlb-front-office', startYear: league.season,
      ...(worldId.current ? { worldId: worldId.current } : {}),
    }, team: myTeam, label }} calendar={regularCalendar}
    scoredMatches={save.status === 'idle' ? (season, club, record) => readMlbRoundScoredMatches(
      season === league.season ? league.roundRuns : archivedRounds.find(entry => entry.season === season)?.roundRuns,
      season, club, record, worldId.current,
    ) : undefined}
    archived={{ season: league.season, entries: archivedRounds, playoffSeries }} />;

  /* ---------------- Round 180: the reload path after a firing ---------------- */
  if (phase === 'fired') {
    return (
      <div className="space-y-4">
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
        {save.status === 'idle' && <MlbOctoberScores rows={series} season={league.season} team={myTeam} worldId={worldId.current} label={label} />}
        <OctoberRecap rows={series} team={myTeam} unavailable={octoberUnavailable} label={label} />
        {(roundHistory.current || last || archivedRounds.length > 0) && roundResults}
      </div>
    );
  }

  /* Round 204: the facts each box carries, decided in src/lib/foHub.ts so
     the wording is harnessed rather than eyeballed. Six of each league
     reach October under the current format, three division winners and
     three wildcards, so six is the cut the table box warns about. Round
     1020: built here, above the recap, because the recap mounts the
     re-sign desk too. */
  const myLeagueName = AL.includes(myTeam) ? 'AL' : 'NL';
  const confTable = mlbStandings(league, AL.includes(myTeam) ? AL : NL);
  const active = mlbActivePlayers(my);
  const farmCount = my.players.length - active.length;
  const hubFacts: MlbDeskFacts['hub'] = {
    roster: active.map(p => ({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    freeAgents: league.freeAgents.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    capRoom: room,
    /* Round 631: the box offers only men the sign path would take. */
    ledger: my,
    /* Round 829: a full roster club's ceiling is 28, an older save's 16. */
    rosterMax: mlbRosterMax(my),
    wins: my.wins,
    losses: my.losses,
    period: league.round,
    periods: MLB_ROUNDS,
    playWord: 'Play',
    periodWord: 'round',
    /* A round here is a stretch of the whole league, not one fixture. */
    hasFixtures: false,
    nextOpponent: null,
    lastResult: null,
    place: confTable.findIndex(x => x.abbr === myTeam) + 1,
    cut: 6,
    tableName: myLeagueName,
    tradeLine: seasonTradeLine,
    titles,
  };

  if (phase === 'recap') {
    const ws = series.find(s => s.name === 'World Series');
    const myLeague = AL.includes(myTeam) ? 'AL' : 'NL';
    const myRank = mlbStandings(league, AL.includes(myTeam) ? AL : undefined)
      .filter(x => AL.includes(myTeam) ? true : !AL.includes(x.abbr))
      .findIndex(x => x.abbr === myTeam) + 1;
    /* Round 187: the verdict curtain. Every string below is exactly what
       Round 180 wrote; stageVerdict only decides confetti and tone. */
    const staging = stageVerdict({ iAmChampion: champion === myTeam, fired });
    /* Round 1020: the season is over and the winter runs after the draft, so
       the re-sign desk is a box here, under the verdict. Open, it takes the
       screen, with a back button to the recap. */
    const recapDesk = gm && !fired ? deskFacts(hubFacts) : null;
    if (gm && recapDesk && gmPanelFor(MLB_RECAP_PANELS, gmOpen)) {
      return (
        <div className="space-y-4">
          <GmDeskMount sport="mlb" desk={gm} facts={recapDesk} panels={MLB_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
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
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.05s' }}>{label(champion)} win the {league.season} World Series</p>
          <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.3s' }}>
            {champion === myTeam
              ? 'Your roster. Your rings. Raise the trophy.'
              : `Your ${label(myTeam)} finished ${my.wins}-${my.losses}, No. ${myRank} in the ${myLeague}.`}
          </p>
          {/* Round 180: ownership's verdict on the mandate. */}
          {gradeLine && (
            <p className={cn('cm-slam mt-2 text-sm font-bold', fired ? 'text-destructive' : 'text-gold')} style={{ animationDelay: '0.5s' }}>{gradeLine}</p>
          )}
          {mandate && !fired && (
            <p className="cm-rise mt-1 text-[11px] text-muted-foreground" style={{ animationDelay: '0.7s' }}>Trust upstairs: {trust} of 100{trust <= 25 ? '. The seat is hot.' : '.'}</p>
          )}
          {ws && (
            <p className="cm-tick-in mt-2 text-xs text-muted-foreground" style={{ animationDelay: '0.8s' }}>
              World Series: {label(ws.winner)} beat {label(ws.winner === ws.home ? ws.away : ws.home)} {Math.max(ws.homeWins, ws.awayWins)}-{Math.min(ws.homeWins, ws.awayWins)}
            </p>
          )}
          <div className="cm-rise mt-2 max-h-40 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground" style={{ animationDelay: '0.95s' }}>
            {series.filter(s => s.name !== 'World Series').map((s, i) => (
              <p key={i}>{s.name}: {label(s.winner)} {s.winner === s.home ? s.homeWins : s.awayWins}-{s.winner === s.home ? s.awayWins : s.homeWins}</p>
            ))}
          </div>
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: '1.2s' }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Rings <b className="text-gold">{titles}</b></span>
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
                gameName="MLB Front Office"
                gamePath="/mlb-front-office"
                score={`${titles} rings in ${seasonsPlayed} seasons`}
                customText={`MLB Front Office ⚾ ${champion === myTeam ? `My ${label(myTeam)} just won the World Series!` : `${label(champion)} took the World Series.`} ${titles} rings in ${seasonsPlayed} seasons. douknowball.com/mlb-front-office`}
              />
            </div>
          )}
        </div>
        {save.status === 'idle' && <MlbOctoberScores rows={series} season={league.season} team={myTeam} worldId={worldId.current} label={label} />}
        <OctoberRecap rows={series} team={myTeam} unavailable={octoberUnavailable} label={label} />
        {lastRound.current && (
          <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {roundHeadlines(lastRound.current).map((line, index) => <p key={index}>{line}</p>)}
          </div>
        )}
        {roundResults}
        {gm && recapDesk && (
          <GmDeskMount sport="mlb" desk={gm} facts={recapDesk} panels={MLB_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        )}
      </div>
    );
  }

  if (phase === 'draft' && draftClass) {
    /* Round 530: after the last pick the offseason has run and the season
       has rolled, so the heading reads the season as it stands rather than
       one on from it, and the board is put away: no picks, no grid, just the
       card and its Continue button. */
    const draftDone = draftCompleted;
    const ownedPicks = mlbDraftCapital(my!) ?? 0;
    const availablePicks = Math.min(picksLeft, ownedPicks);
    const matchingProspects = draftPosition ? draftClass.filter(prospect => prospect.pos === draftPosition) : draftClass;
    // With the desk on, the board follows your scout's order.
    const orderedProspects = gm ? [...matchingProspects].sort((a, b) => gradeOf(b) - gradeOf(a) || a.id.localeCompare(b.id)) : matchingProspects;
    const board = draftPosition ? orderedProspects : orderedProspects.slice(0, 14);
    return (
      <div className="space-y-4">
        <CelebrationStyles />
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">The {draftDone ? league.season : league.season + 1} Draft</p>
          {draftDone ? (
            <p className="mt-1 text-xs text-muted-foreground">
              That is your draft done. The offseason has run and the new season is set up on the hub.
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              You hold <b className="text-gold">{availablePicks}</b> pick{availablePicks === 1 ? '' : 's'}. {gm ? "Grades are your scouting director's read, and a better one misses by less." : 'Scout grades carry error.'}
              {/* Round 829 review: said before the pick, not after it. */}
              {my?.depth ? ` The roster limit is ${mlbRosterMax(my)}: if your picks take you over it, option eligible picks to Triple-A or DFA down before Round 1.` : ''}
            </p>
          )}
        </div>
        {draftNight && <DraftNightCard night={draftNight} onContinue={draftDone ? leaveDraft : undefined} />}
        {draftDone && !draftNight && <button type="button" onClick={leaveDraft} className="min-h-[44px] w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Continue to the hub</button>}
        {!draftDone && (picksLeft <= 0 || ownedPicks === 0) && <div className="rounded-xl border border-border bg-card p-3 space-y-2">
          <p className="text-xs text-muted-foreground">You have no owned picks left. Finish the rival draft and offseason to start the next season.</p>
          <button type="button" onClick={finishWithoutPick} className="min-h-[44px] w-full rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Finish draft and run offseason</button>
        </div>}
        {!draftDone && picksLeft > 0 && ownedPicks > 0 && draftClass.length === 0 && <div className="rounded-xl border border-border bg-card p-3 space-y-2">
          <p className="text-xs text-muted-foreground">This saved draft has no prospects left. Replace the remaining board to use your picks. Earlier selections stay on their teams.</p>
          <button type="button" onClick={replaceDraftBoard} className="min-h-[44px] w-full rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Replace remaining draft board</button>
        </div>}
        {!draftDone && availablePicks > 0 && draftClass.length > 0 && <DraftProspectPositionFilter
          positions={draftClass.map(prospect => prospect.pos)} value={draftPosition} onChange={setDraftPosition} matches={matchingProspects.length} />}
        {!draftDone && availablePicks > 0 && <div key={draftPosition} className="grid max-h-96 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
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

  const t = MLB_TEAM_MAP.get(myTeam)!;

  const tiles = foHubTiles(hubFacts);
  /* Round 1020: the desk's boxes sit under the board's own; a desk panel open hides the board's boxes. */
  const hubDesk = deskFacts(hubFacts);
  const deskPanelOpen = gmPanelFor(MLB_DESK_PANELS, gmOpen) !== null;
  const openPanel = (key: FoPanelKey) => { setCutArmed(null); setGmOpen(null); setTab(key === 'play' ? 'round' : key); };
  /* Round 631: dead money on the payroll line, only when there is any. */
  const dead = deadCapUsed(my);
  /* Round 631: at the engine's floor every DFA waits, at its ceiling every Sign does, and both say why. */
  const cutBlock = cutRefusal({ players: active }, mlbRosterMin(my));
  const fullBlock = rosterFullRefusal({ players: active }, mlbRosterMax(my));
  const overLimit = mlbOverLimit(my);
  const panelTitle = tiles.find(x => (x.key === 'play' ? 'round' : x.key) === tab)?.title ?? '';
  const tradeOwnPlayers = [...active].sort((a, b) => b.ovr - a.ovr);
  const tradePartnerPlayers = tradePartner ? mlbActivePlayers(league.teams[tradePartner]).sort((a, b) => b.ovr - a.ovr) : [];
  const marketPositions = tab === 'market' ? [...new Set(league.freeAgents.map(player => player.pos))].sort() : [];
  const marketNeedle = foldName(marketQuery);
  const marketMatches = tab === 'market' ? league.freeAgents
    .filter(player => (!marketPosition || player.pos === marketPosition) && foldName(player.name).includes(marketNeedle))
    .sort((a, b) => b.ovr - a.ovr) : [];
  const lastMarketPage = Math.max(0, Math.ceil(marketMatches.length / FREE_AGENT_PAGE_SIZE) - 1);
  const currentMarketPage = Math.min(marketPage, lastMarketPage);
  const marketStart = currentMarketPage * FREE_AGENT_PAGE_SIZE;
  const marketEnd = Math.min(marketStart + FREE_AGENT_PAGE_SIZE, marketMatches.length);
  const revealTradeRoster = (button: HTMLButtonElement, visible: number, reveal: () => void) => {
    const panel = button.closest('[data-mlb-trade-roster]');
    reveal();
    requestAnimationFrame(() => {
      if (!panel?.isConnected || (document.activeElement !== document.body && document.activeElement !== button)) return;
      const list = panel.querySelector<HTMLDivElement>('[data-mlb-trade-list]');
      const next = list?.querySelectorAll<HTMLButtonElement>('[data-mlb-trade-choice]')[visible];
      if (next && !next.disabled && list) {
        next.focus({ preventScroll: true });
        const row = (next.closest('[data-trade-row]') ?? next).getBoundingClientRect(), bounds = list.getBoundingClientRect();
        if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
        else if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
      } else panel.querySelector<HTMLElement>('[data-mlb-trade-count]')?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="space-y-4">
      <CelebrationStyles />
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="rounded-full px-3 py-1 font-bold text-white" style={{ background: t.color }}>{label(myTeam)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{league.season} · Round {league.round}/{MLB_ROUNDS}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Record <b className="text-foreground">{my.wins}-{my.losses}</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Strength <b className="text-primary">{strength}</b></span>
        <span className={cn('rounded-full border border-border bg-card px-3 py-1', room < 5 ? 'text-destructive' : 'text-muted-foreground')}>Tax room <b>${room}M</b></span>
      </div>
      {regularCalendar && <div className="text-center text-xs"><FoRoundWindow calendar={regularCalendar} round={league.round} label="Upcoming modeled round window" /></div>}

      {/* Round 180: the owner card, always visible on the hub. The cut is my
          league's six October seeds, the same read the bracket uses. */}
      {mandate && (
        <OwnerMandateCard
          mandate={mandate}
          trust={trust}
          pace={league.round > 1 && league.round <= MLB_ROUNDS
            ? mandatePace(mandate, my.wins, (league.round - 1) / MLB_ROUNDS,
                mlbLeagueSeeds(league, AL.includes(myTeam)).includes(myTeam))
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
      {tab === null && hubDesk && !deskPanelOpen && <MlbDeskHelp league={league} />}
      {tab === null && hubDesk && (
        <GmDeskMount sport="mlb" desk={gm ?? readGmDesk(undefined)} facts={hubDesk} panels={MLB_DESK_PANELS}
          open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
      )}

      {feed.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
          {feedRows(feed.slice(0, 5), `${league.season}:r${league.round}`)}
        </div>
      )}

      {tab === 'team' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">
            Payroll ${mlbCapUsed(my)}M against the ${league.cap}M tax line
            {dead > 0 && <> · dead money <b className="text-destructive">${dead}M</b></>}
          </p>
          <p className="mb-2 text-center text-[10px] text-muted-foreground">{capNote()}</p>
          {cutBlock && <p data-cut-block className="mb-2 text-center text-[10px] text-destructive">{cutBlock}</p>}
          {/* Round 829: who the sim plays is a fact the engine decides, so the
              screen reads it from the engine rather than guessing. */}
          <p className="mb-2 text-center text-[10px] text-muted-foreground" data-roster-count>
            {farmCount > 0 ? `${active.length} active · ${farmCount} in Triple-A` : `${active.length} on the roster`}. The usual sim picks are your best healthy 8 bats, 3 starters and 2 relievers.
          </p>
          {/* Round 829 review: real men on made up money, said where the money
              is shown, and the re-sign jump said before it lands. */}
          <p className="mb-2 text-center text-[10px] text-muted-foreground" data-salary-note>
            Salaries are the game&apos;s own, not real contracts.
            {my.depth ? ' The men the sim plays opened at their rating\'s price and the rest on 0.7M depth deals. When any deal runs out he re-signs at his rating\'s price or walks, so a last year deal can cost a lot more next season.' : ''}
          </p>
          {overLimit > 0 && (
            <p data-over-limit className="mb-2 text-center text-[10px] text-destructive">
              {overLimit} over the limit of {mlbRosterMax(my)}. Option eligible prospects or DFA down before Round {league.round}.
            </p>
          )}
          {farmSaveError && <p role="alert" className="mb-2 text-xs text-destructive">Could not save the Triple-A move. Try again.</p>}
          {/* Round 829: 26 men, so three small groups inside the one box. Every
              row is still drawn, and the box scrolls, never the page. */}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {(() => {
              const plays = new Set(mlbSimReads(my));
              const groups: { key: string; title: string; men: MlbGmPlayer[] }[] = [
                { key: 'bats', title: 'Position players', men: my.players.filter(p => !isPitcher(p)) },
                { key: 'rot', title: 'Starting pitchers', men: my.players.filter(p => p.pos === 'SP') },
                { key: 'pen', title: 'Bullpen', men: my.players.filter(p => p.pos === 'RP' || p.pos === 'CL') },
              ];
              return groups.filter(g => g.men.length > 0).flatMap(g => [
                <p key={`h-${g.key}`} data-roster-group={g.key} className="pt-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:col-span-2">
                  {g.title} ({g.men.length})
                </p>,
                ...[...g.men].sort((a, b) => b.ovr - a.ovr).map(p => {
              /* Round 631: the cost is on screen before the second tap. */
              const cost = deadMoneyFor(p);
              const inFarm = mlbIsInTripleA(p, myTeam);
              const farmMove = league.round === 1 || inFarm
                ? mlbFarmChoice(league, myTeam, { ...p, draftedBy: rookieRights(p) }) : null;
              const recall = p.draftedBy?.team === myTeam ? p.farmAssignment?.recalled : undefined;
              const arming = !inFarm && cutArmed === p.id;
              return (
              <div key={p.id} data-roster-row={p.id} className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <div className="flex items-center justify-between">
                <span className="min-w-0">
                  <span className={cn('block truncate font-bold', p.out > 0 ? 'text-destructive' : 'text-foreground')}>{p.name} {p.out > 0 ? `(IL ${p.out}r)` : ''}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {p.pos} · {p.age}y · ${p.salary}M x{p.years}
                    {/* Round 829 review: the jump, on his row, a season before it lands */}
                    {my.depth && p.years === 1 && mlbSalaryFor(p.ovr) > p.salary && <span data-last-year> (last year, his price is ${mlbSalaryFor(p.ovr)}M)</span>}
                    {' · '}<span data-sim-plays={plays.has(p.id) ? 'yes' : 'no'}>{inFarm ? 'Triple-A' : plays.has(p.id) ? 'plays' : 'depth'}</span>
                    {p.partial && <span data-partial className="text-gold"> · thin 2026 data</span>}
                  </span>
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}</b>
                  {!inFarm && <button
                    onClick={() => setCutArmed(arming ? null : p.id)}
                    disabled={!!cutBlock}
                    title={cutBlock ?? `Designate him for assignment and $${cost.now}M stays on this season's payroll`}
                    className={cn('rounded-full border border-border px-2 py-0.5 text-[10px] disabled:opacity-40',
                      arming ? 'text-foreground' : 'text-muted-foreground hover:border-destructive hover:text-destructive')}
                  >
                    {arming ? 'Keep' : `DFA, $${cost.now}M dead`}
                  </button>}
                </span>
                </div>
                {farmMove && <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <button
                    type="button"
                    className="rounded-full border border-border px-2 py-1 text-[10px] text-foreground disabled:opacity-40"
                    aria-label={farmMove.move === 'option' ? `Option ${p.name} to Triple-A` : `Recall ${p.name}`}
                    disabled={!!farmMove.reason}
                    onClick={() => doFarmMove(p.id, farmMove.move)}
                  >
                    {farmMove.move === 'option' ? 'Option to Triple-A' : 'Recall'}
                  </button>
                  <span className="text-[10px] text-muted-foreground">
                    {farmMove.reason ?? (farmMove.move === 'option'
                      ? `Opens one active spot. His salary stays on payroll. Recall needs an open spot. Wait ${isPitcher(p) ? '3 rounds' : '2 rounds'} or recall early for an injury in his role.`
                      : farmMove.injured ? `Covers ${farmMove.injured.name} on the IL.` : 'Takes one active roster spot.')}
                  </span>
                </div>}
                {recall && <p className="mt-1 text-[10px] text-muted-foreground">
                  Recalled in {recall.season}, Round {recall.round}{recall.coverage ? ` to cover ${recall.coverage.name} on the IL` : ''}.
                </p>}
                {arming && (
                  <div className="mt-1.5 rounded-lg border border-destructive/50 bg-destructive/10 p-2 space-y-1.5" data-cut-confirm>
                    <p className="text-[10px] text-foreground">
                      DFA {p.name}? ${cost.now}M of his ${p.salary}M stays on this season's payroll as dead money
                      {cost.next > 0 ? `, and $${cost.next}M lands on next season's` : ''}. He goes to the pool and you cannot sign him back until the offseason.
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => doRelease(p.id)}
                        className="flex-1 rounded-lg bg-destructive px-2 py-1 text-[10px] font-bold text-destructive-foreground hover:opacity-90"
                      >
                        DFA him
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
                }),
              ]);
            })()}
          </div>
        </div>
      )}

      {tab === 'market' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">Free agents (tax room ${room}M). A man you designated for assignment waits until next season.</p>
          {fullBlock && <p data-sign-block className="mb-2 text-center text-[10px] text-destructive">{fullBlock}</p>}
          <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input type="search" aria-label="Search free agents" placeholder="Search names" value={marketQuery}
              onChange={e => { setMarketQuery(e.target.value); setMarketPage(0); }}
              className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-2 text-base" />
            <select aria-label="Free agent position" value={marketPosition} onChange={e => { setMarketPosition(e.target.value); setMarketPage(0); }}
              className="min-h-11 max-w-full rounded-lg border border-border bg-background px-2 text-sm">
              <option value="">All positions</option>
              {marketPosition && !marketPositions.includes(marketPosition) && <option value={marketPosition}>{marketPosition}</option>}
              {marketPositions.map(position => <option key={position} value={position}>{position}</option>)}
            </select>
          </div>
          <p role="status" className="mb-2 text-center text-xs text-muted-foreground">
            {marketMatches.length > 0 ? 'Showing ' + (marketStart + 1) + ' to ' + marketEnd + ' of ' + marketMatches.length + ' free agents'
              : league.freeAgents.length ? 'No free agents match these filters.' : 'No free agents are available.'}
          </p>
          <div key={currentMarketPage} className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {marketMatches.slice(marketStart, marketEnd).map(p => {
              /* Round 631: the engine's own refusal, so the button is never
                 live when pressing it would do nothing. */
              const refusal = signRefusal(my, p.id, CUT_SAID);
              return (
              <div key={p.id} data-fa-row={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="block break-words font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · wants ${p.salary}M</span>
                  {refusal && <span className="block text-[10px] text-destructive">{refusal}</span>}
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}</b>
                  <button onClick={() => doSign(p.id)} disabled={p.salary > room || !!refusal || !!fullBlock} title={refusal ?? fullBlock ?? undefined} className="min-h-11 rounded-full bg-primary px-2.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40">Sign</button>
                </span>
              </div>
              );
            })}
          </div>
          {lastMarketPage > 0 && (
            <div className="mt-2 flex justify-center gap-2">
              <button type="button" disabled={currentMarketPage === 0} onClick={() => setMarketPage(currentMarketPage - 1)}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Previous free agents</button>
              <button type="button" disabled={currentMarketPage === lastMarketPage} onClick={() => setMarketPage(currentMarketPage + 1)}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Next free agents</button>
            </div>
          )}
        </div>
      )}

      {tab === 'trade' && (
        <div className="rounded-2xl border border-border bg-card p-3 space-y-2">
          {/* Round 82: Trade Finder, shop a player and let the league bid */}
          <div className="rounded-xl border border-gold/30 bg-gold/5 p-2.5 space-y-2" data-mlb-trade-roster="finder">
            <p className="text-center text-[11px] font-bold text-foreground">🔍 Trade Finder</p>
            <p className="text-center text-[10px] text-muted-foreground">Pick one of your players and shop him. Only deals the AI genuinely accepts show up, payroll checked.{gm ? ' No pick sweeteners: in MLB only Competitive Balance picks can be traded, and this game awards none.' : ''}</p>
            <p tabIndex={-1} data-mlb-trade-count className="text-center text-[10px] text-muted-foreground">Showing {Math.min(tradeOwnVisible, tradeOwnPlayers.length)} of {tradeOwnPlayers.length} players</p>
            <div className={cn(tradeRosterStyles.list, 'grid grid-cols-2 gap-1')} data-mlb-trade-list="finder">
              {tradeOwnPlayers.slice(0, tradeOwnVisible).map(p => (
                <button key={p.id} data-mlb-trade-choice={p.id} aria-pressed={myTradePiece === p.id} onKeyDown={e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }} onClick={() => selectTradePlayer(p.id)} className={cn(tradeRosterStyles.player, 'flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                  <span className={cn(tradeRosterStyles.name, 'text-foreground')}>{p.name} ({p.pos})</span><b className="shrink-0 text-primary">{p.ovr}</b>
                </button>
              ))}
            </div>
            <button type="button" disabled={tradeOwnVisible >= tradeOwnPlayers.length} onClick={e => revealTradeRoster(e.currentTarget, tradeOwnVisible, () => setTradeOwnVisible(n => n + 8))} className={cn(tradeRosterStyles.action, 'w-full rounded-lg border border-border text-xs font-semibold disabled:opacity-50')}>{tradeOwnVisible < tradeOwnPlayers.length ? 'Load more players' : 'All players shown'}</button>
            <TradeFinderFilters teams={league.teams} myTeam={myTeam} filters={shopFilters} onChange={changeShopFilters} allowPickOffers={!gm} />
            <button onClick={doShop} disabled={!myTradePiece} className={cn(tradeRosterStyles.action, 'w-full rounded-full bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground disabled:opacity-40')}>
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
            {MLB_TEAMS.filter(x => x.id !== myTeam).map(x => (
              <button key={x.id} onClick={() => { setTradePartner(x.id); setTradePartnerVisible(8); }} className={cn(tradeRosterStyles.action, 'rounded-full border px-2 py-0.5 text-[10px] font-bold', tradePartner === x.id ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                {x.id}
              </button>
            ))}
          </div>
          {/* Round 190: an open call takes over the desk until it ends. */}
          {talks && (() => {
            const minePiece = active.find(p => p.id === talks.myPieceId);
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
              <p className="text-center text-[10px] text-muted-foreground">1. Pick who YOU send. 2. Tap who you want back and open talks. The other GM counters like a person: {gm ? 'a lesser man instead, or the dial tone. In MLB only Competitive Balance picks can be traded, and this game awards none, so none goes in.' : 'a pick to close the gap, a lesser man instead, or the dial tone.'}{gm ? ` Deals shut once round ${mlbTradeWindow(league).deadlineAfter + 1} is played.` : ''}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0 space-y-1" data-mlb-trade-roster="send">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You send</p>
                  <p tabIndex={-1} data-mlb-trade-count className="text-center text-[10px] text-muted-foreground">Showing {Math.min(tradeOwnVisible, tradeOwnPlayers.length)} of {tradeOwnPlayers.length} players</p>
                  <div className={cn(tradeRosterStyles.list, 'space-y-1')} data-mlb-trade-list="send">
                  {tradeOwnPlayers.slice(0, tradeOwnVisible).map(p => (
                    <button key={p.id} data-mlb-trade-choice={p.id} aria-pressed={myTradePiece === p.id} onKeyDown={e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }} onClick={() => selectTradePlayer(p.id)} className={cn(tradeRosterStyles.player, 'flex w-full items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                      <span className={cn(tradeRosterStyles.name, 'text-foreground')}>{p.name} ({p.pos})</span><b className="shrink-0 text-primary">{p.ovr}</b>
                    </button>
                  ))}
                  </div>
                  <button type="button" disabled={tradeOwnVisible >= tradeOwnPlayers.length} onClick={e => revealTradeRoster(e.currentTarget, tradeOwnVisible, () => setTradeOwnVisible(n => n + 8))} className={cn(tradeRosterStyles.action, 'w-full rounded-lg border border-border text-xs font-semibold disabled:opacity-50')}>{tradeOwnVisible < tradeOwnPlayers.length ? 'Load more players' : 'All players shown'}</button>
                </div>
                <div className="min-w-0 space-y-1" data-mlb-trade-roster="receive">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You get ({tradePartner})</p>
                  <p tabIndex={-1} data-mlb-trade-count className="text-center text-[10px] text-muted-foreground">Showing {Math.min(tradePartnerVisible, tradePartnerPlayers.length)} of {tradePartnerPlayers.length} players</p>
                  <div className={cn(tradeRosterStyles.list, 'space-y-1')} data-mlb-trade-list="receive">
                  {tradePartnerPlayers.slice(0, tradePartnerVisible).map(p => {
                    /* Round 631: the trade paths refuse a man you let go this season, so the screen says so. */
                    const back = tradeRefusal(my, p.id, CUT_SAID);
                    return (
                    <div key={p.id} data-trade-row={p.id} className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1 text-[11px]">
                      <span className="w-full min-w-0">
                        <span className={cn(tradeRosterStyles.name, 'block text-foreground')}>{p.name} ({p.pos}) <b className="text-primary">{p.ovr}</b></span>
                        {back && <span className="block text-[9px] text-destructive">{back}</span>}
                      </span>
                      <button data-mlb-trade-choice={p.id} onKeyDown={e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }} onClick={() => openTradeTalks(p.id)} disabled={!myTradePiece || !!back} title={back ?? undefined} className={cn(tradeRosterStyles.action, 'shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-bold text-primary-foreground disabled:opacity-40')}>Open talks</button>
                    </div>
                    );
                  })}
                  </div>
                  <button type="button" disabled={tradePartnerVisible >= tradePartnerPlayers.length} onClick={e => revealTradeRoster(e.currentTarget, tradePartnerVisible, () => setTradePartnerVisible(n => n + 8))} className={cn(tradeRosterStyles.action, 'w-full rounded-lg border border-border text-xs font-semibold disabled:opacity-50')}>{tradePartnerVisible < tradePartnerPlayers.length ? 'Load more players' : 'All players shown'}</button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'round' && (
        <>
        <div className="rounded-2xl border border-gold/40 bg-card p-4 text-center">
          <p className="mb-2 text-sm text-foreground">Each round simulates a week and a half of baseball across the league.</p>
          {bullpen && <details className="mx-auto mb-3 max-w-sm rounded-xl border border-border p-3 text-left">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Bullpen matchup card</summary>
            <p className="text-sm">{bullpen.lead.name} ({bullpen.lead.ovr} OVR) and {bullpen.partner.name} ({bullpen.partner.ovr} OVR) are your top two healthy relief arms.</p>
            <p className="my-2 text-xs text-muted-foreground">In each pair, give one game to your lead arm and the other to your partner. For example, hold your lead arm for game 2 to cover that opponent. Automatic uses their usual combined rating. If either arm drops out of the pair, the usual unit plays.</p>
            {bullpen.calls.map((call, pair) => <label key={pair} className="mb-2 block text-xs font-semibold">
              Games {pair * 2 + 1} and {pair * 2 + 2}
              <span className="block font-normal text-muted-foreground">{bullpen.games.slice(pair * 2, pair * 2 + 2).map(game =>
                game.label + ' (' + game.record + (game.divisionRival ? ', division rival' : '') + ')').join(' / ')}</span>
              <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm" value={call} onChange={event => {
                const next = setMlbBullpenCall(league, myTeam, pair, event.target.value as MlbBullpenCall);
                if (next === league) return;
                persist({}, next, myTeam, saved => {
                  setBullpenSaveError(!saved);
                  if (saved) setLeague(next);
                });
              }}>
                <option value="auto">Automatic</option>
                <option value="first">Lead arm in game {pair * 2 + 1} {bullpen.games[pair * 2].label}</option>
                <option value="second">Lead arm in game {pair * 2 + 2} {bullpen.games[pair * 2 + 1].label}</option>
              </select>
            </label>)}
            {bullpenSaveError && <p role="alert" className="text-xs text-destructive">Could not save your bullpen card. Choose the assignment again to retry.</p>}
          </details>}
          {(development?.eligible.length > 0 || developmentPlan) && (
            <div className="mx-auto mb-3 max-w-sm text-left">
              <label className="block text-xs font-semibold">
                Development start
                <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={developmentPlan?.playerId ?? ''} onChange={event => {
                    const next = setMlbDevelopmentStart(league, myTeam, event.target.value);
                    if (next === league) return;
                    persist({}, next, myTeam, saved => {
                      setDevelopmentSaveError(!saved);
                      if (saved) setLeague(next);
                    });
                  }}>
                  <option value="">Usual batting lineup</option>
                  {developmentPlan && !development?.eligible.some(player => player.id === developmentPlan.playerId) && (
                    <option value={developmentPlan.playerId} disabled>Saved choice unavailable</option>
                  )}
                  {development?.eligible.map(player => <option key={player.id} value={player.id}>{player.name} · {player.ovr} OVR</option>)}
                </select>
              </label>
              <p className="mt-1 text-xs text-muted-foreground">Once per season, give a bench hitter aged 24 or under a full round and up to one OVR point toward their potential. The preview includes hitters due back from the IL.</p>
              {developmentPreview ? <p className="mt-1 text-xs text-muted-foreground" data-development-preview>
                {developmentPreview.player.name} replaces {developmentPreview.replaced.name}. Team strength with current pitching {mlbStrength(my, developmentRotation, undefined, developmentPreview.usualBats).toFixed(2)} usual · {mlbStrength(my, developmentRotation, undefined, developmentPreview.bats).toFixed(2)} with the change.
              </p> : developmentPlan && <p className="mt-1 text-xs text-muted-foreground">The saved swap is unavailable. The usual lineup will play unless the planned pair is available at the start of the round.</p>}
              {developmentSaveError && <p role="alert" className="mt-1 text-xs text-destructive">Could not save the development start. Choose it again to retry.</p>}
            </div>
          )}
          {mlbDevelopmentUsed(league, myTeam) && <p className="mx-auto mb-3 max-w-sm text-left text-xs text-muted-foreground">Development start used this season.</p>}
          {(rotation || mlbRotationPlanned(league, myTeam)) && <div className="mx-auto mb-3 max-w-sm text-left">
            <label className="block text-xs font-semibold">
              Pitching plan for Round {league.round}
              <select
                value={mlbRotationPlanned(league, myTeam) ? 'protect' : 'usual'}
                onChange={event => {
                  const next = setMlbRotationPlan(league, myTeam, event.target.value === 'protect');
                  if (next === league) return;
                  persist({}, next, myTeam, saved => {
                    setRotationSaveError(!saved);
                    if (saved) setLeague(next);
                  });
                }}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
              >
                <option value="usual">Usual rotation</option>
                <option value="protect" disabled={!rotation}>Protect the rotation</option>
              </select>
            </label>
            <p className="mt-1 text-xs text-muted-foreground">Use five healthy starters in this round&apos;s pitching rating instead of three. Those five have a {MLB_ROTATION_RISK_REDUCTION}% lower chance of a new simulated injury this round. A healthy backup can cover an injury.</p>
            {rotation ? <p className="mt-1 text-xs text-muted-foreground">Current team strength {rotation.usual.toFixed(1)} usual · {rotation.protected.toFixed(1)} protected.</p>
              : <p className="mt-1 text-xs text-muted-foreground">Five healthy starters are needed. The usual rotation will play if the plan is unavailable.</p>}
            {rotationSaveError && <p role="alert" className="mt-1 text-xs text-destructive">Could not save the pitching plan. Choose it again to retry.</p>}
          </div>}
          {overLimit > 0 && (
            <p data-over-limit className="mb-2 text-xs text-destructive">
              You are carrying {active.length} active players, {overLimit} over the limit of {mlbRosterMax(my)}. Option eligible prospects or DFA down in Roster before you play.
            </p>
          )}
          {showOctoberChoice && (octoberStarters.length === 3 || octoberBooked) && (
            <div className="mx-auto mb-3 max-w-sm text-left">
              <label className="block text-xs font-semibold">
                October rotation
                <select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                  value={octoberBooked ?? 'usual'} onChange={event => {
                    const choice = event.target.value;
                    if (choice !== 'ace' && choice !== 'usual' && choice !== 'elimination') return;
                    const next = setMlbOctoberRotation(league, myTeam, choice === 'elimination' ? choice : choice === 'ace');
                    if (next === league) return;
                    persist({}, next, myTeam, saved => {
                      setOctoberSaveError(!saved);
                      if (saved) setLeague(next);
                    });
                  }}>
                  <option value="usual">Usual rotation</option>
                  <option value="ace" disabled={octoberStarters.length !== 3}>Start the ace first</option>
                  <option value="elimination" disabled={octoberStarters.length !== 3}>Use the ace in elimination games</option>
                </select>
              </label>
              <p className="mt-1 text-xs text-muted-foreground">Your three best healthy starters pitch in rating order in each playoff series. The usual rotation averages all three.</p>
              <p className="mt-1 text-xs text-muted-foreground">The elimination plan brings your ace in only if he still rates higher than the scheduled starter. He pitches at a lower rating until {MLB_OCTOBER_REST_GAMES} team games have passed since his last start, even across series.</p>
              {octoberBooked && <p className="mt-1 text-xs text-muted-foreground" data-october-preview>
                {octoberStarters.length === 3
                  ? octoberStarters.map(player => player.name + ' ' + player.ovr).join(' · ')
                  : 'The usual rotation will play if you are short of three healthy starters when October begins.'}
              </p>}
              {octoberBooked === 'elimination' && octoberStarters.length === 3 && <p className="mt-1 text-xs text-muted-foreground">
                {octoberStarters[0].name} would pitch at {mlbOctoberShortRestRating(octoberStarters[0].ovr)} OVR on short rest.
              </p>}
              {octoberSaveError && <p role="alert" className="mt-1 text-xs text-destructive">Could not save the October rotation. Choose it again to retry.</p>}
            </div>
          )}
          <button onClick={() => playRounds()} disabled={overLimit > 0} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40">
            <ShieldHalf className="h-4 w-4" /> {league.round >= MLB_ROUNDS ? 'Final stretch + October' : `Play Round ${league.round}`}
          </button>
          {dateChoices.length > 0 && <div className="mx-auto mt-3 max-w-sm space-y-2 text-left">
            <label className="block text-xs font-semibold">
              Advance through date
              <select value={selectedDate?.round ?? ''} onChange={event => setThroughRound(Number(event.target.value) || null)}
                disabled={overLimit > 0 || save.status !== 'idle'}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
                <option value="">Choose a modeled date</option>
                {dateChoices.map(option => <option key={option.round} value={option.round}>{option.label} · Round {option.round}</option>)}
              </select>
            </label>
            <p className="text-xs text-muted-foreground">Stops after a new injury or staff offer.</p>
            <button type="button" disabled={!selectedDate || overLimit > 0 || save.status !== 'idle'}
              onClick={() => { if (selectedDate) playRounds(selectedDate.round); }}
              className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold disabled:opacity-50">Play through date</button>
          </div>}
          {dateAdvanceNote && <p role="status" className="mt-2 text-xs text-muted-foreground">{dateAdvanceNote}</p>}
          <p className="mt-2 text-[10px] text-muted-foreground">Division winners seed 1-3, wild cards 4-6. Top two seeds skip the best-of-3 Wild Card round.</p>
        </div>
        {!bullpen && <FoRoundOpponents league={league} club={myTeam} competition="MLB" games={MLB_GAMES_PER_ROUND} label={label} worldId={worldId.current} />}
        {roundResults}
        </>
      )}

      {tab === 'standings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {MLB_DIVISIONS.map(div => (
              <div key={div.name}>
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{div.name}</p>
                {mlbStandings(league, div.teams).map((x, i) => (
                  <div key={x.abbr} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', x.abbr === myTeam ? 'bg-gold/10' : '')}>
                    <span className={cn(i === 0 ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                      {i + 1}. {label(x.abbr)}
                    </span>
                    <span className="text-muted-foreground">{x.wins}-{x.losses}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">Win the division to lock a top-3 seed; three wild cards per league.</p>
          <MlbDraftHistory entries={archivedDrafts} clubName={label} />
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
