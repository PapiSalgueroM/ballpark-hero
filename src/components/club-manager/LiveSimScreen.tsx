import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { activeWarmups, warmupRemaining, WARMUP_LIMIT, WARMUP_MINUTES, WARMUP_SAVING } from '@/lib/clubManagerTouchline';
import { DoubleSubPlanner } from './DoubleSubPlanner';
import { Pause, Play, FastForward, Users, ArrowLeft, ArrowLeftRight, Gauge, X } from 'lucide-react';
import {
  FORMATIONS, MENTALITIES, slotPosition, pitchLineOf, resolveXI, extraTimeCall,
  modernFaCupMatch, emergencyKeeperOptions, matchCaptainAt, matchKeeperAt, liveStatsAt, myOnPitchAt, oppOnPitchAt, benchFor, changeRoom, liveGoneIds, savedLiveMinutePlus, dismissalTrigger, fitnessBenchTrigger, lateEqualizerTrigger,
} from '@/lib/clubManager';
import { liveFeed, liveShapeAt, squadNumbers } from '@/lib/clubManagerLivePresentation';
import { validShirtNumber } from '@/lib/clubManagerShirtNumbers';
import type {
  CareerState, CMPlayer, LiveMatch, MatchWeekReport, MatchStats, Mentality, TalkTone,
  LiveChange, LiveFeedEvent, FormationSlot,
} from '@/lib/clubManager';
/* Round 781: the clock label, the board aware "has it happened", and the tie on a second leg. */
import { minuteLabel, playedBy, secondLegContext } from '@/lib/clubManager';
import { HalftimeScreen } from '@/components/club-manager/HalftimeScreen';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import { ShootoutKicks } from '@/components/club-manager/ShootoutKicks';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { cardsAndSubsAt, liveLines, reportLines } from '@/lib/clubManagerMatchCentre';
import type { CardsAndSubs } from '@/lib/clubManagerMatchCentre';
import { LivePitchPlayer, useLiveSimMotion } from '@/components/club-manager/LiveSimMotion';
import type { MotionEvent } from '@/components/club-manager/LiveSimMotion';
/* Round 1101: the pitch itself is the shared part now. New imports go on their own lines: the two
   above are anchors a harness swaps by exact text. */
import { ACTION_SPAN, BEAT_SPAN, NET_AT } from '@/components/pitch-motion/contract';
import type { PitchFigure, PitchInput, PitchSide } from '@/components/pitch-motion/contract';
import { goalWindow } from '@/components/pitch-motion/motion';
import { PitchSurface, pitchSpot } from '@/components/pitch-motion/PitchSurface';
import { CelebrationStyles } from '@/components/club-manager/CelebrationStyles';
import { cueManThere, pitchBeatAt, pitchPlan, pitchScene, pitchSceneKey } from '@/components/pitch-motion/scene';
import { livePhase, MatchFocus, MatchViewButton, useCompactMatch } from '@/components/club-manager/CompactMatch';
import { figureLook } from '@/components/pitch-motion/look';
/* Round 1146: the mark after a goal, the report's own. */
import { scorerMark } from '@/lib/clubManagerScorerLine';
import type { GoalMarks } from '@/lib/clubManagerScorerLine';
import { cmVarEventWaiting, cmVarPlayWaiting, cmVarCanAnnounce, cmVarPlayedReviewIds, cmVarLabel, cmVarKindsOf } from '@/lib/clubManagerVar';
import { readCustomShape, type CustomShapePoint } from '@/lib/clubManagerPositions';
import { ClubManagerVarReview } from '@/components/club-manager/ClubManagerVarReview';
import { OpponentShape, recordedShape } from './OpponentShape';
import { inFixtureOrder, mineFirstOfReport, myClubFirst, pitchInitials, pitchName } from '@/lib/cmMatchDisplay';
import { LiveTacticsPanel } from '@/components/club-manager/LiveTacticsPanel';
import { MarkingReview } from './MarkingReview';
import { FlankPlayReview } from '@/components/club-manager/FlankPlayReview';
import { ReturnPressReview } from '@/components/club-manager/ReturnPressReview';
import { PhaseShapeReview } from '@/components/club-manager/PhaseShapeReview';
import { RehearsedCornerReview } from '@/components/club-manager/RehearsedCornerReview';
import { DefensiveCornerReview } from '@/components/club-manager/DefensiveCornerReview';
import { DismissalPrompt } from '@/components/club-manager/DismissalPrompt';
import { FitnessBenchPrompt } from '@/components/club-manager/FitnessBenchPrompt';
import { LateEqualizerPrompt } from '@/components/club-manager/LateEqualizerPanel';
import type { LateEqualizerChoice } from '@/lib/clubManagerLateEqualizer';

/**
 * Round 158: the Live Sim. His words, the ones he said to really pay
 * attention to: "both sides with each of their formations start and then u
 * see the little circles moving about... people can choose the speed of
 * that... there should be stats counter there with gx and also momentum
 * graph... as manger u can see ur players and make subs and see their
 * stamina".
 *
 * Round 504, his words again: "Ball at players' feet, both teams with names
 * and numbers on their dots, players cover the whole pitch, throw ins,
 * corners and fouls exist. Live stats visible during play, subs and tactics
 * at any moment, the AI opponent also subs."
 *
 * What it is: a 2D walk through the match the engine has already committed,
 * never a second simulation. The engine decides each half as a stream (goals,
 * chances, corners, throw ins, fouls, cards, an injury, the other dugout's
 * subs, every one with a minute), the first at kick off and the second when
 * the manager sends them back out, and this screen walks liveFeed(live) with
 * a clock. The stats strip is liveStatsAt(live, minute), the same function
 * the report's stats block is counted with, so the counter at the final
 * whistle and the number on the report are one number by construction.
 *
 * A change at any minute (tap one of your dots, bring somebody on or change
 * the shape) goes to the engine through onChange, which keeps everything at
 * or before that minute and redraws the rest of the half. The interval is
 * still the real dressing room (HalftimeScreen, embedded). onStartSecondHalf
 * draws the second half; onSecondHalf FINISHES the match at the final whistle
 * and lands the report.
 *
 * Round 670: a level Champions League decider does not finish at 90. At 90 the
 * viewer calls onStartExtraTime once, the engine draws the thirty minutes on
 * the latest save when they are due (never decided here), and the viewer
 * reads the answer off live.et: extra time runs the clock on to 120 before
 * onSecondHalf, and no extra time finishes the match at 90.
 *
 * Round 781: the board is football. Each period's clock runs on past its
 * last minute by the board the engine drew for it (live.added), reading
 * 45+2' and 90+4', and a line in the board (minute 90, plus 3) fires when the
 * clock reaches 90+3, not at 90. The whistle, the interval and the question
 * at the end of the ninety all move to the end of the board. A change made in
 * the board is filed at the period's last minute with its plus, and the
 * engine draws the rest of that board again off it (recutBoard).
 *
 * Round 1101: the choreography between events (who is carrying the ball, both
 * sides holding their shape around it, the walk back for a kick off, the
 * corner swung in) is theatre, and it is no longer drawn in this file. It is
 * the shared pitch in src/components/pitch-motion: stagePitchInput hands it
 * this period's feed, pitchPlan and pitchScene say where everybody stands at
 * the clock, off a generator keyed on the match, and this file draws no
 * random number at all. The score, the scorers and every event minute are the
 * sim's own. The screen never lies about the sim; it is allowed to dance around it.
 */

type Stage = 'first' | 'interval' | 'second' | 'extra' | 'done';
type Side = 'me' | 'opp';

/** One man on the grass before he is placed: who he is and the slot his shape gives him. */
interface Man {
  key: string;
  slot: FormationSlot;
  base?: CustomShapePoint;
  /** Last name, or '' for an opposition with no named eleven. */
  label: string;
  name?: string;
  number: number;
  assignedNumber?: number;
  /** Mine only. */
  id?: string;
  side: Side;
  /** A man the game made up, tagged the way the ratings sheet tags him. */
  gen?: boolean;
}
/** A run of banner or event line text; `gen` hangs the MADE UP tag after it. */
interface Seg { t: string; gen?: boolean; }
interface Banner { segs: Seg[]; club: string; tone: Side | 'none'; }
/** Round 1101: a goal that is playing out on the pitch. The card rises with it when the ball is in the net. */
interface GoalMoment { key: string; at: number; side: Side; segs: Seg[]; club: string; nth: number; season: number | null; line: LogLine; }
/** Round 1101: the one panel that can be open beside (or, on a phone, over the foot of) the pitch. */
type Panel = 'stats' | 'squad' | 'help' | 'kicks' | 'tactics' | 'moments';
/** Round 1101: one line of the match as it was announced, for the list beside the pitch on a wide screen. */
interface LogLine { key: string; at: string; segs: Seg[]; highlight?: string; }

interface LiveSimScreenProps {
  onPenaltyMode?: (enabled: boolean) => void;
  career: CareerState;
  live: LiveMatch | null;
  report: MatchWeekReport | null;
  clubColor: string;
  positionNotice?: string | null;
  onSub: (outId: string, inId: string) => void;
  onShape: (m: Mentality) => void;
  onTalk: (tone: TalkTone | null) => void;
  /** Round 504: finishes the match (the page passes resumeMatch). Called once,
   *  at the final whistle: at 90, or at the end of extra time (Round 670). */
  onSecondHalf: () => void;
  onExit: () => void;
  /** Round 504: draws the second half when they go back out. */
  onStartSecondHalf: () => void;
  /** Round 670: called once when the clock reaches 90. The engine draws extra
   *  time on the LATEST save when it is due and leaves the save alone when it
   *  is not; the viewer then reads live.et to know which it was. */
  onStartExtraTime: () => void;
  /** Round 504: a sub or a shape change at a minute of the half being played.
   *  Round 781: with how far into the board it was made, when it was. */
  onChange: (minute: number, change: LiveChange, plus?: number) => void;
  /** Round 504: tells the save where the clock stands (the interval, the
   *  page going hidden), so a reload resumes from there rather than from
   *  the last change. Never called on a tick. */
  onMark: (minute: number, plus?: number) => void;
  onDismissal?: (minute: number, plus: number | undefined, action: 'apply' | 'keep') => boolean;
  onFitnessBench?: (minute: number, action: 'apply' | 'keep') => boolean;
  onLateEqualizer?: (minute: number, choice: LateEqualizerChoice) => boolean;
}

const SPEEDS = [0.5, 1, 2, 4] as const;
/** Sim minutes per real second at 1x. 0.5 makes a match about three minutes. */
const BASE_RATE = 0.5;
/** Round 1101: the last stretch of a goal's action, from the ball in the net to the end of the action. */
const GOAL_HOLD_SPAN = ACTION_SPAN - NET_AT;
/** How long that stretch stays on screen, in real seconds, by speed: 2.5 at 1x to read the card, shorter
 *  the faster the match is being watched. A tap on the card always ends it. */
const GOAL_HOLD_SECONDS: Record<number, number> = { 0.5: 2.5, 1: 2.5, 2: 1.8, 4: 1.2 };
/** A line's place on the clock: its minute plus how far into the board it sits. */
const placeOf = (e: { minute: number; plus?: number }) => e.minute + (e.plus ?? 0);
/** A line the pitch can play out: a goal, a shot or a save. */
const isChance = (e: { kind: string }) => e.kind === 'goal' || e.kind === 'shot' || e.kind === 'save';
/** One line's key: what the banner effect remembers it by, and what the plan's start times are looked up by. */
const lineKey = (e: { kind: string; side: string; minute: number; plus?: number; text: string }) => `${e.kind}:${e.side}:${e.minute}${e.plus ? `+${e.plus}` : ''}:${e.text}`;
/* Round 1218 fix: a goal a review rules out is DRAWN before its review. The engine keeps no shot for it (it counts
   for nothing), so the pitch is handed one line in its place, by the man the review names at the review's minute.
   The plan stages it as a shot (what follows it is the defending side's restart, never a kick off) and the screen
   plays it as a goal (the ball goes in). Nothing else here reads it: not the score, not the stats, not a card. */
type RuledOutChance = LiveFeedEvent & { ruledOut: string };
/** A review that takes a goal away. */
const isRuledOut = (e: LiveFeedEvent): boolean => e.kind === 'var' && e.side !== 'none' && e.review?.incident === 'goal' && e.review.decision === 'disallowed';
/** How many clock places before the whistle a ruled out goal still has the room to be played with its ball in the
 *  net before the period ends (an action may start 0.9 after its place and the ball is in 0.756 after that). */
const RULED_OUT_ROOM = 2;
const ruledOutChance = (e: LiveFeedEvent): RuledOutChance => ({ minute: e.minute, ...(e.plus ? { plus: e.plus } : {}), side: e.side, kind: 'shot', text: e.text, ruledOut: e.review!.id });
/** The review a staged line stands for, or null for a line of the feed. */
const ruledOutOf = (e: object): string | null => (typeof (e as Partial<RuledOutChance>).ruledOut === 'string' ? (e as RuledOutChance).ruledOut : null);
/** The key the screen remembers that goal's action by. Its third field is the minute, like every fired key. */
const ruledOutKey = (e: LiveFeedEvent) => `ruledout:${e.side}:${e.minute}:${e.review?.id ?? ''}`;
/**
 * Round 1146: a goal as this screen announces it (the pill, the goal card and the list beside the pitch all
 * print these runs): the lead words, the scorer, the minute, then the mark a match report prints after it,
 * from the report's own function, so a penalty reads (P) here exactly where the full time report has it.
 */
export function goalSegs(lead: string, who: Seg, at: { minute: number; plus?: number }, marks: GoalMarks): Seg[] {
  const mark = scorerMark(marks);
  return [{ t: lead }, who, { t: ` ${minuteLabel(at)}` }, ...(mark ? [{ t: mark }] : [])];
}
/**
 * Round 1146: the goal card's own line. The card holds 296 px of text at every width, and "GOAL! Own goal, "
 * or "GOAL! Penalty, " in front of an ordinary name with its minute and its mark ran to 320 to 355, so the
 * ellipsis ate the mark and often the minute. On the card a goal that wears a mark therefore drops the words
 * the mark already says. The pill and the list beside the pitch have the room and keep the long form.
 */
export function cardSegs(segs: Seg[]): Seg[] {
  return segs.length > 3 ? [{ t: 'GOAL! ' }, ...segs.slice(1)] : segs;
}
/**
 * Round 1146: who a goal line names. An own goal names the man who put it in, and he plays for the OTHER
 * side, so that is the side his name is looked up on (`named` tags a made up man of the opposition). Kept
 * out of the component so a test can hold which side is asked: nothing else on the screen would notice.
 */
export function goalScorerSeg(e: { og?: boolean; text: string }, side: Side, who: Seg, named: (side: Side, name: string) => Seg): Seg {
  return e.og && e.text ? named(side === 'me' ? 'opp' : 'me', e.text) : who;
}
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
/** The shape a nameless opposition lines up in: 4-4-2. */
const DEFAULT_OPP_FORMATION = 1;


/* Round 1568 (closing check): while the stage is up, Tab and Shift+Tab go round the stage and whatever is drawn
   over it, and never reach the page under it. Before this, two Shift+Tab presses from Back put the focus on the
   page's sign up button under the stage, and Enter opened a dialog nobody could see that also took the pointer
   from the match. A control outside the stage is a stop only when the outermost layer around it sits above the
   stage's own and is on the screen (the cookie notice at 60 while it waits for an answer, the toasts), so the
   notice stays reachable and the site's bar (50), its dialogs and its skip link do not. The stage's keydown listener calls this for every Tab: it moves
   the focus itself and keeps the browser's own move from happening, so nothing under the stage takes the focus
   even for a moment (a page control taking it would scroll the page under the stage). */
const TAB_STOPS = 'a[href],area[href],button,input,select,textarea,iframe,summary,[tabindex],[contenteditable="true"]';
function tabRoundTheStage(e: KeyboardEvent, stage: HTMLElement) {
  const from = document.activeElement ?? document.body;
  /* a dialog of its own outside the stage keeps its own Tab */
  const own = from.closest('[role="dialog"],[role="alertdialog"]');
  if (own && own !== stage && !stage.contains(own)) return;
  const stageLayer = Number(getComputedStyle(stage).zIndex) || 0;
  const layers = new Map<Element, Element | null>();
  /* the outermost positioned element around el (el itself included) that sets a z-index, or null when none does */
  const outerLayer = (el: Element | null): Element | null => {
    if (!el || el === document.body) return null;
    if (layers.has(el)) return layers.get(el) ?? null;
    let layer = outerLayer(el.parentElement);
    if (!layer) {
      const s = getComputedStyle(el);
      if (s.position !== 'static' && s.zIndex !== 'auto') layer = el;
    }
    layers.set(el, layer);
    return layer;
  };
  /* over the stage: in a layer above the stage's own that is on the screen. The site's skip link sits at 100 but is
     parked above the window until it has the focus, and it leads into the page under the stage, so it is not one. */
  const overStage = (el: Element) => {
    const layer = outerLayer(el);
    if (!layer || !(Number(getComputedStyle(layer).zIndex) > stageLayer)) return false;
    const r = layer.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  };
  const stops = [...document.querySelectorAll<HTMLElement>(TAB_STOPS)].filter(el =>
    el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled
    && (stage.contains(el) || overStage(el))
    && !el.closest('[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
  e.preventDefault();
  if (!stops.length) { stage.focus({ preventScroll: true }); return; }
  let at = stops.indexOf(from as HTMLElement);
  if (at !== -1) at += e.shiftKey ? -1 : 1;
  /* focus on something that is not a stop (the stage box itself, the notice's own box): the nearest stop that way */
  else if (e.shiftKey) at = stops.reduce((last, s, i) => (from.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_PRECEDING ? i : last), -1);
  else at = Math.max(0, stops.findIndex(s => from.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING));
  stops[((at % stops.length) + stops.length) % stops.length].focus();
}

function initialStage(career: CareerState, live: LiveMatch | null, report: MatchWeekReport | null): Stage {
  if (report) return 'done';
  if (!live) return 'first';
  const m = live.minute ?? 0;
  if (live.et && m >= live.et.from) return 'extra';
  if (live.h2Drawn && m >= 46) return 'second';
  const added = savedLiveMinutePlus(live);
  if (m === 45 && live.dismissalPlan && dismissalTrigger(career, m, added)) return 'first';
  if (m === 45 && added !== undefined && added < (live.added?.h1 ?? 0)) return 'first';
  if (m >= 45) return 'interval';
  return 'first';
}

/**
 * Everyone on the grass at a minute, both sides, in slot order. A man sent
 * off, or down injured and not yet replaced, is not on it. After a sub the
 * new man is (that was the bug this round fixed: the dots never changed).
 */
function menAt(career: CareerState, live: LiveMatch | null, report: MatchWeekReport | null, minute: number, plus?: number, mineAt: number = minute): { mine: Man[]; theirs: Man[] } {
  /* Round 781: a red or an injury in the board takes its man off at its own plus, not at the minute's start. */
  /* Release AR: `minute` and `plus` are where the changes that come off the clock are read (their
     substitutions, a red card, a man going down), and the viewer holds them while a chance is playing.
     `mineAt` is the minute on the clock itself, for my own substitutions, which are on the grass at once. */
  const gone = playedBy(minute, plus);
  const mine: Man[] = [];
  const theirs: Man[] = [];
  /* The shape the eleven kicked off in, whatever the tactics tab says now. Round 1522: or the one a change during
     the match put them in by this minute (the order myOnPitchAt hands back reads in it). */
  const myShape = live ? liveShapeAt(live, mineAt + 1) : null;
  const myIndex = myShape?.formationIndex ?? live?.formationIndex ?? career.formationIndex;
  const myFormation = FORMATIONS[myIndex] ?? FORMATIONS[0];
  const customShape = live?.positionRules === 1 && myShape && myShape.formationIndex === myIndex
    && Number.isSafeInteger(myIndex) && myIndex >= 0 && FORMATIONS[myIndex] === myFormation
    ? readCustomShape(myShape.customShape, myIndex, myFormation.slots) : null;
  if (live) {
    /* Round 548: minute + 1, so a change made AT the minute on the clock is on
       the pitch rather than one minute late. Tapping a dot pauses the clock, so
       a substitution from the pitch is filed at exactly the frozen minute, and
       myOnPitchAt's rule is strictly-after (he played that minute), which left
       the man who had just come off still standing there until you unpaused.
       My side only, deliberately: my substitutions are recorded when I make
       them, so nothing beyond the current minute exists, while the opponent's
       half is drawn ahead and reading theirs inclusively would show their
       change a minute before it happens. */
    const ids = myOnPitchAt(live, mineAt + 1);
    const numbers = squadNumbers(career, live);
    const goneIds = new Set<string>();
    for (const c of [...(live.h1Cards ?? []), ...(live.h2Cards ?? [])]) if (c.kind === 'red' && c.id && gone(c)) goneIds.add(c.id);
    for (const inj of [...(live.h1Injuries ?? []), ...(live.h2Injuries ?? [])]) if (inj.id && gone(inj)) goneIds.add(inj.id);
    ids.forEach((id, i) => {
      const slot = myFormation.slots[i];
      if (!slot || goneIds.has(id)) return;
      const p = career.squad.find(q => q.id === id);
      const number = numbers.get(id) ?? i + 1;
      mine.push({ key: `m${i}`, slot, ...(customShape ? { base: customShape.points[i] } : {}), label: p ? pitchName(p.name) : slot.label, name: p?.name, number, gen: p?.generated, assignedNumber: p?.shirtNumber === number ? number : undefined, id, side: 'me' });
    });
    const oppFormation = FORMATIONS[live.oppFormationIndex ?? DEFAULT_OPP_FORMATION] ?? FORMATIONS[DEFAULT_OPP_FORMATION];
    if (live.oppXi) {
      // The engine's regular-minute check looks strictly before the current
      // minute. In added time the minute stays fixed, so read only the changes
      // already shown on the board, including the one at this exact plus.
      const on = plus && plus > 0
        ? oppOnPitchAt({ oppXi: live.oppXi, oppBench: live.oppBench, oppSubs: live.oppSubs?.filter(gone) }, minute + 1)
        : oppOnPitchAt(live, minute);
      const sentOff = [...(live.h1OppCards ?? []), ...(live.h2OppCards ?? [])].filter(c => c.kind === 'red' && gone(c));
      on.forEach((p, i) => {
        const slot = oppFormation.slots[i];
        if (!slot || sentOff.some(c => p.key && c.id ? p.key === c.id : p.n === c.name)) return;
        const started = live.oppXi?.[i] === p;
        const benchIdx = (live.oppBench ?? []).indexOf(p);
        theirs.push({ key: `o${i}`, slot, label: pitchName(p.n), name: p.n, number: started ? i + 1 : 12 + Math.max(0, benchIdx), side: 'opp', gen: p.g });
      });
    } else {
      oppFormation.slots.forEach((slot, i) => theirs.push({ key: `o${i}`, slot, label: slot.label, number: i + 1, side: 'opp' }));
    }
    return { mine, theirs };
  }
  /* A finished match reopened without the live match. */
  const xi = resolveXI(career);
  myFormation.slots.forEach((slot, i) => {
    const p = xi[i];
    mine.push({ key: `m${i}`, slot, label: p ? pitchName(p.name) : slot.label, name: p?.name, gen: p?.generated, number: i + 1, id: p?.id, side: 'me' });
  });
  const d = report?.detail;
  const oppFormation = FORMATIONS[d?.oppFormationIndex ?? DEFAULT_OPP_FORMATION] ?? FORMATIONS[DEFAULT_OPP_FORMATION];
  // Reports keep the starters and changes, but not the bench. Replay only
  // recorded names, including changes in added time. Never fill gaps with
  // eleven anonymous opponents from the default formation.
  const visitors = (d?.oppXi ?? []).map(p => ({ name: p.n, id: p.key, gen: p.g }));
  for (const sub of d?.oppSubs ?? []) {
    if (!gone(sub)) continue;
    const index = visitors.findIndex(p => p.id && sub.offId ? p.id === sub.offId : p.name === sub.off);
    if (index >= 0) visitors[index] = { name: sub.on, id: sub.onId, gen: sub.onGen };
  }
  visitors.forEach((p, i) => {
    const slot = oppFormation.slots[i];
    if (!slot || !p.name || d?.oppCards?.some(c => c.kind === 'red' && gone(c)
      && (p.id && c.id ? c.id === p.id : c.name === p.name))) return;
    theirs.push({ key: `o${i}`, slot, label: pitchName(p.name), name: p.name, number: i + 1, side: 'opp', gen: p.gen });
  });
  return { mine, theirs };
}

/**
 * Round 1101: the two counts on a goal card, as facts and nothing else. `nth` is how many this scorer has
 * in this match up to and including this goal, counted off the feed. `season` is for one of my players
 * only: his league and cup goals this season with this one in, which is the count the squad row will show
 * once the match is settled (the engine credits a match's scorers at settlement, so the save holds his
 * season up to kick off and the feed holds the rest). Null when the scorer is not in my squad by name.
 */
export function goalCardCount(career: CareerState, feed: LiveFeedEvent[], goal: LiveFeedEvent): { nth: number; season: number | null } {
  /* Round 1146: an own goal is nobody's goal, so its card counts nothing: no "2nd of the match", no season. */
  if (goal.og) return { nth: 1, season: null };
  const upTo = feed.indexOf(goal);
  const nth = feed.filter((e, i) => e.kind === 'goal' && !e.og && e.side === goal.side && e.text === goal.text && (upTo < 0 || i <= upTo)).length;
  const player = goal.side === 'me' ? career.squad.find(p => p.name === goal.text) : undefined;
  return { nth, season: player ? (player.seasonGoals ?? 0) + nth : null };
}

/**
 * Round 1101: whose name is drawn above his figure instead of under it. A name sits just under its figure,
 * which is exactly where the next man and his name are when two stand close, so the name of the one in
 * front goes up out of the way: another figure within LABEL_ACROSS units across and 0 to LABEL_BELOW units
 * below him. Two men level with each other take one each (the later key keeps his under). A pure function
 * of the frame. The brief drew the rule at 7 across, which keeps a name off the next FIGURE; a name is up to
 * 52 px wide, 13 units of a phone's pitch, so two names still ran into each other between 7 and 12.
 */
const LABEL_ACROSS = 12;
const LABEL_BELOW = 6;
/** Two men within this much of each other along the pitch are level: their names would be on one line. */
const LABEL_LEVEL = 2.5;
export function labelsAbove(figures: { key: string; x: number; y: number }[]): Set<string> {
  const up = new Set<string>();
  for (const a of figures) {
    if (figures.some(b => b !== a && Math.abs(b.x - a.x) < LABEL_ACROSS
      && (b.y - a.y > 0 || (b.y === a.y && b.key > a.key)) && b.y - a.y <= LABEL_BELOW)) up.add(a.key);
  }
  /* Men standing level and close (a free kick's wall, two of a back line, a striker and his marker) are
     neither in front of the other, so the rule above can leave their names side by side on one line, or
     send both up. Going across the pitch, a man with nobody just under him takes the other place from
     his nearest level neighbour's. */
  const under = (a: { x: number; y: number }) => figures.some(b => Math.abs(b.x - a.x) < LABEL_ACROSS && b.y - a.y > 0 && b.y - a.y <= LABEL_BELOW);
  const across = [...figures].sort((a, b) => a.x - b.x || (a.key < b.key ? -1 : 1));
  for (let i = 1; i < across.length; i++) {
    const a = across[i];
    for (let j = i - 1; j >= 0 && a.x - across[j].x < LABEL_ACROSS; j--) {
      const b = across[j];
      if (Math.abs(b.y - a.y) > LABEL_LEVEL) continue;
      if (up.has(a.key) === up.has(b.key) && !under(a)) { if (up.has(a.key)) up.delete(a.key); else up.add(a.key); }
      break;
    }
  }
  return up;
}
/** Round 1101: who shows his initials instead of his surname for now (Round 1340: the pitch shows no numbers,
 *  so this is the initials, never a digit). Three or more men level and shoulder to shoulder (a free kick's
 *  wall) have no room for three names in any two rows, so each shows his initials until they break. So does a man in a crowd: with three or more others inside the room his own name and
 *  the next one would need (a corner coming in, a scramble in the area) the names print through each other
 *  whichever row each takes, worst on a 320 px phone. A pure function of the frame. */
const LABEL_WALL = 8;
const LABEL_CROWD = 3;
export function labelsShort(figures: { key: string; x: number; y: number }[]): Set<string> {
  const short = new Set<string>();
  for (const a of figures) {
    const wall = figures.filter(b => b !== a && Math.abs(b.x - a.x) < LABEL_WALL && Math.abs(b.y - a.y) <= LABEL_LEVEL).length >= 2;
    const crowd = figures.filter(b => b !== a && Math.abs(b.x - a.x) < LABEL_ACROSS && Math.abs(b.y - a.y) <= LABEL_BELOW).length >= LABEL_CROWD;
    if (wall || crowd) short.add(a.key);
  }
  return short;
}

/** Round 1101: a window that is wide and short, a phone on its side. The stylesheet asks the same question
 *  of the same two numbers: (orientation: landscape) and (max-height: 499px). */
const isSideways = (width: number, height: number) => width >= height && height <= 499;
const matchViewport = () => typeof window === 'undefined'
  ? { width: 0, height: 0 } : { width: window.innerWidth, height: window.innerHeight };

/** Round 1521: the other side's keeper's shirt, so the two keepers are never the same figure. */
export const OPP_KEEPER = '#7ee0a3';
/** Round 1521: whose look a figure wears (figureLook). Mine: the player's own id, so the same man is the same figure
 *  in every match. Theirs: the game holds no id for the other side's men, only their names, and a look is never
 *  drawn from a name, so it is the club and his place on that night's teamsheet (1 to 11, then the bench). Never
 *  a name, a nationality or a rating: none of them is read here. */
export function lookKeyOf(m: { id?: string; side: 'me' | 'opp'; number: number; key: string }, club: string, opponent: string): string {
  return m.side === 'me' ? (m.id ? `p:${m.id}` : `${club}:${m.key}`) : `${opponent}:${m.number}`;
}

/** Round 1101: a 32 bit hash of a string, the pitch's seed. Nothing in this file draws a random number. */
function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Round 1101: everything the shared pitch needs to draw one period of this match, as plain data.
 * The viewer calls it and the harness calls it, so no test rebuilds the mapping by hand. It reads
 * the committed match and decides nothing: the feed is liveFeed(live), cut to the period.
 *
 * The figures are roles and slots (what the old placement read off each man), the span runs from
 * where the period's clock starts to the end of its board, and the share of the ball is the
 * period's own (possH1, possH2), which is constant for the stage: the running stat on the counter
 * moves every minute and would re-roll who has the ball for the whole plan each time.
 *
 * `openedAt` is where the clock stood when the screen opened on a match already under way. A chance
 * before it is never played here (the viewer opens after it), so it is left out of what the pitch
 * stages, and the first chance the viewer does play is not made to wait for one nobody saw.
 */
export function stagePitchInput(
  career: CareerState, live: LiveMatch | null, report: MatchWeekReport | null, stage: Stage, minute: number, plus: number | undefined, stageStop: number,
  openedAt = 0, mineAt: number = minute, settledReviews?: ReadonlySet<string>,
): PitchInput {
  const men = menAt(career, live, report, minute, plus, mineAt);
  const mentality: Mentality = live?.mentality ?? career.mentality;
  const figure = (m: Man): PitchFigure => {
    const f: PitchFigure = { key: m.key, line: pitchLineOf(m.slot), slot: slotPosition(m.slot, m.side === 'me' ? mentality : 'balanced', m.base) };
    if (m.name !== undefined) f.name = m.name;
    return f;
  };
  const mine = men.mine.map(figure);
  const theirs = men.theirs.map(figure);
  const seed = seedOf(`${career.clubName}:${live?.week ?? 0}:${stage}`);
  if (!live || (stage !== 'first' && stage !== 'second' && stage !== 'extra')) {
    /* The interval, and a finished match drawn off its report: nothing is left to play, so the pitch
       holds the kick off shape for one beat. */
    return { mine, theirs, feed: [], span: { from: stageStop, to: stageStop + BEAT_SPAN }, kickoffs: [{ at: stageStop, side: 'me' }], possession: 0.5, seed };
  }
  const lo = stage === 'first' ? 0 : stage === 'extra' ? 91 : 46;
  const hi = stage === 'first' ? 45 : stage === 'extra' ? live.et?.to ?? 120 : 90;
  const from = stage === 'first' ? 0 : stage === 'extra' ? 90 : 46;
  /* Whoever kicked off the match kicks off extra time, and the other side the second half. */
  const first: PitchSide = live.home === false ? 'opp' : 'me';
  const kicking: PitchSide = stage === 'second' ? (first === 'me' ? 'opp' : 'me') : first;
  const share = stage === 'first' ? live.possH1 : live.possH2 ?? live.possH1;
  return {
    mine, theirs,
    feed: liveFeed(live).filter(e => e.kind !== 'halftime' && e.minute >= lo && e.minute <= hi
      && !(isChance(e) && placeOf(e) < openedAt)
      && (!settledReviews || !cmVarEventWaiting(e, liveFeed(live), settledReviews)))
      /* Round 1218 fix: the goal a review rules out is staged like any chance, whether its review has been shown
         or not (so the plan does not change under the review), unless the viewer opened after it or it comes
         too late in the period to be played out before the whistle.
         Round 1302: the plan plays one action a clock place and, of two lines at one place, the later one, which
         is always the real chance (the feed sorts a review before a shot, a save and a goal of its place). So a
         ruled out goal never takes the pitch from a real chance here, and one the plan leaves out (a real chance
         has its place, or it falls in the last two places of the period) is not lost either: the screen plays it
         with the clock stopped, right before its card (see "the stoppage"). */
      .map(e => (isRuledOut(e) && placeOf(e) >= openedAt && placeOf(e) <= stageStop - RULED_OUT_ROOM ? ruledOutChance(e) : e)),
    span: { from, to: Math.max(from + BEAT_SPAN, stageStop) },
    kickoffs: [{ at: from, side: kicking }],
    possession: (share ?? 50) / 100,
    seed,
    /* Round 1521: the fuller picture (attacks built line by line, fouls met on the grass, how each pass travels).
       My side plays as directly as its mentality says; theirs is drawn balanced, as its shape already is. */
    build: { me: mentality === 'attacking' ? 1 : mentality === 'defensive' ? -1 : 0, opp: 0 },
  };
}

/** Round 1101: the "?" on the match. It is in the DOM only while its panel is open. */
/** Round 1303: kinds is the list of kinds of review the match was kicked off with (a goal ruled out, a penalty
 *  given). The help says what those kinds do and nothing about a kind the match does not play. */
function LiveMatchHelp({ onClose, kinds = [] }: { onClose: () => void; kinds?: readonly string[] }) {
  const goals = kinds.includes('goal'), penalties = kinds.includes('penalty'), reviews = goals || penalties;
  return (
    <div data-cm-live-help="1" className="bg-card border border-border rounded-2xl p-3 text-left">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">Watching the match</h3>
        <button type="button" onClick={onClose} aria-label="Close the help" className="w-11 h-11 shrink-0 rounded-lg border border-border bg-background flex items-center justify-center text-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>
      <ul className="mt-1 space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
        <li>The half you are watching has already been played by the game. You are seeing it back minute by minute.</li>
        <li>Choose Compact to follow the pitch with fewer labels. Key moments lists goals, saves, penalties, cards, injuries and reviews from this viewing. Full view restores the running commentary. This device remembers your choice.</li>
        <li>Every goal, shot, save, corner, throw in, foul and card is the real one, at its real minute. The passing and running in between is drawn to fit them.</li>
        <li>{penalties ? 'The score changes when the ball is in the net, not before. A penalty a review gives waits for the review first.' : 'The score changes when the ball is in the net, not before.'}</li>
        <li>The home side is named first, on the left of the score, the way a football scoreboard does it, so away from home your club is on the right. Your club's name is the one in green, on either side, and the stats follow the same order.</li>
        <li>On the pitch each man wears his surname, or his initials when players bunch up. Your players also show the numbers you assigned in Squad. A side the game has no names for shows its positions (CB, ST).</li>
        <li>The players are drawn as made up figures, not likenesses of the real players. Each of your players looks the same every match; the other side's are drawn by their place on that night's teamsheet.</li>
        <li>A foul is shown where it happens: the man who fouled gets to the player on the ball, the whistle goes and the free kick is taken from that spot while he stands by it. A card shows on the foul it was given for. When a chance, a kick off or another dead ball keeps the pitch busy all through that minute, the foul is not drawn, but it is still in the list of what happened (beside the pitch on a wide screen, the latest line under the stats on a phone) and in the stats.</li>
        <li>Short passes roll along the grass. Long balls, crosses, throw ins, goal kicks and shots go up in the air, and the shadow under the ball shows how high.</li>
        <li>A goal marked (P) was a penalty. A goal marked (O.G) is an own goal: it counts for the club it is listed under, and the man named put it into his own net. On the pitch the ball goes in off him and he holds his head.</li>
        {reviews && <li>VAR here reviews {goals && penalties ? 'goals and penalties only' : goals ? 'goals only' : 'penalty calls only'}, and you only see a review that changed the call.{goals ? ' A goal that gets ruled out goes in first: the check opens with the ball in the net, the score does not move, and it adds no scorer or shot stats.' : ''}{penalties ? ' A foul the referee missed can become a penalty, and that kick can go in, be saved or miss.' : ''}</li>}
        <li>Tap one of your players to make a sub or change shape. Everything up to that minute stays. The rest of the half is played again with your change.</li>
        <li>Open Tactics above the pitch to pause and make a change. Tactics from here in the player sheet opens the same controls. The changes last for this match.</li>
        <li>Pause, pick a speed, or Skip to the whistle. Tap a goal card to move on.</li>
      </ul>
      <p className="mt-2 text-xs text-foreground">
        <span className="font-bold">Worked example: </span>
        {"It is 0-0 at 61'. You tap your striker, bring on fresh legs and go Attacking. The first 61 minutes stay exactly as they were. From 62' the half is played again with your change, and that new half is what you watch next."}
      </p>
      <p className="mt-2 text-xs text-foreground">
        <span className="font-bold">Away example: </span>
        {'You manage Liverpool away at Newcastle and go 1-0 up. The score reads Newcastle 0 - 1 Liverpool, Liverpool in green, and on the report your scorers sit under Liverpool on the right.'}
      </p>
      {reviews && <p className="mt-2 text-xs text-foreground"><span className="font-bold">VAR example: </span>{goals ? 'At 0-0 the ball goes in, a check opens and the goal is ruled out. It stays 0-0 and nobody gets a goal.' : 'At 0-0 a review gives a penalty and the kick misses. It stays 0-0.'}{goals && penalties ? ' If a review gives a penalty and the kick misses, it still stays 0-0.' : ''}</p>}
    </div>
  );
}

function fitnessTone(f: number): string {
  if (f >= 78) return 'text-emerald-400';
  if (f >= 62) return 'text-yellow-400';
  return 'text-destructive';
}

/** One stat in the order of the fixture, home side first, the way every stats block on this game reads (Round
 *  1340). My number keeps its bold and its data-cm-live-stat-n wherever it sits. */
function StatCell({ label, mine, theirs, mineFirst }: { label: string; mine: string; theirs: string; mineFirst: boolean }) {
  const [first, second] = inFixtureOrder(mineFirst,
    <span className="font-bold text-foreground tabular-nums shrink-0" data-cm-live-stat-n="mine">{mine}</span>,
    <span className="font-bold text-muted-foreground tabular-nums shrink-0" data-cm-live-stat-n="theirs">{theirs}</span>);
  return (
    <div className="flex items-center justify-between gap-1 text-[10px] min-w-0" data-cm-live-stat={label}>
      {first}
      <span className="text-[8px] uppercase tracking-wider text-muted-foreground truncate">{label}</span>
      {second}
    </div>
  );
}

/**
 * The live stats strip: possession both ways, shots (on target), expected
 * goals, corners and fouls, counted off the committed play at this minute.
 * Three short rows, so a 390 wide phone never scrolls sideways.
 * Round 1340: home side first, like the score above it.
 */
function LiveStats({ stats, counts, clubName, opponent, mineFirst }: { stats: MatchStats | null; counts: CardsAndSubs | null; clubName: string; opponent: string; mineFirst: boolean }) {
  const poss = stats ? Math.round(stats.possession) : 50;
  const [nameFirst, nameSecond] = inFixtureOrder(mineFirst,
    <span className="text-primary normal-case font-bold truncate">{clubName}</span>,
    <span className="normal-case font-bold truncate">{opponent}</span>);
  const [possFirst, possSecond] = inFixtureOrder(mineFirst,
    <span className={cn('text-[10px] font-bold text-primary tabular-nums w-8 shrink-0', !mineFirst && 'text-right')} data-cm-live-poss="mine">{poss}%</span>,
    <span className={cn('text-[10px] font-bold text-muted-foreground tabular-nums w-8 shrink-0', mineFirst && 'text-right')} data-cm-live-poss="theirs">{100 - poss}%</span>);
  const [barFirst, barSecond] = inFixtureOrder(mineFirst,
    <div className="bg-primary transition-[width] duration-[800ms] motion-reduce:transition-none" style={{ width: `${poss}%` }} />,
    <div className="bg-muted-foreground/40" style={{ width: `${100 - poss}%` }} />);
  return (
    <div className="bg-card border border-border rounded-xl p-2.5" data-cm-live-stats="1">
      <div className="flex items-center justify-between gap-2 text-[9px] text-muted-foreground uppercase tracking-wider mb-1">
        {nameFirst}
        <span className="shrink-0">Balance of play</span>
        {nameSecond}
      </div>
      <div className="flex items-center gap-1.5">
        {possFirst}
        <div className="flex-1 flex h-1.5 rounded-full overflow-hidden bg-secondary">
          {barFirst}
          {barSecond}
        </div>
        {possSecond}
      </div>
      <div className="mt-1.5">
        <StatCell
          label="Shots (on target)"
          mine={stats ? `${stats.shots} (${stats.onTarget})` : '-'}
          theirs={stats ? `${stats.oppShots} (${stats.oppOnTarget})` : '-'}
          mineFirst={mineFirst}
        />
      </div>
      <div className="grid grid-cols-3 gap-x-3 mt-1">
        <StatCell label="xG" mine={stats ? stats.xg.toFixed(2) : '-'} theirs={stats ? stats.oppXg.toFixed(2) : '-'} mineFirst={mineFirst} />
        <StatCell label="Corners" mine={stats ? String(stats.corners) : '-'} theirs={stats ? String(stats.oppCorners) : '-'} mineFirst={mineFirst} />
        <StatCell label="Fouls" mine={stats ? String(stats.fouls) : '-'} theirs={stats ? String(stats.oppFouls) : '-'} mineFirst={mineFirst} />
      </div>
      {/* Round 714: keeper saves off the same play, and both dugouts' bookings
          and changes off their committed lines, at this minute. */}
      <div className="grid grid-cols-4 gap-x-2 mt-1" data-cm-live-extra="1">
        <StatCell
          label="Saves"
          mine={stats?.saves !== undefined ? String(stats.saves) : '-'}
          theirs={stats?.oppSaves !== undefined ? String(stats.oppSaves) : '-'}
          mineFirst={mineFirst}
        />
        <StatCell label="Yellow" mine={counts ? String(counts.yellows) : '-'} theirs={counts ? String(counts.oppYellows) : '-'} mineFirst={mineFirst} />
        <StatCell label="Red" mine={counts ? String(counts.reds) : '-'} theirs={counts ? String(counts.oppReds) : '-'} mineFirst={mineFirst} />
        <StatCell label="Subs" mine={counts ? String(counts.subs) : '-'} theirs={counts ? String(counts.oppSubs) : '-'} mineFirst={mineFirst} />
      </div>
    </div>
  );
}

export function LiveSimScreen({
  career, live, report, clubColor, positionNotice, onSub, onShape, onTalk, onSecondHalf, onExit, onStartSecondHalf, onStartExtraTime, onChange, onMark, onPenaltyMode, onDismissal, onFitnessBench, onLateEqualizer,
}: LiveSimScreenProps) {
  /* The clock and the stage come off the save, so a match closed at the 30th
     minute opens again at the 30th. No randomness in here. */
  const [stage, setStage] = useState<Stage>(() => initialStage(career, live, report));
  const [dismissalError, setDismissalError] = useState(false);
  const dismissalAttempt = useRef<string | null>(null);
  const [fitnessError, setFitnessError] = useState(false);
  const fitnessAttempt = useRef<number | null>(null);
  const [equalizerError, setEqualizerError] = useState(false);
  const equalizerAttempt = useRef<number | null>(null);
  const skipPastDecision = useRef(false);
  const [clock, setClock] = useState<number>(() => report ? report.detail?.et?.to ?? 90
    : (live?.minute ?? 0) + (stage === 'interval' ? 0 : savedLiveMinutePlus(live) ?? 0));
  const clockRef = useRef<{ minute: number; plus?: number }>({ minute: live?.minute ?? 0 });
  const openedAt = useRef(clock);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(2);
  const { compact, toggleView } = useCompactMatch();
  const [paused, setPaused] = useState(false);
  /* Round 1522: the change sheet's tactics (instructions, formation, duties), folded until asked for. */
  const [tacticsOpen, setTacticsOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  /* Round 1101: match mode. One panel at a time, the kicks of a shootout open by themselves at the
     whistle, and Back folds the whole screen away to a small card in the page. */
  const [panel, setPanel] = useState<Panel | null>(() => (report?.shootout ? 'kicks' : null));
  const clockPaused = paused || panel === 'tactics';
  const [resumedBreak, setResumedBreak] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const pausedBeforeBack = useRef(false);
  const [log, setLog] = useState<LogLine[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [eventLine, setEventLine] = useState<Seg[] | null>(null);
  const [motionEvent, setMotionEvent] = useState<MotionEvent | null>(null);
  /* Round 1101: the goal sequence. The moment is set beside the motion when a goal fires on time; the
     hold rate is read by the clock's own frame, and the render sets it. */
  const [goalMoment, setGoalMoment] = useState<GoalMoment | null>(null);
  const [reviewEvent, setReviewEvent] = useState<LiveFeedEvent | null>(null);
  const [settledReviews, setSettledReviews] = useState<Set<string>>(() => cmVarPlayedReviewIds(live ? liveFeed(live) : [], clock, stage));
  /* Round 1302, THE STOPPAGE. A goal a review rules out is always drawn before its card. Where the plan has the
     room, it plays on the clock (Round 1218). Where it has none (a real chance has its clock place, or it falls
     in the last two places of the period) the match clock STOPS, the goal is played out on the pitch by this
     little clock of its own (`t`, how far into the action it is), and its card opens with the ball in the net.
     Nothing real is shortened, moved or left out for it, and the card never sits on another action's picture. */
  const [stoppage, setStoppage] = useState<{ id: string; t: number } | null>(null);
  /* Round 1303 fix (finding 6 of Round 1302, live with VAR off): A REAL GOAL'S OWN STOPPAGE. Two goals had no way
     onto the pitch. The last kick of a period is wound up to END at the whistle, so its goal was told by a pill and
     never got its scorer card: the stage changed in the tick the ball was counted. And a goal in the clock place
     before a last kick was counted and never drawn, because that kick's wind up has the pitch from 1.05 before the
     whistle. Both now get what every other goal gets, with the match clock standing still: `t` is how far into the
     goal's action the pitch is. The last kick's goal (`last`) is already in the net at the whistle, so its stoppage
     starts there (t at NET_AT) and only holds its card, the whistle waiting for it. A goal under a last kick's wind
     up is played whole at its own place on the clock, and the kick is wound up when it is over. */
  const [goalStop, setGoalStop] = useState<{ key: string; t: number; last: boolean } | null>(null);
  /* The same thing as a ref, set in the tick a stoppage is asked for (the state lands a render later): a review's
     own stoppage does not start under it, and the frame that moves it on reads it. */
  const goalStopNow = useRef<{ key: string; t: number; last: boolean } | null>(null);
  /* The last kick whose card has had its time, or that Skip passed over: it is not held for twice. */
  const lastKickDone = useRef<string | null>(null);
  const stopped = stoppage !== null || goalStop !== null;
  /* True while the whistle of the period waits for such a goal and its review (the render sets it, like the cap). */
  const whistleHeld = useRef(false);
  const reviewCap = useRef(Infinity);
  const holdRate = useRef(0);
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => setReducedMotion(media.matches);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  /* A phone on its side (a window wider than it is tall, and short): the pitch is drawn on its side too, 'me'
     attacking right, beside the strip and the controls, instead of an upright pitch squashed into the height
     that is left. Read off the window's own size, the way the stylesheet's query reads it. */
  const [{ width, height }, setViewport] = useState(matchViewport);
  useEffect(() => {
    const sized = () => setViewport(matchViewport());
    sized();
    window.addEventListener('resize', sized);
    return () => window.removeEventListener('resize', sized);
  }, []);
  const wide = width >= 768 && height >= 500;
  const landscape = isSideways(width, height) || (wide && compact && width >= height);
  const orientation = landscape ? 'landscape' : 'portrait';
  /* Every stage change ends whatever was playing: a goal's card never rises in the wrong half, and an
     action that fired late (Skip) is not replayed when the next period opens. */
  const clearAction = () => { setMotionEvent(null); setGoalMoment(null); setReviewEvent(null); setStoppage(null); goalStopNow.current = null; setGoalStop(null); };
  const [picking, setPicking] = useState<string | null>(null);
  /* Round 670 review: the clock reached 90 and the engine has been asked
     about extra time; the next render reads its answer off the live match. */
  const [askedAt90, setAskedAt90] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastTs = useRef<number | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Round 1302: true while the pill of a goal that has just been told is up. Set in the very tick the pill is
     asked for (the state behind it lands a render later) and cleared by the pill's own timer. A stoppage does
     not start under it: see where a stoppage starts. */
  const goalPill = useRef(false);
  const finishedRef = useRef(false);
  const pausedBefore = useRef(false);
  /* The whistle takes the live match off the save in the same tick the report
     lands, so the last one seen keeps the pitch drawn at the whistle until then. */
  const lastLive = useRef<LiveMatch | null>(live);
  useEffect(() => { if (live) lastLive.current = live; }, [live]);
  const liveNow = live ?? lastLive.current;

  /* Round 670: where the stage being played ends on the clock, and where the
     match ended: 120 when there was extra time, 90 otherwise. */
  const stageEnd = stage === 'first' ? 45 : stage === 'extra' ? liveNow?.et?.to ?? 120 : 90;
  /* Round 781: the board on the period being played, and where its clock
     stops. A live match drawn before this round carries no board and stops
     on the minute, as it always did. */
  const board = stage === 'first' ? liveNow?.added?.h1 ?? 0 : stage === 'second' ? liveNow?.added?.h2 ?? 0 : stage === 'extra' ? liveNow?.added?.et ?? 0 : 0;
  const stageStop = stageEnd + board;
  const endMinute = report?.detail?.et?.to ?? 90;
  const minute = stage === 'done' ? endMinute : stage === 'interval' ? 45 : Math.min(stageEnd, Math.floor(clock));
  /* Round 781: how far into the board the clock stands while a period is
     being played; undefined at the break and the end, where the whole minute
     counts, board included. */
  const plus = stage === 'first' || stage === 'second' || stage === 'extra' ? Math.max(0, Math.min(stageStop, Math.floor(clock)) - stageEnd) : undefined;
  const mentality: Mentality = liveNow?.mentality ?? career.mentality;
  const startingSheet = liveNow ?? report?.detail;
  const opponent = liveNow?.opponent ?? (report ? (report.home === career.clubName ? report.away : report.home) : '');
  /* Round 1340: the score, the strip, the interval card and the stats read home side first, the scoreboard's
     order, from the one rule in cmMatchDisplay (the engine's own: at home or on a neutral ground my club first). */
  const mineFirst = liveNow ? myClubFirst(liveNow.home) : report ? mineFirstOfReport(report, career.clubName) : true;
  const compLabel = liveNow?.compLabel ?? report?.compLabel ?? '';
  const finalMy = report ? (report.home === career.clubName ? report.homeGoals : report.awayGoals) : null;
  const finalOpp = report ? (report.home === career.clubName ? report.awayGoals : report.homeGoals) : null;
  const running = stage === 'first' || stage === 'second' || stage === 'extra';
  const feed: LiveFeedEvent[] = useMemo(() => (liveNow ? liveFeed(liveNow) : []), [liveNow]);
  const nextReview = feed.find(e => e.kind === 'var' && e.review && !settledReviews.has(e.review.id)
    && e.minute >= (stage === 'first' ? 0 : stage === 'extra' ? 91 : 46) && e.minute <= stageEnd
    && placeOf(e) >= openedAt.current);
  const dismissalPlan = live?.dismissalPlan;
  const dismissalRed = running && dismissalPlan && onDismissal ? dismissalTrigger(career, stageEnd, board) : null;
  const dismissalAt = dismissalRed ? dismissalRed.minute + (dismissalRed.plus ?? 0) : null;
  const dismissalPlus = dismissalRed?.plus ?? (dismissalRed?.minute === stageEnd && board > 0 ? 0 : undefined);
  const fitnessPlan = live?.fitnessBenchPlan;
  const fitnessTrigger = stage === 'second' && fitnessPlan && onFitnessBench ? fitnessBenchTrigger(career) : null;
  const fitnessFirst = !!fitnessTrigger && (dismissalAt === null || fitnessTrigger.minute < dismissalAt);
  const benchDecisionAt = fitnessFirst ? fitnessTrigger!.minute : dismissalAt;
  const equalizerPlan = live?.lateEqualizerPlan;
  const equalizer = stage === 'second' && equalizerPlan && onLateEqualizer ? lateEqualizerTrigger(career, stageEnd) : null;
  const equalizerReceipt = live?.lateEqualizerReceipt;
  const equalizerMinute = stage === 'second'
    ? equalizer?.minute ?? (equalizerReceipt && equalizerReceipt.status !== 'not-triggered' ? equalizerReceipt.minute : undefined)
    : undefined;
  const equalizerFirst = !!equalizer && (benchDecisionAt === null || equalizer.minute < benchDecisionAt);
  const reviewBeforeEqualizer = equalizerFirst && equalizer && nextReview && placeOf(nextReview) <= equalizer.minute;
  const decisionAt = equalizerFirst ? equalizer!.minute : benchDecisionAt;
  const decisionReached = decisionAt !== null && clock >= decisionAt;
  const decisionReady = decisionReached && !reviewEvent && !stopped;
  const dismissalReady = decisionReady && !equalizerFirst && !fitnessFirst;
  const fitnessReady = decisionReady && !equalizerFirst && fitnessFirst;
  const equalizerReady = decisionReady && equalizerFirst && !reviewBeforeEqualizer;
  const showDismissalPrompt = dismissalReady && (dismissalPlan?.decision === 'ask' || dismissalError);
  const showFitnessPrompt = fitnessReady && (fitnessPlan?.decision === 'ask' || fitnessError);
  const showEqualizerPrompt = equalizerReady && (equalizerPlan?.decision === 'ask' || equalizerError);

  useEffect(() => {
    if (!dismissalReady || !dismissalRed || !dismissalPlan || !onDismissal || collapsed) return;
    const key = [dismissalRed.id, dismissalRed.minute, dismissalPlus].join(':');
    if (dismissalAttempt.current === key) return;
    dismissalAttempt.current = key;
    if (dismissalPlan.decision === 'ask') onMark(dismissalRed.minute, dismissalRed.minute === 45 ? dismissalPlus ?? 0 : dismissalPlus);
    else if (!onDismissal(dismissalRed.minute, dismissalPlus, 'apply')) setDismissalError(true);
  }, [dismissalReady, dismissalRed, dismissalPlan, dismissalPlus, onDismissal, collapsed, onMark]);
  useEffect(() => {
    if (!fitnessReady || !fitnessTrigger || !fitnessPlan || !onFitnessBench || collapsed) return;
    const at = fitnessTrigger.minute;
    if (fitnessAttempt.current === at) return;
    fitnessAttempt.current = at;
    if (fitnessPlan.decision === 'ask') onMark(at);
    else if (!onFitnessBench(at, 'apply')) setFitnessError(true);
  }, [fitnessReady, fitnessTrigger, fitnessPlan, onFitnessBench, collapsed, onMark]);
  useEffect(() => {
    if (!equalizerReady || !equalizer || !equalizerPlan || !onLateEqualizer || collapsed) return;
    const at = equalizer.minute;
    if (equalizerAttempt.current === at) return;
    equalizerAttempt.current = at;
    if (equalizerPlan.decision === 'ask') onMark(at);
    else if (!onLateEqualizer(at, equalizerPlan.fallback)) setEqualizerError(true);
  }, [equalizerReady, equalizer, equalizerPlan, onLateEqualizer, collapsed, onMark]);
  /* Round 670 review: no change while the engine is answering at 90. */
  /* Round 1302: nor during a stoppage, nor once the clock is at the whistle (it can stand there for a moment now,
     while a ruled out goal the whistle waits for is played and reviewed: the period is over for changes). */
  const canChange = running && !finished && !decisionReached && !reviewEvent && !stopped && clock < stageStop && !(stage === 'second' && askedAt90) && !!liveNow;

  // Keep both extra-time intervals available for changes, even on reload.
  // Stop the match clock only. A goal celebration or VAR check must still finish.
  const cupExtra = stage === 'extra' && !!liveNow?.et && !report && modernFaCupMatch(career, liveNow);
  const intervalAt = cupExtra && (clock === 90 || clock === 105) && clock > resumedBreak ? clock : null;
  const atInterval = intervalAt !== null && canChange;
  const clockLimit = cupExtra && clock <= 105 && resumedBreak < 105 ? 105 : stageStop;
  const markedInterval = useRef(false);
  useEffect(() => {
    if (atInterval && intervalAt === 105 && !markedInterval.current && (liveNow?.minute ?? 0) < 105) {
      markedInterval.current = true;
      onMark(105);
    }
  }, [atInterval, intervalAt, liveNow?.minute, onMark]);

  /* ---- the truth this walk goes through ---- */
  const markingMoves = useMemo(() => [...(liveNow?.h1Play ?? []), ...(liveNow?.h2Play ?? [])].filter(e => e.markingMove || e.markingChance), [liveNow?.h1Play, liveNow?.h2Play]);
  const flankMoves = useMemo(() => [...(liveNow?.h1Play ?? []), ...(liveNow?.h2Play ?? [])].filter(e => e.flankMove), [liveNow?.h1Play, liveNow?.h2Play]);
  const defensiveCorners = useMemo(() => [...(liveNow?.h1Play ?? []), ...(liveNow?.h2Play ?? [])]
    .filter(e => e.defensiveCorner || e.defensiveCornerChance), [liveNow?.h1Play, liveNow?.h2Play]);
  const pressPlay = useMemo(() => liveNow?.returnPressUsed === true
    ? [...(liveNow.h1Play ?? []), ...(liveNow.h2Play ?? [])].filter(e => e.returnPress || e.pressChance)
    : [], [liveNow?.returnPressUsed, liveNow?.h1Play, liveNow?.h2Play]);
  const cornerPlay = useMemo(() => liveNow?.cornerRoutine
    ? [...(liveNow.h1Play ?? []), ...(liveNow.h2Play ?? [])].filter(e => e.cornerDelivery || e.cornerChance)
    : [], [liveNow?.cornerRoutine, liveNow?.h1Play, liveNow?.h2Play]);
  const phasePlay = useMemo(() => liveNow?.phaseHistory?.length
    ? [...(liveNow.h1Play ?? []), ...(liveNow.h2Play ?? [])].filter(e => e.phaseMove || e.phaseChance)
    : [], [liveNow?.phaseHistory, liveNow?.h1Play, liveNow?.h2Play]);
  /* Round 1218 fix: WHEN that review opens is worked out further down, where the plan of the period is known
     (see "when a review opens"): it reads what the pitch is playing, so a card never opens over an action. */
  /* Round 781: the whistle goes at the end of the board, and the last action is the one deepest in it. */
  const terminalMinute = stageStop;
  // The last action at the whistle gets its wind-up before the clock reaches it.
  // Feed order gives a goal priority over another chance at the same minute.
  const terminalAction = useMemo(() => [...feed].reverse().find(e => e.minute === stageEnd && (e.plus ?? 0) === board
    && (e.kind === 'goal' || e.kind === 'shot' || e.kind === 'save')
    && !cmVarEventWaiting(e, feed, settledReviews)), [feed, stageEnd, board, settledReviews]);
  const terminalWindup = !!terminalAction && clock >= terminalMinute - 1.05 && clock < terminalMinute;
  /* Round 1303 fix: a goal in the clock place before the last kick (the kick's wind up has the pitch from 1.05
     before the whistle, so the plan stages nothing there). It is played in a stoppage of its own at its own place
     (see goalStop), and the kick is not wound up over it: its wind up waits for that place and then for the
     stoppage to be over. Of this period only, and never from before this screen opened. */
  /* A reviewed goal just before the whistle may only become playable after a chance
     at the same minute finishes. Give it a stopped clock even without a last kick.
     Keep the next kick off the pitch while the referee decides. */
  const lateAward = useMemo(() => feed.find(e => e.kind === 'goal' && e.penalty && e.side !== 'none'
    && e.minute >= (stageEnd === 45 ? 0 : stageEnd === 90 ? 46 : 91) && e.minute <= stageEnd
    && placeOf(e) === terminalMinute - 1 && placeOf(e) >= openedAt.current
    && feed.some(v => v.kind === 'var' && v.review?.decision === 'awarded' && v.minute === e.minute && (v.plus ?? 0) === (e.plus ?? 0)
      && v.side === e.side && v.text === e.text)), [feed, stageEnd, terminalMinute]);
  const awardPending = !!lateAward && cmVarEventWaiting(lateAward, feed, settledReviews);
  const underKick = useMemo(() => {
    if (lateAward && !awardPending) return lateAward;
    if (!terminalAction) return undefined;
    return feed.find(e => e.kind === 'goal' && e.side !== 'none' && e !== terminalAction
      && e.minute >= (stageEnd === 45 ? 0 : stageEnd === 90 ? 46 : 91) && e.minute <= stageEnd
      && placeOf(e) > terminalMinute - ACTION_SPAN && placeOf(e) < terminalMinute && placeOf(e) >= openedAt.current
      && !cmVarEventWaiting(e, feed, settledReviews));
  }, [feed, terminalAction, terminalMinute, stageEnd, settledReviews, lateAward, awardPending]);
  const underKickWaits = awardPending || (!!underKick && clock < placeOf(underKick));
  useEffect(() => {
    if (!running || finished || !terminalWindup || !terminalAction || underKickWaits || stopped) return;
    const at = terminalMinute - 1.05;
    const key = `${terminalAction.kind}:${terminalAction.side}:${terminalAction.minute}:${terminalAction.text}`;
    setMotionEvent(current => current?.event === terminalAction && current.at === at
      ? current : { event: terminalAction, key, at });
  }, [running, finished, terminalWindup, terminalAction, terminalMinute, underKickWaits, stopped]);

  /* Round 505: the feed carries a name and a minute per event, so the flank
     of a corner, a saved penalty, and a goal from the spot or a direct free
     kick are read back off the committed play and the goal lines the feed
     was built from, keyed the way the feed keys them. */
  type Extra = { flank?: 'left' | 'right'; penalty?: boolean; freeKick?: boolean };
  const extras = useMemo(() => {
    const m = new Map<string, Extra>();
    if (!liveNow) return m;
    for (const e of [...(liveNow.h1Play ?? []), ...(liveNow.h2Play ?? [])]) {
      if (e.kind === 'corner' && e.flank) m.set(`corner:${e.side}:${e.minute}:${e.who}`, { flank: e.flank });
      else if (e.kind === 'shot' && e.on && !e.goal && e.penalty) m.set(`save:${e.side}:${e.minute}:${e.who}`, { penalty: true });
    }
    for (const g of [...(liveNow.h1My ?? []), ...(liveNow.h2My ?? [])]) {
      if (g.penalty || g.freeKick) m.set(`goal:me:${g.minute}:${g.name}`, { penalty: g.penalty, freeKick: g.freeKick });
    }
    for (const g of [...(liveNow.h1Opp ?? []), ...(liveNow.h2Opp ?? [])]) {
      if (g.penalty || g.freeKick) m.set(`goal:opp:${g.minute}:${g.name}`, { penalty: g.penalty, freeKick: g.freeKick });
    }
    return m;
  }, [liveNow]);

  /* A save paused at the interval before the scorer lines existed: the honest
     fallback is skipping the first half's animation for that one match. */
  const canAnimateH1 = !!liveNow && liveNow.h1My !== undefined && liveNow.h1Opp !== undefined;
  useEffect(() => {
    if (stage === 'first' && !canAnimateH1) setClock(45);
  }, [stage, canAnimateH1]);

  /* ---- score on the clock ---- */
  /* Round 781: a line has happened when its period is over, or when its clock
     position (its minute plus how far into the board it sits) is behind the
     clock, so a goal at 90+3 lands at 90+3 and not at 90. */
  const STAGE_RANK: Record<Stage, number> = { first: 0, interval: 0.5, second: 1, extra: 2, done: 3 };
  const periodRank = (m: number): number => (m <= 45 ? 0 : m <= 90 ? 1 : 2);
  const happened = (e: { minute: number; plus?: number }): boolean => {
    const r = periodRank(e.minute);
    return r < STAGE_RANK[stage] || (r === STAGE_RANK[stage] && e.minute + (e.plus ?? 0) <= clock);
  };
  const goalsAt = (side: Side) => feed.filter(e => e.kind === 'goal' && e.side === side && happened(e) && !cmVarEventWaiting(e, feed, settledReviews)).length;
  const myGoalsNow = stage === 'done' && finalMy !== null ? finalMy : goalsAt('me');
  const oppGoalsNow = stage === 'done' && finalOpp !== null ? finalOpp : goalsAt('opp');
  /* Round 781: on the second leg of a two legged tie, the first leg and the
     running aggregate in my orientation, off the engine (secondLegContext)
     while it is on and off the report's own tie line once it is over. */
  const legCtx = useMemo(() => {
    const t = report?.tie;
    if (t && t.leg === 2 && t.leg1Mine !== undefined && t.leg1Theirs !== undefined) {
      return { leg1Mine: t.leg1Mine, leg1Theirs: t.leg1Theirs, leg1Home: !!t.leg1Home, aggMine: t.aggMine, aggTheirs: t.aggTheirs };
    }
    return liveNow ? secondLegContext(career, liveNow.week, myGoalsNow, oppGoalsNow) : null;
  }, [report, career, liveNow, myGoalsNow, oppGoalsNow]);

  /* ---- stats at this minute, the report's own function ---- */
  // Keep Compact's stats on the last settled minute during a strike so the
  // save counter cannot announce the outcome while the ball is still flying.
  const pendingStrike = compact && running && !finished && !reducedMotion && motionEvent
    && clock + (goalStop?.t ?? 0) < motionEvent.at + NET_AT ? motionEvent.event : null;
  const stats: MatchStats | null = useMemo(() => {
    if (stage === 'done' && report?.detail) return report.detail.stats;
    if (liveNow) {
      const visible = liveNow.varReviews ? { ...liveNow,
        h1Play: liveNow.h1Play?.filter(e => !cmVarPlayWaiting(e, feed, settledReviews)),
        h2Play: liveNow.h2Play?.filter(e => !cmVarPlayWaiting(e, feed, settledReviews)),
      } : liveNow;
      if (pendingStrike) return pendingStrike.plus
        ? liveStatsAt(visible, pendingStrike.minute, pendingStrike.plus - 1)
        : liveStatsAt(visible, pendingStrike.minute - 1);
      return liveStatsAt(visible, minute, plus);
    }
    return report?.detail?.stats ?? null;
  }, [stage, report, liveNow, minute, plus, feed, settledReviews, pendingStrike]);
  /* Round 714: bookings and changes at this minute, off the committed lines. */
  const counts: CardsAndSubs | null = useMemo(() => {
    if (stage === 'done' && report?.detail) {
      const lines = reportLines(report.detail);
      return lines ? cardsAndSubsAt(lines, endMinute) : null;
    }
    if (liveNow) return cardsAndSubsAt(liveLines(liveNow), minute, plus);
    return null;
  }, [stage, report, liveNow, minute, plus, endMinute]);

  /* ---- the clock: BASE_RATE sim minutes per real second, times speed ---- */
  useEffect(() => {
    if (clockPaused || intervalAt !== null || decisionReached || !running || finished || reviewEvent || stopped) { lastTs.current = null; return; }
    const cap = decisionAt === null ? clockLimit : Math.min(clockLimit, decisionAt);
    const step = (ts: number) => {
      if (lastTs.current === null) lastTs.current = ts;
      const dt = Math.min(0.25, (ts - lastTs.current) / 1000);
      lastTs.current = ts;
      /* Round 1101: while a goal's card is up the clock all but stops, at every speed. */
      /* Round 1218 fix: a review holds the clock where it opens, and never sets it back. */
      setClock(c => Math.min(cap, Math.max(c, reviewCap.current), holdRate.current > 0 ? c + dt * holdRate.current : c + dt * BASE_RATE * speed));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [clockPaused, intervalAt, decisionReached, decisionAt, running, finished, stage, speed, clockLimit, reviewEvent, stopped]);
  /* Round 1302: the stoppage's own clock. It runs at the match's pace while the match clock stands still, stops
     where the ball is in the net (the card opens there) and never passes it, so a slow frame cannot carry the
     action past its own end. Pause holds it like everything else. */
  const stoppageOpen = reducedMotion ? 0.01 : NET_AT + 0.004;
  const reviewStopped = stoppage !== null;
  useEffect(() => {
    if (!reviewStopped || clockPaused || !running || finished || reviewEvent) return;
    let frame = 0;
    let last: number | null = null;
    const step = (ts: number) => {
      if (last === null) last = ts;
      const dt = Math.min(0.25, (ts - last) / 1000);
      last = ts;
      setStoppage(s => (s ? { ...s, t: Math.min(stoppageOpen, s.t + dt * BASE_RATE * speed) } : s));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reviewStopped, clockPaused, running, finished, reviewEvent, speed, stoppageOpen]);
  /* Round 1303 fix: a real goal's stoppage has a clock of its own too (see goalStop). It runs at the match's pace
     until the ball is in the net and then at the pace every goal's card is held at (GOAL_HOLD_SECONDS for the last
     GOAL_HOLD_SPAN of the action), and when the action is over the match clock goes on. Under reduced motion the
     last picture shows at once, so the hold is the first stretch, as it is for every goal. Pause holds it. */
  const goalStopped = goalStop !== null;
  const endGoalStop = () => {
    const s = goalStopNow.current;
    goalStopNow.current = null;
    setGoalStop(null);
    /* The goal played under a last kick's wind up is over: the pitch goes back to the kick (the effect that winds
       it up runs when the stoppage is gone) and shows nothing of this goal a second time. */
    if (s && !s.last) setMotionEvent(current => (current && current.key === s.key ? null : current));
  };
  useEffect(() => {
    if (!goalStopped || clockPaused || !running || finished) return;
    let frame = 0;
    let last: number | null = null;
    const step = (ts: number) => {
      const s = goalStopNow.current;
      if (!s) return;
      if (last === null) last = ts;
      const dt = Math.min(0.25, (ts - last) / 1000);
      last = ts;
      const holdFrom = reducedMotion && !s.last ? 0 : NET_AT;
      const t = s.t + dt * (s.t < holdFrom ? BASE_RATE * speed : GOAL_HOLD_SPAN / (GOAL_HOLD_SECONDS[speed] ?? 2.5));
      if (t >= holdFrom + GOAL_HOLD_SPAN) { endGoalStop(); return; }
      goalStopNow.current = { ...s, t };
      setGoalStop(goalStopNow.current);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // endGoalStop reads refs and setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalStopped, clockPaused, running, finished, speed, reducedMotion]);

  /* Stage transitions off the clock. The whistle is called exactly once.
     Round 781: at the end of each period's board, not on its last minute.
     Round 1302: and not while a ruled out goal of the period is still to be played and reviewed (the stoppage). */
  useEffect(() => {
    if (whistleHeld.current || decisionReached) return;
    if (stage === 'first' && clock >= stageStop) {
      setClock(45);
      setStage('interval');
      clearAction();
      setPicking(null);
      setEventLine(null);
      /* Mark the whole board so a reload at the break opens the dressing room. */
      clockRef.current = board > 0 ? { minute: 45, plus: board } : { minute: 45 };
      // A bare 45 is the interval. A pause on the running board includes
      // its exact offset, even at 45+0.
      onMark(45);
    }
    if (stage === 'second' && clock >= stageStop && !finishedRef.current) {
      /* Round 670: the engine says whether a level decider goes on, and the
         page never decides football.
         Round 670 review: it is asked on the LATEST save, not on the career
         this render was given. A change landing at 89 or 90 can still be on
         its way to the save when the clock gets here, so a question asked of
         this render's career could say level when the score had just moved,
         and the viewer ran thirty empty minutes badged ET into a report with
         no extra time. So the ninetieth minute asks once (the hook draws extra
         time on the latest save, or leaves it alone), and the render that
         follows, which carries that answer, reads it off live.et. */
      if (!askedAt90) {
        setClock(stageStop);
        setPicking(null);
        setAskedAt90(true);
        onStartExtraTime();
        return;
      }
      if (liveNow?.et) {
        setStage('extra');
        clearAction();
        /* Round 781: extra time's clock starts at 90, past the second half's board. */
        setClock(90);
        /* Round 670 polish: a second leg is level on the aggregate, and the
           night's score beside the banner often is not, so the engine says
           which (and gives the aggregate) rather than a line typed here. */
        setBanner({ segs: [{ t: 'Extra time' }], club: extraTimeCall(career, liveNow), tone: 'none' });
        goalPill.current = false;
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
        bannerTimer.current = setTimeout(() => setBanner(null), 2600);
        return;
      }
      finishedRef.current = true;
      setFinished(true);
      onSecondHalf();
    }
    if (stage === 'extra' && clock >= stageStop && !finishedRef.current) {
      finishedRef.current = true;
      setFinished(true);
      setClock(stageStop);
      setPicking(null);
      onSecondHalf();
    }
    // settledReviews and stopped are here for the whistle that waited: it goes when the review that held it is over.
  }, [clock, stage, stageStop, board, askedAt90, liveNow, career, onSecondHalf, onStartExtraTime, onMark, settledReviews, stopped, decisionReached]);

  /* Where the clock stands goes to the save when the page is hidden or
     leaves (a tab switch, the app going to the background, a reload), never
     on a tick: every career write is a localStorage write. The ref keeps the
     listener off the clock's own dependency list. */
  useEffect(() => {
    const whole = Math.floor(clock), minute = Math.min(stageEnd, whole);
    clockRef.current = running && minute === stageEnd && board > 0
      ? { minute, plus: Math.min(board, whole - stageEnd) } : { minute };
  }, [clock, stageEnd, running, board]);
  useEffect(() => {
    if (!running || finished || !live) return;
    const mark = () => {
      const { minute, plus } = clockRef.current;
      if (plus === undefined) onMark(minute); else onMark(minute, plus);
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') mark(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', mark);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', mark);
    };
  }, [running, finished, live, onMark]);

  /* Round 543: the listeners above only fire when the DOCUMENT goes away, and
     a router navigation is not that. Tapping Back, or the DoUKnowBall logo, or
     any nav link unmounts this viewer with the document still very much alive,
     so the minute was thrown away and "Resume match" replayed the half from
     minute 1. A player reported it as the watch mode needing fixing.

     It has to be its own effect with an empty dependency list, because the
     cleanup of the effect above runs on every change of running, finished,
     live or onMark, and marking the clock there would write the career on
     every one of them. Everything this cleanup reads goes through a ref for
     the same reason. */
  const runningRef = useRef(running);
  const liveRef = useRef(live);
  const onMarkRef = useRef(onMark);
  useEffect(() => {
    runningRef.current = running;
    liveRef.current = live;
    onMarkRef.current = onMark;
  });
  useEffect(() => () => {
    if (runningRef.current && !finishedRef.current && liveRef.current) {
      const { minute, plus } = clockRef.current;
      if (plus === undefined) onMarkRef.current(minute); else onMarkRef.current(minute, plus);
    }
  }, []);

  /* The report is the match settled: full time, whatever the clock says. */
  useEffect(() => {
    if (report && stage !== 'done') {
      setStage('done');
      clearAction();
      setClock(report.detail?.et?.to ?? 90);
      setPicking(null);
      setEventLine(null);
      /* Round 1101: a match settled on penalties opens its kicks at the whistle. */
      setPanel(report.shootout ? 'kicks' : null);
    }
  }, [report, stage]);

  /* A change at minute M redraws everything after M, so anything fired past
     it is forgotten and the redrawn half fires fresh. */
  const firedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!live) return;
    const m = live.minute ?? 0;
    for (const k of [...firedRef.current]) {
      const at = Number(k.split(':')[2]);
      if (Number.isFinite(at) && at > m) firedRef.current.delete(k);
    }
  }, [live]);

  /* ---- who is on the grass at this minute ---- */
  /* Release AR: a chance is played out by the men it started with. A change that comes off the clock (the
     other dugout's substitution, a red card, a man going down) used to come onto the grass at its whole
     minute whatever was playing, and the part drops an action when the line up under it changes. So a goal
     still on its way at that minute lost its net and its card and the score changed with the ball in the
     air: every goal that waited its turn behind the chance of the minute before (it starts 0.3 into its
     minute behind a shot or a save and later behind a goal, so its ball is in just past the next whole
     minute) when their change was made in the goal's own minute, or a man was sent off or went down in the
     one after. The browser walk met exactly that at 79'. And any goal with such a change lost the end of
     its card. The change now waits for the action to end, ACTION_SPAN at most. Its line under the pitch
     and on the list is told at its own minute as before, and a change of mine is still on the grass at once
     (the rest of the half is drawn again then, and an action under it is rightly dropped). */
  // A tactics change can replace a future terminal chance during its wind-up.
  // Round 781: "already happened" reads the board too, so a chance at 45+3 is still future at 45+2.
  /* Round 1302: a goal a review rules out may be played a little before its own place (in a stoppage just ahead of
     the last kick's wind up). Its line is the screen's own (the engine keeps no shot for it), so it is not in the
     feed: it stays committed for as long as the feed holds the review it belongs to. */
  const motionStillCommitted = !motionEvent || motionEvent.event.minute + (motionEvent.event.plus ?? 0) <= clock || feed.includes(motionEvent.event)
    || feed.some(e => isRuledOut(e) && ruledOutKey(e) === motionEvent.key);
  const liveAction = running && !finished && motionStillCommitted ? motionEvent : null;
  /* Never from before the viewer opened: a last kick's wind up starts 1.05 before the whistle whenever the
     screen opens, and a match opened again inside it shows the men of the minute it opened at. */
  const castFrom = liveAction && clock >= liveAction.at && clock - liveAction.at <= ACTION_SPAN ? Math.max(liveAction.at, openedAt.current) : null;
  const castMinute = castFrom === null ? minute : Math.min(stageEnd, Math.floor(castFrom));
  const castPlus = castFrom === null ? plus : Math.max(0, Math.min(stageStop, Math.floor(castFrom)) - stageEnd);
  const captain = useMemo(() => liveNow ? matchCaptainAt(career, liveNow, castMinute, castPlus) : undefined,
    [career, liveNow, castMinute, castPlus]);
  const captainId = captain?.id;
  const men = useMemo(() => menAt(career, liveNow, report, castMinute, castPlus, minute), [career, liveNow, report, castMinute, castPlus, minute]);

  /* The keeper of a side at a minute, for the save line. */
  const keeperOf = (side: Side, m: number, added?: number): Seg => {
    if (!liveNow) return { t: side === 'me' ? `${career.clubName} keeper` : `${opponent} keeper` };
    if (side === 'me') {
      const gk = matchKeeperAt(career, liveNow, m, added);
      return { t: gk ? gk.name : `${career.clubName} keeper` };
    }
    const on = oppOnPitchAt(liveNow, m);
    const gk = on.find(p => p.p === 'GK') ?? on[0];
    return gk ? { t: gk.n, gen: gk.g } : { t: `${opponent} keeper` };
  };
  /* The feed carries names only, so a made up man in their eleven or on
     their bench is looked up here. Nobody real ever gets the tag: it is
     only ever true on a line the engine wrote as made up. */
  const oppGen = (name: string): boolean => !!liveNow
    && [...(liveNow.oppXi ?? []), ...(liveNow.oppBench ?? [])].some(p => p.n === name && !!p.g);
  /* One name as a segment, tagged when it is the other side's made up man. */
  const named = (side: Side, name: string): Seg => (side === 'opp' && oppGen(name) ? { t: name, gen: true } : { t: name });

  /* ---- the plan of this period on the shared pitch (Round 1101) ----
     This period's feed staged once: open play on a keyed generator, and every chance, kick off and dead
     ball of the feed. It is rebuilt only when what it reads changes (a sub, a red card, a redraw), never
     on a tick, and the scene only when the clock crosses into the plan's next stretch. */
  const pitchInput = useMemo(() => {
    const input = stagePitchInput(career, liveNow, report, stage, castMinute, castPlus, stageStop, openedAt.current, minute, settledReviews);
    if (equalizerMinute === undefined) return input;
    // Its announcement and score still use the full feed. At the tactical stop there is no running clock for a goal animation.
    return { ...input, feed: input.feed.filter(e => e.kind !== 'goal' || e.side !== 'opp' || placeOf(e) !== equalizerMinute) };
  }, [career, liveNow, report, stage, castMinute, castPlus, stageStop, minute, settledReviews, equalizerMinute]);
  const pitchKey = useMemo(() => JSON.stringify(pitchInput), [pitchInput]);
  // The key is the input's whole content, so the plan survives a minute tick that changed nothing.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plan = useMemo(() => pitchPlan(pitchInput), [pitchKey]);
  /* When each chance the pitch plays really starts. The plan plays one action at a time, so a chance in the
     minute after another waits its turn inside its own minute, and its line is announced when it starts. */
  const startAt = useMemo(() => new Map(plan.actions.filter(a => ruledOutOf(a.event) === null).map(a => [lineKey(a.event), a.at])), [plan]);
  /* Round 1218 fix: and when the goal a review rules out is played, by its review. */
  const ruledOutAt = useMemo(() => new Map(plan.actions.flatMap(a => { const id = ruledOutOf(a.event); return id === null ? [] : [[id, a.at] as [string, number]]; })), [plan]);
  /* When a line is told: at its place on the clock, or for a chance that waits, when its action starts.
     (The last kick of a period is wound up BEFORE its place, and is still told at its place.) */
  const firesAt = (e: LiveFeedEvent): number => Math.max(placeOf(e), startAt.get(lineKey(e)) ?? 0);

  /* Round 1101: which lines get their action on the pitch. Written once: the banner effect starts the
     motion with it, and the score that waits for the ball reads it. The last kick of a period is not one
     of them (it has its wind up before the whistle), nor anything before the minute this screen opened at,
     nor a chance the plan does not stage (of two at one place only the later line is played). */
  const playsOut = (e: LiveFeedEvent): boolean => {
    const terminal = e.minute === stageEnd && (e.plus ?? 0) === board;
    return !terminalWindup && !terminal && placeOf(e) >= openedAt.current && isChance(e) && startAt.has(lineKey(e));
  };

  /* ---- when a review opens (Round 1218 fix) ----
     A review used to open 0.05 before its minute whatever the pitch was doing: over a goal of the minute before
     that was still in the air (a chance may start 0.9 after its place and plays for 1.05), with the score not
     moved yet, so a card reading "goal ruled out" sat on a goal that then counted. And a goal a review ruled
     out was never drawn at all. Now:
       a ruled out goal is played first, and its review opens with the ball in the net;
       any other review (a penalty a review gives) opens at its own minute, so the foul is told first;
       no review opens while another action is still playing: it waits for that action to end;
       one due inside the last kick's wind up opens just before the wind up, and every review opens before
       the whistle of its period.
     Round 1302, the stoppage (see its state): a ruled out goal the plan does not stage is played with the clock
     stopped, and THEN its card opens. The clock stops for it at the first instant from its own place on at which
     nothing else is playing; ahead of a real last kick that is just before the wind up, so the kick is played
     whole after it. When the rest of the period has no such instant (real chances run back to back to the
     whistle, or the goal is at the whistle's own place) it stops AT the whistle: the last real action is over
     and counted, the ruled out goal is played and reviewed, and only then does the period end. Before this a
     card in that corner opened 0.05 before the whistle on whatever was there: on the last kick's real goal in
     the net with the score not moved yet (league match 2, seed 42322), or on a real shot's last picture. */
  const nextRuledOutKey = nextReview && isRuledOut(nextReview) ? ruledOutKey(nextReview) : null;
  /* Round 1302 fix 2: the goal a review is about to rule out is the action on the pitch, from its first frame until
     its review is settled. The line under the pitch says nothing meanwhile (the effect below the banner effect). */
  const ruledOutOn = !!nextRuledOutKey && motionEvent?.key === nextRuledOutKey;
  /* The next review is a ruled out goal the clock stops for. */
  const nextStopped = !!nextReview && isRuledOut(nextReview) && !ruledOutAt.has(nextReview.review!.id);
  const reviewOpensAt = (r: LiveFeedEvent): number => {
    const floor = Math.max(openedAt.current, stage === 'second' ? 46 : stage === 'extra' ? 90 : 0);
    const staged = ruledOutAt.get(r.review!.id);
    const playing = liveAction && liveAction.key === nextRuledOutKey ? liveAction.at : null;
    let t: number;
    /* A hair past NET_AT: the clock is a float, and a hair short of it the ball would stop on the line, not in the net.
       Under reduced motion the last picture shows at once, so the review opens a hair after its goal starts: after,
       never on the same instant, so the goal is on the pitch (and its minute on the clock) when the card comes. */
    if (staged !== undefined) t = (playing ?? Math.max(staged, floor)) + (reducedMotion ? 0.01 : NET_AT + 0.004);
    else {
      /* A ruled out goal the clock stops for: nothing of its own is played after its card, so it need not come
         before the wind up when it sits at the whistle's own place. */
      const stops = isRuledOut(r);
      t = placeOf(r);
      /* The last kick of a period is wound up ACTION_SPAN before the whistle. A review at the whistle's own place
         (the penalty it gives then IS the last kick) or one due inside a staged last kick's wind up opens just
         before that wind up, so the kick is played whole after it. */
      const atWhistle = r.minute === stageEnd && (r.plus ?? 0) === board;
      const lastKickStaged = plan.actions.some(a => placeOf(a.event) >= stageStop - 1e-6);
      const waitsForAward = awardPending && r.review?.decision === 'awarded' && placeOf(r) === stageStop - 1;
      if (!waitsForAward && (stops ? lastKickStaged && !atWhistle : atWhistle || lastKickStaged) && t > stageStop - ACTION_SPAN - 0.05) t = stageStop - ACTION_SPAN - 0.05;
      /* Never over an action still playing: it waits for that action to be over, a hair past its end (at its
         end to the frame, a goal's card and its last picture are still up). */
      const over = ACTION_SPAN + 0.01;
      for (const a of [...plan.actions].sort((x, y) => x.at - y.at)) {
        if (waitsForAward && placeOf(a.event) >= stageStop) continue;
        if (a.at < t - 1e-6 && t < a.at + over) t = a.at + over;
      }
      if (liveAction && liveAction.key !== nextRuledOutKey && liveAction.at < t - 1e-6 && t < liveAction.at + over) t = liveAction.at + over;
      /* No instant before the whistle with nothing playing: the clock stops for it at the whistle itself. */
      if (stops && t > stageStop - 0.05) return Math.max(floor, stageStop);
    }
    return Math.max(floor, Math.min(t, stageStop - 0.05));
  };
  /* A tactical stop holds the match clock, so a review due by that stop must be able to open there. */
  const reviewAt = nextReview ? reviewOpensAt(nextReview) : Infinity;
  reviewCap.current = reviewBeforeEqualizer ? Math.min(reviewAt, equalizer!.minute) : reviewAt;
  whistleHeld.current = running && !finished && (stopped || (nextStopped && reviewCap.current >= stageStop - 1e-9));
  /* No slack here: the clock is set to exactly this value when it would pass it (see the clock's own step). With
     a thousandth of slack a frame that landed just short of a whole minute opened the review one minute early on
     the clock, before the foul was told. The walk met that on a phone. */
  const reviewDue = !!nextReview && clock >= reviewCap.current;
  useEffect(() => {
    /* Round 1303 fix: nor while a real goal has a stoppage of its own (its card is up): the review waits for it. */
    if (!running || finished || reviewEvent || !nextReview || !reviewDue || goalStop) return;
    if (!nextStopped) { setReviewEvent(nextReview); return; }
    /* The stoppage: first the goal (it starts further down, below the banner effect), and then, with its ball
       in the net, the card. */
    if (stoppage && stoppage.id === nextReview.review!.id && stoppage.t >= stoppageOpen - 1e-9) setReviewEvent(nextReview);
  }, [running, finished, reviewEvent, nextReview, reviewDue, nextStopped, stoppage, stoppageOpen, goalStop]);
  /* A stoppage never outlives its review: if the review is gone (settled by Skip, or the rest of the period was
     drawn again without it), the match clock is let go at once. */
  const stoppageStale = !!stoppage && nextReview?.review?.id !== stoppage.id;
  useEffect(() => { if (stoppageStale) setStoppage(null); }, [stoppageStale]);
  /* The goal a review is about to rule out starts on the pitch when its turn comes, like any chance. Only the
     next review's: one review at a time. */
  useEffect(() => {
    if (!running || finished || !nextReview || !nextRuledOutKey || (reviewEvent && reviewEvent !== nextReview)) return;
    const at = ruledOutAt.get(nextReview.review!.id);
    if (at === undefined || at > clock || firedRef.current.has(nextRuledOutKey)) return;
    firedRef.current.add(nextRuledOutKey);
    setMotionEvent({ event: { minute: nextReview.minute, ...(nextReview.plus ? { plus: nextReview.plus } : {}), side: nextReview.side, kind: 'goal', text: nextReview.text }, key: nextRuledOutKey, at: clock });
    // firedRef is a ref; the clock, the plan and the review are the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock, running, finished, reviewEvent, nextReview, nextRuledOutKey, ruledOutAt]);

  /* ---- banners and the event line, off the committed feed ---- */
  useEffect(() => {
    if (!running || finished) return;
    const lo = stage === 'first' ? 0 : stage === 'extra' ? 91 : 46;
    const hi = stageEnd;
    let big: Banner | null = null;
    let small: Seg[] | null = null;
    let moved: LiveFeedEvent | null = null;
    let scored: { e: LiveFeedEvent; key: string; banner: Banner } | null = null;
    let stop: { e: LiveFeedEvent; key: string; t: number; last: boolean } | null = null;
    let stopScored: { e: LiveFeedEvent; key: string; banner: Banner } | null = null;
    const lines: LogLine[] = [];
    for (const e of feed) {
      /* Round 781: a line in the board fires when the clock reaches its plus.
         Round 1101: and a chance that waits its turn on the pitch fires when its action starts. */
      if (e.kind === 'halftime' || e.minute < lo || e.minute > hi || firesAt(e) > clock) continue;
      if (!cmVarCanAnnounce(e, feed, settledReviews)) continue;
      /* Round 1218 fix: a chance that would start in the very tick a review opens waits for the review to close.
         Round 1302: not at the whistle, where nothing starts any more: the last kick's line is told on time, so the
         list has its goal when the score does, before the ruled out goal the whistle is waiting for. */
      if (reviewDue && reviewCap.current < stageStop - 1e-6 && isChance(e) && firesAt(e) >= reviewCap.current - 1e-6) continue;
      const key = `${e.kind}:${e.side}:${e.minute}${e.plus ? `+${e.plus}` : ''}:${e.text}`;
      if (firedRef.current.has(key)) continue;
      firedRef.current.add(key);
      /* Round 1303 fix (finding 6): a goal in the place before the last kick stops the clock and is played now
         (see goalStop), when its line fires on time and nothing else has the pitch. */
      const under = e === underKick && (e === lateAward ? clock < stageStop : terminalWindup && clock - firesAt(e) <= 0.5)
        && !reviewEvent && !stopped && !goalStopNow.current;
      if (playsOut(e) || under) { setMotionEvent({ event: e, key, at: clock }); moved = e; }
      if (under) stop = { e, key, t: 0, last: false };
      /* And the last kick's own goal, in the net as the whistle is due: its card is held with the whistle waiting. */
      if (lastKickOwed && liveAction && e === terminalAction) { moved = e; stop = { e, key: liveAction.key, t: NET_AT, last: true }; }
      const club = e.side === 'me' ? career.clubName : opponent;
      const side: Side = e.side === 'me' ? 'me' : 'opp';
      const who: Seg = e.text ? named(side, e.text) : { t: club };
      /* Round 505 review: the event's own flank and spot flags first. Two
         corners can share kind, side, minute and taker with different
         flanks, and the keyed lookup below cannot tell them apart; it stays
         only as the fallback for a feed line that carries none of them. */
      const x: Extra | undefined = e.flank || e.penalty || e.freeKick
        ? { flank: e.flank, penalty: e.penalty, freeKick: e.freeKick }
        : extras.get(`${e.kind}:${e.side}:${e.minute}:${e.text}`);
      const bigBefore = big as Banner | null;
      const smallBefore = small as Seg[] | null;
      switch (e.kind) {
        case 'goal': {
          /* Round 1146: an own goal names the man who put it in. He plays for the other side, so that is
             the side his MADE UP tag is read on; the club under the line is still the club that got the goal. */
          const scorer: Seg = goalScorerSeg(e, side, who, named);
          big = {
            /* Round 1146: the mark the report prints, from the same function, after the minute as the report has it. */
            segs: goalSegs(e.og ? 'GOAL! Own goal, ' : x?.penalty ? 'GOAL! Penalty, ' : e.longFreeKick ? 'GOAL! Long free kick, ' : x?.freeKick ? 'GOAL! Free kick, ' : 'GOAL! ', scorer, e, { penalty: x?.penalty, og: e.og }),
            club,
            tone: e.side === 'me' ? 'me' : 'opp',
          };
          scored = { e, key, banner: big };
          if (stop && (stop as { e: LiveFeedEvent }).e === e) stopScored = scored;
          break;
        }
        case 'var':
          /* Round 1218 fix: the line says whose it was, like the report's own row: the man and his club. */
          if (e.review) small = e.text ? [{ t: `${cmVarLabel(e.review)}: ` }, who, { t: ` (${club})` }] : [{ t: `${cmVarLabel(e.review)}, ${club}` }];
          break;
        case 'yellow': big = { segs: [{ t: 'Booked: ' }, who, { t: ` ${minuteLabel(e)}` }], club, tone: 'none' }; break;
        case 'red': big = { segs: [{ t: 'RED CARD! ' }, who, { t: ` ${minuteLabel(e)}` }], club, tone: 'none' }; break;
        case 'injury': big = { segs: [{ t: 'Injury: ' }, who, { t: ` ${minuteLabel(e)}` }], club, tone: 'none' }; break;
        case 'sub': {
          /* The feed writes a sub as "X on for Y"; each name is tagged on its own. */
          const at = e.text.indexOf(' on for ');
          big = at > 0
            ? { segs: [{ t: 'Sub: ' }, named(side, e.text.slice(0, at)), { t: ' on for ' }, named(side, e.text.slice(at + 8))], club, tone: 'none' }
            : { segs: [{ t: `Sub: ${e.text}` }], club, tone: 'none' };
          /* Round 1331: a change at the break before extra time is told on the line under the pitch, so the
             extra time banner (and the aggregate on a second leg) keeps its place as the stage opens. */
          if (liveNow?.et && e.minute === liveNow.et.from && !e.plus) { small = big.segs; big = null; }
          break;
        }
        case 'shot':
          small = [{ t: e.longFreeKick ? 'Long free kick wide from ' : 'Shot: ' }, who];
          break;
        case 'save':
          small = e.longFreeKick ? [{ t: 'Long free kick saved from ' }, who] : [{ t: x?.penalty ? 'Penalty saved! ' : 'Save! ' }, keeperOf(e.side === 'me' ? 'opp' : 'me', e.minute, e.plus)];
          break;
        case 'corner':
          /* Round 505: the flank and the taker, "Corner, left, Saka"; the club when nobody is named. */
          small = [{ t: x?.flank ? `Corner, ${x.flank}, ` : 'Corner, ' }, who];
          break;
        case 'throwin':
          small = [{ t: `Throw in, ${club}` }];
          break;
        case 'foul': small = [{ t: 'Foul by ' }, who]; break;
        default: break;
      }
      /* Round 1101: whatever this line announced also goes on the list beside the pitch, with its minute
         in front (so the minute a banner ends on is left off). */
      const bigNow = big as Banner | null;
      const smallNow = small as Seg[] | null;
      const said = bigNow !== bigBefore && bigNow ? bigNow.segs : smallNow !== smallBefore ? smallNow : null;
      if (said) {
        const at = minuteLabel(e);
        const highlight = e.kind === 'save' ? (side === 'me' ? opponent : career.clubName)
          : ['goal', 'var', 'red', 'yellow', 'injury'].includes(e.kind) || x?.penalty ? club : undefined;
        lines.unshift({ key, at, segs: said.filter(sg => sg.t !== ` ${at}`), highlight });
      }
    }
    /* Round 1101: a goal that fired on time and has the pitch (it is the last chance at its place, so its
       action is the one playing) gets the goal sequence in place of the pill: its card rises when the ball
       is in the net. A goal fired late (Skip, a catch up) keeps the pill, and so does the last kick of a period. */
    /* Round 1303 fix: a goal with a stoppage of its own is the one whose sequence this is, whatever else was told
       in the same tick (a second goal at its place keeps the pill, as the earlier of two at one place always has). */
    const stopped1 = stopScored as { e: LiveFeedEvent; key: string; banner: Banner } | null;
    const sequence = stopped1 ?? (scored as { e: LiveFeedEvent; key: string; banner: Banner } | null);
    if (sequence && (stopped1 !== null || (moved === sequence.e && clock - firesAt(sequence.e) <= 0.5))) {
      const count = goalCardCount(career, feed, sequence.e);
      /* Nothing says GOAL before the ball is in: its line on the list beside the pitch waits with the score
         (the effect below tells it), and the line under the pitch says nothing else while the goal plays. */
      const at = lines.findIndex(l => l.key === sequence.key);
      const line: LogLine = at >= 0 ? lines.splice(at, 1)[0] : { key: sequence.key, at: minuteLabel(sequence.e), segs: sequence.banner.segs, highlight: sequence.banner.club };
      /* Round 1303 fix: a goal with a stoppage of its own. The last kick's card belongs to the wind up the pitch
         has already played (that action's key and its start), every other goal's to the action starting now. */
      const asked = stop as { e: LiveFeedEvent; key: string; t: number; last: boolean } | null;
      const stopNow = asked && asked.e === sequence.e ? { key: asked.key, t: asked.t, last: asked.last } : null;
      const held = stopNow?.last && liveAction ? liveAction : null;
      setGoalMoment({ key: held ? held.key : sequence.key, at: held ? held.at : clock, side: sequence.e.side === 'me' ? 'me' : 'opp', segs: sequence.banner.segs, club: sequence.banner.club, nth: count.nth, season: count.season, line });
      if (stopNow) {
        goalStopNow.current = stopNow;
        setGoalStop(stopNow);
        if (stopNow.last) lastKickDone.current = stopNow.key;
      }
      if (big === sequence.banner) big = null;
      small = null;
      setEventLine(null);
    }
    if (lines.length) setLog(prev => [...lines, ...prev]);
    if (big) {
      setBanner(big);
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
      bannerTimer.current = setTimeout(() => { goalPill.current = false; setBanner(null); }, 2600);
      goalPill.current = (big as Banner).tone !== 'none';
    }
    if (small) setEventLine(small);
    // The feed, its extras and the clock are the inputs; the rest are stable per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock, stage, stageEnd, board, feed, extras, running, finished, terminalWindup, startAt, settledReviews, reviewDue]);
  useEffect(() => () => { if (bannerTimer.current) clearTimeout(bannerTimer.current); }, []);
  /* Round 1302 fix 2: the line under the pitch says nothing while a goal a review rules out is played and reviewed,
     the rule a real goal has had since Round 1101. Before this the last small line told ("Throw in, Aston Villa")
     sat under the ruled out goal and under its card. One rule for every way a line gets there: whatever is told
     meanwhile (the list beside the pitch has it) is taken off the line again. The ruling itself ("VAR: goal ruled
     out: ...") is told the moment the review is settled, and by then that goal is no longer the next review's. */
  useEffect(() => { if (ruledOutOn && eventLine) setEventLine(null); }, [ruledOutOn, eventLine]);
  /* Round 1302, where a stoppage starts: the goal a review rules out, from the frame on the screen, with the match
     clock standing where it is. It is declared BELOW the banner effect on purpose. A real goal told in this very
     commit (the last kick's, when the clock stops at the whistle) has just put its pill up there, and the
     stoppage waits for that pill to come down (2.6 seconds): a pill that says GOAL for one side straight above a
     card that says "goal ruled out" for the other is the misreading this fix exists to end. The pill's own timer
     clears it, which brings this effect round again (`banner` is an input for that reason alone). */
  useEffect(() => {
    if (!running || finished || reviewEvent || !nextReview || !reviewDue || !nextStopped) return;
    const id = nextReview.review!.id;
    /* Round 1303 fix: nor under a real goal's own stoppage (the last kick's goal, its card held at the whistle).
       The ref is set in the very commit that stoppage is asked for, by the banner effect above; `goalStop` is an
       input so this comes round again when it is over. */
    if ((stoppage && stoppage.id === id) || goalPill.current || goalStopNow.current) return;
    setStoppage({ id, t: 0 });
    setMotionEvent({ event: { minute: nextReview.minute, ...(nextReview.plus ? { plus: nextReview.plus } : {}), side: nextReview.side, kind: 'goal', text: nextReview.text }, key: ruledOutKey(nextReview), at: clock });
    // The clock stands still while this runs; the review, the stoppage and the pill are the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, finished, reviewEvent, nextReview, reviewDue, nextStopped, stoppage, banner, goalStop]);

  /* ---- the dots and the ball, off the shared pitch (Round 1101): the plan is built further up ---- */
  const sceneKey = pitchSceneKey(plan, clock);
  // The key changes exactly when the scene does, so the clock itself is deliberately not a dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scene = useMemo(() => pitchScene(plan, clock), [plan, sceneKey]);
  /* The part places roles; who each one is (his name, number, id, armband) is this screen's own. */
  const manOf = useMemo(() => new Map([...men.mine, ...men.theirs].map(m => [m.key, m])), [men]);
  /* Round 1521: each figure is one generic person, the same man in every match (see lookKeyOf). */
  const looks = useMemo(() => new Map([...men.mine, ...men.theirs].map(m => [m.key, figureLook(lookKeyOf(m, career.clubName, opponent))])), [men, career.clubName, opponent]);
  /* Round 1302: in a stoppage the match clock stands still and the action on the pitch runs on the stoppage's own.
     Round 1303 fix: a real goal's stoppage likewise. The last kick's is read off its own wind up, which started
     ACTION_SPAN before the whistle and has the ball in the net: a hair inside its end, so that last picture stays
     for as long as the whistle waits (at the whistle itself the clock stands a float's breadth past the action). */
  const lastKickOn = !!terminalAction && terminalAction.kind === 'goal' && !!liveAction && liveAction.event === terminalAction;
  const goalClock = goalStop ? (goalStop.last && liveAction ? liveAction.at + Math.min(goalStop.t, ACTION_SPAN - 0.001) : clock + goalStop.t) : clock;
  const motion = useLiveSimMotion(scene, reviewEvent?.review?.decision === 'awarded' ? null : motionEvent,
    goalStop ? goalClock : lastKickOn && liveAction && clock >= stageStop ? liveAction.at + ACTION_SPAN - 0.001 : clock + (stoppage?.t ?? 0),
    running && !finished && motionStillCommitted, reducedMotion, true);
  /* Round 1303 fix: the last kick of the period is a goal, its wind up is what the pitch has just played, and its
     card has not had its time: the whistle waits (the banner effect starts the stoppage in this same commit, when
     that goal's line fires). Not after Skip, and not for a kick the pitch dropped (the line up changed under it):
     those keep the pill, as every goal told late does. */
  const lastKickOwed = running && !finished && lastKickOn && !!liveAction && !reviewEvent && clock >= stageStop - 1e-9
    && motion.action === 'goal' && lastKickDone.current !== liveAction.key && !firedRef.current.has(lineKey(terminalAction!));
  if (lastKickOwed) whistleHeld.current = true;

  /* ---- the goal sequence (Round 1101), derived in render and never from effect state ---- */
  const goalPhase = goalWindow(liveAction, goalClock, reducedMotion);
  /* An action the pitch has shown and then stopped showing before its time is one the part dropped (the line
     up changed under it: a substitution in a goal's wind up). The goal it was has nothing left to wait for. */
  const shownAction = useRef<string | null>(null);
  const [droppedKey, setDroppedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!liveAction) return;
    if (motion.action !== 'pass') shownAction.current = liveAction.key;
    else if (shownAction.current === liveAction.key && clock - liveAction.at < ACTION_SPAN && droppedKey !== liveAction.key) setDroppedKey(liveAction.key);
  });
  /* The card and the hold exist only inside the goal's own action, and only while the pitch is drawing it. */
  const gm = goalMoment && liveAction && liveAction.key === goalMoment.key && goalClock - goalMoment.at >= 0 && goalClock - goalMoment.at <= ACTION_SPAN
    && motion.action === 'goal' ? goalMoment : null;
  const cardUp = !!gm && goalPhase === 'net';
  /* Under reduced motion the last frame shows at once, so the hold is the first stretch after the line fires. */
  const holding = cardUp && !!gm && (!reducedMotion || clock - gm.at < GOAL_HOLD_SPAN);
  holdRate.current = holding ? GOAL_HOLD_SPAN / (GOAL_HOLD_SECONDS[speed] ?? 2.5) : 0;
  /* The score the eyes see waits for the ball. The engine counts a goal from its place on the clock; it is
     SHOWN from the instant its ball is in the net, which is its start on the pitch plus NET_AT (plus nothing
     under reduced motion, where the last frame shows at once). That is read off the clock and the plan, never
     off state an effect sets, so no frame can paint the new score early while an effect catches up. Only a
     goal the engine has already counted ever waits (the last kick of a period, wound up before its place,
     never does), and one the part dropped does not. Nothing is ever taken off the engine's own count, which
     the attributes keep. */
  const waiting: Record<Side, number> = { me: 0, opp: 0 };
  if (running && !finished) {
    const lo = stage === 'first' ? 0 : stage === 'extra' ? 91 : 46;
    for (const e of feed) {
      /* Round 1303 fix: a goal played in a stoppage of its own (the place before a last kick) waits for its ball
         like any other: from the frame the clock reaches its place (its line fires after that frame) until its
         ball is in the net. One that is told without a stoppage (Skip, a catch up) does not wait. */
      if (e === underKick && placeOf(e) <= clock) {
        const told = firedRef.current.has(lineKey(e));
        const pending = told
          ? goalStop?.key === lineKey(e) && goalStop.t < (reducedMotion ? 0 : NET_AT)
          : terminalWindup || (e === lateAward && clock < stageStop);
        if (pending) waiting[e.side as Side] += 1;
        continue;
      }
      if (e.kind !== 'goal' || e.side === 'none' || e.minute < lo || e.minute > stageEnd || placeOf(e) > clock || !playsOut(e)) continue;
      /* The pitch counts the action from the tick its line fired on, a hair after the instant the plan gave
         it. Once that action is the one playing, the wait is read off its own start, so the new score and the
         ball in the net are the same frame (read off the plan alone the score led the net by one frame). */
      const struck = liveAction?.event === e ? liveAction.at : firesAt(e);
      if (clock >= struck + (reducedMotion ? 0 : NET_AT) || droppedKey === lineKey(e)) continue;
      waiting[e.side]++;
    }
  }
  const shownMy = Math.max(0, myGoalsNow - waiting.me);
  const shownOpp = Math.max(0, oppGoalsNow - waiting.opp);
  /* The list beside the pitch and the line under it are told about a goal when the score is: with the ball
     in the net, or the moment that goal stops waiting for any other reason (its action was dropped, Skip).
     Never before. */
  const goalStillWaiting = !!goalMoment && running && !finished && droppedKey !== goalMoment.key
    && goalClock < goalMoment.at + (reducedMotion ? 0 : NET_AT);
  const toldGoal = useRef<string | null>(null);
  const periodOn = running && !finished && clock < stageStop;
  useEffect(() => {
    if (!goalMoment || goalStillWaiting || toldGoal.current === goalMoment.key) return;
    toldGoal.current = goalMoment.key;
    setLog(prev => [goalMoment.line, ...prev]);
    if (periodOn) setEventLine(goalMoment.line.segs);
  }, [goalMoment, goalStillWaiting, periodOn]);
  // Goals enter the log at net contact, even during a stoppage on a frozen clock.
  // Saves and missed penalties can enter on the strike, so hide those during flight.
  const inFlight = liveAction && liveAction.event.kind !== 'goal' && liveAction.key !== droppedKey
    && !reducedMotion && clock < liveAction.at + NET_AT ? liveAction.key : null;
  const highlights = useMemo(() => log.filter(line => line.highlight && line.key !== inFlight), [log, inFlight]);
  /* Round 1303 fix: a tap on the card of a goal in a stoppage of its own ends that stoppage and nothing else (the
     match clock stands where it stood, so the last kick after it is still wound up whole). */
  const skipGoal = () => {
    if (goalStopNow.current) { endGoalStop(); return; }
    if (gm) setClock(c => Math.min(clockLimit, Math.max(c, gm.at + ACTION_SPAN + 0.001)));
  };

  /* ---- the change sheet: tap one of your dots ---- */
  const sheetRef = useRevealScroll<HTMLDivElement>(`pick:${picking ?? ''}`, { skipFirst: true });
  const closeSheet = () => {
    setPicking(null);
    setPaused(pausedBefore.current);
  };
  const openSheet = (id: string) => {
    if (!canChange) return;
    if (picking === id) { closeSheet(); return; }
    if (picking === null) { pausedBefore.current = paused; setPaused(true); }
    setPicking(id);
    setPanel(null);
  };

  /* ---- match mode (Round 1101): one panel at a time, Back, Escape, and a page that stays put ---- */
  const togglePanel = (p: Panel) => {
    if (picking !== null) closeSheet();
    setPanel(current => (current === p ? null : p));
  };
  /* The interval is the real dressing room, drawn in the page as it always was. Everything else of a
     match (a period being played, the whistle, full time) is the stage. */
  const stageUp = (!!live || !!report) && !(stage === 'interval' && !!career.live) && !collapsed;
  /* Back pauses the match and folds the stage away to a small card in the page. */
  const leaveStage = () => {
    pausedBeforeBack.current = picking !== null ? pausedBefore.current : paused;
    if (panel === 'tactics') setPanel(null);
    setPicking(null);
    setPaused(true);
    setCollapsed(true);
  };
  /* And the card's one button puts the stage back, with the pause it had. */
  const backToMatch = () => {
    setCollapsed(false);
    setPaused(pausedBeforeBack.current);
  };
  /* Escape closes whatever is open, and with nothing open it is Back. */
  const stageBox = useRef<HTMLDivElement>(null);
  const onEscape = useRef<() => void>(() => {});
  onEscape.current = () => {
    if (picking !== null) closeSheet();
    else if (panel !== null) setPanel(null);
    else leaveStage();
  };
  useEffect(() => {
    if (!stageUp) return;
    /* Round 1568: an Escape another layer already took (a Radix dialog or the site menu reached by Shift+Tab,
       which close themselves and mark the key handled) is not also Back for the match. */
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') onEscape.current();
      else if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey && stageBox.current) tabRoundTheStage(e, stageBox.current);
    };
    /* The button that opened the match is under the stage now. The keyboard starts from the stage itself,
       so the first Tab lands on Back and not on something that cannot be seen. */
    const box = stageBox.current;
    if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
    window.addEventListener('keydown', onKey);
    /* The stage is the whole window, so the page under it must not scroll while it is up. */
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = was;
    };
  }, [stageUp]);
  const changeMinute = Math.min(stageEnd, Math.floor(clock));
  // Pause once on a keeper exit. The manager can still close tactics and
  // choose a bench change. Never use a card ahead of the displayed clock.
  const askedKeeper = useRef<string | null>(null);
  // motionEvent can still carry the previous chance after its animation.
  // Only the lineup actually shown on the pitch should delay this prompt.
  const keeperNeeded = stageUp && canChange && !picking && castMinute === changeMinute && (castPlus ?? 0) === (plus ?? 0)
    ? emergencyKeeperOptions(career, changeMinute, plus) : null;
  const lostKeeper = keeperNeeded?.choices.length ? keeperNeeded.keeperId : null;
  useEffect(() => {
    if (!lostKeeper || askedKeeper.current === lostKeeper) return;
    askedKeeper.current = lostKeeper;
    setPanel('tactics');
    onMark(changeMinute, plus);
  }, [lostKeeper, changeMinute, plus, onMark]);
  /* The sheet holds the clock, and the pause button is locked under it, so
     the only way the picked man leaves the grass with it open is a skip or
     a redraw. Either way the sheet closes rather than offering a change the
     engine will refuse. A man down injured and not yet replaced is still
     his to change, so he stays. */
  useEffect(() => {
    if (!picking) return;
    if (!running || !liveNow) { closeSheet(); return; }
    /* Round 548: same inclusive read as the pitch above, so the action sheet for
       a man you have just taken off closes instead of hanging over a dot that
       is no longer his. */
    const on = new Set(myOnPitchAt(liveNow, minute + 1));
    /* Round 781: in a board, only what the clock has reached there. */
    const gone = liveGoneIds(liveNow, minute, plus);
    const by = playedBy(minute, plus);
    for (const inj of [...(liveNow.h1Injuries ?? []), ...(liveNow.h2Injuries ?? [])]) {
      if (inj.id && by(inj) && on.has(inj.id)) gone.delete(inj.id);
    }
    if (!on.has(picking) || gone.has(picking)) closeSheet();
    // closeSheet is stable per render; the inputs are the pick, the stage, the match and the minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking, running, liveNow, minute, plus]);
  const doSub = (inId: string) => {
    if (!picking || !liveNow) return;
    onChange(changeMinute, { kind: 'sub', outId: picking, inId }, plus);
    closeSheet();
  };
  const doShape = (m: Mentality) => {
    if (!liveNow) return;
    onChange(changeMinute, { kind: 'shape', mentality: m }, plus);
  };
  /* Round 1331: the match's own substitution rule, read at this clock. */
  const room = liveNow ? changeRoom(career, liveNow, changeMinute, plus) : null;
  const subsLeft = room?.subsLeft ?? 0;
  const picked = picking ? career.squad.find(p => p.id === picking) ?? null : null;
  const sheetOpen = !!(picking && picked && canChange);
  /* Round 505: ordered for the man coming off, same position first. */
  const bench: CMPlayer[] = useMemo(() => {
    if (!liveNow || !career.live) return [];
    const usedUp = new Set<string>();
    for (const s of liveNow.subs ?? []) if (s.offId) usedUp.add(s.offId);
    for (const inj of [...(liveNow.h1Injuries ?? []), ...(liveNow.h2Injuries ?? [])]) if (inj.id) usedUp.add(inj.id);
    return benchFor(career, picking ?? undefined).filter(p => !usedUp.has(p.id));
  }, [career, liveNow, picking]);
  const benchClock = { minute: changeMinute, plus };
  const warming = liveNow && sheetOpen ? activeWarmups(liveNow, benchClock, bench) : [];

  /* Somebody down and not yet replaced comes off the grass (that is what an
     injury is) and gets a line under the pitch instead, so the change is one
     tap away rather than lost with his dot. */
  const injuredWaiting: CMPlayer[] = useMemo(() => {
    if (!liveNow || !running) return [];
    const on = new Set(myOnPitchAt(liveNow, minute));
    /* Round 781: an injury or a red deeper in the board has not happened yet. */
    const by = playedBy(minute, plus);
    const reds = new Set<string>();
    for (const c of [...(liveNow.h1Cards ?? []), ...(liveNow.h2Cards ?? [])]) if (c.kind === 'red' && c.id && by(c)) reds.add(c.id);
    const out: CMPlayer[] = [];
    for (const inj of [...(liveNow.h1Injuries ?? []), ...(liveNow.h2Injuries ?? [])]) {
      if (!inj.id || !by(inj) || !on.has(inj.id) || reds.has(inj.id)) continue;
      const p = career.squad.find(q => q.id === inj.id);
      if (p) out.push(p);
    }
    return out;
  }, [liveNow, running, minute, plus, career]);

  const skipTo = (target: number) => {
    const reached = playedBy(Math.min(stageEnd, target), Math.max(0, target - stageEnd));
    setSettledReviews(previous => new Set([...previous, ...feed.filter(e => e.kind === 'var' && e.review && (target === stageStop ? e.minute <= stageEnd : reached(e))).map(e => e.review!.id)]));
    setReviewEvent(null);
    setStoppage(null);
    goalStopNow.current = null;
    setGoalStop(null);
    if (target === stageStop && liveAction && terminalAction && liveAction.event === terminalAction) lastKickDone.current = liveAction.key;
    setMotionEvent(current => (current && current.key.startsWith('ruledout:') ? null : current));
    setClock(target);
  };

  useEffect(() => {
    if (!running || !skipPastDecision.current || decisionReached || collapsed) return;
    if (decisionAt === null) skipPastDecision.current = false;
    skipTo(decisionAt ?? stageStop);
    // Continue a requested skip against the newly settled event list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, decisionAt, decisionReached, collapsed, stageStop]);

  const requestSkip = () => {
    skipPastDecision.current = decisionAt !== null;
    skipTo(decisionAt ?? stageStop);
  };

  const chooseDismissal = (action: 'apply' | 'keep') => {
    if (!dismissalRed || !onDismissal) return;
    setDismissalError(!onDismissal(dismissalRed.minute, dismissalPlus, action));
  };
  const chooseFitnessBench = (action: 'apply' | 'keep') => {
    if (!fitnessTrigger || !onFitnessBench) return;
    setFitnessError(!onFitnessBench(fitnessTrigger.minute, action));
  };
  const chooseEqualizer = (choice: LateEqualizerChoice) => {
    if (!equalizer || !onLateEqualizer) return;
    setEqualizerError(!onLateEqualizer(equalizer.minute, choice));
  };

  /* ---- the interval: the real dressing room, embedded ---- */
  const startSecond = () => {
    onStartSecondHalf();
    setStage('second');
    clearAction();
    setClock(46);
    setPaused(false);
    setPicking(null);
    setEventLine(null);
  };

  if (!live && !report) return null;

  // The headline uses home-first order. The tie follows the manager,
  // including when the player's club is away. Only count visible goals.
  const legLine = (heldMine = 0, heldTheirs = 0) => {
    if (!legCtx) return null;
    const { leg1Mine, leg1Theirs, leg1Home } = legCtx;
    const mine = Math.max(0, legCtx.aggMine - heldMine);
    const theirs = Math.max(0, legCtx.aggTheirs - heldTheirs);
    const lead = mine > theirs ? ' · You lead' : mine < theirs ? ' · You trail' : '';
    return `First leg ${leg1Mine}-${leg1Theirs} ${leg1Home ? 'at home' : 'away'} · Agg ${mine}-${theirs}${lead}`;
  };
  const [intervalScoreFirst, intervalScoreSecond] = inFixtureOrder(mineFirst,
    <span data-cm-score-of="me">{myGoalsNow}</span>,
    <span data-cm-score-of="opp">{oppGoalsNow}</span>);
  const [intervalNameFirst, intervalNameSecond] = inFixtureOrder(mineFirst,
    <span className="text-primary">{career.clubName}</span>,
    <span>{opponent}</span>);

  if (stage === 'interval' && career.live) {
    return (
      <div className="max-w-md mx-auto space-y-3" data-cm-live-stage="interval">
        <div className="bg-card border border-border rounded-2xl p-3 text-center">
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest">{compLabel} · Half time</div>
          {/* Round 1340: home side first, each number marked with whose it is like the strip's digits. */}
          <div data-cm-live-score className="text-2xl font-display font-bold text-foreground tabular-nums mt-1">
            {intervalScoreFirst} - {intervalScoreSecond}
          </div>
          <div className="text-[10px] text-muted-foreground">{intervalNameFirst} vs {intervalNameSecond}</div>
          {legCtx && (
            <div className="mt-1 text-[10px] text-muted-foreground tabular-nums" data-cm-live-agg={`${legCtx.aggMine}-${legCtx.aggTheirs}`}>
              {legLine()}
            </div>
          )}
        </div>
        <LiveStats stats={stats} counts={counts} clubName={career.clubName} opponent={opponent} mineFirst={mineFirst} />
        <HalftimeScreen
          career={career}
          onSub={onSub}
          onShape={onShape}
          onTalk={onTalk}
          onSecondHalf={startSecond}
          onChange={c => onChange(46, c)}
        />
      </div>
    );
  }

  const onPitchPlayers = men.mine
    .map(d => (d.id ? career.squad.find(p => p.id === d.id) : undefined))
    .filter((p): p is CMPlayer => !!p)
    .sort((a, b) => a.fitness - b.fitness);

  /* Round 670: a match that went to extra time ends AET, and its clock reads ET while it runs. */
  const badge = stage === 'done'
    ? (report?.detail?.et ? 'AET' : report?.detail?.added ? `FT 90+${report.detail.added.h2}'` : 'FT')
    : finished ? 'Full time' : stage === 'extra' ? `ET ${minuteLabel({ minute, plus })}` : `LIVE ${minuteLabel({ minute, plus })}`;

  /* ---- match mode's own bits (Round 1101) ---- */
  const tacticsInStrip = running && !finished && !!liveNow;
  const kicksUp = panel === 'kicks' && stage === 'done' && !!report?.shootout;
  const sidePanel: Panel | 'change' | 'dismissal' | 'fitness' | 'late-equalizer' | null = dismissalReady ? 'dismissal' : fitnessReady ? 'fitness'
    : equalizerReady ? 'late-equalizer'
    : sheetOpen ? 'change' : panel === 'kicks' ? (kicksUp ? 'kicks' : null) : panel;
  /* The label rules read the pitch as the eyes do: on its side, across is along. */
  const drawn = [...motion.mine, ...motion.theirs].map(p => (landscape ? { key: p.key, x: 100 - p.y, y: p.x } : p));
  const above = labelsAbove(drawn);
  const short = labelsShort(drawn);
  /* The scorer card sits in the half the goal did NOT go in, so it never covers the scorer and the men
     celebrating with him: my side attacks the top goal (the right one on its side), theirs the other. */
  const cardSpot = !gm ? '' : landscape
    ? (gm.side === 'me' ? 'left-[4%] right-[52%] top-[34%]' : 'left-[52%] right-[4%] top-[34%]')
    : (gm.side === 'me' ? 'inset-x-[7%] top-[62%]' : 'inset-x-[7%] top-[16%]');
  const poss = stats ? Math.round(stats.possession) : null;
  const focus = compact && periodOn && !reviewEvent && !ruledOutOn && !cardUp
    ? livePhase(pitchBeatAt(plan, clock), motion, liveAction?.event.side) : null;
  const quietLabel = (key: string) => compact && key !== motion.holderKey && key !== motion.cue?.by
    && key !== motion.cue?.on && !motion.poses[key]?.kick && !motion.poses[key]?.catching;
  const shownLog = sidePanel === 'moments' ? highlights : compact ? [] : log.slice(0, 5);
  /* Round 1340: the digits and the names either side of them read home side first, my club in green wherever
     it sits. Each digit keeps its data-cm-score-of and its slam. */
  const [scoreFirst, scoreSecond] = inFixtureOrder(mineFirst,
    <span key={`m${shownMy}`} data-cm-score-of="me" className={cardUp && gm?.side === 'me' ? 'cm-slam inline-block' : undefined}>{shownMy}</span>,
    <span key={`o${shownOpp}`} data-cm-score-of="opp" className={cardUp && gm?.side === 'opp' ? 'cm-slam inline-block' : undefined}>{shownOpp}</span>);
  const scoreDigits = (
    <>
      {scoreFirst}
      {' - '}
      {scoreSecond}
    </>
  );
  const [nameFirst, nameSecond] = inFixtureOrder(mineFirst, career.clubName, opponent);
  const toneFirst = mineFirst ? 'text-primary' : 'text-foreground';
  const toneSecond = mineFirst ? 'text-foreground' : 'text-primary';
  const statPair = (mine: string, theirs: string) => (mineFirst
    ? <><b className="text-foreground">{mine}</b> {theirs}</>
    : <>{theirs} <b className="text-foreground">{mine}</b></>);

  return (
    <div className="max-w-md mx-auto" data-cm-live-stage={stage} data-cm-live-minute={minute} data-cm-live-plus={plus ?? 0}>
      <CelebrationStyles />
      {collapsed ? (
        /* Back was pressed: the match waits here, paused, one tap from the stage. */
        <div data-cm-live-compact="1" className="bg-card border border-border rounded-2xl p-4 text-center">
          <div className="text-[11px] text-muted-foreground uppercase tracking-wide">{compLabel}</div>
          <div className="mt-1 flex items-center justify-center gap-3">
            <div className={`flex-1 text-right text-sm font-bold ${toneFirst} truncate`}>{nameFirst}</div>
            <div data-cm-live-score className="px-3 py-1 rounded-xl bg-secondary font-display text-xl font-bold text-foreground shrink-0 tabular-nums">
              {scoreDigits}
            </div>
            <div className={`flex-1 text-left text-sm font-bold ${toneSecond} truncate`}>{nameSecond}</div>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {stage === 'done' || finished ? 'Full time' : `Paused at ${minuteLabel({ minute, plus })}`}
          </div>
          <button
            type="button"
            onClick={backToMatch}
            className="mt-3 w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground px-3 text-sm font-bold hover:opacity-90 transition-opacity"
          >
            Back to the match
          </button>
          {/* At full time the way on is the report, from here as well as from the stage. */}
          {stage === 'done' && (
            <button
              type="button"
              onClick={onExit}
              className="mt-2 w-full min-h-[44px] rounded-lg border border-border bg-card px-3 text-sm font-bold text-foreground hover:border-primary/60 transition-colors"
            >
              Full report
            </button>
          )}
        </div>
      ) : (
        /* The stage covers the window, so it says what it is and takes the keyboard when it opens. It is not
           marked modal: the cookie notice is drawn over it from outside it and has to stay reachable. Tab keeps
           to the stage and the layers over it (tabRoundTheStage, Round 1568). */
        <div ref={stageBox} role="dialog" aria-label={`${career.clubName} against ${opponent}, the match`} tabIndex={-1} data-cm-live-stagebox="1" className="cm-stagebox bg-background text-foreground outline-none">
          <div data-cm-live-view={compact ? 'compact' : 'full'} className={cn('cm-stage', compact && wide && '!flex !max-w-[1180px]')}>
            <div className="cm-stage-main">
              {positionNotice && <div role="alert" data-cm-live-position-notice="1" className="shrink-0 border-b border-destructive/60 bg-destructive/10 px-3 py-2 text-xs text-foreground">{positionNotice}</div>}
              {liveNow && !recordedShape(liveNow) && (
                <p data-cm-live-stand-ins className="shrink-0 px-2 py-1 text-center text-[11px] text-muted-foreground">
                  {liveNow.oppXi?.length ? 'Opponent shape is illustrative.' : 'No opponent lineup saved. The pitch uses stand-ins.'}
                </p>
              )}
              {/* The strip: Back, the help, both clubs and the score, the clock. Two rows on a phone. */}
              <div data-cm-live-strip="1" className={cn('cm-strip', tacticsInStrip && 'cm-strip-has-tactics')}>
                <button
                  type="button"
                  onClick={leaveStage}
                  aria-label="Back to the club page"
                  className="w-11 h-11 shrink-0 rounded-lg border border-border bg-card flex items-center justify-center text-foreground hover:border-primary/60 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => togglePanel('help')}
                  aria-label="How watching a match works"
                  aria-expanded={sidePanel === 'help'}
                  className={cn(
                    'w-11 h-11 shrink-0 rounded-lg border bg-card text-sm font-bold transition-colors',
                    sidePanel === 'help' ? 'border-primary text-primary' : 'border-border text-foreground hover:border-primary/60',
                  )}
                >
                  ?
                </button>
                <MatchViewButton compact={compact} toggleView={() => {
                  if (panel === 'moments') setPanel(null);
                  toggleView();
                }} />
                <div className="cm-strip-score">
                  <div className={`flex-1 min-w-0 text-right text-sm font-bold ${toneFirst} truncate`}>{nameFirst}</div>
                  <div data-cm-live-score aria-live="polite" aria-atomic="true" className="px-3 py-0.5 rounded-xl bg-secondary font-display text-xl font-bold text-foreground shrink-0 tabular-nums">
                    {scoreDigits}
                  </div>
                  <div className={`flex-1 min-w-0 text-left text-sm font-bold ${toneSecond} truncate`}>{nameSecond}</div>
                </div>
                {/* The whole label, on up to three short lines beside the buttons: never cut off with dots. */}
                <div className={cn('cm-strip-comp text-[11px] text-muted-foreground uppercase tracking-wide', compact && 'sr-only')}>{compLabel}</div>
                <div className={cn(
                  'cm-strip-clock shrink-0 text-[11px] font-bold px-1 min-[390px]:px-2 py-1 rounded-full tabular-nums',
                  stage === 'done' || finished ? 'bg-secondary text-muted-foreground' : 'bg-red-500/15 text-red-400',
                )}>
                  {/* Round 472: the whistle went after the board went up, so the
                      badge says when. The number is the report's own. */}
                  {badge}
                </div>
                <button
                  type="button"
                  onClick={() => togglePanel('stats')}
                  aria-expanded={sidePanel === 'stats'}
                  className={cn(
                    'cm-strip-stats h-11 min-w-[44px] shrink-0 rounded-lg border bg-card min-[390px]:px-2 text-[11px] font-bold transition-colors',
                    compact && '!block',
                    sidePanel === 'stats' ? 'border-primary text-primary' : 'border-border text-foreground hover:border-primary/60',
                  )}
                >
                  Stats
                </button>
                {tacticsInStrip && (
                  <button
                    type="button"
                    onClick={() => togglePanel('tactics')}
                    disabled={!canChange}
                    aria-expanded={sidePanel === 'tactics'}
                    aria-controls="cm-live-side"
                    className={cn('h-11 min-w-11 shrink-0 rounded-lg border bg-card min-[390px]:px-1.5 text-[11px] font-bold disabled:opacity-50',
                      sidePanel === 'tactics' ? 'border-primary text-primary' : 'border-border text-foreground hover:border-primary/60')}
                  >
                    Tactics
                  </button>
                )}
                {/* Round 781: the tie on a second leg, so the night's score is never read alone. */}
                {legCtx && (
                  <div className="cm-strip-leg text-center text-[11px] text-muted-foreground tabular-nums" data-cm-live-agg={`${legCtx.aggMine}-${legCtx.aggTheirs}`}>
                    {legLine(waiting.me, waiting.opp)}
                  </div>
                )}
              </div>

              {/* The pitch: the shared surface (grass, markings, nets, ball), with this screen's own dots on it.
                  It takes every pixel the rows around it leave. */}
              <div className="cm-pitchbox">
                <PitchSurface frame={motion} orientation={orientation} className={cn(
                  'cm-stage-pitch',
                  compact && 'shadow-lg ring-1 ring-inset ring-white/25 [&_.pm-mark]:border-white/40 [&_.cm-live-ball]:size-[10px]',
                  compact && (landscape
                    ? '!bg-[repeating-linear-gradient(90deg,#ffffff08_0_8.33%,transparent_8.33%_16.66%),radial-gradient(ellipse_at_center,#237544,#10422b)]'
                    : '!bg-[repeating-linear-gradient(0deg,#ffffff08_0_8.33%,transparent_8.33%_16.66%),radial-gradient(ellipse_at_center,#237544,#10422b)]'),
                  compact && wide && (landscape
                    ? '!w-[min(100cqw,calc(100cqh*1.54))] !h-[min(100cqh,calc(100cqw/1.54))]'
                    : '!w-[min(100cqw,calc(100cqh*0.75))] !h-[min(100cqh,calc(100cqw/0.75))]'),
                )} style={{ aspectRatio: 'auto' }} lift>
                  {/* their dots: surnames (initials in a crowd) when the engine has an eleven for them, and each
                      slot's role (CB, ST) when it has none. Round 1340: never a number, the game holds no real
                      shirt numbers */}
                  {motion.theirs.map(d => {
                    const m = manOf.get(d.key);
                    if (!m) return null;
                    const up = above.has(d.key);
                    return (
                      <div
                        key={d.key}
                        data-cm-dot-opp={m.number}
                        className={cn('absolute flex items-center pointer-events-none', up ? 'flex-col-reverse' : 'flex-col')}
                        style={{ ...pitchSpot(d, orientation), transform: `translate(-50%, ${up ? -35 : -24}px)` }}
                      >
                        <LivePitchPlayer color="#d6e6ed" keeper={d.keeper} pose={motion.poses[d.key]} look={looks.get(d.key)} keeperColor={OPP_KEEPER} />
                        <span className={cn('cm-dot-label text-[9px] text-white/80 leading-none truncate tabular-nums', up ? 'mb-0.5' : 'mt-0.5',
                          compact && 'rounded bg-black/70 px-1 text-white md:!max-w-[84px] md:text-[11px]', quietLabel(d.key) && 'invisible')}>
                          {short.has(d.key) && m.name ? pitchInitials(m.name) || m.label : m.label}{m.gen ? '*' : ''}
                        </span>
                      </div>
                    );
                  })}

                  {/* my dots: a tap area a thumb can hit around a dot that stays small */}
                  {motion.mine.map(d => {
                    const m = manOf.get(d.key);
                    if (!m) return null;
                    const inputSlot = m.base ? pitchInput.mine.find(figure => figure.key === d.key)?.slot : undefined;
                    const captain = !!m.id && m.id === captainId;
                    const up = above.has(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        data-cm-dot={m.id ?? ''}
                        data-cm-stage-x={inputSlot?.x}
                        data-cm-stage-y={inputSlot?.y}
                        data-cm-captain={captain ? '1' : undefined}
                        data-cm-live-shirt={m.assignedNumber}
                        aria-label={`${m.name ?? m.label}${captain ? ', captain' : ''}${m.assignedNumber ? `, number ${m.assignedNumber}` : ''}. Tap to bring somebody on or change the shape.`}
                        disabled={!canChange || !m.id}
                        onClick={() => { if (m.id) openSheet(m.id); }}
                        className={cn(
                          'group absolute flex items-center w-9 min-h-[28px] bg-transparent border-0 p-0 rounded-md focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-white',
                          up ? 'flex-col-reverse' : 'flex-col',
                          canChange ? 'cursor-pointer' : 'cursor-default',
                        )}
                        style={{ ...pitchSpot(d, orientation), transform: `translate(-50%, ${up ? -35 : -24}px)` }}
                      >
                        <LivePitchPlayer color={clubColor} keeper={d.keeper} pose={motion.poses[d.key]} selected={picking === m.id} look={looks.get(d.key)} />
                        <span className={cn('cm-dot-label text-[9px] text-white/90 leading-none truncate tabular-nums', up ? 'mb-0.5' : 'mt-0.5',
                          compact && 'rounded bg-black/70 px-1 text-white md:!max-w-[84px] md:text-[11px]', quietLabel(d.key) && 'invisible group-hover:visible group-focus-visible:visible')}>
                          {m.assignedNumber ? `${m.assignedNumber} ` : ''}
                          {short.has(d.key) && m.name ? pitchInitials(m.name) || m.label : m.label}{m.gen ? '*' : ''}
                          {captain && (
                            <span className="ml-0.5 inline-block px-[2px] rounded-sm bg-yellow-400 text-black font-black leading-[9px] align-middle">C</span>
                          )}
                        </span>
                      </button>
                    );
                  })}

                  {/* Round 1521: the foul the whistle has just stopped play for, over its spot: who it was by. The whistle
                      and the card are the pitch's own cue; the name is that foul's own line of the feed. */}
                  {motion.cue?.kind === 'foul' && pitchInput.feed[motion.cue.order]?.kind === 'foul' && (() => {
                    const cue = motion.cue!;
                    const foulLine = pitchInput.feed[cue.order];
                    /* Round 1521 closing check: the name goes up once the man it names is at the spot. With no meeting
                       drawn before the whistle he walks in during its first moments, and his name stood over an empty
                       spot while he did (the walk's card shot at 390). The whistle itself is on from the start. */
                    if (!cueManThere(motion)) return null;
                    const nearTop = (orientation === 'landscape' ? cue.at.x : cue.at.y) < 16;
                    const spot = pitchSpot({ x: Math.max(14, Math.min(86, cue.at.x)), y: Math.max(8, Math.min(92, cue.at.y)) }, orientation);
                    /* With the event pill up (top 8%, two short lines), a name high on the pitch goes under the pill, never
                       behind it: the walk at 1280 met "Booked: ..." drawn over "Foul by ..." at the top of the pitch. */
                    const underPill = !!banner && (orientation === 'landscape' ? cue.at.x : cue.at.y) < 25;
                    /* Round 1521 review: clear of the two men. The man who fouled stands a step on from the spot in his
                       own direction, so the other side's man is drawn just above it on screen (either way up) and mine
                       just below, and the man fouled stands a step the other way. The name goes on the side away from
                       the man it names, past the man fouled and his name: the walk met "Foul by Hackney" drawn over
                       Hackney, and over the names of the men around him. */
                    const foulerAbove = foulLine.side === 'opp';
                    const nearBottom = (orientation === 'landscape' ? cue.at.x : cue.at.y) > 84;
                    const below = nearTop || underPill || (foulerAbove && !nearBottom);
                    const drop = below ? (foulerAbove ? 26 : 34) : -64;
                    return (
                      <div
                        data-cm-foul-cue={foulLine.side}
                        data-cm-foul-order={cue.order}
                        className="absolute z-20 pointer-events-none rounded-md border border-border bg-background/90 px-1.5 py-0.5 text-[10px] font-bold leading-tight text-foreground whitespace-nowrap"
                        style={{ ...spot, ...(underPill ? { top: `max(${spot.top}, calc(8% + 32px))` } : {}), transform: `translate(-50%, ${drop}px)` }}
                      >
                        {foulLine.text
                          ? <>Foul by {pitchName(foulLine.text)}{foulLine.side === 'opp' && oppGen(foulLine.text) && <MadeUpTag className="ml-1" />}</>
                          : `Foul, ${foulLine.side === 'me' ? career.clubName : opponent}`}
                        {cue.card && <span className={cn('block text-center', cue.card === 'red' ? 'text-red-400' : 'text-yellow-400')}>
                          {cue.card === 'red' ? 'Red card' : 'Yellow card'}
                        </span>}
                      </div>
                    );
                  })()}
                  {reviewEvent?.review && (
                    <ClubManagerVarReview key={reviewEvent.review.id} review={reviewEvent.review}
                      club={reviewEvent.side === 'me' ? career.clubName : opponent} who={reviewEvent.text} minute={minuteLabel(reviewEvent)} reducedMotion={reducedMotion}
                      onComplete={() => {
                        const id = reviewEvent.review!.id;
                        setSettledReviews(previous => new Set([...previous, id]));
                        setReviewEvent(null);
                        setStoppage(null);
                        /* Round 1218 fix: the goal that was just ruled out stops there. Nobody celebrates it. */
                        setMotionEvent(current => (current && current.key.startsWith('ruledout:') ? null : current));
                      }} />
                  )}
                  {/* event banner */}
                  {banner && (
                    <div data-cm-live-pill={banner.tone} className={cn(
                      /* Round 1101: under the six yard box, so the pill is never over a goal mouth. */
                      'absolute left-1/2 top-[8%] -translate-x-1/2 px-3 py-1.5 rounded-full text-[11px] font-bold shadow-lg animate-in fade-in slide-in-from-top-2 pointer-events-none text-center max-w-[92%]',
                      banner.tone === 'me' ? 'bg-emerald-500 text-black' : banner.tone === 'opp' ? 'bg-red-500 text-black' : 'bg-background/90 text-foreground border border-border',
                    )}>
                      <div className="truncate">
                        {banner.segs.map((sg, i) => (
                          <span key={i}>{sg.t}{sg.gen && <MadeUpTag className="ml-1" />}</span>
                        ))}
                      </div>
                      <div className={cn('text-[11px] font-normal leading-tight truncate', banner.tone === 'none' ? 'text-muted-foreground' : 'text-black/70')}>{banner.club}</div>
                    </div>
                  )}

                  {/* Round 1101: the scorer card. Facts only: who, when, and his count. A tap carries on. */}
                  {cardUp && gm && (
                    <button
                      type="button"
                      data-cm-goal-card={gm.side}
                      onClick={skipGoal}
                      className={cn(
                        'cm-rise absolute z-20 mx-auto max-w-[320px] rounded-2xl border-0 px-3 py-2 text-center shadow-xl', cardSpot,
                        gm.side === 'me' ? 'bg-emerald-500 text-black' : 'bg-red-500 text-black',
                      )}
                    >
                      {/* Round 1146: only the name gives way on a narrow card. The words before it and the
                          minute and mark after it are never clipped (whitespace-pre keeps their spaces). */}
                      <div className="flex min-w-0 items-baseline justify-center truncate text-sm font-bold" data-cm-goal-card-line="1">
                        {cardSegs(gm.segs).map((sg, i) => (
                          <Fragment key={i}>
                            <span className={i === 1 ? 'min-w-0 truncate' : 'shrink-0 whitespace-pre'}>{sg.t}</span>
                            {sg.gen && <MadeUpTag className="ml-1 shrink-0" />}
                          </Fragment>
                        ))}
                      </div>
                      <div className="truncate text-[11px] leading-tight text-black/75">
                        {gm.club}{gm.nth >= 2 ? ` · ${ordinal(gm.nth)} of the match` : ''}{gm.season !== null ? ` · ${gm.season} this season` : ''}
                      </div>
                      <span className="sr-only">Tap to carry on</span>
                    </button>
                  )}

                  {stage === 'done' && (
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none">
                      <div className="text-center">
                        <div className="text-white font-display font-bold text-2xl">FULL TIME</div>
                        {report?.decidedBy === 'pens' && (
                          <div className="text-white/90 text-xs mt-1">
                            {/* Round 782: the count, when the kicks were played one by one. */}
                            Decided on penalties{report.shootout ? `, ${report.shootout.mine}-${report.shootout.theirs}` : ''}
                          </div>
                        )}
                        {report?.decidedBy === 'aet' && (
                          <div className="text-white/90 text-xs mt-1">{report.tie?.byLeaguePosition
                            ? report.tie.through ? 'Through on league position' : 'Out on league position'
                            : 'Decided in extra time'}</div>
                        )}
                      </div>
                    </div>
                  )}

                {/* Somebody down and not yet replaced: said over a corner of the pitch, clear of the goal,
                    so the change is one tap away without leaving it. It is drawn ON the grass (inside the
                    surface), so on a wide screen, where the pitch is narrower than its box, it stays on it. */}
                {injuredWaiting.length > 0 && (
                  <div className={cn('absolute left-1.5 z-20 flex flex-col gap-1 max-w-[36%]', landscape ? 'top-1.5' : 'bottom-1.5')}>
                    {injuredWaiting.map(p => (
                      subsLeft > 0 ? (
                        <button
                          key={p.id}
                          onClick={() => openSheet(p.id)}
                          className="min-h-[44px] rounded-xl border border-yellow-500/60 bg-background/90 px-2 py-1 text-[11px] leading-tight font-bold text-yellow-400 text-left"
                        >
                          🩹 {p.name} is down. Tap to bring somebody on.
                        </button>
                      ) : (
                        <p key={p.id} className="rounded-xl border border-yellow-500/40 bg-background/90 px-2 py-1 text-[11px] leading-tight text-yellow-400">🩹 {p.name} is down and you have no changes left.</p>
                      )
                    ))}
                  </div>
                )}
                </PitchSurface>
              </div>

              {/* Round 1101: on a phone the full stats are a panel, so the three numbers that tell the match
                  stay in view the whole time, off the same count the panel reads. */}
              {!compact && <div data-cm-live-statline="1" className="cm-statline text-[11px] text-muted-foreground tabular-nums">
                {/* Its name, for a screen reader: the full stats, where the words are printed, are a panel away on a phone. */}
                <span className="sr-only">Balance of play: </span>
                {/* Round 1340: each pair home side first, like the score, my number the bold one wherever it sits. */}
                <span>Poss {statPair(poss === null ? '-' : `${poss}%`, poss === null ? '-' : `${100 - poss}%`)}</span>
                <span>Shots {statPair(stats ? `${stats.shots} (${stats.onTarget})` : '-', stats ? `${stats.oppShots} (${stats.oppOnTarget})` : '-')}</span>
                <span>xG {statPair(stats ? stats.xg.toFixed(2) : '-', stats ? stats.oppXg.toFixed(2) : '-')}</span>
              </div>}

              {/* The small stuff: chances, saves, corners, throw ins, fouls, at their minutes. */}
              {compact && <span className="sr-only" role="status" aria-atomic="true">
                {highlights[0] && [highlights[0].at, highlights[0].highlight, highlights[0].segs.map(s => s.t).join('')].join(' ')}
              </span>}
              {atInterval ?
                <div data-cm-cup-break={intervalAt} role="status" className="cm-eventline text-center text-[11px] font-bold text-primary">
                  {intervalAt === 90 ? 'Before extra time' : 'Extra time break'} · {subsLeft
                    ? `${subsLeft} ${subsLeft === 1 ? 'sub' : 'subs'} left · No stop needed`
                    : 'No subs left'}
                </div>
              : compact ? <MatchFocus phase={focus} club={career.clubName} opponent={opponent} count={highlights.length}
                open={sidePanel === 'moments'} toggle={() => togglePanel('moments')} /> :
              <div className="cm-eventline text-center text-[11px] text-muted-foreground truncate" data-cm-live-event="1">
                {running && !finished && eventLine ? eventLine.map((sg, i) => (
                  <span key={i}>{sg.t}{sg.gen && <MadeUpTag className="ml-1" />}</span>
                )) : ''}
              </div>}

              {/* controls: equal cells, a thumb wide each */}
              {onPenaltyMode && !report && (finished
                ? live?.callPenalties && <button className="min-h-11 w-full rounded-lg border border-border font-bold" onClick={onSecondHalf}>Continue at the whistle</button>
                : <label className="flex min-h-11 items-center justify-center gap-2 text-xs font-bold">
                  <input type="checkbox" checked={live?.callPenalties === true} onChange={e => onPenaltyMode(e.target.checked)} />
                  Choose my takers if it goes to penalties
                </label>)}
              <div data-cm-live-controls="1" className="cm-controls">
                <button
                  onClick={() => {
                    if (atInterval) {
                      setResumedBreak(intervalAt);
                      setPaused(false);
                    } else setPaused(p => !p);
                  }}
                  disabled={stage === 'done' || finished || decisionReached || sheetOpen || sidePanel === 'tactics'}
                  aria-label={atInterval || clockPaused || decisionReached ? 'Resume' : 'Pause'}
                  className={cn('rounded-lg border transition-colors disabled:opacity-40 inline-flex items-center justify-center',
                    atInterval ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/60')}
                >
                  {atInterval || clockPaused || decisionReached ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {compact && <span className="ml-1 text-xs font-bold">{atInterval || clockPaused || decisionReached ? 'Resume' : 'Pause'}</span>}
                </button>
                {compact ? (
                  <select
                    aria-label="Playback speed"
                    className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-1 text-center text-xs font-bold text-foreground"
                    value={speed} onChange={e => setSpeed(SPEEDS[e.target.selectedIndex])}
                  >
                    {SPEEDS.map(s => <option key={s} value={s}>{s}x</option>)}
                  </select>
                ) : SPEEDS.map(s => (
                  <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={cn(
                      'rounded-lg border text-[11px] font-bold transition-colors',
                      speed === s ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-foreground hover:border-primary/50',
                    )}
                  >
                    {s}x
                  </button>
                ))}
                <button
                  onClick={() => togglePanel('squad')}
                  aria-label="Squad and stamina"
                  aria-expanded={sidePanel === 'squad'}
                  className={cn(
                    'rounded-lg border transition-colors inline-flex items-center justify-center',
                    sidePanel === 'squad' ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-foreground hover:border-primary/60',
                  )}
                >
                  <Users className="w-4 h-4" />
                  {compact && <span className="ml-1 text-xs font-bold">Squad</span>}
                </button>
                {stage === 'done' ? (
                  <button
                    onClick={onExit}
                    className="rounded-lg bg-primary text-primary-foreground text-[11px] leading-tight font-bold hover:opacity-90 transition-opacity"
                  >
                    Full report
                  </button>
                ) : finished ? null : (
                  <button
                    disabled={sidePanel === 'tactics' || decisionReached}
                    onClick={requestSkip}
                    className="rounded-lg border border-border bg-card text-[11px] leading-tight font-bold text-foreground hover:border-primary/60 transition-colors inline-flex flex-col items-center justify-center"
                  >
                    <FastForward className="w-3.5 h-3.5" /> Skip
                  </button>
                )}
              </div>
              {!compact && stage !== 'done' && <>
                {markingMoves.length > 0 && <MarkingReview live play={markingMoves.filter(happened)} />}
                {flankMoves.length > 0 && <FlankPlayReview live play={flankMoves.filter(happened)} opponent={opponent} />}
                {liveNow?.cornerRoutine && <RehearsedCornerReview live routine={liveNow.cornerRoutine} play={cornerPlay.filter(happened)} />}
                {pressPlay.length > 0 && <ReturnPressReview live play={pressPlay.filter(happened)} />}
                {phasePlay.length > 0 && <PhaseShapeReview live play={phasePlay.filter(happened)} />}
              </>}
            </div>

            {/* The side: beside the pitch on a wide screen, a sheet over its foot on a phone. One panel at a time. */}
            <div id="cm-live-side" data-cm-live-side={sidePanel ?? 'none'} className={cn('cm-stage-side',
              compact && wide && (sidePanel
                ? '!absolute !bottom-16 !left-auto !right-3 !max-h-[78%] w-[360px] !rounded-xl !border !border-border !bg-background !p-3 !shadow-2xl'
                : '!hidden'))}>
              {sidePanel === 'dismissal' && dismissalRed && dismissalPlan && (showDismissalPrompt ? <>
                {dismissalError && <p role="alert" className="text-xs text-destructive">Your response could not be saved. Try again from this screen.</p>}
                <DismissalPrompt career={career} plan={dismissalPlan} red={dismissalRed}
                  onApply={() => chooseDismissal('apply')} onStandDown={() => chooseDismissal('keep')} />
              </> : <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">Applying the red-card response.</p>)}
              {sidePanel === 'fitness' && fitnessTrigger && (showFitnessPrompt ? <>
                {fitnessError && <p role="alert" className="text-xs text-destructive">Your decision could not be saved. Try again from this screen.</p>}
                <FitnessBenchPrompt trigger={fitnessTrigger} onApply={() => chooseFitnessBench('apply')} onKeep={() => chooseFitnessBench('keep')} />
              </> : <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">Checking the fitness substitution.</p>)}
              {sidePanel === 'late-equalizer' && equalizer && (showEqualizerPrompt ? <>
                {equalizerError && <p role="alert" className="text-xs text-destructive">Your response could not be saved. Try again from this screen.</p>}
                <LateEqualizerPrompt trigger={equalizer} onChoose={chooseEqualizer} />
              </> : <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">Applying your late equalizer response.</p>)}
              {(sidePanel === 'stats' || sidePanel === 'squad' || sidePanel === 'kicks' || sidePanel === 'tactics' || sidePanel === 'moments') && (
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground">
                    {sidePanel === 'stats' ? 'Match stats' : sidePanel === 'squad' ? 'On the pitch' : sidePanel === 'tactics' ? 'Live tactics' : sidePanel === 'moments' ? 'Key moments' : 'The shootout'}
                  </h3>
                  <button type="button" onClick={() => setPanel(null)} aria-label="Close the panel" className="w-11 h-11 shrink-0 rounded-lg border border-border bg-background flex items-center justify-center text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* The match line by line, newest first: a wide screen has the room for it. */}
              <div data-cm-live-log="1" className={cn('cm-side-log bg-card border border-border rounded-xl p-2.5', sidePanel === 'moments' ? '!block' : compact && '!hidden')}>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{sidePanel === 'moments' ? compLabel : 'As it happens'}</div>
                {shownLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nothing to report yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {shownLog.map((line, i) => (
                      <li key={`${line.key}:${i}`} className="flex items-baseline gap-2 text-xs">
                        <span className="w-11 shrink-0 text-muted-foreground tabular-nums">{line.at}</span>
                        <span className="min-w-0 flex-1 text-foreground">
                          {sidePanel === 'moments' && <span className={cn('block font-bold', line.highlight === career.clubName && 'text-primary')}>{line.highlight}</span>}
                          {line.segs.map((sg, j) => (
                            <span key={j}>{sg.t}{sg.gen && <MadeUpTag className="ml-1" />}</span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* the live stats, the report's own numbers counted up to this minute.
                  Round 472: with the other club's name on it rather than "Them". */}
              <LiveStats stats={stats} counts={counts} clubName={career.clubName} opponent={opponent} mineFirst={mineFirst} />
              {sidePanel === 'stats' && startingSheet && (
                <OpponentShape club={opponent} sheet={startingSheet} />
              )}
              {stage !== 'done' && (sidePanel === 'stats' || sidePanel === 'tactics') && defensiveCorners.length > 0 && (
                <DefensiveCornerReview live play={defensiveCorners.filter(e => happened(e) && (!e.review || settledReviews.has(e.review.id))
                  && !cmVarPlayWaiting(e, feed, settledReviews))} />
              )}

              {/* Round 782: at the whistle, the shootout kick by kick when the manager had set an order. */}
              {sidePanel === 'kicks' && report?.shootout && (
                <ShootoutKicks shootout={report.shootout} clubName={career.clubName} opponent={opponent} />
              )}

              {sidePanel === 'tactics' && liveNow && (
                <LiveTacticsPanel career={career} live={liveNow} onChange={change => onChange(changeMinute, change, plus)}
                  idPrefix="stage" minute={changeMinute} plus={plus} />
              )}

              {/* Round 1101: how watching a match works, only while it is asked for. */}
              {sidePanel === 'help' && <LiveMatchHelp onClose={() => setPanel(null)} kinds={liveNow ? cmVarKindsOf(liveNow) : []} />}

              {/* the change sheet: a sub or a shape, at this minute */}
              {sheetOpen && picked && (
                <div ref={sheetRef} className="bg-card border border-border rounded-xl p-3" data-cm-live-sheet={picking ?? ''}>
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <ArrowLeftRight className="w-3 h-3" /> <span>Change at {minuteLabel({ minute: changeMinute, plus })} · Subs left: {subsLeft}{room && room.stopsLeft !== null && <span className="text-xs whitespace-nowrap" data-cm-live-stops={room.stopsLeft}>{` · ${room.stopsLeft} ${room.stopsLeft === 1 ? 'stop' : 'stops'} left`}</span>}</span>
                    </div>
                    <button
                      onClick={closeSheet}
                      aria-label="Close"
                      className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 px-2 py-1.5">
                    <span className="w-9 shrink-0 text-[11px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">
                      {picked.position}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs text-foreground truncate">{validShirtNumber(picked.shirtNumber) ? `#${picked.shirtNumber} ` : ''}{picked.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {picked.rating} rated {'·'} <span className={fitnessTone(picked.fitness)}>{Math.round(picked.fitness)} fit</span>
                      </span>
                    </span>
                  </div>

                  <DoubleSubPlanner key={`${picked.id}:${changeMinute}:${plus ?? 0}`}
                    career={career} firstOff={picked} minute={changeMinute} plus={plus} stops={room?.stopsLeft ?? null}
                    others={[...injuredWaiting, ...onPitchPlayers].filter(p => p.id !== picked.id)}
                    bench={room?.open && subsLeft >= 2 ? bench : []}
                    onConfirm={change => { onChange(changeMinute, change, plus); closeSheet(); }}>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs" data-cm-captain-panel="">
                      <div className="min-w-0 flex-1 basis-28">
                        <div className="font-semibold break-words">{captain ? `Captain · ${captain.name}` : 'No eligible captain'}</div>
                        <div className="text-muted-foreground">This match only</div>
                      </div>
                      {picked.id !== captainId && (picked.onLoan
                        ? <span>On loan</span>
                        : injuredWaiting.some(p => p.id === picked.id)
                          ? <span>Off injured</span>
                          : <button type="button" className="min-h-[44px] rounded-lg border border-primary/60 px-3 font-semibold hover:bg-primary/10"
                              onClick={() => onChange(changeMinute, { kind: 'captain', playerId: picked.id }, plus)}>
                              Give the armband
                            </button>)}
                    </div>
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wider mt-2 mb-1 flex items-center gap-1">
                      <Gauge className="w-3 h-3" /> Shape from here
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MENTALITIES.map(m => (
                        <button
                          key={m.id}
                          data-cm-live-shape={m.id}
                          onClick={() => doShape(m.id)}
                          className={cn(
                            'min-h-[44px] rounded-lg border px-1 text-center transition-colors',
                            mentality === m.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40',
                          )}
                        >
                          <span className="block text-sm leading-none">{m.emoji}</span>
                          <span className={cn('block text-[11px] font-bold mt-0.5', mentality === m.id ? 'text-primary' : 'text-foreground')}>{m.label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Round 1522: instructions, formation and duties from the next minute, folded until asked for. */}
                    <button
                      type="button"
                      data-cm-live-tactics-toggle="1"
                      aria-expanded={tacticsOpen}
                      onClick={() => setTacticsOpen(o => !o)}
                      className="mt-2 w-full min-h-[44px] flex items-center justify-between rounded-lg border border-border px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:border-primary/40"
                    >
                      Tactics from here <span className="normal-case font-semibold text-primary">{tacticsOpen ? 'Hide' : 'Open'}</span>
                    </button>
                    {tacticsOpen && liveNow && (
                      <div className="mt-1.5">
                        <LiveTacticsPanel career={career} live={liveNow} onChange={c => onChange(changeMinute, c, plus)} idPrefix="sheet" minute={changeMinute} plus={plus} />
                      </div>
                    )}

                    <div className="text-[11px] text-muted-foreground uppercase tracking-wider mt-2 mb-1">Bring on for {pitchName(picked.name)}</div>
                    {subsLeft === 0 || (room && !room.open) ? (
                      <p className="text-xs text-yellow-400" data-cm-live-refusal={subsLeft === 0 ? 'subs' : 'stops'}>{subsLeft === 0
                        ? `You have used all ${room?.subs === 6 ? 'six' : room?.subs === 5 ? 'five' : 'three'}. Nobody else is coming off.`
                        : cupExtra ? (changeMinute < 105 ? 'All four stops used. You can still make changes at the 105th minute break.' : 'No stoppages left for changes. All four are used.')
                        : 'No stoppages left for changes. All three are used.'}</p>
                    ) : bench.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">Nobody fit is left on the bench.</p>
                    ) : (
                      <>
                        <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">
                          Warming up · {warming.length}/{WARMUP_LIMIT}. Give them {WARMUP_MINUTES} match minutes to save {WARMUP_SAVING} fitness points.
                        </p>
                        <div className="space-y-1 max-h-56 overflow-y-auto">
                          {bench.map(b => {
                            const start = warming.find(row => row.playerId === b.id);
                            const left = start && liveNow ? warmupRemaining(liveNow, start, benchClock) : undefined;
                            const prompt = start ? 'Recall' : 'Warm up';
                            return (
                              <div className="flex gap-1" key={b.id}>
                                <button
                                  type="button"
                                  data-cm-live-bench={b.id}
                                  onClick={() => doSub(b.id)}
                                  className="min-w-0 flex-1 min-h-[44px] flex items-center gap-2 rounded-lg border border-border hover:border-primary/50 px-2 py-1.5 text-left transition-colors"
                                >
                                  <span className="w-9 shrink-0 text-[11px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">
                                    {b.position}
                                  </span>
                                  <span className="flex-1 min-w-0">
                                    <span className="block text-xs text-foreground truncate">{validShirtNumber(b.shirtNumber) ? `#${b.shirtNumber} ` : ''}{b.name}</span>
                                    <span className="block text-[11px] text-muted-foreground">
                                      {b.rating} rated {'·'} <span className={fitnessTone(b.fitness)}>{Math.round(b.fitness)} fit</span>
                                    </span>
                                  </span>
                                </button>
                                <button type="button" data-cm-warmup={b.id} aria-pressed={!!start}
                                  aria-label={`${prompt} ${b.name}${start ? left === 0 ? ', ready' : `, ${left} minutes left` : ''}`}
                                  disabled={!start && warming.length >= WARMUP_LIMIT}
                                  className={cn('w-[72px] shrink-0 min-h-[44px] text-xs font-semibold rounded-lg border disabled:opacity-50',
                                    start ? 'border-primary/60 bg-primary/10' : 'border-border hover:border-primary/50')}
                                  onClick={() => onChange(changeMinute, { kind: 'warmup', playerId: b.id, start: !start }, plus)}>
                                  {start && <span className="block text-primary">{left === 0 ? 'Ready' : `${left} min`}</span>}
                                  {prompt}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </DoubleSubPlanner>
                </div>
              )}

              {/* the squad panel: who is out there and how much they have left */}
              {sidePanel === 'squad' && (
                <div className="bg-card border border-border rounded-xl p-3">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5">On the pitch · fitness</div>
                  <div className="space-y-1">
                    {onPitchPlayers.map(p => (
                      <div key={p.id} className="flex items-center gap-2 text-[11px]">
                        <span className="w-7 shrink-0 text-muted-foreground">{p.position}</span>
                        <span className="text-foreground truncate flex-1">{p.name}</span>
                        <div className="w-20 h-1.5 rounded-full bg-secondary overflow-hidden shrink-0">
                          <div
                            className={cn('h-full rounded-full', p.fitness >= 70 ? 'bg-emerald-500' : p.fitness >= 45 ? 'bg-yellow-500' : 'bg-red-500')}
                            style={{ width: `${p.fitness}%` }}
                          />
                        </div>
                        <span className="w-6 text-right tabular-nums text-muted-foreground shrink-0">{Math.round(p.fitness)}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1.5">Tap a player on the pitch to make a change at any minute.</p>
                  {/* The asterisk on a dot is the ratings sheet's MADE UP, at dot size. */}
                  {(men.theirs.some(d => d.gen) || men.mine.some(d => d.gen)) && (
                    <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
                      * on a dot is <MadeUpTag />
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LiveSimScreen;
