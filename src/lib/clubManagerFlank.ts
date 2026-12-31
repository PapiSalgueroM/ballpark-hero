import { keyedRng } from '@/lib/keyedRng';
import { settleGoalReviews } from '@/lib/clubManagerVar';
import { effectiveXIWithSlots, positionFlankPairs, type CareerState, type CMPlayer, type LiveMatch, type MyGoalLine, type OppXiLine, type PlayEvent, type ScorerLine, type XiSlot } from '@/lib/clubManager';

export interface FlankPlan { side: 'left' | 'right'; support: 'overlap' | 'underlap' | 'hold' | 'short' | 'farPost'; holdWidth?: true }
export interface FlankMove extends FlankPlan {
  receiver: string;
  passerGenerated?: true;
  receiverGenerated?: true;
  cover?: string;
  coverGenerated?: true;
  outcome: 'entry' | 'turnover' | 'recycle';
  covered: boolean;
  response?: true;
}

export interface FlankSegment {
  live: LiveMatch; from: number; to: number; pairs: XiSlot[]; play: PlayEvent[];
  mineAt: (minute: number) => CMPlayer[];
  theirsAt: (minute: number) => OppXiLine[] | null;
  oppStrength: number; reviewGoals: boolean; reviewKey: string;
}

export function isFlankPlan(value: unknown): value is FlankPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<FlankPlan>;
  return (plan.side === 'left' || plan.side === 'right') && (plan.support === 'overlap' || plan.support === 'underlap'
      || plan.support === 'short' || plan.support === 'farPost' || plan.support === 'hold')
    && (plan.holdWidth === undefined || plan.holdWidth === true);
}

/** The called route replaces part of ordinary play for both teams. Its actual chances settle below. */
export function ordinaryChanceShare(live: LiveMatch): number {
  const draw = live.flankDraw;
  return isFlankPlan(live.flankPlan) && typeof draw === 'number' && Number.isInteger(draw) && draw >= 0 && draw <= 0xffffffff ? 0.8 : 1;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function nearSlot(pairs: XiSlot[], x: number, y: number, omit?: CMPlayer) {
  let nearest: XiSlot | null = null, distance = Infinity;
  for (const pair of pairs) {
    if (!pair.slot || pair.slot.allowed.includes('GK') || pair.p === omit) continue;
    const gap = Math.hypot(pair.slot.x - x, pair.slot.y - y);
    if (gap < distance) { nearest = pair; distance = gap; }
  }
  return { nearest, distance };
}

function flankPair(pairs: XiSlot[], side: FlankPlan['side']) {
  const x = side === 'left' ? 14 : 86;
  const back = nearSlot(pairs, x, 73), wide = nearSlot(pairs, x, 30, back.nearest?.p);
  if (!back.nearest || !wide.nearest) return null;
  return { back: back.nearest, wide: wide.nearest, distance: back.distance + wide.distance };
}

// Find the receiver again after a substitution or a sending-off.
function targetFor(pairs: XiSlot[], side: FlankPlan['side'], support: FlankPlan['support'], winger: CMPlayer, back: CMPlayer) {
  if (support !== 'short' && support !== 'farPost') return null;
  const available = pairs.filter(({ p, slot }) => p.id !== winger.id && p.id !== back.id && slot && slot.y < 55);
  const far = support === 'farPost';
  const x = far ? (side === 'left' ? 83 : 17) : 50;
  return nearSlot(available, x, far ? 26 : 14).nearest;
}

export function kickoffFlankPlayers(career: CareerState, side: FlankPlan['side'], support: FlankPlan['support'] = 'hold') {
  const xi = effectiveXIWithSlots(career);
  const pairs = positionFlankPairs(xi, career.formationIndex, career.mentality, xi.map(({ p }) => p.id), career.customShape);
  const pair = flankPair(pairs, side);
  if (!pair) return null;
  const target = targetFor(pairs, side, support, pair.wide.p, pair.back.p);
  if ((support === 'short' || support === 'farPost') && !target) return null;
  return { fullback: pair.back.p, winger: pair.wide.p, backDuty: pair.back.duty, wideDuty: pair.wide.duty,
    ...(target && { runner: target.p, runnerDuty: target.duty }) };
}

/** Match instructions take priority for the called run. Keep the saved duties intact. */
export function flankWarnings(plan: FlankPlan, pair: ReturnType<typeof kickoffFlankPlayers>): string[] {
  const warnings: string[] = [];
  if (plan.holdWidth && plan.support === 'overlap')
    warnings.push('Both players want the touchline. Let the winger drift in or switch to an underlap.');
  const runs = plan.support === 'overlap' || plan.support === 'underlap';
  if (pair?.backDuty === 'holdingFullBack' && runs)
    warnings.push('Your fullback usually stays back. This run leaves a gap behind. Choose Protect to keep cover.');
  if (pair?.backDuty === 'attackingFullBack' && !runs)
    warnings.push('Your attacking fullback will stay back on this route. Choose a run to send them forward.');
  if (plan.support === 'short' && pair?.runnerDuty === 'poacher')
    warnings.push('Your poacher usually stays in the box. Checking short leaves less of a threat up front.');
  if (plan.support === 'farPost' && !plan.holdWidth && pair?.wideDuty === 'insideForward')
    warnings.push('Your inside forward cuts in early. Try Hold width for a better crossing angle.');
  if (pair?.wideDuty === 'insideForward') {
    if (plan.holdWidth) warnings.push('Your inside forward will stay wide on this route. Turn off Hold width to let them cut inside.');
    else if (plan.support === 'underlap') warnings.push('Your inside forward cuts into the fullback’s path. Try Hold width to make space.');
  }
  return warnings;
}

/** A shared opportunity clock lets a change of side or support compare the same passing windows. */
export function drawFlankPlay(input: FlankSegment) {
  const { live, from, to } = input, plan = live.flankPlan;
  const play: PlayEvent[] = [], mine: MyGoalLine[] = [], theirs: ScorerLine[] = [];
  if (!plan || ordinaryChanceShare(live) === 1) return { play, mine, theirs };
  const earlier = [...(live.h1Play ?? []), ...(live.h2Play ?? [])]
    .filter(e => e.flankMove?.outcome === 'entry').sort((a, b) => a.minute - b.minute || (a.plus ?? 0) - (b.plus ?? 0));
  let coveredSide: FlankPlan['side'] | undefined;
  let entries = 0;
  for (const e of earlier) {
    if (e.flankMove!.response) { coveredSide = e.flankMove!.side; entries = 0; }
    else entries = e.flankMove!.side === plan.side ? entries + 1 : 0;
  }
  const taken = new Set(input.play.filter(e => e.goal || e.kind === 'var').map(e => e.minute));
  const overlap = plan.support === 'overlap', underlap = plan.support === 'underlap';
  const running = overlap || underlap;
  const short = plan.support === 'short', cross = plan.support === 'farPost';
  for (let bin = Math.floor(from / 6); bin * 6 < to; bin++) {
    const random = keyedRng('cm-flank/' + live.flankDraw + '/' + bin);
    const minute = bin * 6 + 1 + Math.floor(random() * 6);
    if (minute <= from || minute > to || taken.has(minute)) continue;
    const on = new Set(input.mineAt(minute).map(p => p.id));
    const pairs = input.pairs.filter(pair => on.has(pair.p.id));
    const pair = flankPair(pairs, plan.side);
    if (!pair) continue;
    const fullback = pair.back.p, winger = pair.wide.p;
    const properPair = pair.back.slot!.allowed.includes(fullback.position) && pair.wide.slot!.allowed.includes(winger.position);
    const fit = clamp(1 - pair.distance / 115 - (properPair ? 0 : 0.25)
      - Math.max(0, 80 - (fullback.fitness + winger.fitness) / 2) / 120, 0.15, 1);
    const target = targetFor(pairs, plan.side, plan.support, winger, fullback);
    if ((short || cross) && !target) continue;
    const passer = running || target ? winger : fullback, receiver = target?.p ?? (running ? fullback : winger);
    const runnerFit = target ? clamp((receiver.fitness + receiver.rating - 115) / 60, 0, 1) : 0;
    const covered = coveredSide === plan.side;
    // Space between the fullback and centre-back opens when the winger
    // stays wide. On an outside run, that puts both players in one lane.
    const space = short ? (plan.holdWidth ? -0.04 : 0.03)
      : cross ? (plan.holdWidth ? 0.07 : pair.wide.duty === 'insideForward' ? -0.08 : 0)
      : plan.holdWidth ? (underlap ? 0.09 : overlap ? -0.10 : 0.04)
      : underlap && pair.wide.duty === 'insideForward' ? -0.10 : 0;
    const completed = (short ? 0.51 + 0.19 * fit + 0.08 * runnerFit
      : cross ? 0.17 + 0.19 * fit + 0.08 * runnerFit : underlap ? 0.38 + 0.28 * fit : overlap ? 0.49 + 0.28 * fit : 0.30 + 0.17 * fit)
      + space - (covered ? 0.17 : 0);
    const lost = (short ? 0.09 : cross ? 0.31 : underlap ? 0.20 : overlap ? 0.17 : 0.08) + (covered ? 0.08 : 0) + (1 - fit) * 0.10 - 0.5 * space;
    const routeRoll = random(), chanceRoll = random(), finishRoll = random();
    const outcome = routeRoll < completed ? 'entry' : routeRoll >= 1 - lost ? 'turnover' : 'recycle';
    const response = outcome === 'entry' && !covered && ++entries === 3;
    if (response) { coveredSide = plan.side; entries = 0; }
    const cover = running ? nearSlot(pairs.filter(pair => pair.slot && pair.slot.y >= 55 && pair.p !== winger),
      underlap ? (plan.side === 'left' ? 20 : 80) : (plan.side === 'left' ? 33 : 67), 72, fullback).nearest?.p : fullback;
    const move: FlankMove = { ...plan, receiver: receiver.name, outcome, covered,
      ...(passer.generated ? { passerGenerated: true } : {}), ...(receiver.generated ? { receiverGenerated: true } : {}),
      ...(outcome === 'turnover' && cover ? { cover: cover.name, ...(cover.generated ? { coverGenerated: true } : {}) } : {}),
      ...(response ? { response: true } : {}) };
    play.push({ minute, kind: 'buildup', side: 'me', who: passer.name, flankMove: move });
    const opponent = input.theirsAt(minute);
    const attacks = opponent?.filter(p => p.p !== 'GK') ?? [];
    const outlet = [...attacks].sort((a, b) => {
      const rank = (p: OppXiLine) => p.r + (['ST', 'RW', 'LW', 'CF'].includes(p.p) ? 10 : 0);
      return rank(b) - rank(a);
    })[0];
    const counterQuality = clamp(((outlet?.r ?? input.oppStrength) - 55) / 35, 0.12, 1);
    const ourShot = outcome === 'entry' && chanceRoll < (short ? 0.10 + 0.05 * runnerFit : cross ? 0.36 + 0.09 * runnerFit : underlap ? 0.28 : overlap ? 0.30 : 0.13) + 0.10 * fit;
    const protection = cover ? clamp((cover.rating + cover.fitness - 130) / 55, 0, 1) : 0;
    const theirShot = outcome === 'turnover' && chanceRoll < (short ? 0.14 : cross ? 0.18 : underlap ? 0.38 : overlap ? 0.43 : 0.16) + 0.36 * counterQuality - 0.10 * protection;
    if (!ourShot && !theirShot) continue;
    // An underlap, a short pass or a cross sets up the receiver directly.
    const striker = underlap || target ? receiver : nearSlot(pairs, 50, 19, passer).nearest?.p ?? receiver;
    const who = ourShot ? striker.name : outlet?.n ?? live.opponent + ' No. 9';
    const generated = ourShot ? striker.generated : outlet?.g ?? !outlet;
    const side = ourShot ? 'me' : 'opp';
    const rating = ourShot ? striker.rating : outlet?.r ?? input.oppStrength;
    const xg = Math.round(100 * clamp((ourShot ? (short ? 0.08 : cross ? 0.14 : underlap ? 0.13 : 0.11) : running ? 0.16 : 0.10) + (rating - 72) * 0.002, 0.06, 0.25)) / 100;
    const goal = finishRoll < xg;
    if (goal) {
      const scorer = { minute, name: who, ...(ourShot ? { id: striker.id } : {}) };
      const review = input.reviewGoals ? settleGoalReviews([scorer], side, input.reviewKey) : null;
      if (review) play.push(...review.reviews);
      if (review && !review.goals.length) continue;
      if (ourShot) mine.push({ minute, name: who, id: striker.id, ...(underlap && { underlapAssistId: passer.id }), ...(target && { flankAssistId: passer.id }) });
      else theirs.push({ minute, name: who, ...(generated ? { gen: true } : {}) });
    }
    play.push({ minute, kind: 'shot', side, who, xg, on: goal || finishRoll < xg + 0.27,
      ...(goal ? { goal: true } : {}), ...(generated ? { whoGenerated: true } : {}), flankChance: ourShot ? 'entry' : 'counter' });
  }
  return { play, mine, theirs };
}
