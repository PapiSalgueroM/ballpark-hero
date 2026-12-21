import { attrTreeFor } from './soccerCareerAttributes';
import { soccerCareerPhaseLabel } from './soccerCareerPhase';
import { visitAttributes, type VisitSummary } from './soccerCareerSaveReceipt';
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
        interrupted: !!current.live || current.state === 'goal' || current.state === 'defense',
      },
    };
  }
  const season = career.seasons.at(-1);
  const ledger = season?.playedLeague ? readCareerPlayedLeague(season) : null;
  return { last: ledger ? lastResult(playedLeagueOwnResults(ledger).at(-1)) : null, fixture: null };
}

/** Inspect once on request. Never call repairCareer, advance time, draw
 * offers or update a local receipt from the save picker. */
export function inspectCareerSlot(raw: string, visit?: VisitSummary | null) {
  try {
    const parsed = parseSoccerCareerSave(raw);
    if (!isSoccerCareerSave(parsed)) return null;
    const career = parsed as CareerState;
    return {
      position: career.position, overall: career.overall, changes: visit ? careerVisitChanges(visit, career) : [],
      ...previewLeague(career), ...previewOffers(career),
    };
  } catch { return null; }
}

function careerVisitChanges(before: VisitSummary, career: CareerState) {
  const now = { phase: career.phase, overall: career.overall, year: career.seasons.at(-1)?.year, queued: career.pendingEvents.length };
  const changes: string[] = [];
  if (before.year !== now.year && now.year) changes.push(`Season ${before.year} → ${now.year}`);
  if (before.phase !== now.phase) changes.push(`${soccerCareerPhaseLabel(before.phase)} → ${soccerCareerPhaseLabel(now.phase)}`);
  if (before.clubChanged) changes.push('Joined ' + career.currentClub);
  if (before.overall !== now.overall) changes.push(`OVR ${before.overall} → ${now.overall}`);
  if (before.phase === 'random_events' && before.queued > now.queued && before.year === now.year) {
    const count = before.queued - now.queued;
    changes.push(`${count} ${count === 1 ? 'event' : 'events'} resolved`);
  }
  if (career.trainingSeasonYear === now.year && (!before.trained || before.year !== now.year)) {
    changes.push('Training completed');
  }
  const banked: string[] = [];
  const skills: string[] = [];
  for (const { key, label } of attrTreeFor(career.position)) {
    const i = visitAttributes.indexOf(key);
    const prior = before.skills[i];
    const boost = (career.statBoostNextSeason?.[key] ?? 0) - (before.year === now.year ? before.banked[i] : 0);
    if (boost && Number.isSafeInteger(boost)) banked.push(label + (boost > 0 ? ' +' : ' ') + boost);
    const delta = career[key] - prior;
    if (delta && Number.isFinite(delta)) skills.push(label + (delta > 0 ? ' +' : ' ') + delta);
  }
  if (skills.length) changes.push(skills.join(' · '));
  if (banked.length) changes.push('Next season · ' + banked.join(' · '));
  return changes;
}
