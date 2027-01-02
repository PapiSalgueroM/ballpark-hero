import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { ClubDetailScreen } from '@/components/club-manager/ClubDetailScreen';
import {
  ERA_LEAGUES, applyTargets, buyerPool, buildMarket, buyoutPackage, careerLeagueOf, ensureEraRosters, enterWilderness, loanIn, loadCareer, marketForScreen,
  buyPlayer, doorRefusal, loanFeeOf, makeOffer, offerTerms, startNegotiation, transferApproach,
  oppRosterFor, payClause, registerLeagueOverrides, startCareer, trimCareer, wageBill, worldRosterFor,
  type CareerState,
} from '@/lib/clubManager';
import { marketForMe, setUpCareer } from '@/lib/clubManagerDifficulty';
import { germanChallengers } from '@/lib/clubManagerGermanMembership';
import { germanPositionNote } from '@/lib/clubManagerGermanLeague';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { jobHuntOf } from '@/lib/clubManagerJobHunt';
import { keyedRng } from '@/lib/keyedRng';

const era = 'era2005', newcomer = 'Hansa Rostock', relegated = 'Nürnberg';
const top = 'bundesliga2005', second = 'zweite2005';
const options = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalMatchdayCover: 1 } as const;
const promoted = () => {
  const a = [...ERA_LEAGUES[era].find(l => l.id === top)!.clubs];
  const b = [...germanChallengers(2005)!];
  a[a.indexOf(relegated)] = newcomer;
  b[b.indexOf(newcomer)] = relegated;
  return { [top]: a, [second]: b };
};
const load = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
let first: CareerState;
const next = (club: string) => {
  const rosterCareer = { ...first, season: 2, leagueOverrides: promoted() };
  registerLeagueOverrides(null);
  return startCareer(club, era, undefined, undefined, {
    yearsOn: 1, uclField: null, keepLeagueOverrides: true, rosterCareer, worldSeed: first.worldSeed,
  });
};
beforeAll(async () => { await ensureEraRosters(era); });
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('market-2005'));
  first = startCareer('Bayern Munich', era, undefined, undefined, undefined, undefined, options);
});
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each([[newcomer, top, second], [relegated, second, top], ['Alemannia Aachen', second, top]])(
  'builds the inherited schedule for %s before processing results, even after switching slots', (club, mine, other) => {
    const s = next(club);
    expect(s.clubName).toBe(club);
    expect(s.leagueOverrides).toEqual(promoted());
    expect(careerLeagueOf(s).id).toBe(mine);
    expect(s.leagueClubs.slice().sort()).toEqual(promoted()[mine].slice().sort());
    expect(s.world?.[mine]).toBeUndefined();
    expect(s.world?.[other]?.table.map(r => r.club).sort()).toEqual(promoted()[other].slice().sort());
    expect(s.calendar.filter(e => e.type === 'league')).toHaveLength(34);
    expect(careerLeagueOf(load(s)).id).toBe(mine);
  });

it('keeps the linked and unmarked markets separate even with a shared roster and seed', () => {
  const s = next(first.clubName);
  const control = { ...s, historicalGermanPyramid: undefined, historicalGermanTier: undefined, leagueOverrides: undefined };
  const entrants = (career: CareerState) => new Set(buildMarket(career)
    .filter(p => germanChallengers(2005)!.includes(p.club)).map(p => p.club));
  expect(entrants(first).size).toBe(0);
  expect(entrants(control).size).toBe(0);
  expect(entrants(s).size).toBe(18);
  expect(entrants(control).size).toBe(0);
  const market = marketForScreen(s);
  expect(market.some(m => m.club === s.clubName)).toBe(false);
  expect(new Set(market.map(m => m.name)).size).toBe(market.length);
});

it('registers a single permanent move and refuses stale offers without charging the club', () => {
  const s = next(first.clubName);
  const player = buildMarket(s).find(p => p.club === newcomer && p.name === 'Thomas Rasmussen')!;
  const quote = buyoutPackage(player, s.season)!;
  const budget = s.budget;
  expect(germanPositionNote(2005, player.worldRosterKey)).toBe('Midfielder · CM is an estimate');
  expect(germanPositionNote(2010, player.worldRosterKey)).toBeUndefined();
  expect(germanPositionNote(2005, '["era2005",null]')).toBeUndefined();
  expect(payClause(s, { ...player, age: player.age + 1 })).toBeNull();
  expect(payClause(s, { ...player, worldRosterKey: undefined })).toBeNull();
  expect(payClause(s, { ...player, club: 'Alemannia Aachen' })).toBeNull();
  expect(payClause({ ...s, transferWindow: null }, player)).toBeNull();
  const bought = load(payClause(s, player)!);
  expect(s.budget).toBe(budget);
  expect(bought.budget).toBeCloseTo(budget - quote.total);
  const signed = bought.squad.find(p => p.name === player.name)!;
  expect(signed.worldRosterKey).toBe(player.worldRosterKey);
  expect(wageBill(bought)).toBe(wageBill(s) + signed.wage!);
  expect(worldRosterView(bought)?.records.find(r => r.key === player.worldRosterKey)).toMatchObject({
    owner: s.clubName, status: 'owned', player: { wage: signed.wage, contractYears: signed.contractYears },
  });
  expect(worldRosterFor(bought, newcomer).some(p => p.n === player.name)).toBe(false);
  expect(oppRosterFor(bought, newcomer).some(p => p.n === player.name)).toBe(false);
  expect(payClause(bought, player)).toBeNull();
  expect(loanIn(bought, player)).toBeNull();
  expect(buildMarket(bought).some(p => p.name === player.name)).toBe(false);
});

it.each(['veryeasy', 'easy', 'normal', 'hard', 'legend'] as const)(
  'accepts only the current %s price after promotion, including a negotiation resumed from a save', level => {
    const s = setUpCareer(next(first.clubName), { level, noSack: false });
    const market = marketForScreen(s);
    const raw = market.find(p => p.club === newcomer && p.name === 'Thomas Rasmussen')!;
    const card = marketForMe(s, market)[market.indexOf(raw)];
    const budget = s.budget;
    expect(card.value).toBe(raw.value);
    expect(card.price === raw.price).toBe(level === 'normal');
    expect(doorRefusal(s, card, 'buy')).toBeNull();
    if (level !== 'normal') expect(buyPlayer(s, raw)).toBeNull();
    const stale = { ...card, price: card.price + 0.1 };
    expect(buyPlayer(s, stale)).toBeNull();
    expect(payClause(s, stale)).toBeNull();
    expect(loanIn(s, stale)).toBeNull();
    expect(buyPlayer(s, { ...card, value: (raw.value ?? 0) + 1 })).toBeNull();
    expect(buyPlayer(s, { ...card, club: relegated })).toBeNull();

    const check = (result: CareerState | null, cost: number, loan = false) => {
      expect(result).not.toBeNull();
      const saved = load(result!);
      expect(saved.squad).toHaveLength(s.squad.length + 1);
      const signed = saved.squad.filter(p => p.worldRosterKey === card.worldRosterKey);
      expect(signed).toHaveLength(1);
      expect(!!signed[0].onLoan).toBe(loan);
      expect(saved.budget).toBeCloseTo(budget - cost);
      expect(buyPlayer(saved, card)).toBeNull();
    };
    const talk = startNegotiation(s, card)!;
    const fee = talk.negotiation!.theirAsk;
    const agreed = load(makeOffer(talk, fee)!);
    const want = agreed.negotiation!.terms!.want;
    check(offerTerms(agreed, want), fee + want.bonus);
    check(buyPlayer(s, card), transferApproach(s, card).askingFee);
    check(payClause(s, card), buyoutPackage(card, s.season)!.total);
    check(loanIn(s, card), loanFeeOf(card), true);
    expect(s.budget).toBe(budget);
  },
);

it('shows the saved league and partial coverage on a promoted club after a slot switch', () => {
  const career = next(first.clubName);
  registerLeagueOverrides(null);
  const view = render(<ClubDetailScreen clubName={newcomer} career={career} onBack={() => {}} />);
  expect(screen.getByText(/^Bundesliga · /)).toBeTruthy();
  expect(screen.getByText(/part of the 2005 squad/)).toBeTruthy();
  expect(screen.getByText('Thomas Rasmussen')).toBeTruthy();
  expect(view.container.textContent).not.toContain('August 2026');
  view.rerender(<ClubDetailScreen clubName={relegated} career={career} onBack={() => {}} />);
  expect(screen.getByText(/^2\. Bundesliga · /)).toBeTruthy();
});

it('keeps both the shortlist and a pending appointment tied to the right clubs during a slot change', () => {
  const state = next(first.clubName);
  const offered = applyTargets(state).find(o => o.club === newcomer)!;
  const buyers = buyerPool(state);
  const saved = promoted();
  expect(buyers.filter(b => saved[second].includes(b.name))).toHaveLength(8);
  registerLeagueOverrides(null);
  expect(buyerPool(state)).toEqual(buyers);
  expect(applyTargets(state).find(o => o.club === newcomer)).toEqual(offered);
  const dropped = enterWilderness({ ...state, sacked: true, jobHunt: { ...jobHuntOf(state),
    open: { club: newcomer, league: offered.league, tier: offered.tier, season: state.season, week: state.week,
      matchesLeft: 0, roll: 0, status: 'accepted' } } });
  expect(dropped.wilderness?.offers[0]).toMatchObject({
    club: newcomer, league: 'Bundesliga', country: 'Germany', budget: offered.budget,
  });
});
