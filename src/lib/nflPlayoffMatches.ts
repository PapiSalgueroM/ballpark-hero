import type { LeagueState } from './frontOffice';
import { NFL_POSTSEASON } from './frontOfficePostseason';
import { bracketProblems, isGmBracketSave } from './gmBracket';
import { NFL_FRONT_OFFICE_PLAYOFF_RULES } from './simulationCompetitionRules';
import { indexCompletedMatches, type MatchCompletedV1 } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

/** Read the settled ties off the saved bracket. The format supplies the round
 *  and tie identity, while the engine supplies both scores and the winner. */
export function readNflPlayoffMatches(league: LeagueState, season: number, bracket: unknown, worldId?: string) {
  const format = NFL_POSTSEASON.formatFor(season);
  const isClub = NFL_POSTSEASON.isClub(league);
  if (!format || (worldId !== undefined && !isSimulationWorldId(worldId))
    || !isGmBracketSave(bracket, isClub) || bracket.season !== season
    || !NFL_POSTSEASON.seedsOk(bracket.seeds, league) || bracketProblems(format, bracket, isClub).length) return undefined;

  const { competition, sport, postseason } = NFL_FRONT_OFFICE_PLAYOFF_RULES;
  const played = new Map(bracket.played.map(tie => [tie.id, tie]));
  try {
    return indexCompletedMatches({ competition, sport, startYear: season, ...(worldId === undefined ? {} : { worldId }) },
      format.ties.flatMap(tie => {
        const final = played.get(tie.id);
        if (!final) return [];
        const { home, away, games: [{ homeScore, awayScore }] } = final;
        return [{ id: tie.id, stage: 'postseason' as const, round: postseason.firstRound + tie.week - 1, home, away, homeScore, awayScore }];
      }));
  } catch {
    return undefined;
  }
}

export function readNflPlayoffMatchRounds(league: LeagueState, season: number, bracket: unknown, worldId?: string) {
  const format = NFL_POSTSEASON.formatFor(season);
  const matches = readNflPlayoffMatches(league, season, bracket, worldId);
  const rounds = new Map<string, MatchCompletedV1[]>();
  if (!format || !matches) return [];
  for (const tie of format.ties) {
    const match = matches.get(tie.id);
    if (!match) continue;
    const round = rounds.get(tie.round);
    if (round) round.push(match);
    else rounds.set(tie.round, [match]);
  }
  return [...rounds].map(([name, games]) => ({ name, games }));
}
