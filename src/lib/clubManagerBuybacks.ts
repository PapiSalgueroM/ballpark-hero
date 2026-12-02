import type { CareerState } from './clubManager';

export interface BuybackSaleTerms {
  grossSaleFee: number;
  netSaleFee: number;
  price: number;
  availableSeason: number;
}

export interface BuybackOption extends BuybackSaleTerms {
  version: 1;
  id: string;
  worldKey: string;
  playerName: string;
  club: string;
  buyer: string;
  originalBid: number;
  generated?: true;
  outcome?: 'exercised' | 'ended';
}

export type BuybackStatus = 'waiting' | 'available' | 'unavailable' | 'expired' | 'exercised' | 'ended';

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

/** An unreadable set of rights can neither reserve new terms nor fund an existing deal. */
export function readBuybackOptions(career: CareerState): BuybackOption[] | null {
  const rows = career.buybackOptions;
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) return null;
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || row.version !== 1 || ![row.club, row.buyer, row.worldKey, row.playerName].every(value =>
      typeof value === 'string' && value.trim()) || row.club === row.buyer
      || (row.generated !== undefined && row.generated !== true)
      || (row.outcome !== undefined && row.outcome !== 'exercised' && row.outcome !== 'ended')
      || !Number.isSafeInteger(row.availableSeason) || row.id !== buybackId(row.club, row.buyer, row.worldKey, row.availableSeason) || seen.has(row.id)) return null;
    const prices = priceBuyback(row.originalBid, 0, row.availableSeason - 1);
    if (!prices || row.grossSaleFee !== prices.grossSaleFee || row.price !== prices.price
      || !Number.isFinite(row.netSaleFee) || row.netSaleFee < 0 || row.netSaleFee > row.grossSaleFee
      || Math.round(row.netSaleFee * 10) / 10 !== row.netSaleFee) return null;
    seen.add(row.id);
  }
  return rows;
}
