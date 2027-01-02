import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SAVE_KEY, aiRecruitmentReason, approachSaleBuyer, buildMarket, buyerPool, eraClubDefFor, findSaleBuyers,
  finishSeason, loadCareer, saveCareer, setTransferStatus, startCareer, startNegotiation, startNextSeason, walkAway, worldRosterFor,
  type CareerState, type MarketPlayer,
} from '@/lib/clubManager';
import { acceptsDestination, recentPermanentMove, recruitmentReason, recruitmentScheduled, scheduleRecruitment } from '@/lib/clubManagerMarketFit';

afterEach(() => {
  localStorage.removeItem(SAVE_KEY);
  vi.restoreAllMocks();
});

function open(club = 'Brentford', marketFit = true) {
  let n = 1;
  const rng = vi.spyOn(Math, 'random').mockImplementation(() => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296));
  try { return startCareer(club, 'now', undefined, undefined, undefined, undefined, marketFit ? { marketFit: true } : {}); }
  finally { rng.mockRestore(); }
}

function newSigning(state: CareerState): MarketPlayer {
  const line = state.transferLog!.find(t => t.recruitment)!;
  const p = worldRosterFor(state, line.to).find(x => x.n === line.name)!;
  return { club: line.to, name: p.n, position: p.p, rating: p.r, age: p.a, worldRosterKey: p.worldRosterKey, price: 10 };
}

describe('AI recruitment in a new Club Manager career', () => {
  it('distinguishes vacancies, starter upgrades, rotation, development and redundant purchases', () => {
    const target = { age: 24, rating: 80, position: 'CM' as const };
    expect(recruitmentReason(target, [85], 19)).toBe('vacancy');
    expect(recruitmentReason(target, [85], 5)).toBeNull();
    expect(recruitmentReason(target, [77, 85], 21)).toBe('starter');
    expect(recruitmentReason(target, [82, 85], 21)).toBe('rotation');
    expect(recruitmentReason(target, [82, 84, 81], 21)).toBeNull();
    expect(recruitmentReason({ ...target, age: 20 }, [85, 84, 82], 21)).toBe('prospect');
    expect(recruitmentReason({ ...target, age: 20 }, [85, 84, 82, 81], 21)).toBeNull();
  });

  it('allows a veteran to accept a step down and a young reserve to move for a role', () => {
    const buyer = { ...eraClubDefFor('Everton', 'now'), tier: 3 as const };
    const star = { age: 26, rating: 83, position: 'ST' as const };
    expect(acceptsDestination(star, 1, buyer, false)).toBe(false);
    expect(acceptsDestination({ ...star, age: 33 }, 1, buyer, false)).toBe(true);
    expect(acceptsDestination({ ...star, rating: 76 }, 2, buyer, false)).toBe(true);
    expect(acceptsDestination(star, 4, buyer, true)).toBe(false);
  });

  it('saves the original recruiting reason while existing careers keep their earlier choices', () => {
    const current = open();
    const existing = open('Brentford', false);
    expect(existing.marketFit).toBeUndefined();
    expect(existing.transferLog?.every(t => !t.recruitment)).toBe(true);
    expect(current.transferLog!.length).toBeGreaterThan(0);
    for (const t of current.transferLog!) {
      expect(t.recruitment).toBeTruthy();
      expect(worldRosterFor(current, t.to).some(p => p.n === t.name)).toBe(true);
      expect(worldRosterFor(current, t.from).some(p => p.n === t.name)).toBe(false);
    }
    for (const state of [existing, current]) {
      expect(saveCareer(state)).toBe(true);
      const loaded = loadCareer()!;
      expect(loaded.marketFit).toBe(state.marketFit);
      expect(loaded.transferLog).toEqual(state.transferLog);
    }
  });

  it('honors a saved choice only after rollover and lets the manager cancel without altering current deals', () => {
    const career = open('Brentford', false);
    const original = JSON.stringify(career);
    const requested = scheduleRecruitment(career, true)!;
    expect(requested.marketFit).toBeUndefined();
    expect(requested.incomingBids).toEqual(career.incomingBids);
    expect(JSON.stringify(career)).toBe(original);
    expect(scheduleRecruitment(requested, false)).toEqual(career);
    expect(scheduleRecruitment(requested, true)).toBeNull();
    expect(saveCareer(requested)).toBe(true);
    const loaded = loadCareer()!;
    expect(recruitmentScheduled(loaded)).toBe(true);
    const review = finishSeason({ ...loaded, week: loaded.calendar.length }).state;
    const next = startNextSeason(review);
    expect(next.season).toBe(career.season + 1);
    expect(next.marketFit).toBe(true);
    expect(next.marketFitNext).toBeUndefined();
    expect(scheduleRecruitment(next, false)).toBeNull();
    expect(next.transferLog!.filter(t => t.season === 1)).toEqual(loaded.transferLog);
    expect(recruitmentScheduled({ ...career, marketFitNext: career.season + 2 })).toBe(false);
  });

  it('protects a recent permanent signing through his second season but ignores a loan or different owner', () => {
    const career = open();
    const target = newSigning(career);
    expect(target.worldRosterKey).toBeTruthy();
    const season = career.season + 1;
    const next = { ...career, season, incomingBids: [] };
    const log = next.transferLog!;
    expect(recentPermanentMove(log, season, target)).toBe(true);
    expect(recentPermanentMove(log, season + 1, target)).toBe(false);
    expect(recentPermanentMove(log.map(t => ({ ...t, loan: true })), season, target)).toBe(false);
    expect(recentPermanentMove(log, season, { ...target, club: 'Other' })).toBe(false);
    const noHistory = { ...next, transferLog: [] };
    const club = buyerPool(noHistory).find(c => aiRecruitmentReason(noHistory, target, c, 20))!;
    expect(club).toBeDefined();
    expect(aiRecruitmentReason(next, target, club, 20)).toBeNull();
    expect(aiRecruitmentReason(noHistory, target, club, 20)).toBeTruthy();
    expect(aiRecruitmentReason({ ...next, season: season + 1 }, target, club, 20)).toBeTruthy();
  });

  it('counts completed purchases and live reservations, without charging last season twice', () => {
    const state = { ...open(), transferLog: [], incomingBids: [] };
    const player = { name: 'Fixture', club: 'Everton', position: 'CB' as const, price: 12, rating: 91, age: 25 };
    const buyer = eraClubDefFor('Real Madrid', state.eraId, state);
    const paid = { from: 'Other', to: buyer.name, fee: buyer.budget - 20, name: 'Another player', season: state.season, week: 1 };
    const reserved = { club: 'Other', rival: buyer.name, playerId: 'held', playerName: 'Another', status: 'open' as const, offer: 9 };
    expect(aiRecruitmentReason({ ...state, transferLog: [paid] }, player, buyer, 20)).toBeTruthy();
    expect(aiRecruitmentReason({ ...state, transferLog: [paid] }, player, buyer, 21)).toBeNull();
    expect(aiRecruitmentReason({ ...state, transferLog: [paid], incomingBids: [reserved] }, player, buyer, 12)).toBeNull();
    expect(aiRecruitmentReason({ ...state, transferLog: [paid], season: 2 }, player, buyer, 21)).toBeTruthy();
    expect(aiRecruitmentReason(state, player, buyer, NaN)).toBeNull();
  });

  it('refuses a direct approach to a primary rival and filters the same club out of the finder', () => {
    const career = open('Barcelona');
    const player = career.squad.find(p => !p.onLoan && p.position !== 'GK')!;
    player.value = 20;
    delete player.releaseClause;
    const state = setTransferStatus({ ...career, incomingBids: [], transferLog: [] }, player.id, 'listed');
    const quote = findSaleBuyers(state, player.id, 'value')!;
    expect(quote.unsuitable).toBeGreaterThan(0);
    expect(quote.buyers.some(b => b.club === 'Real Madrid')).toBe(false);
    expect(approachSaleBuyer(state, player.id, 'Real Madrid', 'value', quote.fee)).toBeNull();
    const existing = { ...state, marketFit: undefined };
    expect(approachSaleBuyer(existing, player.id, 'Real Madrid', 'value', quote.fee)).not.toBeNull();
  });

  it('does not silently transfer the player to a forbidden bidder when a restored negotiation ends', () => {
    const career = open('Everton');
    const target = buildMarket(career).find(p => p.club === 'Barcelona' && p.price < 75 && p.age > 23)!;
    const talking = startNegotiation({ ...career, budget: 500 }, target)!;
    const terms = { ...talking, negotiation: { ...talking.negotiation!, rivalBidder: 'Real Madrid', rivalOffer: 100 } };
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const away = walkAway(terms);
    expect(away.negotiation).toBeNull();
    expect(away.transferLog).toEqual(terms.transferLog);
    expect(away.worldRoster).toEqual(terms.worldRoster);
  });
});
