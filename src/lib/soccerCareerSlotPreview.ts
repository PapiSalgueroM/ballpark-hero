import { formatWage, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState, type ContractOffer } from './soccerCareerEngine';
import { playedLeagueOwnResults, type PlayedLeagueFixture } from './soccerCareerPlayedLeague';
import { isSavedClubVerdictOffer, isSoccerCareerSave, offersInIncompleteWindow, parseSoccerCareerSave } from './soccerCareerSave';
import { optionalLoans } from './soccerDecisionRecovery';
import { buildSoccerOfferReview } from './soccerOfferReview';

function previewOffers(career: CareerState) {
  const terms: string[] = [];
  let incomplete = false;
  const add = (offer: ContractOffer, loan = false) => {
    if (loan || offer.isLoan) {
      terms.push(`${offer.club.name} · Season loan`);
      return;
    }
    const review = buildSoccerOfferReview(career, offer);
    const years = review.years === 1 ? '1 year' : `${review.years} years`;
    terms.push(`${offer.club.name} · ${years} · ${formatWage(review.signedWage)}${review.loyaltyBlocked ? ' · Loyalty terms pending' : ''}`);
  };

  if (career.phase === 'contract_offer') {
    for (const offer of career.pendingOffers) add(offer);
    incomplete = !terms.length;
  } else if (career.phase === 'transfer_window') {
    const window = career.transferSituation;
    if (!window || window.type === 'club_move') return { terms, incomplete: !window };
    if (window.type === 'frozen_out') {
      if (!['released', 'transfer_listed', 'loan_listed'].includes(window.mode) || !Array.isArray(window.offers)) {
        return { terms, incomplete: true };
      }
      for (const offer of window.offers) {
        if (isSavedClubVerdictOffer(offer, window.mode)) add(offer, window.mode === 'loan_listed');
        else incomplete = true;
      }
      return { terms, incomplete };
    }

    // Match the transfer window's recovery rules. Never manufacture
    // replacements for missing offers during a preview.
    const surviving = offersInIncompleteWindow(window);
    if (surviving !== null) {
      incomplete = true;
      for (const offer of surviving) add(offer);
    } else if (window.type === 'bidding_war') {
      add(window.offerA);
      add(window.offerB);
    } else if (window.type === 'contract_expiry') {
      for (const offer of window.offers) add(offer);
    } else if ('offer' in window && window.offer) add(window.offer);
    if (!career.loan) {
      const loans = optionalLoans(career);
      for (const loan of loans.offers) add(loan, true);
      incomplete ||= loans.damaged;
    }
  }
  return { terms, incomplete };
}

function lastResult(match: PlayedLeagueFixture | undefined) {
  if (!match || match.homeGoals === null || match.awayGoals === null) return null;
  return `${match.home} ${match.homeGoals}–${match.awayGoals} ${match.away}`;
}

function previewLeague(career: CareerState) {
  const current = career.phase === 'played_league' ? readPendingPlayedLeague(career) : null;
  if (current) {
    const next = current.nextOwn;
    const previous = current.rounds[current.roundsPlayed - 1]?.matches.find(m => m.home === current.club || m.away === current.club);
    return {
      last: lastResult(previous),
      // A pending goal or defensive decision may already have a partial
      // score inside the engine. Only the fixture is public here.
      fixture: next && {
        opponent: next.home === current.club ? next.away : next.home,
        venue: next.home === current.club ? 'Home' : 'Away',
        date: next.date,
        round: next.round, year: current.year,
        interrupted: current.state === 'goal' || current.state === 'defense',
      },
    };
  }
  const season = career.seasons.at(-1);
  const ledger = season?.playedLeague ? readCareerPlayedLeague(season) : null;
  return { last: ledger ? lastResult(playedLeagueOwnResults(ledger).at(-1)) : null, fixture: null };
}

/** Inspect once on request. Never call repairCareer, advance time, draw
 * offers or update a local receipt from the save picker. */
export function inspectCareerSlot(raw: string) {
  try {
    const parsed = parseSoccerCareerSave(raw);
    if (!isSoccerCareerSave(parsed)) return null;
    const career = parsed as CareerState;
    return {
      position: career.position, overall: career.overall,
      ...previewLeague(career), ...previewOffers(career),
    };
  } catch { return null; }
}
