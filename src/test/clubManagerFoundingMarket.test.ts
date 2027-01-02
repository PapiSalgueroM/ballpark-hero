import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeCustomClub, customBoardPreview, engineRegistrations, registerCustomClub, restoreEngineRegistrations,
  SAVE_KEY, startCareer, type CustomClubSpec } from '@/lib/clubManager';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { openFoundingMarket, type FounderOffer } from '@/lib/clubManagerFoundingMarket';
import { keyedRng } from '@/lib/keyedRng';

const club: CustomClubSpec = {
  name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'premier', identity: 'balanced', budgetTier: 'mid',
  crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' },
  replacedClub: '',
};
club.replacedClub = customBoardPreview(club, 'now').replaced!;
const initial = engineRegistrations();
afterEach(() => {
  vi.restoreAllMocks();
  restoreEngineRegistrations(initial);
  localStorage.clear();
});

describe('Founding a club on the transfer market', () => {
  it('keeps old careers and generated squads intact when the manager backs out or picks another year', () => {
    const old = startCareer(club.name, 'now', club);
    expect(old.squad).toHaveLength(24);
    expect(old.sandbox).not.toBe(true);
    const save = JSON.stringify(old);
    localStorage.setItem(SAVE_KEY, save);
    const before = engineRegistrations();
    const market = openFoundingMarket({ ...club, name: 'Birch Town' }, 'now', 125)!;
    expect(market.players).toEqual([]);
    expect(market.starters).toEqual(Array(11).fill(null));
    const p = market.offers.find(o => !market.refusal(o))!;
    expect(market.sign(p)?.finish()).toBeNull();
    expect(market.offers.some(o => o.club === club.replacedClub)).toBe(false);
    expect(engineRegistrations().custom).toBe(before.custom);
    expect(activeCustomClub()?.name).toEqual(club.name);
    expect(localStorage.getItem(SAVE_KEY)).toBe(save);
  });

  it('rejects invalid fees, funds, outdated clubs and cross-draft offers without borrowing real identities', () => {
    for (const amount of [-1, 0, 0.1, 1001, Infinity, NaN]) expect(openFoundingMarket(club, 'now', amount)).toBeNull();
    expect(openFoundingMarket(club, 'later', 20)).toBeNull();
    expect(openFoundingMarket({ ...club, name: 'Chelsea' }, 'now', 20)).toBeNull();
    expect(openFoundingMarket({ ...club, replacedClub: 'Arsenal' }, 'now', 20)).toBeNull();
    const tiny = openFoundingMarket(club, 'now', 1)!;
    const large = openFoundingMarket(club, 'now', 1000)!;
    const card = tiny.offers.find(p => p.fee > 1)!;
    expect(tiny.refusal(card)).toBeTruthy();
    expect(tiny.sign(card)).toBeNull();
    expect(tiny.sign({ ...card, fee: 0 })).toBeNull();
    expect(large.sign(card)).toBeNull();
    expect(tiny.budget).toBe(1);
    expect(tiny.players).toHaveLength(0);
  });

  it('keeps player interest, wage quotes, transfer history and existing slot registration on undo', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('founder-undo'));
    registerCustomClub(null);
    const base = openFoundingMarket(club, 'now', 150)!;
    const declined = base.offers.find(o => o.fee <= base.budget && base.refusal(o));
    expect(declined).toBeDefined();
    expect(base.sign(declined!)).toBeNull();
    const first = base.offers.find(o => o.position === 'GK' && !base.refusal(o))!;
    const one = base.sign(first)!;
    expect(one.offers.includes(first)).toBe(false);
    expect(one.sign(first)).toBeNull();
    const second = one.offers.find(o => o.fee < 5 && !one.refusal(o))!;
    const two = one.sign(second)!;
    const undo = two.remove(first)!;
    expect(undo.wages).toBe(second.wage);
    expect(undo.budget).toBeCloseTo(150 - second.fee, 8);
    expect(undo.players).toEqual([second]);
    expect(undo.remove(first)).toBeNull();
    expect(undo.remove(second)!.budget).toBe(150);
    expect(two.players).toEqual([first, second]);
    expect(activeCustomClub()).toBeNull();
  });

  it('never lets fifteen outfielders substitute for a goalkeeper', () => {
    let draft = openFoundingMarket(club, 'now', 150)!;
    for (let i = 0; i < 15; i++) {
      const player = draft.offers.find(o => o.position !== 'GK' && o.fee <= 5 && !draft.refusal(o))!;
      draft = draft.sign(player)!;
    }
    expect(draft.starters[0]).toBeNull();
    expect(draft.ready).toBe(false);
    expect(draft.finish()).toBeNull();
  });
});

it('quotes the registered team only when every slot is covered, without replacing another save', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('founding target'));
  const prior = startCareer('Arsenal', 'now');
  localStorage.setItem(SAVE_KEY, JSON.stringify(prior));
  const active = engineRegistrations();
  let market = openFoundingMarket(club, 'now', 1000)!;
  expect(market.leagueTarget).toBeNull();
  const plan = foundingBudgetPlan(market)!;
  for (const pick of plan.picks) {
    market = market.sign(pick)!;
    expect(market.leagueTarget === null).toBe(market.starters.includes(null));
    expect(engineRegistrations()).toEqual(active);
  }
  const cheap = market.leagueTarget!;
  expect(cheap.target).toBe(17);
  const replacements: FounderOffer[] = [];
  for (let i = 0; i < 11 && market.leagueTarget!.target === cheap.target; i++) {
    const star = market.offers.filter(p => p.fee <= 90 && !market.refusal(p)).sort((a, b) => b.rating - a.rating)[0];
    replacements.push(star);
    market = market.sign(star)!;
  }
  expect(market.leagueTarget!.target).toBeLessThan(cheap.target);
  for (const star of replacements.reverse()) market = market.remove(star)!;
  expect(market.leagueTarget).toEqual(cheap);
  const stripped = market.players.filter(p => p.position === 'GK').reduce((draft, p) => draft.remove(p)!, market);
  expect(stripped.leagueTarget).toBeNull();
  expect(engineRegistrations()).toEqual(active);
  expect(localStorage.getItem(SAVE_KEY)).toEqual(JSON.stringify(prior));
  const state = market.finish()!;
  expect(state.boardObjectives?.find(o => o.id === 'league')).toMatchObject(cheap);
});

describe('Budget picks and bench cover', () => {
  function shortlist() {
    const draft = openFoundingMarket(club, 'now', 8)!;
    const make = (position: FounderOffer['position'], mark: number, wage: number, index: number): FounderOffer =>
      ({ ...draft.offers[0], name: 'Player ' + index, position, positions: [position], rating: mark, fee: 0.5, wage });
    const first = draft.formation.slots.map((slot, i) => make(slot.allowed[0], 60, 1, i));
    const reserves = Array.from({ length: 4 }, (_, i) => make('GK', 62, 1, 11 + i));
    const outfield = ['CB', 'CM', 'ST'].map((pos, i) => make(pos as FounderOffer['position'], 61, 3, 15 + i));
    const star = make('GK', 82, 4, 18);
    return { ...draft, offers: [...first, ...reserves, ...outfield, star], canQuote: () => true };
  }

  it('chooses stronger players at the same fee while leaving room for three outfield substitutes', () => {
    const market = shortlist();
    const canQuote = vi.fn((p: FounderOffer) => p.fee > 0);
    const plan = foundingBudgetPlan({ ...market, canQuote })!;
    expect(plan.picks).toHaveLength(15);
    expect(plan.fee).toBe(7.5);
    expect(plan.picks.filter(p => p.position === 'GK')).toHaveLength(2);
    expect(plan.picks.some(p => p.rating === 82)).toBe(true);
    expect(new Set(canQuote.mock.calls.map(args => args[0])).size).toBe(canQuote.mock.calls.length);
    expect(market.players).toHaveLength(0);
  });

  it('retains the original low-wage route and never spends extra on the bench', () => {
    const market = shortlist();
    const plan = foundingBudgetPlan({ ...market, wageCap: 15 })!;
    expect(plan).toMatchObject({ fits: true, wages: 15, fee: 7.5 });
    expect(plan.picks.every(p => p.wage === 1)).toBe(true);
    const costly = market.offers.map(p => p.wage > 1 ? { ...p, fee: 8 } : p);
    expect(foundingBudgetPlan({ ...market, offers: costly })?.fee).toBe(7.5);
    const refused = foundingBudgetPlan({ ...market, canQuote: p => p.rating < 82 })!;
    expect(refused.picks.some(p => p.rating === 82)).toBe(false);
  });

  it('uses a spare bench place for a second keeper only within both limits', () => {
    const market = shortlist();
    const extra = { ...market.offers[0], name: 'Outfield sub', position: 'CM' as const, positions: ['CM'] as const };
    // One elite keeper and fourteen outfield players come first on rating.
    const offers = [...market.offers, extra].map(p => p.position === 'GK' && p.rating < 82
      ? { ...p, rating: 45, wage: 6 } : p);
    const plan = foundingBudgetPlan({ ...market, offers })!;
    expect(plan.fee).toBe(7.5);
    expect(plan.picks.filter(p => p.position === 'GK').map(p => p.rating).sort()).toEqual([45, 82]);
    const highWages = foundingBudgetPlan({ ...market, offers, wageCap: plan.wages - 1 })!;
    expect(highWages.fits).toBe(true);
    expect(highWages.picks.filter(p => p.position === 'GK')).toHaveLength(1);
    const expensive = offers.map(p => p.rating === 45 ? { ...p, fee: 0.6 } : p);
    const fallback = foundingBudgetPlan({ ...market, offers: expensive })!;
    expect(fallback.fee).toBe(7.5);
    expect(fallback.picks.filter(p => p.position === 'GK')).toHaveLength(1);
  });

  it('keeps three manual keeper signings and fills the remaining places with real outfield players', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('manual-keepers'));
    let market = openFoundingMarket(club, 'now', 150)!;
    for (let i = 0; i < 3; i++) {
      const keeper = market.offers.find(p => p.position === 'GK' && p.fee <= 4 && !market.refusal(p))!;
      market = market.sign(keeper)!;
    }
    const manual = [...market.players];
    while (!market.ready && market.players.length < 15) {
      const plan = foundingBudgetPlan(market)!;
      expect(plan.fits).toBe(true);
      expect(plan.picks.every(p => p.position !== 'GK')).toBe(true);
      market = market.sign(plan.picks[0])!;
    }
    expect(market.ready).toBe(true);
    expect(market.players.slice(0, 3)).toEqual(manual);
    expect(market.finish()!.squad.filter(p => p.generated)).toEqual([]);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});
