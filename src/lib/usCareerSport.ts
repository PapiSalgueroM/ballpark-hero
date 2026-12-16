/**
 * Round 900: what a sport hands the one US career board.
 *
 * NflMyCareerBoard, NbaMyCareerBoard, MlbMyCareerBoard and NhlMyCareerBoard
 * were four copies of one 1,090 line file, 83 percent identical. The board is
 * now src/components/us-career/UsCareerBoard.tsx, and everything the four
 * copies really differed in is a field here. A new screen is wired once, in
 * the board; a new sport is one binding (nflCareerSport.ts and its three
 * siblings), never an `if (sport.slug === ...)` inside the board.
 *
 * This file and the board import no sport, and a route reaches only its own
 * binding (scripts/simUsCareerWeight.mjs fences those direct imports). The
 * coach career still loads the NFL engine and the other sports' conquest data
 * on all four routes through usCareerToCoach.ts, as it did before Round 900.
 *
 * The save is untouched by any of this: the four keys, the shape
 * { c, phase, teamQuality, coach } and the restore rule are exactly what
 * they were, and scripts/simUsBoardParity.mjs replays a fixture recorded from
 * the four old boards to hold that.
 */
import type { ComponentType } from 'react';
import type { CareerDraftEntry, PreDraftDescriptor, PreDraftState } from '@/lib/careerPreDraft';
import type { PlayerAppearance } from '@/lib/soccerCareerAppearance';
import type { ProgrammePreparation } from '@/lib/usCareerProgramme';
import type { CareerRival } from '@/lib/careerRival';
import type { InboxBeat, InboxMessage } from '@/lib/careerInbox';
import type { RivalryEvent } from '@/lib/careerRivalryEvents';
import type { RivalryChoiceCard } from '@/lib/careerRivalryChoices';
import type { MoneyAction, MoneyOutcome, MoneySport } from '@/lib/careerMoney';
import type { BadgeDef } from '@/lib/careerBadges';
import type { FaPushArgs, FaWindow } from '@/lib/usCareerFreeAgency';
import type { ExtPushArgs, ExtensionTalk } from '@/lib/usCareerExtension';
import type { UsSport } from '@/lib/usCareerToCoach';
import type { TrainingBank, TrainingSport } from '@/lib/careerTraining';
import type { CareerReviewStats } from '@/lib/usCareerSeasonReview';
import type { RetirementBlock } from '@/lib/careerRetirement';
import type { HallCalibration, HallSpeechBlock, LegacyRead, NumberRetiredBy, UsHallSport } from '@/lib/careerHallOfFame';
import type { UsSeasonSource } from '@/lib/season/us';
import type { CareerIntlBlock, IntlCall, IntlSummerEntry, IntlTournament } from '@/lib/careerIntl';
import type { UsSeasonRating } from '@/lib/usInSeasonRating';

export interface UsCareerTradeDestination {
  id: string;
  label: string;
  chance: number;
  quality: number;
}

export interface UsCareerPracticeResult extends TrainingBank {
  year: number;
  drill: string;
  score: number;
  before: number;
}

/** The part of a season line every sport writes. Each sport adds its own stats. */
export interface UsCareerSeason {
  year: number;
  team: string;
  age: number;
  ovr: number;
  games: number;
  awards: string[];
  teamResult: string;
  championTeam?: string;
  salary: number;
  seasonRating?: UsSeasonRating;
  practice?: UsCareerPracticeResult;
}

/** The part of a career every sport keeps, which is all the board reads by name. */
export interface UsCareerCore {
  /** The world created when a new career is admitted. Older careers may omit it. */
  worldId?: string;
  name: string;
  pos: string;
  team: string;
  year: number;
  age: number;
  ovr: number;
  morale: number;
  pot: number;
  /** Optional on old saves. The year is also the once-per-season bank guard. */
  practice?: UsCareerPracticeResult;
  fanbase: number;
  health: number;
  salary: number;
  contractYears: number;
  seasons: UsCareerSeason[];
  retired: boolean;
  draftPick: number;
  prospect?: PreDraftState;
  earnings: number;
  netWorth?: number;
  dirtyMoney?: number;
  heat?: number;
  suspendedSeasons?: number;
  purchased?: string[];
  appearance?: PlayerAppearance | null;
  yearlyCosts?: number;
  rival?: CareerRival;
  eraId?: string;
  role?: 'starter' | 'backup';
  headlines?: string[];
  phoneInbox?: InboxMessage[];
  karma?: number;
  pendingRivalryEvent?: RivalryEvent | null;
  pendingRivalryChoice?: RivalryChoiceCard | null;
  /** Round 1038: the offseason being dealt (src/lib/usCareerSummer.ts), so a
   *  reload opens on the card it left. Optional: old saves have none. */
  summer?: UsCareerSummer;
  /** Round 1038: the season each card (or story) last fired, the flagship's
   *  format ('story:' plus the story, or the card id). Optional. */
  eventLastFired?: Record<string, number>;
  /** Round 1038: drawn once when a career starts, so two careers with the
   *  same name, position, pick and first year are dealt different summers. */
  summerSalt?: string;
  /** Round 1039: the retirement talk's answers (src/lib/careerRetirement.ts).
   *  Optional: an old save reads as never asked. */
  retirement?: RetirementBlock;
  /** Round 1039: the induction speech, given once. Optional. */
  hallSpeech?: HallSpeechBlock;
  /** Round 1039: the club that retired the number on a deck card. Optional. */
  numberRetiredBy?: NumberRetiredBy;
  /** Round 1051: the legacy calibration this career retired on, stamped once
   *  at retirement (src/lib/careerHallOfFame.ts). Optional: a retired save
   *  with none retired before the round and is read on calibration 1. */
  hallCal?: HallCalibration;
  /** Round 1541: the international summers he answered (src/lib/careerIntl.ts).
   *  Optional: an old save, and a career never called, carries none. */
  intl?: CareerIntlBlock;
}

/** Round 1541: a sport's international summers, the face the board reads from
 *  Round 1544 (src/lib/nbaCareerIntl.ts is the NBA's). */
export interface UsIntlSport<C> {
  /** The call waiting on an answer after his last season, or null. */
  pending(c: C): IntlCall | null;
  /** Go or rest; mutates c. Null when nothing is pending. */
  answer(c: C, choice: 'go' | 'rest'): { row: IntlSummerEntry; tournament: IntlTournament | null } | null;
  /** The house repair on load; whether anything changed. */
  repairOnLoad(c: C): boolean;
  /** Round 1544: the tournament of a summer he went to, played again from the
   *  save (nothing of it is stored), or null when it no longer agrees with the
   *  summer's row, which stays the record. */
  tournamentOf(c: C, year: number): IntlTournament | null;
  /** The Trophy Case's medal rows. */
  trophyRows(c: C): { label: string; n: number; years: number[] }[];
  medalCount(c: C): number;
  summersOf(c: C): IntlSummerEntry[];
  /** An edition's name, year and host, or its projected line, from the ledger. */
  editionLabel(id: string): string;
  /** The rules behind the page's ?, built from the bind's constants. */
  helpRules(): string[];
  /** Round 1544: the words the call card and the result screen print for an edition, at his age that summer. */
  summerNotes(editionId: string, age: number): IntlSummerNotes;
}

/** Round 1544: what the national team's two screens print, written by the sport so the screens import none. */
export interface IntlSummerNotes {
  /** "the 2004 Olympics in Athens" */
  label: string;
  /** the chance he comes home hurt that summer, whole percent, and what it costs in words */
  knockPct: number;
  hurtCost: string;
  /** a line when the game draws the field (an edition still to come, or the game's own), else null */
  fieldNote: string | null;
  /** a line when the game plays the edition in another format, else null */
  playedAsNote: string | null;
  /** the real tournament was played (so its groups and results here are this career's own) */
  happened: boolean;
  /** the nation he plays for, as the tournament names it */
  nation: string;
  /** his numbers a game in words: [key on the summer row's avg, word] */
  statWords: readonly (readonly [string, string])[];
}

/** Round 1544 (the lead's ruling L5): what the binding holds of a sport's
 *  international summers. The board reads the gate synchronously and loads
 *  the whole face (the ledger, the bracket runner, the words) only when a
 *  career meets a call or its save carries a summer. */
export interface UsIntlLazy<C> {
  /** The summer whose call waits on an answer after his last season, or null: no ledger needed. */
  pendingYear(c: C): number | null;
  /** The curtain's line when a call is waiting, or null. */
  curtainLine(c: C): string | null;
  /** The whole face, in its own chunk. */
  load(): Promise<UsIntlSport<C>>;
}

/** Round 1038: one offseason's cards, as ids, and how many are answered. */
export interface UsCareerSummer {
  year: number;
  ids: string[];
  at: number;
  /** How many dealt cards were skipped because the career moved past them.
   *  Every skip sits before `at`, so the board counts 'card N of M' over the
   *  cards you actually get. Optional: a summer with no skip has none. */
  gone?: number;
}

/** Round 1038: how a sport deals its offseason. cards 1 with cooldowns off
 *  is the one-card offseason every US career had before this round, draw for
 *  draw (the parity replay mounts each binding that way). */
export interface UsSummerKnob {
  /** Most cards one offseason deals. */
  cards: number;
  /** Whether a card sits out its cooldown after it fires. */
  cooldowns: boolean;
  /** Seasons an untagged card (the base and corruption cards) rests. */
  fallbackCooldown: number;
}

export interface UsCareerArchetype { id: string; label: string; desc: string }
export interface UsCareerEra { id: string; label: string; blurb: string }
export interface UsCareerLegacy { score: number; verdict: string; hof: boolean; bullets: string[]; standout?: LegacyRead['standout'] }

/** One crossroads card. `apply` writes the choice onto the career and returns the feed line. */
export interface UsCareerEvent<C> {
  id: string;
  title: string;
  body: string;
  options: { label: string; effect: string; apply: (c: C, rng: () => number) => string }[];
  /** Round 1038: the tags the life decks carry (Rounds 917 to 920), read by
   *  the summer's cooldown ledger, and the press room's mark. All optional. */
  category?: string;
  cooldown?: number;
  story?: string;
  press?: 'big' | 'small';
  /** Round 1038: set on the corruption deck's cards; the summer deals them as card 1 only. */
  corruption?: boolean;
}

/** One thing in the shop. The seven aisles are the same in every sport. */
export interface UsShopItem {
  id: string;
  name: string;
  emoji: string;
  category: string;
  cost: number;
  yearly?: number;
  desc: string;
  oneTime: boolean;
  minNetWorth?: number;
  minFanbase?: number;
  requiresDirty?: boolean;
  effect?: string;
}

/** What the create screen draws. */
export interface UsCareerCreate {
  /** The name a player who types nothing is given. */
  defaultName: string;
  defaultPos: string;
  /** Every position, in the order the buttons are drawn. */
  positions: string[];
  /** The grid the position buttons sit in, and each button's own classes:
   *  five positions fit a row that eight or eleven do not. */
  positionGridClass: string;
  positionButtonClass: string;
  eras: UsCareerEra[];
  /** The mark on the present day era button. The throwback is always the same. */
  eraEmoji: string;
  /** The colour behind the face on the create screen and on the hub. */
  clubColor: string;
  archetypes: Record<string, UsCareerArchetype[]>;
}

export function usCareerArchetypeForPosition(
  create: Pick<UsCareerCreate, 'positions' | 'archetypes'>, position: unknown, id: unknown,
): UsCareerArchetype | undefined {
  if (typeof position !== 'string' || !create.positions.includes(position)) return undefined;
  return create.archetypes[position]?.find(archetype => archetype.id === id);
}

/**
 * One sport's binding. C is the sport's own career state and L its season
 * line; the board holds them as the core shapes above and hands them back to
 * these functions untouched.
 *
 * Every function that takes an rng is given Math.random by the board, in the
 * order the old boards drew: the fixture is seeded, and one draw added, dropped
 * or moved turns the replay red.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface UsCareerSport<C extends UsCareerCore = any, L extends UsCareerSeason = any> {
  /** 'nfl', which is also the id the coach career runs on. */
  slug: UsSport;
  /** 'NFL', as the two confirmations print it. */
  label: 'NFL' | 'NBA' | 'MLB' | 'NHL';
  /** The localStorage key, verbatim: `{slug}-my-career-save-v1`. */
  saveKey: string;
  /** 'nfl-my-career': the completion slug, and the route with a slash in front. */
  gameSlug: string;
  /** 'NFL My Career', for the share button. */
  gameName: string;
  /** How long round one of this sport's draft is. */
  firstRoundEnd: number;
  create: UsCareerCreate;
  practiceLabel: string;
  loadTraining(pos: string): Promise<TrainingSport>;
  PracticeRoom?: ComponentType<{ career: C }>;

  preDraft(eraId: string): PreDraftDescriptor;
  /** Optional on one binding; no sport or data import enters the shared board. */
  historicalDraft?: {
    label: string;
    policyForEra(eraId: string): string | undefined;
    enableNewCareer(c: C): void;
    available(c: C): boolean;
    Panel: ComponentType<{ career: C; onBack: () => void }>;
  };
  prospectRatings(arch: UsCareerArchetype, rng: () => number): { rating: number; pot: number };

  /* The engine. */
  startCareer(name: string, pos: string, arch: UsCareerArchetype, rng: () => number, appearance: PlayerAppearance, eraId: string, entry?: CareerDraftEntry): C;
  rollTeamQuality(prev: number | null, rng: () => number, career?: C): number;
  assignRole(c: C, teamQuality: number, rng: () => number): string;
  campBattle(c: C, teamQuality: number, rng: () => number): string | null;
  simSeason(c: C, teamQuality: number, rng: () => number, inSeasonRating?: boolean, programme?: ProgrammePreparation | null): { line: L; notes: string[] };
  progress(c: C, rng: () => number, seasonRating?: UsSeasonRating): string[];
  drawEvent(c: C, rng: () => number): UsCareerEvent<C>;
  /** Round 1038: every card drawEvent could have picked, built with the same
   *  draws, so a dealt card can be found again by id. */
  eventDeck(c: C, rng: () => number): UsCareerEvent<C>[];
  /** Round 1038: how this sport deals its offseason. */
  summer: UsSummerKnob;
  shouldRetire(c: C): boolean;
  legacyOf(c: C): UsCareerLegacy;
  teamLabelOf(abbr: string, eraId?: string): string;
  statLine(s: L, pos: string): string;
  reviewStats(s: L, pos: string): CareerReviewStats;
  /** The season line a banned year writes. Its keys and their order are on
   *  the save, so each sport builds its own. */
  suspendedLine(c: C): L;
  /** The feed line a banned year opens with. */
  suspendedNote: string;

  bullpenRole?: {
    options(c: C): readonly ('usual' | 'setup' | 'closer')[];
    current(c: C): 'setup' | 'closer' | null;
    set(c: C, role: 'usual' | 'setup' | 'closer'): C;
  };
  goalieTandem?: {
    available(c: C): boolean;
    current(c: C): boolean;
    set(c: C, enabled: boolean): C;
  };
  passingDownRole?: {
    available(c: C): boolean;
    current(c: C): boolean;
    completed(c: C, year: number, team: string): boolean;
    set(c: C, enabled: boolean): C;
  };
  qbRunPlan?: {
    available(c: C): boolean;
    current(c: C): boolean;
    completed(c: C, year: number, team: string): boolean;
    set(c: C, enabled: boolean): C;
  };
  battingApproach?: {
    available(c: C): boolean;
    current(c: C): boolean;
    completed(c: C, year: number, team: string): boolean;
    set(c: C, enabled: boolean): C;
  };

  restPlan?: {
    available(c: C): boolean;
    current(c: C): boolean;
    completed(c: C, year: number, team: string): boolean;
    set(c: C, enabled: boolean): C;
    games(c: C): number;
  };

  /* Contracts. */
  tradeRequest?: {
    allowRelease?: true;
    available(c: C): boolean;
    receipt(c: C): string | null;
    destinations(c: C): UsCareerTradeDestination[];
    settle(c: C, kind: 'trade' | 'release', preferredTeam?: string): { teamQuality: number | null; note: string; freeAgency: boolean } | null;
  };
  rosterPriority?: {
    boost(c: C, quality: number): number;
    receipt(c: C): { before: number; boost: number } | null;
    request(c: C, quality: number): number | null;
    cancel(c: C, quality: number | null): number | null;
  };
  buildExtension(c: C, rng: () => number): ExtensionTalk;
  extPushArgs(c: C, rng: () => number): ExtPushArgs;
  buildFaWindow(c: C, incumbentQuality: number, rng: () => number): FaWindow;
  freeAgencyContact?: {
    teams(c: C): { id: string; label: string }[];
    contact(c: C, w: FaWindow, team: string, incumbentQuality: number): FaWindow;
  };
  faPushArgs(c: C, rng: () => number): FaPushArgs;
  /** "franchise", "club" or "team": what the market calls who is bidding. */
  faSportNoun: string;
  /** What the extension card calls a year of play. */
  seasonWord: string;

  /* Money and the shop. */
  money: MoneySport<C>;
  moneyAct(c: C, action: MoneyAction): MoneyOutcome;
  moneyWealth(c: C): number;
  shopItems: UsShopItem[];
  buyItem(c: C, itemId: string): { state: C; log: string } | null;
  /** Round 422's repair on load: rebuild a balance the old upkeep bug drove
   *  below zero. Each sport has its own (its own take home rate and its own
   *  price list). A healthy save comes back untouched. */
  repairNetWorth(c: C): C;
  heatLabel(h: number): { label: string; tone: string; blurb: string };
  /** Who is watching, above the heat meter. */
  heatTitle: string;

  /* The paper, the gram, the badges. */
  headlinesFor(c: C, line: L): string[];
  followers(c: C): number;
  fanComments(c: C): string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  badges: BadgeDef<any>[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  earnedBadges(c: C): BadgeDef<any>[];

  /* The inbox and the rival. */
  draftNightInbox(c: C): unknown;
  unreadInboxCount(c: C): number;
  answerInbox(c: C, msgId: string, choiceIdx: number): string | null;
  calendar: InboxBeat[];
  dismissRivalryEvent(c: C): { state: C; lines: string[] };
  resolveRivalryChoice(c: C, choiceIdx: number, rng: () => number): { state: C; line: string } | null;

  /* The words and numbers the four boards really differed in. */
  /** Championships won: rings in three sports, Cups in the NHL. */
  ringsOf(c: C): number;
  /** "ring" or "Cup", for the trophy case, the rival card and the hub. */
  ringWord: string;
  /** The label under that count on the My Player screen: "rings" or "Cups". */
  ringsLabel: string;
  /** The honours the Trophy Case box counts. */
  honours(c: C): { label: string; n: number }[];
  /** The depth chart badge on the hub: "⭐ Starter", "🪑 Second unit". */
  roleBadge(c: C): string;
  /** Everything after "Career so far: " under the Play button. */
  careerSoFar(c: C): string;
  /** The second pill on the retirement card, for a Hall of Famer and for everyone else. */
  hallLine(hof: boolean): string;
  /** The share button's text on the retirement card. */
  shareText(c: C, legacy: UsCareerLegacy): string;
  /** Whether the retirement card draws the player's face. Only the NFL board
   *  ever did, so only the NFL binding says yes (Round 900 moved the boards
   *  and changed nothing a player sees). */
  retirementAvatar: boolean;
  /** Round 1039: the retirement talk, the farewell season and the Hall of
   *  Fame (src/lib/careerHallOfFame.ts). Optional, so the parity replay can
   *  mount a binding without it and play the old board draw for draw. */
  hall?: UsHallSport<C>;
  /** Round 1541: the international summers (src/lib/careerIntl.ts). Optional: a
   *  binding without it never calls anyone up, which is the NFL, MLB and NHL
   *  today; the board reads it from Round 1544, through the static gate, and
   *  loads the rest on demand (UsIntlLazy). */
  intl?: UsIntlLazy<C>;
  /** Round 1048: the Season Center's numbers for this sport (src/lib/season/us.ts), loaded when he first
   *  watches a season. Optional: a binding without it shows no button, which is the NHL today (baseball
   *  was bound in Round 1212). */
  loadSeasonCentre?: () => Promise<UsSeasonSource>;
  loadSeasonRecorder?: (career: C) => Promise<(career: C, line: L) => void> | null;
  /** Round 1048: why the coming season has no game by game view (its real length is not the one this
   *  career plays), or null. Tiny and eager, from src/data/usSeasonLengths.ts. Absent: never held.
   *  Round 1212: handed who is asking as well (his position and his club of that season), for a position
   *  or a club the view cannot show yet. A binding that takes fewer arguments ignores the rest. */
  seasonCentreHeld?: (year: number, eraId?: string, who?: { pos: string; team: string }) => string | null;
  /** An explanation shown alongside the option to replay a saved regular season. */
  seasonCentreReviewNote?: (row: L, pos: string) => string;
  /** A read-only team postseason replay of a supported saved season. */
  canReplayPlayoffs?: (career: UsCareerCore, row: UsCareerSeason) => boolean;
}
