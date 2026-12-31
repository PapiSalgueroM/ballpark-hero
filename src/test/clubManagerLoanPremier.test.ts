// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  acceptBid, activeLoans, breakLoan, buyPlayer, doorRefusal, engineRegistrations, generateIncomingBids,
  incomingBidRegistrationRefusal, loadCareer, loanHostClubs, loanHostRefusal, loanIn, loanOutPlayer,
  loanOutRefusal, marketForScreen, premierLoanQuota, restoreEngineRegistrations, startCareer, trimCareer,
  type CareerState, type CMPlayer, type IncomingBid,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { loanPlanPreview } from '@/lib/clubManagerLoanPlan';
import { keyedRng } from '@/lib/keyedRng';

const original = engineRegistrations();
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('incoming loan|now|0'); });
afterEach(() => { Math.random = random; restoreEngineRegistrations(original); });

function open(club = 'Everton', era = 'now') {
  return startCareer(club, era, undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
}
function reload(s: CareerState) {
  const loaded = loadCareer(JSON.stringify(trimCareer(s)));
  if (!loaded) throw new Error('Rejected save at ' + s.clubName);
  return loaded;
}
function move(s: CareerState, club: string) {
  const joined = joinClubNow({ ...reload(s), transferLog: [], jobHunt: {
    ...emptyJobHunt(s.season), open: { club, league: 'Premier League', tier: 2,
      season: s.season, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' },
  } });
  expect(joined?.clubName).toBe(club);
  return reload(joined!);
}
function candidate(s: CareerState, parent: string) {
  const card = marketForScreen(s).find(m => m.club === parent && m.position !== 'GK' && !doorRefusal(s, m, 'loan'));
  if (!card) throw new Error('No loan available from ' + parent);
  return card;
}
function borrow(s: CareerState, parent: string) {
  const card = candidate(s, parent);
  const next = reload(loanIn(s, card)!);
  const player = next.squad.find(p => p.loanFrom === parent && p.name === card.name)!;
  return { next, player };
}
function returnPlayer(s: CareerState, parent: string) {
  const { next, player } = borrow(s, parent);
  return reload(breakLoan(next, player.id)!);
}
function bid(p: CMPlayer, club = 'Arsenal'): IncomingBid {
  return { playerId: p.id, playerName: p.name, offer: 1.3, status: 'open', club, fromListing: true, loan: true };
}

it('keeps active and seasonal totals separate, counts Welsh EFL clubs and allows overseas loans', () => {
  const s = open();
  const { next: one } = borrow(s, 'Nottingham Forest');
  const second = marketForScreen(one).find(p => p.club === 'Nottingham Forest' && p.position !== 'GK'
    && doorRefusal(one, p, 'loan')?.includes('already have a player'))!;
  expect(loanIn(one, second)).toBeNull();
  expect(loanIn(one, { ...second, club: 'Sevilla' })).toBeNull();
  const { next: two } = borrow(one, 'Crystal Palace');
  const efl = candidate(s, 'West Ham');
  expect(doorRefusal(two, efl, 'loan')).toContain('two domestic');
  expect(loanIn(two, efl)).toBeNull();
  expect(loanIn(two, { ...efl, club: 'Real Madrid' })).toBeNull();
  const { next: three } = borrow(two, 'Real Madrid');
  expect(activeLoans(three)).toBe(3);
  const quota = premierLoanQuota(three)!;
  expect(quota.total).toBe(2);
  expect(quota.active).toEqual(['Nottingham Forest', 'Crystal Palace']);
  for (const club of ['Swansea City', 'Cardiff City', 'Wrexham']) expect(quota.domestic(club)).toBe(true);
  expect(quota.domestic('Real Madrid')).toBe(false);
});

it('counts an early return against the season and lets the club use that spot again', () => {
  const s = returnPlayer(open(), 'Nottingham Forest');
  const again = borrow(s, 'Nottingham Forest');
  expect(premierLoanQuota(again.next)).toMatchObject({ total: 2, active: ['Nottingham Forest'] });
  let before = reload(breakLoan(again.next, again.player.id)!);
  for (const club of ['Crystal Palace', 'West Ham']) before = returnPlayer(before, club);
  const target = candidate(open(), 'Bournemouth');
  const saved = JSON.stringify(before);
  expect(premierLoanQuota(before)).toMatchObject({ total: 4, active: [] });
  expect(doorRefusal(before, target, 'loan')).toContain('four domestic');
  expect(loanIn(before, target)).toBeNull();
  expect(JSON.stringify(before)).toBe(saved);
  expect(premierLoanQuota(borrow(before, 'Real Madrid').next)?.total).toBe(4);
});

it('keeps legacy limits, ignores modern rules in historical starts and validates rule editions', () => {
  const current = open();
  expect(current.premierLoanRules).toBe(1);
  const legacy = reload({ ...current, premierLoanRules: undefined });
  expect(premierLoanQuota(legacy)).toBeNull();
  const two = borrow(borrow(legacy, 'Nottingham Forest').next, 'Nottingham Forest').next;
  expect(loanIn(two, candidate(current, 'Real Madrid'))).toBeNull();
  expect(reload({ ...current, managerLoanSquads: undefined }).premierLoanRules).toBeUndefined();
  expect(loadCareer(JSON.stringify({ ...current, premierLoanRules: 2 }))).toBeNull();
  const old = reload(open('Everton', 'era2010'));
  expect(old.premierLoanRules).toBeUndefined();
  expect(loadCareer(JSON.stringify({ ...old, premierLoanRules: 1 }))).toBeNull();
  expect(premierLoanQuota(open('Real Madrid'))).toBeNull();
  expect(premierLoanQuota(open('West Ham'))).toBeNull();
  const promoted = reload({ ...current, leagueOverrides: { ...current.leagueOverrides,
    premier: current.leagueClubs.map(c => c === 'Everton' ? 'West Ham' : c) } });
  expect(premierLoanQuota(promoted)).toBeNull();
});

it('reserves the bid, honors it once and checks a stale second bid and direct loan plan', () => {
  const s = open();
  const [a, b] = s.squad.filter(p => p.position !== 'GK' && !loanOutRefusal(s, p.id));
  const held = reload({ ...s, incomingBids: [bid(a)] });
  const host = loanHostClubs(held).find(c => c.name === 'Arsenal')!;
  expect(loanHostRefusal(held, host, b, 0)).toContain('loan offer');
  expect(loanOutPlayer(held, b.id, host.name)).toBeNull();
  expect(loanPlanPreview(held, b.id, host.name, 'standard')).toBeNull();
  expect(loanOutPlayer({ ...held, incomingBids: [] }, b.id, host.name)).toBeTruthy();
  const agreed = reload(acceptBid(held, a.id)!);
  expect(agreed.loanedOut?.find(l => l.player.id === a.id)?.fee).toBe(1.3);
  const stale = { ...agreed, incomingBids: [bid(b)] };
  expect(incomingBidRegistrationRefusal(stale, bid(b), b)).toContain('already have a player');
  expect(acceptBid(stale, b.id)).toBeNull();
  expect(loanOutPlayer(stale, b.id, 'Bournemouth')).toBeTruthy();
});

it('blocks the immediate loan even when the manager follows a permanent sale and the feed is cleared', () => {
  const s = open();
  const a = s.squad.find(p => p.position !== 'GK' && !loanOutRefusal(s, p.id))!;
  const offer: IncomingBid = { ...bid(a), loan: undefined, listedSale: true };
  const sold = acceptBid({ ...s, incomingBids: [offer] }, a.id)!;
  const next = move(sold, 'Arsenal');
  const signed = next.squad.find(p => p.name === a.name)!;
  expect(signed.premierArrival).toEqual({ season: 1, window: 'summer' });
  expect(loanOutPlayer(next, signed.id, 'Bournemouth')).toBeNull();
  expect(loanOutPlayer(next, signed.id, 'West Ham')).toBeTruthy();
  expect(loanOutPlayer(next, signed.id, 'Sevilla')).toBeTruthy();
  expect(loanOutPlayer({ ...next, transferWindow: 'january' }, signed.id, 'Bournemouth')).toBeTruthy();
  const invalid = { ...next, squad: next.squad.map(p => p === signed
    ? { ...p, premierArrival: { season: 2, window: 'summer' } } : p) };
  expect(loadCareer(JSON.stringify(invalid))).toBeNull();
});

it('keeps a keeper loan with the lender across a change of manager and another borrowing club', () => {
  const s = open('Liverpool');
  const keeper = s.squad.find(p => p.position === 'GK' && !loanOutRefusal(s, p.id))!;
  const one = reload(loanOutPlayer(s, keeper.id, 'Aston Villa', undefined, 'straight')!);
  const other = one.squad.find(p => p.position === 'GK' && !loanOutRefusal(one, p.id))!;
  expect(loanOutPlayer(one, other.id, 'Bournemouth')).toBeNull();
  expect(loanOutPlayer(one, other.id, 'West Ham')).toBeTruthy();
  const next = move(one, 'Chelsea');
  const target = marketForScreen(next).find(m => m.club === 'Liverpool' && m.position === 'GK')!;
  expect(doorRefusal(next, target, 'loan')).toContain('keeper');
  expect(loanIn(next, target)).toBeNull();
  expect(loanIn(next, { ...target, position: 'CB' })).toBeNull();
});

it('holds one place per parent for a full round of offers and excludes new signings from domestic loan bids', () => {
  const s = open();
  const card = marketForScreen(s).find(m => m.club === 'Crystal Palace' && m.position !== 'GK' && !doorRefusal(s, m, 'buy'))!;
  const bought = reload(buyPlayer(s, card)!);
  const active = { ...bought, squad: bought.squad.map(p => ({ ...p, transferStatus: 'loanListed' as const })) };
  let offers = 0;
  for (let k = 0; k < 10; k++) {
    generateIncomingBids(active);
    const domestic = active.incomingBids!.filter(b => b.loan && s.leagueClubs.includes(b.club));
    expect(new Set(domestic.map(b => b.club)).size).toBe(domestic.length);
    expect(domestic.filter(b => b.playerName === card.name)).toHaveLength(0);
    offers += domestic.length;
  }
  expect(offers).toBeGreaterThan(0);
});
