/**
 * Round 912: one college dynasty board for every sport.
 *
 * CFB Dynasty and CBB Dynasty were two copies of one board (Round 426 had to
 * fix one roster bug twice for that reason). This is the board once: the
 * pick screen, the season with its five tabs, the recap curtain, the
 * recruiting trail and the staff window. Everything that is football or
 * basketball about it (the engine, the save, the words, the positions, the
 * postseason recap, the class names one board grew and the other did not)
 * arrives in a CollegeSport descriptor, which each sport's own board file
 * builds and hands in. Nothing here asks which sport it is.
 *
 * The move changed no behaviour: src/components/college-dynasty/
 * collegeDynastyFixture.test.tsx replays a click path recorded from the two
 * boards before they were merged, markup, text, saves and random draws.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, Crown, GraduationCap, ListOrdered, RotateCcw, ShieldHalf, Trophy, Users } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import SaveMovedNotice from '@/components/SaveMovedNotice';
import { ConfettiBurst, CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
import {
  coordinatorEdge, VACANT_RATING, STAFF_ROLES,
  type Coordinator, type ProgramStaff, type RivalKind, type RivalryResult, type RivalrySeason, type SlateGame, type StaffRole, type StaffWindow,
} from '@/lib/collegeProgram';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { cn } from '@/lib/utils';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';
import { holdPendingSave } from '@/lib/safeStorage';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { isSimulationWorldId, newSimulationWorldId } from '@/lib/simulationWorldId';
import { parseIsoDate, shortDate } from '@/lib/calDate';
import type { CollegeRatingReview, CollegeRoundRating } from '@/lib/collegeSeasonRating';
import type { ProgramPitchContext, RecruitingSport, RosterMan, TrailAction, TrailRecruit } from '@/lib/collegeRecruiting';
import { advanceCollegeRecruiting, beginCollegePortal, createCollegeRecruiting, finishCollegeRecruiting, readCollegeRecruiting, type CollegeRecruitingCycle } from '@/lib/collegeRecruitingCycle';
import { keyedRng } from '@/lib/keyedRng';
import CollegeRecruitingOffice from '@/components/college-dynasty/CollegeRecruitingOffice';
import { recordCollegeSignings, type CollegeRecruitingRecord } from '@/lib/collegeCareerBadges';
import CollegeCareerBadges from '@/components/college-dynasty/CollegeCareerBadges';
/* Round 1320: the athletic director. Every write into the state is the glue's
   (src/lib/collegeSeatBind.ts), every word the seat's (src/lib/collegeSeat.ts),
   and every node it draws carries data-college-seat. */
import {
  applyCollegeClose, applyCollegeMove, collegeSeatFirstPress, collegeSeatOnLoad, collegeYearOut, optInCollegeSeat, startCollegeSeat,
  type CollegeSeatBinding,
} from '@/lib/collegeSeatBind';
import {
  collegeBid, collegeBidView, collegeMarket, collegeRecapView, collegeTakeJob, holdsSeat, justMoved, type CollegeSeatBlock,
} from '@/lib/collegeSeat';
import {
  SeatBid, SeatCard, SeatFiredRecap, SeatMarket, SeatNewProgram, SeatPickLine, SeatRecapLine, SeatSeeWhoCalls, SeatSlot,
} from '@/components/college-dynasty/AthleticDirectorCard';

/** Round 1320: 'market' is a screen and never saved (the save stays on the recap it opened from). */
export type CollegePhase = 'pick' | 'season' | 'postseason' | 'recap' | 'recruit' | 'market';
type CollegeRoundWindow = { from: string; through: string };

export function CollegeRoundWindowDates({ from, through }: CollegeRoundWindow) {
  const first = <time dateTime={from}>{shortDate(parseIsoDate(from))}</time>;
  return from === through ? first : <>{first} to <time dateTime={through}>{shortDate(parseIsoDate(through))}</time></>;
}

type Tab = 'team' | 'play' | 'schedule' | 'rankings' | 'standings';

type DynastySaveIssue = 'failed' | 'recruiting' | 'moved';
type DynastySaveDraft = { bytes: string | null; show: () => void };
type PendingDynastySave = {
  source: string | null;
  prepare: () => DynastySaveDraft | null;
  protectSource: boolean;
  draft?: DynastySaveDraft;
  attempted: boolean;
};

export interface CollegePlayer { id: string; name: string; pos: string; cls: string; ovr: number; stars: number }
export interface CollegeTeam { id: string; players: CollegePlayer[]; wins: number; losses: number; staff?: ProgramStaff }
export interface CollegeState<T extends CollegeTeam> {
  worldId?: string;
  season: number; round: number; myTeam: string; nil: number; myTitles: number; seasonsPlayed: number;
  teams: Record<string, T>;
  depth?: number; lastRivalry?: RivalryResult | null; mySlate?: SlateGame[]; staffWindow?: StaffWindow | null;
  /** Round 1320: the athletic director's block. Absent on every save that never took him. */
  seat?: CollegeSeatBlock;
  /** Round 1554: set once a season starts under the sport's real format (seasonRivalries). */
  format?: number;
  ratingReview?: CollegeRatingReview;
  ratingHistory?: CollegeRoundRating[];
  recruitingCycle?: CollegeRecruitingCycle;
  recruitingRecord?: CollegeRecruitingRecord;
}
export interface CollegeGame { home: string; away: string; hs: number; as: number; winner: string }
export interface CollegeRecruit { id: string; name: string; pos: string; stars: number; grade: number; nilAsk: number }
export interface CollegeSchool { id: string; name: string; color: string; prestige: number; conf: string }

export interface CollegeTrailBinding<Rc extends CollegeRecruit> {
  sport: RecruitingSport;
  states: Record<string, string>;
  depth: Partial<Record<string, number>>;
  genName: (rng: () => number) => string;
  recruit: (player: TrailRecruit, cost: number) => Rc;
}
/** Round 1554: one game of my schedule not yet played. */
export interface CollegeFixture { round: number; opp: string; home: boolean; conference: boolean; rivalry: boolean }

/** What a sport's words get to read: a school's name and the rivalry line. */
export interface CollegeWordsContext { label: (id: string) => string; rivalry: (id: string) => string }

/** Everything the recap body may draw from. */
export interface CollegeRecapView<T extends CollegeTeam, S extends CollegeState<T>, R> {
  st: S; my: T; recap: R; isChamp: boolean; label: (id: string) => string; signed: (n: number) => string;
}

export interface CollegeSport<T extends CollegeTeam, S extends CollegeState<T>, G extends CollegeGame, Rc extends CollegeRecruit, R> {
  /** The completion record's game id. */
  completionId: string;
  saveKey: string;
  /** The save as the sport has always written it; the recap's field name is the sport's. */
  encodeSave: (st: S, phase: CollegePhase, recruits: Rc[] | null, portal: Rc[] | null, recap: R | null) => string;
  /** The recap a save carries, if it carries one. */
  recapOf: (save: { st: S; phase: CollegePhase; recruits?: Rc[] | null; portal?: Rc[] | null }) => R | null | undefined;
  /** Whether a held recap can be drawn (both halves present). */
  recapDrawable: (recap: R) => boolean;
  championOf: (recap: R, st: S) => string | undefined;

  schools: readonly CollegeSchool[];
  schoolMap: Map<string, CollegeSchool>;
  confs: readonly string[];
  confLabel: (conf: string) => string;
  rounds: number;
  rivalryRound: number;
  /** Round 1554: handed the season, the rival that season plays (an old season keeps its old pairs). */
  rivalOf: (id: string, st?: RivalrySeason) => { rival: string; kind: RivalKind; state?: string; name?: string } | null;
  positions: readonly string[];
  /** Round 1554: the weeks of my schedule still to play, when the sport fixes its slate at kickoff. */
  fixtures?: (st: S) => CollegeFixture[];
  playedSlate?: (st: S, through: number) => SlateGame[];
  calendarDate?: (st: S, round: number) => string | undefined;
  calendarWindow?: (st: S, round: number) => CollegeRoundWindow | undefined;

  init: (id: string, rng: () => number, opts: { depth: boolean }) => S;
  ensureIds: (st: S, recruits: Rc[] | null | undefined, portal: Rc[] | null | undefined) => void;
  trail?: CollegeTrailBinding<Rc>;
  /** One round: the engine's games, and the feed lines about mine. */
  playRound: (st: S, rng: () => number, ctx: CollegeWordsContext) => { games: G[]; lines: string[] };
  /** A season already in the record, checked before the round is played. */
  closedBeforeRound: (st: S) => boolean;
  /** The same question, asked after the final round was played. */
  closedAtFinal: (st: S) => boolean;
  /** The postseason, its award and the title record, in the engine's order. */
  closeSeason: (st: S, rng: () => number) => R;
  datedPostseason?: {
    canStart: (st: S) => boolean;
    start: (st: S, rng: () => number) => boolean;
    advance: (st: S) => { recap?: R } | null;
    Body: (view: { st: S; label: (id: string) => string; onAdvance: () => void }) => ReactNode;
  };
  openOffseason: (st: S, rng: () => number) => string[];
  recruitClass: (rng: () => number) => Rc[];
  portalPool: (rng: () => number) => Rc[];
  recruitBadge?: (recruit: Rc) => ReactNode;
  rosterBadge?: (player: T['players'][number]) => ReactNode;
  payroll: (st: S) => number;
  signRecruit: (st: S, r: Rc, cls: 'FR' | 'SO', rng: () => number) => boolean;
  hireCoordinator: (st: S, id: string) => boolean;
  fireCoordinator: (st: S, role: StaffRole) => Coordinator | null;
  offseason: (st: S, rng: () => number) => string[];
  enableDepth: (st: S, rng: () => number) => void;
  strength: (team: T) => number;
  units: (team: T) => { off: number; def: number; offEdge: number; defEdge: number };
  rankings: (st: S) => T[];
  sosTable: (st: S) => Map<string, { sos: number; rank: number }>;
  /** Round 1554: `mark`, when given, replaces the top-of-table mark for that row (a group with no title game). */
  standings: (st: S, conf: string) => { id: string; record: string; mark?: string }[];

  /** The recap between the headline and the ledger's end. */
  RecapBody: (view: CollegeRecapView<T, S, R>) => ReactNode;
  SeasonArchive?: (view: Pick<CollegeRecapView<T, S, R>, 'st' | 'label'>) => ReactNode;
  recapTitles: string;
  share: (st: S, isChamp: boolean, recap: R, label: (id: string) => string) => { gameName: string; gamePath: string; score: string; customText: string };
  words: CollegeWords<T, S, Rc>;
  skin: CollegeSkin;
  /** Round 1320: the athletic director's binding (src/lib/cfbSeatBind.ts, src/lib/cbbSeatBind.ts). */
  seat?: CollegeSeatBinding<S, R>;
}

/** Every line of copy that is the sport's own. */
export interface CollegeWords<T extends CollegeTeam, S extends CollegeState<T>, Rc extends CollegeRecruit> {
  pickIntro: string;
  /** The feed on the day a dynasty starts. */
  welcome: (st: S, id: string, ctx: CollegeWordsContext) => string[];
  /** The two lines an old save gets when the program layer switches on. */
  depthArrives: (st: S, ctx: CollegeWordsContext) => string[];
  budgetDepth: (budget: number, payroll: number, nil: number) => string;
  budgetPlain: (nil: number) => string;
  signVerb: string;
  /** "is your new ..." after a hire. */
  hireTitle: (role: StaffRole) => string;
  /** "The ... chair is empty." after a firing. */
  chairName: (role: StaffRole) => string;
  classNote: string;
  staffTitle: string;
  staffNote: string;
  roleName: Record<StaffRole, string>;
  vacantVerb: string;
  portalName: (r: Rc) => string;
  portalDetail: (r: Rc) => string;
  seasonLabel: (season: number) => string;
  roundWord: string;
  recordExtra: (team: T) => string;
  standingsTab: string;
  depthChart: string;
  unitCoach: (role: StaffRole, c: Coordinator | null) => string;
  noStaffYet: string;
  playIntro: (depth: boolean, st: S) => string;
  rivalryNow: (isRivalryRound: boolean) => string;
  playButton: (round: number, final: boolean) => string;
  /** Round 1554: a function when the line depends on the season's format. */
  playFootnote: string | ((st: S) => string);
  sosPending: string;
  slateTag: string;
  nonConf: string;
  upNext: (st: S, note: string) => string | null;
  scheduleNote: string;
  scheduleBeforeDepth: string;
  rankCut: number | ((st: S) => number);
  rankMark: string;
  rankingsNote: (depth: boolean, st: S) => string;
  standingsCut: number;
  standingsMark: string;
  standingsNote: (depth: boolean, st: S) => string;
}

/** Class names one board grew and the other did not, held as they were. */
export interface CollegeSkin {
  /** The focus ring the filter controls and signing rows carry. */
  focus: string;
  /** The row height the signing rows carry. */
  tallRows: string;
  recruitList: string;
  rowName: string;
  /** 'live' keeps an always drawn, announced feed box; 'plain' draws it only once it has lines. */
  feedBox: 'live' | 'plain';
  slateList: string;
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
const END_NAME: Record<StaffRole, string> = { OC: 'Offense', DC: 'Defense' };

/* Round 728, Round 823: how rivalry week (or night) names the pairing. An
   in-state pair is a fact the data holds (both schools' state); anything else
   the game paired, and it says so rather than implying a history nobody has
   checked. Round 1554: a real series (src/data/collegeRivalries.ts, two
   sources a row) comes first and says so, with its name where it has one. */
function rivalryNoteFor(
  rivalOf: (id: string) => { rival: string; kind: RivalKind; state?: string; name?: string } | null,
  schoolMap: Map<string, CollegeSchool>,
  myTeam: string,
): string {
  const r = rivalOf(myTeam);
  if (!r) return '';
  const opp = schoolMap.get(r.rival)?.name ?? r.rival;
  if (r.kind === 'series') return `${opp}, a real rivalry series${r.name ? ` (${r.name})` : ''}`;
  return r.kind === 'in-state'
    ? `${opp}, the in-state game (both in ${r.state})`
    : `${opp}, a pairing the game made (no series history on file)`;
}

export default function CollegeDynastyBoard<
  T extends CollegeTeam, S extends CollegeState<T>, G extends CollegeGame, Rc extends CollegeRecruit, R,
>({ sport }: { sport: CollegeSport<T, S, G, Rc, R> }) {
  const w = sport.words;
  const [phase, setPhase] = useState<CollegePhase>('pick');
  const [tab, setTab] = useState<Tab>('team');
  const [st, setSt] = useState<S | null>(null);
  const [feed, setFeed] = useState<string[]>([]);
  /* Round 530: the recruiting feed is prepended to, one line per signing, so
     a row's key is its distance from the newest line. The newest row is the
     only one that animates; the rows below it keep their identity and their
     final frame instead of replaying every time a line lands above them. */
  const feedSeq = useRef(0);
  const [lastGames, setLastGames] = useState<G[]>([]);
  const [throughRound, setThroughRound] = useState<number | null>(null);
  const [pickedRound, setPickedRound] = useState<{ season: number; latest: number; round: number } | null>(null);
  const [seasonEntry, setSeasonEntry] = useState(0);
  const seasonEntryRef = useRevealScroll<HTMLDivElement>(seasonEntry, { enabled: seasonEntry > 0, skipFirst: false });
  // Round 66: the owner's no scroll rule. You press Play at the top and
  // the results render underneath, so the scoreboard pulls itself into view.
  const revealRef = useRevealScroll<HTMLDivElement>(
    `${phase}:${lastGames.length}:${lastGames[0]?.home ?? ''}:${lastGames[0]?.away ?? ''}`,
  );
  const [recap, setRecap] = useState<R | null>(null);
  const [recruits, setRecruits] = useState<Rc[] | null>(null);
  const [portal, setPortal] = useState<Rc[] | null>(null);
  const [positionFilter, setPositionFilter] = useState('');
  const [starFilter, setStarFilter] = useState('');
  const [withinBudget, setWithinBudget] = useState(false);
  const [wonNow, setWonNow] = useState(false);
  /* Round 728: which chair's market is open in the hiring window, one at a
     time so the offseason screen stays short. */
  const [shopRole, setShopRole] = useState<StaffRole | null>(null);
  /* Round 1320: the athletic director's card is open in place of the tab
     content, and the season an older dynasty said "Not now" to his offer
     (nothing saved: a reload offers him again). */
  const [seatOpen, setSeatOpen] = useState(false);
  const [passedSeason, setPassedSeason] = useState<number | null>(null);
  /* The market a press already acted on, so a double tap in one render takes one job or one year out. */
  const marketActed = useRef('');
  const pendingSave = useRef<PendingDynastySave | null>(null);
  const releaseSave = useRef<(() => void) | null>(null);
  const [saveIssue, setSaveIssue] = useState<DynastySaveIssue | null>(null);
  const savedBytes = useRef<string | null>(null);
  const viewedBytes = savedBytes.current;
  const claimingSave = useRef(false);
  const loadedKey = useRef<string | null>(null);
  const lock = localCareerSaveLockName(sport.saveKey);

  useGameCompletion(sport.completionId, wonNow, (st?.myTitles ?? 0) * 100 + (st?.seasonsPlayed ?? 0) * 5);

  const clearSaveHold = useCallback(() => {
    releaseSave.current?.();
    releaseSave.current = null;
  }, []);

  const retrySave = useCallback(function retrySave(holdOnly = false): boolean | Promise<boolean> {
    const pending = pendingSave.current;
    if (!pending) return true;
    releaseSave.current ??= holdPendingSave(() => {
      retrySave();
      return pendingSave.current === null;
    });
    if (holdOnly || claimingSave.current) return false;
    claimingSave.current = true;
    const finish = (issue: DynastySaveIssue | null) => {
      pendingSave.current = null;
      clearSaveHold();
      setSaveIssue(issue);
      return false;
    };
    const fail = () => {
      setSaveIssue(pending.protectSource ? 'recruiting' : 'failed');
      return false;
    };
    const commitDraft = () => {
      let draft: DynastySaveDraft;
      try {
        const { source } = pending;
        const current = localStorage.getItem(sport.saveKey);
        const alreadyWritten = pending.attempted && current === pending.draft?.bytes;
        if (current !== source && !alreadyWritten) return finish('moved');

        const prepared = pending.draft ?? pending.prepare();
        if (!prepared) return finish(null);
        draft = pending.draft = prepared;

        let keptSource = true;
        if (pending.protectSource && source !== null) {
          const entry = routeSaveEntry('/' + sport.completionId);
          if (!entry) return fail();
          let backup = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === source);
          if (backup === undefined && current === source) {
            const copy = copyAside(entry, localStorage, undefined, false, { raw: source, slot: 1 });
            if (copy.ok && copy.backupKey) backup = copy.backupKey;
          }
          keptSource = backup !== undefined && localStorage.getItem(backup) === source;
        }

        if (localStorage.getItem(sport.saveKey) !== current) return finish('moved');
        if (!keptSource) return fail();
        if (!alreadyWritten) {
          pending.attempted = true;
          if (draft.bytes === null) localStorage.removeItem(sport.saveKey);
          else localStorage.setItem(sport.saveKey, draft.bytes);
        }
        if (localStorage.getItem(sport.saveKey) !== draft.bytes) return fail();
      } catch { return fail(); }

      savedBytes.current = draft.bytes;
      finish(null);
      draft.show();
      return true;
    };
    if (hasCareerSaveLock()) {
      return withCareerSaveLock(lock, commitDraft).catch(fail).finally(() => { claimingSave.current = false; });
    }
    try { return commitDraft(); }
    finally { claimingSave.current = false; }
  }, [clearSaveHold, lock, sport]);

  useEffect(() => {
    retrySave(true);
    return clearSaveHold;
  }, [clearSaveHold, retrySave]);

  const startSave = useCallback((prepare: PendingDynastySave['prepare'], source: string | null, protectSource = false) => {
    if (pendingSave.current || claimingSave.current) return false;
    pendingSave.current = { source, prepare, protectSource, attempted: false };
    return retrySave();
  }, [retrySave]);

  const saveDraft = useCallback((state: S, ph: CollegePhase, show: () => void,
    rec: Rc[] | null = null, por: Rc[] | null = null, held: R | null = null): DynastySaveDraft => ({
    bytes: sport.encodeSave(state, ph, rec, por, held), show,
  }), [sport]);

  /* The step after the recap: the budget, a recruiting class and a portal
     pool for the season just closed. Round 728 and 823: the budget, the
     coaching carousel and the staff's pay all happen in the engine, and a
     save from before it just gets the old NIL budget, same as ever. Shared by
     the recap's button and by the restore of an older save written on the recap. */
  const openRecruiting = useCallback((source: S, expected: string | null, protectSource = false, entered?: () => void) => {
    startSave(() => {
      const state: S = JSON.parse(JSON.stringify(source));
      const notes = sport.openOffseason(state, Math.random);
      const cls = sport.recruitClass(Math.random);
      const por = sport.portalPool(Math.random);
      return saveDraft(state, 'recruit', () => {
        entered?.();
        setSt(state); setRecruits(cls); setPortal(por); setPhase('recruit');
        setFeed(state.depth && state.staffWindow
          ? [sport.words.budgetDepth(state.staffWindow.budget, sport.payroll(state), state.nil), ...notes]
          : [sport.words.budgetPlain(state.nil)]);
      }, cls, por);
    }, expected, protectSource);
  }, [saveDraft, sport, startSave]);

  useEffect(() => {
    if (loadedKey.current === sport.saveKey) return;
    loadedKey.current = sport.saveKey;
    try {
      const raw = localStorage.getItem(sport.saveKey);
      savedBytes.current = raw;
      if (!raw) return;
      const s = JSON.parse(raw) as { st: S; phase: CollegePhase; recruits?: Rc[] | null; portal?: Rc[] | null };
      if (!s.st?.myTeam || (s.st.worldId !== undefined && !isSimulationWorldId(s.st.worldId))) return;
      /* Round 568: FIRST, above every setState below. The recruits and the
         portal are minted from the same counter as the rosters, so all three
         are one id space and the repair has to see all three at once. */
      sport.ensureIds(s.st, s.recruits, s.portal);
      /* Round 1320: a stored athletic director that does not check out is
         dropped alone, in memory (the save is written again at the next
         press), and the load rules say where a seat save opens. */
      const seatRule = sport.seat ? collegeSeatOnLoad(s.st, s.phase, sport.seat) : null;
      setSt(s.st);
      setRecruits(s.recruits ?? null);
      setPortal(s.portal ?? null);
      if (seatRule === 'recruit') { openRecruiting(s.st, raw, true); return; }
      if (seatRule === 'season') { setPhase('season'); return; }
      if (seatRule === 'market') {
        const held = sport.recapOf(s);
        if (held) setRecap(held);
        setPhase('market');
        return;
      }
      /* Round 426 part three (CFB) and Round 823 (CBB): a reload on the recap
         used to map back to the season screen, and one click played the last
         round and the whole postseason a second time on a season that was
         already closed. The save carries the recap now, so it is simply drawn
         again; a save from before that has nothing to draw, so it opens on
         the recruiting trail, which is where the recap's only button leads. */
      if (s.phase === 'recap') {
        const held = sport.recapOf(s);
        if (held) { setRecap(held); setPhase('recap'); }
        else openRecruiting(s.st, raw, true);
      } else {
        if (s.phase === 'postseason' && sport.datedPostseason) setTab('play');
        setPhase(s.phase);
      }
    } catch { /* fresh */ }
  }, [openRecruiting, sport]);

  const label = (id: string) => sport.schoolMap.get(id)?.name ?? id;
  /* Round 1554: the rival the season in hand plays, so an old season's note names its old rival and a
     note written about a season just made (a new dynasty, the layer arriving) names that season's. */
  const ctxFor = (s: S | null): CollegeWordsContext => ({
    label,
    rivalry: (id: string) => rivalryNoteFor(x => sport.rivalOf(x, s ?? undefined), sport.schoolMap, id),
  });
  const rivalry = ctxFor(st).rivalry;

  const saveAction = (prepare: PendingDynastySave['prepare']) => startSave(prepare, viewedBytes);

  const start = (id: string) => saveAction(() => {
    const state = sport.init(id, Math.random, { depth: true });
    state.worldId = newSimulationWorldId();
    if (sport.seat) startCollegeSeat(state, sport.seat);
    return saveDraft(state, 'season', () => {
      /* A new dynasty can meet a market or a bid with the same key as the last one's: it starts unacted. */
      marketActed.current = '';
      setSt(state); setPhase('season'); setTab('team'); setSeatOpen(false);
      setSeasonEntry(entry => entry + 1);
      setFeed(w.welcome(state, id, ctxFor(state)));
      setRecap(null); setWonNow(false);
    });
  });

  const my = st?.teams[st.myTeam];
  const roundEnd = (state: S, round: number) => sport.calendarWindow?.(state, round)?.through ?? sport.calendarDate?.(state, round);
  const finishSeason = (state: S, held: R, games: G[], lines: string[]) => {
    const won = sport.championOf(held, state) === state.myTeam;
    if (won) state.myTitles += 1;
    state.seasonsPlayed += 1;
    if (sport.seat) applyCollegeClose(state, sport.seat, held);
    return saveDraft(state, 'recap', () => {
      setLastGames(games);
      setSeatOpen(false);
      setWonNow(won);
      setRecap(held);
      setPhase('recap');
      setSt(state);
      setFeed(lines);
    }, null, null, held);
  };
  const playThrough = (lastRound?: number, dated = false) => saveAction(() => {
    if (!st || !my || (dated && !sport.datedPostseason?.canStart(st))) return null;
    if (lastRound !== undefined && (!Number.isInteger(lastRound) || lastRound <= st.round || lastRound >= sport.rounds
      || !roundEnd(st, lastRound))) return null;
    /* Round 823: a season's postseason runs once. A state whose record
       already holds this season is a closed season clicked again, and the
       answer is to do nothing. Basketball asks before the round is played,
       football (Round 426 part three) after the final round is played. */
    if (sport.closedBeforeRound(st)) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    const play = () => {
      if (sport.seat) collegeSeatFirstPress(state, sport.seat);
      return sport.playRound(state, Math.random, ctxFor(state));
    };
    let played = play();
    while (lastRound !== undefined && state.round < lastRound) {
      state.round += 1;
      played = play();
    }
    const { games, lines } = played;
    if (state.round >= sport.rounds) {
      if (sport.closedAtFinal(state)) {
        setLastGames(games);
        return null;
      }
      if (dated) {
        if (!sport.datedPostseason?.start(state, Math.random)) return null;
        return saveDraft(state, 'postseason', () => {
          setLastGames(games);
          setSt(state);
          setFeed(lines);
          setPhase('postseason');
        });
      }
      return finishSeason(state, sport.closeSeason(state, Math.random), games, lines);
    }
    state.round += 1;
    return saveDraft(state, 'season', () => {
      setLastGames(games);
      setSt(state);
      setFeed(lines);
      setThroughRound(null);
    }, recruits, portal);
  });
  const playRound = () => playThrough();
  const advancePostseason = () => saveAction(() => {
    if (!st || phase !== 'postseason' || !sport.datedPostseason) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    const advanced = sport.datedPostseason.advance(state);
    if (!advanced) return null;
    if (advanced.recap) return finishSeason(state, advanced.recap, [], []);
    return saveDraft(state, 'postseason', () => setSt(state));
  });

  const startRecruiting = () => {
    if (!st) return;
    openRecruiting(st, viewedBytes);
  };

  const trailVisit = (state: S, binding: CollegeTrailBinding<Rc>) => {
    const school = sport.schoolMap.get(state.myTeam)!;
    const team = state.teams[state.myTeam];
    const retained = team.players.filter(player => !state.recruitingCycle?.lost.includes(player.id));
    const best = [...retained].sort((a, b) => b.ovr - a.ovr);
    const starts = new Set<string>();
    const openSpots: Record<string, number> = {};
    for (const [position, depth] of Object.entries(binding.depth)) {
      const rated = best.filter(player => player.pos === position);
      rated.slice(0, depth).forEach(player => starts.add(player.id));
      const returners = rated.filter(player => player.cls !== 'SR' && !(binding.sport.oneAndDone && player.cls === 'FR' && player.ovr >= binding.sport.eliteLine));
      openSpots[position] = Math.max(0, (depth ?? 0) - returners.length);
    }
    const roster: RosterMan[] = team.players.map(player => ({ ...player, starter: starts.has(player.id) }));
    const stint = state.seat?.career.stints.at(-1);
    const context: ProgramPitchContext = {
      schoolId: state.myTeam,
      prestige: school.prestige,
      state: binding.states[school.id],
      winPct: team.wins / Math.max(1, team.wins + team.losses),
      coachYears: stint ? state.season - stint.from + 1 : 1,
      openSpots,
      nilPot: state.nil,
    };
    const schools = sport.schools.map(entry => ({ id: entry.id, prestige: entry.prestige, state: binding.states[entry.id] }));
    return { context, roster, schools };
  };

  const writeAdvanced = async (makeNext: () => S | null, phase: 'recruit' | 'season', onSaved?: (state: S) => void) =>
    saveAction(() => {
      const next = makeNext();
      if (!next) return null;
      return saveDraft(next, phase, () => {
        setSt(next); setPhase(phase); setRecruits(null); setPortal(null);
        onSaved?.(next);
      });
    });

  const startAdvanced = () => {
    if (!st || !sport.trail || pendingSave.current || claimingSave.current) return;
    const binding = sport.trail;
    const seed = crypto.randomUUID();
    void writeAdvanced(() => {
      const next = structuredClone(st);
      sport.openOffseason(next, keyedRng(`${seed}:staff`));
      const { context, schools } = trailVisit(next, binding);
      next.recruitingCycle = createCollegeRecruiting(binding.sport, schools, context, next.season + 1, seed, binding.genName);
      return next;
    }, 'recruit');
  };

  const playAdvancedWeek = (binding: CollegeTrailBinding<Rc>, cycle: CollegeRecruitingCycle, actions: TrailAction[]) => writeAdvanced(() => {
    if (!st) return null;
    const next = structuredClone(st);
    const { context, schools } = trailVisit(st, binding);
    const trail = cycle.portal ?? cycle.highSchool;
    const game = st.mySlate?.find(row => row.round === trail.week + 1);
    const progressed = advanceCollegeRecruiting(binding.sport, cycle, actions, context,
      { home: !!game?.home, won: !!game?.won }, schools);
    if (!progressed) return null;
    next.recruitingCycle = progressed;
    return next;
  }, 'recruit');

  const openAdvancedPortal = (binding: CollegeTrailBinding<Rc>, cycle: CollegeRecruitingCycle, keep: string[]) => writeAdvanced(() => {
    if (!st) return null;
    const next = structuredClone(st);
    const { context, roster, schools } = trailVisit(st, binding);
    const opened = beginCollegePortal(binding.sport, cycle, roster, keep, schools, context, binding.genName);
    if (!opened) return null;
    next.recruitingCycle = opened;
    return next;
  }, 'recruit');

  const finishAdvanced = (binding: CollegeTrailBinding<Rc>, cycle: CollegeRecruitingCycle) => {
    const result = finishCollegeRecruiting(cycle);
    if (!st || !result || result.paid + result.budgetLeft !== st.nil) return Promise.resolve(false);
    let notes: string[] = [];
    return writeAdvanced(() => {
      const next = structuredClone(st);
      const myTeam = next.myTeam;
      next.teams[myTeam].players = next.teams[myTeam].players.filter(player => !cycle.lost.includes(player.id));
      const rng = keyedRng(`${cycle.seed}:next-season`);
      notes = sport.offseason(next, rng);
      if (!next.depth) {
        sport.enableDepth(next, rng);
        notes.unshift(...w.depthArrives(next, ctxFor(next)));
      }
      for (const { source, player } of result.signings) {
        const schoolId = player.signedWith;
        if (!schoolId || !next.teams[schoolId]) return null;
        const cost = schoolId === myTeam ? player.nilOffer : 0;
        const team = schoolId === myTeam ? next : { ...next, myTeam: schoolId, nil: 0 };
        if (!sport.signRecruit(team, binding.recruit(player, cost), source === 'highSchool' ? 'FR' : 'SO', rng)) return null;
      }
      if (next.nil !== result.budgetLeft) return null;
      const ownSignings = result.signings.filter(signed => signed.player.signedWith === myTeam);
      for (const source of ['highSchool', 'portal'] as const) {
        recordCollegeSignings(next, source, ownSignings.filter(signed => signed.source === source).map(signed => signed.player));
      }
      delete next.recruitingCycle;
      return next;
    }, 'season', () => {
      setTab('team'); setSeasonEntry(entry => entry + 1);
      setRecap(null); setWonNow(false); setFeed(notes.slice(0, 5));
    });
  };

  /* Round 1320: an older dynasty takes the athletic director, only before a
     season's first press. The one way an old save ever gains a field. */
  const takeSeatOffer = () => saveAction(() => {
    if (!st || !sport.seat) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    if (!optInCollegeSeat(state, sport.seat)) return null;
    return saveDraft(state, 'season', () => setSt(state), recruits, portal);
  });

  /* Round 1320: the job market. Taking a job moves him (exactly myTeam and
     lastRivalry in the engine's state) and opens the new program's trail. The
     market is a screen and never saved: the save stays on the recap it opened
     from, so a reload, or an older build, finds that recap. */
  const marketKey = (s: S) => `${s.season}:${s.seat?.career.seasonsOut ?? -1}:${s.seat?.career.stints.length ?? 0}`;
  const takeJob = (teamId: string) => {
    if (!st || !sport.seat || !st.seat || marketActed.current === marketKey(st)) return;
    const state: S = JSON.parse(JSON.stringify(st));
    const move = collegeTakeJob(state.seat!, sport.seat.view(state), teamId, 'market');
    if (!move) return;
    applyCollegeMove(state, move);
    openRecruiting(state, viewedBytes, false, () => { marketActed.current = marketKey(st); });
  };
  /* Round 1320: a buyout bid after a big year. Go moves him (the held seat closes as 'poached') and opens
     the new program's trail; Stay put is the trail at the program he has. Read off today's bid, never the screen. */
  const goToBid = (teamId: string) => {
    if (!st || !sport.seat || !st.seat || marketActed.current === `bid:${marketKey(st)}`) return;
    const state: S = JSON.parse(JSON.stringify(st));
    const move = collegeTakeJob(state.seat!, sport.seat.view(state), teamId, 'bid');
    if (!move) return;
    applyCollegeMove(state, move);
    openRecruiting(state, viewedBytes, false, () => { marketActed.current = `bid:${marketKey(st)}`; });
  };
  const sitYearOut = () => saveAction(() => {
    if (!st || !sport.seat || marketActed.current === marketKey(st)) return null;
    const res = collegeYearOut(st, sport.seat, sport, Math.random);
    if (!res.ok) return null;
    return saveDraft(res.st, 'recap', () => {
      marketActed.current = marketKey(st);
      setSt(res.st); setRecap(res.recap); setLastGames([]); setFeed([]); setPhase('market');
    }, null, null, res.recap);
  });

  const sign = (r: Rc, fromPortal: boolean) => saveAction(() => {
    if (!st) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    feedSeq.current += 1;
    if (!sport.signRecruit(state, r, fromPortal ? 'SO' : 'FR', Math.random)) {
      setFeed(f => [`❌ Not enough NIL for ${r.name} (asks ${r.nilAsk}).`, ...f].slice(0, 5));
      return null;
    }
    recordCollegeSignings(state, fromPortal ? 'portal' : 'highSchool', [r]);
    const nextRec = recruits?.filter(x => x.id !== r.id) ?? null;
    const nextPor = portal?.filter(x => x.id !== r.id) ?? null;
    return saveDraft(state, 'recruit', () => {
      setRecruits(nextRec); setPortal(nextPor);
      setSt(state);
      setFeed(f => [`🖊️ ${r.name} (${r.stars}⭐ ${r.pos}) ${w.signVerb} ${label(state.myTeam)}. NIL left: ${state.nil}.`, ...f].slice(0, 5));
    }, nextRec, nextPor);
  });

  /* Round 728 and 823: the hiring window. Both refuse, and say why, rather
     than doing nothing. */
  const hire = (c: Coordinator) => saveAction(() => {
    if (!st) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    feedSeq.current += 1;
    const current = state.teams[state.myTeam].staff?.[c.role] ?? null;
    if (!sport.hireCoordinator(state, c.id)) {
      setFeed(f => [`❌ Not enough budget for ${c.name}: he costs ${c.salary - (current?.salary ?? 0)} more than the chair does now, you have ${state.nil}.`, ...f].slice(0, 5));
      return null;
    }
    return saveDraft(state, 'recruit', () => {
      setSt(state);
      setFeed(f => [`🤝 ${c.name} (${c.rating}) is your new ${w.hireTitle(c.role)}${current ? `, ${current.name} is out` : ''}. Budget left: ${state.nil}.`, ...f].slice(0, 5));
    }, recruits, portal);
  });

  const fire = (role: StaffRole) => saveAction(() => {
    if (!st) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    feedSeq.current += 1;
    const gone = sport.fireCoordinator(state, role);
    if (!gone) return null;
    return saveDraft(state, 'recruit', () => {
      setSt(state);
      setFeed(f => [`📋 ${gone.name} is let go. His ${gone.salary} goes back in the pot, budget now ${state.nil}. The ${w.chairName(role)} chair is empty.`, ...f].slice(0, 5));
    }, recruits, portal);
  });

  const finishRecruiting = () => saveAction(() => {
    if (!st) return null;
    const state: S = JSON.parse(JSON.stringify(st));
    const notes = sport.offseason(state, Math.random);
    /* Round 728 and 823: a dynasty started before the staff existed gets
       them now, at the turn of a season, so nothing it already played changes. */
    if (!state.depth) {
      sport.enableDepth(state, Math.random);
      notes.unshift(...w.depthArrives(state, ctxFor(state)));
    }
    return saveDraft(state, 'season', () => {
      setSt(state); setPhase('season'); setTab('team');
      setSeasonEntry(entry => entry + 1);
      setRecruits(null); setPortal(null); setRecap(null); setWonNow(false);
      setFeed(notes.slice(0, 5));
    });
  });

  const reset = () => saveAction(() => ({
    bytes: null,
    show: () => {
      marketActed.current = '';
      setPhase('pick'); setSt(null); setRecap(null);
    },
  }));

  if (saveIssue === 'moved') return <SaveMovedNotice message="This dynasty changed in another tab. Reload to continue." />;
  const retryButton = saveIssue && (
    <button type="button" onClick={() => { void retrySave(); }} className="mt-2 min-h-11 min-w-11 rounded-full border border-destructive/50 px-3 font-bold">Retry save</button>
  );
  const recruitingOffice = phase === 'recruit' && st?.recruitingCycle !== undefined && sport.trail;
  if (saveIssue && !recruitingOffice) return (
    <div role="alert" data-no-prerender className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
      <p>{saveIssue === 'recruiting'
        ? 'Your dynasty save could not open recruiting. Keep this page open and retry saving.'
        : 'Your dynasty could not be saved. Keep this page open and try again.'}</p>
      {retryButton}
    </div>
  );

  if (phase === 'pick' || !st || !my) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">Pick your program</p>
          <p className="mt-1 text-xs text-muted-foreground">{w.pickIntro}</p>
          {sport.seat && <SeatPickLine />}
        </div>
        {sport.confs.map(conf => (
          <div key={conf}>
            <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{sport.confLabel(conf)}</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {sport.schools.filter(s => s.conf === conf).map(s => (
                <button key={s.id} onClick={() => start(s.id)} className="rounded-lg border border-border bg-card px-2 py-2 text-left transition-all hover:scale-[1.02] hover:border-primary/60">
                  <span className="block h-1.5 w-full rounded-full" style={{ background: s.color }} />
                  <span className="mt-1.5 block truncate text-xs font-bold text-foreground">{s.name}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">Prestige {s.prestige}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const school = sport.schoolMap.get(st.myTeam)!;
  const SeasonArchive = sport.SeasonArchive;
  const pastSeasons = SeasonArchive ? <SeasonArchive st={st} label={label} /> : null;
  const strength = Math.round(sport.strength(my));
  const ratingReview = st.ratingReview?.teamId === st.myTeam ? st.ratingReview : undefined;
  const ratingChanges = new Map(ratingReview?.changes.map(({ id, from, to }) => {
    const delta = Number((to - from).toFixed(1));
    return [id, `${delta > 0 ? '+' : ''}${delta}`] as const;
  }));
  const ratingsUp = ratingReview?.changes.filter(change => change.to > change.from).length ?? 0;
  const ratingsDown = (ratingReview?.changes.length ?? 0) - ratingsUp;
  const ratingSummary = ratingReview && `Ratings review · ${w.roundWord} ${ratingReview.round} · ${ratingsUp} up, ${ratingsDown} down`;
  const lastRound = phase === 'recap' || phase === 'postseason' ? st.round : st.round - 1;
  const slate = sport.playedSlate?.(st, lastRound) ?? st.mySlate ?? [];
  const playedRounds = [...new Set(slate.filter(game => game.round <= lastRound).map(game => game.round))]
    .sort((a, b) => b - a);
  const reportRound = pickedRound?.season === st.season && pickedRound.latest === lastRound && playedRounds.includes(pickedRound.round)
    ? pickedRound.round : playedRounds[0];
  const reviewedGames = slate.filter(game => game.round === reportRound);
  const reportReview = (Array.isArray(st.ratingHistory) ? st.ratingHistory.find(row => row && row.round === reportRound
    && row.teamId === st.myTeam && Array.isArray(row.changes)) : undefined)
    ?? (ratingReview?.round === reportRound ? ratingReview : undefined);
  const playersById = new Map(my.players.map(player => [player.id, player.name]));
  const reviewedPlayers = reportReview?.changes.flatMap(change => {
    const name = 'name' in change && typeof change.name === 'string' ? change.name : playersById.get(change.id);
    return name ? [{ id: change.id, name, delta: Number((change.to - change.from).toFixed(1)) }] : [];
  }) ?? [];
  const reportUp = reviewedPlayers.filter(change => change.delta > 0).length;
  const roundWord = w.roundWord.toLowerCase();
  const roundReview = reviewedGames?.length ? (
    <section aria-label={`${w.roundWord} ${reportRound} results`}
      className="rounded-xl border border-border bg-card p-3 text-left text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{w.roundWord} {reportRound} results</h3>
        {playedRounds.length > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Played {roundWord}
            <select value={reportRound} onChange={event => setPickedRound({ season: st.season, latest: lastRound, round: Number(event.target.value) })}
              className="min-h-11 rounded-lg border border-border bg-background px-2 text-foreground">
              {playedRounds.map(round => <option key={round} value={round}>{w.roundWord} {round}</option>)}
            </select>
          </label>
        )}
      </div>
      <ul aria-label="Your results" className="mt-1 divide-y divide-border">
        {reviewedGames.map((game, index) => <li key={`${game.opp}:${index}`} className="flex flex-wrap justify-between gap-x-2 py-1">
          <span>{game.home ? 'vs' : 'at'} {label(game.opp)}</span>
          <strong className="tabular-nums">{game.won ? 'W' : 'L'} {game.us}-{game.them}</strong>
        </li>)}
      </ul>
      {reviewedPlayers.length > 0 ? (
        <details key={reportRound} className="border-t border-border">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Ratings review · {w.roundWord} {reportRound} · {reportUp} up, {reviewedPlayers.length - reportUp} down
          </summary>
          <ul aria-label="Player rating changes" className="divide-y divide-border">
            {reviewedPlayers.map(({ id, name, delta }) => <li key={id} className="flex flex-wrap justify-between gap-x-2 py-1">
              <span>{name}</span><strong className="tabular-nums">{delta > 0 ? '+' : ''}{delta} OVR</strong>
            </li>)}
          </ul>
        </details>
      ) : <p className="mt-1 text-muted-foreground">
        {reportReview ? `No player rating changes in this ${roundWord}.` : `Rating changes are unavailable for this ${roundWord}.`}
      </p>}
    </section>
  ) : null;
  const myRank = sport.rankings(st).findIndex(t => t.id === st.myTeam) + 1;

  if (phase === 'recap' && recap && sport.recapDrawable(recap)) {
    const isChamp = sport.championOf(recap, st) === st.myTeam;
    const { RecapBody } = sport;
    const recapView = sport.seat && st.seat ? sport.seat.view(st) : null;
    const seatRecap = recapView ? collegeRecapView(st.seat!, recapView) : null;
    const seatBidOffer = seatRecap && !seatRecap.fired ? collegeBid(st.seat!, recapView!) : null;
    const seatBid = seatBidOffer ? collegeBidView(seatBidOffer, recapView!) : null;
    /* Round 530: the season curtain. Pure presentation over the postseason
       the engine already ran: the champion slams in, your own line rises,
       the award lands after the champion, then the title game and the ledger
       tick in, in the order the engine played them. Keyed on the season so
       next year's recap plays again from the top. Every number is the final
       value from frame one. */
    return (
      <div className="space-y-4">
        <div key={st.season} className={cn('relative overflow-hidden rounded-2xl border border-gold/50 bg-card p-5 text-center', isChamp && 'cm-win-pulse')}>
          <CelebrationStyles />
          {isChamp && <ConfettiBurst seed={st.season} count={34} />}
          <Crown className="cm-slam mx-auto h-10 w-10 text-gold" />
          <RecapBody st={st} my={my} recap={recap} isChamp={isChamp} label={label} signed={signed} />
          {ratingSummary && !roundReview && <p className="mt-2 text-xs text-muted-foreground">{ratingSummary}</p>}
          {seatRecap && (seatRecap.fired
            ? <SeatFiredRecap verdict={seatRecap.verdict} line={collegeMarket(st.seat!, recapView!)?.line ?? ''} />
            : <SeatRecapLine verdict={seatRecap.verdict} trust={seatRecap.trust} hot={seatRecap.hot} />)}
          {seatBid && <SeatBid bid={seatBid} onGo={() => goToBid(seatBid.teamId)} onStay={startRecruiting} />}
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: '0.9s' }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">{sport.recapTitles} <b className="text-gold">{st.myTitles}</b></span>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Seasons <b className="text-primary">{st.seasonsPlayed}</b></span>
          </div>
          <div className="cm-rise mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center" style={{ animationDelay: '0.9s' }}>
            {seatRecap?.fired ? <SeatSeeWhoCalls onClick={() => setPhase('market')} /> : (
              <button onClick={startRecruiting} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <GraduationCap className="h-4 w-4" /> Hit the recruiting trail
              </button>
            )}
            {sport.trail && !seatRecap?.fired && <button type="button" onClick={startAdvanced} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">Open full recruiting office</button>}
            <ShareButtons {...sport.share(st, isChamp, recap, label)} />
          </div>
        </div>
        <CollegeCareerBadges facts={st} />
        {roundReview}
      </div>
    );
  }

  /* Round 1320: the job market, after a firing or a year out. */
  if (phase === 'market' && sport.seat && st.seat) {
    const marketView = sport.seat.view(st);
    const market = collegeMarket(st.seat, marketView);
    if (market) {
      return (
        <div className="space-y-4">
          <CelebrationStyles />
          <SeatMarket
            block={st.seat} view={marketView} market={market} canSit={market.nextYear !== 'shut'}
            onTake={takeJob} onSit={sitYearOut} onNew={reset}
          />
        </div>
      );
    }
  }

  if (recruitingOffice) {
    const binding = recruitingOffice;
    const cycle = readCollegeRecruiting(st.recruitingCycle, binding.sport, st.myTeam, st.season + 1);
    if (!cycle) return <p role="alert">This recruiting save could not be read. Your last save is still in this browser.</p>;
    return <div className="space-y-3">
      <CollegeRecruitingOffice cycle={cycle} sport={binding.sport} roster={trailVisit(st, binding).roster} schoolName={label}
        trait={sport.recruitBadge ? player => sport.recruitBadge?.(binding.recruit(player, player.nilOffer)) : undefined}
        onAdvance={actions => playAdvancedWeek(binding, cycle, actions)} onOpenPortal={keep => openAdvancedPortal(binding, cycle, keep)}
        onFinish={() => finishAdvanced(binding, cycle)}
        retryPending={saveIssue !== null && pendingSave.current !== null}
        error={saveIssue ? 'The recruiting decision could not be saved. Keep this page open and try again.' : ''} />
      {retryButton}
      <CollegeCareerBadges facts={st} />
      {pastSeasons}
    </div>;
  }

  if (phase === 'recruit' && (recruits || portal)) {
    const sk = sport.skin;
    const matchesFilters = (r: Rc) => (!positionFilter || r.pos === positionFilter)
      && (!starFilter || r.stars >= Number(starFilter)) && (!withinBudget || r.nilAsk <= st.nil);
    const visibleRecruits = (recruits ?? []).filter(matchesFilters);
    const visiblePortal = (portal ?? []).filter(matchesFilters);
    const topRating = my.players.reduce<number | null>((top, player) =>
      player.pos === positionFilter ? Math.max(top ?? player.ovr, player.ovr) : top, null);
    /* Round 530: a signing slams in at the top of the class feed; a refused
       one ticks in. Older lines keep their key and stay put. */
    const feedLines = feed.slice(0, 4).map((n, i) => (
      <p key={feedSeq.current - i} className={i === 0 ? (n.startsWith('🖊️') ? 'cm-slam font-semibold text-foreground' : 'cm-tick-in') : undefined}>{n}</p>
    ));
    return (
      <div className="space-y-4">
        <CelebrationStyles />
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">The {st.season + 1} class</p>
          {sport.seat && st.seat && justMoved(st.seat, st.season) && <SeatNewProgram name={label(st.myTeam)} />}
          <p className="mt-1 text-xs text-muted-foreground">
            NIL budget: <b className="text-gold">{st.nil}</b> points. High school grades carry scouting error; portal players have real tape.{w.classNote}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-card p-3">
          <label className="min-w-32 flex-1 text-[11px] font-bold text-muted-foreground">
            Position
            <select value={positionFilter} onChange={e => setPositionFilter(e.target.value)} className={`mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-xs text-foreground${sk.focus}`}>
              <option value="">All positions</option>
              {sport.positions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
            </select>
          </label>
          <label className="min-w-32 flex-1 text-[11px] font-bold text-muted-foreground">
            Minimum stars
            <select value={starFilter} onChange={e => setStarFilter(e.target.value)} className={`mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 text-xs text-foreground${sk.focus}`}>
              <option value="">Any stars</option>
              {[2, 3, 4, 5].map(stars => <option key={stars} value={stars}>{stars}+ stars</option>)}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-xs font-bold text-foreground">
            <input type="checkbox" checked={withinBudget} onChange={e => setWithinBudget(e.target.checked)} />
            Within NIL budget
          </label>
          <button onClick={() => { setPositionFilter(''); setStarFilter(''); setWithinBudget(false); }} disabled={!positionFilter && !starFilter && !withinBudget} className={`min-h-11 rounded-lg border border-border px-3 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-50${sk.focus}`}>
            Reset filters
          </button>
          {positionFilter && <p className="basis-full text-xs text-muted-foreground">
            {topRating === null ? `No ${positionFilter} on your current roster` : `Your top ${positionFilter} is rated ${topRating} OVR`}
          </p>}
        </div>
        {sk.feedBox === 'live' ? (
          <div aria-label="Recruiting updates" aria-live="polite" className="h-28 overflow-y-auto rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground [overflow-anchor:none]">
            {feed.length === 0 && <p>Your signings and staff updates will show up here.</p>}
            {feedLines}
          </div>
        ) : feed.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {feedLines}
          </div>
        )}
        {st.depth && st.staffWindow && my.staff && (
          <div className="rounded-2xl border border-border bg-card p-3">
            <p className="text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{w.staffTitle} · pay {sport.payroll(st)} a season</p>
            <p className="mt-0.5 text-center text-[10px] text-muted-foreground">{w.staffNote}</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STAFF_ROLES.map(role => {
                const c = my.staff![role];
                const open = shopRole === role;
                return (
                  <div key={role} className="rounded-xl border border-border/60 bg-background p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{w.roleName[role]}</p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                      {c ? (
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-foreground">{c.name}</span>
                          <span className="block text-[10px] text-muted-foreground">rated {c.rating} · {signed(coordinatorEdge(c.rating))} {END_NAME[role].toLowerCase()} · paid {c.salary}</span>
                        </span>
                      ) : (
                        <span className="min-w-0 font-semibold text-amber-300">Empty. A grad assistant {w.vacantVerb} it ({signed(coordinatorEdge(VACANT_RATING))}).</span>
                      )}
                      <span className="flex shrink-0 gap-1">
                        {c && <button onClick={() => fire(role)} className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold text-muted-foreground hover:border-destructive hover:text-destructive">Let go</button>}
                        <button onClick={() => setShopRole(open ? null : role)} className="rounded-full border border-primary px-2 py-0.5 text-[10px] font-bold text-primary">{open ? 'Close' : c ? 'Shop' : 'Hire'}</button>
                      </span>
                    </div>
                    {open && (
                      <div className="mt-1.5 space-y-1">
                        {st.staffWindow!.market.filter(m => m.role === role).map(m => (
                          <button key={m.id} onClick={() => hire(m)} className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-2 py-1 text-left text-[11px] hover:border-primary/60">
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-foreground">{m.name}</span>
                              <span className="block text-[10px] text-muted-foreground">rated {m.rating} · {signed(coordinatorEdge(m.rating))} · asks {m.salary}</span>
                            </span>
                            <span className="ml-2 shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Hire</span>
                          </button>
                        ))}
                        {st.staffWindow!.market.every(m => m.role !== role) && <p className="text-[10px] text-muted-foreground">Nobody left on the market for this chair.</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <CollegeCareerBadges facts={st} />
        {pastSeasons}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">High school board</p>
            <p role="status" className="mb-2 text-center text-[11px] text-muted-foreground">Showing {visibleRecruits.length} of {recruits?.length ?? 0} high school recruits</p>
            <div className={`${sk.recruitList} space-y-1 overflow-y-auto`}>
              {visibleRecruits.length === 0 && <p className="rounded-lg bg-secondary p-3 text-center text-xs text-muted-foreground">{recruits?.length ? 'No high school recruits match those filters.' : 'No high school recruits left in this class.'}</p>}
              {visibleRecruits.map(r => (
                <button key={r.id} onClick={() => sign(r, false)} className={`flex${sk.tallRows} w-full items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5 text-left text-xs hover:border-primary/60${sk.focus}`}>
                  <span className="min-w-0">
                    <span className={sk.rowName}>{'⭐'.repeat(r.stars)} {r.name}</span>
                    <span className="block text-[10px] text-muted-foreground">{r.pos} · scouted {r.grade} · asks {r.nilAsk} NIL</span>
                    {sport.recruitBadge?.(r)}
                  </span>
                  <span className="ml-2 shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground">Sign</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Transfer portal</p>
            <p role="status" className="mb-2 text-center text-[11px] text-muted-foreground">Showing {visiblePortal.length} of {portal?.length ?? 0} portal players</p>
            <div className={`${sk.recruitList} space-y-1 overflow-y-auto`}>
              {visiblePortal.length === 0 && <p className="rounded-lg bg-secondary p-3 text-center text-xs text-muted-foreground">{portal?.length ? 'No portal players match those filters.' : 'No portal players left in this class.'}</p>}
              {visiblePortal.map(r => (
                <button key={r.id} onClick={() => sign(r, true)} className={`flex${sk.tallRows} w-full items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5 text-left text-xs hover:border-gold/60${sk.focus}`}>
                  <span className="min-w-0">
                    <span className={sk.rowName}>{w.portalName(r)}</span>
                    <span className="block text-[10px] text-muted-foreground">{w.portalDetail(r)}</span>
                    {sport.recruitBadge?.(r)}
                  </span>
                  <span className="ml-2 shrink-0 rounded-full border border-gold px-2.5 py-0.5 text-[10px] font-bold text-gold">Sign</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <button onClick={finishRecruiting} className="mx-auto flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
          <Trophy className="h-4 w-4" /> Close the class, run it back
        </button>
      </div>
    );
  }

  /* Round 1320: the athletic director's view of the league, when this sport binds him. */
  const seatView = sport.seat ? sport.seat.view(st) : null;
  const seatCard = seatOpen && seatView && st.seat && holdsSeat(st.seat);

  return (
    <div ref={seasonEntryRef} className="space-y-4">
      <CelebrationStyles />
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="rounded-full px-3 py-1 font-bold text-white" style={{ background: school.color }}>{school.name}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{w.seasonLabel(st.season)} · {w.roundWord} {st.round}/{sport.rounds}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Record <b className="text-foreground">{my.wins}-{my.losses}</b>{w.recordExtra(my)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Rank <b className="text-primary">#{myRank}</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Strength <b className="text-primary">{strength}</b></span>
      </div>

      {seatView && (
        <SeatSlot
          block={st.seat} view={seatView} offer={!st.seat && st.round === 1 && passedSeason !== st.season}
          onOpen={() => setSeatOpen(true)} onTake={takeSeatOffer} onPass={() => setPassedSeason(st.season)}
        />
      )}

      <div className="flex items-center justify-center gap-0.5 rounded-full bg-secondary p-1 text-xs sm:gap-1">
        {/* Round 728: five tabs, so the icons step aside on a phone. */}
        {([
          ['team', 'Roster', Users],
          ['play', 'Play', ShieldHalf],
          ['schedule', 'Schedule', CalendarDays],
          ['rankings', 'Top 25', ListOrdered],
          ['standings', w.standingsTab, Trophy],
        ] as [Tab, string, typeof Users][]).map(([key, lbl, Icon]) => (
          <button key={key} onClick={() => { setTab(key); setSeatOpen(false); }} className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-1.5 font-semibold transition-all min-[360px]:px-2 sm:px-3', tab === key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            <Icon className="hidden h-3.5 w-3.5 sm:inline" /> {lbl}
          </button>
        ))}
      </div>

      {feed.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
          {/* Round 530: the round's lines tick in. Keyed on the season and the
              round so a new round replays them and a tab switch does not. */}
          {feed.slice(0, 5).map((n, i) => (
            <p key={`${st.season}:${st.round}:${i}`} className="cm-tick-in" style={{ animationDelay: revealDelay(i, 0.05) }}>{n}</p>
          ))}
        </div>
      )}

      {ratingSummary && !seatCard && tab === 'team' && (
        <p className="text-center text-xs text-muted-foreground">{ratingSummary}</p>
      )}

      {seatCard && <SeatCard block={st.seat!} view={seatView!} onBack={() => setSeatOpen(false)} />}

      {!seatCard && tab === 'team' && <CollegeCareerBadges facts={st} />}
      {!seatCard && tab === 'team' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">{school.name} {w.depthChart}, prestige {school.prestige}</p>
          {/* Round 728: the two units and who coaches them. */}
          {my.staff ? (
            <div className="mb-2 grid grid-cols-2 gap-1.5 text-[11px]">
              {STAFF_ROLES.map(role => {
                const c = my.staff![role];
                const u = sport.units(my);
                const val = role === 'OC' ? u.off : u.def;
                const edge = role === 'OC' ? u.offEdge : u.defEdge;
                return (
                  <div key={role} className="rounded-lg border border-border/60 bg-background px-2 py-1.5">
                    <p className="font-bold text-foreground">{END_NAME[role]} <span className="text-primary">{val.toFixed(1)}</span></p>
                    <p className="truncate text-[10px] text-muted-foreground">{w.unitCoach(role, c)} ({signed(edge)})</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mb-2 text-center text-[10px] text-muted-foreground">{w.noStaffYet}</p>
          )}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="block truncate font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.cls} · {'⭐'.repeat(p.stars)}</span>
                  {sport.rosterBadge?.(p)}
                </span>
                <b className="ml-2 shrink-0 text-primary">
                  {p.ovr}
                  {ratingChanges.has(p.id) && (
                    <span className="ml-1 text-[10px] font-semibold text-muted-foreground">
                      ({ratingChanges.get(p.id)})
                    </span>
                  )}
                </b>
              </div>
            ))}
          </div>
        </div>
      )}

      {!seatCard && tab === 'play' && phase === 'postseason' && sport.datedPostseason && (
        <div className="space-y-3">
          <sport.datedPostseason.Body st={st} label={label} onAdvance={advancePostseason} />
          {roundReview}
        </div>
      )}
      {!seatCard && tab === 'play' && phase !== 'postseason' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-gold/40 bg-card p-4 text-center">
            <p className="mb-2 text-sm text-foreground">{w.playIntro(!!st.depth, st)}</p>
            {(() => {
              const window = sport.calendarWindow?.(st, st.round);
              return window && <p data-college-schedule-date className="mb-2 text-xs text-muted-foreground">
                Modeled round window · <CollegeRoundWindowDates {...window} />
              </p>;
            })()}
            {(() => {
              /* Round 1554: a slate set at kickoff knows this week's opponent. */
              const now = sport.fixtures?.(st).find(f => f.round === st.round);
              return now ? (
                <p className="mb-2 text-xs font-semibold text-foreground">
                  This week: {now.home ? 'vs' : 'at'} {label(now.opp)}{now.rivalry ? ' 🔥' : now.conference ? '' : w.nonConf}
                </p>
              ) : null;
            })()}
            {st.depth && (
              <p className={cn('mb-2 text-xs', st.round === sport.rivalryRound ? 'font-bold text-amber-300' : 'text-muted-foreground')}>
                🔥 {w.rivalryNow(st.round === sport.rivalryRound)}: {rivalry(st.myTeam)}.
              </p>
            )}
            <button onClick={playRound} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
              <ShieldHalf className="h-4 w-4" /> {w.playButton(st.round, st.round >= sport.rounds)}
            </button>
            {sport.datedPostseason?.canStart(st) && <p className="mt-2">
              <button type="button" onClick={() => playThrough(undefined, true)} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">
                Start dated postseason
              </button>
            </p>}
            {(() => {
              const rounds = sport.fixtures?.(st).map(fixture => fixture.round)
                ?? (sport.calendarWindow ? Array.from({ length: sport.rounds }, (_, i) => i + 1) : []);
              const choices = rounds.flatMap(round => {
                if (round <= st.round || round >= sport.rounds) return [];
                const date = roundEnd(st, round);
                return date ? [{ round, date }] : [];
              });
              if (!choices.length) return null;
              const selected = choices.find(choice => choice.round === throughRound);
              return <div data-college-date-advance className="mt-3 flex flex-wrap items-end justify-center gap-2 text-sm">
                <label className="grid gap-1 text-left">
                  Last {roundWord} to play
                  <select value={selected?.round ?? ''} onChange={event => setThroughRound(Number(event.target.value) || null)}
                    className="min-h-11 rounded-md border border-border bg-background px-2">
                    <option value="">Choose a date</option>
                    {choices.map(({ round, date }) => <option key={round} value={round}>{shortDate(parseIsoDate(date))} · {w.roundWord} {round}</option>)}
                  </select>
                </label>
                <button type="button" disabled={!selected} onClick={() => { if (selected) playThrough(selected.round); }}
                  className="min-h-11 rounded-md border border-border px-3 font-semibold disabled:opacity-50">Play through date</button>
              </div>;
            })()}
            <p className="mt-2 text-[10px] text-muted-foreground">{typeof w.playFootnote === 'function' ? w.playFootnote(st) : w.playFootnote}</p>
          </div>
          {roundReview}
          {lastGames.length > 0 && (
            <div ref={revealRef} className="rounded-2xl border border-border bg-card p-3">
              <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Around the country</p>
              <div className="grid max-h-48 grid-cols-1 gap-0.5 overflow-y-auto text-[11px] sm:grid-cols-2">
                {/* Round 530: the scoreboard ticks in at a quick step, there
                    are dozens of rows. Keyed on the round so it replays each round. */}
                {lastGames.map((g, i) => (
                  <p key={`${st.round}:${i}`} className={cn('cm-tick-in rounded px-2 py-0.5', (g.home === st.myTeam || g.away === st.myTeam) ? 'bg-gold/10 font-semibold text-foreground' : 'text-muted-foreground')} style={{ animationDelay: revealDelay(i, 0.15, 0.04) }}>
                    {label(g.winner)} beat {label(g.winner === g.home ? g.away : g.home)} {Math.max(g.hs, g.as)}-{Math.min(g.hs, g.as)}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!seatCard && tab === 'schedule' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{school.name} {w.seasonLabel(st.season)} schedule</p>
          {st.depth ? (() => {
            /* Round 728: the schedule screen. The strength of schedule is the
               average strength of everyone actually played, the same number
               the committee reads. */
            const sos = sport.sosTable(st).get(st.myTeam);
            const next = phase === 'postseason' ? null : w.upNext(st, rivalry(st.myTeam));
            const fixtures = sport.fixtures?.(st) ?? [];
            const weekDate = (round: number) => {
              const date = sport.calendarDate?.(st, round);
              return date ? <span data-college-schedule-date className="mr-1 whitespace-nowrap font-normal text-muted-foreground"><time dateTime={date}>{shortDate(parseIsoDate(date))}</time></span> : null;
            };
            const windowDate = (round: number) => {
              const window = sport.calendarWindow?.(st, round);
              return window && <span data-college-schedule-date className="mr-1 font-normal text-muted-foreground"><CollegeRoundWindowDates {...window} /></span>;
            };
            return (
              <>
                <p className="mb-2 text-center text-xs text-muted-foreground">
                  Strength of schedule {sos ? <><b className="text-primary">{sos.sos.toFixed(1)}</b>, #{sos.rank} of {sport.schools.length}</> : w.sosPending}
                </p>
                {sport.calendarDate?.(st, 1) && <p data-college-schedule-date className="mb-1 text-center text-[10px] text-muted-foreground">Simulated dates</p>}
                {sport.calendarWindow?.(st, 1) && <p data-college-schedule-date className="mb-1 text-center text-[10px] text-muted-foreground">Modeled windows for a compressed season</p>}
                <div className={sport.skin.slateList}>
                  {slate.map((g, i) => (
                    <div key={`${g.round}:${i}`} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', g.rivalry ? 'bg-amber-300/10' : '')}>
                      <span className="min-w-0 truncate text-foreground">
                        {w.slateTag}{g.round} {g.home ? 'vs' : 'at'} {label(g.opp)}{g.rivalry ? ' 🔥' : g.conference ? '' : w.nonConf}
                      </span>
                      <span className={cn('ml-2 shrink-0 font-semibold', g.won ? 'text-primary' : 'text-destructive')}>{weekDate(g.round)}{windowDate(g.round)}{g.won ? 'W' : 'L'} {g.us}-{g.them}</span>
                    </div>
                  ))}
                  {/* Round 1554: the rest of a slate set at kickoff, in order; the
                      one line about the next game only where there is no slate. */}
                  {fixtures.map(f => (
                    <div key={`fx:${f.round}`} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px] text-muted-foreground', f.rivalry ? 'bg-amber-300/10' : '')}>
                      <span className="min-w-0 truncate">
                        {w.slateTag}{f.round} {f.home ? 'vs' : 'at'} {label(f.opp)}{f.rivalry ? ' 🔥' : f.conference ? '' : w.nonConf}
                      </span>
                      <span className="ml-2 shrink-0">{weekDate(f.round)}{f.round === st.round ? 'next' : ''}</span>
                    </div>
                  ))}
                  {fixtures.length === 0 && next !== null && <p className="rounded px-2 py-0.5 text-[11px] text-muted-foreground">{next}</p>}
                  {phase !== 'postseason' && sport.calendarWindow?.(st, st.round) && (
                    <ol data-college-schedule-date aria-label="Upcoming round windows" className="space-y-0.5 px-2 py-0.5 text-[11px]">
                      {Array.from({ length: sport.rounds - st.round + 1 }, (_, i) => st.round + i).map(round => (
                        <li key={round}>{w.roundWord} {round} · {windowDate(round)}</li>
                      ))}
                    </ol>
                  )}
                </div>
                <p className="mt-2 text-center text-[10px] text-muted-foreground">{w.scheduleNote}</p>
              </>
            );
          })() : (
            <p className="text-center text-xs text-muted-foreground">{w.scheduleBeforeDepth}</p>
          )}
        </div>
      )}

      {!seatCard && tab === 'schedule' && pastSeasons}

      {!seatCard && tab === 'rankings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">The Top 25</p>
          {(() => {
            const sosTable = st.depth ? sport.sosTable(st) : null;
            const rankCut = typeof w.rankCut === 'function' ? w.rankCut(st) : w.rankCut;
            return sport.rankings(st).slice(0, 25).map((t, i) => (
              <div key={t.id} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', t.id === st.myTeam ? 'bg-gold/10' : '')}>
                <span className={cn(i < rankCut ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                  {i + 1}. {label(t.id)}{i < rankCut ? w.rankMark : ''}
                </span>
                <span className="text-muted-foreground">
                  {t.wins}-{t.losses}
                  {sosTable?.get(t.id) && <span className="ml-2 text-[10px]">SOS #{sosTable.get(t.id)!.rank}</span>}
                </span>
              </div>
            ));
          })()}
          <p className="mt-2 text-center text-[10px] text-muted-foreground">{w.rankingsNote(!!st.depth, st)}</p>
        </div>
      )}

      {!seatCard && tab === 'standings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sport.confs.map(conf => {
              /* Round 1554: a group with nobody in it this season (Notre Dame's,
                 on a season still played the old way) is not drawn. */
              const rows = sport.standings(st, conf);
              if (rows.length === 0) return null;
              return (
                <div key={conf}>
                  <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{sport.confLabel(conf)}</p>
                  {rows.map((t, i) => {
                    const top = t.mark !== undefined ? t.mark !== '' : i < w.standingsCut;
                    const mark = t.mark ?? (i < w.standingsCut ? w.standingsMark : '');
                    return (
                      <div key={t.id} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', t.id === st.myTeam ? 'bg-gold/10' : '')}>
                        <span className={cn(top ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                          {i + 1}. {label(t.id)}{mark}
                        </span>
                        <span className="text-muted-foreground">{t.record}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">{w.standingsNote(!!st.depth, st)}</p>
        </div>
      )}

      <div className="text-center">
        <button onClick={reset} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-destructive">
          <RotateCcw className="h-3 w-3" /> Fire yourself and start over
        </button>
      </div>
    </div>
  );
}
