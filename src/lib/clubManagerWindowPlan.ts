import {
  doorRefusal, foreignRosterSlots, registrationNation, transferApproach, wageBill, wageCapOf,
  type CareerState, type MarketPlayer,
} from './clubManager';
import { recruitmentKey, recruitmentOf, reportTerms, resolveRecruitmentTarget } from './clubManagerRecruitment';

export const PLAN_LIMIT = 3;
const round = (n: number) => Math.round(n * 1000) / 1000;

export function windowOptions(career: CareerState, market: MarketPlayer[]) {
  const slots = foreignRosterSlots(career);
  const bill = wageBill(career);
  const candidates = (recruitmentOf(career)?.targets ?? []).map(target => {
    const key = recruitmentKey(target);
    const player = resolveRecruitmentTarget(career, target, market);
    if (!player) return { key, name: target.name, quote: null };
    const approach = transferApproach(career, player);
    const terms = reportTerms(player, career);
    const best = career.squad.filter(p => p.position === player.position)
      .sort((a, b) => b.rating - a.rating)[0];
    const gain = best ? player.rating - best.rating : null;
    const foreign = Boolean(slots && registrationNation(career.eraId, player) !== slots.home);
    return { key, name: player.name, quote: {
      player, approach, terms, best, gain, foreign,
      blocked: approach.refusal ?? doorRefusal(career, player, 'talk'),
    } };
  });
  return { candidates, slots, bill, cap: wageCapOf(career, bill), budget: career.budget, size: career.squad.length };
}

type Options = ReturnType<typeof windowOptions>;
export function windowCost(options: Options, keys: string[], reserve: number) {
  const picks = options.candidates.filter(c => keys.includes(c.key)).flatMap(c => c.quote ? [c.quote] : []);
  const fees = round(picks.reduce((n, p) => n + p.approach.askingFee, 0));
  const bonuses = round(picks.reduce((n, p) => n + p.terms.bonus, 0));
  const payroll = options.bill + picks.reduce((n, p) => n + p.terms.wage, 0);
  const total = round(picks.reduce((n, p) => n + p.terms.total, 0));
  const remaining = round(options.budget - fees - bonuses);
  const headroom = round(remaining - options.budget * reserve / 100);
  const size = options.size + picks.length;
  const foreign = options.slots ? options.slots.used + picks.filter(p => p.foreign).length : 0;
  const problems: string[] = [];
  if (picks.length !== keys.length || new Set(picks.map(p => p.player.name)).size !== picks.length) problems.push('Recheck unavailable or duplicate targets.');
  if (picks.length > PLAN_LIMIT) problems.push('Choose up to three targets.');
  if (picks.some(p => p.blocked)) problems.push('One or more approaches are blocked.');
  if (headroom < 0) problems.push(remaining < 0 ? 'Above the transfer budget.' : 'Uses the reserved funds.');
  if (size > 30) problems.push('Make room in the squad first.');
  if (options.slots && foreign > options.slots.limit) problems.push('Too many foreign registrations.');
  return { fees, bonuses, total, payroll, size, foreign, remaining, headroom, problems };
}

// At most twelve targets. Evaluate every group of up to three, with one
// upgrade per primary position. A manual selection may include extra cover.
export function suggestSignings(options: Options, reserve: number) {
  const upgrades = options.candidates.filter(c => c.quote && !c.quote.blocked && (c.quote.gain === null || c.quote.gain > 0));
  let best = { keys: [] as string[], filled: 0, gain: 0, total: Infinity };
  function visit(start: number, keys: string[], positions: string[], filled: number, gain: number) {
    for (let i = start; i < upgrades.length; i++) {
      const { key, quote } = upgrades[i];
      if (!quote || positions.includes(quote.player.position)) continue;
      const next = [...keys, key];
      const cost = windowCost(options, next, reserve);
      if (cost.problems.length || cost.payroll > options.cap) continue;
      const gaps = filled + Number(quote.gain === null);
      const improvement = gain + (quote.gain ?? 0);
      if (gaps > best.filled || (gaps === best.filled && (improvement > best.gain
        || (improvement === best.gain && cost.total < best.total)))) {
        best = { keys: next, filled: gaps, gain: improvement, total: cost.total };
      }
      if (next.length < PLAN_LIMIT) visit(i + 1, next, [...positions, quote.player.position], gaps, improvement);
    }
  }
  visit(0, [], [], 0, 0);
  return best.keys;
}
