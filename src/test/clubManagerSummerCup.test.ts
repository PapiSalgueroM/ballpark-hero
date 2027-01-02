import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  finishSeason, loadCareer, registerLeagueOverrides, saveCareer, startCareer, startNextSeason, type CareerState,
} from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { actOnOffseasonFriendly, friendlyOpponentLeagues, offseasonFriendliesOf, summerCupOffers } from '@/lib/clubManagerFriendlies';
import { summerCupDraw, summerCupIncome, summerCupResult, type SummerCup } from '@/lib/clubManagerSummerCup';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { keyedRng } from '@/lib/keyedRng';

function seeded<T>(run: () => T): T {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('tour-2026'));
  try { return run(); } finally { random.mockRestore(); }
}

function review(club = 'Arsenal', era = 'now') {
  return seeded(() => {
    const opening = startCareer(club, era);
    const end = finishSeason({ ...opening, week: opening.calendar.length }).state;
    return { ...end, worldSeed: 731, jobHunt: undefined, squad: end.squad.map(p => ({ ...p, contractYears: 3 })) };
  });
}

const semi = { type: 'cup', id: 'harbour', round: 'semi', mentality: 'balanced' } as const;
const decider = { ...semi, round: 'decider', mentality: 'attacking' } as const;

let end: CareerState;
beforeAll(() => { end = review(); }, 60000);
afterEach(() => { localStorage.clear(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

it('pairs both winners and both losers, including the other semifinal on penalties', () => {
  for (const final of [true, false]) for (const left of [true, false]) for (const won of [true, false]) {
    const cup: SummerCup = {
      id: 'harbour', opponents: ['A', 'B', 'C'],
      semi: { mentality: 'defensive', mine: final ? { goals: [2, 0] } : { goals: [1, 1], penalties: [4, 5] },
        other: { goals: [0, 0], penalties: left ? [6, 5] : [5, 6] } },
      decider: { mentality: 'balanced', mine: won ? { goals: [1, 0] } : { goals: [0, 2] }, other: { goals: [1, 2] } },
    };
    const winner = left ? 'B' : 'C', loser = left ? 'C' : 'B';
    expect(summerCupDraw(cup)).toEqual({ final, opponent: final ? winner : loser, other: ['A', final ? loser : winner] });
    const place = final ? won ? 1 : 2 : won ? 3 : 4;
    expect(summerCupResult('Host', cup)).toEqual({
      winner: final && won ? 'Host' : winner, place, prize: [0.45, 0.25, 0.15, 0.08][place - 1],
    });
  }
});

it('preserves independent friendlies, the league and the global draw across both rounds and reload', () => {
  const offered = summerCupOffers(end);
  expect(offered.map(o => o.id)).toEqual(['harbour', 'summit']);
  expect(new Set(offered.flatMap(o => o.opponents)).size).toBe(6);
  const friend = actOnOffseasonFriendly(end, { type: 'invite', club: offered[1].opponents[0] })!;
  const before = JSON.stringify(friend);
  const random = vi.spyOn(Math, 'random');
  expect(actOnOffseasonFriendly(friend, decider)).toBeNull();
  expect(actOnOffseasonFriendly({ ...friend, pendingSummary: null }, semi)).toBeNull();
  const first = actOnOffseasonFriendly(friend, semi)!;
  expect(first.offseasonFriendlies!.cup).toMatchObject(offered[0]);
  expect(actOnOffseasonFriendly(first, semi)).toBeNull();
  expect(actOnOffseasonFriendly(first, { ...decider, id: 'summit' })).toBeNull();
  expect(summerCupIncome(first)).toBe(0);
  const both = actOnOffseasonFriendly(first, decider)!;
  expect(actOnOffseasonFriendly(both, decider)).toBeNull();
  expect(both.offseasonFriendlies!.invitations).toEqual(friend.offseasonFriendlies!.invitations);
  expect(JSON.stringify({ ...both, offseasonFriendlies: friend.offseasonFriendlies })).toBe(before);
  expect(JSON.stringify(friend)).toBe(before);
  expect(random).not.toHaveBeenCalled();
  random.mockRestore();
  saveCareer(first);
  const resumed = loadCareer()!;
  expect(actOnOffseasonFriendly(resumed, decider)!.offseasonFriendlies).toEqual(both.offseasonFriendlies);
}, 60000);

it('keeps damaged brackets out of the budget without hiding existing friends', () => {
  const friend = actOnOffseasonFriendly(end, { type: 'invite', club: summerCupOffers(end)[0].opponents[0] })!;
  const played = actOnOffseasonFriendly(actOnOffseasonFriendly(friend, semi)!, decider)!;
  const cup = played.offseasonFriendlies!.cup!;
  for (const broken of [
    { ...cup, id: 'invalid' }, { ...cup, opponents: ['A', 'B', 'A'] },
    { ...cup, opponents: [end.clubName, 'B', 'C'] }, { ...cup, decider: { ...cup.decider, mine: { goals: [0, 0] } } },
    { ...cup, decider: { ...cup.decider, other: { goals: [0, 0], penalties: [5, 5] } } },
    { ...cup, semi: { ...cup.semi, mine: { goals: [9, 0] } } },
  ]) {
    const altered = { ...played, offseasonFriendlies: { ...played.offseasonFriendlies!, cup: broken as SummerCup } };
    expect(summerCupIncome(altered)).toBe(0);
    expect(offseasonFriendliesOf(altered)?.cup).toBeUndefined();
    expect(offseasonFriendliesOf(altered)?.invitations).toEqual(friend.offseasonFriendlies!.invitations);
  }
});

it.each([false, true])('pays the sponsor once, down to the last £10k, with legacy rules %s', legacy => {
  const opening: CareerState = legacy ? { ...end, matchRules: 'base' } : end;
  const first = actOnOffseasonFriendly(opening, semi)!;
  const cup = first.offseasonFriendlies!.cup!;
  const closing: CareerState = { ...first, offseasonFriendlies: { ...first.offseasonFriendlies!, cup: {
    ...cup, semi: { ...cup.semi, mine: { goals: [0, 1] } },
    decider: { mentality: 'attacking', mine: { goals: [1, 1], penalties: [4, 5] }, other: { goals: [1, 0] } },
  } } };
  const forecast = summerFinanceQuote(closing, closing.pendingSummary!.position);
  const baseline = seeded(() => startNextSeason(structuredClone(first)));
  const next = seeded(() => startNextSeason(structuredClone(closing)));
  expect(forecast?.preseasonPrize).toBe(0.08);
  expect(forecast?.opening).toBe(next.budget);
  expect(next.summerBudget?.preseasonPrize).toBe(0.08);
  expect(next.budget - baseline.budget).toBeCloseTo(0.08, 6);
  expect(next.books!.season.sponsor - (baseline.books?.season.sponsor ?? 0)).toBeCloseTo(0.08, 6);
  expect(next.table).toEqual(baseline.table);
  expect(next.trophies).toEqual(baseline.trophies);
  expect(summerCupIncome(next)).toBe(0);
  expect(summerCupIncome({ ...closing, clubName: 'Chelsea' })).toBe(0);
  if (!legacy) {
    const moved = seeded(() => startNextSeason(structuredClone(closing), 'Chelsea'));
    const plain = seeded(() => startNextSeason(structuredClone(first), 'Chelsea'));
    expect(moved.clubName).toBe('Chelsea');
    expect(moved.budget).toBe(plain.budget);
    expect(moved.summerBudget).toBeUndefined();
  }
}, 90000);

it('offers the historical field only and allows a second-round tactical switch', async () => {
  await ensureEraRosters('era2010');
  const old = review('Barcelona', 'era2010');
  const eligible = friendlyOpponentLeagues(old).flatMap(group => group.clubs);
  const offers = summerCupOffers(old);
  expect(offers).toHaveLength(2);
  for (const draw of offers) for (const club of draw.opponents) {
    expect(eligible).toContain(club);
    expect(old.leagueClubs).not.toContain(club);
  }
  const first = actOnOffseasonFriendly(old, { ...semi, id: 'summit', mentality: 'defensive' })!;
  const played = actOnOffseasonFriendly(first, { ...decider, id: 'summit' })!;
  expect(played.offseasonFriendlies!.cup).toMatchObject({ semi: { mentality: 'defensive' }, decider: { mentality: 'attacking' } });
}, 60000);
