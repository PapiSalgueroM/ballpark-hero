import type { CMPlayer, CornerRoutine, MyGoalLine, OppXiLine, PlayEvent, ScorerLine } from './clubManager';
import { settleGoalReviews } from './clubManagerVar';
import { keyedRng } from './keyedRng';

export interface CornerDelivery {
  id: string;
  kind: CornerRoutine['kind'];
  takerId: string;
  targetId: string;
  target: string;
  takerGenerated?: true;
  targetGenerated?: true;
  read: boolean;
  cover?: { id: string; name: string; generated?: true }[];
  breakStoppedBy?: string;
  breakShot?: true;
  breakDisallowed?: true;
  outcome: 'cleared' | 'recycled' | 'shot' | 'disallowed';
}

/** Re-evaluate at the kick. Neither end of the delivery can also protect the halfway line. */
export function cornerCover(on: CMPlayer[], order: CornerRoutine) {
  const count = order.keepBack ?? (order.kind === 'near-post' ? 1 : 0);
  const strength = (p: CMPlayer) => p.rating * (0.75 + 0.25 * p.fitness / 100);
  return on.filter(p => p.id !== order.takerId && p.id !== order.targetId && ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position))
    .sort((a, b) => strength(b) - strength(a) || a.id.localeCompare(b.id)).slice(0, count);
}

/** The corner already recorded both players on the pitch, including in added time. */
export function cornerAssistId(goal: MyGoalLine, play: PlayEvent[] | undefined): string | undefined {
  const pass = play?.find(e => e.kind === 'corner' && e.side === 'me' && e.cornerDelivery?.id === goal.cornerChance
    && e.minute === goal.minute && (e.plus ?? 0) === (goal.plus ?? 0))?.cornerDelivery;
  if (!pass || pass.outcome !== 'shot') return undefined;
  if (pass.kind === 'far-post' || pass.kind === 'near-post') return goal.id === pass.targetId ? pass.takerId : undefined;
  return goal.id === pass.takerId ? pass.targetId : undefined;
}

/** The input corners were awarded by the match. A routine can originate a new chance only at its own corner. */
export function resolveCornerDeliveries(
  routine: CornerRoutine, assignedTaker: string | null | undefined, play: PlayEvent[],
  earlier: PlayEvent[], mineAt: (minute: number) => CMPlayer[], fixtureKey: string, reviewGoals: boolean,
  theirsAt: (minute: number) => OppXiLine[] = () => [],
) {
  const plays: PlayEvent[] = [], goals: MyGoalLine[] = [], counters: ScorerLine[] = [];
  if (routine.takerId !== assignedTaker || routine.takerId === routine.targetId ||
      !['left', 'right'].includes(routine.flag) || !['far-post', 'near-post', 'short'].includes(routine.kind)
      || (routine.keepBack !== undefined && ![0, 1, 2].includes(routine.keepBack))) return { plays, goals, counters };
  const occupied = new Set(play.filter(e => e.goal || e.kind === 'var').map(e => e.minute));
  let attempts = earlier.filter(e => e.cornerDelivery?.kind === routine.kind && e.flank === routine.flag).length;
  for (const corner of play) {
    if (corner.kind !== 'corner' || corner.side !== 'me' || corner.flank !== routine.flag) continue;
    const on = mineAt(corner.minute), taker = on.find(p => p.id === routine.takerId), target = on.find(p => p.id === routine.targetId);
    // The assignment and both IDs are checked at delivery. A replacement with the same name cannot inherit it.
    if (!taker || !target || corner.who !== taker.name) continue;
    const id = fixtureKey + '/corner/' + corner.minute + '/' + attempts;
    const random = keyedRng(id);
    const read = attempts > 0;
    attempts++;
    const far = routine.kind === 'far-post';
    const near = routine.kind === 'near-post';
    const finisher = near || far ? target : taker;
    const cover = near || routine.keepBack !== undefined ? cornerCover(on, routine) : undefined;
    const fitness = (taker.fitness + target.fitness) / 200;
    const quality = Math.max(0, Math.min(1, ((taker.rating + target.rating) / 2 - 55) / 35));
    const clearance = (near ? 0.48 : far ? 0.51 : 0.23) + (read ? 0.14 : 0) - 0.06 * quality;
    // The near post gives more looks at a tighter angle. Leaving a defender
    // outside the box costs a little attacking support on each delivery.
    const support = cover ? 1.07 - 0.07 * cover.length : 1;
    const shotChance = (near ? 0.39 : far ? 0.34 : 0.20) * (0.65 + 0.2 * quality + 0.15 * fitness) * (read ? 0.64 : 1) * support;
    const deliveryRoll = random();
    const outcome = !occupied.has(corner.minute) && deliveryRoll < shotChance ? 'shot'
      : deliveryRoll > 1 - clearance ? 'cleared' : 'recycled';
    const delivery: CornerDelivery = { id, kind: routine.kind, takerId: taker.id, targetId: target.id, target: target.name, read, outcome,
      ...(taker.generated ? { takerGenerated: true } : {}), ...(target.generated ? { targetGenerated: true } : {}) };
    corner.cornerDelivery = delivery;
    if (cover) delivery.cover = cover.map(p => ({ id: p.id, name: p.name, ...(p.generated ? { generated: true as const } : {}) }));
    // A single break may follow a clearance. Never overwrite an existing shot or
    // review, and never spend a random draw from the underlying match.
    if (cover && outcome === 'cleared' && !occupied.has(corner.minute)
      && !play.some(e => e.minute === corner.minute && e.kind === 'shot')) {
      const breakRoll = keyedRng(id + '/break');
      const shooter = theirsAt(corner.minute).filter(p => ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(p.p))
        .sort((a, b) => b.r - a.r)[0];
      if (shooter && breakRoll() < 0.24) {
        const stopped = cover.find(p => breakRoll() < 0.25 + 0.003 * p.rating + 0.001 * p.fitness);
        if (stopped) delivery.breakStoppedBy = stopped.id;
        else {
          const xg = Math.round(100 * Math.max(0.06, Math.min(0.18, 0.12 + (shooter.r - 75) * 0.0015 - 0.02 * cover.length))) / 100;
          const finish = keyedRng(id + '/break/finish')();
          const line: ScorerLine = { minute: corner.minute, name: shooter.n, cornerChance: id, ...(shooter.g ? { gen: true } : {}) };
          occupied.add(corner.minute);
          if (finish < xg && reviewGoals) {
            const review = settleGoalReviews([line], 'opp', id + '/break');
            plays.push(...review.reviews.map(e => ({ ...e, cornerChance: id })));
            if (!review.goals.length) { delivery.breakDisallowed = true; continue; }
          }
          delivery.breakShot = true;
          if (finish < xg) counters.push(line);
          plays.push({ kind: 'shot', side: 'opp', who: shooter.n, minute: corner.minute, cornerChance: id, xg,
            on: finish < xg + 0.27, ...(shooter.g ? { whoGenerated: true } : {}), ...(finish < xg ? { goal: true } : {}) });
        }
      }
    }
    if (outcome !== 'shot') continue;

    const xg = Math.round(100 * Math.max(0.06, Math.min(0.22, (near ? 0.08 : far ? 0.095 : 0.15) + (finisher.rating - 72) * 0.0015))) / 100;
    const finish = random(), goal = finish < xg;
    if (goal) {
      const scorer: MyGoalLine = { id: finisher.id, name: finisher.name, minute: corner.minute, cornerChance: id };
      const review = reviewGoals ? settleGoalReviews([scorer], 'me', id) : null;
      occupied.add(corner.minute);
      if (review) plays.push(...review.reviews.map(e => ({ ...e, cornerChance: id })));
      if (review && !review.goals.length) { delivery.outcome = 'disallowed'; continue; }
      goals.push(scorer);
    }
    plays.push({ kind: 'shot', side: 'me', who: finisher.name, minute: corner.minute, cornerChance: id, xg, on: goal || finish < xg + 0.27,
      ...(finisher.generated ? { whoGenerated: true } : {}), ...(goal ? { goal: true } : {}) });
  }
  return { plays, goals, counters };
}

