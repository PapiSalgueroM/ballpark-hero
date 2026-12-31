import type { MarketResult, MarketWheel } from './usCareerMarket';

export type CounterBid = { raise: number; extra: number };
export interface CounterContext { leverage: number; maxYears: number; canWalk: boolean }
type Terms = { years: number; salary: number };

// Salary is in millions, at the same precision as the signing screens.
// Price the actual rounded request, so two identical offers get identical odds.
export function quoteCounter(offer: Terms, bid: CounterBid, context: CounterContext) {
  if (!bid || !Number.isInteger(bid.raise) || bid.raise < 0 || bid.raise > 20 || bid.raise % 5 ||
    ![0,1,2].includes(bid.extra) || !Number.isFinite(context.leverage)) return null;
  const years = offer.years + bid.extra;
  if (years > Math.min(5,context.maxYears) || years < 1) return null;
  const salary = bid.raise === 0 ? offer.salary : Math.max(offer.salary, Math.round(offer.salary * (100 + bid.raise) / 10) / 10);
  if (salary === offer.salary && !bid.extra) return null;
  const change = (salary - offer.salary) / Math.max(0.1, offer.salary);
  const strain = change * 2.2 + bid.extra * 0.16;
  const raised = Math.max(0.03, Math.min(0.95, 0.42 + context.leverage * 0.65 - strain));
  const withdrawn = context.canWalk ? (1 - raised) * Math.min(0.75, 0.15 + strain) : 0;
  const probabilities = { raised, held: 1 - raised - withdrawn, withdrawn };
  return { salary, years, total: Math.round(salary * years * 10) / 10, probabilities };
}

export function answerCounter(terms: Terms, bid: CounterBid, context: CounterContext, label: string,
  offerIndex: number | null, rng: () => number) {
  const quote = quoteCounter(terms, bid, context);
  if (!quote) return null;
  const { salary, years, probabilities } = quote;
  const roll = rng();
  const result: MarketResult = roll < probabilities.raised ? 'raised'
    : probabilities.withdrawn > 0 && roll >= 1 - probabilities.withdrawn ? 'withdrawn' : 'held';
  const wheel: MarketWheel = { counter: true, result, label, offerIndex, draws: [roll], probabilities, seen: false };
  const request = '$' + salary + 'M a year for ' + years + (years === 1 ? ' year' : ' years');
  const reply = label + (result === 'raised' ? ' accepted ' + request + '.' :
    result === 'held' ? ' declined ' + request + '. The original terms stand.' : ' withdrew after your request for ' + request + '.');
  return { result, wheel, reply, terms: result === 'raised' ? { salary, years } : {} };
}
