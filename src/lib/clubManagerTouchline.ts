import type { LiveMatch, SubLine } from './clubManager';
import { playedBy, type ClockPoint } from './clubManagerClock';

export const WARMUP_LIMIT = 3;
export const WARMUP_MINUTES = 5;
export const WARMUP_SAVING = 2;
export type Warmup = ClockPoint & { playerId: string };
export type ClockPlan = 'protect' | 'hurry';
export type ClockOrder = ClockPoint & { plan: ClockPlan };

export const CLOCK_PLANS = {
  protect: { label: 'Slow it down', mine: 0.76, theirs: 0.88, hint: 'Keep the ball. Fewer chances at both ends.' },
  hurry: { label: 'Hurry up', mine: 1.16, theirs: 1.24, hint: 'Take quick restarts. More chances, more risk on the break.' },
} as const;

function validPoint(live: LiveMatch, at: ClockPoint) {
  if (!at || !Number.isSafeInteger(at.minute) || at.minute < 0 || at.minute > (live.et?.to ?? 90)) return false;
  const plus = at.plus ?? 0;
  const board = at.minute === 45 ? live.added?.h1 : at.minute === 90 ? live.added?.h2
    : at.minute === live.et?.to ? live.added?.et : 0;
  return Number.isSafeInteger(plus) && plus >= 0 && plus <= (board ?? 0);
}

// Count played minutes across both boards. A break itself never buys preparation time.
function elapsed(live: LiveMatch, at: ClockPoint) {
  return at.minute + (at.plus ?? 0) + (at.minute > 45 ? live.added?.h1 ?? 0 : 0)
    + (at.minute > 90 ? live.added?.h2 ?? 0 : 0);
}

export function warmupRemaining(live: LiveMatch, from: ClockPoint, at: ClockPoint) {
  if (!validPoint(live, from) || !validPoint(live, at) || !playedBy(at.minute, at.plus ?? 0)(from)) return undefined;
  return Math.max(0, WARMUP_MINUTES - (elapsed(live, at) - elapsed(live, from)));
}

export function activeWarmups(live: LiveMatch, at: ClockPoint, bench: { id: string }[]): Warmup[] {
  if (!Array.isArray(live.warmups)) return [];
  const eligible = new Set(bench.map(p => p.id));
  const rows: Warmup[] = [];
  for (const row of live.warmups) {
    if (!row || !eligible.has(row.playerId) || !validPoint(live, row)
      || !playedBy(live.minute ?? 0, live.minutePlus ?? 0)(row) || !playedBy(at.minute, at.plus ?? 0)(row)) continue;
    rows.push(row);
    eligible.delete(row.playerId);
    if (rows.length === WARMUP_LIMIT) break;
  }
  return rows;
}

export function readySub(live: LiveMatch, sub: SubLine) {
  return !!sub.onId && !live.startXi.includes(sub.onId) && !!sub.warmedFrom && sub.warmedFrom.playerId === sub.onId
    && warmupRemaining(live, sub.warmedFrom, sub) === 0;
}

export function clockOrderAt(live: LiveMatch, at: ClockPoint, extra = !!live.et): ClockOrder | undefined {
  const order = extra ? live.clockOrders?.extra : live.clockOrders?.second;
  if (!order || (order.plan !== 'protect' && order.plan !== 'hurry') || !validPoint(live, order)
    || (extra ? !live.et || order.minute <= 90 : order.minute < 70 || order.minute > 90)
    || !playedBy(live.minute ?? 0, live.minutePlus ?? 0)(order) || !playedBy(at.minute, at.plus ?? 0)(order)) return;
  return order;
}

export function canOrderClock(live: LiveMatch, at: ClockPoint) {
  const end = live.et?.to ?? 90;
  const board = (live.et ? live.added?.et : live.added?.h2) ?? 0;
  return !!live.h2Drawn && !live.penaltyCalls && validPoint(live, at)
    && at.minute >= (live.et ? 91 : 70) && (at.minute < end || (at.plus ?? 0) < board)
    && !clockOrderAt(live, at);
}

// Apply only to the undrawn stretch of this period, including a later tactics edit.
export function closingRates(live: LiveMatch, at: ClockPoint, rates: { lamMine: number; lamOpp: number }) {
  const order = clockOrderAt(live, at);
  if (!order) return rates;
  const plan = CLOCK_PLANS[order.plan];
  return { lamMine: rates.lamMine * plan.mine, lamOpp: rates.lamOpp * plan.theirs };
}
