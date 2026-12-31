import { keyedRng } from './keyedRng';
import { settleGoalReviews } from './clubManagerVar';
import { effectiveXIWithSlots, emergencyKeeperId, liveGoneIds, liveInstructions, livePairs, positionFlankPairs } from './clubManager';
import type { CareerState, LiveMatch, MyGoalLine, OppXiLine, PlayEvent, ScorerLine, XiSlot } from './clubManager';
import type { FlankSegment } from './clubManagerFlank';

export interface MarkingPlan {
  v: 1;
  lane: 'left' | 'centre' | 'right';
  task: 'track' | 'tight' | 'zone';
  // A slot follows the substitute. Omitting it chooses the closest cover on each play.
  slot?: number;
  stayForward?: true;
}
interface Person { name: string; generated?: true }
export interface MarkingMove {
  id: string;
  plan: MarkingPlan;
  line: -1 | 0 | 1;
  marker: Person & { id: string };
  runner: Person;
  outlet?: Person & { id: string };
  covering?: true;
  outcome: 'blocked' | 'won' | 'beaten';
  chance?: 'break' | 'counter' | 'overturned';
}
export function isMarkingPlan(raw: unknown): raw is MarkingPlan {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const a = raw as MarkingPlan;
  return a.v === 1 && ['left','centre','right'].includes(a.lane) && ['track','tight','zone'].includes(a.task)
    && (a.slot === undefined || (Number.isInteger(a.slot) && a.slot >= 0 && a.slot < 11))
    && (a.stayForward === undefined || a.stayForward === true)
    && (a.task !== 'zone' || (a.stayForward === true && a.slot === undefined))
    && Object.keys(a).every(k => ['v','lane','task','slot','stayForward'].includes(k));
}
function fieldPlayers(pairs: XiSlot[]) {
  return pairs.filter(row => row.slot && !row.slot.allowed.includes('GK') && row.p.position !== 'GK');
}
function assignment(rows: XiSlot[], ids: string[], plan: MarkingPlan) {
  const x = plan.lane === 'left' ? 17 : plan.lane === 'right' ? 83 : 50;
  const y = plan.task === 'tight' ? 63 : 75;
  const distance = (row: XiSlot) => Math.hypot(row.slot!.x - x, row.slot!.y - y);
  const manual = plan.slot === undefined ? undefined : rows.find(r => r.p.id === ids[plan.slot!]);
  const marker = manual ?? rows.reduce<XiSlot | undefined>((best, r) => !best || distance(r) < distance(best) ? r : best, undefined);
  if (!marker) return null;
  const outlet = plan.stayForward ? rows.filter(r => r !== marker && r.slot!.y <= 50)
    .sort((a,b) => a.slot!.y - b.slot!.y || b.p.rating - a.p.rating)[0] : undefined;
  return { marker, outlet, distance: distance(marker), covering: plan.slot !== undefined && !manual };
}

/** Do not read tomorrow's injury or the rest of the current half when previewing a change. */
export function markingOptions(state: CareerState, live?: LiveMatch, minute = 0, plus = 0) {
  const xi = live ? livePairs(state, live) : effectiveXIWithSlots(state);
  const ids = live?.onPitch ?? xi.map(r => r.p.id);
  const gone = live && liveGoneIds(live, minute, plus);
  const keeper = live && emergencyKeeperId(live);
  const shape = live ? (live.positionRules === 1 ? live.customShape : undefined) : state.customShape;
  const rows = fieldPlayers(positionFlankPairs(xi, live?.formationIndex ?? state.formationIndex, live?.mentality ?? state.mentality,
    ids, shape)).filter(r => !gone?.has(r.p.id) && r.p.id !== keeper);
  return { options: rows.map(r => ({ slot: ids.indexOf(r.p.id), player: r.p })), preview: (plan: MarkingPlan) => assignment(rows, ids, plan) };
}

export function markingReady(state: CareerState, plan: unknown, live?: LiveMatch, minute?: number, plus?: number): plan is MarkingPlan {
  if (!isMarkingPlan(plan)) return false;
  const pair = markingOptions(state, live, minute, plus).preview(plan);
  return !!pair && !pair.covering && (!plan.stayForward || !!pair.outlet);
}
export function setMarking(state: CareerState, live: LiveMatch, plan: MarkingPlan | null, minute: number, plus: number) {
  if (live.penaltyCalls) return false;
  const old = live.markingPlan;
  if (plan === null) {
    if (!old) return false;
    delete live.markingPlan;
    return true;
  }
  if (!markingReady(state, plan, live, minute, plus) || (old && old.lane === plan.lane && old.task === plan.task
    && old.slot === plan.slot && old.stayForward === plan.stayForward)) return false;
  live.markingPlan = { ...plan };
  live.markingDraw ??= Math.floor(Math.random() * 0x100000000);
  return true;
}

export function usesMarking(live: LiveMatch) {
  return isMarkingPlan(live.markingPlan) && Number.isInteger(live.markingDraw) && live.markingDraw! >= 0
    && live.markingDraw! <= 0xffffffff && !!live.oppXi?.some(p => p.p !== 'GK');
}
function runnerFor(opponents: OppXiLine[], lane: MarkingPlan['lane']) {
  // Their right winger attacks our left. Keep a central option if the winger is withdrawn.
  const preferred = lane === 'left' ? ['RW','RM','RWB','RB'] : lane === 'right' ? ['LW','LM','LWB','LB'] : ['ST','CF','CAM'];
  const rank = (p: OppXiLine) => p.r + (preferred.includes(p.p) ? 28 : ['ST','CF','CAM'].includes(p.p) ? 13 : 0);
  return opponents.filter(p => p.p !== 'GK' && opponents.filter(o => o.n === p.n).length === 1)
    .sort((a,b) => rank(b) - rank(a))[0];
}
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

/** A wide break or a central run every eight minutes at most. Use one shared clock for every call. */
export function drawMarking(input: FlankSegment) {
  const { live, from, to } = input, plan = live.markingPlan;
  const play: PlayEvent[] = [], mine: MyGoalLine[] = [], theirs: ScorerLine[] = [];
  if (!plan || !usesMarking(live)) return { play, mine, theirs };
  const line = liveInstructions(live).line;
  const taken = new Set(input.play.filter(e => e.kind === 'shot' || e.kind === 'var').map(e => e.minute));
  for (let bin = Math.floor(from / 8); bin * 8 < to; bin++) {
    const id = 'mark/' + live.markingDraw + '/' + bin;
    const random = keyedRng(id);
    const minute = bin * 8 + 1 + Math.floor(random() * 8);
    if (minute <= from || minute > to || taken.has(minute)) continue;
    const active = new Set(input.mineAt(minute).filter(p => p.position !== 'GK').map(p => p.id));
    const rows = fieldPlayers(input.pairs).filter(r => active.has(r.p.id));
    const pair = assignment(rows, live.onPitch, plan);
    const runner = runnerFor(input.theirsAt(minute) ?? [], plan.lane);
    if (!pair || !runner) continue;
    const { marker, outlet, covering, distance } = pair;
    const back = marker.p;
    const goodFit = marker.slot!.allowed.includes(back.position);
    const quality = clamp((back.rating - runner.r) * 0.007 + (back.fitness - 85) * 0.0025
      - 0.004 * distance - (goodFit ? 0 : 0.08) - minute * 0.00045, -0.33, 0.11);
    // Close marking can win the first ball, but losing that duel exposes a high line.
    // Tracking stays goal-side. Holding an outlet up front costs a covering player.
    const tight = plan.task === 'tight', track = plan.task === 'track';
    const won = clamp((tight ? 0.39 : track ? 0.19 : 0.24) + quality + line * 0.035, 0.04, 0.6);
    const beaten = clamp((tight ? 0.29 : track ? 0.17 : 0.24) - quality * 0.7
      + (tight ? 0.087 : 0.035) * line + (outlet ? 0.07 : 0), 0.08, 0.70);
    const duel = random(), chance = random(), finish = random();
    const outcome = duel < won ? 'won' : duel >= 1 - beaten ? 'beaten' : 'blocked';
    const move: MarkingMove = { id, plan: { ...plan }, line, outcome,
      marker: { name: back.name, id: back.id, ...(back.generated && { generated: true as const }) },
      runner: { name: runner.n, ...(runner.g && { generated: true as const }) },
      ...(covering && { covering: true }),
      ...(outlet && { outlet: { name: outlet.p.name, id: outlet.p.id, ...(outlet.p.generated && { generated: true as const }) } }) };
    play.push({ minute, kind: 'buildup', who: runner.n, side: 'opp', markingMove: move });
    const ours = outcome === 'won';
    const finisher = outlet ?? rows.filter(r => r !== marker && r.slot!.y < 55)
      .sort((a,b) => a.slot!.y - b.slot!.y)[0];
    if (outcome === 'blocked' || (ours && (!finisher || chance >= (outlet ? 0.44 : 0.18)))
      || (!ours && chance >= 0.59)) continue;
    const side = ours ? 'me' : 'opp', who = ours ? finisher.p.name : runner.n;
    const generated = ours ? finisher.p.generated : runner.g;
    const rating = ours ? finisher.p.rating : runner.r;
    const xg = Math.round(100 * clamp((ours ? (outlet ? 0.15 : 0.10) : (tight ? 0.16 : 0.12) + line * 0.035)
      + (rating - 75) * 0.002, 0.06, 0.28)) / 100;
    const goal = finish < xg;
    move.chance = ours ? 'counter' : 'break';
    if (goal) {
      const scorer = { name: who, minute, markingChance: id };
      const review = input.reviewGoals ? settleGoalReviews([scorer], side, id) : null;
      if (review) play.push(...review.reviews.map(e => ({ ...e, markingChance: id })));
      if (review && !review.goals.length) { move.chance = 'overturned'; continue; }
      if (ours) mine.push({ ...scorer, id: finisher.p.id, markingAssistId: back.id });
      else theirs.push({ ...scorer, ...(generated && { gen: true }) });
    }
    play.push({ minute, kind: 'shot', who, side, markingChance: id, xg, on: goal || finish < xg + 0.27,
      ...(goal && { goal: true }), ...(generated && { whoGenerated: true }) });
  }
  return { play, mine, theirs };
}
