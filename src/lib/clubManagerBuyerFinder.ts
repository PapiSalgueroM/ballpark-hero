import type { CMPlayer, CareerState } from './clubManager';
import { keyedRng } from './keyedRng';

export const askingPrices = { quick: 80, value: 100, premium: 115 } as const;
export type AskingPrice = keyof typeof askingPrices;
export interface SaleApproach {
  seller: string;
  season: number;
  window: 'summer' | 'january';
  left: number;
  playerId: string;
  playerName: string;
  buyer: string;
  price: AskingPrice;
  worth: number;
  fee: number;
  result: 'pending' | 'bid' | 'declined' | 'unavailable' | 'other' | 'cancelled';
}

export function askingFee(worth: number, price: AskingPrice): number {
  return Math.max(0.3, Math.round(worth * 10 * askingPrices[price] / 100) / 10);
}

export function readSaleApproach(career: CareerState): SaleApproach | undefined {
  const row = career.saleApproach;
  if (!row || row.seller !== career.clubName || row.season !== career.season
    || (career.transferWindow !== 'summer' && career.transferWindow !== 'january')
    || !Number.isSafeInteger(career.windowWeeksLeft) || (career.windowWeeksLeft ?? 0) < 1
    || row.window !== career.transferWindow || !Number.isSafeInteger(row.left) || row.left < 2
    || ![row.playerId, row.playerName, row.buyer].every(text => typeof text === 'string' && text.trim() && text.length <= 180)
    || row.buyer === row.seller || typeof row.worth !== 'number' || !Number.isSafeInteger(row.worth * 10) || row.worth < 0.3
    || typeof row.price !== 'string' || !Object.prototype.hasOwnProperty.call(askingPrices, row.price)
    || row.fee !== askingFee(row.worth, row.price)
    || !['pending', 'bid', 'declined', 'unavailable', 'other', 'cancelled'].includes(row.result)) return;
  const elapsed = row.left - (career.windowWeeksLeft ?? 0);
  if (elapsed !== 0 && elapsed !== 1) return;
  if (row.result !== 'pending' && row.result !== 'cancelled' && elapsed !== 1) return;
  return row;
}

// Compare with the club's strongest regulars in this position. A blank or
// incomplete projected squad is never treated as a guaranteed opening.
export function buyerInterest(player: CMPlayer, peers: number[], price: AskingPrice) {
  const sorted = peers.filter(Number.isFinite).sort((a, b) => b - a);
  const key = player.position === 'CB' || player.position === 'CM' ? 1 : 0;
  const benchmark = sorted[Math.min(sorted.length - 1, key)] ?? null;
  const gap = benchmark === null ? 0 : player.rating - benchmark;
  const role = benchmark === null ? 'Depth unknown' : gap >= 2 ? 'Likely starter' : gap >= -3 ? 'Rotation' : 'Cover';
  const quality = Math.min(28, Math.max(-25, gap * 3));
  const age = player.age <= 23 ? 8 : player.age >= 33 ? -14 : player.age >= 30 ? -6 : 0;
  const discount = price === 'quick' ? 20 : price === 'premium' ? -18 : 0;
  const chance = Math.min(90, Math.max(5, 46 + quality + age + discount));
  return { benchmark, role, chance, depth: sorted.length };
}

/** The same club has the same appetite at all three prices this week.
 * A different asking price changes the threshold, never the random draw. */
export function buyerWillBid(row: SaleApproach, chance: number, world: number | undefined): boolean {
  return keyedRng(JSON.stringify(['listed-sale', world, row.seller, row.season, row.window, row.left, row.playerId, row.buyer]))() * 100 < chance;
}
