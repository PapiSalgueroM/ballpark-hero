import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  beginLeagueCoachSeason, careerLeagueOf, engineRegistrations, eraClubDefFor, finishSeason, historicGermanRace,
  playNextEntry, restoreEngineRegistrations, startCareer, startNextSeason, summerForecastAssessment, summerForecastLeague,
  type CareerState,
} from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { setUpCareer } from '@/lib/clubManagerDifficulty';
import { openTrainingYear } from '@/lib/clubManagerTrainingHistory';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { keyedRng } from '@/lib/keyedRng';

const engine = engineRegistrations();
const originalRandom = Math.random, originalNow = Date.now;
beforeAll(async () => { await ensureEraRosters('era2010'); });
beforeEach(() => {
  let time = Date.UTC(2026, 7, 1);
  Date.now = () => time++;
  Math.random = keyedRng('Italian summer');
});
afterEach(() => {
  Math.random = originalRandom;
  Date.now = originalNow;
  restoreEngineRegistrations(engine);
});

function review(state: CareerState) {
  while (state.week < state.calendar.length) {
    const untilWeek = state.week + 1;
    state = playNextEntry(state, { skipHalftime: true, untilWeek }).state;
    expect(state.week).toBe(untilWeek);
  }
  expect(state.week).toBe(state.calendar.length);
  return finishSeason(state).state;
}

it.each([
  { world: 'linked German divisions', linked: true },
  { world: 'Italian divisions only', linked: false },
])('quotes the actual opening after relegation with $world', ({ linked }) => {
  const rules = linked ? CAREER_RULES : { ...CAREER_RULES, historicalGermanPyramid: undefined };
  const fresh = startCareer('Cesena', 'era2010', undefined, undefined, undefined, null, rules);
  const opened = setUpCareer(openTrainingYear(beginLeagueCoachSeason(fresh)), { noSack: true });
  expect(opened).toMatchObject({ historicalItalianPyramid: 1, italianLega2015: 1 });
  expect(opened.historicalGermanPyramid).toBe(linked ? 1 : undefined);
  const closed = review(opened);
  expect(!!historicGermanRace(closed)).toBe(linked);
  const finish = closed.pendingSummary!.position;
  expect(finish).toBe(20);
  const league = summerForecastLeague(closed);
  expect(league.id).toBe('seriea2010');
  const active = engineRegistrations();
  const current = eraClubDefFor(closed.clubName, closed.eraId);
  const saved = JSON.stringify(closed);
  const rng = Math.random;
  Math.random = () => { throw Error('The summer preview consumed a draw'); };
  const assessment = summerForecastAssessment(closed, finish, league);
  const quote = summerFinanceQuote(closed, finish)!;
  Math.random = rng;
  expect(JSON.stringify(closed)).toBe(saved);
  expect(engineRegistrations().overrides).toBe(active.overrides);
  expect(engineRegistrations().custom).toBe(active.custom);
  expect(eraClubDefFor(closed.clubName, closed.eraId)).toBe(current);
  const next = startNextSeason(closed);
  const actual = eraClubDefFor(next.clubName, next.eraId);
  if (linked) expect(next.leagueOverrides?.zweite2010).toHaveLength(18);
  else expect(next.leagueOverrides?.zweite2010).toBeUndefined();
  expect(careerLeagueOf(next).id).toBe('serieb2010');
  // The minimum cheque masks a wrong rank for Cesena. Linked worlds keep
  // its original expectation and Italian-only worlds rank the new field.
  expect(actual.expectation).toBe(linked ? 20 : 3);
  expect(next.budget).toBe(20);
  expect(assessment.settled).toBe(true);
  expect(assessment.club).toEqual(actual);
  expect(quote).toMatchObject({ divisionBasis: 'settled', division: careerLeagueOf(next).name,
    opening: next.budget, usualAllocation: next.summerBudget!.usualAllocation,
    allocation: next.summerBudget!.allocation, carried: next.summerBudget!.carried });
}, 30000);
