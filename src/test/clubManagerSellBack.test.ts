import { describe, expect, it } from 'vitest';
import { beginLeagueCoachSeason, buybackOptionsOf, exerciseSellBack, loadCareer, makeOffer, marketForScreen,
  offerTerms, offerTermsWithSellBack, sellBackOptionsOf, sellBackQuote, startCareer, startNegotiation, trimCareer,
  type CareerState } from '@/lib/clubManager';
import { paidBySellBack, readSellBacks, sellBackBalance, sellBackPrices } from '@/lib/clubManagerSellBack';
import { keyedRng } from '@/lib/keyedRng';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';

function fixture() {
  const original = Math.random;
  Math.random = keyedRng('Sell-back 2026 | Arsenal');
  try {
    const start = beginLeagueCoachSeason(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, {
      latestRosters: true, marketFit: true, playerDestinations: 1, inSeasonRatings: true, worldRatingTiming: true,
      exactSaleBalance: 1, exactTransferCosts: 1,
    }));
    const p = marketForScreen(start).find(row => row.name === 'Keane Lewis-Potter' && row.club === 'Brentford')!;
    const first = startNegotiation(start, p)!;
    const state = makeOffer(first, first.negotiation!.theirAsk)!;
    return { state, terms: state.negotiation!.terms!.want, quote: sellBackQuote(state)! };
  } finally { Math.random = original; }
}
const reload = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;

describe('a cash purchase with a sell-back', () => {
  it('rounds the premium and price once, keeps the price below the fee and rejects invalid amounts', () => {
    expect(sellBackPrices(21.4)).toEqual({ baseFee: 21.4, premium: 1.1, fee: 22.5, price: 15 });
    for (const fee of [-1, 0, 0.9, 1.03, NaN, Infinity]) expect(sellBackPrices(fee)).toBeNull();
    for (const fee of [1, 3, 7.5, 10.4, 15, 26.7, 90.8, 101.3, 220]) {
      const q = sellBackPrices(fee)!;
      expect(q.price).toBeLessThan(fee);
      expect(q.fee).toBeGreaterThan(fee);
    }
  });

  it('keeps the ordinary deal unchanged and charges for protection only after agreement', () => {
    const { state, terms, quote } = fixture();
    const initial = JSON.stringify(state);
    const ordinary = reload(offerTerms(state, terms)!);
    expect(ordinary.sellBacks).toBeUndefined();
    const signed = reload(offerTermsWithSellBack(state, terms, quote.key)!);
    const [row] = signed.sellBacks!;
    expect(row).toMatchObject({ buyer: 'Arsenal', seller: 'Brentford', price: quote.price, fee: quote.fee });
    expect(signed.budget).toBeCloseTo(ordinary.budget - quote.premium, 8);
    expect(signed.budget).toBeCloseTo(state.budget - quote.fee - terms.bonus, 8);
    expect(signed.seasonSignings.at(-1)).toMatchObject({ fee: row.fee, bonus: row.bonus });
    expect(worldRosterOwner(signed, row.worldKey)).toBe(row.buyer);
    expect(sellBackOptionsOf(signed)[0].status).toBe('waiting');
    expect(buybackOptionsOf(signed)).toEqual([]);
    expect(exerciseSellBack(signed, row.id)).toBeNull();
    expect(offerTermsWithSellBack(signed, terms, quote.key)).toBeNull();
    expect(JSON.stringify(state)).toBe(initial);
  });

  it('does not offer a second clause on a swap, instalment, buyback or old career', () => {
    const { state, terms, quote } = fixture();
    const neg = state.negotiation!;
    for (const changed of [
      { ...state, negotiation: { ...neg, agreedExtras: { swapId: 'p-a' } } },
      { ...state, negotiation: { ...neg, agreedExtras: { addOn: 2, guaranteedNextSummer: true as const } } },
      { ...state, negotiation: { ...neg, buybackId: 'another' } },
      { ...state, playerDestinations: undefined }, { ...state, sacked: true },
      { ...state, transferWindow: null },
    ]) {
      expect(sellBackQuote(changed)).toBeNull();
      expect(offerTermsWithSellBack(changed, terms, quote.key)).toBeNull();
    }
  });

  it('checks the current quote and the combined budget down to a penny', () => {
    const { state, terms, quote } = fixture();
    const total = Math.round((quote.fee + terms.bonus) * 10) / 10;
    expect(offerTermsWithSellBack({ ...state, week: state.week + 1 }, terms, quote.key)).toBeNull();
    expect(offerTermsWithSellBack(state, terms, quote.key + ' ')).toBeNull();
    expect(offerTermsWithSellBack({ ...state, budget: total - 1e-8 }, terms, quote.key)).toBeNull();
    expect(offerTermsWithSellBack({ ...state, budget: total }, terms, quote.key)?.budget).toBe(0);
    const failed = offerTermsWithSellBack(state, { ...terms, wage: 1, bonus: 0 }, quote.key)!;
    expect(failed.sellBacks).toBeUndefined();
    expect(failed.budget).toBe(state.budget);
    expect(failed.negotiation!.agreedFee).toBe(quote.baseFee);
    expect(failed.squad).toEqual(state.squad);
  });

  it('separates one payment from the transfer feed, even when the feed fills up', () => {
    const { state, terms, quote } = fixture();
    const signed = reload(offerTermsWithSellBack(state, terms, quote.key)!);
    const [row] = signed.sellBacks!;
    const line = signed.transferLog!.at(-1)!;
    expect(paidBySellBack([row], line)).toBe(true);
    expect(paidBySellBack([row], { ...line, fee: line.fee + 1 })).toBe(false);
    expect(paidBySellBack([row], { ...line, name: 'A different player' })).toBe(false);
    const later = { ...signed, transferLog: [] };
    expect(sellBackBalance(later, row.seller, 50)).toBeCloseTo(50 + row.fee, 8);
    expect(sellBackBalance(later, row.buyer, 50)).toBeCloseTo(50 - row.fee - row.bonus, 8);
    expect(sellBackBalance({ ...later, season: 2 }, row.buyer, 50)).toBe(50);
    expect(sellBackBalance({ ...later, season: 2 }, row.seller, 50)).toBe(50);
  });

  it('rejects duplicate, edited and premature receipts without touching the save', () => {
    const { state, terms, quote } = fixture();
    const signed = reload(offerTermsWithSellBack(state, terms, quote.key)!);
    const [row] = signed.sellBacks!;
    const original = JSON.stringify(signed);
    expect(readSellBacks({ ...signed, sellBacks: [row, row] })).toBeNull();
    for (const patch of [{ name: 'Other' }, { buyer: 'Liverpool' }, { seller: row.buyer }, { worldKey: 'x' },
      { season: 2 }, { price: 0 }, { fee: 1 }, { bonus: 1.05 }, { id: 'x' }, { outcome: 'exercised' as const }]) {
      const bad = { ...signed, sellBacks: [{ ...row, ...patch }] };
      expect(readSellBacks(bad)).toBeNull();
      expect(sellBackOptionsOf(bad)).toEqual([]);
      expect(exerciseSellBack(bad, row.id)).toBeNull();
      expect(sellBackBalance(bad, row.seller, 30)).toBe(30);
    }
    expect(JSON.stringify(signed)).toBe(original);
  });
});
