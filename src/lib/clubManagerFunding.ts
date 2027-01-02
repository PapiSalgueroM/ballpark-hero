import { eraClubDefFor, seasonExpectation, sortedLeagueTable, wageBill, wageCapOf, type CareerState } from './clubManager';
import { boardCheque } from './clubManagerDifficulty';
import type { FundingReceipt, FundingUse } from './clubManagerFundingReceipt';
import { keyedRng } from './keyedRng';

const roundCash = (n: number) => Math.round(n * 100) / 100;
const clamp = (x: number, max: number) => Math.max(-max, Math.min(max, x));

export function fundingBrief(c: CareerState) {
  const mine = c.table.find(r => r.club === c.clubName);
  if (!mine || mine.funding !== undefined || c.retired || c.sacked || c.wilderness || c.live || c.pendingSummary
    || !Number.isFinite(c.boardConfidence) || c.boardConfidence < 1 || c.boardConfidence > 100
    || !Number.isFinite(c.budget) || c.budget < 0 || !Number.isSafeInteger(c.week) || c.week < 0
    || !c.calendar.slice(c.week).some(entry => entry.type === 'league')) return null;
  const def = eraClubDefFor(c.clubName, c.eraId, c);
  const kitty = boardCheque(c, def.budget);
  const bill = wageBill(c);
  const cap = wageCapOf(c, bill);
  const target = seasonExpectation(c, def);
  const rank = sortedLeagueTable(c).findIndex(row => row.club === c.clubName) + 1;
  if (!(kitty > 0) || !Number.isFinite(kitty) || !Number.isSafeInteger(cap) || cap <= 0
    || !Number.isFinite(bill) || !Number.isFinite(target) || rank < 1) return null;
  // An alphabetical opening table is never evidence of overperformance.
  const form = mine.w + mine.d + mine.l >= 5 ? clamp((target - rank) * 3, 15) : null;
  const confidence = Math.floor(c.boardConfidence);
  const options = (['transfers', 'wages'] as const).flatMap(use => {
    const cash = use === 'transfers';
    const need = Math.round(cash ? clamp(20 - 40 * c.budget / kitty, 20) : clamp((bill / cap - 0.85) * 120, 20));
    return [false, true].map(stretch => {
      const cost = stretch ? 5 : 2;
      const amount = cash ? Math.min(50, Math.max(0.1, roundCash(kitty * (stretch ? 0.15 : 0.07))))
        : Math.min(500, Math.max(1, Math.round(cap * (stretch ? 0.08 : 0.04))));
      const chance = Math.max(0, Math.min(100, confidence + (form ?? 0) + need - (stretch ? 24 : 0)));
      return {
        use, stretch, amount, cost, chance, need,
        available: chance > 0 && c.boardConfidence > cost,
        balance: cash ? roundCash(c.budget + amount) : cap + amount,
      };
    });
  });
  return { rank, target, form, confidence, cap, bill, options };
}

export function requestFunding(c: CareerState, use: FundingUse, stretch: boolean): CareerState | null {
  const option = fundingBrief(c)?.options.find(o => o.use === use && o.stretch === stretch);
  if (!option?.available) return null;
  // The same board has one appetite for risk all season. Waiting for better
  // results can improve the case. Reopening the screen cannot reroll it.
  const draw = keyedRng(['funding', c.eraId, c.clubName, c.season].join('|'))();
  const approved = draw * 100 < option.chance;
  const { amount, cost, chance } = option;
  const funding: FundingReceipt = { use, amount, cost, chance, approved, club: c.clubName, week: c.week, season: c.season };
  return {
    ...c, boardConfidence: c.boardConfidence - cost,
    // A capital injection, like the summer allocation, is outside trading income.
    budget: approved && use === 'transfers' ? option.balance : c.budget,
    table: c.table.map(row => row.club === c.clubName ? { ...row, funding } : row),
  };
}
