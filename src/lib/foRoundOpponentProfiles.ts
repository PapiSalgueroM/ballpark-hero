import type { FoSchedule } from './foSchedule';
import type { SimulationTeamProfile } from './simulationTeamProfile';

type Competition = 'MLB' | 'NHL';
type RoundLeague = {
  season: number;
  round: number;
  schedule?: FoSchedule;
  teams: Record<string, { abbr: string; wins: number; losses: number; otLosses?: number }>;
};

interface FoRoundOpponentProfile {
  home: boolean;
  team: SimulationTeamProfile;
}

const validCount = (count: unknown): count is number =>
  typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;

/** Read the club's complete booked round in saved fixture order. */
export function foRoundOpponentProfiles(
  league: RoundLeague, club: string, competition: Competition, games: number,
  label: (team: string) => string, worldId?: string,
): FoRoundOpponentProfile[] | null {
  const fixtures = league.schedule?.[league.round - 1];
  if (!Array.isArray(fixtures)) return null;
  const result: FoRoundOpponentProfile[] = [];
  const seen = new Set<string>();
  const owns = (team: string) => Object.prototype.hasOwnProperty.call(league.teams, team);
  for (const fixture of fixtures) {
    if (typeof fixture !== 'string') return null;
    const [home, away, extra] = fixture.split('-');
    if (!home || !away || extra !== undefined || home === away || !owns(home) || !owns(away)) return null;
    if (home !== club && away !== club) continue;
    const opponent = home === club ? away : home;
    const team = league.teams[opponent];
    if (seen.has(opponent) || team?.abbr !== opponent) return null;
    const { wins, losses } = team;
    const overtimeLosses = competition === 'NHL' ? team.otLosses : 0;
    if (!validCount(wins) || !validCount(losses) || !validCount(overtimeLosses)) return null;
    const played = wins + losses + overtimeLosses;
    if (!validCount(played)) return null;
    result.push({ home: home === club, team: {
      name: label(opponent), competition, season: league.season,
      record: { played, wins, losses, ...(competition === 'NHL' ? { overtimeLosses } : {}) },
      ...(worldId ? { identity: { worldId, teamRef: opponent } } : {}),
    } });
    seen.add(opponent);
  }
  return result.length === games ? result : null;
}
