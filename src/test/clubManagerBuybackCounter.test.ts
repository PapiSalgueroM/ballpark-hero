import { describe, expect, it } from 'vitest';
import {
  acceptBid, beginLeagueCoachSeason, buybackOptionsOf, buybackSaleTerms, loadCareer, startCareer,
} from '@/lib/clubManager';
import {
  buybackRange, counterBuyback, priceBuyback, readBuybackOptions, saleProceeds, type BuybackCounter,
} from '@/lib/clubManagerBuybacks';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';

function villa() {
  const original = Math.random;
  let seed = 2;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    return beginLeagueCoachSeason(startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, {
      championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
      worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true, exactSaleBalance: 1, exactTransferCosts: 1,
    }));
  } finally { Math.random = original; }
}

const id = 'p-ibrahim-mbaye';
const proposal: BuybackCounter = {
  kind: 'buyback', originalBid: 12.7, buyer: 'Manchester City', saleSeason: 1, price: 12.7, summers: 2,
};

describe('Club Manager buyback negotiations', () => {
  it.each([0, 20, 35])('keeps revised fees ordered after a %i percent sell-on', pct => {
    for (const bid of [1.2, 5, 12.7, 13.8, 20.5, 75]) {
      const { min, max } = buybackRange(bid);
      const fixed = priceBuyback(bid, pct, 4)!;
      expect(counterBuyback(bid, pct, 4, fixed.price, 1)).toEqual(fixed);
      let previous = 0;
      for (let n = Math.round(min * 10); n <= Math.round(max * 10); n++) {
        const first = counterBuyback(bid, pct, 4, n / 10, 1)!;
        const later = counterBuyback(bid, pct, 4, n / 10, 2)!;
        expect(first.netSaleFee).toBeGreaterThanOrEqual(previous);
        expect(first.netSaleFee).toBeLessThan(saleProceeds(bid, pct).netFee);
        expect(first.grossSaleFee).toBeLessThan(n / 10);
        expect(later.grossSaleFee).toBeLessThanOrEqual(first.grossSaleFee);
        expect(later.netSaleFee).toBeLessThanOrEqual(first.netSaleFee);
        expect(later.availableSeason).toBe(6);
        previous = first.netSaleFee;
      }
    }
  });

  it.each([1, 2] as const)('only forecasts a fee in the agreed summer, delay %i', summers => {
    const career = villa();
    const before = JSON.stringify(career);
    const choice = { ...proposal, summers };
    const quote = buybackSaleTerms(career, id, choice)!;
    expect(quote).toEqual({ availableSeason: 1 + summers, price: 12.7,
      grossSaleFee: summers === 1 ? 8.9 : 8.3, netSaleFee: summers === 1 ? 8.9 : 8.3 });
    const sold = loadCareer(JSON.stringify(acceptBid(career, id, choice)))!;
    const noOption = { ...sold };
    delete noOption.buybackOptions;
    const baseline = summerFinanceQuote(noOption, 6)!;
    expect(summerFinanceQuote(sold, 6)).toEqual({ ...baseline, nextSummerBuybacks: summers === 1 ? 12.7 : 0 });
    expect(buybackOptionsOf(sold)[0]).toMatchObject({ version: 2, status: 'waiting', ...quote });
    expect(JSON.stringify(career)).toBe(before);
    expect(acceptBid(sold, id, choice)).toBeNull();
  });

  it('leaves version one intact and refuses a duplicate right across formats', () => {
    const career = villa();
    const legacy = acceptBid(career, id, 'buyback')!;
    const [original] = legacy.buybackOptions!;
    expect(original.version).toBe(1);
    expect(loadCareer(JSON.stringify(legacy))!.buybackOptions).toEqual([original]);
    const another = acceptBid(career, id, { ...proposal, summers: 1 })!.buybackOptions![0];
    expect(readBuybackOptions({ ...legacy, buybackOptions: [original, another] })).toBeNull();
    expect(acceptBid({ ...career, buybackOptions: [original] }, id, { ...proposal, summers: 1 })).toBeNull();
    expect(acceptBid({ ...career, buybackOptions: [another] }, id, 'buyback')).toBeNull();
  });
});
