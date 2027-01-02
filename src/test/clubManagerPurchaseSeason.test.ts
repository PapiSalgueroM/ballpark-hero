import { describe, expect, it } from 'vitest';
import { acceptBid, breakLoan, buyPlayer, exerciseLoanOption, loanIn, joinedThisSeasonRefusal, loadCareer, marketForScreen, startCareer, startNextSeason,
  type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { recordWorldRosterTransfer, snapshotWorldRosterClub, worldRosterView,
  type WorldRosterCareer, type WorldRosterPlayer } from '@/lib/clubManagerWorldRoster';

function player(id: string, age: number): WorldRosterPlayer {
  return { id, name: 'Same Name', position: 'ST', age, rating: 78, fitness: 90, morale: 78, injuryWeeks: 0,
    suspendedMatches: 0, isYouth: false, seasonGoals: 0, seasonAssists: 0, potential: 85, contractYears: 4, wage: 80 };
}

function pair() {
  const one = player('one', 24), two = player('two', 25);
  const start = { saveVersion: 3, clubName: 'Buyer', startYear: 2026, eraId: 'now', season: 1,
    squad: [one, two], budget: 100, goneNames: [], transferLog: [], history: [], pendingSummary: null } as WorldRosterCareer;
  const first = recordWorldRosterTransfer(start, { player: one, from: 'Seller', to: 'Buyer', kind: 'permanent', marketPurchase: true });
  return recordWorldRosterTransfer(first, { player: two, from: 'Other', to: 'Buyer', kind: 'permanent' });
}

const cardFor = (p: WorldRosterPlayer): MarketPlayer => ({
  club: 'Buyer', name: p.name, age: p.age, position: p.position, rating: p.rating, price: 12, worldRosterKey: p.worldRosterKey,
});
const entries = (state: CareerState) => worldRosterView(state)!.records;
const clone = <T,>(state: T): T => JSON.parse(JSON.stringify(state));

describe('season of a permanent purchase', () => {
  it('holds only the exact player and club, even when two players have the same name', () => {
    const s = pair();
    const [one, two] = s.squad.map(cardFor);
    expect(entries(s)).toHaveLength(2);
    expect(joinedThisSeasonRefusal(s, one)).toMatch(/only joined/);
    expect(joinedThisSeasonRefusal(s, two)).toBeNull();
    expect(joinedThisSeasonRefusal(s, { ...one, club: 'Seller' })).toBeNull();
    expect(joinedThisSeasonRefusal(s, { ...one, name: 'Someone Else' })).toBeNull();
    expect(entries(s)[1]).not.toHaveProperty('acquiredSeason');
  });

  it('retains the stamp on retraining and through a packed save, then opens the next summer', () => {
    const s = pair();
    const [p, other] = s.squad;
    const changed = snapshotWorldRosterClub(s, 'Buyer', [{ ...p, position: 'CAM' }]);
    const packed = recordWorldRosterTransfer(changed, { player: other, from: 'Buyer', to: null, kind: 'release' });
    expect(packed.worldRoster!.packedRecords).toBeTruthy();
    const reopened = clone(packed);
    const first = entries(reopened).find(r => r.key === p.worldRosterKey)!;
    expect(first.player.position).toBe('CAM');
    expect(joinedThisSeasonRefusal(reopened, cardFor(p))).toMatch(/only joined/);
    const next = snapshotWorldRosterClub({ ...reopened, season: 2 }, 'Buyer', [{ ...p, age: 25 }]);
    expect(entries(next).find(r => r.key === p.worldRosterKey)!.year).toBe(2027);
    expect(joinedThisSeasonRefusal(next, cardFor(p))).toBeNull();
    expect(joinedThisSeasonRefusal(s, cardFor(p))).toMatch(/only joined/);
  });

  it('clears the earlier purchase when a registration leaves the club', () => {
    const s = pair();
    const p = s.squad[0];
    const sold = recordWorldRosterTransfer(s, { player: p, from: 'Buyer', to: 'Other', kind: 'permanent' });
    const row = entries(sold).find(r => r.key === p.worldRosterKey)!;
    expect(row.owner).toBe('Other');
    expect(row).not.toHaveProperty('acquiredSeason');
    expect(joinedThisSeasonRefusal(sold, cardFor(p))).toBeNull();
    expect(joinedThisSeasonRefusal(sold, { ...cardFor(p), club: 'Other' })).toBeNull();
  });

  it.each([true, false])('only writes the extra field for modern market rules (%s)', marketFit => {
    const original = Math.random;
    Math.random = keyedRng('Sell-back 2026 | Arsenal');
    try {
      const state = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        marketFit ? { marketFit: true, playerDestinations: 1, latestRosters: true } : undefined);
      const p = marketForScreen(state).find(m => m.name === 'Keane Lewis-Potter')!;
      const signed = buyPlayer(state, p)!;
      expect(signed).toBeTruthy();
      const loaded = loadCareer(JSON.stringify(signed))!;
      const row = entries(loaded).find(r => r.player.name === p.name)!;
      if (marketFit) expect(row.acquiredSeason).toBe(1);
      else expect(row).not.toHaveProperty('acquiredSeason');
      expect(row.player).not.toHaveProperty('signedTerms');
      expect(row.player).not.toHaveProperty('acquiredSeason');
      const card = { ...p, worldRosterKey: row.key, club: state.clubName };
      expect(joinedThisSeasonRefusal(loaded, card)).toMatch(/only joined/);
      expect(!!joinedThisSeasonRefusal({ ...loaded, transferLog: [] }, card)).toBe(marketFit);
    } finally { Math.random = original; }
  });

  it.each([true, false])('counts an exercised loan from the purchase season under the applicable rules (%s)', marketFit => {
    const original = Math.random;
    Math.random = keyedRng('Sell-back 2026 | Arsenal');
    try {
      const initial = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        marketFit ? { marketFit: true, playerDestinations: 1, latestRosters: true } : undefined);
      const player = marketForScreen(initial).find(p => p.name === 'Alan Varela')!;
      const borrowed = loanIn(initial, player)!;
      const arrival = borrowed.squad.find(p => p.name === player.name)!;
      expect(arrival.loanOptionFee).toBeGreaterThan(0);
      const returned = breakLoan(borrowed, arrival.id)!;
      expect(returned.squad.some(p => p.name === player.name)).toBe(false);
      const current = { ...borrowed, season: 2 };
      const signed = exerciseLoanOption(current, arrival.id)!;
      expect(exerciseLoanOption(signed, arrival.id)).toBeNull();
      expect(arrival.onLoan).toBe(true);
      const loaded = loadCareer(JSON.stringify(signed))!;
      const row = entries(loaded).find(r => r.player.name === player.name)!;
      expect(row.owner).toBe(initial.clubName);
      if (marketFit) expect(row.acquiredSeason).toBe(2);
      else expect(row).not.toHaveProperty('acquiredSeason');
      const card = { ...player, club: initial.clubName, worldRosterKey: row.key };
      const capped = { ...loaded, transferLog: [] };
      expect(!!joinedThisSeasonRefusal(capped, card)).toBe(marketFit);
      expect(joinedThisSeasonRefusal({ ...capped, season: 3 }, card)).toBeNull();
    } finally { Math.random = original; }
  });

  it.each([true, false])('dates an accepted sale at the buying club under current rules (%s)', marketFit => {
    const original = Math.random;
    Math.random = keyedRng('Sell-back 2026 | Arsenal');
    try {
      const initial = startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        marketFit ? { marketFit: true, playerDestinations: 1, latestRosters: true } : undefined);
      const p = initial.squad.find(player => player.name === 'Bukayo Saka')!;
      const bid = { playerId: p.id, playerName: p.name, club: 'Inter Milan', offer: 65, status: 'open' as const };
      expect(acceptBid({ ...initial, incomingBids: [bid], transferWindow: null }, p.id)).toBeNull();
      const sold = acceptBid({ ...initial, incomingBids: [bid] }, p.id)!;
      expect(acceptBid(sold, p.id)).toBeNull();
      expect(sold.squad.some(player => player.id === p.id)).toBe(false);
      expect(initial.squad).toContain(p);
      const reopened = loadCareer(JSON.stringify(sold))!;
      const row = entries(reopened).find(r => r.player.name === p.name)!;
      expect(row.owner).toBe(bid.club);
      if (marketFit) expect(row.acquiredSeason).toBe(initial.season);
      else expect(row).not.toHaveProperty('acquiredSeason');
      const card = { ...cardFor(row.player), club: bid.club };
      expect(joinedThisSeasonRefusal(reopened, card)).toMatch(/only joined/);
      const capped = { ...reopened, transferLog: [] };
      expect(!!joinedThisSeasonRefusal(capped, card)).toBe(marketFit);
      expect(joinedThisSeasonRefusal({ ...capped, season: initial.season + 1 }, card)).toBeNull();
    } finally { Math.random = original; }
  });

  it('does not date a loan or a deal between two other clubs as my sale', () => {
    const s = pair();
    const p = s.squad[1];
    const move = { player: p, from: 'Buyer', to: 'Other', marketPurchase: true };
    expect(recordWorldRosterTransfer(s, { ...move, kind: 'loan' })).toBe(s);
    const third = recordWorldRosterTransfer({ ...s, clubName: 'Third' }, { ...move, kind: 'permanent' });
    const row = entries(third).find(r => r.key === p.worldRosterKey)!;
    expect(row.owner).toBe('Other');
    expect(row).not.toHaveProperty('acquiredSeason');
    expect(entries(s).find(r => r.key === row.key)!.owner).toBe('Buyer');
  });

  it('does not add empty away cup keys to the original season shape', () => {
    const original = Math.random;
    Math.random = keyedRng('original summer');
    try {
      const c = startCareer('Everton', 'now');
      const season = startNextSeason(c);
      expect(season.season).toBe(2);
      expect(season).not.toHaveProperty('englishAwayCup');
      expect(season).not.toHaveProperty('otherDomesticCup');
    } finally { Math.random = original; }
  });
});
