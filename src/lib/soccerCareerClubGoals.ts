import type { CareerState, SeasonRecord } from './soccerCareerEngine';
import { careerOpeningAnnualStats } from './soccerCareerExtraCups';
import { readLeagueWorldSeason } from './soccerCareerLeagueWorld';
import { playedLeagueFinalOrder, playedLeagueStandings, playedLeagueStats, readPlayedLeague, type PlayedLeague } from './soccerCareerPlayedLeague';
import { savedClubCampaign, savedClubCampaignScoring } from './soccerSeasonCompetitions';

export function readCareerPlayedLeague(season: SeasonRecord): PlayedLeague | null {
  const ledger = readPlayedLeague(season.playedLeague);
  if (!ledger || ledger.year !== season.year || ledger.club !== season.club || season.type !== 'playing'
    || season.playedLeagueStrengthSeal !== ledger.strengthSeal) return null;
  const order = playedLeagueFinalOrder(ledger);
  const place = playedLeagueStandings(ledger).find(row => row.club === season.club)?.place;
  const world = readLeagueWorldSeason(season);
  return order && place !== undefined && world?.league === ledger.league && world.champion === order[0] && season.leagueSize === order.length
    && season.leagueFinish === place && season.leagueTitle === (place === 1) ? ledger : null;
}

type LatestClubCampaign = Partial<Pick<CareerState, 'lastUCLResult'>>;

/** The season summary and end-of-year vote use the same confirmed club goals.
 * Avoid adding goals twice when the season aggregate already covers them. */
export function recordedClubGoals(career: LatestClubCampaign, season: SeasonRecord): number {
  const savedGoals = season.goals;
  if (season.type !== 'playing' || season.apps === 0 || !Number.isSafeInteger(savedGoals) || savedGoals < 0) return savedGoals;
  const campaign = savedClubCampaign(career, season);
  const scoring = campaign && savedClubCampaignScoring(campaign);
  if (!scoring?.goals) return savedGoals;

  const league = season.playedLeague && readCareerPlayedLeague(season);
  const leagueGoals = league ? playedLeagueStats(league)?.goals ?? 0 : 0;
  const annual = careerOpeningAnnualStats(season);
  const openingCupGoals = annual && Number.isSafeInteger(annual.goals) && annual.goals >= 0 && annual.goals <= savedGoals
    ? savedGoals - annual.goals : 0;
  const confirmedGoals = scoring.goals + leagueGoals + openingCupGoals;
  return Number.isSafeInteger(confirmedGoals) ? Math.max(savedGoals, confirmedGoals) : savedGoals;
}
