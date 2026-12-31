// @vitest-environment node
import { afterEach, beforeAll, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  acceptBid, approachSaleBuyer, buybackSaleTerms, compareSaleTerms, engineRegistrations, findSaleBuyers,
  generateIncomingBids, incomingBidRegistrationRefusal, loadCareer, rejectBid, restoreEngineRegistrations,
  loanOutFee, loanOutPlayer, recallLoanedPlayer,
  setTransferStatus, startCareer, wageBill, worldRosterFor, type CareerState, type CMPlayer, type IncomingBid,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { agreeLoanPlan, loanPlanPreview, loanPlanUnavailableReason } from '@/lib/clubManagerLoanPlan';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
const before = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  Math.random = random;
  restoreEngineRegistrations(before);
});

function open(era = 'era2010') {
  Math.random = keyedRng('slots|' + era);
  const career = startCareer('Everton', era, undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  expect(career.buyerSquadLimit).toBe(1);
  const [first, second] = career.squad.filter(p => !career.xiIds.includes(p.id) && p.position !== 'GK' && !p.onLoan);
  const listed = setTransferStatus(setTransferStatus(career, first.id, 'listed'), second.id, 'listed');
  return { state: { ...listed, incomingBids: [] as IncomingBid[] }, first, second };
}

const offer = (p: CMPlayer, club: string): IncomingBid =>
  ({ playerId: p.id, playerName: p.name, club, offer: 1.3, status: 'open', fromListing: true, listedSale: true });
const reload = (s: CareerState) => loadCareer(JSON.stringify(s))!;
const available = (s: CareerState, player: CMPlayer) => findSaleBuyers(s, player.id, 'quick')!.buyers.map(b => b.club);

it('keeps historical players, excludes full buyers and explains a stale bid without settling it', () => {
  const { state, first } = open();
  const quote = findSaleBuyers(state, first.id, 'quick')!;
  expect(quote.noSlot).toBeGreaterThanOrEqual(2);
  for (const [club, count] of [['Arsenal', 33], ['Manchester United', 30]] as const) {
    expect(worldRosterFor(state, club)).toHaveLength(count);
    expect(available(state, first)).not.toContain(club);
    expect(compareSaleTerms(state, first.id, club)).toEqual([]);
    expect(approachSaleBuyer(state, first.id, club, 'quick', quote.fee)).toBeNull();
    const bid = offer(first, club);
    const held = reload({ ...state, incomingBids: [bid] });
    const original = JSON.stringify(held);
    expect(incomingBidRegistrationRefusal(held, bid, first)).toContain('full squad');
    expect(acceptBid(held, first.id)).toBeNull();
    expect(buybackSaleTerms(held, first.id)).toBeNull();
    expect(acceptBid(held, first.id, 'buyback')).toBeNull();
    expect(JSON.stringify(held)).toBe(original);
    const dismissed = rejectBid(held, first.id);
    expect(dismissed.incomingBids).toHaveLength(0);
    expect(dismissed.squad).toEqual(held.squad);
    expect(dismissed.budget).toBe(held.budget);
    const clause = { ...held, incomingBids: [{ ...bid, clauseMet: true }] };
    expect(rejectBid(clause, first.id)).toBe(clause);
    expect(worldRosterFor(held, club)).toHaveLength(count);
  }
});

it('reserves the last place on both sides of a bidding war and releases it after a rejection', () => {
  const { state, first, second } = open('era2005');
  const club = 'Hertha BSC';
  expect(worldRosterFor(state, club)).toHaveLength(29);
  expect(available(state, second)).toContain(club);
  for (const bid of [offer(first, club), { ...offer(first, 'Barcelona'), rival: club }]) {
    const pending = reload({ ...state, incomingBids: [{ ...bid, status: 'improved' }] });
    expect(available(pending, second)).not.toContain(club);
    expect(available(rejectBid(pending, first.id), second)).toContain(club);
  }
});

it('registers the thirtieth player once and refuses a later deal without changing either club', () => {
  const { state, first, second } = open('era2005');
  const club = 'Hertha BSC';
  const ready = reload({ ...state, incomingBids: [offer(first, club)] });
  const sold = reload(acceptBid(ready, first.id)!);
  const buyers = worldRosterFor(sold, club);
  expect(buyers).toHaveLength(30);
  expect(buyers.filter(p => p.n === first.name)).toHaveLength(1);
  expect(worldRosterOwner(sold, buyers.find(p => p.n === first.name)!.worldRosterKey!)).toBe(club);
  expect(sold.budget).toBeCloseTo(ready.budget + 1.3, 6);
  expect(wageBill(sold)).toBe(wageBill(ready) - first.wage!);
  expect(acceptBid(sold, first.id)).toBeNull();
  expect(available(sold, second)).not.toContain(club);
  const late = { ...sold, incomingBids: [offer(second, club)] };
  const original = JSON.stringify(late);
  expect(acceptBid(late, second.id)).toBeNull();
  expect(JSON.stringify(late)).toBe(original);
});

it('filters weekly listings and release clauses, including rival offers, without rerolling on reload', () => {
  const { state } = open();
  const ready = { ...state, squad: state.squad.map(p => ({ ...p, transferStatus: 'listed' as const, releaseClause: 0.2 })) };
  let clauses = 0, regular = 0;
  for (let seed = 0; seed < 8; seed++) {
    const opening = reload(ready);
    Math.random = keyedRng('full-' + seed);
    generateIncomingBids(opening, seed % 2 === 1);
    expect(reload(opening).incomingBids).toEqual(opening.incomingBids);
    for (const bid of opening.incomingBids) {
      for (const club of [bid.club, bid.rival]) {
        if (club) expect(worldRosterFor(opening, club).length).toBeLessThan(30);
      }
      if (bid.clauseMet) clauses++;
      else regular++;
    }
  }
  expect(clauses).toBeGreaterThan(0);
  expect(regular).toBeGreaterThan(0);
});

it('retains a previous edition and refuses an unknown version, bad fee, stale player or stale ownership', () => {
  const { state, first } = open();
  const old = reload({ ...state, buyerSquadLimit: undefined });
  expect(old.buyerSquadLimit).toBeUndefined();
  expect(available(old, first)).toContain('Arsenal');
  for (const invalid of [0, '1', 2, null]) {
    expect(loadCareer(JSON.stringify({ ...state, buyerSquadLimit: invalid }))).toBeNull();
  }
  const bid = offer(first, 'Chelsea');
  const invalid = { ...first, worldRosterKey: 'missing' };
  for (const row of [{ ...bid, playerName: 'Someone else' }, { ...bid, offer: -1 }, { ...bid, offer: NaN }]) {
    expect(acceptBid({ ...state, incomingBids: [row] }, first.id)).toBeNull();
  }
  expect(acceptBid({ ...state, squad: state.squad.map(p => p.id === first.id ? invalid : p), incomingBids: [bid] }, first.id)).toBeNull();
});

const loanOffer = (p: CMPlayer, club: string): IncomingBid =>
  ({ playerId: p.id, playerName: p.name, club, offer: loanOutFee(p), status: 'open', loan: true, fromListing: true });

it('honours whichever offer fills the last place first and unlocks a buyback sale after recall', () => {
  const { state, first, second } = open('era2005');
  const club = 'Hertha BSC';
  const bid = loanOffer(second, club);
  const ready = reload({ ...state, incomingBids: [offer(first, club), bid] });
  const preview = loanPlanPreview(ready, second.id, club, 'bid')!;
  expect(preview).toBeTruthy();
  for (const choice of [undefined, 'buyback'] as const) {
    const sold = reload(acceptBid(ready, first.id, choice)!);
    expect(worldRosterFor(sold, club)).toHaveLength(30);
    const before = JSON.stringify(sold);
    expect(incomingBidRegistrationRefusal(sold, bid, second)).toContain('full squad');
    expect(loanPlanUnavailableReason(sold, second.id, club, 'bid')).toContain('full squad');
    expect(loanPlanPreview(sold, second.id, club, 'bid')).toBeNull();
    expect(agreeLoanPlan(sold, preview)).toBeNull();
    expect(acceptBid(sold, second.id)).toBeNull();
    expect(loanOutPlayer(sold, second.id, club)).toBeNull();
    expect(JSON.stringify(sold)).toBe(before);
    const dismissed = reload(rejectBid(sold, second.id));
    expect(dismissed.incomingBids).toHaveLength(0);
    expect(dismissed.squad).toEqual(sold.squad);
    expect(dismissed.budget).toBe(sold.budget);
  }
  const loan = reload(agreeLoanPlan(ready, preview)!);
  expect(loan.loanedOut?.filter(l => l.club === club && l.player.id === second.id)).toHaveLength(1);
  expect(loan.budget).toBeCloseTo(ready.budget + bid.offer, 6);
  expect(acceptBid(loan, first.id)).toBeNull();
  expect(buybackSaleTerms(loan, first.id)).toBeNull();
  expect(acceptBid(loan, first.id, 'buyback')).toBeNull();
  const recall = loan.loanedOut!.find(l => l.player.id === second.id)!.recallFee!;
  const back = reload(recallLoanedPlayer(loan, second.id)!);
  expect(back.budget).toBeCloseTo(loan.budget - recall, 6);
  expect(back.squad.filter(p => p.name === second.name)).toHaveLength(1);
  expect(back.loanedOut?.some(l => l.player.id === second.id)).toBe(false);
  expect(recallLoanedPlayer(back, second.id)).toBeNull();
  expect(loanOutPlayer(back, second.id, club)).toBeNull();
  const terms = buybackSaleTerms(back, first.id);
  expect(terms).toBeTruthy();
  const final = reload(acceptBid(back, first.id, 'buyback')!);
  expect(final.buybackOptions).toHaveLength(1);
  expect(worldRosterFor(final, club)).toHaveLength(30);
  expect(worldRosterOwner(final, final.buybackOptions![0].worldKey)).toBe(club);
  expect(acceptBid(final, first.id, 'buyback')).toBeNull();
});

it('counts a pending loan for the buyer finder and a pending sale for the loan planner', () => {
  const { state, first, second } = open('era2005');
  const club = 'Hertha BSC';
  const plan = loanPlanPreview(state, second.id, club, 'straight')!;
  expect(plan).toBeTruthy();
  const loan = reload({ ...state, incomingBids: [loanOffer(second, club)] });
  expect(available(loan, first)).not.toContain(club);
  expect(loanPlanPreview(loan, second.id, club, 'bid')).toBeTruthy();
  expect(acceptBid(loan, second.id)?.loanedOut?.at(-1)?.club).toBe(club);
  const held = reload({ ...state, incomingBids: [{ ...offer(first, club), status: 'improved' }] });
  for (const kind of ['standard', 'straight'] as const) {
    expect(loanPlanPreview(held, second.id, club, kind)).toBeNull();
    expect(loanPlanUnavailableReason(held, second.id, club, kind)).toContain('on hold');
  }
  expect(agreeLoanPlan(held, plan)).toBeNull();
  expect(loanOutPlayer(held, second.id, club)).toBeNull();
  const reopened = reload(rejectBid(held, first.id));
  expect(agreeLoanPlan(reopened, plan)?.loanedOut?.at(-1)?.club).toBe(club);
});

it('skips full loan hosts on weekly offers and direct moves while retaining earlier contract rules', () => {
  const { state, first } = open();
  const club = 'Arsenal';
  expect(worldRosterFor(state, club)).toHaveLength(33);
  expect(loanOutPlayer(state, first.id, club)).toBeNull();
  const legacy = reload({ ...state, buyerSquadLimit: undefined, incomingBids: [loanOffer(first, club)] });
  expect(acceptBid(legacy, first.id)?.loanedOut?.at(-1)?.club).toBe(club);
  const listed = state.squad.filter(p => !state.xiIds.includes(p.id) && !p.onLoan && p.position !== 'GK')
    .reduce((s, p) => setTransferStatus(s, p.id, 'loanListed'), state as CareerState);
  let count = 0;
  for (let seed = 0; seed < 12; seed++) {
    const t = reload(listed);
    Math.random = keyedRng('loans|' + seed);
    generateIncomingBids(t);
    const offers = t.incomingBids!;
    for (const b of offers.filter(b => b.loan)) {
      count++;
      const held = offers.filter(o => o.club === b.club || o.rival === b.club);
      expect(worldRosterFor(t, b.club).length + held.length).toBeLessThanOrEqual(30);
    }
    expect(reload(t).incomingBids).toEqual(offers);
  }
  expect(count).toBeGreaterThan(0);
});
