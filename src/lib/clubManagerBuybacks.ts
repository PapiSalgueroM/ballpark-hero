import type { CareerState } from './clubManager';

export interface BuybackSaleTerms {
  grossSaleFee: number;
  netSaleFee: number;
  price: number;
  availableSeason: number;
}

export interface BuybackCounter {
  kind: 'buyback';
  buyer: string;
  originalBid: number;
  saleSeason: number;
  summers: 1 | 2;
  price: number;
}

export type BuybackChoice = 'buyback' | BuybackCounter;

interface Right extends BuybackSaleTerms {
  id: string;
  worldKey: string;
  playerName: string;
  club: string;
  buyer: string;
  originalBid: number;
  generated?: true;
  outcome?: 'exercised' | 'ended';
}

// Legacy IDs and stored quotes stay untouched. New agreements also retain
// the inputs needed to verify both the seller's net and the opening date.
export type BuybackOption = Right & (
  | { version: 1 }
  | { version: 2; saleSeason: number; sellOnPct: number }
);

export type BuybackStatus = 'waiting' | 'available' | 'unavailable' | 'expired' | 'exercised' | 'ended';

/** Only the former club's cut leaves the budget on the outgoing side. */
export function seasonExchangeSpend(state: Pick<CareerState, 'seasonSignings'>) {
  return (state.seasonSignings ?? []).reduce((sum, row) => {
    const cut = row.dir === 'out' ? row.exchange?.cut : undefined;
    return cut && Number.isFinite(cut) && cut > 0 ? sum + cut : sum;
  }, 0);
}

export function saleProceeds(gross: number, cutPct: number) {
  const cut = cutPct > 0 ? Math.round(gross * (cutPct / 100) * 10) / 10 : 0;
  return {cut, netFee: Math.round((gross - cut) * 10) / 10};
}

export function priceBuyback(bid: number, cutPct: number, season: number): BuybackSaleTerms | null {
  if (!Number.isSafeInteger(Math.round(bid * 10)) || Math.round(bid * 10) / 10 !== bid || bid <= 0
    || !Number.isFinite(cutPct) || cutPct < 0 || cutPct > 100 || !Number.isSafeInteger(season) || season < 1) return null;
  const grossSaleFee = Math.round(bid * 8) / 10;
  const price = Math.round(bid * 12.5) / 10;
  const netSaleFee = saleProceeds(grossSaleFee, cutPct).netFee;
  if (netSaleFee >= saleProceeds(bid, cutPct).netFee || price <= bid) return null;
  return { grossSaleFee, netSaleFee, price, availableSeason: season + 1 };
}

export const buybackId = (club: string, buyer: string, key: string, season: number) =>
  JSON.stringify([club, buyer, key, season]);

export function buybackRange(bid: number) {
  return { min: bid, max: Math.round(bid * 15) / 10 };
}

/** A buyer offers 40p more today per extra pound on the return fee.
 * Waiting a second summer costs another 5% of the cash bid. Round just
 * once, in £100k units. The original quote remains the midpoint. */
export function counterBuyback(bid: number, cutPct: number, season: number, price: number, summers: 1 | 2): BuybackSaleTerms | null {
  const standard = priceBuyback(bid, cutPct, season);
  if (!standard || (summers !== 1 && summers !== 2) || !Number.isSafeInteger(season + summers)
    || !Number.isFinite(price) || Math.round(price * 10) / 10 !== price) return null;
  const range = buybackRange(bid);
  if (price < range.min || price > range.max) return null;
  const premium = Math.round(price * 10) - Math.round(standard.price * 10);
  const extraYear = summers === 2 ? Math.round(bid * 10) : 0;
  const grossSaleFee = Math.round((Math.round(standard.grossSaleFee * 10) * 20 + premium * 8 - extraYear) / 20) / 10;
  const netSaleFee = saleProceeds(grossSaleFee, cutPct).netFee;
  if (netSaleFee <= 0 || netSaleFee >= saleProceeds(bid, cutPct).netFee || grossSaleFee >= price) return null;
  return {grossSaleFee, netSaleFee, price, availableSeason: season + summers};
}

export function negotiatedBuybackId(baseId: string, saleSeason: number, bid: number, price: number, sellOnPct: number) {
  return JSON.stringify([baseId, saleSeason, bid, price, sellOnPct]);
}

/** An unreadable set of rights can neither reserve new terms nor fund an existing deal. */
export function readBuybackOptions(career: CareerState): BuybackOption[] | null {
  const rows = career.buybackOptions;
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) return null;
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || (row.version !== 1 && row.version !== 2) || ![row.club, row.buyer, row.worldKey, row.playerName].every(value =>
      typeof value === 'string' && value.trim()) || row.club === row.buyer
      || (row.generated !== undefined && row.generated !== true)
      || (row.outcome !== undefined && row.outcome !== 'exercised' && row.outcome !== 'ended')
      || !Number.isSafeInteger(row.availableSeason)) return null;
    const baseId = buybackId(row.club, row.buyer, row.worldKey, row.availableSeason);
    if (seen.has(baseId)) return null;
    seen.add(baseId);
    if (row.version === 2) {
      if (!Number.isSafeInteger(row.saleSeason) || row.saleSeason > career.season) return null;
      const wait = row.availableSeason - row.saleSeason;
      if (wait !== 1 && wait !== 2) return null;
      const check = counterBuyback(row.originalBid, row.sellOnPct, row.saleSeason, row.price, wait);
      if (!check || row.id !== negotiatedBuybackId(baseId, row.saleSeason, row.originalBid, row.price, row.sellOnPct)
        || check.grossSaleFee !== row.grossSaleFee || check.netSaleFee !== row.netSaleFee) return null;
      continue;
    }
    if (row.id !== baseId) return null;
    const prices = priceBuyback(row.originalBid, 0, row.availableSeason - 1);
    if (!prices || row.grossSaleFee !== prices.grossSaleFee || row.price !== prices.price
      || !Number.isFinite(row.netSaleFee) || row.netSaleFee < 0 || row.netSaleFee > row.grossSaleFee
      || Math.round(row.netSaleFee * 10) / 10 !== row.netSaleFee) return null;
  }
  return rows;
}
