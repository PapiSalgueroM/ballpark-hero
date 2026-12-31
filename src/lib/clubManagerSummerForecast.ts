import { currentSummerOffer, offerLimits } from './clubManagerSummerOffer';
import {
  type CareerState, afterTransferCost, buybackOptionsOf, legacySeason, sponsorBonusEarned, summerBoardAllocation, summerForecastAssessment,
  summerForecastLeague, summerLoanSale, uclPlacesIn, weighedTrophies,
} from './clubManager';
import { appearanceFeeDesk, canBookAppearanceFee, settleAppearanceFees } from './clubManagerAppearanceFees';
import { pencePerMillion, toPence } from './clubManagerTransferCash';
import { summerCupIncome } from './clubManagerSummerCup';
import {
  canBookTransferInstalment, payableInstalmentCents, settleTransferInstalments, transferPaymentOrder, transferInstalmentTerms,
} from './clubManagerTransferInstalments';

export interface SummerTransferScenario {
  cashNow: number;
  guaranteedNextSummer: number;
  secondSummer?: number;
}

const cents = (value: number) => Math.round(value * 100);
const cashAmount = (value: number) => Number.isFinite(value) && value >= 0 && Number.isSafeInteger(cents(value));

// A conditional offer cannot take priority over a signed instalment or
// become part of the opening balance. Apply the signing transaction's
// rounding only to a payable quote. Keep a shortfall in exact pence.
export function summerOfferBudget(career: CareerState, opening: number, buybacks: number) {
  const offer = currentSummerOffer(career);
  if (!offer) return;
  const limit = offerLimits(offer);
  const after = (fee: number) => {
    const difference = toPence(opening) - toPence(fee);
    return difference < 0 ? difference / pencePerMillion
      : afterTransferCost({ budget: opening, exactTransferCosts: career.exactTransferCosts }, fee);
  };
  const atLimit = after(limit.fee);
  return { name: offer.name, fee: offer.fee, wage: offer.wage, limit, atQuote: after(offer.fee), atLimit,
    afterBuybacks: (toPence(atLimit) - toPence(buybacks)) / pencePerMillion };
}

export function summerFinanceRange(career: CareerState) {
  const deal = career.sponsor;
  if (career.retired || career.wilderness || career.sacked || (career.jobHunt?.summerMove && career.jobHunt.summerMove.club !== career.clubName)
    || !cashAmount(career.budget) || !Number.isSafeInteger(career.season) || career.season < 1
    || !Array.isArray(career.trophies) || !career.trophies.every(t => t && Number.isSafeInteger(t.season))
    || !Array.isArray(career.table) || career.table.length < 2 || !career.table.every(row => row && typeof row.club === 'string')
    || !career.table.some(row => row.club === career.clubName)
    || !canBookAppearanceFee(career) || !canBookTransferInstalment(career)
    || (deal && (!Number.isSafeInteger(deal.yearsLeft) || deal.yearsLeft < 1 || !cashAmount(deal.perSeason) || !cashAmount(deal.bonus)
      || ![null, 'title', 'topHalf', 'europe'].includes(deal.bonusFor)))
    || (career.pendingAddOns !== undefined && (!Array.isArray(career.pendingAddOns) || !career.pendingAddOns.every(row => row && cashAmount(row.amount))))
    || (career.loanedOut !== undefined && (!Array.isArray(career.loanedOut) || !career.loanedOut.every(l => l && (l.optionFee === undefined || cashAmount(l.optionFee)))))) {
    return { leagueSize: 0, championsLeaguePlaces: 0 };
  }
  return { leagueSize: career.table.length, championsLeaguePlaces: uclPlacesIn(summerForecastLeague(career)) };
}

/** Only a signed purchase option for this season can bring cash into this summer. */
export function summerLoanChoices(career: CareerState) {
  const loans = Array.isArray(career.loanedOut) ? career.loanedOut : [];
  const occurrences = new Map<string, number>();
  for (const loan of loans) {
    const id = loan?.player?.id;
    if (id) occurrences.set(id, (occurrences.get(id) ?? 0) + 1);
  }
  return loans.flatMap(loan => {
    const p = loan?.player, fee = loan?.optionFee;
    if (loan?.season !== career.season || typeof p?.id !== 'string' || !p.id.trim() || typeof p.name !== 'string' || !p.name.trim()
      || typeof loan.club !== 'string' || !loan.club.trim() || loan.club === career.clubName || occurrences.get(p.id) !== 1
      || !fee || !cashAmount(fee) || cents(fee) / 100 !== fee) return [];
    const sale = summerLoanSale(career, p, loan.club, fee);
    if (!sale) return [];
    return [{ id: p.id, name: p.name, generated: !!(p.generated || p.isYouth || p.academyGrad), club: loan.club, fee, ...sale }];
  });
}

/** A same-club forecast with today's transfer cash and already-won trophies. Nothing is booked or randomly resolved. */
export function summerFinanceQuote(career: CareerState, finish: number, proposal?: SummerTransferScenario, soldLoanIds?: string | readonly string[]) {
  const range = summerFinanceRange(career);
  const options = summerLoanChoices(career);
  const ids = typeof soldLoanIds === 'string' ? [soldLoanIds] : soldLoanIds;
  if (ids !== undefined && (!Array.isArray(ids) || !ids.length || proposal)) return null;
  const selected = new Set(ids);
  const sales = options.filter(option => selected.has(option.id));
  if (sales.length !== (ids?.length ?? 0)) return null;
  const remainingOptions = options.filter(option => !selected.has(option.id));
  const cashNow = proposal ? proposal.cashNow : 0;
  const guaranteedNextSummer = proposal ? proposal.guaranteedNextSummer : 0;
  const second = proposal?.secondSummer;
  if (second !== undefined && (!transferInstalmentTerms(second) || !transferInstalmentTerms(guaranteedNextSummer)
    || cents(second) + cents(guaranteedNextSummer) > 4000)) return null;
  if (!Number.isInteger(finish) || finish < 1 || finish > range.leagueSize
    || !cashAmount(cashNow) || cents(cashNow) / 100 !== cashNow || cashNow > career.budget
    || (guaranteedNextSummer !== 0 && !transferInstalmentTerms(guaranteedNextSummer))) return null;

  const assessment = summerForecastAssessment(career, finish, summerForecastLeague(career));
  const trophyCount = weighedTrophies(career.trophies.filter(t => t.season === career.season)).length;
  const currentCash = career.budget;
  const closingCash = !cashNow ? currentCash : career.exactTransferCosts === 1
    ? (toPence(currentCash) - toPence(cashNow)) / pencePerMillion
    : (cents(currentCash) - cents(cashNow)) / 100;
  const preview = { ...career, budget: closingCash };
  const board = summerBoardAllocation(preview, assessment.club, finish, trophyCount, legacySeason(career), false, assessment.division);
  const sponsorRenewal = career.sponsor && career.sponsor.yearsLeft > 1 ? career.sponsor.perSeason : 0;
  const earned = sponsorBonusEarned(career, finish, Math.max(10, range.leagueSize), uclPlacesIn(assessment.division));
  const sponsorBonus = earned ? career.sponsor!.bonus : 0;
  const date = { season: career.season + 1, week: 0 };
  const preseasonPrize = summerCupIncome(career);
  // startNextSeason applies the board's rounding after each option in
  // loan order, even when the manager selected the players in reverse.
  const afterOptions = sales.reduce((budget, sale) => board.roundBalance(budget + sale.net), board.openingBeforeAdjustments);
  if (!cashAmount(afterOptions)) return null;
  const loanOptionIncome = board.roundBalance(afterOptions - board.openingBeforeAdjustments);
  const beforeFees = cents(afterOptions + (sponsorBonus + sponsorRenewal)) + cents(preseasonPrize);
  preview.budget = beforeFees / 100;

  // Settlement replaces arrays and rows on this private projection. The actual career keeps every receipt.
  const appearances = appearanceFeeDesk(career);
  const appearanceDue = appearances.reduce((n, row) => n + (row.status === 'due' ? cents(row.amount) - cents(row.paid) : 0), 0);
  const appearanceTracking = appearances.reduce((n, row) => n + (row.status === 'tracking' ? cents(row.amount) : 0), 0);
  settleAppearanceFees(preview, date);
  const afterAppearance = cents(preview.budget);
  // The desk lists newest first. Settlement works in signing order.
  const appearanceBalances = new Map(appearanceFeeDesk(preview).map(row => [row.id, cents(row.amount) - cents(row.paid)]));
  const appearancePayments = appearances.reverse().filter(row => row.status === 'due').map(row => {
    const balance = cents(row.amount) - cents(row.paid);
    const outstanding = appearanceBalances.get(row.id)!;
    return { id: row.id, player: row.player, seller: row.seller, generated: row.generated, threshold: row.threshold,
      balance: balance / 100, paid: (balance - outstanding) / 100, outstanding: outstanding / 100 };
  });

  const signed = transferPaymentOrder(career, career.clubName, true);
  if (!signed) return null;
  const laterGuarantees = (cents(signed.later) + cents(second ?? 0)) / 100;
  const signedDue = cents(signed.due);
  settleTransferInstalments(preview, date);
  // Read each balance back from the same settlement used for the opening
  // budget. A payment here is a projection, never a receipt in the save.
  const remaining = new Map(preview.transferInstalments?.map(row => [row.id, cents(row.amount) - cents(row.paid)]));
  const payments = signed.rows.filter(row => row.season <= date.season).map(row => {
    const outstanding = remaining.get(row.id)!;
    return { ...row, paid: (cents(row.balance) - outstanding) / 100, outstanding: outstanding / 100 };
  });
  const afterSigned = cents(preview.budget);
  const extraPaid = payableInstalmentCents(afterSigned, cents(guaranteedNextSummer));
  const guaranteesDue = signedDue + cents(guaranteedNextSummer);
  const guaranteesPaid = afterAppearance - afterSigned + extraPaid;
  const nextSummerBuybacks = buybackOptionsOf(career).reduce((total, option) =>
    option.status === 'waiting' && option.availableSeason === date.season ? total + cents(option.price) : total, 0);

  const opening = (afterSigned - extraPaid) / 100;
  const conditional = summerOfferBudget(career, opening, nextSummerBuybacks / 100);
  return {
    ...(conditional && { conditional }),
    ...range, finish, currentCash, cashNow, closingCash, guaranteedNextSummer, laterGuarantees,
    divisionBasis: assessment.settled ? 'settled' as const : assessment.projection ?? 'current' as const,
    division: assessment.division.name,
    usualAllocation: board.usualAllocation, allocation: board.allocation, carried: board.carried, divisionSupport: board.divisionSupport,
    beforeAdjustments: board.openingBeforeAdjustments, sponsorRenewal, sponsorBonus, preseasonPrize,
    appearancePaid: (beforeFees - afterAppearance) / 100,
    appearanceOutstanding: (appearanceDue - (beforeFees - afterAppearance)) / 100, appearanceTracking: appearanceTracking / 100,
    payments, appearancePayments, loanOptionIncome, proposedPaid: extraPaid / 100,
    guaranteesDue: guaranteesDue / 100, guaranteesPaid: guaranteesPaid / 100, guaranteesOutstanding: (guaranteesDue - guaranteesPaid) / 100,
    legacyConditional: (career.pendingAddOns ?? []).reduce((n, row) => n + cents(row.amount), 0) / 100,
    loanOptions: remainingOptions.reduce((n, option) => n + cents(option.net), 0) / 100,
    opening,
    nextSummerBuybacks: nextSummerBuybacks / 100,
  };
}
