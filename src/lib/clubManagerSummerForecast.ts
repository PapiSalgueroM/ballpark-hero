import {
  type CareerState, buybackOptionsOf, legacySeason, sponsorBonusEarned, summerBoardAllocation, summerForecastAssessment,
  summerForecastLeague, uclPlacesIn, weighedTrophies,
} from './clubManager';
import { appearanceFeeDesk, canBookAppearanceFee, settleAppearanceFees } from './clubManagerAppearanceFees';
import { summerCupIncome } from './clubManagerSummerCup';
import {
  canBookTransferInstalment, payableInstalmentCents, settleTransferInstalments, transferInstalmentDesk, transferInstalmentTerms,
} from './clubManagerTransferInstalments';

export interface SummerTransferScenario {
  cashNow: number;
  guaranteedNextSummer: number;
}

const cents = (value: number) => Math.round(value * 100);
const cashAmount = (value: number) => Number.isFinite(value) && value >= 0 && Number.isSafeInteger(cents(value));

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

/** A same-club forecast with today's transfer cash and already-won trophies. Nothing is booked or randomly resolved. */
export function summerFinanceQuote(career: CareerState, finish: number, proposal?: SummerTransferScenario) {
  const range = summerFinanceRange(career);
  const cashNow = proposal ? proposal.cashNow : 0;
  const guaranteedNextSummer = proposal ? proposal.guaranteedNextSummer : 0;
  if (!Number.isInteger(finish) || finish < 1 || finish > range.leagueSize
    || !cashAmount(cashNow) || cents(cashNow) / 100 !== cashNow || cashNow > career.budget
    || (guaranteedNextSummer !== 0 && !transferInstalmentTerms(guaranteedNextSummer))) return null;

  const assessment = summerForecastAssessment(career, finish, summerForecastLeague(career));
  const trophyCount = weighedTrophies(career.trophies.filter(t => t.season === career.season)).length;
  const currentCash = career.budget;
  const closingCash = cashNow ? (cents(currentCash) - cents(cashNow)) / 100 : currentCash;
  const preview = { ...career, budget: closingCash };
  const board = summerBoardAllocation(preview, assessment.club, finish, trophyCount, legacySeason(career), false, assessment.division);
  const sponsorRenewal = career.sponsor && career.sponsor.yearsLeft > 1 ? career.sponsor.perSeason : 0;
  const earned = sponsorBonusEarned(career, finish, Math.max(10, range.leagueSize), uclPlacesIn(assessment.division));
  const sponsorBonus = earned ? career.sponsor!.bonus : 0;
  const date = { season: career.season + 1, week: 0 };
  const preseasonPrize = summerCupIncome(career);
  const beforeFees = cents(board.openingBeforeAdjustments + (sponsorBonus + sponsorRenewal)) + cents(preseasonPrize);
  preview.budget = beforeFees / 100;

  // Settlement replaces arrays and rows on this private projection. The actual career keeps every receipt.
  const appearances = appearanceFeeDesk(career);
  const appearanceDue = appearances.reduce((n, row) => n + (row.status === 'due' ? cents(row.amount) - cents(row.paid) : 0), 0);
  const appearanceTracking = appearances.reduce((n, row) => n + (row.status === 'tracking' ? cents(row.amount) : 0), 0);
  settleAppearanceFees(preview, date);
  const afterAppearance = cents(preview.budget);

  const signedDue = transferInstalmentDesk(career).reduce((n, row) =>
    n + (row.due.season <= date.season ? cents(row.amount) - cents(row.paid) : 0), 0);
  settleTransferInstalments(preview, date);
  const afterSigned = cents(preview.budget);
  const extraPaid = payableInstalmentCents(afterSigned, cents(guaranteedNextSummer));
  const guaranteesDue = signedDue + cents(guaranteedNextSummer);
  const guaranteesPaid = afterAppearance - afterSigned + extraPaid;
  const nextSummerBuybacks = buybackOptionsOf(career).reduce((total, option) =>
    option.status === 'waiting' && option.availableSeason === date.season ? total + cents(option.price) : total, 0);

  return {
    ...range, finish, currentCash, cashNow, closingCash, guaranteedNextSummer,
    divisionBasis: assessment.settled ? 'settled' as const : 'current' as const, division: assessment.division.name,
    usualAllocation: board.usualAllocation, allocation: board.allocation, carried: board.carried, divisionSupport: board.divisionSupport,
    beforeAdjustments: board.openingBeforeAdjustments, sponsorRenewal, sponsorBonus, preseasonPrize,
    appearancePaid: (beforeFees - afterAppearance) / 100,
    appearanceOutstanding: (appearanceDue - (beforeFees - afterAppearance)) / 100, appearanceTracking: appearanceTracking / 100,
    guaranteesDue: guaranteesDue / 100, guaranteesPaid: guaranteesPaid / 100, guaranteesOutstanding: (guaranteesDue - guaranteesPaid) / 100,
    legacyConditional: (career.pendingAddOns ?? []).reduce((n, row) => n + cents(row.amount), 0) / 100,
    loanOptions: (career.loanedOut ?? []).reduce((n, row) => n + cents(row.optionFee ?? 0), 0) / 100,
    opening: (afterSigned - extraPaid) / 100,
    nextSummerBuybacks: nextSummerBuybacks / 100,
  };
}
