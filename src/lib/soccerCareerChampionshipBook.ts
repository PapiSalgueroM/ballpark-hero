import { addDays, isoDate, parseIsoDate } from './calDate';
import { PLAYED_SOCCER_FORMAT } from './simulationCompetitionRules';
import type { ChampionshipPlayoffMatch, PlayedChampionshipView } from './soccerCareerChampionshipPromotion';
import type { PlayedLeagueAppearance, PlayedLeagueFixture, PlayedLeagueGoalEvent } from './soccerCareerPlayedLeague';

type PlayoffSource = Pick<ChampionshipPlayoffMatch, 'stage' | 'leg' | 'home' | 'away'> & {
  id: string;
  appearance?: PlayedLeagueAppearance | null;
};
type SettledSource = PlayoffSource & ChampionshipPlayoffMatch & { goals: PlayedLeagueGoalEvent[] };
type PlayoffBookSource = Pick<PlayedChampionshipView, 'nextOwn'> & { fixtures: readonly SettledSource[] };

export type PlayedChampionshipBookFixture = PlayedLeagueFixture & { date: string; duration: 90 | 120 };

function fixtureRound(match: PlayoffSource) {
  return match.stage === 'eliminator' ? 0 : match.stage === 'final' ? 3 : match.leg === 1 ? 1 : 2;
}

/** Published fixture pairings stop with the regular season. These are simulated match dates. */
export function playedChampionshipBookFixtures(lastRegularDate: string, playoff: PlayoffBookSource): PlayedChampionshipBookFixture[] {
  const finalMatchday = parseIsoDate(lastRegularDate);
  const dates = [5, 9, 13, 22].map(days => isoDate(addDays(finalMatchday, days)));
  function project(match: PlayoffSource, settled?: SettledSource): PlayedChampionshipBookFixture {
    const round = fixtureRound(match);
    const extraTime = settled?.extraTime;
    return {
      id: match.id, round: round + PLAYED_SOCCER_FORMAT.Championship.postseason.firstRound, date: dates[round], duration: extraTime ? 120 : 90,
      home: match.home, away: match.away, appearance: match.appearance,
      homeGoals: settled ? settled.regulation[0] + (extraTime?.[0] ?? 0) : null,
      awayGoals: settled ? settled.regulation[1] + (extraTime?.[1] ?? 0) : null,
      goals: settled?.goals,
    };
  }

  const completed = playoff.fixtures.map(match => project(match, match));
  return playoff.nextOwn ? [...completed, project(playoff.nextOwn)] : completed;
}
