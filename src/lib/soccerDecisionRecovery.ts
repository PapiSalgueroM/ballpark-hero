import { kLeagueMember } from '@/data/kLeague2026';
import { adjustClubsForYear } from './careerEras';
import { keyedRng } from './keyedRng';
import { readAcademyCohort } from './soccerCareerAcademyCohort';
import { clubWeeklyPayRange, dismissAppealResult, dismissNewspaper, dismissRivalryEvent, dismissWorldCup, generateContractOffers, type CareerState, type ClubData } from './soccerCareerEngine';
import { isSavedClubVerdictOffer } from './soccerCareerSave';

export function optionalLoans(career: CareerState) {
  const rows = career.pendingLoanOffers;
  const offers = Array.isArray(rows) ? rows.filter(row => isSavedClubVerdictOffer(row, 'loan_listed')) : [];
  return { offers, damaged: rows != null && (!Array.isArray(rows) || offers.length !== rows.length) };
}

/** Only an empty screen may offer recovery. Never reroll a real contract or
 * event, or replace a match that is still waiting on the player. */
export function emptyDecision(career: CareerState) {
  if (career.retired || career.pendingPlayedLeague || career.pendingEvents.length || career.pendingOffers.length) return null;
  switch (career.phase) {
    case 'contract_offer': return 'First contract offers';
    case 'random_events': return 'Event choices';
    case 'newspaper': return career.pendingNews.length ? null : 'Headlines';
    case 'world_cup': return career.pendingTournament || career.pendingWorldCup ? null : 'Tournament report';
    case 'rivalry_event': return career.pendingRivalryEvent ? null : 'Rivalry report';
    default: return null;
  }
}

export function needsDecisionCopy(career: CareerState) {
  return !!emptyDecision(career) || (career.phase === 'transfer_window' && optionalLoans(career).damaged);
}

export function recoverEmptyDecision(career: CareerState, clubs: ClubData[]): CareerState {
  if (!emptyDecision(career) || !clubs.length) return career;
  const last = career.seasons[career.seasons.length - 1];
  if (career.phase === 'contract_offer') {
    if (career.age < 17 || last?.type !== 'youth' || career.transferSituation || career.loan) return career;
    const academy = career.academyClubName || career.currentClub.replace(/ Youth$/, '');
    const pool = adjustClubsForYear(clubs, last.year).filter(club => {
      const member = kLeagueMember(club.name);
      return !member?.accessHeld && (member?.gameSince ?? 0) <= last.year;
    });
    const pendingOffers = generateContractOffers(pool, career.overall, career.age, academy);
    // A completed trial still earns its one-year offer, even if the fresh
    // market draw missed the host. Preserve the original keyed wage band.
    const trial = readAcademyCohort(career);
    if (trial?.choice === 'trial' && trial.year === last.year && trial.academy === academy) {
      const club = pool.find(c => c.name === trial.trialClub);
      const existing = pendingOffers.find(o => o.club.name === trial.trialClub);
      if (existing) existing.contractYears = 1;
      else if (club) {
        const { low, high } = clubWeeklyPayRange(club.tier, career.overall);
        const wage = low + Math.floor(keyedRng(trial.peers[0].id + '-trial-wage')() * (high - low + 1));
        pendingOffers.push({ club, wage, contractYears: 1, transferFee: 0 });
      }
    }
    return pendingOffers.length ? { ...career, pendingOffers } : career;
  }

  const next = { ...career, events: [...career.events] };
  if (career.phase === 'newspaper') return dismissNewspaper(next);
  if (career.phase === 'world_cup') return dismissWorldCup(next, clubs);
  if (career.phase === 'rivalry_event') return dismissRivalryEvent(next, clubs);
  if (career.pendingAppealResult) return { ...next, phase: 'red_card_appeal_result' };
  if (career.transferSituation) return { ...next, phase: 'transfer_window' };
  // The appeal screen's normal exit with no appeal and no cards goes
  // straight to the age-appropriate window, without drawing another event.
  return last?.type === 'playing' ? dismissAppealResult(next, clubs) : career;
}
