import type { CareerState, SeasonRecord } from './soccerCareerEngine';
import { germanQualification, type GermanSupercupReadyQualification } from './soccerCareerExtraCups';
import { readCareerPlayedLeague } from './soccerCareerClubGoals';
import { playedLeagueFinalOrder } from './soccerCareerPlayedLeague';
import { readPokalBracket } from './soccerCareerPokal';

// The official competition resumed in summer 2010. The unofficial games in
// 2008 and 2009 never award a trophy here. After 2025-26 the career's
// league world already supplies both participants.
export function historicalSupercup(row: SeasonRecord | undefined): GermanSupercupReadyQualification | null {
  if (!row || row.year < 2009 || row.year > 2025 || !row.cupRun?.pokal || !row.playedLeague) return null;
  const league = readCareerPlayedLeague(row);
  if (!league || league.league !== 'Bundesliga') return null;
  const order = playedLeagueFinalOrder(league);
  const bracket = readPokalBracket(row);
  if (!order || order.length !== 18 || !bracket) return null;
  const cupWinner = bracket[5][0].winner;
  const [leagueWinner, runnerUp] = order;
  const double = leagueWinner === cupWinner;
  const challenger = double ? runnerUp : cupWinner;
  const year = row.year;
  return {
    version: 1, competition: 'german-supercup', status: 'ready', seed: league.seed,
    qualifyingYear: year, eventYear: year + 1, leagueWinner, cupWinner, ...(double ? { runnerUp } : {}),
    entrants: [{ club: leagueWinner, via: 'league-winner' },
      { club: challenger, via: double ? 'league-runner-up' : 'dfb-pokal-winner' }],
    proof: {
      league: { kind: 'played-bundesliga', year }, cup: { kind: 'played-dfb-pokal', year },
      ...(double ? { runnerUp: { kind: 'played-bundesliga' as const, year } } : {}),
    },
    historical: { v: 1, edition: league.edition, challengerPlace: order.indexOf(challenger) + 1 },
  };
}

// During the summer, check the qualifying season again before offering a
// kick or playing the match. Never add an opening match to an old save.
export function currentGermanQualification(career: CareerState) {
  const entry = career.germanSupercupQualification;
  if (!entry || entry.status !== 'ready') return entry;
  if (entry.eventYear >= 2027) return entry.historical === undefined ? entry : undefined;
  if (career.historicalBundesliga !== 1) return;
  const expected = historicalSupercup(career.seasons.at(-1));
  if (!expected || !germanQualification(entry, expected.eventYear)
    || entry.seed !== expected.seed || entry.leagueWinner !== expected.leagueWinner
    || entry.cupWinner !== expected.cupWinner || entry.runnerUp !== expected.runnerUp
    || entry.historical?.edition !== expected.historical?.edition
    || entry.historical?.challengerPlace !== expected.historical?.challengerPlace) return;
  return expected;
}
