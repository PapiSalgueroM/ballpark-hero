import type { PlayedLeague } from './soccerCareerPlayedLeague';
import { changeSurvival, isFrenchRun, replaySurvival, type GermanPlayoffRun } from './soccerCareerSurvival';
import type { DomesticAction } from './soccerCareerDomesticFinal';

export type { PlayoffLeg, GermanPlayoffRun } from './soccerCareerSurvival';
export type PlayoffAction = { kind: 'german-playoff'; action: DomesticAction };
export { germanKickoff } from './soccerCareerSurvival';
export function replayGermanPlayoff(league: PlayedLeague, run: GermanPlayoffRun) {
  return league.league === 'Bundesliga' ? replaySurvival(league, run) : null;
}
export function changeGermanPlayoff(league: PlayedLeague, run: GermanPlayoffRun, action: DomesticAction) {
  const next = league.league === 'Bundesliga' && changeSurvival(league, run, action);
  return next && !isFrenchRun(next) ? next : null;
}
