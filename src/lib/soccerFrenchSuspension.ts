import type { UCLResult } from './soccerCareerEngine';

// The French league path can also send Spartak through instead of Benfica.
// Both possible February opponents were suspended by UEFA on 28 Feb 2022.
export const suspendedInMarch = (season: number, club: string) =>
  season === 2021 && (club === 'Zenit Saint Petersburg' || club === 'Spartak Moscow');

// Preserve the original draw for every eligible opponent. When the pick
// lands on a suspended club, distribute its interval over the remaining
// field without drawing another number from the match simulation.
export function frenchKnockoutOpponent(year: number, round: string, teams: string[], roll: number) {
  const position = roll * teams.length;
  const index = Math.floor(position);
  const picked = teams[index];
  if (round === 'R16' || !suspendedInMarch(year, picked)) return picked;
  const eligible = teams.filter(team => !suspendedInMarch(year, team));
  return eligible[Math.floor((position - index) * eligible.length)];
}

export function validFrenchSuspension(run: UCLResult) {
  const first = run.matches?.[0];
  const group = run.firstStage?.stages?.[0];
  if (run.frenchSuspension !== 1 || run.seasonYear !== 2021 || run.cup !== 'ucl'
    || run.competition !== 'Champions League' || !run.qualified || !run.club
    || run.firstStage?.kind !== 'groups' || !run.firstStage.through || run.firstStage.stages.length !== 1
    || group?.myRow?.club !== run.club || group.leagueScores !== undefined
    || (group.position !== 1 && group.position !== 2) || !Array.isArray(group.games) || group.games.length !== 6
    || !Array.isArray(run.matches) || first?.round !== 'R16' || first.leg !== 1 || first.returnCancelled !== true
    || !suspendedInMarch(run.seasonYear, first.opponent) || first.opponent === run.club
    || group.games.some(g => !g || g.opponent === first.opponent)
    || first.won !== false || first.decidedBy !== undefined || first.aggFor !== undefined || first.aggAgainst !== undefined
    || first.pensFor !== undefined || first.pensAgainst !== undefined || first.afterExtraTime !== undefined
    || first.etFor !== undefined || first.etAgainst !== undefined
    || run.matches[1]?.round !== 'QF' || run.matches[1].leg !== 1) return false;
  return run.matches.slice(1).every(m => m && m.round !== 'R16' && m.returnCancelled === undefined
    && !suspendedInMarch(2021, m.opponent));
}
