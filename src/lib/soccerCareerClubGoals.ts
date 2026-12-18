import { readCareerPlayedLeague, type CareerState, type SeasonRecord } from './soccerCareerEngine';
import { careerOpeningAnnualStats } from './soccerCareerExtraCups';
import { playedLeagueStats } from './soccerCareerPlayedLeague';
import { savedClubCampaign, savedClubCampaignScoring } from './soccerSeasonCompetitions';

type LatestClubCampaign = Partial<Pick<CareerState, 'lastUCLResult'>>;

/** Display at least the confirmed goals in separate club competitions. The saved
 * aggregate still supplies the season's draw, award inputs and league replay. */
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
