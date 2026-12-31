import { moneyIn, signingShortfallPence, wageRoomQuote, WAGE_ROOM_STEP } from '@/lib/clubManager';
import type { CareerState, loanWageQuotes } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';

// The fee and any compulsory January payment both come from today's
// balance. A wage split ends when the purchase takes effect.
export function loanBudgetAdvice(career: CareerState, room: number, wage: number, fee: number,
  shares: ReturnType<typeof loanWageQuotes>, feeLimit: number, purchase?: number) {
  const money = moneyIn(career);
  const later = purchase !== undefined;
  const short = (later ? shares[0]?.wage ?? wage : wage) - room;
  if (short <= 0) return null;
  const warning = later && wage <= room
    ? `The full wage in January would put you ${money(short / 1000)} a week over today’s cap. ` : '';

  if (!later) {
    const alternative = shares.find(q => q.wage - q.parentWage <= room
      && q.fee <= feeLimit && signingShortfallPence(career, q.fee, 0) === 0);
    if (alternative) {
      return `Choose ${money((alternative.wage - alternative.parentWage) / 1000)} a week for a ${money(alternative.fee)} fee to stay within the cap.`;
    }
  }
  const steps = Math.ceil(short / WAGE_ROOM_STEP.weekly);
  const quote = wageRoomQuote(career, steps);
  if (!quote || signingShortfallPence(career, quote.cost, fee + (purchase ?? 0)) > 0) {
    return warning + `Free up ${money(short / 1000)} a week to fit ${later ? 'the full wage' : 'this deal'} under the cap.`;
  }
  const cost = currencySymbol(career) + formatNumber(Math.round(quote.cost * 1_000_000));
  return warning + `In Finances, move ${cost} to wages (${steps} ${steps === 1 ? 'step' : 'steps'}) to cover ${later ? 'the full wage' : 'this deal'}.`;
}
