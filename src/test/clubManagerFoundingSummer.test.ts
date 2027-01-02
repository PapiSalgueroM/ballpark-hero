// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  beginLeagueCoachSeason, customBoardPreview, engineRegistrations, ensureAllEraRosters, finishSeason,
  loadCareer, playNextEntry, registerCustomClub, restoreEngineRegistrations, startNextSeason,
  trimCareer, type CareerState, type CustomClubSpec,
} from '@/lib/clubManager';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { openFoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { keyedRng } from '@/lib/keyedRng';

const original = engineRegistrations();
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });

// Keep the original four seasons. Repeat the new calendars with the
// same opening market, budget, squad selection and random seed.
describe.each([
  [2005, false], [2010, false], [2015, false], [2020, false],
  [2005, true], [2015, true], [2020, true],
] as const)('%i custom La Liga board (direct dates %s)', (year, direct) => {
  let review: ReturnType<typeof finishSeason>;
  beforeAll(() => {
    const era = 'era' + year;
    Math.random = keyedRng('founder-cup|150');
    const club: CustomClubSpec = {
      name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'laliga' + year,
      budgetTier: 'mid', identity: 'balanced', replacedClub: '',
      crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
    };
    club.replacedClub = customBoardPreview(club, era).replaced!;
    const rules = direct ? CAREER_RULES : { ...CAREER_RULES, directFixtureDates: undefined };
    let market = openFoundingMarket(club, era, 150, undefined, rules)!;
    expect(market.players).toHaveLength(0);
    for (const pick of foundingBudgetPlan(market)!.picks) market = market.sign(pick)!;
    const fresh = market.finish()!;
    expect(!!fresh.editionDates).toBe(direct);
    expect(fresh.squad).toHaveLength(15);
    expect(fresh.squad.every(p => !p.generated)).toBe(true);
    expect(fresh.customClub!.foundingRoster).toBeDefined();
    let s = beginLeagueCoachSeason(turnOnNoSack(fresh));
    for (let n = 0; n < 180 && s.week < s.calendar.length; n++) {
      s = playNextEntry(s, { skipHalftime: true }).state;
    }
    expect(s.week).toBe(s.calendar.length);
    review = finishSeason(s);
  });
  afterAll(() => {
    restoreEngineRegistrations(original);
    Math.random = random;
  });

  it('funds the signed squad through summer, reload and a switch of save slot', () => {
    const { state, summary } = review;
    const raw = JSON.stringify(state);
    const forecast = summerFinanceQuote(state, summary.position)!;
    if (direct && year === 2015) {
      // The new draw finishes two places higher. Each place adds £2m.
      // With enough cash, the board tops up to twice the usual amount.
      expect(summary.position).toBe(18);
      expect(summerFinanceQuote(state, 20)).toMatchObject({ opening: 180, usualAllocation: 90 });
      expect(forecast).toMatchObject({ opening: 188, usualAllocation: 94 });
    } else {
      expect(summary.position).toBe(20);
      expect(forecast).toMatchObject({ opening: 180, usualAllocation: 90 });
    }
    expect(JSON.stringify(state)).toBe(raw);
    const reopened = loadCareer(raw)!;
    expect(reopened.budget).toBe(state.budget);
    expect(reopened.xiIds).toEqual(state.xiIds);
    const next = startNextSeason(reopened);
    expect(next.season).toBe(2);
    expect(next.summerBudget).toMatchObject({
      unspent: state.budget, carried: forecast.carried, allocation: forecast.allocation,
      usualAllocation: forecast.usualAllocation, opening: forecast.opening,
    });
    expect(next.budget).toBe(forecast.opening);
    expect(loadCareer(JSON.stringify(next))!.summerBudget).toEqual(next.summerBudget);
    // The estimate also has to stand on its own while another slot is open.
    registerCustomClub(state.customClub!, state.eraId, 99);
    expect(summerFinanceQuote(state, summary.position)).toEqual(forecast);
    registerCustomClub(null);
    expect(summerFinanceQuote(state, summary.position)).toEqual(forecast);
    expect(JSON.stringify(state)).toBe(raw);
  });

  // Reuse the seven fully played seasons above. Each branch starts from
  // the same snapshot with its own registrations and transfer decisions.
  it('keeps the marker on a stay and seeds the new academy after moving to Juventus', () => {
    function reload(s: CareerState) {
      const reopened = loadCareer(JSON.stringify(trimCareer(s)))!;
      expect(reopened.worldSeed).toBe(s.worldSeed);
      expect(reopened.budget).toBe(s.budget);
      const squad = (c: CareerState) => c.squad.map(p => [p.id, p.name, p.contractYears]);
      expect(squad(reopened)).toEqual(squad(s));
      return reopened;
    }
    const held = JSON.stringify(review.state);
    const stay = reload(startNextSeason(loadCareer(held)!));
    expect(stay.season).toBe(2);
    expect(stay.customClub?.foundingAcademyCarry).toBe(1);
    expect(stay.historicalAcademyIds).toBeUndefined();
    const offer = 'Juventus';
    const move = reload(startNextSeason(loadCareer(held)!, offer));
    expect(move.clubName).toBe(offer);
    expect(move.worldSeed).toBe(review.state.worldSeed);
    expect(move.customClub).toBeUndefined();
    expect(move.historicalAcademyIds).toBe(1);
    const legacy = JSON.parse(held);
    delete legacy.customClub.foundingAcademyCarry;
    const older = reload(startNextSeason(loadCareer(JSON.stringify(legacy))!, offer));
    expect(older.clubName).toBe(offer);
    expect(older.historicalAcademyIds).toBeUndefined();
  });
});
