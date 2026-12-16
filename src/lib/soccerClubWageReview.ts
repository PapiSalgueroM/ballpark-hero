import { clubWeeklyPayRange, nextSeasonYear, type CareerState } from './soccerCareerEngine';
import { soccerTransferTerms } from './soccerCareerContracts';
import { followLoyaltyWage, loyaltyUncutWage } from './soccerCareerLoyalty';

type Review = NonNullable<CareerState['wageReview']>;
type Request = 'standard' | 'ambitious';

export const wageReviewReply: Record<Review['response'], string> = {
  accepted: 'Your new rate applies from next season.',
  minutes: 'The club wants at least 10 appearances in a season before raising your wages.',
  form: 'The club wants an average rating of 6.7 or better before raising your wages.',
  budget: 'That request exceeds what the club will pay for your role and recent form.',
};

export function clubWageReview(career: CareerState) {
  const last = career.seasons[career.seasons.length - 1];
  const year = nextSeasonYear(career);
  if (career.phase !== 'playing' || career.retired || career.loan || career.frozenOut
    || career.contractYearsLeft < 1 || career.transferSituation || career.pendingPlayedLeague
    || !last || last.type !== 'playing' || last.club !== career.currentClub || last.onLoanFrom
    || !Number.isSafeInteger(year) || !Number.isSafeInteger(career.weeklyWage) || career.weeklyWage <= 0
    || !Number.isFinite(last.rating) || !Number.isSafeInteger(last.apps)) return null;

  const prior = career.wageReview;
  if (prior?.year === year) {
    if (prior.club !== career.currentClub || !Object.prototype.hasOwnProperty.call(wageReviewReply, prior.response)
      || !Number.isSafeInteger(prior.asked) || !Number.isSafeInteger(prior.previous)
      || prior.previous <= 0 || prior.asked <= prior.previous
      || (prior.response === 'accepted' ? prior.asked : prior.previous) !== career.weeklyWage) return null;
    return { kind: 'reply', review: prior } as const;
  }

  // Price the role in full first. A loyalty contract keeps its existing discount and payout.
  const full = loyaltyUncutWage(career);
  const rate = (wage: number) => Math.round(wage * career.weeklyWage / full);
  const { low, high } = clubWeeklyPayRange(career.currentClubTier, career.overall);
  const adjusted = (amount: number) => soccerTransferTerms(career, amount, career.contractYearsLeft).wage;
  const base = adjusted(low), top = adjusted(high);
  const regular = last.apps >= 20 && last.rating >= 7;
  const standout = regular && last.rating >= 8;
  const midpoint = Math.round((base + top) / 2);
  const ceiling = rate(standout ? top : regular ? midpoint : base);
  const standard = rate(Math.max(base, full * 1.10));
  const ambitious = rate(Math.max(midpoint, full * 1.20));
  return { kind: 'request', year, apps: last.apps, rating: last.rating, standard, ambitious, ceiling } as const;
}

/** One review per upcoming season. Neither proposal adds years or pays wages in advance. */
export function requestClubRaise(career: CareerState, option: Request): CareerState {
  const terms = clubWageReview(career);
  if (terms?.kind !== 'request' || (option !== 'standard' && option !== 'ambitious')) return career;
  const asked = terms[option];
  if (!Number.isSafeInteger(asked) || asked <= career.weeklyWage) return career;
  const response = terms.apps < 10 ? 'minutes' : terms.rating < 6.7 ? 'form'
    : asked > terms.ceiling ? 'budget' : 'accepted';
  const wageReview: Review = { year: terms.year, club: career.currentClub, previous: career.weeklyWage, asked, response };
  const weeklyWage = response === 'accepted' ? asked : career.weeklyWage;
  const event = response === 'accepted'
    ? `${career.currentClub} agreed to raise your pay to €${asked}/wk.`
    : `${career.currentClub} declined your request for €${asked}/wk. ${wageReviewReply[response]}`;
  return followLoyaltyWage(career, { ...career, weeklyWage, wageReview, events: [...career.events, event] });
}
