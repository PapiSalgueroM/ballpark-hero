import type { CareerState, SeasonRecord } from './soccerCareerEngine';
import { replaySurvival } from './soccerCareerSurvival';
import { readDomesticFinal } from './soccerCareerDomesticFinal';
import { careerOpeningAnnualStats } from './soccerCareerExtraCups';
import { coppaMark } from './soccerCareerCoppaMatch';
import { coppaSheets } from './soccerCareerCoppa';
import { readCupRun } from './soccerCareerCup';
import { playedLeagueStats } from './soccerCareerPlayedLeague';
import { readCareerPlayedLeague, savedClubCampaign, savedClubCampaignScoring } from './soccerSeasonCompetitions';

export { readCareerPlayedLeague };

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
  const finalGoals = readDomesticFinal(season)?.mark.scored ?? 0;
  const playoff = league?.germanSurvival ?? league?.frenchSurvival;
  const playoffGoals = league && playoff ? replaySurvival(league, playoff)?.result?.totals.goals ?? 0 : 0;
  const italian = season.cupRun?.coppa?.v === 2 ? coppaSheets(readCupRun(season)?.coppa)
    .reduce((sum, s) => sum + (coppaMark(s)?.scored ?? 0), 0) : 0;
  const confirmedGoals = scoring.goals + leagueGoals + openingCupGoals + finalGoals + playoffGoals + italian;
  return Number.isSafeInteger(confirmedGoals) ? Math.max(savedGoals, confirmedGoals) : savedGoals;
}
