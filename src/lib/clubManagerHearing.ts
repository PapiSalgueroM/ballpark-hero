import { clubDefFor, sortedLeagueTable, type CareerState } from './clubManager';
import { booksOf } from './clubManagerFinances';
import { keyedRng } from './keyedRng';

export const responses = {
  settle: 'Agree a settlement',
  defend: 'Contest the charge',
  restructure: 'Enter administration',
};
type Response = keyof typeof responses;
export interface FinancialRuling {
  response: Response;
  deduction: number;
  fee: number;
  season: number;
  week: number;
  previousRank: number;
  newRank: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const place = (state: CareerState) => sortedLeagueTable(state).findIndex(r => r.club === state.clubName) + 1;

export function hearingOptions(state: CareerState) {
  const mine = state.table.find(row => row.club === state.clubName);
  if (!mine || mine.financialRuling || state.retired || state.sacked || state.wilderness || state.live
    || state.pendingSummary || !Number.isFinite(state.budget) || state.budget < 0
    || !state.calendar.slice(state.week).some(entry => entry.type === 'league')) return null;
  // A fixed assessment prevents spending down the kitty to reduce the settlement.
  const claim = Math.max(0.5, Math.round(clubDefFor(state.clubName, state).budget * 0.15 * 10) / 10);
  const odds = 40;
  const rank = place(state);
  const rankAfter = (points: number) => place({
    ...state, table: state.table.map(r => r === mine ? { ...r, pts: r.pts - points } : r),
  });
  const options = [
    { response: 'settle', fee: claim, deductions: [3] },
    { response: 'defend', fee: Math.max(0.1, Math.round(claim * 0.3) / 10), deductions: [0, 6] },
    { response: 'restructure', fee: 0, deductions: [9] },
  ] as const;
  return { rank, odds, options: options.map(option => ({
    ...option, remaining: round(state.budget - option.fee),
    outcomes: option.deductions.map(points => ({ points, rank: rankAfter(points), total: mine.pts - points })),
  })) };
}

export function resolveHearing(state: CareerState, response: Response): CareerState | null {
  const offer = hearingOptions(state);
  const option = offer?.options.find(o => o.response === response);
  if (!offer || !option || option.fee > state.budget) return null;
  // A hearing never consumes the match RNG or changes its verdict after a reload.
  const draw = keyedRng(['hearing', state.clubName, state.season, state.eraId].join('|'))();
  const outcome = option.outcomes[response === 'defend' && draw >= offer.odds / 100 ? 1 : 0];
  const ruling: FinancialRuling = {
    response, deduction: outcome.points, fee: option.fee, week: state.week, season: state.season,
    previousRank: offer.rank, newRank: outcome.rank,
  };
  const books = booksOf(state);
  const fees = books.season.hearingCosts ?? 0;
  if (!Number.isFinite(fees) || fees < 0) return null;
  return {
    ...state, budget: option.remaining,
    books: { ...books, season: { ...books.season, hearingCosts: round(fees + option.fee) } },
    table: state.table.map(row => row.club !== state.clubName ? row
      : { ...row, pts: outcome.total, financialRuling: ruling }),
  };
}
