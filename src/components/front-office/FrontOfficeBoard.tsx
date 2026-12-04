import { type GmPick } from '@/lib/gmPicks';
import { resolveNflOpeningPicks, nflOpeningPickNote } from '@/lib/nflOpeningDraftRights';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, ChevronLeft, Crown, RotateCcw, ShieldHalf } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import SaveMovedNotice from '@/components/SaveMovedNotice';
import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { FO_TEAMS, FO_TEAM_MAP } from '@/data/frontOfficePlayers';
import { DraftNightCard } from '@/components/front-office-shared/DraftNightCard';
import { NflFullDraftResults } from '@/components/front-office/NflFullDraftResults';
import { buildDraftNight } from '@/lib/draftNight';
import type { DraftNight } from '@/lib/draftNight';
import { createNflDraftRoom, readNflDraftArchive, readNflDraftRoom } from '@/lib/nflSevenRoundDraft';
import { nflDraftOrdersForSeason, runNflDraftToHuman } from '@/lib/nflSevenRoundDraftEngine';
import {
  initLeague, simGame, injuryPass, standings, runPlayoffs, runOffseason, reviewNflWeekRatings,
  generateDraftClass, prospectToPlayer, consumeDraftPick, nflAiDraftPicks, nflDraftContractYears, teamStrength, capUsed, capRoom,
  releasePlayer, signPlayer, proposeTrade, tradeValue, aiWeeklyMoves, divisionOf,
  defenceRating,
  conferenceOf, conferenceSeeds, executeTalksTrade,
  REGULAR_WEEKS, cleanNflGamePersonnel, setTwoTightEndPlan, twoTightEndSkill, readNflSettledWeek, settleNflWeekResults,
  type LeagueState, type Prospect, type PlayoffRound,
  ensureFoLeagueIds, NFL_ROSTER_MIN,
  /* Round 723: the depth chart the sim reads, and the franchise tag. */
  DEPTH_GROUPS, depthChart, swapDepth, starterIds, hasSavedDepth, resetDepth, type DepthPos,
  expiringPlayers, tagRefusal, applyFranchiseTag, franchiseTagSalary,
  /* Round 828: full rosters, the 53 limit and the practice squad. */
  deepRosterRefusal, promoteFromPractice, practicePromotionRefusal, DEEP_ROSTER_MAX, STARTER_SLOTS, tradeProbeCopy, type GmPlayer,
  cleanPracticeElevations, NFL_ELEVATIONS_PER_GAME, NFL_ELEVATIONS_PER_PLAYER,
  practiceElevationCost, practiceElevationRefusal, setPracticeElevation, withPracticeElevations,
  activateFromInjuredReserve, injuredReserveActivationRefusal, injuredReserveEntry, injuredReserveMissedGames,
  injuredReservePlacementRefusal, NFL_IR_MIN_GAMES, NFL_IR_PLAYER_RETURNS, NFL_IR_TEAM_RETURNS, nflActiveRoster,
  nflInjuredReserveReturns, placeOnInjuredReserve, validNflInjuredReserve,
  /* Round 828 follow up: men to cut before Play, the MLB and NHL shape. */
  deepOverLimit,
} from '@/lib/frontOffice';
import { NflWeekResults } from '@/components/front-office/NflWeekResults';
/* Round 631: a cut costs dead money and the man cannot come back this season. */
import { deadMoneyFor, deadCapUsed, signRefusal, cutRefusal, tradeRefusal } from '@/lib/frontOfficeCuts';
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
import { holdPendingSave } from '@/lib/safeStorage';
import { cn } from '@/lib/utils';
import { useRevealScroll } from '@/hooks/useRevealScroll';
// Round 180: the owner upstairs, shared engine and card.
import {
  buildOwnerMandate, strengthRank, mandatePace, gradeSeason,
  FO_TRUST_START, type OwnerMandate, type FoSportWords,
} from '@/lib/foOwnerMandate';
/* Round 1533: the GM's career. The desk host is the one place it lives for all four front offices
   (src/lib/gmDeskHost.ts); this board binds it through the NFL's read adapter and src/lib/nflGmDesk.ts.
   Round 1550: the page carries only what every screen reads (src/lib/gmCareerFace.ts: the record and XP readers,
   the hub boxes, the summer's ask). The rest (the verdict, the market, a seat, the year out, the out of work
   screen) is the career kit, fetched when it is needed: nflCareerKit.ts says when, useGmCareerKit below asks. */
import { GM_HOST_KEYS, hostSummerMandate } from '@/lib/gmCareerFace';
import type { GmCareerBinding } from '@/lib/gmDeskHost';
import { loadNflCareerKit, nflCareerKitLoader, type NflCareerKit } from '@/components/front-office/nflCareerKitLoad';
/* Round 1561: the board's career glue is every sport's now (the kit's state and when to ask, the holding box, the
   binding the three boxes read), shared with the NHL board */
import { useGmCareerKit } from '@/components/front-office-shared/useGmCareerKit';
import { GmCareerKitHolding } from '@/components/front-office-shared/GmCareerKitHolding';
import { careerBindingOf } from '@/components/front-office-shared/careerBinding';
import { GM_CAREER_PANELS, gmCareerFloor } from '@/components/front-office-shared/gmCareerDesk';
import type { GmTree } from '@/lib/gmXp';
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
import { isFrontOfficeSave } from '@/lib/frontOfficeSave';
/* Round 1019: the GM desk (staff, the re-sign desk, the pick ledger, packages
   and the deadline), the shape Round 987 gave the NHL. One optional `gm`
   field on the save; absent, the board plays exactly as before. */
import { GmDeskMount } from '@/components/front-office-shared/GmDeskMount';
import { type GmDesk, gmPanelFor, readGmDesk, withGmBlock } from '@/lib/gmDesk';
import { gmStaffLevel } from '@/lib/gmStaff';
import {
  deskCopy, nflApplyTradeDeadMoney, nflContractsOf, nflDeadlineRefusal, nflDecideFifthYearOption, nflDeskAfterWeek,
  nflDeskEdges, nflDeskOffseason, nflDeskWeekOptions, nflFifthYearCases,
  expandNflFutureDrafts, nflMirrorPickMove, nflQuickTradePick, nflNoteArrivals, nflPackageCapCheck, nflPicksOf, nflScoutRead, nflSignDraftee, nflStaffOf, nflTradeDeadMoney,
  nflTradeWindow, openNflDesk, syncNflPicks, NFL_DESK_KEYS, readNflFullDraftLedger,
  nflSeasonCounted, NFL_XP_LIVE, NFL_XP_SOURCES,
} from '@/lib/nflGmDesk';
/* By its full path, not './': harnesses bundle a copy of this board from a temp folder. */
import { NFL_DESK_PANELS, NFL_HUB_PANELS, NFL_RECAP_PANELS, type NflDeskFacts } from '@/components/front-office/NflGmDesk';
/* Round 1305: every score a GM reads is told by the football law for the
   winner the engine decided, and his club's games of the season are kept in
   the save. Both are needed in the press's own tick, so they are static;
   the story of a game and its card are not imported here. */
import { nflIsRegular, nflTell, nflWhere } from '@/lib/frontOfficeGameDay';
import { addToGmGameLog, lastGmGame, readGmGameLog, GM_GAME_DAY_BOX, type GmGameDayMount, type GmGameLog } from '@/lib/gmGameLog';
/* Round 1309: the playoffs a round at a time. A press and the load need the
   bracket machine, the NFL's bracket data and its bind in the same tick, so
   they are static; the bracket card and every word only it prints are not
   imported here (they ride with the card's lazy chunk). */
import { inGmPostseason, loadGmPostseason, type GmBracketMount } from '@/lib/gmPostseason';
import { NFL_POSTSEASON, nflPlayTie, nflRoundsOf } from '@/lib/frontOfficePostseason';
import {
  bracketChampion, bracketPairings, bracketWeek, openBracket, playBracketAll, playBracketWeek, type BracketFormat, type GmBracketSave,
} from '@/lib/gmBracket';
/* Round 1542: who scored, the recorder and the readers (static), the roster badge, the season card's props. The close
   (nflCloseSeasonStats) comes with the career kit, in the press that already waits for it. */
import {
  nflAwardList, nflAwardsOf, nflCleanSave, nflMarkRookies, nflPlaysFor, nflRecordGame, nflRecordWeek, NFL_AWARD_LABEL,
} from '@/lib/nflSeasonStats';
import { FoAwardBadge } from '@/components/front-office-shared/FoAwardBadge';
import type { NflSeasonCardProps } from '@/components/front-office/NflSeasonStats';
/* Round 1307: the Game Day tile of the week box. The card, the story of a
   game, the match clock and the "?" are one chunk the week box asks for
   when it opens; the press never waits on it. Made here, at module level:
   a lazy part must be the same component on every render. */
import { lazyPart } from '@/components/front-office-shared/gmLazyPanel';
const NflGameDay = lazyPart<GmGameDayMount>(() => import('@/components/front-office/NflGameDay'));
/* Round 1309: the bracket card, the face of the same box in the playoffs. Made
   once at module level, so the card, its "?" and the ledger's week names are
   one chunk the week box asks for. (Round 1307's note that the final week has
   no Watch is gone: Week 17 has Watch now, and its press opens the bracket.) */
const NflBracket = lazyPart<GmBracketMount>(() => import('@/components/front-office/NflBracket'));
/* Round 1542: who scored. The press credits every touchdown and sack and keeps the season's lines (the recorder and
   the readers are static: they run in the press's own tick and at load; the close is the career kit's); the season card, its leaders, its
   words and the award history are one chunk the recap and Standings ask for. Their imports sit with the others above.
   The card has its own holding box, not the desk's (data-gm-panel-loading means the career kit is on its way, FrontOfficeLazyDesk.test.tsx):
   the same fixed height, so the recap and Standings do not jump when the card lands */
const NflSeasonCardChunk = lazy(() => import('@/components/front-office/NflSeasonStats'));
function NflSeasonCard(props: NflSeasonCardProps) {
  return (
    <Suspense fallback={<div role="status" data-season-stats-loading style={{ minHeight: 260 }} className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">One moment</div>}>
      <NflSeasonCardChunk {...props} />
    </Suspense>
  );
}
/* the three button rows of the playoffs (Week 17, and a round): stacked under sm, three a row from sm up, each one
   height whatever its words, so the box under them never moves from one round to the next */
const PRESS_THREE = 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold leading-tight disabled:opacity-40 sm:h-14';

/* Round 180: 'fired' is new. Zero trust upstairs ends the job the way a
   Club Manager sacking does (Round 1533: the out of work screen, not the end of the save). */
type Phase = 'pick' | 'hub' | 'draft' | 'recap' | 'fired';
type Tab = 'team' | 'market' | 'trade' | 'week' | 'standings';

const SAVE_KEY = 'front-office-save-v1';

/* Round 1309: trades are shut while the bracket is open, for every GM (with the desk on they already are: Week 18 is
   past the deadline). Worded like the deadline's own line. */
const PLAYOFF_TRADE_LINE = 'Trades are shut for the playoffs. Deals open again once the season is over.';

const NFL_WORDS: FoSportWords = { title: 'the Super Bowl', playoffs: 'the playoffs', round: 'a playoff round', games: 17 };

/* Round 828 follow up: what a full roster over 53 owes, in MLB's words for
   the same lock (its feed line, roster box and play box), so the three boards
   read alike. `when` is "before Week 1" or "before you play". */
const overLimitLine = (carrying: number, over: number, when = 'before Week 1') =>
  `You are carrying ${carrying}, ${over} over the limit of ${DEEP_ROSTER_MAX}. Cut ${over === 1 ? 'one man' : `${over} men`} on the Roster box ${when}.`;

type Postseason = { rounds: PlayoffRound[]; champion: string; gradeLine: string | null };

interface SaveShape {
  league: LeagueState;
  myTeam: string;
  phase: Phase;
  titles: number;
  seasonsPlayed: number;
  draftClass: Prospect[] | null;
  picksLeft: number;
  draftBatchesLeft?: number;
  /* Round 180. Optional so pre-180 saves keep loading; repaired on load. */
  mandate?: OwnerMandate | null;
  trust?: number;
  fired?: boolean;
  /* Round 192. The presser itself is transient (a reload ends the scrum,
     same rule as trade talks), but an ANSWERED tilt and the season's
     headline deal survive, so the next mandate honors what was said. */
  pressTilt?: -1 | 0 | 1;
  seasonTradeLine?: string | null;
  /* Round 431. Present on a save written from the recap screen, so the recap
     can be drawn again after a reload. Absent on older saves. */
  postseason?: Postseason | null;
  /* Round 1019: the GM desk (src/lib/gmDesk.ts). Absent on every save written
     before it, and on those the board plays exactly as it did until the GM
     opens a desk box. Each block inside is validated alone. */
  gm?: unknown;
  /* Round 1305: his club's told games of the season (src/lib/gmGameLog.ts).
     Absent on every older save, at the start of a franchise and of a season,
     and whenever it does not read whole: never null, never an empty log. */
  gameLog?: GmGameLog;
  /* Round 1309: the playoff bracket (src/lib/gmBracket.ts), while the season
     is in it: a hub save at Week 18 with no champion for its season. Absent
     everywhere else, never null. Read through src/lib/gmPostseason.ts. */
  playoffs?: GmBracketSave;
}

export default function FrontOfficeBoard() {
  const [phase, setPhase] = useState<Phase>('pick');
  const [saveError, setSaveError] = useState(false);
  const [saveWriteFailed, setSaveWriteFailed] = useState(false);
  const legacyRecap = useRef<{ raw: string; draft: string | null; attempted: boolean } | null>(null);
  const [recapWrite, setRecapWrite] = useState<'failed' | 'moved' | null>(null);
  const pendingSave = useRef<string | null>(null);
  const savedBytes = useRef<string | null>(null);
  const reserveSaveBase = useRef<string | null>(null);
  const [reserveSaveChanged, setReserveSaveChanged] = useState(false);
  /* Round 204: the hub is tiles now, so null means the hub itself and a
     tab key means you have opened that box. Club Manager's Round 74 rule,
     brought to the four GM games. */
  const [tab, setTab] = useState<Tab | null>(null);
  const [myTeam, setMyTeam] = useState<string>('');
  const [league, setLeague] = useState<LeagueState | null>(null);
  const weekResults = league ? readNflSettledWeek(league, league.week - 1) : [];
  const [newsFeed, setNewsFeed] = useState<string[]>([]);
  /* Round 530: a done deal or a signing slams in at the top of the feed the
     moment it happens. Matched on the line's text, never its index, so the
     moment anything else is prepended it reads as an ordinary row. Transient
     like the reveal, never persisted. */
  const [feedSlam, setFeedSlam] = useState<{ text: string; n: number } | null>(null);
  const [playoffRounds, setPlayoffRounds] = useState<PlayoffRound[]>([]);
  const [champion, setChampion] = useState<string>('');
  const [draftClass, setDraftClass] = useState<Prospect[] | null>(null);
  const [draftPosition, setDraftPosition] = useState('all');
  const [draftPage, setDraftPage] = useState(0);
  const [draftReview, setDraftReview] = useState<string | null>(null);
  const draftArea = useRef<HTMLDivElement>(null);
  const draftOpener = useRef<string | null>(null);
  const draftHeight = useRef(0);
  useLayoutEffect(() => {
    const area = draftArea.current;
    if (!area) { draftOpener.current = null; return; }
    if (draftReview) area.querySelector<HTMLElement>('[aria-label="Draft review"]')?.focus({ preventScroll: true });
    else {
      Array.from(area.querySelectorAll<HTMLButtonElement>('[data-draft-prospect]'))
        .find(button => button.dataset.draftProspect === draftOpener.current)?.focus({ preventScroll: true });
      draftOpener.current = null;
    }
  }, [draftReview]);
  useEffect(() => { setDraftPosition('all'); setDraftPage(0); setDraftReview(null); }, [phase, league?.season]);
  /* Round 515: draft night. Transient on the board and never persisted, the
     Round 186 rule for reveals: reload mid reveal and the save opens on the
     same screen it always did. */
  const [draftNight, setDraftNight] = useState<DraftNight | null>(null);
  const [picksLeft, setPicksLeft] = useState(0);
  const [draftBatchesLeft, setDraftBatchesLeft] = useState<number | null>(null);
  const draftAction = useRef(false);
  const fullDraftBusy = useRef(false);
  const [fullDraftError, setFullDraftError] = useState('');
  useEffect(() => { draftAction.current = false; }, [league, draftClass, picksLeft, draftBatchesLeft]);
  // Round 64: the owner's no scroll rule. You press Play Week at the top and
  // the scoreboard renders underneath it, often below the fold on a phone, so
  // the results pull themselves into view.
  /* Round 1307: Watch. `held` is the league as it stood BEFORE a watched
     press, and it is the whole of the watch state: never saved, so a reload
     in the middle shows the result. While it holds, everything on the page
     that would give the result away (the week, his record, the owner's
     pace, the matchup, the Play label) is drawn from it and both buttons
     are shut. It is let go at full time and at Results (the card says so),
     when he leaves the week box, and when the press played nothing. */
  const [held, setHeld] = useState<LeagueState | null>(null);
  /* Round 1309: a press in the playoffs leaves the week at 18 (and the title game puts it back to 17), so a hold of
     the playoffs is any press after a league held past the last week, in the same season */
  const hold = tab === 'week' && held && league && held !== league && league.season === held.season && (league.week === held.week + 1 || held.week > REGULAR_WEEKS) ? held : null;
  useEffect(() => { if (held && (tab !== 'week' || !league || league === held)) setHeld(null); }, [held, tab, league]);
  /* where the Game Day "?" is drawn: an empty element at the end of the week
     box, so the sheet lies over the whole box and takes none of its spacing */
  const [helpHost, setHelpHost] = useState<HTMLDivElement | null>(null);
  const [tradePartner, setTradePartner] = useState<string>('');
  // Round 82: trade finder
  const [shopOffers, setShopOffers] = useState<FinderOffer[]>([]);
  const [shopTried, setShopTried] = useState(false);
  const [shopFilters, setShopFilters] = useState<FinderFilters>({});
  const [myTradePiece, setMyTradePiece] = useState<string>('');
  /* Round 631: the man whose Cut button has been tapped once. The second tap
     is only offered once the dead money is on screen. Transient. */
  const [cutArmed, setCutArmed] = useState<string | null>(null);
  /* Round 723: the depth chart inside the Roster box. null is the roster
     list, 'groups' the eight group tiles, a position one group's order.
     depthPick is the man tapped first, waiting for the man to swap with.
     Both transient; the chart itself lives on the save. */
  const [depthView, setDepthView] = useState<'groups' | DepthPos | null>(null);
  const [depthPick, setDepthPick] = useState<string | null>(null);
  /* Round 828: a full roster is fifty men, so the Roster box opens on one tile
     per position group (and one for the practice squad), and the trade lists
     filter by group. Both transient. starting holds the club whose league is
     loading its bench, startError says the load failed. */
  const [rosterGroup, setRosterGroup] = useState<DepthPos | 'practice' | 'reserve' | null>(null);
  /* Round 1542: the Standings box's two faces, the table and the season in numbers (transient, opens on the table) */
  const [standingsFace, setStandingsFace] = useState<'table' | 'season'>('table');
  const [tradeGroup, setTradeGroup] = useState<DepthPos | 'starters'>('starters');
  const [starting, setStarting] = useState<string | null>(null);
  const [startError, setStartError] = useState(false);
  /* Round 190: the live phone call. Transient like the market window:
     never persisted, a reload simply ends the call. */
  const [talks, setTalks] = useState<{ state: TalksState; partner: string; myPieceId: string; wantId: string } | null>(null);
  const [titles, setTitles] = useState(0);
  const [seasonsPlayed, setSeasonsPlayed] = useState(0);
  const [wonTitleNow, setWonTitleNow] = useState(false);
  /* Round 180: the owner upstairs. */
  const [mandate, setMandate] = useState<OwnerMandate | null>(null);
  const [trust, setTrust] = useState(FO_TRUST_START);
  const [fired, setFired] = useState(false);
  const [gradeLine, setGradeLine] = useState<string | null>(null);
  /* Round 1533: the GM XP the season's verdict paid, for the recap's line. Transient like a presser: a reload shows no line. */
  const [xpLine, setXpLine] = useState<string | null>(null);
  /* Round 1533's fix pass: the club he just took a seat at, so the arrival recap can bring its top onto the screen. */
  const [landedAt, setLandedAt] = useState<string | null>(null);
  /* Round 192: the room. Presser transient; tilt and trade line persist. */
  const [presser, setPresser] = useState<GmPresser | null>(null);
  const [pressTilt, setPressTilt] = useState<-1 | 0 | 1>(0);
  const [seasonTradeLine, setSeasonTradeLine] = useState<string | null>(null);
  /* Round 1019: the GM desk. null is a save the desk has never been opened on. */
  const [gm, setGmState] = useState<GmDesk | null>(null);
  /* Every save reads the desk from here, so a handler that has just changed
     it saves the new one without touching any of the board's persist calls. */
  const gmLive = useRef<GmDesk | null>(null);
  const setGm = (d: GmDesk | null) => { gmLive.current = d; setGmState(d); };
  const [gmOpen, setGmOpen] = useState<string | null>(null);
  /* Round 1305: the season's told games of his club. Every save reads the
     log from here, the desk's pattern above, so the press that has just told
     a game saves it through the persist calls as they stand. Null: nothing
     is told yet and the key stays off the save. No screen reads it in this
     round, so it is a ref and not state. */
  const gameLogLive = useRef<GmGameLog | null>(null);
  const setGameLog = (l: GmGameLog | null) => { gameLogLive.current = l; };
  /* Round 1309: the bracket, while the season is in its playoffs. Every save
     reads it from the ref (the log's pattern), so a roster move in the
     middle of the playoffs saves the bracket with it; null keeps the key off
     the save. `ask` is what the last button asked of playWeek. */
  const [playoffs, setPlayoffsState] = useState<GmBracketSave | null>(null);
  const playoffsLive = useRef<GmBracketSave | null>(null);
  const setPlayoffs = (b: GmBracketSave | null) => { playoffsLive.current = b; setPlayoffsState(b); };
  const ask = useRef<'week' | 'bracket' | 'round' | 'rest'>('week');
  /* Round 1309, the mount. The bracket as it stood before a watched press,
     beside `held` (never saved: a reload shows the result), so nothing drawn
     while he watches reads the round's result. And what the box shows in the
     bracket: null, the bracket; 'last', his last game of the log; a tie id,
     his game of that tie. A press sets it (his game when the press logged
     one, the bracket when it logged none: his bye, or he is out); "Your
     game" on the bracket and the back chip under the box move it. */
  const [heldBracket, setHeldBracket] = useState<GmBracketSave | null>(null);
  /* Round 1309, the fix pass. The title game's press closes the season at once (closeSeason: the graded trust, the
     press room, the finish), so while he WATCHES a playoff press the owner card's trust, the press card and the
     finish are the ones from before it, taken with `held` (never saved), and the press card's answers wait for full
     time. Tied to the league it was taken with, so the watch of another press never reads it. */
  const [heldRoom, setHeldRoom] = useState<{ from: LeagueState; trust: number; presser: GmPresser | null; won: boolean } | null>(null);
  const roomHeld = hold && heldRoom && heldRoom.from === hold ? heldRoom : null;
  const [boxGame, setBoxGame] = useState<string | null>(null);
  /* THE REVEAL (Round 1307, and Round 1309's ruling from its review). The key
     moves at a press, at full time and when a playoff round is played, and
     what is pulled into view is his result. UNDER sm (640 px) the element is
     ONE wrapper that starts at the Game Day box, aligned to its top, as
     shipped. FROM sm UP the ruling asks for the press buttons AND the whole
     box on the screen after a press (a first press used to put the tile at
     the top of the screen and Play and Watch above it). A wrapper starting at
     the buttons does not get that (measured on r1309-d-walk at 1280 by 800:
     its top at 410 counts as readable to the hook, so nothing moved and the
     box ended 30 px under the fold), so from sm up the element is the box's
     bottom edge (one pixel laid over it, no layout of its own) aligned to the
     END: when the box's bottom is off the screen the page brings it to the
     screen's bottom, and the buttons and the box, 420 px together, are then
     on it. In the bracket the edge is the bottom of the row under the box
     (the fix pass: the back chip there sat under the fold at 1280), so the
     buttons, the box and the chip, 476 px, are on the screen together.
     Which of the two is decided by the width the page loaded at, so a
     window resized across sm changes no key and no option and scrolls
     nothing (useRevealScroll.ts is not edited). */
  const [wideAtLoad] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 640px)').matches);
  /* The closing check of Round 1309 (ruling 2b, asserted at 390 by 844): under sm in the bracket the wrapper is still
     the element, but when the hook has to move the page it aligns the wrapper's END (the hook honours that only when
     the wrapper fits the screen, as the box does in the bracket, where no league grid is drawn). Top aligned, the box
     went to the screen's top and the stacked buttons above it: after "Watch Week 17" the feed box arriving above the
     week box left 126 px of the box readable, the hook fired, and the next press sat at -96. In the regular season
     nothing changes (Round 1307's numbers). */
  const inBracket = (!!playoffs && (league?.week ?? 0) > REGULAR_WEEKS) || (!!hold && !!heldBracket && hold.week > REGULAR_WEEKS);
  const revealRef = useRevealScroll<HTMLDivElement>(
    `${phase}:${league?.week ?? 0}:${weekResults.length}:${hold ? 'watch' : ''}:${playoffs?.played.length ?? 0}`,
    wideAtLoad ? { block: 'end' } : inBracket ? { block: 'end' } : undefined,
  );

  /* Round 1550: the career kit (nflCareerKit.ts), null until it has arrived, asked for when a screen needs it and at
     no other time: the recap and the fired screen (a save that loads straight into either waits for it, then draws),
     a press conference to answer, a career box opened, and the last week of the season, so the verdict's code is
     here before the press that closes the season (the press buttons wait for it: closeWaits). A new front office
     fetches it with its league (start). A season being played, the draft and the pick screen never ask.
     Round 1533's fix pass (the review's finding 5): the two career screens a tap lands on bring their top onto the
     screen ('out' and the club he took), measured at 390 by 844 with real taps. Round 1561: all of it is the shared
     hook's (useGmCareerKit.ts), the NHL board's too; the board hands it the moment it is in. */
  const careerBoxOpen = gmPanelFor(GM_CAREER_PANELS, gmOpen) !== null;
  const careerKit = useGmCareerKit(nflCareerKitLoader, {
    phase,
    presser: presser !== null,
    boxOpen: careerBoxOpen,
    lastPeriod: !!league && league.week >= REGULAR_WEEKS,
  }, { phase, landedAt });
  const { kit, failed: kitFailed, retry: retryKit, revealRef: careerRevealRef } = careerKit;
  const closeWaits = careerKit.waits;

  useGameCompletion('front-office', roomHeld ? roomHeld.won : wonTitleNow, titles * 100 + seasonsPlayed * 5);

  /* Round 180: rank my roster against the league and let ownership set the ask.
     Round 192: the press tilt can move it one tier either way. */
  const mandateFor = (lg: LeagueState, team: string, defendingChamp: boolean, tilt: -1 | 0 | 1 = 0): OwnerMandate => {
    const strengths = Object.fromEntries(Object.entries(lg.teams).map(([a, tm]) => [a, teamStrength(tm)]));
    return buildOwnerMandate(strengthRank(strengths, team), Object.keys(lg.teams).length, defendingChamp, NFL_WORDS, lg.season, tilt);
  };

  // ---- persistence ----
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!isFrontOfficeSave(parsed, 'NFL', REGULAR_WEEKS)) { setSaveError(true); return; }
      const s = parsed as SaveShape;
      if (s.league.fullDraft === 1) {
        const ledger = readNflFullDraftLedger(readGmDesk(s.gm), s.league);
        const room = ledger && s.phase === 'draft' ? readNflDraftRoom(s.league.fullDraftRoom, ledger, s.league.season) : null;
        const remaining = room?.queue.slice(room.results.length);
        const held = remaining?.filter(slot => slot.pick.holder === s.myTeam);
        if (!ledger || (s.phase === 'draft' && (!room || !held || s.picksLeft !== held.length ||
            (remaining?.[0] && remaining[0].pick.holder !== s.myTeam) ||
            (s.draftClass?.length ?? 0) < room.queue.length - room.results.length))) {
          setSaveError(true);
          return;
        }
        if (s.league.lastFullDraft && !readNflDraftArchive(s.league.lastFullDraft, Object.keys(s.league.teams), s.league.season - 1)) {
          delete s.league.lastFullDraft;
        }
      }
      if (s.draftBatchesLeft !== undefined && (!Number.isInteger(s.draftBatchesLeft) || s.draftBatchesLeft < 0
        || s.draftBatchesLeft > Math.max(3, s.league.teams[s.myTeam].picks.length)
        || (s.phase === 'draft' && s.draftBatchesLeft === 0))) { setSaveError(true); return; }
      /* Round 568: FIRST, above every setState below, because everything
         past this line reads the league by id and a save written before the
         id fix can hold two men under one. The draft class is passed too: it
         is minted from the same counter, so it shares the id space. */
      ensureFoLeagueIds(s.league, s.draftClass);
      if (!validNflInjuredReserve(s.league)) { setSaveError(true); return; }
      savedBytes.current = raw;
      /* Round 1542: a season block, an award history, a man's awards or first year that does not read whole is
         deleted from the stored league ITSELF, here, before any restore path below hands the stored save back to
         persist (openDraft's restore and a rebuilt bracket both do): the save then loads as it would without it. */
      nflCleanSave(s.league);
      cleanPracticeElevations(s.league);
      cleanNflGamePersonnel(s.league, s.myTeam);
      /* Round 1309: a save in the playoffs (a hub save at Week 18 with no
         champion for its season) plays on the bracket it holds, or on one
         started again unplayed when it does not read (the feed says so).
         Asked first, so a bracket is never opened on a save outside them,
         and refused before any state is set: a hub save past the last week
         with no bracket to play (its season already has a champion, or no
         bracket can be made for it) opens on the save error screen, as every
         unreadable save does. No repair. */
      const bracketLoad = loadGmPostseason(NFL_POSTSEASON, s.league, s.league.season, inGmPostseason({
        period: s.league.week, phase: s.phase, seasonHasChampion: s.league.champions.some(c => c.season === s.league.season),
      }, NFL_POSTSEASON.bracketPeriod), s.playoffs);
      if (s.phase === 'hub' && s.league.week > REGULAR_WEEKS && !(bracketLoad && bracketLoad.kind === 'bracket')) { setSaveError(true); return; }
      setLeague(s.league);
      setMyTeam(s.myTeam);
      setTitles(s.titles ?? 0);
      setSeasonsPlayed(s.seasonsPlayed ?? 0);
      setDraftClass(s.draftClass ?? null);
      setPicksLeft(s.picksLeft ?? 0);
      setDraftBatchesLeft(Number.isInteger(s.draftBatchesLeft) && (s.draftBatchesLeft ?? -1) >= 0 ? s.draftBatchesLeft! : null);
      /* Round 180, repair-on-load house pattern: a pre-180 save has no owner
         yet, so ownership walks in and sets the ask from the roster as it
         stands today. */
      setMandate(s.mandate ?? mandateFor(s.league, s.myTeam, false));
      setTrust(s.trust ?? FO_TRUST_START);
      setFired(s.fired ?? false);
      setPressTilt(s.pressTilt ?? 0);
      setSeasonTradeLine(s.seasonTradeLine ?? null);
      /* Round 1019: no `gm` on the save means the desk stays off until it is opened. */
      setGm(s.gm === undefined ? null : readGmDesk(s.gm));
      /* Round 1305: a log that does not read whole (another season's, another
         club's, a damaged entry) is treated as absent. The save loads as it
         would without one and the next press starts a fresh log. */
      setGameLog(readGmGameLog(s.gameLog, id => Object.prototype.hasOwnProperty.call(s.league.teams, id), s.league.season, s.myTeam));
      /* Round 1309: the bracket the load handed over (null outside the
         playoffs, whatever the save held: the key then goes at the next save).
         A bracket started again keeps the log's regular season and drops its
         playoff games in the same load, or the tile would show games of a
         bracket that no longer exists and the round played again would log a
         second game of his for it. That save is written at once. */
      const bracketNow = bracketLoad && bracketLoad.kind === 'bracket' ? bracketLoad.repair : null;
      setPlayoffs(bracketNow ? bracketNow.save : null);
      if (bracketNow && bracketNow.rebuilt) {
        const regular = (gameLogLive.current?.games ?? []).filter(nflIsRegular);
        setGameLog(regular.length > 0 && gameLogLive.current ? { ...gameLogLive.current, games: regular } : null); /* the playoff games of a bracket started again */
        setNewsFeed([`🔁 ${bracketNow.line}`]);
      }
      /* Round 431: a reload on the recap screen used to replay the season.
         The save carried phase 'recap' with the league still at the final
         week and no postseason, this effect mapped it back to 'hub', the
         play box offered the final week again, and one click ran it and the
         whole postseason a second time on a season that was already closed:
         seasonsPlayed and titles advanced twice, every team played an 18th
         game, and the mandate was graded twice. The save now carries the
         postseason, so the recap is simply drawn again. A save from before
         this round has nothing to draw, so it opens on the draft, which is
         where the recap's only button leads. */
      if (s.postseason) { setPlayoffRounds(s.postseason.rounds); setChampion(s.postseason.champion); setGradeLine(s.postseason.gradeLine ?? null); }
      if (!s.fired && s.phase === 'recap' && !s.postseason && s.league.fullDraft !== 1) legacyRecap.current = { raw, draft: null, attempted: false };
      if (s.fired) setPhase('fired');
      else if (s.phase !== 'recap') setPhase(s.phase);
      else if (s.postseason || s.league.fullDraft === 1) setPhase('recap');
      else openDraft(s.league, s.myTeam, s);
      /* Round 1309: the bracket started again, and its log, go to storage now
         (the save's own fields as the patch, as the draft's restore does) */
      if (bracketNow && bracketNow.rebuilt) persist({ ...s }, s.league, s.myTeam);
    } catch { setSaveError(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reserveSaveUnchanged = useCallback(() => {
    const expected = reserveSaveBase.current;
    if (expected === null) return true;
    try {
      if (localStorage.getItem(SAVE_KEY) === expected) return true;
    } catch {
      // A reserve move needs a readable base so it cannot replace a newer franchise.
    }
    pendingSave.current = null;
    setSaveWriteFailed(false);
    setReserveSaveChanged(true);
    return false;
  }, []);

  const retryLegacyDraft = useCallback(() => {
    const pending = legacyRecap.current;
    if (!pending?.draft) return true;
    const { raw, draft } = pending;
    const refuse = (status: 'failed' | 'moved') => {
      setRecapWrite(status);
      return false;
    };
    try {
      const current = localStorage.getItem(SAVE_KEY);
      if (current !== raw && !(pending.attempted && current === draft)) return refuse('moved');
      const entry = routeSaveEntry('/front-office');
      if (!entry) return refuse('failed');
      let backup = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === raw);
      if (backup === undefined && current === raw) {
        const copy = copyAside(entry, localStorage, undefined, false, { raw, slot: 1 });
        if (copy.ok && copy.backupKey) backup = copy.backupKey;
      }
      const kept = backup !== undefined && localStorage.getItem(backup) === raw;
      const active = localStorage.getItem(SAVE_KEY);
      if (active !== raw && !(pending.attempted && active === draft)) return refuse('moved');
      if (!kept) return refuse('failed');
      if (active === raw) {
        pending.attempted = true;
        localStorage.setItem(SAVE_KEY, draft);
      }
      if (localStorage.getItem(SAVE_KEY) !== draft) return refuse('failed');
      savedBytes.current = draft;
      legacyRecap.current = null;
      setRecapWrite(null);
      return true;
    } catch { return refuse('failed'); }
  }, []);

  useEffect(() => {
    if (recapWrite === 'failed') return holdPendingSave(retryLegacyDraft);
  }, [recapWrite, retryLegacyDraft]);

  const persist = useCallback((patch: Partial<SaveShape>, lg: LeagueState | null, team: string) => {
    try {
      if (!lg || !reserveSaveUnchanged()) return;
      const base: SaveShape = {
        league: lg, myTeam: team, phase, titles, seasonsPlayed, draftClass, picksLeft,
        ...(draftBatchesLeft !== null ? { draftBatchesLeft } : {}),
        mandate, trust, fired, pressTilt, seasonTradeLine,
        postseason: champion ? { rounds: playoffRounds, champion, gradeLine } : null,
        ...(gmLive.current ? { gm: gmLive.current } : {}),
        ...patch,
        ...(gameLogLive.current ? { gameLog: gameLogLive.current } : {}),
        ...(playoffsLive.current ? { playoffs: playoffsLive.current } : {}),
      };
      /* Round 1305: the log in a save is the one the reader read or a press
         built, and nothing else. A load that opens the draft hands the whole
         stored save in as its patch, so a log in it that did not read is
         dropped here and never goes back to storage unread. */
      if (!gameLogLive.current) delete base.gameLog;
      /* Round 1309: the same for the bracket: the key is the ref's, or absent */
      if (!playoffsLive.current) delete base.playoffs;
      const legacy = legacyRecap.current;
      if (legacy) {
        legacy.draft ??= JSON.stringify(base);
        retryLegacyDraft();
        return;
      }
      pendingSave.current = JSON.stringify(base);
      localStorage.setItem(SAVE_KEY, pendingSave.current);
      savedBytes.current = pendingSave.current;
      pendingSave.current = null;
      reserveSaveBase.current = null;
      setSaveWriteFailed(false);
    } catch { setSaveWriteFailed(true); }
  }, [phase, titles, seasonsPlayed, draftClass, picksLeft, draftBatchesLeft, mandate, trust, fired, pressTilt, seasonTradeLine, champion, playoffRounds, gradeLine, reserveSaveUnchanged, retryLegacyDraft]);

  const retrySave = useCallback(() => {
    const bytes = pendingSave.current;
    if (bytes === null || !reserveSaveUnchanged()) return;
    try {
      localStorage.setItem(SAVE_KEY, bytes);
      savedBytes.current = bytes;
      pendingSave.current = null;
      reserveSaveBase.current = null;
      setSaveWriteFailed(false);
    } catch { setSaveWriteFailed(true); }
  }, [reserveSaveUnchanged]);

  useEffect(() => {
    if (!saveWriteFailed || pendingSave.current === null) return;
    return holdPendingSave(() => {
      retrySave();
      return pendingSave.current === null;
    });
  }, [saveWriteFailed, retrySave]);

  /* Round 828: a new league carries every club's whole roster and practice
     squad. That data is its own chunk, fetched here on the tap rather than
     with the page, because a saved league already holds its men and never
     needs it again. A failed fetch says so and starts nothing: handing the
     player the old fifteen man league in silence would be a different game
     than the one he picked. */
  const start = async (abbr: string) => {
    if (starting) return;
    setStarting(abbr);
    setStartError(false);
    let depth;
    /* Round 1550: and the career kit beside it, fetched in parallel: his record opens on the day he takes the club,
       at its tier (hostNewSeat below). A failed fetch of either starts nothing, as before. */
    let k: NflCareerKit;
    try {
      [{ FO_DEPTH: depth }, k] = await Promise.all([import('@/data/frontOfficeDepth'), loadNflCareerKit()]);
    } catch {
      setStarting(null);
      setStartError(true);
      return;
    }
    setStarting(null);
    careerKit.arrived(k);
    const { hostNewSeat, hostSeatTeams, leagueTiers, nflDeskHost } = k;
    /* Codex853: a new franchise is the player's answer to a save that would not
       open, so the notice goes once one really starts (not when the fetch fails). */
    setSaveError(false);
    /* Round 828 follow up: every other club over 53 cuts itself before Week 1;
       yours is never cut behind your back and owes its cut on the board. */
    const lg = initLeague(Math.random, { depth, userTeam: abbr, fullDraft: true });
    const m = mandateFor(lg, abbr, false);
    const owed = deepOverLimit(lg.teams[abbr]);
    setLeague(lg);
    setMyTeam(abbr);
    setPhase('hub');
    setTab(null);
    setNewsFeed([
      `Welcome to the ${label(abbr)} front office. The ${lg.season} season starts now.`,
      ...(owed > 0 ? [`✂️ ${overLimitLine(nflActiveRoster(lg.teams[abbr]).length, owed)}`] : []),
      `🏛️ The ownership mandate: ${m.text}`,
    ]);
    setChampion('');
    setPlayoffRounds([]);
    setTitles(0);
    setSeasonsPlayed(0);
    setMandate(m);
    setTrust(FO_TRUST_START);
    setFired(false);
    setGradeLine(null);
    /* Round 192: the introduction presser. First day, full room. */
    setPresser(buildGmPresser(NFL_WORDS, {
      justHired: true, teamLabel: label(abbr), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed: 0,
    }));
    setPressTilt(0);
    setSeasonTradeLine(null);
    /* Round 1019: a new front office opens with the desk on. Only a save from
       before it waits for the GM to open a desk box. */
    const startingDesk = openNflDesk(lg, abbr);
    syncNflPicks(lg, nflPicksOf(startingDesk, lg));
    setGm(startingDesk); setGmOpen(null);
    /* Round 1533: and his record from the first day, so the Career box knows the tier he took over at (only a
       record built from an older save leaves the tier off). */
    setGm(withGmBlock(gmLive.current!, GM_HOST_KEYS.seat, hostNewSeat(abbr, leagueTiers(hostSeatTeams(nflDeskHost, lg, label)).get(abbr) ?? 4, lg.season)));
    setXpLine(null);
    /* Round 1305: the games of the club he ran before are not this club's season. */
    setGameLog(null); /* a new franchise */
    setPlayoffs(null); ask.current = 'week'; setHeld(null); /* Round 1309: nor are his old club's playoffs */
    persist({ phase: 'hub', titles: 0, seasonsPlayed: 0, mandate: m, trust: FO_TRUST_START, fired: false, pressTilt: 0, seasonTradeLine: null }, lg, abbr);
  };

  /* Round 192: one answer, three registers. Trust moves now, the tilt
     waits for the next mandate build. */
  const answerPress = (i: 0 | 1 | 2) => {
    if (!presser || !league) return;
    /* Round 1550: a presser is only ever built by a path that already holds the kit (a start, a close, a seat
       taken), so this guard never turns an answer away in play. */
    if (!kit) return;
    const { hostPressOption, hostXpEffects } = kit;
    /* Round 1533: Media eases a gamble's odds (the same option when he has no point or it does not gamble); one draw either way. */
    const res = applyGmPressChoice(trust, hostPressOption(presser.options[i], hostXpEffects(gm, 'nfl')), Math.random);
    setTrust(res.trust);
    setPressTilt(res.tilt);
    setNewsFeed(f => [res.line, ...f].slice(0, 6));
    setPresser(null);
    persist({ trust: res.trust, pressTilt: res.tilt }, league, myTeam);
  };

  const label = (abbr: string) => {
    const t = FO_TEAM_MAP.get(abbr);
    return t ? `${t.city} ${t.name}` : abbr;
  };
  /* Round 204: the short form, for the hub boxes. */
  const nickname = (abbr: string) => FO_TEAM_MAP.get(abbr)?.name ?? abbr;

  /* Round 530: the feed ticks in a row at a time. Rows are keyed on the
     period stamp plus their index, so a new week remounts them and they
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
    setNewsFeed(f => [line, ...f].slice(0, 6));
    setFeedSlam(s => ({ text: line, n: (s?.n ?? 0) + 1 }));
  };

  const my = league?.teams[myTeam];
  /* Round 1019: with the desk on, the grade the draft board shows is your
     scouting director's read (his level sets the miss); the CPU clubs keep
     the engine's own. */
  const scoutLevel = gm && league ? gmStaffLevel(nflStaffOf(gm, league, myTeam).block, 'scouting') : null;
  const gradeOf = (pr: Prospect): number => scoutLevel !== null && league
    ? nflScoutRead(pr, myTeam, league.season, scoutLevel)
    : pr.grade;
  /* A rival's pick on the draft night card, read by your scout. The engine
     hands back the name, so the prospect is found by it in the class. */
  const scoutRival = (cls: Prospect[]) => (r: { team: string; playerName: string; pos: string; grade: number }) => {
    const pr = cls.find(p => p.name === r.playerName);
    return pr ? { ...r, grade: gradeOf(pr) } : r;
  };

  /* Round 1305: the season closes here and nowhere else. This is the body the
     final week's press had from the champion's entry to its save, lifted out
     as it stood so the round that lets a GM play the bracket round by round
     closes a season through the same lines. `rounds` are the told rounds:
     the recap shows them, the mandate reads their winners, the save keeps
     them. It is declared above playWeek on purpose (harnesses read playWeek
     as the text up to the next component level const). */
  const closeSeason = (lg: LeagueState, rounds: PlayoffRound[], champ: string) => {
    /* Round 1550: the verdict is the career kit's. Every press that can reach here is made in the last week or the
       playoffs, where the buttons wait for the kit (closeWaits), so it is here; the guard is for the type alone. */
    if (!kit) return;
    const { hostSeasonVerdict, hostXpRecapLine, nflDeskHost, nflOutcome, nflCloseSeasonStats } = kit;
    lg.champions.push({ season: lg.season, team: champ });
    if (lg.fullDraft === 1) lg.fullDraftOrder = nflDraftOrdersForSeason(lg, rounds) ?? undefined;
    /* Round 1542: the season's awards, named once from its regular season lines and written on the winners' cards
       (src/lib/foSeasonClose.ts: a second close changes nothing). The feed says so when one of his men won. */
    const closedStats = nflCloseSeasonStats(lg);
    const awardFeed = closedStats ? nflAwardList(closedStats).filter(([, m]) => m.team === myTeam)
      .map(([k, m]) => `🏅 ${m.name} takes ${NFL_AWARD_LABEL[k]} in this save's ${closedStats.season} season.`) : [];
    if (awardFeed.length > 0) setNewsFeed(f => [...awardFeed, ...f].slice(0, 8));
    setPlayoffRounds(rounds);
    setChampion(champ);
    const won = champ === myTeam;
    setWonTitleNow(won);
    const newTitles = titles + (won ? 1 : 0);
    const newSeasons = seasonsPlayed + 1;
    setTitles(newTitles);
    setSeasonsPlayed(newSeasons);
    /* Round 180: ownership grades the season against the mandate. */
    let newTrust = trust, nowFired = fired;
    let gradeResult: ReturnType<typeof gradeSeason>['result'] | null = null;
    let gradeVerdict: string | null = null;
    setXpLine(null);
    if (mandate) {
      /* Round 1533: the verdict through the desk host. With the desk off it is gradeSeason then applyMandateResult
         over the same grade, today's two calls exactly; with it on the season is also recorded once on his record
         and pays its GM XP (the counters handed in are the ones before this season, the host's contract). */
      /* The desk as it stands after the week's tick: the ref, which setGm moved in the same press (the render's
         `gm` is the one from before the press). */
      const deskNow = gmLive.current;
      const v = hostSeasonVerdict(nflDeskHost, lg, {
        team: myTeam, mandate, trust, fired, outcome: nflOutcome(lg, myTeam, rounds, champ), desk: deskNow, seasonsPlayed, titles,
      });
      const grade = v.grade!;
      newTrust = v.trust;
      nowFired = v.fired;
      gradeResult = grade.result;
      setTrust(v.trust);
      setFired(v.fired);
      setGradeLine(grade.verdict);
      gradeVerdict = grade.verdict;
      if (v.desk && v.desk !== deskNow) setGm(v.desk);
      setXpLine(v.desk && v.award && v.award.total > 0 ? hostXpRecapLine({ award: v.award, levelAfter: v.levelAfter, desk: v.desk }, NFL_XP_LIVE) : null);
    }
    /* Round 192: the room reacts to the season that actually happened.
       A fired GM gets no presser (the door shuts with one shake), and a
       quiet, mandate-met, no-news summer gets provably nothing. */
    setPresser(buildGmPresser(NFL_WORDS, {
      justHired: false, teamLabel: label(myTeam), fired: nowFired, wonTitle: won,
      gradeResult, tradeLine: seasonTradeLine, seasonsPlayed: newSeasons,
    }));
    setPhase('recap');
    setLeague(lg);
    persist({ phase: nowFired ? 'fired' : 'recap', titles: newTitles, seasonsPlayed: newSeasons, trust: newTrust, fired: nowFired, postseason: { rounds, champion: champ, gradeLine: gradeVerdict } }, lg, myTeam);
  };

  /* Round 1309: one press in the playoffs, a round (`all` false) or the rest
     of them. Every game is played by nflPlayTie, which is runPlayoffs' own
     game with the win and the loss taken back and told under its round's
     name with the edges the desk gives, so the bracket a round at a time is
     the one press path game for game, draw for draw and key for key
     (scripts/simGmGameDay.mjs sections 11 and 13, and the twelve cases of
     FrontOfficePostseason.test.tsx). Nothing else is drawn: no injury pass,
     no computer moves, no healing, exactly as runPlayoffs. His games go into
     the log; when the title game is in, the league goes back to Week 17,
     the bracket leaves the save and the season closes through closeSeason.
     Reached only through playWeek, below its mark and its guards. Declared
     above playWeek on purpose (harnesses read playWeek as the text up to
     the next component level const). */
  const playPlayoffs = (all: boolean) => {
    const before = playoffsLive.current;
    const format = league ? NFL_POSTSEASON.formatFor(league.season) : null;
    if (!league || !before || !format) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const told: GmGameLog['games'] = [];
    const play = nflPlayTie(lg.teams, Math.random, lg.season, gm ? nflDeskEdges(gm, lg, myTeam) : undefined, told);
    const after = all ? playBracketAll(format, before, play) : playBracketWeek(format, before, play);
    /* Round 1542: his playoff games are credited for the tile (the season's lines are the regular season's) */
    for (const g of told) if (g.home === myTeam || g.away === myTeam) nflRecordGame(lg, g, myTeam, false);
    setGameLog(addToGmGameLog(gameLogLive.current, lg.season, told.filter(g => g.home === myTeam || g.away === myTeam)));
    setFeedSlam(null);
    const champ = bracketChampion(format, after);
    if (champ) {
      lg.week = REGULAR_WEEKS;
      setPlayoffs(null); /* the season is closed */
      closeSeason(lg, nflRoundsOf(format, after), champ);
      return;
    }
    setPlayoffs(after);
    setLeague(lg);
    persist({}, lg, myTeam);
  };

  const playWeek = () => {
    if (!league || !my) return;
    /* Round 828 follow up: a full roster over 53 cuts down before it plays,
       through the same two tap Cut as any other release. Nothing is played,
       so nothing is recorded either. */
    if (deepOverLimit(my) > 0) return;
    /* Round 195: a played week counts as playing TODAY, the same per-session mark
       Club Manager has had since Round 157. Unscored on purpose: the
       scored completion stays the title. */
    recordActivity('/front-office');
    /* Round 431: a season's postseason runs once. The record carries an entry
       for this season the moment its playoffs are played, so a league that
       already has one is a closed season being clicked again, and the answer
       is to do nothing rather than play an 18th week. */
    if (league.champions.some(c => c.season === league.season)) return;
    /* Round 1309: what the button asked (each button sets it), spent here.
       In the playoffs a press plays a round, or the rest of them ("Sim the
       rest"); past the last week nothing else is played. Two keys, one lock:
       the bracket AND the week, so a bracket left on a ref can never play on
       a league that has not finished its season. */
    const asked = ask.current;
    ask.current = 'week';
    if (playoffsLive.current && league.week > REGULAR_WEEKS) { playPlayoffs(asked === 'rest'); return; }
    if (league.week > REGULAR_WEEKS) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    /* Round 1019: with the desk on, the staff's edge and the trainer ride on
       the week; with it off the week is called exactly as before. */
    const deskWeek = gm ? nflDeskWeekOptions(gm, lg, myTeam) : null;
    const scheduled = lg.teams[myTeam].practiceElevations?.filter(entry => entry.week === lg.week && !entry.played) ?? [];
    const { injuries, aiLog, told } = withPracticeElevations(lg, myTeam, () => {
      const injuries = deskWeek ? injuryPass(lg.teams, Math.random, deskWeek.weeksFor) : injuryPass(lg.teams, Math.random);
      const aiLog = aiWeeklyMoves(lg, myTeam, Math.random);
      const games = lg.schedule[lg.week - 1].map(g => (deskWeek ? simGame(g, lg.teams, Math.random, deskWeek.edges) : simGame(g, lg.teams, Math.random)));
      /* The actual game and the scoring credits use the same active players. */
      const told = games.map(g => nflTell(g, lg.teams, lg.season, nflWhere(lg.week), deskWeek?.edges));
      nflRecordWeek(lg, told.flatMap(t => t.last ? [t.game.personnel ? { ...t.last, personnel: t.game.personnel } : t.last] : []), myTeam);
      return { injuries, aiLog, told };
    });
    reviewNflWeekRatings(lg, myTeam);
    const mine = told.find(t => t.game.home === myTeam || t.game.away === myTeam);
    let log = addToGmGameLog(gameLogLive.current, lg.season, mine?.last ? [mine.last] : []);
    let nextGm = gm;
    const deskLines: string[] = [];
    if (gm) {
      const tick = nflDeskAfterWeek(gm, lg, myTeam);
      nextGm = tick.desk;
      if (tick.line) deskLines.push(tick.line);
      /* The week the deadline shuts says so in the feed. */
      if (lg.week < REGULAR_WEEKS && nflTradeWindow(lg).open && !nflTradeWindow({ ...lg, week: lg.week + 1 }).open) {
        deskLines.push('🔒 The trade deadline has passed. Deals open again once the season is over.');
      }
    }
    if (nextGm !== gm) setGm(nextGm);
    const feed: string[] = [...deskLines];
    const returned = lg.teams[myTeam].practiceElevations?.filter(entry => entry.week === lg.week && entry.played) ?? [];
    if (returned.length) feed.push(`${returned.map(entry => entry.name).join(', ')} back on the practice squad after Week ${lg.week}.`);
    const stayed = scheduled.filter(entry => !returned.some(row => row.playerId === entry.playerId));
    if (stayed.length) feed.push(`Week ${lg.week} elevations canceled for ${stayed.map(entry => entry.name).join(', ')}. Check cap room and player availability.`);
    /* Round 1309, the fix pass: "Play Week 17" opens a bracket where nobody heals, so a man hurt this week is out
       for the playoffs whatever his count of weeks (the roster says the same); the old button's line is as it was */
    const outForPlayoffs = lg.week >= REGULAR_WEEKS && asked === 'bracket';
    for (const inj of injuries.filter(i => i.team === myTeam)) {
      feed.push(outForPlayoffs ? `🚑 ${inj.player} is out for the playoffs.` : `🚑 ${inj.player} is out ${inj.weeks} week${inj.weeks === 1 ? '' : 's'}.`);
    }
    feed.push(...aiLog.slice(0, 2).map(l => `📰 ${l}`));
    lg.schedule[lg.week - 1] = settleNflWeekResults(lg, told.map(t => t.game), myTeam);
    setNewsFeed(feed);
    setFeedSlam(null);

    /* Round 1309: "Play Week 17" plays the week exactly as above, then
       freezes the fourteen seeds as the engine seeds them, opens the year's
       bracket and moves the league to Week 18, the engine's own "18 =
       playoffs". Nothing of the playoffs is played and the season stays
       open. The old button (`asked` 'week') runs the lines below to the
       letter. */
    const bracketFormat: BracketFormat | null = lg.week >= REGULAR_WEEKS && asked === 'bracket' ? NFL_POSTSEASON.formatFor(lg.season) : null;
    if (bracketFormat) {
      setPlayoffs(openBracket(bracketFormat, lg.season, NFL_POSTSEASON.seeds(lg)));
      lg.week = REGULAR_WEEKS + 1;
      setLeague(lg);
      setGameLog(log);
      persist({}, lg, myTeam);
      return;
    }
    if (lg.week >= REGULAR_WEEKS) {
      const { rounds, champion: champ } = runPlayoffs(lg.teams, Math.random, nextGm ? nflDeskEdges(nextGm, lg, myTeam) : undefined);
      /* Round 1305: the thirteen playoff games are told the same way, each
         under its round's name, with the edges the bracket was played with
         (read again: the desk draws nothing). The told rounds are what the
         recap shows and what the save keeps, so no screen ever tells a game
         a second score, and his own playoff games close the season's log. */
      const playoffEdges = nextGm ? nflDeskEdges(nextGm, lg, myTeam) : undefined;
      const toldPlayoffs = rounds.map(r => ({ name: r.name, told: r.games.map(g => nflTell(g, lg.teams, lg.season, r.name, playoffEdges)) }));
      const toldRounds: PlayoffRound[] = toldPlayoffs.map(r => ({ name: r.name, games: r.told.map(t => t.game) }));
      /* Round 1542: his playoff games are credited for the tile, the same as a round at a time */
      for (const t of toldPlayoffs.flatMap(r => r.told)) if (t.last && (t.game.home === myTeam || t.game.away === myTeam)) nflRecordGame(lg, t.last, myTeam, false);
      log = addToGmGameLog(log, lg.season, toldPlayoffs.flatMap(r => r.told)
        .filter(t => t.game.home === myTeam || t.game.away === myTeam).flatMap(t => (t.last ? [t.last] : [])));
      setGameLog(log);
      closeSeason(lg, toldRounds, champ);
      return;
    }
    lg.week += 1;
    setLeague(lg);
    setGameLog(log);
    persist({}, lg, myTeam);
  };

  /* Round 431: the step after the recap, a draft class for the season just
     closed. Shared by the recap's button and by the restore of an older save
     written on the recap screen, which has no postseason to draw. That restore
     passes the save's own fields as the patch, because persist's closure still
     holds the first render's defaults while the load effect runs. */
  const openDraft = (lg: LeagueState, team: string, patch: Partial<SaveShape> = {}) => {
    if (lg.fullDraft === 1) {
      const desk = gmLive.current ?? readGmDesk(patch.gm);
      const ledger = readNflFullDraftLedger(desk, lg);
      const order = lg.fullDraftOrder ?? nflDraftOrdersForSeason(lg, patch.postseason?.rounds ?? playoffRounds);
      if (!ledger || !order) { setFullDraftError('The draft order could not be verified. Reload your season to try again.'); return; }
      const next = deskCopy(lg);
      const resolved = next.openingDraftRights ? resolveNflOpeningPicks(ledger, next.season, order) : ledger;
      const room = createNflDraftRoom(resolved, next.season, order);
      if (!room) { setFullDraftError('The draft order is missing a pick. Reload your season to try again.'); return; }
      const cls = generateDraftClass(Math.random, room.queue.length + 32, leagueNames(next));
      const opened = runNflDraftToHuman(next, room, cls, team, Math.random);
      if (!opened) { setFullDraftError('The draft could not be opened. Reload your season to try again.'); return; }
      next.fullDraftRoom = opened.room;
      const nextDesk = withGmBlock(desk, NFL_DESK_KEYS.picks, resolved);
      setGm(nextDesk);
      const remaining = opened.room.queue.slice(opened.room.results.length).filter(slot => slot.pick.holder === team).length;
      setLeague(next); setDraftClass(opened.remaining); setPicksLeft(remaining); setDraftBatchesLeft(1);
      setDraftNight(null); setPhase('draft'); setFullDraftError('');
      persist({ ...patch, league: next, gm: nextDesk, phase: 'draft', draftClass: opened.remaining, picksLeft: remaining, draftBatchesLeft: 1 }, next, team);
      return;
    }
    const count = lg.teams[team].picks.length;
    const batches = Math.max(3, count);
    const rivalCapital = Object.values(lg.teams).filter(t => t.abbr !== team).reduce((sum, t) => sum + t.picks.length, 0);
    const cls = /* Round 211: the class is drawn against every name already in the
       league, so a prospect cannot arrive sharing a name with a man on a
       roster or in the market. */
    generateDraftClass(Math.random, Math.max(40, count + Math.min(rivalCapital, batches * 6)), leagueNames(lg));
    setDraftClass(cls);
    setPicksLeft(count);
    setDraftBatchesLeft(batches);
    /* Round 515: a new draft opens with an empty card, so last season's
       picks cannot be sitting there when this one starts. */
    setDraftNight(null);
    setPhase('draft');
    persist({ ...patch, phase: 'draft', draftClass: cls, picksLeft: count, draftBatchesLeft: batches }, lg, team);
  };

  const runFullDraftWrite = async (action: () => void) => {
    if (draftAction.current || fullDraftBusy.current || pendingSave.current !== null || savedBytes.current === null) return;
    fullDraftBusy.current = true;
    const expected = savedBytes.current;
    const write = () => {
      if (savedBytes.current !== expected || localStorage.getItem(SAVE_KEY) !== expected) {
        setReserveSaveChanged(true);
        return;
      }
      reserveSaveBase.current = expected;
      action();
    };
    try {
      if (typeof navigator.locks?.request === 'function') await navigator.locks.request(`dukb-nfl-draft:${SAVE_KEY}`, write);
      else write();
    } catch { setFullDraftError('The draft could not be saved. Reload your season to try again.'); }
    finally { fullDraftBusy.current = false; }
  };

  const beginDraft = () => {
    if (!league) return;
    const ledger = nflContractsOf(gm ?? readGmDesk(undefined), league, myTeam);
    const options = nflFifthYearCases(league, ledger, true).filter(({ player }) => !player.fifthYearOption);
    const lg = options.length ? deskCopy(league) : league;
    const lines = options.map(({ player }) => {
      const exercise = player.ovr >= 72;
      nflDecideFifthYearOption(lg, ledger, player.id, exercise, true);
      return `📋 Staff ${exercise ? 'exercised' : 'declined'} ${player.name}'s fifth-year option.`;
    });
    if (lines.length) {
      setLeague(lg);
      setNewsFeed(feed => [...lines, ...feed].slice(0, 6));
    }
    openDraft(lg, myTeam);
  };

  const startDraft = () => {
    if (league?.fullDraft === 1) void runFullDraftWrite(beginDraft);
    else beginDraft();
  };

  const advanceFullDraft = (id?: string) => runFullDraftWrite(() => {
    if (!league?.fullDraftRoom || !draftClass || !gm) return;
    const lg = deskCopy(league);
    const room = runNflDraftToHuman(lg, league.fullDraftRoom, draftClass, myTeam, Math.random, id);
    if (!room) { setFullDraftError('That selection could not be completed. Check the current pick and try again.'); return; }
    draftAction.current = true;
    lg.fullDraftRoom = room.room;
    const owned = room.room.queue.slice(room.room.results.length).filter(slot => slot.pick.holder === myTeam).length;
    const human = room.choices.find(choice => choice.slot.pick.holder === myTeam);
    const selected = id ? draftClass.find(prospect => prospect.id === id) : undefined;
    const updatedDesk = human ? nflNoteArrivals(gm, lg, myTeam, [human.player.id], 'draft', human.slot.round) : gm;
    if (updatedDesk !== gm) setGm(updatedDesk);
    const note = human && selected
      ? `Drafted ${selected.name} at No. ${human.slot.overall}. True rating ${human.player.ovr}.`
      : 'Every remaining pick is in the draft results.';
    const choice = human && selected ? { team: myTeam, playerName: selected.name, pos: human.player.pos, grade: gradeOf(selected) } : null;
    setFullDraftError('');
    setDraftClass(room.remaining);
    setPicksLeft(owned);
    setDraftNight(choice ? buildDraftNight(choice, []) : null);
    setNewsFeed(lines => [note, ...lines].slice(0, 6));
    if (room.room.results.length === room.room.queue.length) finishDraft(lg, note, updatedDesk);
    else {
      setLeague(lg);
      persist({ draftClass: room.remaining, picksLeft: owned, draftBatchesLeft: 1 }, lg, myTeam);
    }
  });

  const draftProspect = (id: string) => {
    if (league?.fullDraft === 1) { void advanceFullDraft(id); return; }
    if (!league || !draftClass || picksLeft <= 0 || draftAction.current) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const pr = draftClass.find(p => p.id === id);
    if (!pr) return;
    const mine = lg.teams[myTeam];
    if (draftBatchesLeft === null && mine.picks.length > picksLeft) mine.picks = mine.picks.slice(-picksLeft);
    /* Round 1019: the round this pick is in, for the re-sign desk (a first
       rounder's deal carries the fifth year option). */
    const pickRound = mine.picks[0];
    if (!consumeDraftPick(mine)) return;
    draftAction.current = true;
    let note: string;
    let deskNow: GmDesk | null = null;
    /* Round 519: the position he was actually SIGNED at, captured where pl is
       still in scope. prospectToPlayer rewrites the legacy 'DEF' placeholder
       into a real DL, LB or DB, and both the news line below and the rival
       reveal rows show that converted value. The reveal's own row was passing
       the raw prospect value, which put two positions for the same man on one
       screen on any save written before Round 418. */
    let minePos: string = pr.pos;
    {
      /* Round 418: a defensive pick is a man now, not two points on a unit
         number nobody could see. prospectToPlayer refuses nobody. */
      const pl = prospectToPlayer(pr, Math.random);
      minePos = pl ? pl.pos : pr.pos;
      /* Round 1019: with the desk on he signs the rules' four year rookie
         deal, and the re-sign desk learns he is a draft pick and his round. */
      if (pl) nflSignDraftee(pl, pickRound);
      if (pl) lg.teams[myTeam].players.push(pl);
      /* Round 1542: a man drafted here is a first year man next season (the draft runs before the summer rolls it) */
      if (pl) nflMarkRookies(lg, [{ team: myTeam, playerName: pr.name }], lg.season + 1);
      if (pl && gm) deskNow = nflNoteArrivals(gm, lg, myTeam, [pl.id], 'draft', pickRound);
      note = `📥 Drafted ${pr.name} (${pl ? pl.pos : pr.pos}), true rating ${pr.trueOvr} vs scouted ${gradeOf(pr)}.`;
    }
    if (deskNow) setGm(deskNow);
    let nextClass = draftClass.filter(p => p.id !== id);
    const nextPicks = picksLeft - 1;
    const beforeBatches = draftBatchesLeft ?? Math.min(3, picksLeft);
    const batches = nextPicks <= 0 ? beforeBatches : Math.min(1, beforeBatches);
    /* Round 515: the rival picks were applied and thrown away, so six real
       decisions the engine made happened where nobody could see them. They are
       captured here for the reveal and are the SAME objects the engine used. */
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    for (let i = 0; i < batches; i++) {
      const resolved = nflAiDraftPicks(lg, nextClass, myTeam, Math.random);
      nextClass = resolved.remaining;
      rivalPicks.push(...resolved.picks);
    }
    /* Round 1019: with the desk on, the card shows your scout's read of their picks too. */
    if (gm) rivalPicks.splice(0, rivalPicks.length, ...rivalPicks.map(scoutRival(draftClass)));
    setDraftClass(nextClass);
    setPicksLeft(nextPicks);
    setDraftBatchesLeft(beforeBatches - batches);
    /* Round 530: every pick builds its reveal, the last one included. Round
       519 had named the final pick as not narrated: it left for the hub in
       this same handler, so its card never reached a render. The screen now
       stays on the draft after the last pick (no setPhase below) and leaves
       when the player presses Continue under the card. The offseason still
       runs right here, in the same order, drawing the same randomness. */
    setDraftNight(buildDraftNight(
      { team: myTeam, playerName: pr.name, pos: minePos, grade: gradeOf(pr) },
      rivalPicks,
    ));
    setNewsFeed(f => [note, ...f].slice(0, 6));
    if (nextPicks <= 0) {
      finishDraft(lg, note, deskNow ?? gm);
      return;
    }
    setLeague(lg);
    persist({ draftClass: nextClass, picksLeft: nextPicks, draftBatchesLeft: beforeBatches - batches }, lg, myTeam);
  };

  const finishDraft = (lg: LeagueState, note: string, deskNow: GmDesk | null = gm) => {
      /* Round 723: the GM's own tag was decided on this screen; the CPU
         clubs tag inside the offseason, skipping this club.
         Round 1019: with the desk on, the summer runs through the re-sign
         desk: nobody of yours leaves on the engine's coin flip, and a man you
         tagged is held by the tag exactly as before. */
      const summer = deskNow ? nflDeskOffseason(lg, deskNow, myTeam, Math.random) : null;
      if (summer && (!summer.ok || !summer.news)) { setNewsFeed(f => [...summer.lines, ...f].slice(0, 6)); return; }
      const deskSummerLines = summer?.lines ?? [];
      const news = summer?.news ?? runOffseason(lg, Math.random, myTeam);
      if (lg.fullDraft !== 1) setGm(expandNflFutureDrafts(lg, summer?.desk ?? openNflDesk(lg, myTeam)));
      else if (summer) setGm(summer.desk);
      if (lg.fullDraftRoom) {
        lg.lastFullDraft = lg.fullDraftRoom;
        delete lg.fullDraftRoom;
        delete lg.fullDraftOrder;
      }
      const myTagged = lg.teams[myTeam].players.find(p => p.tagSeason === lg.season);
      /* Round 180: ownership re-reads the roster after the offseason churn
         and sets next season's ask. A defending champ is never asked for
         less than a deep run. Round 192: what you said at the podium tilts
         the ask one tier, then the tilt is spent. */
      /* Round 1533: the ask he was shown is the ask he is graded on. The summer after he takes another club's
         seat keeps the offer's ask (built for this new season); on every other path the stored one is a season old
         and the ask built here stands, as before. */
      const m = hostSummerMandate(mandate, mandateFor(lg, myTeam, champion === myTeam, pressTilt), lg.season);
      setMandate(m);
      /* Round 828 follow up: the offseason never cuts your club. If the picks
         took it past 53 the feed says so first, and Play waits for the cut. */
      const owed = deepOverLimit(lg.teams[myTeam]);
      const feed = [
        ...(owed > 0 ? [`✂️ ${overLimitLine(nflActiveRoster(lg.teams[myTeam]).length, owed)}`] : []),
        note,
        ...deskSummerLines,
        `🏛️ The new mandate: ${m.text}`,
        ...(pressTilt === 1 ? ['🎙️ Your season-end answer raised the bar upstairs.']
          : pressTilt === -1 ? ['🎙️ Your ask for patience was heard. The bar sits softer.'] : []),
        ...news.retired.filter(r => r.team === myTeam).map(r => `👋 ${r.player} retires.`),
        ...news.expired.filter(r => r.team === myTeam).map(r => `🚪 ${r.player} walks in free agency.`),
        ...(myTagged ? [`🏷️ ${myTagged.name} plays the season on the tag, $${myTagged.salary}M guaranteed.`] : []),
        ...(news.tagged.length > 0 ? [`🏷️ ${news.tagged.length} rival club${news.tagged.length === 1 ? '' : 's'} used the franchise tag.`] : []),
        /* Round 828: a full roster refills off its own practice squad. The cut
           to 53 is the computer clubs' alone, so it never names yours. */
        ...(() => {
          const up = (news.promoted ?? []).filter(r => r.team === myTeam).map(r => `${r.player} (${r.pos})`);
          return up.length ? [`⬆️ Called up from the practice squad: ${up.join(', ')}.`] : [];
        })(),
      ];
      setNewsFeed(feed.slice(0, 8));
      setFeedSlam(null);
      /* Round 1305: the finished season's log ends here, before the save below. */
      setGameLog(null); /* the summer */
      setPlayoffRounds([]);
      setChampion('');
      setWonTitleNow(false);
      setXpLine(null);
      setPressTilt(0);
      setSeasonTradeLine(null);
      /* Round 530: the phase stays 'draft' so the last pick's card is seen;
         leaveDraft moves it on. The save says 'hub' as it always did, so a
         reload skips the reveal and opens where it opened before. */
      setTab(null);
      setLeague(lg);
      setPicksLeft(0);
      setDraftBatchesLeft(0);
      persist({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0, mandate: m, pressTilt: 0, seasonTradeLine: null, postseason: null }, lg, myTeam);
  };

  const draftWithoutPicks = () => {
    if (league?.fullDraft === 1) { void advanceFullDraft(); return; }
    if (!league || !draftClass || (picksLeft > 0 && league.teams[myTeam].picks.length > 0) || draftBatchesLeft === 0 || draftAction.current) return;
    draftAction.current = true;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    if (draftBatchesLeft === null && picksLeft === 0) lg.teams[myTeam].picks = [];
    let remaining = draftClass;
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    const batches = draftBatchesLeft ?? Math.min(3, picksLeft);
    for (let i = 0; i < batches; i++) {
      const resolved = nflAiDraftPicks(lg, remaining, myTeam, Math.random);
      remaining = resolved.remaining;
      rivalPicks.push(...resolved.picks);
    }
    if (gm) rivalPicks.splice(0, rivalPicks.length, ...rivalPicks.map(scoutRival(draftClass)));
    setDraftClass(remaining);
    setDraftNight(buildDraftNight(null, rivalPicks));
    finishDraft(lg, `📥 You had no picks left. The remaining league draft added ${rivalPicks.length} rival prospects.`);
  };

  const replaceDraftBoard = () => {
    if (!league || !draftClass || draftClass.length > 0 || picksLeft <= 0) return;
    const batches = draftBatchesLeft ?? Math.min(3, picksLeft);
    const cls = generateDraftClass(Math.random, Math.max(40, Math.min(picksLeft, league.teams[myTeam].picks.length) + batches * 6), leagueNames(league));
    setDraftClass(cls);
    persist({ draftClass: cls }, league, myTeam);
  };

  /* Round 530: the Continue button under the final pick's card. Nothing to
     persist: the last pick already wrote the hub. */
  const leaveDraft = () => {
    setPhase('hub');
    setTab(null);
  };

  const doRelease = (pid: string) => {
    if (!league) return;
    setCutArmed(null);
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    if (releasePlayer(lg.teams[myTeam], lg.freeAgents, pid)) {
      setLeague(lg);
      persist({}, lg, myTeam);
    }
  };

  /* Round 723: the franchise tag, decided on the draft screen before the
     last pick runs the offseason. The engine refuses a second tag, a man
     with years left and a tender the room cannot cover; the button is greyed
     for the same reasons. */
  const doTag = (pid: string) => {
    if (!league) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const res = applyFranchiseTag(lg, lg.teams[myTeam], pid);
    if (!res.ok) return;
    const man = lg.teams[myTeam].players.find(p => p.id === pid);
    if (man) {
      setNewsFeed(f => [`🏷️ ${man.name} is tagged: $${res.salary}M for one year, fully guaranteed${res.count > 1 ? ', his second tag in a row' : ''}.`, ...f].slice(0, 6));
    }
    setLeague(lg);
    persist({}, lg, myTeam);
  };

  /* Round 723: tap to swap. The first tap picks a man, the second swaps the
     two in that group's order and writes the chart to the save. */
  const tapDepth = (pos: DepthPos, pid: string) => {
    if (!league) return;
    if (!depthPick) { setDepthPick(pid); return; }
    if (depthPick === pid) { setDepthPick(null); return; }
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    if (swapDepth(lg.teams[myTeam], pos, depthPick, pid)) {
      setLeague(lg);
      persist({}, lg, myTeam);
    }
    setDepthPick(null);
  };

  /* Round 723: hand a group back to the sim, ordered by rating again. */
  const sortDepth = (pos: DepthPos) => {
    if (!league) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    resetDepth(lg.teams[myTeam], pos);
    setDepthPick(null);
    setLeague(lg);
    persist({}, lg, myTeam);
  };

  const doSign = (pid: string) => {
    if (!league) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    if (signPlayer(lg.teams[myTeam], lg.freeAgents, pid, lg.cap)) {
      /* Round 530: the signing lands in the feed as a slam. The man and the
         number are read off the roster he just joined, so the line can only
         say what the engine did. */
      const signed = lg.teams[myTeam].players.find(p => p.id === pid);
      if (signed) slamFeed(`✍️ ${signed.name} (${signed.pos}) signs, $${signed.salary}M a year.`);
      const deskNow = gm ? nflNoteArrivals(gm, lg, myTeam, [pid], 'signing') : null;
      if (deskNow) setGm(deskNow);
      setLeague(lg);
      persist({}, lg, myTeam);
    }
  };

  /* Round 190: the direct deal is a phone call now. The instant verdict
     that lived here (accepted or "they hang up", nothing between) is
     exactly the three-button haggle the owner banned from Club Manager,
     so the same negotiation engine answers instead. */
  const talksArgsFor = (partner: string, myPieceId: string, wantId: string) => {
    if (!league) return null;
    const my = league.teams[myTeam];
    const their = league.teams[partner];
    const theirRoster = nflActiveRoster(their);
    const mine = nflActiveRoster(my).find(p => p.id === myPieceId);
    const want = theirRoster.find(p => p.id === wantId);
    if (!mine || !want) return null;
    return {
      mine, want, theirRoster,
      myPickCount: league.fullDraft === 1 ? Number(!!modernQuickPick(league)) : my.picks.length, pickValue: 14, value: tradeValue,
      theirCoverAtMyPos: theirRoster.filter(p => p.pos === mine.pos && p.ovr >= mine.ovr - 2).length,
      openPremium: 1.08,
    };
  };
  /* Round 1019: with the desk on, every trade path asks the deadline first. */
  const deadlineBlock = (): boolean => {
    const deadline = gm && league ? nflDeadlineRefusal(league) : null;
    /* Round 1309: and the playoffs, desk or no desk */
    const why = deadline ?? (playoffsLive.current && league && league.week > REGULAR_WEEKS ? PLAYOFF_TRADE_LINE : null);
    if (why) setNewsFeed(f => [`🔒 ${why}`, ...f].slice(0, 6));
    return !!why;
  };
  /* Round 1019: with the desk on, a man traded away leaves dead money, so an
     older trade path is checked against the cap the way a package is (the
     dead money counted) before the engine runs it. With the desk off nothing
     is added and the engine's own check stands alone, as before. */
  const deskCapRefusal = (lg: LeagueState, partner: string, sentId: string, arrivedId: string): string | null =>
    gm ? nflPackageCapCheck(lg, { from: myTeam, to: partner, give: [{ kind: 'player', id: sentId }], get: [{ kind: 'player', id: arrivedId }] }) : null;
  const deskCapBlock = (lg: LeagueState, partner: string, sentId: string, arrivedId: string): boolean => {
    const why = deskCapRefusal(lg, partner, sentId, arrivedId);
    if (why) setNewsFeed(f => [`❌ ${why}${why.includes('over the cap') ? ' The dead money he leaves counts.' : ''}`, ...f].slice(0, 6));
    return !!why;
  };
  /* Round 1019: an older trade path with the desk on. The pick it moved (the
     last on the list) moves in the ledger too, each man leaves his dead money
     on the club he left (the NFL's rule, gmContractRules), and the man who
     came in is written down as a trade. Returns the desk and the line for
     the feed about your own dead money, or null with the desk off. */
  const deskAfterTrade = (lg: LeagueState, partner: string, sentId: string, arrivedId: string, pickRound: number | null): { desk: GmDesk; line: string | null } | null => {
    if (!gm) return null;
    let d = gm;
    if (pickRound !== null) {
      const ledger = nflMirrorPickMove(nflPicksOf(d, lg), myTeam, partner, pickRound, lg.season, lg.openingDraftRights);
      d = withGmBlock(d, NFL_DESK_KEYS.picks, ledger);
      syncNflPicks(lg, ledger);
    }
    const dead = nflApplyTradeDeadMoney(lg, [{ club: myTeam, playerId: sentId }, { club: partner, playerId: arrivedId }]);
    const mine = dead.filter(x => x.club === myTeam).reduce((s, x) => s + x.amount, 0);
    return {
      desk: nflNoteArrivals(d, lg, myTeam, [arrivedId], 'trade'),
      line: mine > 0 ? `💸 $${Math.round(mine * 10) / 10}M stays on your cap this season as dead money.` : null,
    };
  };
  const modernQuickPick = (lg: LeagueState) =>
    lg.fullDraft === 1 && gm ? nflQuickTradePick(nflPicksOf(gm, lg), myTeam, lg.season, lg.openingDraftRights) : undefined;
  const pickLabel = (pick?: GmPick) => pick
    ? `${pick.year + 1} round ${pick.round} (${pick.orig === myTeam ? 'your own' : `via ${pick.orig}`})${league?.openingDraftRights && nflOpeningPickNote(pick) ? ' · Provisional' : ''}`
    : undefined;
  const lastPickRound = (lg: LeagueState, moving: boolean): number | null => {
    if (!moving) return null;
    if (lg.fullDraft === 1) return modernQuickPick(lg)?.round ?? null;
    return lg.teams[myTeam].picks.at(-1) ?? null;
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
    const pkg = talks.state.pkg;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, pkg.addPick);
    if (lg.fullDraft === 1 && pkg.addPick && pickRound === null) { setTalks(null); return; }
    if (deskCapBlock(lg, talks.partner, talks.myPieceId, pkg.theirPlayerId)) { setTalks(null); return; }
    const res = executeTalksTrade(lg.teams[myTeam], lg.teams[talks.partner], talks.myPieceId, pkg.theirPlayerId, pkg.addPick, lg.cap);
    if (res === 'done') {
      const deskNow = deskAfterTrade(lg, talks.partner, talks.myPieceId, pkg.theirPlayerId, pickRound);
      if (deskNow?.line) setNewsFeed(f => [deskNow.line!, ...f].slice(0, 6));
      slamFeed(`🤝 Deal done with ${label(talks.partner)}: ${pkg.theirPlayerName} arrives${pkg.addPick ? ', and a pick goes the other way' : ''}.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${pkg.theirPlayerName} in`;
      setSeasonTradeLine(line);
      if (deskNow) setGm(deskNow.desk);
      setLeague(lg);
      persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setNewsFeed(f => ['❌ The agreed deal no longer fits (cap or roster rules).', ...f].slice(0, 6));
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
    /* Round 828: the cheap probe copy, so fifty men a club does not freeze the button */
    const offers = findTrades(league.teams, myTeam, myTradePiece, league.cap, proposeTrade, tradeValue, {
      cloneTeam: tradeProbeCopy,
      filters: league.fullDraft === 1 && !modernQuickPick(league) ? { ...shopFilters, keepPicks: true } : shopFilters,
      isEligible: gm ? (teamId, playerId) => !deskCapRefusal(league, teamId, myTradePiece, playerId) : undefined,
    });
    setShopOffers(offers); setShopTried(true);
  };
  const acceptShopOffer = (o: FinderOffer) => {
    if (!league || !myTradePiece || deadlineBlock()) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, o.sweeten);
    if (lg.fullDraft === 1 && o.sweeten && pickRound === null) { setShopOffers([]); setShopTried(false); return; }
    if (deskCapBlock(lg, o.teamId, myTradePiece, o.playerId)) { setShopOffers([]); setShopTried(false); return; }
    const res = proposeTrade(lg.teams[myTeam], lg.teams[o.teamId], myTradePiece, o.playerId, o.sweeten, lg.cap);
    if (res === 'accepted') {
      const deskNow = deskAfterTrade(lg, o.teamId, myTradePiece, o.playerId, pickRound);
      if (deskNow?.line) setNewsFeed(f => [deskNow.line!, ...f].slice(0, 6));
      slamFeed(`🤝 Trade finder deal done with ${label(o.teamId)}: ${o.playerName} arrives.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${o.playerName} in`;
      setSeasonTradeLine(line);
      if (deskNow) setGm(deskNow.desk);
      setLeague(lg);
      persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setNewsFeed(f => ['❌ That offer went stale, shop him again.', ...f].slice(0, 6));
      setShopOffers([]); setShopTried(false);
    }
  };

  const reset = () => {
    localStorage.removeItem(SAVE_KEY);
    pendingSave.current = null;
    savedBytes.current = null;
    reserveSaveBase.current = null;
    setReserveSaveChanged(false);
    setSaveWriteFailed(false);
    setPhase('pick');
    setLeague(null);
    setMyTeam('');
    setMandate(null);
    setTrust(FO_TRUST_START);
    setFired(false);
    setGradeLine(null);
    setXpLine(null);
    setPresser(null);
    setPressTilt(0);
    setSeasonTradeLine(null);
    setGm(null); setGmOpen(null);
    setGameLog(null); /* abandoned */
    setPlayoffs(null); ask.current = 'week'; setHeld(null); /* Round 1309: abandoned in the playoffs */
  };

  /* Round 1019: the desk boxes. The first tap on one, on a save from before
     the desk, switches it on: the ledgers are opened from the league as it
     stands (every pick on the old lists kept) and saved with it. */
  const openDesk = (key: string | null) => {
    /* Round 1533: only a desk box of its own switches the desk on. A career box (Job market, Career, GM level)
       opens through setGmOpen alone, so looking writes nothing. */
    if (key !== null && !gm && league && gmPanelFor(NFL_DESK_PANELS, key)) {
      const desk = openNflDesk(league, myTeam);
      const lg: LeagueState = JSON.parse(JSON.stringify(league));
      syncNflPicks(lg, nflPicksOf(desk, lg));
      setGm(desk); setLeague(lg);
      persist({}, lg, myTeam);
    }
    setGmOpen(key);
  };
  const changeDesk = (next: GmDesk) => {
    setGm(next);
    persist({}, league, myTeam);
  };
  /* Round 1533: a point into a tree this desk routes. A save whose desk is off has nothing to spend from. */
  const spendPoint = (tree: GmTree) => {
    /* Round 1550: the GM level screen is drawn only once the kit is here (careerBoxOpen asks for it) */
    if (!gm || !kit) return;
    const { hostSpendPoint } = kit;
    const next = hostSpendPoint(gm, tree, NFL_XP_LIVE);
    if (next) changeDesk(next);
  };
  /* Round 1533: the career half of the facts, built once a render for the three career boxes. His record is the
     stored block when it fits the save, else the record a save older than the block stands on (never written
     by reading). The market is read only while he is between seats. Round 1550: before the kit is here the binding
     is the hub's, built from the save alone. Round 1561: built by the shared careerBindingOf (careerBinding.ts says
     both halves), the NHL board's too. */
  const careerOf = (lg: LeagueState): GmCareerBinding => careerBindingOf({
    desk: gm, fired, nameOf: label, live: NFL_XP_LIVE, sources: NFL_XP_SOURCES,
    box: { team: myTeam, season: lg.season, seasonCounted: nflSeasonCounted(phase, gm), seasonsPlayed, titles, fired },
    take: offer => takeSeat(offer.teamId), sitOut: () => sitOut(), spend: spendPoint,
  }, kit && {
    host: kit.nflDeskHost, league: lg, hostMarket: kit.hostMarket, hostEarnsLine: kit.hostEarnsLine,
    legacy: kit.nflLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: nflSeasonCounted(phase, gm),
      mandate, rounds: playoffRounds, champion,
    }),
  });
  /* Round 1533: take another club's seat in the same league, the second tap of an offer. The host reads the offer
     off the market itself (never trusted from the screen) and refuses anything else, leaving the league as it was.
     On a move: the new club, trust back to the start, its ask, a new stint on his record from next season, its own
     re-sign ledger and staff, his XP and the pick ledger untouched; his old club's depth chart back to automatic.
     He meets the room on the arrival recap and runs his new club's draft from it. */
  const takeSeat = (teamId: string) => {
    if (phase !== 'fired' || !league || playoffsLive.current) return;
    /* Round 1550: the market is drawn only once the kit is here (the fired screen waits for it) */
    if (!kit) return;
    const { hostOfferGoneLine, hostTakeoverLine, nflLegacy, nflTakeSeat } = kit;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const legacy = nflLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: nflSeasonCounted(phase, gm),
      mandate, rounds: playoffRounds, champion,
    });
    const r = nflTakeSeat(lg, gm, { myTeam, trust, fired, mandate, pressTilt, seasonTradeLine }, legacy, teamId, label);
    if (!r) { setNewsFeed(f => [hostOfferGoneLine(), ...f].slice(0, 6)); return; }
    const next = r.save;
    setLeague(lg);
    setGm(r.desk);
    setMyTeam(next.myTeam);
    setTrust(next.trust ?? FO_TRUST_START);
    setFired(false);
    setMandate(next.mandate ?? null);
    setPressTilt(0);
    setSeasonTradeLine(null);
    setGradeLine(null);
    setXpLine(null);
    setWonTitleNow(false);
    setGameLog(null); /* his old club's games are not this club's season */
    setHeld(null); setHeldRoom(null); setHeldBracket(null); setGmOpen(null);
    setTab(null); setFeedSlam(null); setCutArmed(null); setShopOffers([]); setShopTried(false);
    setDraftNight(null); setPlayoffs(null); ask.current = 'week';
    /* Round 1561 (fix, the NHL's critic 21d on its twin): a phone call left open at the old club is the old club's.
       Kept, it hid the new club's deal builder (its piece is on no roster here, so no card drew to end it). */
    setTalks(null); setTradePartner(''); setMyTradePiece('');
    /* The introduction presser, the call start makes: first day, full room. */
    setPresser(buildGmPresser(NFL_WORDS, {
      justHired: true, teamLabel: label(teamId), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed,
    }));
    setNewsFeed([hostTakeoverLine(label, r.offer)]);
    setLandedAt(teamId);
    setPhase('recap');
    persist({
      phase: 'recap', trust: next.trust, fired: false, mandate: next.mandate, pressTilt: 0, seasonTradeLine: null,
      postseason: { rounds: playoffRounds, champion, gradeLine: null },
    }, lg, teamId);
  };
  /* Round 1533: a season out, the second tap of "Stay out a year". The league plays its draft, its summer, its
     seventeen weeks and its playoffs with nobody in his chair (the host's order, the NFL's own calls), and the year
     goes on his record; his seasons and titles do not move. Saved here, so a reload cannot play it again. No
     activity mark: a year out is not a press of Play (simSessionMarks holds the one mark to playWeek). */
  const sitOut = () => {
    if (phase !== 'fired' || !league || playoffsLive.current) return;
    if (!kit) return; /* Round 1550: as takeSeat above */
    const { hostAwayRefusalLine, hostSatOutLine, hostSeasonAway, nflAwayHost, nflDeskHost, nflLegacy } = kit;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    let desk = gm;
    if (!desk) { desk = openNflDesk(lg, myTeam); syncNflPicks(lg, nflPicksOf(desk, lg)); }
    const legacy = nflLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: nflSeasonCounted(phase, gm),
      mandate, rounds: playoffRounds, champion,
    });
    const r = hostSeasonAway({ host: nflDeskHost, away: nflAwayHost(myTeam), league: lg, desk, legacy, rng: Math.random });
    if (r.ok === false) { const why = hostAwayRefusalLine(nflDeskHost.pack, r.reason); setNewsFeed(f => [why, ...f].slice(0, 6)); return; }
    setLeague(lg);
    setGm(r.desk);
    setGameLog(null);
    setChampion(r.report.champion);
    setPlayoffRounds([]);
    setGradeLine(null);
    setXpLine(null);
    setGmOpen(null);
    setNewsFeed([hostSatOutLine(r.report, label)]);
    persist({ phase: 'fired', fired: true, postseason: { rounds: [], champion: r.report.champion, gradeLine: null } }, lg, myTeam);
  };
  const deskFacts = (hub: NflDeskFacts['hub']): NflDeskFacts | null => league ? {
    teamId: myTeam, teamLabel: label(myTeam), seasonsPlayed, phase, hub, league,
    seasonOver: phase === 'recap', deskOn: gm !== null, clubName: label,
    say: line => setNewsFeed(f => [line, ...f].slice(0, 6)),
    commit: (lg, desk, line) => {
      setGm(desk); setLeague(lg); slamFeed(line);
      persist({}, lg, myTeam);
    },
    career: careerOf(league),
  } : null;

  if (reserveSaveChanged) return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
      <p>This franchise save changed or could not be read. Reload before making more moves.</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-2 min-h-11 rounded-full border border-destructive/50 px-3 font-bold">
        Reload franchise
      </button>
    </div>
  );

  const saveNotice = saveWriteFailed && (
    <div role="alert" data-no-prerender className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
      <p>Franchise progress is not saved on this device. Keep this page open and retry.</p>
      <button type="button" onClick={retrySave} className="mt-2 min-h-11 min-w-11 rounded-full border border-destructive/50 px-3 font-bold">Retry save</button>
    </div>
  );

  if (recapWrite === 'moved') return <SaveMovedNotice message="This franchise changed in another tab. Reload to continue." />;
  if (recapWrite === 'failed') return (
    <div role="alert" data-no-prerender className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
      <p>Your season recap was kept. Keep this page open and retry saving the draft.</p>
      <button type="button" onClick={retryLegacyDraft} className="mt-2 min-h-11 min-w-11 rounded-full border border-destructive/50 px-3 font-bold">Retry save</button>
    </div>
  );

  /* ------------------------------ pick screen ------------------------------ */
  if (phase === 'pick' || !league || !my) {
    return (
      <div className="space-y-4">
        {saveNotice}
        {saveError && (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-4 text-sm">
            <p>We couldn&apos;t open this save. Pick a team to start a new franchise. Your old save stays here until you pick a team or delete it.</p>
            <button onClick={() => { localStorage.removeItem(SAVE_KEY); setSaveError(false); }} className="mt-3 rounded-lg border border-border px-3 py-2 font-semibold hover:border-primary">Delete unusable save</button>
          </div>
        )}
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">Take over a front office</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Real 2026 roster snapshot, with original simulation ratings using
            2023 to 2025 performance, playing time and draft priors. Limited
            evidence is marked. The whole club too: men on the 53 and the practice squad
            (kickers, punters and long snappers sit this one out). Manage the cap, sign free
            agents, swing trades, survive the injury report, draft the future, and chase a dynasty
            across as many seasons as you can. Saves automatically.
          </p>
          {/* Round 1561 (closing check, finding 12, the NHL line's twin): the rosters or the career kit (Round 1550)
              failed, so the line names neither */}
          {startError && (
            <p data-start-error className="mt-2 text-xs text-destructive">
              The new front office did not load. Check your connection and tap your team again.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {FO_TEAMS.map(t => (
            <button
              key={t.abbr}
              onClick={() => start(t.abbr)}
              disabled={!!starting}
              className="rounded-lg border border-border bg-card px-2 py-2 text-left transition-all hover:scale-[1.02] hover:border-primary/60 disabled:opacity-60"
            >
              <span className="block h-1.5 w-full rounded-full" style={{ background: t.color }} />
              <span className="mt-1.5 block truncate text-xs font-bold text-foreground">{t.city} {t.name}</span>
              <span className="block truncate text-[10px] text-muted-foreground">{starting === t.abbr ? 'Loading the roster...' : t.division}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const room = capRoom(my, league.cap);
  const strength = Math.round(teamStrength(my));

  const myGameThisWeek = league.week <= REGULAR_WEEKS
    ? league.schedule[league.week - 1].find(g => g.home === myTeam || g.away === myTeam)
    : undefined;
  /* Round 204: the facts each box carries. Flattened here, decided in
     src/lib/foHub.ts so the wording is harnessed rather than eyeballed.
     The conference table is the one the playoffs are drawn from, and the
     NFL sends seven of each. Round 1019: built here, above the recap,
     because the recap mounts the re-sign desk too. */
  const conf = conferenceOf(myTeam);
  const confTable = standings(league.teams).filter(x => conferenceOf(x.abbr) === conf);
  /* Round 1309: his last result is the log's last game, on every week and in the playoffs (a reload used to empty
     the play box until the next press, and the week's grid holds no playoff game) */
  const myLast = lastGmGame(gameLogLive.current);
  /* Round 828: on a full roster the men on the chart's starting lines, hurt or
     not, are the ones the boxes talk about; the bench is counted, not quoted. */
  const deep = my.rosterDepth === 2;
  const activeRoster = nflActiveRoster(my);
  const chartNow = depthChart(my);
  const reserveCount = my.players.length - activeRoster.length;
  if (reserveCount > 0) {
    for (const pos of DEPTH_GROUPS) chartNow[pos] = chartNow[pos].filter(player => !injuredReserveEntry(my, player.id));
  }
  const chartStarters = deep ? DEPTH_GROUPS.flatMap(g => chartNow[g].slice(0, STARTER_SLOTS[g])) : null;
  const hubFacts: NflDeskFacts['hub'] = {
    roster: activeRoster.map(p => ({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    starters: chartStarters?.map(p => ({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    rosterMax: deep ? DEEP_ROSTER_MAX : undefined,
    freeAgents: league.freeAgents.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    capRoom: room,
    /* Round 631: the box offers only men the sign path would take. The NFL has no roster ceiling. */
    ledger: my,
    wins: my.wins,
    losses: my.losses,
    period: league.week,
    periods: REGULAR_WEEKS,
    playWord: 'This week',
    periodWord: 'week',
    hasFixtures: true,
    /* The nickname alone, because "at Tennessee Titans" does not fit a box
       two columns wide on a phone and "at Titans" is what people say. */
    nextOpponent: myGameThisWeek
      ? { label: nickname(myGameThisWeek.home === myTeam ? myGameThisWeek.away : myGameThisWeek.home), home: myGameThisWeek.home === myTeam }
      : null,
    lastResult: myLast
      ? {
        won: myLast.winner === myTeam,
        us: myLast.home === myTeam ? myLast.homeScore : myLast.awayScore,
        them: myLast.home === myTeam ? myLast.awayScore : myLast.homeScore,
        opponent: label(myLast.home === myTeam ? myLast.away : myLast.home),
      }
      : null,
    place: confTable.findIndex(x => x.abbr === myTeam) + 1,
    cut: 7,
    tableName: conf,
    tradeLine: seasonTradeLine,
    titles,
  };

  /* ---------------- Round 180: the reload path after a firing ---------------- */
  /* Round 1533: out of work, not the end. The card says who let him go and what the phone did; the Job market,
     Career and GM level boxes sit under it; a new front office (which deletes the save) takes two taps. */
  if (phase === 'fired') {
    /* Round 1550: the out of work screen is the career kit's. A save that loads straight into it waits for the kit
       in a holding box, then draws (useGmCareerKit asks for it). */
    if (!kit) return <>{saveNotice}<GmCareerKitHolding failed={kitFailed} onRetry={retryKit} /></>;
    const { GmOutOfWork, hostOutOfWorkCard, nflDeskHost } = kit;
    const outFacts = deskFacts(hubFacts)!; /* the league is set past the pick screen */
    const market = outFacts.career.market;
    return (
      <div ref={careerRevealRef}>
        {saveNotice}
        <GmOutOfWork<NflDeskFacts>
          sport="nfl"
          card={market ? hostOutOfWorkCard(nflDeskHost, league, outFacts.career.seat, market, label) : { title: `Let go by the ${label(myTeam)}`, lines: [] }}
          desk={gm ?? readGmDesk(undefined)}
          facts={outFacts}
          open={gmOpen}
          onOpen={openDesk}
          onDesk={changeDesk}
          onNewFrontOffice={reset}
        />
      </div>
    );
  }

  /* ------------------------------ recap screen ------------------------------ */
  /* Round 1309: not while he watches the title game; full time (or Results) lets the hold go and the recap comes */
  if (phase === 'recap' && !hold) {
    /* Round 1550: the recap reads his record through the kit (the arrival line, the market line). A season closed
       in this tab already has it (the last week's buttons waited for it); a save that loads on the recap waits in a
       holding box, then draws. */
    if (!kit) return <>{saveNotice}<GmCareerKitHolding failed={kitFailed} onRetry={retryKit} /></>;
    const { hostArrivalLine, hostArriving, nflDeskHost, Phone } = kit;
    const table = standings(league.teams);
    const myRank = table.findIndex(t => t.abbr === myTeam) + 1;
    /* Round 187: the verdict curtain. Every string below is exactly what
       Round 180 wrote; stageVerdict only decides confetti and tone, and
       the harness pins that a good grade is not a parade. */
    /* Round 1533: the arrival recap. The day he takes another club's seat the season on this screen was not his:
       no title of his is staged, even when the club he joins won it, and the line under the title says who he
       takes over. */
    const recapCareer = careerOf(league);
    const arriving = hostArriving(recapCareer.seat, league.season);
    const arrivalLine = arriving ? hostArrivalLine(nflDeskHost, league, recapCareer.seat, label) : null;
    const myTitle = champion === myTeam && !arriving;
    const firedMarketLine = fired ? recapCareer.market?.line ?? '' : null;
    const staging = stageVerdict({ iAmChampion: myTitle, fired });
    /* Round 1019: the season is over and the summer runs after the draft, so
       the re-sign desk is a box here, under the verdict. Open, it takes the
       screen, with a back button to the recap. */
    const recapGm = gm ?? readGmDesk(undefined);
    const optionDue = !gm && nflFifthYearCases(league, nflContractsOf(recapGm, league, myTeam), true).length > 0;
    const recapDesk = !fired && (gm || optionDue) ? deskFacts(hubFacts) : null;
    if (gm && recapDesk && gmPanelFor(NFL_RECAP_PANELS, gmOpen)) {
      return (
        <div className="space-y-4">
          {saveNotice}
          <GmDeskMount sport="nfl" desk={gm} facts={recapDesk} panels={NFL_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {saveNotice}
        <div
          ref={careerRevealRef}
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
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.05s' }}>
            {label(champion)} win the {league.season} title
          </p>
          <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.3s' }}>
            {arrivalLine !== null
              ? arrivalLine
              : myTitle
              ? 'Your build. Your rings. The city is painted in your colors.'
              : `Your ${label(myTeam)} finished ${my.wins}-${my.losses}, No. ${myRank} overall.`}
          </p>
          {/* Round 180: ownership's verdict on the mandate. */}
          {gradeLine && (
            <p className={cn('cm-slam mt-2 text-sm font-bold', fired ? 'text-destructive' : 'text-gold')} style={{ animationDelay: '0.5s' }}>{gradeLine}</p>
          )}
          {mandate && !fired && (
            <p className="cm-rise mt-1 text-[11px] text-muted-foreground" style={{ animationDelay: '0.7s' }}>Trust upstairs: {trust} of 100{trust <= 25 ? '. The seat is hot.' : '.'}</p>
          )}
          {/* Round 1533: what the season paid his GM, fired or not: his XP follows him. */}
          {xpLine && (
            <p data-gm-xp-recap className="cm-rise mt-1 text-[11px] font-semibold text-gold" style={{ animationDelay: '0.75s' }}>{xpLine}</p>
          )}
          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
            {playoffRounds.map((r, i) => (
              <p key={i} className="cm-tick-in" style={{ animationDelay: revealDelay(i, 0.8, 0.15) }}>
                <b className="text-foreground">{r.name}:</b>{' '}
                {r.games.map(g => `${label(g.winner)} beat ${label(g.winner === g.home ? g.away : g.home)} ${Math.max(g.homeScore, g.awayScore)}-${Math.min(g.homeScore, g.awayScore)}`).join(' · ')}
              </p>
            ))}
          </div>
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: '1.2s' }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Titles <b className="text-gold">{titles}</b></span>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Seasons <b className="text-primary">{seasonsPlayed}</b></span>
          </div>
          {/* Round 180: zero trust ends the job here instead of a draft. Round 1533: not the save. The market's own
              line says what the phone did, and the button only opens the out of work screen the save already holds. */}
          {fired ? (
            <div className="cm-loss-shake mt-4 rounded-2xl border border-destructive/50 bg-destructive/5 p-4">
              <p className="text-sm font-bold text-destructive">🪑 {firedMarketLine}</p>
              <button onClick={() => setPhase('fired')} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <Phone className="h-4 w-4" /> See who is calling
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
                gameName="NFL Front Office"
                gamePath="/front-office"
                score={`${titles} titles in ${seasonsPlayed} seasons`}
                customText={`NFL Front Office 🏈 ${myTitle ? `My ${label(myTeam)} just won it all!` : `${label(champion)} took the title.`} ${titles} rings in ${seasonsPlayed} seasons as a GM. douknowball.com/front-office`}
              />
            </div>
          )}
        </div>
        {fullDraftError && <p role="alert" className="rounded-xl border border-destructive/50 px-3 py-2 text-sm">{fullDraftError}</p>}
        {/* Round 1542: the season in numbers, the season he ran (not on the day he takes another club's seat: the
            season on this screen was not his, and Standings carries it) */}
        {!arriving && <NflSeasonCard league={league} myTeam={myTeam} label={label} mode="close" />}
        {!arriving && readNflSettledWeek(league, REGULAR_WEEKS).length > 0 && (
          <details className="space-y-2 rounded-2xl border border-border bg-card p-3">
            <summary className="cursor-pointer py-2 text-sm font-semibold">Regular-season results</summary>
            <NflWeekResults league={league} team={myTeam} />
          </details>
        )}
        {recapDesk && (
          <GmDeskMount sport="nfl" desk={recapGm} facts={recapDesk} panels={NFL_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        )}
      </div>
    );
  }

  /* ------------------------------ draft screen ------------------------------ */
  if (phase === 'draft' && draftClass) {
    /* Round 530: after the last pick the offseason has run and the season
       has rolled, so the heading reads the season as it stands rather than
       one on from it, and the board is put away: no picks, no grid, just the
       card and its Continue button. */
    const draftDone = picksLeft <= 0 && draftBatchesLeft === 0;
    const draftRoom = league.fullDraftRoom ?? league.lastFullDraft;
    const currentPick = league.fullDraftRoom?.queue[league.fullDraftRoom.results.length];
    const orderedProspects = gm ? [...draftClass].sort((a, b) => gradeOf(b) - gradeOf(a) || a.id.localeCompare(b.id)) : draftClass;
    const filteredProspects = orderedProspects.filter(pr => draftPosition === 'all' || pr.pos === draftPosition);
    const pages = Math.max(1, Math.ceil(filteredProspects.length / 18));
    const page = Math.min(draftPage, pages - 1);
    const shownProspects = filteredProspects.slice(page * 18, (page + 1) * 18);
    const reviewed = draftClass.find(pr => pr.id === draftReview);
    const current = reviewed ? my.players.filter(p => p.pos === reviewed.pos) : [];
    return (
      <div ref={draftArea} style={{ overflowAnchor: 'none', height: draftReview ? draftHeight.current : undefined, overflowY: draftReview ? 'auto' : undefined }} className="space-y-4">
        {saveNotice}
        {fullDraftError && <p role="alert" className="rounded-xl border border-destructive/50 px-3 py-2 text-sm">{fullDraftError}</p>}
        <CelebrationStyles />
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">The {draftDone ? league.season : league.season + 1} Draft</p>
          {draftDone ? (
            <p className="mt-1 text-xs text-muted-foreground">
              That is your draft done. The offseason has run and the new season is set up on the hub.
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              You hold <b className="text-gold">{picksLeft}</b> pick{picksLeft === 1 ? '' : 's'}. {gm ? "Grades are your scouting director's read, and a better one misses by less." : 'Scout grades carry error:'}
              {gm ? ' A first rounder signs four years with a fifth year option, everyone else four years.' : ' the number on the card is what your scouts THINK.'} Every pick joins your roster as a player, defenders included.
              {my.rosterDepth === 2 && ` The roster limit is ${DEEP_ROSTER_MAX}: if your picks take you over it, you cut down before Week 1, dead money and all.`}
            </p>
          )}
        </div>
        {currentPick && <p className="rounded-xl border border-border bg-card p-3 text-sm" aria-label="Current draft pick">
          Round {currentPick.round} · Pick #{currentPick.overall} · {label(currentPick.pick.holder)}{currentPick.pick.orig !== currentPick.pick.holder ? ` via ${label(currentPick.pick.orig)}` : ''}
        </p>}
        {currentPick && league.openingDraftRights && nflOpeningPickNote(currentPick.pick) && <p className="text-xs text-muted-foreground">Provisional ownership. {nflOpeningPickNote(currentPick.pick)}</p>}
        {draftRoom && <NflFullDraftResults key={draftRoom.season} room={draftRoom} teamName={label} openingRights={league.openingDraftRights} />}
        {draftNight && <DraftNightCard night={draftNight} onContinue={draftDone ? leaveDraft : undefined} />}
        {draftDone && !draftNight?.picks.length && <button onClick={leaveDraft} className="min-h-11 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Continue to the hub</button>}
        {/* Round 723: the franchise tag, before the last pick opens free agency. */}
        {!draftDone && (() => {
          const tagged = my.tagUsedFor === league.season + 1 ? my.players.find(p => p.tagSeason === league.season + 1) ?? null : null;
          const expiring = expiringPlayers(my);
          return (
            <div data-franchise-tag className="rounded-2xl border border-gold/30 bg-card p-3 space-y-2">
              <p className="text-center text-[11px] font-bold text-foreground">🏷️ Franchise tag</p>
              <p className="text-center text-[10px] text-muted-foreground">
                One tag per offseason, before free agency opens. It is a one year deal, fully guaranteed, at the top five average
                at his position or 120 percent of his old salary, whichever is more. Untagged men on their last year can walk:
                role players half the time, stars now and then.
              </p>
              {tagged ? (
                <p data-tag-done className="text-center text-xs text-foreground">
                  Tagged: <b>{tagged.name}</b> ({tagged.pos}), ${tagged.salary}M for one year, fully guaranteed.
                </p>
              ) : expiring.length === 0 ? (
                <p className="text-center text-[10px] text-muted-foreground">Nobody on your roster is on his last year, so there is nothing to tag.</p>
              ) : (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {expiring.map(p => {
                    const refusal = tagRefusal(league, my, p.id);
                    const price = franchiseTagSalary(league, p);
                    return (
                      <div key={p.id} data-tag-row={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-foreground">{p.name}</span>
                          <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · ${p.salary}M now, tag ${price}M</span>
                          {refusal && <span className="block text-[10px] text-destructive">{refusal}</span>}
                        </span>
                        <span className="ml-2 flex shrink-0 items-center gap-1.5">
                          <b className="text-primary">{p.ovr}</b>
                          <button
                            onClick={() => { if (league.fullDraft === 1) void runFullDraftWrite(() => doTag(p.id)); else doTag(p.id); }}
                            disabled={!!refusal}
                            title={refusal ?? `Tag ${p.name} at $${price}M`}
                            className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40"
                          >
                            Tag
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
        {!draftDone && (picksLeft <= 0 || my.picks.length === 0) && (
          <div className="rounded-2xl border border-border bg-card p-4 text-center space-y-3">
            <p className="text-sm text-muted-foreground">You have no owned picks left{picksLeft > 0 ? `, even though this older draft saved ${picksLeft} remaining` : ''}. Make your tag decision above, then run the rival selections and offseason.</p>
            <button onClick={draftWithoutPicks} className="min-h-11 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Run the league draft and offseason</button>
          </div>
        )}
        {!draftDone && league.fullDraft !== 1 && picksLeft > 0 && my.picks.length > 0 && draftClass.length === 0 && (
          <div role="alert" className="rounded-2xl border border-border bg-card p-4 text-center space-y-3">
            <p className="text-sm text-muted-foreground">This saved draft has no prospects left. Replace the remaining board to use your {picksLeft} pick{picksLeft === 1 ? '' : 's'}. Your earlier selections stay on their teams.</p>
            <button onClick={replaceDraftBoard} className="min-h-11 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Replace the remaining prospect board</button>
          </div>
        )}
        {!draftDone && picksLeft > 0 && my.picks.length > 0 && draftClass.length > 0 && <>
        {reviewed ? <section aria-label="Draft review" tabIndex={-1} className="rounded-xl border border-border p-3 space-y-2 text-sm">
          <h3 className="font-bold">{reviewed.name}</h3>
          <p>{reviewed.pos} · age {reviewed.age}</p><p>Scouted grade {gradeOf(reviewed)}</p>
          <p className="font-bold">Your {reviewed.pos} roster</p>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {current.map(p => {
              const years = nflDraftContractYears(p, league.season);
              return <p key={p.id} data-draft-current-player={p.id}>{p.name}: OVR {p.ovr}, age {p.age}, {years} year{years === 1 ? '' : 's'} left</p>;
            })}
            {!current.length && <p>No players at this position.</p>}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setDraftReview(null)} className="min-h-11 flex-1 rounded-lg border border-border px-3 font-bold">Back</button>
            <button onClick={() => { draftProspect(reviewed.id); setDraftReview(null); }} className="min-h-11 flex-1 rounded-lg bg-primary px-3 font-bold text-primary-foreground">Confirm draft</button>
          </div>
        </section> : <>
        <label className="flex items-center justify-between gap-3 text-xs">
          <span className="font-bold">Prospect position</span>
          <select value={draftPosition} onChange={event => { setDraftPosition(event.target.value); setDraftPage(0); }} className="min-h-11 rounded-lg border border-border bg-background px-3">
            <option value="all">All prospects</option>
            {DEPTH_GROUPS.map(pos => <option key={pos} value={pos}>{pos}</option>)}
            {draftClass.some(pr => pr.pos === 'DEF') && <option value="DEF">Defense (legacy)</option>}
          </select>
        </label>
        <p className="text-center text-[11px] text-muted-foreground">Browse every prospect or narrow the board by position. Grades keep their existing scout order.</p>
        {filteredProspects.length === 0 && <p role="status" className="rounded-xl border border-border p-4 text-center text-sm">No prospects at this position. Choose another position or All prospects.</p>}
        <div className="grid max-h-96 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {/* Round 1019: with the desk on, the board is your scout's, in his order. */}
          {shownProspects.map(pr => (
            <button
              key={pr.id}
              data-draft-prospect={pr.id}
              onClick={() => { draftHeight.current = draftArea.current?.getBoundingClientRect().height ?? 0; draftOpener.current = pr.id; setDraftReview(pr.id); }}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-left hover:border-primary/60"
            >
              <span>
                <span className="block text-sm font-bold text-foreground">{pr.name}</span>
                <span className="block text-[10px] text-muted-foreground">{pr.pos} · age {pr.age}</span>
              </span>
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-sm font-black text-primary">{gradeOf(pr)}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={page === 0} onClick={() => setDraftPage(value => Math.max(0, value - 1))} className="min-h-11 rounded-lg border border-border px-3 text-xs font-bold disabled:opacity-40">Previous prospects</button>
          <span role="status" className="text-center text-[11px] text-muted-foreground">{filteredProspects.length === 0 ? '0 prospects' : 'Page ' + (page + 1) + ' of ' + pages}</span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setDraftPage(value => Math.min(pages - 1, value + 1))} className="min-h-11 rounded-lg border border-border px-3 text-xs font-bold disabled:opacity-40">Next prospects</button>
        </div>
        </>}
        </>}
        {newsFeed.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {/* Keyed on the pick count so each pick's news ticks in, and on the
                season so the offseason lines after the last pick do too. */}
            {feedRows(newsFeed.slice(0, 4), `${league.season}:d${picksLeft}`)}
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------- hub -------------------------------- */
  const t = FO_TEAM_MAP.get(myTeam)!;
  const tiles = foHubTiles(hubFacts).map(tile => reserveCount > 0 && tile.key === 'team'
    ? { ...tile, value: `${activeRoster.length} active · ${reserveCount} on IR` }
    : tile);
  /* Round 1019: the desk's boxes sit under the board's own; a desk panel open hides the board's boxes. */
  const hubDesk = deskFacts(hubFacts);
  const deskPanelOpen = gmPanelFor(NFL_HUB_PANELS, gmOpen) !== null;
  const openPanel = (key: FoPanelKey) => { setCutArmed(null); setDepthView(null); setDepthPick(null); setRosterGroup(null); setGmOpen(null); setStandingsFace('table'); setTab(key === 'play' ? 'week' : key); };
  /* Round 723: the chart the sim reads, and who it counts as starting today. */
  const chart = chartNow;
  const starters = starterIds(my);
  /* Round 828: the roster limit on a full roster, and the line the market box and the Sign buttons show at it. */
  const fullBlock = deepRosterRefusal(my);
  /* Round 828 follow up: men to cut before Play, 0 unless a full roster is over 53. */
  const overLimit = deepOverLimit(my);
  const practice = my.practice ?? [];
  const injured = my.players.flatMap(player => {
    const entry = injuredReserveEntry(my, player.id);
    return entry ? [{ player, entry }] : [];
  });
  const openingEvidence = (p?: Partial<GmPlayer> | null) => {
    const e = p?.openingRatingEvidence;
    return e && typeof e.modelVersion === 'string' && Number.isFinite(e.openingOvr)
      && typeof e.partial === 'boolean'
      && ['production', 'defensive-proxy', 'participation-proxy', 'draft-prior', 'unmeasured-prior'].includes(e.basis)
      ? e : null;
  };
  const basisText = {
    production: 'position performance',
    'defensive-proxy': 'limited defensive metrics',
    'participation-proxy': 'playing time and draft or baseline prior, not blocking grades',
    'draft-prior': 'draft prior, little measured performance',
    'unmeasured-prior': 'little measured performance',
  };
  const noTape = (p: GmPlayer) => {
    const e = openingEvidence(p);
    return e ? ` · opening estimate ${e.openingOvr}: ${basisText[e.basis]}${e.partial ? ' (limited evidence)' : ''}`
      : p.openingRatingEvidence ? ' · opening evidence unavailable'
      : p.noSeason && league.champions.length === 0 ? ' · no 2025 season, rated on draft spot' : '';
  };
  /* Round 828 review: the same fact beside every other rating the board shows
     (the depth chart, the market, both trade lists, the finder's offers and a
     group tile's top man), so a number that is only his draft spot never
     reads as measured anywhere. A "d" beside the number, explained by one line
     under any list that carries one. */
  const draftRated = (p?: Partial<GmPlayer> | null) => !p?.openingRatingEvidence && !!p?.noSeason && league.champions.length === 0;
  const draftMark = (p?: Partial<GmPlayer> | null) => openingEvidence(p)
    ? openingEvidence(p)!.partial
      ? <sup data-rating-partial title={`Opening simulation estimate: ${basisText[openingEvidence(p)!.basis]}. Later changes come from this save.`} className="ml-0.5 text-[8px] font-bold text-muted-foreground">e</sup>
      : null
    : (draftRated(p)
    ? <sup data-draft-rated title="No 2025 season to rate him on, so this number is where he was drafted" className="ml-0.5 text-[8px] font-bold text-muted-foreground">d</sup>
    : null);
  const draftLegend = (list: (Partial<GmPlayer> | null | undefined)[]) => list.some(p => openingEvidence(p))
    ? <p data-rating-legend className="text-center text-[10px] text-muted-foreground">OVR is a simulation estimate. Opening evidence: 2023 to 2025. e: limited evidence. Later changes come from this save; contracts are fictional.</p>
    : (list.some(draftRated)
    ? <p data-draft-legend className="text-center text-[10px] text-muted-foreground">d: no 2025 season to rate him on, so that number is where he was drafted.</p>
    : null);
  /* Round 828: the trade lists on a full roster, one group at a time, or the men the chart starts. */
  const tradeFilter = (team: typeof my) => {
    const list = [...nflActiveRoster(team)];
    if (team.rosterDepth !== 2) return list;
    if (tradeGroup === 'starters') {
      const ch = depthChart(team);
      const on = new Set(DEPTH_GROUPS.flatMap(g => ch[g].slice(0, STARTER_SLOTS[g]).map(p => p.id)));
      return list.filter(p => on.has(p.id));
    }
    return list.filter(p => p.pos === tradeGroup);
  };
  const tradeChips = deep && (
    <div data-trade-groups className="flex flex-wrap items-center justify-center gap-1">
      {(['starters', ...DEPTH_GROUPS] as (DepthPos | 'starters')[]).map(g => (
        <button
          key={g}
          onClick={() => setTradeGroup(g)}
          className={cn(
            'rounded-full border px-2 py-0.5 text-[10px] font-bold',
            tradeGroup === g ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
          )}
        >
          {g === 'starters' ? 'Starters' : g}
        </button>
      ))}
    </div>
  );
  /* Round 828: call a practice squad man up. The engine refuses at the limit. */
  const doPromote = (pid: string) => {
    if (!league) return;
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    const t = lg.teams[myTeam];
    const man = t.practice?.find(p => p.id === pid);
    if (man && promoteFromPractice(t, pid, lg.cap)) {
      slamFeed(`⬆️ ${man.name} (${man.pos}) is called up from the practice squad.`);
      setLeague(lg);
      persist({}, lg, myTeam);
    }
  };
  const doElevate = (pid: string, planned: boolean) => {
    const lg: LeagueState = JSON.parse(JSON.stringify(league));
    if (!setPracticeElevation(lg, myTeam, pid, planned)) return;
    setLeague(lg);
    persist({}, lg, myTeam);
  };
  const doInjuredReserve = (player: GmPlayer, activate: boolean) => {
    if (pendingSave.current || savedBytes.current === null) return;
    const next: LeagueState = JSON.parse(JSON.stringify(league));
    const update = activate ? activateFromInjuredReserve : placeOnInjuredReserve;
    if (!update(next, myTeam, player.id)) return;
    reserveSaveBase.current = savedBytes.current;
    if (!reserveSaveUnchanged()) return;
    setCutArmed(null);
    if (!activate) {
      if (myTradePiece === player.id) { setMyTradePiece(''); setShopOffers([]); setShopTried(false); }
      if (talks?.myPieceId === player.id) setTalks(null);
      setRosterGroup('reserve');
    }
    slamFeed(activate ? `🏈 ${player.name} returns to the active roster.` : `🚑 ${player.name} moves to injured reserve.`);
    setLeague(next);
    persist({}, next, myTeam);
  };
  const elevations = my.practiceElevations ?? [];
  const pendingElevations = elevations.filter(entry => !entry.played && entry.week === league.week);
  const paidElevations = elevations.filter(entry => entry.played);
  const paidForElevations = Math.round(paidElevations.reduce((sum, entry) => sum + entry.amount, 0) * 10) / 10;
  const canScheduleElevation = league.week <= REGULAR_WEEKS && !!myGameThisWeek && !myGameThisWeek.winner;
  /* Round 631: dead money on the cap line, only when there is any. */
  const dead = deadCapUsed(my);
  /* Round 631: at the roster floor the engine refuses every cut, so every Cut says why and waits. */
  const cutBlock = cutRefusal({ players: activeRoster }, NFL_ROSTER_MIN);
  const panelTitle = tiles.find(x => (x.key === 'play' ? 'week' : x.key) === tab)?.title ?? '';

  /* Round 631 and 828: one roster row, with its Cut button, shared by the
     fifteen man list and a full roster's group lists. */
  const rosterRow = (p: GmPlayer) => {
    /* Round 631: the cost is on screen before the second tap. */
    const cost = deadMoneyFor(p);
    const arming = cutArmed === p.id;
    const canReviewReserve = deep && p.out >= NFL_IR_MIN_GAMES && league.week <= REGULAR_WEEKS;
    const reserveRefusal = canReviewReserve ? injuredReservePlacementRefusal(league, my, p.id) : null;
    return (
    <div key={p.id} data-roster-row={p.id} className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
      <div className="flex items-center justify-between">
      <span className="min-w-0">
        <span className={cn('block truncate font-bold', p.out > 0 ? 'text-destructive' : 'text-foreground')}>
          {p.name} {p.out > 0 ? (league.week > REGULAR_WEEKS ? '(out for the playoffs)' : `(out ${p.out}w)`) : ''}
        </span>
        <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · ${p.salary}M x{p.years}{p.tagSeason === league.season ? ' · 🏷️ tagged' : ''}{noTape(p)}</span>
        {/* Round 1542: this save's sim awards on his card, read through a guard */}
        <FoAwardBadge awards={nflAwardsOf(p)} league="NFL" />
      </span>
      <span className="ml-2 flex shrink-0 items-center gap-1.5">
        <b className="text-primary">{p.ovr}{draftMark(p)}</b>
        <button
          onClick={() => setCutArmed(arming ? null : p.id)}
          disabled={!!cutBlock}
          title={cutBlock ?? `Cut him and $${cost.now}M stays on this season's cap`}
          className={cn('rounded-full border border-border px-2 py-0.5 text-[10px] disabled:opacity-40',
            arming ? 'text-foreground' : 'text-muted-foreground hover:border-destructive hover:text-destructive')}
        >
          {arming ? 'Keep' : `Cut, $${cost.now}M dead`}
        </button>
      </span>
      </div>
      {canReviewReserve && <div className="mt-2 border-t border-border pt-2">
        <p className="mb-1 text-[11px] text-muted-foreground">
          {reserveRefusal ?? `Frees an active spot. His salary stays on the cap and he must miss ${NFL_IR_MIN_GAMES} team games.`}
        </p>
        <button type="button" disabled={saveWriteFailed || !!reserveRefusal} onClick={() => doInjuredReserve(p, false)}
          className="min-h-11 rounded-full border border-primary px-3 text-xs font-bold text-primary disabled:opacity-40">
          Place on injured reserve
        </button>
      </div>}
      {arming && (
        <div className="mt-1.5 rounded-lg border border-destructive/50 bg-destructive/10 p-2 space-y-1.5" data-cut-confirm>
          <p className="text-[10px] text-foreground">
            Cut {p.name}? {p.guaranteed
              ? `His deal is fully guaranteed, so all $${cost.now}M stays on this season's cap as dead money`
              : `$${cost.now}M of his $${p.salary}M stays on this season's cap as dead money`}{cost.next > 0 ? `, and $${cost.next}M lands on next season's cap` : ''}{cost.later != null ? ` with $${cost.later}M the season after` : ''}. He goes to the pool and you cannot sign him back until the offseason.
          </p>
          <div className="flex gap-1.5">
            <button
              onClick={() => doRelease(p.id)}
              className="flex-1 rounded-lg bg-destructive px-2 py-1 text-[10px] font-bold text-destructive-foreground hover:opacity-90"
            >
              Cut him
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
  };

  /* Round 1307: what the page shows while a game is watched is the league
     BEFORE the press (see `held`): the week, his record, the owner's pace,
     the matchup and the Play label. Otherwise it is the league as it is. */
  const seen = hold ?? league;
  const seenMy = seen.teams[myTeam] ?? my;
  const seenGame = hold ? hold.schedule[hold.week - 1]?.find(g => g.home === myTeam || g.away === myTeam) : myGameThisWeek;
  const twoTeSkill = tab === 'week' && seenGame && !seenGame.winner ? twoTightEndSkill(seenMy) : null;
  const twoTePlanned = seenGame?.personnel?.team === myTeam;
  /* Round 1309, the fix pass: the owner's trust and the press room as they stood before a watched playoff press (see `heldRoom`) */
  const seenTrust = roomHeld ? roomHeld.trust : trust;
  const seenPresser = roomHeld ? roomHeld.presser : presser;
  /* his seed today as the engine itself would seed the conference (division winners first, then three wild cards) */
  const seedsNow = conferenceSeeds(league.teams, conf);
  /* Round 1309: the playoffs on the week box. The bracket as it is SEEN (while
     he watches, as it stood before the press: Round 1307's rule for every
     reader), the round to play next, and his tie in it when he has one (named
     by the bracket data's own round: "AFC Wild Card"; null when he has the bye
     or is out). */
  const seenPlayoffs = hold ? heldBracket : playoffs;
  const bracketFormat = seenPlayoffs ? NFL_POSTSEASON.formatFor(league.season) : null;
  const bracketOpen = !!seenPlayoffs && seen.week > REGULAR_WEEKS;
  const roundNow = ((): { round: string | null; mine: boolean } => {
    const fmt = bracketFormat;
    const w = fmt && seenPlayoffs ? bracketWeek(fmt, seenPlayoffs) : null;
    const pairs = fmt && seenPlayoffs && w !== null ? bracketPairings(fmt, seenPlayoffs, w) : null;
    const his = pairs ? pairs.find(p => p.homeId === myTeam || p.awayId === myTeam) ?? null : null;
    return { round: his && fmt ? fmt.ties.find(x => x.id === his.id)?.round ?? null : null, mine: !!his };
  })();
  /* the row of the back chip (under the box from sm up, above it under sm): drawn for the whole bracket, and through the watch of the press that
     opened it, so the box never moves when its face changes or a watch ends */
  const bracketRow = bracketOpen || (!!playoffs && league.week > REGULAR_WEEKS);
  /* his game of a tie, as its place in the log (-1: none): the game told under the tie's round between its two clubs */
  const tieGameAt = (tieId: string): number => {
    const tie = bracketFormat?.ties.find(x => x.id === tieId);
    const p = seenPlayoffs?.played.find(x => x.id === tieId);
    const games = gameLogLive.current?.games ?? [];
    return tie && p ? games.findIndex(g => g.where === tie.round && (g.home === p.home || g.away === p.home) && (g.home === p.away || g.away === p.away)) : -1;
  };
  const openAt = bracketOpen && !hold && boxGame !== null && boxGame !== 'last' ? tieGameAt(boxGame) : -1;
  /* the tile in the bracket is handed the log up to the game that is open, so it opens on that game */
  const logOpen = gameLogLive.current && openAt >= 0 ? { ...gameLogLive.current, games: gameLogLive.current.games.slice(0, openAt + 1) } : null;
  const gameLogNow = logOpen ?? gameLogLive.current;
  /* the box's face: in the bracket, the bracket, unless a game of his is open or being watched */
  const bracketFace = bracketOpen && !hold && (boxGame === null || (boxGame !== 'last' && openAt < 0));
  /* The row of the back chip, drawn for the whole bracket. From sm up it sits under the box and carries the reveal's
     edge (the fix pass: on the box's own edge the chip sat under the fold at 1280). Under sm (the closing check of
     Round 1309) it sits ABOVE the box, between the press row and the reveal's wrapper, which still starts at the box:
     under the box the chip was under the fold after a first press at 390 by 844 (984 to 1028), and above it the chip
     is on the screen whenever the press buttons are. Which of the two is the width the page loaded at, as the
     reveal's element is, so a window resized across sm moves nothing. */
  const bracketBackRow = bracketRow ? (
    <div className="relative flex h-11 items-center justify-start" data-bracket-row>
      {wideAtLoad && <div ref={revealRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px" data-reveal-edge />}
      {bracketFace ? null : (
        <button
          type="button"
          onClick={() => setBoxGame(null)}
          disabled={!!hold}
          data-bracket-back
          className="inline-flex h-11 items-center gap-1 rounded-full border border-border bg-background px-4 text-xs font-bold text-foreground hover:border-primary disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> The bracket
        </button>
      )}
    </div>
  ) : null;
  /* the presses that open the bracket or play in it: the box then shows his game when the press logged one (a Watch
     runs it on the clock) and the bracket when it logged none (his bye, or he is out) */
  const pressPlayoffs = (asked: 'bracket' | 'round' | 'rest', watch: boolean) => {
    const before = gameLogLive.current?.games.length ?? 0;
    if (watch) { setHeld(league); setHeldBracket(playoffs); setHeldRoom({ from: league, trust, presser, won: wonTitleNow }); }
    ask.current = asked;
    playWeek();
    setBoxGame((gameLogLive.current?.games.length ?? 0) > before ? 'last' : null);
  };

  return (
    <div className="space-y-4">
      {saveNotice}
      <CelebrationStyles />
      {/* Round 1550: the last week's buttons wait for the career kit; a fetch that failed says so here and asks again */}
      {kitFailed && closeWaits && <GmCareerKitHolding failed onRetry={retryKit} minHeight={0} />}
      {/* status bar */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="rounded-full px-3 py-1 font-bold" style={{ background: t.color, color: '#fff' }}>{label(myTeam)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground" data-week-chip>{seen.season} · {seen.week > REGULAR_WEEKS ? 'Playoffs' : `Week ${seen.week}/${REGULAR_WEEKS}`}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground" data-record-chip>Record <b className="text-foreground">{seenMy.wins}-{seenMy.losses}</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Strength <b className="text-primary">{strength}</b></span>
        <span className={cn('rounded-full border border-border bg-card px-3 py-1', room < 5 ? 'text-destructive' : 'text-muted-foreground')}>
          Cap room <b>${room}M</b>
        </span>
      </div>

      {/* Round 180: the owner card, always visible on the hub. */}
      {mandate && (
        <OwnerMandateCard
          mandate={mandate}
          trust={seenTrust}
          pace={seen.week > 1 && seen.week <= REGULAR_WEEKS
            ? mandatePace(mandate, seenMy.wins, (seen.week - 1) / REGULAR_WEEKS, conferenceSeeds(seen.teams, conferenceOf(myTeam)).includes(myTeam))
            : null}
        />
      )}

      {/* Round 192: the introduction presser waits on the hub until answered. */}
      {seenPresser && <GmPressCard presser={seenPresser} onAnswer={answerPress} shut={!!roomHeld} />}

      {/* Round 204: boxes, not pills. Each one already tells you the thing
          you used to have to tap to find out. */}
      {tab === null
        ? !deskPanelOpen && <FoHubTiles tiles={tiles} onOpen={openPanel} />
        : <FoPanelHeader title={panelTitle} onBack={() => setTab(null)} />}
      {tab === null && hubDesk && (careerBoxOpen && !kit
        /* Round 1550: a career box opened before the kit is here: the box's own header and the holding box, the shape
           the mount draws for a screen still loading, until it arrives (useGmCareerKit asks for it) */
        ? (
          <div data-gm-desk="panel" data-gm-panel={gmPanelFor(GM_CAREER_PANELS, gmOpen)?.key} className="space-y-3">
            <FoPanelHeader title={gmPanelFor(GM_CAREER_PANELS, gmOpen)?.title ?? ''} onBack={() => openDesk(null)} />
            <GmCareerKitHolding failed={kitFailed} onRetry={retryKit} minHeight={gmCareerFloor(gmOpen)} />
          </div>
        )
        : (
          <GmDeskMount sport="nfl" desk={gm ?? readGmDesk(undefined)} facts={hubDesk} panels={NFL_HUB_PANELS}
            open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        ))}

      {newsFeed.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
          {feedRows(newsFeed.slice(0, 5), `${league.season}:w${league.week}`)}
        </div>
      )}

      {tab === 'team' && league.lastFullDraft && <NflFullDraftResults key={league.lastFullDraft.season} room={league.lastFullDraft} teamName={label} openingRights={league.openingDraftRights} />}
      {tab === 'team' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">
            {/* Round 418: show the number that actually drives the sim. It
                used to read team.defense, which stopped meaning anything the
                moment strength started reading the defenders themselves, and
                a number on screen that changes nothing is worse than none. */}
            Defense <b className="text-primary">{Math.round(defenceRating(my))}</b> · cap ${capUsed(my)}M of ${league.cap}M
            {dead > 0 && <> · dead money <b className="text-destructive">${dead}M</b></>}
          </p>
          <p className="mb-2 text-center text-[10px] text-muted-foreground">{capNote()}</p>
          {depthView === null && rosterGroup === null && (
            <details className="mb-2 rounded-xl border border-border/60 bg-background px-3 py-2 text-xs">
              <summary className="cursor-pointer font-semibold">Rating changes</summary>
              <p className="mt-1 text-muted-foreground">Ratings can rise or fall by 1 OVR after regular-season weeks. Players carry their ratings into next season.</p>
              {league.ratingReview?.team === myTeam && (
                <>
                  <p className="mt-2 font-semibold">Week {league.ratingReview.week} review</p>
                  {league.ratingReview.changes.length === 0 ? <p className="text-muted-foreground">No rating changes this week.</p> : <ul aria-label="Recent rating changes" className="mt-1 divide-y divide-border">
                    {league.ratingReview.changes.map(([name, delta], index) => (
                      <li key={`${name}-${index}`} className="flex justify-between gap-2 py-1">
                        <span className="min-w-0 break-words">{name}</span>
                        <span className={cn('shrink-0 font-semibold', delta > 0 ? 'text-emerald-500' : 'text-destructive')}>{delta > 0 ? '+' : ''}{delta} OVR</span>
                      </li>
                    ))}
                  </ul>}
                </>
              )}
            </details>
          )}
          {/* Round 723: the depth chart, small tiles and a back button at each level. */}
          {depthView === null && (
            <div className="mb-2 text-center">
              <button
                data-depth-open
                onClick={() => { setDepthView('groups'); setDepthPick(null); setCutArmed(null); }}
                className="rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-[11px] font-bold text-foreground hover:border-gold"
              >
                📋 Depth chart
              </button>
            </div>
          )}
          {depthView === 'groups' && (
            <div data-depth-chart className="space-y-2">
              <div className="flex items-center gap-2">
                <button onClick={() => setDepthView(null)} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-foreground">
                  <ChevronLeft className="h-3.5 w-3.5" /> Roster
                </button>
                <span className="font-display text-sm font-bold text-foreground">Depth chart</span>
              </div>
              <p className="text-center text-[10px] text-muted-foreground">
                The sim reads who starts off this chart. Tap a group to reorder it. Injured men are skipped and the next man steps up.
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {DEPTH_GROUPS.map(pos => {
                  const men = chart[pos];
                  const n = men.filter(p => starters.has(p.id)).length;
                  return (
                    <button
                      key={pos}
                      data-depth-group={pos}
                      onClick={() => { setDepthView(pos); setDepthPick(null); }}
                      className="rounded-lg border border-border/60 bg-background px-2 py-1.5 text-left hover:border-primary/60"
                    >
                      <span className="block text-xs font-bold text-foreground">
                        {pos} <span className="font-normal text-muted-foreground">· {n} start{n === 1 ? 's' : ''}</span>
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {men.length === 0
                          ? 'Nobody'
                          : n > 0
                            ? men.filter(p => starters.has(p.id)).map(p => p.name).join(', ')
                            : men[0].out > 0 ? `${men[0].name} is out` : `${men[0].name}, not starting`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {depthView !== null && depthView !== 'groups' && (() => {
            const pos = depthView;
            const men = chart[pos];
            const n = men.filter(p => starters.has(p.id)).length;
            return (
              <div data-depth-group-open={pos} className="space-y-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => { setDepthView('groups'); setDepthPick(null); }} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-foreground">
                    <ChevronLeft className="h-3.5 w-3.5" /> Groups
                  </button>
                  <span className="font-display text-sm font-bold text-foreground">{pos} depth</span>
                </div>
                <p className="text-center text-[10px] text-muted-foreground">
                  Tap a man, then tap the one to swap him with. {n === 0 ? 'Nobody in this group starts as the roster stands.' : `The first ${n} start${n === 1 ? 's' : ''}.`}{' '}
                  {hasSavedDepth(my, pos) ? (
                    <span data-depth-custom>
                      This is your order, and anyone new slots in by his rating.{' '}
                      <button data-depth-reset onClick={() => sortDepth(pos)} className="font-bold text-primary hover:underline">Sort by rating</button>
                    </span>
                  ) : 'Sorted by rating until you swap someone.'}
                </p>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {men.map((p, i) => (
                    <button
                      key={p.id}
                      data-depth-row={p.id}
                      onClick={() => tapDepth(pos, p.id)}
                      className={cn(
                        'flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs',
                        depthPick === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background hover:border-primary/60',
                      )}
                    >
                      <span className="min-w-0">
                        <span className={cn('block truncate font-bold', p.out > 0 ? 'text-destructive' : 'text-foreground')}>
                          {i + 1}. {p.name}{p.out > 0 ? (league.week > REGULAR_WEEKS ? ' (out for the playoffs)' : ` (out ${p.out}w)`) : ''}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">{p.age}y · ${p.salary}M</span>
                      </span>
                      <span className="ml-2 flex shrink-0 items-center gap-1.5">
                        {starters.has(p.id) && <span data-depth-starter className="rounded-full bg-gold/20 px-2 py-0.5 text-[9px] font-bold text-foreground">starts</span>}
                        <b className="text-primary">{p.ovr}{draftMark(p)}</b>
                      </span>
                    </button>
                  ))}
                </div>
                {draftLegend(men)}
              </div>
            );
          })()}
          {cutBlock && depthView === null && <p data-cut-block className="mb-2 text-center text-[10px] text-destructive">{cutBlock}</p>}
          {overLimit > 0 && depthView === null && (
            <p data-over-limit className="mb-2 text-center text-[10px] text-destructive">
              {overLimit} over the limit of {DEEP_ROSTER_MAX}. Cut {overLimit === 1 ? 'one man' : `${overLimit} men`} before {league.week > REGULAR_WEEKS ? 'the next round' : `Week ${league.week}`}.
            </p>
          )}
          {depthView === null && !deep && <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...activeRoster].sort((a, b) => b.ovr - a.ovr).map(rosterRow)}
          </div>}
          {/* Round 828: a full roster opens on one tile per group and one for the practice squad. */}
          {depthView === null && deep && rosterGroup === null && (
            <div data-roster-groups className="space-y-2">
              <p className="text-center text-[10px] text-muted-foreground">
                {activeRoster.length} of {DEEP_ROSTER_MAX} on the roster{fullBlock ? ', so signing anybody means a cut first' : ''}.
                {injured.length > 0 && ` ${injured.length} on injured reserve still count against the cap.`} Tap a group to see its men.
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {DEPTH_GROUPS.map(pos => {
                  const men = activeRoster.filter(p => p.pos === pos);
                  const hurt = men.filter(p => p.out > 0).length;
                  const top = chart[pos][0];
                  return (
                    <button
                      key={pos}
                      data-roster-group={pos}
                      onClick={() => { setRosterGroup(pos); setCutArmed(null); }}
                      className="rounded-lg border border-border/60 bg-background px-2 py-1.5 text-left hover:border-primary/60"
                    >
                      <span className="block text-xs font-bold text-foreground">
                        {pos} <span className="font-normal text-muted-foreground">· {men.length}{hurt > 0 ? `, ${hurt} out` : ''}</span>
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground">{top ? <>{top.name} {top.ovr}{draftMark(top)}</> : 'Nobody'}</span>
                    </button>
                  );
                })}
                <button
                  data-roster-group="practice"
                  onClick={() => { setRosterGroup('practice'); setCutArmed(null); }}
                  className="rounded-lg border border-gold/40 bg-background px-2 py-1.5 text-left hover:border-gold"
                >
                  <span className="block text-xs font-bold text-foreground">Practice squad <span className="font-normal text-muted-foreground">· {practice.length}</span></span>
                  <span className="block truncate text-[10px] text-muted-foreground">{pendingElevations.length ? `${pendingElevations.length} elevated for Week ${league.week}` : 'Elevations and permanent call-ups'}</span>
                </button>
                {injured.length > 0 && <button
                  type="button"
                  data-roster-group="reserve"
                  onClick={() => { setRosterGroup('reserve'); setCutArmed(null); }}
                  className="min-h-11 rounded-lg border border-border bg-background px-2 py-1.5 text-left hover:border-primary/60"
                >
                  <span className="block text-xs font-bold text-foreground">Injured reserve <span className="font-normal text-muted-foreground">· {injured.length}</span></span>
                  <span className="block text-[10px] text-muted-foreground">Eligibility and activation</span>
                </button>}
              </div>
            </div>
          )}
          {depthView === null && deep && rosterGroup !== null && (
            <div data-roster-group-open={rosterGroup} className="space-y-2">
              <div className="flex items-center gap-2">
                <button onClick={() => { setRosterGroup(null); setCutArmed(null); }} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-foreground">
                  <ChevronLeft className="h-3.5 w-3.5" /> Groups
                </button>
                <span className="font-display text-sm font-bold text-foreground">
                  {rosterGroup === 'practice' ? `Practice squad, ${practice.length}`
                    : rosterGroup === 'reserve' ? 'Injured reserve'
                    : `${rosterGroup}, ${activeRoster.filter(p => p.pos === rosterGroup).length} men`}
                </span>
              </div>
              {rosterGroup === 'reserve' ? (
                <section aria-label="Injured reserve" className="space-y-2 text-xs">
                  <p className="text-muted-foreground">
                    Activate a player after {NFL_IR_MIN_GAMES} missed team games when he is medically cleared and you have an active spot.
                    Each player can return {NFL_IR_PLAYER_RETURNS} times in a regular season.
                  </p>
                  <p className="font-semibold">{my.injuredReserve?.filter(entry => entry.returnedWeek !== undefined).length ?? 0} of {NFL_IR_TEAM_RETURNS} team returns used</p>
                  {injured.length === 0 && <p className="text-muted-foreground">No players on injured reserve.</p>}
                  {injured.map(({ player, entry }) => {
                    const refusal = injuredReserveActivationRefusal(league, my, player.id);
                    const games = injuredReserveMissedGames(league, myTeam, entry);
                    return (
                      <div key={player.id} className="space-y-1 rounded-lg border border-border bg-background p-2.5">
                        <p className="break-words font-bold">{player.name}</p>
                        <p className="text-muted-foreground">{player.pos} · ${player.salary}M on the cap · Placed Week {entry.placedWeek}</p>
                        <p className="text-muted-foreground">
                          {Math.min(games, NFL_IR_MIN_GAMES)} of {NFL_IR_MIN_GAMES} team games missed · {player.out > 0 ? `Out ${player.out}w` : 'Medically cleared'}
                        </p>
                        <p className="text-muted-foreground">{nflInjuredReserveReturns(league, player.id)} of {NFL_IR_PLAYER_RETURNS} player returns used</p>
                        {refusal && <p className="text-muted-foreground">{refusal}</p>}
                        <button type="button" disabled={saveWriteFailed || !!refusal} onClick={() => doInjuredReserve(player, true)}
                          className="min-h-11 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-40">
                          Activate {player.name}
                        </button>
                      </div>
                    );
                  })}
                </section>
              ) : rosterGroup === 'practice' ? (
                <>
                  <p className="text-center text-[10px] text-muted-foreground">
                    Elevate up to {NFL_ELEVATIONS_PER_GAME} players for a regular-season game. Each returns to practice afterward. A player can be elevated {NFL_ELEVATIONS_PER_PLAYER} times per season.
                    The game charges one week's share of his fictional salary against this season's cap. A permanent call-up needs a spot on the {DEEP_ROSTER_MAX} and room for his full salary.
                  </p>
                  {paidElevations.length > 0 && <p className="text-center text-[10px] text-muted-foreground">Elevation pay this season: ${paidForElevations}M toward the cap.</p>}
                  {fullBlock && <p data-practice-full className="text-center text-[10px] text-destructive">{fullBlock}</p>}
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {practice.length === 0 && <p className="text-center text-[10px] text-muted-foreground">Nobody left on the practice squad.</p>}
                    {[...practice].sort((a, b) => b.ovr - a.ovr).map(p => {
                      const refusal = practicePromotionRefusal(my, p.id, league.cap);
                      const pending = pendingElevations.find(entry => entry.playerId === p.id);
                      const prior = paidElevations.filter(entry => entry.playerId === p.id);
                      const last = prior[prior.length - 1];
                      const elevationRefusal = pending || !canScheduleElevation ? null : practiceElevationRefusal(league, my, p);
                      const weeklyCost = Number.isFinite(p.salary) && p.salary >= 0 ? practiceElevationCost(p) : null;
                      return (
                      <div key={p.id} data-practice-row={p.id} className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-foreground">{p.name}</span>
                            <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · {Number.isFinite(p.salary) && p.salary >= 0 ? `$${p.salary}M` : 'Salary unavailable'}{noTape(p)}</span>
                          </span>
                          <b className="text-primary">{p.ovr}{draftMark(p)}</b>
                        </div>
                        <p className="mt-1 text-[10px] text-muted-foreground" data-elevation-state>
                          {pending ? `Elevated for Week ${pending.week} · $${pending.amount}M reserved` : last ? `Returned after Week ${last.week} · ${prior.length}/${NFL_ELEVATIONS_PER_PLAYER} used` : `0/${NFL_ELEVATIONS_PER_PLAYER} elevations used`}
                        </p>
                        {!pending && canScheduleElevation && weeklyCost !== null && <p className="text-[10px] text-muted-foreground">One-week pay: ${weeklyCost}M</p>}
                        {elevationRefusal && <span className="block text-[10px] text-muted-foreground">{elevationRefusal}</span>}
                        {refusal && !fullBlock && <span data-practice-refusal className="block text-[10px] text-destructive">{refusal}</span>}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {canScheduleElevation && <button
                            onClick={() => doElevate(p.id, !pending)}
                            disabled={!!elevationRefusal}
                            className="min-h-11 rounded-full border border-primary px-2.5 py-0.5 text-[10px] font-bold text-primary disabled:opacity-40"
                          >
                            {pending ? 'Cancel elevation' : `Elevate for Week ${league.week}`}
                          </button>}
                          <button
                            onClick={() => doPromote(p.id)}
                            disabled={!!refusal}
                            title={refusal ?? `Call ${p.name} up to the roster at $${p.salary}M`}
                            className="min-h-11 min-w-11 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40"
                          >
                            Call up
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {activeRoster.filter(p => p.pos === rosterGroup).sort((a, b) => b.ovr - a.ovr).map(rosterRow)}
                </div>
              )}
            </div>
          )}
          {depthView === null && rosterGroup !== 'reserve' && draftLegend(rosterGroup === 'practice' ? practice : activeRoster)}
        </div>
      )}

      {tab === 'market' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">Free agents (cap room ${room}M). Cut players land here too, but a man you cut waits until next season.</p>
          {fullBlock && <p data-market-full className="mb-2 text-center text-[10px] text-destructive">{fullBlock}</p>}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...league.freeAgents].sort((a, b) => b.ovr - a.ovr).map(p => {
              /* Round 631: the engine's own refusal, so the button is never
                 live when pressing it would do nothing. */
              const refusal = signRefusal(my, p.id);
              return (
              <div key={p.id} data-fa-row={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="block truncate font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · wants ${p.salary}M</span>
                  {refusal && <span className="block text-[10px] text-destructive">{refusal}</span>}
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}{draftMark(p)}</b>
                  <button
                    onClick={() => doSign(p.id)}
                    disabled={p.salary > room || !!refusal || !!fullBlock}
                    title={refusal ?? undefined}
                    className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40"
                  >
                    Sign
                  </button>
                </span>
              </div>
              );
            })}
          </div>
          {draftLegend([...league.freeAgents].sort((a, b) => b.ovr - a.ovr))}
        </div>
      )}

      {tab === 'trade' && (
        <div className="rounded-2xl border border-border bg-card p-3 space-y-2">
          {/* Round 1019: with the desk on, the deadline shuts this screen too, and a deal leaves dead money behind. */}
          {gm && nflDeadlineRefusal(league) && <p data-nfl-deadline className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-center text-xs font-semibold">🔒 {nflDeadlineRefusal(league)}</p>}
          {gm && !nflDeadlineRefusal(league) && <p data-nfl-deadline className="text-center text-[11px] text-muted-foreground">Trade deadline: the break after Week {nflTradeWindow(league).deadlineAfter} is the last chance, and deals shut once Week {nflTradeWindow(league).deadlineAfter + 1} is played. Packages with picks are on the Trade desk box.</p>}
          {gm && myTradePiece && (() => {
            const p = activeRoster.find(x => x.id === myTradePiece);
            const dead = p ? nflTradeDeadMoney(p) : 0;
            return p ? <p data-nfl-trade-dead className="text-center text-[11px] text-muted-foreground">Trading {p.name} leaves {dead > 0 ? `$${dead}M of dead money on your cap this season` : 'no dead money behind because his guaranteed salary moves with him'}.</p> : null;
          })()}
          {/* Round 82: Trade Finder, shop a player and let the league bid */}
          <div className="rounded-xl border border-gold/30 bg-gold/5 p-2.5 space-y-2">
            <p className="text-center text-[11px] font-bold text-foreground">🔍 Trade Finder</p>
            <p className="text-center text-[10px] text-muted-foreground">Pick one of your players and shop him. Only deals the AI genuinely accepts show up, cap checked.</p>
            {tradeChips}
            <div className="grid grid-cols-2 gap-1">
              {tradeFilter(my).sort((a, b) => b.ovr - a.ovr).map(p => (
                <button key={p.id} onClick={() => selectTradePlayer(p.id)} className={cn('flex items-center justify-between rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                  <span className="truncate text-foreground">{p.name} ({p.pos})</span><b className="text-primary">{p.ovr}{draftMark(p)}</b>
                </button>
              ))}
            </div>
            {draftLegend(tradeFilter(my))}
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
                  <span className="block truncate text-foreground"><b>{o.teamId}</b> offer: {o.playerName} ({o.playerPos}) <b className="text-primary">{o.playerOvr}{draftMark(league.teams[o.teamId]?.players.find(p => p.id === o.playerId))}</b></span>
                  {o.sweeten && pickLabel(modernQuickPick(league)) && <span className="block text-[10px]">You send {pickLabel(modernQuickPick(league))}</span>}
                  <TradeFinderOfferDetails offer={o} outgoingSalary={my.players.find(p => p.id === myTradePiece)?.salary ?? o.playerSalary} />
                </span>
                <button onClick={() => acceptShopOffer(o)} className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[9px] font-bold text-primary-foreground">Accept</button>
              </div>
            ))}
          </div>
          <p className="text-center text-[10px] font-bold uppercase text-muted-foreground pt-1">Or build your own deal</p>
          <div className="flex flex-wrap items-center justify-center gap-1">
            {FO_TEAMS.filter(x => x.abbr !== myTeam).map(x => (
              <button
                key={x.abbr}
                onClick={() => setTradePartner(x.abbr)}
                className={cn(
                  'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                  tradePartner === x.abbr ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {x.abbr}
              </button>
            ))}
          </div>
          {/* Round 190: an open call takes over the desk until it ends. */}
          {talks && (() => {
            const mine = activeRoster.find(p => p.id === talks.myPieceId);
            return mine ? (
              <TradeTalksCard
                talks={talks.state}
                partnerLabel={label(talks.partner)}
                mine={mine}
                outgoingPick={pickLabel(modernQuickPick(league))}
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
                <div className="space-y-1">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You send</p>
                  {tradeFilter(my).sort((a, b) => b.ovr - a.ovr).map(p => (
                    <button
                      key={p.id}
                      onClick={() => selectTradePlayer(p.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px]',
                        myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background',
                      )}
                    >
                      <span className="truncate text-foreground">{p.name} ({p.pos})</span><b className="text-primary">{p.ovr}{draftMark(p)}</b>
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You get ({tradePartner})</p>
                  {tradeFilter(league.teams[tradePartner]).sort((a, b) => b.ovr - a.ovr).map(p => {
                    /* Round 631: the trade paths refuse a man you cut this season, so the screen says so. */
                    const back = tradeRefusal(my, p.id);
                    return (
                    <div key={p.id} data-trade-row={p.id} className="flex items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1 text-[11px]">
                      <span className="min-w-0">
                        <span className="block truncate text-foreground">{p.name} ({p.pos}) <b className="text-primary">{p.ovr}{draftMark(p)}</b></span>
                        {back && <span className="block text-[9px] text-destructive">{back}</span>}
                      </span>
                      <button onClick={() => openTradeTalks(p.id)} disabled={!myTradePiece || !!back} title={back ?? undefined} className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-bold text-primary-foreground disabled:opacity-40">Open talks</button>
                    </div>
                    );
                  })}
                </div>
              </div>
              {draftLegend([...tradeFilter(my), ...tradeFilter(league.teams[tradePartner])])}
            </>
          )}
        </div>
      )}

      {tab === 'week' && (
        <div className="relative rounded-2xl border border-gold/40 bg-card p-4 text-center space-y-3" data-week-box>
          {/* Round 1309: in the playoffs the line names his round, or says he has none */}
          {bracketOpen ? (
            <p className="text-sm text-foreground" data-week-matchup>
              {roundNow.round ? `Your game: the ${roundNow.round}.` : 'No game for you this round. The playoffs play on.'}
            </p>
          ) : seenGame ? (
            <p className="text-sm text-foreground" data-week-matchup>
              Week {seen.week}: <b>{label(seenGame.away)}</b> at <b>{label(seenGame.home)}</b>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Bye week for you. The league plays on.</p>
          )}
          {overLimit > 0 && (
            <p data-over-limit className="text-xs text-destructive">
              {overLimitLine(activeRoster.length, overLimit, 'before you play')}
            </p>
          )}
          {!hold && !bracketOpen && seenGame && !seenGame.winner && seenMy.rosterDepth === 2 && (
            <label className="block text-left text-xs font-semibold">
              Offensive personnel this week
              <select className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
                disabled={closeWaits || saveWriteFailed} value={twoTePlanned ? 'two-te' : 'usual'}
                onChange={event => {
                  const choice = event.target.value;
                  if (choice !== 'two-te' && choice !== 'usual') return;
                  const next: LeagueState = JSON.parse(JSON.stringify(league));
                  if (!setTwoTightEndPlan(next, myTeam, choice === 'two-te')) return;
                  setLeague(next);
                  persist({}, next, myTeam);
                }}>
                <option value="usual">Usual lineup</option>
                <option value="two-te">Two tight ends</option>
              </select>
              <span className="mt-1 block font-normal text-muted-foreground">One back, two receivers and two tight ends share the five skill spots. Extra blocking helps against sacks, but the personnel change can lower the offense.</span>
              {twoTePlanned && <span className="mt-1 block font-normal" data-two-te-preview>
                {twoTeSkill ? <>{twoTeSkill.map(player => player.name).join(', ')}. Current strength {teamStrength(seenMy, twoTeSkill).toFixed(1)} vs {teamStrength(seenMy).toFixed(1)} usual.</>
                  : 'Two tight ends need one healthy back, two receivers and two tight ends. The usual lineup fills in if you are short at kickoff.'}
              </span>}
            </label>
          )}
          {!hold && pendingElevations.length > 0 && (
            <p className="text-xs text-muted-foreground" data-week-elevations>
              Week {league.week} elevations: {pendingElevations.map(entry => entry.name).join(', ')}. They return to practice after the game.
            </p>
          )}
          {/* Round 1307: Play plays the week exactly as it always did. Watch is
              the same press, with his game then run on the clock in the tile
              below; the final week has none, because its press goes to the
              recap. Both are shut while a game is being watched. ONE LAYOUT A
              WIDTH: stacked on a phone and side by side from sm up, never
              "whichever fits". Left to wrap, "Week 1" shared a row at 390 and
              "Week 2" did not, so the box grew a button row at the first
              press of a season and the tile moved as its result arrived. */}
          {/* Round 1309: Week 17 has "Play Week 17" first (it plays the week
              and opens the bracket), "Watch Week 17" (the same press, his game
              on the clock) and the old button last, in outline, word for word
              and playing what it always played. In the playoffs: the round (his
              tie's name when he plays in it), "Watch your game" when he plays
              in it, and the rest. Every button says what it asks of playWeek.
              The two rows of three are stacked under sm and three a row from
              sm up, at one height (PRESS_THREE). */}
          {bracketOpen ? (
            <div className={cn('grid grid-cols-1 gap-2', roundNow.mine ? 'sm:grid-cols-3' : 'sm:grid-cols-2')} data-press-row>
              <button
                onClick={() => pressPlayoffs('round', false)}
                disabled={overLimit > 0 || !!hold || closeWaits}
                data-press="round"
                className={cn(PRESS_THREE, 'bg-primary text-primary-foreground hover:opacity-90')}
              >
                <ShieldHalf className="h-4 w-4 shrink-0" /> {roundNow.round ? `Play the ${roundNow.round}` : 'Play the next round'}
              </button>
              {roundNow.mine && (
                <button
                  onClick={() => pressPlayoffs('round', true)}
                  disabled={overLimit > 0 || !!hold || closeWaits}
                  data-watch-round
                  className={cn(PRESS_THREE, 'border border-primary text-primary hover:bg-primary/10')}
                >
                  Watch your game
                </button>
              )}
              <button
                onClick={() => pressPlayoffs('rest', false)}
                disabled={overLimit > 0 || !!hold || closeWaits}
                data-press="rest"
                className={cn(PRESS_THREE, 'border border-border text-foreground hover:bg-muted/40')}
              >
                Sim the rest of the playoffs
              </button>
            </div>
          ) : seen.week >= REGULAR_WEEKS ? (
            <div className={cn('grid grid-cols-1 gap-2', seenGame ? 'sm:grid-cols-3' : 'sm:grid-cols-2')} data-press-row>
              <button
                onClick={() => pressPlayoffs('bracket', false)}
                disabled={overLimit > 0 || !!hold || closeWaits}
                data-press="week"
                className={cn(PRESS_THREE, 'bg-primary text-primary-foreground hover:opacity-90')}
              >
                <ShieldHalf className="h-4 w-4 shrink-0" /> {`Play Week ${seen.week}`}
              </button>
              {seenGame && (
                <button
                  onClick={() => pressPlayoffs('bracket', true)}
                  disabled={overLimit > 0 || !!hold || closeWaits}
                  data-watch-week
                  className={cn(PRESS_THREE, 'border border-primary text-primary hover:bg-primary/10')}
                >
                  Watch Week {seen.week}
                </button>
              )}
              <button
                onClick={() => { ask.current = 'week'; playWeek(); }}
                disabled={overLimit > 0 || !!hold || closeWaits}
                data-press="old"
                className={cn(PRESS_THREE, 'border border-border text-foreground hover:bg-muted/40')}
              >
                Play the final week + playoffs
              </button>
            </div>
          ) : (
          <div className="flex flex-col items-center justify-center gap-2 sm:flex-row" data-press-row>
            <button
              onClick={() => { ask.current = 'week'; playWeek(); }}
              disabled={overLimit > 0 || !!hold || closeWaits}
              data-press="week"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
            >
              <ShieldHalf className="h-4 w-4" /> {`Play Week ${seen.week}`}
            </button>
            {seenGame && (
              <button
                onClick={() => { ask.current = 'week'; setHeld(league); playWeek(); }}
                disabled={overLimit > 0 || !!hold || closeWaits}
                data-watch-week
                className="inline-flex min-h-[44px] items-center rounded-full border border-primary px-6 py-2.5 text-sm font-bold text-primary hover:bg-primary/10 disabled:opacity-40"
              >
                Watch Week {seen.week}
              </button>
            )}
          </div>
          )}
          {!wideAtLoad && bracketBackRow}
          <div ref={wideAtLoad ? undefined : revealRef} className="space-y-3">
            {/* the board owns the tile's box: the same height while the card loads, on every face and after every press */}
            {/* Round 1309: ONE BOX, TWO FACES. In the playoffs the box shows the bracket, or his game on the tile when a
                press logged one or he opened one ("Your game"); the row of the back chip is under it from sm up, above it under sm. */}
            <div className={cn(GM_GAME_DAY_BOX, 'overflow-hidden rounded-xl border border-border bg-background p-2')} data-gameday-box data-box-face={bracketFace ? 'bracket' : 'game'}>
              {/* from sm up, the reveal's element: the box's bottom edge, inside its border (laid ON the border it made the box scroll a pixel inside itself), with a one pixel scroll margin for the border (see the reveal) */}
              {wideAtLoad && !bracketRow && <div ref={revealRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px scroll-mb-px" data-reveal-edge />}
              {bracketFace && seenPlayoffs && bracketFormat ? (
                <NflBracket
                  format={bracketFormat}
                  save={seenPlayoffs}
                  my={myTeam}
                  name={nickname}
                  onOpenGame={tieId => setBoxGame(tieId)}
                  helpHost={helpHost}
                />
              ) : (
              <NflGameDay
                key={`${league.season}:${gameLogNow?.games.length ?? 0}`}
                log={gameLogNow?.games ?? []}
                my={myTeam}
                name={nickname}
                short={id => id}
                next={hubFacts.nextOpponent}
                mode={hold ? 'watch' : 'result'}
                onWatched={() => setHeld(null)}
                standing={bracketRow ? null : { table: conf, seed: seedsNow.includes(myTeam) ? seedsNow.indexOf(myTeam) + 1 : null, seeds: seedsNow.length }}
                helpHost={helpHost}
                /* Round 1542: who scored, read from the CURRENT league (a held league would not yet hold the game being
                   watched, and the card draws nothing of a result while the clock runs) */
                credits={key => nflPlaysFor(league, key)}
              />
              )}
            </div>
            {wideAtLoad && bracketBackRow}
          {!hold && <NflWeekResults league={league} team={myTeam} compact={bracketRow} />}
          </div>
          <div ref={setHelpHost} style={{ margin: 0 }} data-gameday-help-host />
        </div>
      )}

      {tab === 'standings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          {/* Round 1542: two small tiles, so the season in numbers is a face of the box and never stacked under the table */}
          <div className="mb-3 grid grid-cols-2 gap-2" role="tablist" data-standings-faces>
            {([['table', 'Table'], ['season', 'This season']] as const).map(([face, text]) => (
              <button
                key={face}
                role="tab"
                aria-selected={standingsFace === face}
                onClick={() => setStandingsFace(face)}
                className={cn('min-h-[44px] rounded-xl border px-3 text-sm font-bold', standingsFace === face ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
              >
                {text}
              </button>
            ))}
          </div>
          {standingsFace === 'season' ? (
            <NflSeasonCard league={league} myTeam={myTeam} label={label} mode="live" />
          ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {['AFC East', 'AFC North', 'AFC South', 'AFC West', 'NFC East', 'NFC North', 'NFC South', 'NFC West'].map(div => (
              <div key={div}>
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{div}</p>
                {standings(league.teams).filter(x => divisionOf(x.abbr) === div).map(x => (
                  <div key={x.abbr} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', x.abbr === myTeam ? 'bg-gold/10' : '')}>
                    <span className="text-foreground">{label(x.abbr)}</span>
                    <span className="text-muted-foreground">{x.wins}-{x.losses}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          )}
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
