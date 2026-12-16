import type { LeagueState } from './frontOffice';
import type { SimulationTeamProfile } from './simulationTeamProfile';

interface NflOpponentProfile {
  stage: 'regular' | 'postseason';
  team: SimulationTeamProfile;
}

/** A booked opponent's regular-season record, even when the next game is in the playoffs. */
export function nflSavedOpponentProfile(
  league: Pick<LeagueState, 'season' | 'teams'>,
  yourTeam: string,
  fixture: { home: string; away: string },
  stage: NflOpponentProfile['stage'],
  teamName: (team: string) => string,
): NflOpponentProfile | null {
  const opponent = fixture.home === yourTeam ? fixture.away : fixture.away === yourTeam ? fixture.home : null;
  if (!opponent || opponent === yourTeam || !Object.prototype.hasOwnProperty.call(league.teams, opponent)) return null;
  const { wins, losses } = league.teams[opponent];
  if (!Number.isSafeInteger(wins) || !Number.isSafeInteger(losses) || wins < 0 || losses < 0) return null;
  return { stage, team: {
    name: teamName(opponent), competition: 'NFL', season: league.season, record: { played: wins + losses, wins, losses },
  } };
}
