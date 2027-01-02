import type { CMPlayer, MyGoalLine, OppXiLine, PlayEvent, ScorerLine } from './clubManager';
import { settleGoalReviews } from './clubManagerVar';
import { keyedRng } from './keyedRng';

export interface DefensiveCornerOrder {
  flag: 'left' | 'right';
  playerId: string;
  mode: 'contest' | 'outlet';
}

export interface DefensiveCornerDecision extends DefensiveCornerOrder {
  id: string;
  player: string;
  playerGenerated?: true;
  taker: string;
  takerGenerated?: true;
  outcome: 'held' | 'cleared' | 'second-shot' | 'counter-shot';
  finisher?: string;
  finisherGenerated?: true;
  disallowed?: true;
}

export function isDefensiveCorner(order: unknown): order is DefensiveCornerOrder {
  if (!order || typeof order !== 'object' || Object.keys(order).length !== 3) return false;
  const o = order as Partial<DefensiveCornerOrder>;
  return (o.flag === 'left' || o.flag === 'right') && (o.mode === 'contest' || o.mode === 'outlet')
    && typeof o.playerId === 'string' && o.playerId.trim().length > 0;
}

/** Only the original ordinary shot may be restored by a later touchline edit. */
export function canRestoreDefensiveCorner(event: PlayEvent, lastRawMinute: number): boolean {
  const decision = event.defensiveCorner, shot = event.defensiveCornerReserve;
  if (decision === undefined) return shot === undefined;
  if (!decision || event.kind !== 'corner' || event.side !== 'opp' || decision.flag !== event.flank
    || !event.who || decision.taker !== event.who || !decision.id || !decision.player
    || !isDefensiveCorner({ flag: decision.flag, playerId: decision.playerId, mode: decision.mode })) return false;
  if (decision.outcome === 'held') return shot === undefined;
  if (!['cleared','second-shot','counter-shot'].includes(decision.outcome)) return false;
  const sourceMinute = event.minute + (event.plus ?? 0);
  return !!shot && typeof shot === 'object' && shot.kind === 'shot' && shot.side === 'opp'
    && Object.keys(shot).every(k => ['minute','side','kind','who','on','xg','whoGenerated'].includes(k))
    && typeof shot.who === 'string' && !!shot.who.trim() && typeof shot.on === 'boolean'
    && (shot.whoGenerated === undefined || shot.whoGenerated === true)
    && typeof shot.xg === 'number' && shot.xg > 0 && shot.xg <= 1
    && Number.isInteger(sourceMinute) && sourceMinute >= 1 && Number.isInteger(shot.minute)
    && shot.minute >= sourceMinute && shot.minute <= Math.min(lastRawMinute, sourceMinute + 6);
}

/** Convert at most two ordinary opposition opportunities already budgeted by this match. */
export function defendCorners(order: DefensiveCornerOrder, play: PlayEvent[], earlier: PlayEvent[],
  mineAt: (minute: number) => CMPlayer[], theirsAt: (minute: number) => OppXiLine[], stops: number[],
  key: string, reviewGoals: boolean) {
  const mine: MyGoalLine[] = [], theirs: ScorerLine[] = [];
  let spent = earlier.filter(e => e.kind === 'corner' && e.defensiveCorner && e.defensiveCorner.outcome !== 'held').length;
  const ordered = [...play].sort((a, b) => a.minute - b.minute);
  for (let i = 0; i < ordered.length; i++) {
    const corner = ordered[i];
    if (corner.kind !== 'corner' || corner.side !== 'opp' || corner.flank !== order.flag || !corner.who) continue;
    const team = mineAt(corner.minute), opponents = theirsAt(corner.minute);
    const player = team.find(p => p.id === order.playerId && p.position !== 'GK');
    const takers = opponents.filter(p => p.n === corner.who && p.p !== 'GK');
    if (!player || takers.length !== 1) continue;
    const ordinal = ordered.slice(0, i).filter(e => e.kind === 'corner' && e.side === 'opp' && e.minute === corner.minute).length;
    const id = key + '/' + corner.minute + '/' + ordinal;
    const record: DefensiveCornerDecision = { ...order, id, player: player.name, taker: corner.who, outcome: 'held',
      ...(player.generated ? { playerGenerated: true } : {}), ...(takers[0].g ? { takerGenerated: true } : {}) };
    corner.defensiveCorner = record;
    if (spent >= 2) continue;
    // The next incident must be one unambiguous opposition shot with no intervening restart or review.
    // When both clocks match, only the last corner immediately before that shot can spend the chance.
    const chance = ordered[i + 1];
    if (!chance || chance.minute > corner.minute + 6 || chance.kind !== 'shot' || chance.side !== 'opp'
      || !chance.who || chance.goal || chance.penalty || chance.freeKick || chance.cornerChance || chance.pressChance
      || chance.markingChance || chance.phaseMove || chance.phaseChance || chance.flankChance || chance.review || ordered[i + 2]?.minute === chance.minute
      || ordered.some(e => e !== chance && e.minute === corner.minute && (e.kind === 'shot' || e.kind === 'var' || e.kind === 'buildup'))
      || stops.some(m => m >= corner.minute && m <= chance.minute)) continue;
    const shooters = opponents.filter(p => p.n === chance.who && p.n !== corner.who && p.p !== 'GK');
    if (shooters.length !== 1) continue;
    const roll = keyedRng(id);
    record.outcome = 'cleared';
    corner.defensiveCornerReserve = { ...chance };
    play.splice(play.indexOf(chance), 1);
    spent++;
    // A player back in the box contests the loose ball. Leaving him high creates an outlet at the cost of cover.
    const contest = order.mode === 'contest';
    const edge = Math.max(-0.07, Math.min(0.07, (player.rating - shooters[0].r) / 280 + (player.fitness - 75) / 700));
    const danger = (contest ? 0.16 : 0.46) - edge;
    const contestRoll = roll();
    const counter = contestRoll >= danger && contestRoll < danger + (contest ? 0.10 : 0.35);
    if (contestRoll >= danger && !counter) continue;
    const runner = contest ? team.filter(p => p.id !== player.id && ['ST','CF','LW','RW'].includes(p.position))
      .sort((a,b) => b.fitness - a.fitness || b.rating - a.rating)[0] : player;
    if (counter && !runner) continue;
    const finisher = counter ? runner!.name : shooters[0].n;
    const generated = counter ? runner!.generated : shooters[0].g;
    const side = counter ? 'me' : 'opp';
    record.outcome = counter ? 'counter-shot' : 'second-shot';
    record.finisher = finisher;
    if (generated) record.finisherGenerated = true;
    // With cover in place, their surviving shot keeps the ordinary save or miss it replaced.
    const coveredShot = contest && !counter;
    const xg = coveredShot ? chance.xg ?? 0.1 : Math.min(0.24, Math.max(0.06, chance.xg ?? 0.1));
    const finish = roll();
    const goal = !coveredShot && finish < xg;
    const on = coveredShot ? chance.on : goal || finish < xg + 0.28;
    const line = { minute: corner.minute, name: finisher, defensiveCornerChance: id };
    if (goal && reviewGoals) {
      const review = settleGoalReviews([line], side, id);
      play.push(...review.reviews.map(event => ({ ...event, defensiveCornerChance: id })));
      if (!review.goals.length) { record.disallowed = true; continue; }
    }
    if (goal) {
      if (counter) mine.push({ ...line, id: runner!.id });
      else theirs.push({ ...line, ...(generated ? { gen: true as const } : {}) });
    }
    play.push({ minute: corner.minute, who: finisher, side, kind: 'shot', xg, on,
      defensiveCornerChance: id, ...(goal ? { goal: true } : {}), ...(generated ? { whoGenerated: true as const } : {}) });
  }
  return { mine, theirs };
}
