import type { CareerState } from './soccerCareerEngine';
import { clubCupFor } from './soccerCareerContinental';
import { isPlayedLeagueName, playedFormats } from './soccerCareerPlayedFormats';
import { savedClubCampaign, readCareerPlayedLeague } from './soccerSeasonCompetitions';
import { periodFor } from './uclFormatHistory';
import { callLeaguePath, singleFrenchTie, type PathCall } from './soccerEuropeanQualifying';
import { europeanEntry, type Club, type Entry, type History } from './soccerCareerCupRules';

export function currentCupClub(career: CareerState): Club {
  return { name: career.currentClub, country: career.currentClubCountry, tier: career.currentClubTier, league: career.currentLeague };
}

/** One decision for the transfer market, press room, playable final and simulation.
 * A draw still uses the engine's existing tier and stage probabilities. */
export function clubCupEntry(history: History, year: number, club: Club) {
  const cup = clubCupFor(club.country ?? '', year);
  const competition = cup?.cup === 'ucl' ? periodFor(year).name : cup?.period?.name;
  let entry: Entry;
  if (!cup) entry = { status: 'out', reason: 'unavailable' };
  else {
    const earned = cup.cup === 'ucl' ? europeanEntry(history, year, club, { savedClubCampaign, readCareerPlayedLeague }) : undefined;
    entry = earned ?? (club.tier > 2 ? { status: 'out', reason: 'tier' } : { status: 'draw', reason: 'draw' });
  }
  return { ...entry, cup, competition };
}

export function playCareerQualifier(state: CareerState, index: number, call: PathCall): CareerState {
  if (state.phase !== 'playing' || state.retired || (state.prisonSeasons ?? 0) > 0 || (state.matchFixBanned ?? 0) > 1) return state;
  const year = (state.seasons.at(-1)?.year ?? 0) + 1;
  const { path } = clubCupEntry(state, year, currentCupClub(state));
  const next = path && callLeaguePath(path, index, call);
  return next ? { ...state, qualifyingPath: next } : state;
}

export function canEnterEuropeanCup(career: CareerState, year: number): boolean {
  const entry = clubCupEntry(career, year, currentCupClub(career));
  return entry.cup?.cup === 'ucl' && entry.status !== 'out';
}

export function playedLeagueChampionsLeagueEntry(state: CareerState, year: number): boolean | null {
  if (!state.seasons.at(-1)?.playedLeague) return null;
  const entry = europeanEntry(state, year, currentCupClub(state), { savedClubCampaign, readCareerPlayedLeague });
  return entry ? entry.status === 'in' : null;
}

export function entryReason(entry: Entry, tier: number) {
  switch (entry.reason) {
    case 'opening': return entry.status === 'draw' ? 'Your club has a qualifier. It plays out at kickoff.'
      : entry.status === 'in' ? 'This club qualified before your first pro season.'
      : 'This club missed out before your first pro season.';
    case 'holders': return 'Defending champions';
    case 'vacancy': return `Ligue 1 finish · ${entry.rank} · Top three go straight in. The Europa League winners already qualified in their league that year.`;
    case 'europa': return 'Historical Europa League winner’s place';
    case 'qualifying': return entry.path?.german || entry.path?.spanish || (entry.path && singleFrenchTie(entry.path))
      ? entry.status === 'in' ? 'Won your qualifying tie' : entry.status === 'out' ? 'Knocked out in qualifying'
        : `${entry.league} finish · ${entry.rank} · One qualifying tie to reach the groups`
      : entry.path?.frenchDirect ? entry.status === 'in' ? 'You’re in the league phase'
        : entry.status === 'out' ? 'Knocked out in qualifying' : 'Fourth in Ligue 1 · Win two ties to reach the league phase'
      : entry.status === 'in' ? 'Won both qualifying ties'
      : entry.status === 'out' ? 'Knocked out in qualifying' : 'Third in Ligue 1 · Two qualifying ties to reach the groups';
    case 'direct': return `${entry.league} finish · ${entry.rank} · ${entry.league === 'Ligue 1' ? (entry.places === 4 ? 'Top three go straight in' : 'Top two go straight in') : 'Top four go straight in'}`;
    case 'champions': return `${entry.league} champions`;
    case 'table': {
      const league = isPlayedLeagueName(entry.league) ? entry.league : 'Premier League';
      const { clubs, qualifiedPlaces } = playedFormats[league];
      const rule = entry.status === 'draw' ? 'Qualifying round simulated at kickoff'
        : entry.places ? `Top ${entry.places} earn a place in qualifying or the main draw`
          : qualifiedPlaces === 4 ? 'Top four qualify' : qualifiedPlaces === 3 ? 'Top three qualify' : 'No direct places';
      return `${league} finish · ${entry.rank} of ${entry.fieldSize ?? clubs} · ${rule}`;
    }
    case 'absent': return `Outside the previous ${entry.league ?? 'Premier League'} field`;
    case 'tier': return `Tier ${tier} · No automatic place or qualifying draw`;
    case 'draw': return `Tier ${tier} · Qualification simulated during the season`;
    case 'unavailable': return 'No competition is simulated here this season';
  }
}
