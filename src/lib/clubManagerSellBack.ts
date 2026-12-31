import type { CareerState, TransferNews } from './clubManager';

/** A put held by the buyer. Unlike a buyback the selling club cannot call it.
 * Amounts are in millions. The fee includes the non-refundable premium. */
export interface SellBack {
  version: 1;
  id: string;
  worldKey: string;
  name: string;
  seller: string;
  buyer: string;
  season: number;
  baseFee: number;
  fee: number;
  price: number;
  bonus: number;
  outcome?: 'exercised' | 'ended';
}

export function sellBackPrices(baseFee: number) {
  const units = Math.round(baseFee * 10);
  if (!Number.isSafeInteger(units) || units < 10 || units / 10 !== baseFee) return null;
  const extra = Math.round(units / 20);
  return { baseFee, premium: extra / 10, fee: (units + extra) / 10, price: Math.round(units * 7 / 10) / 10 };
}

export function sellBackId(option: Omit<SellBack, 'id'>) {
  const { worldKey, seller, buyer, name, season, baseFee, bonus } = option;
  return JSON.stringify(['sell-back', worldKey, seller, buyer, name, season, baseFee, bonus]);
}

export function readSellBacks(career: CareerState): SellBack[] | null {
  const rows = career.sellBacks;
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) return null;
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || row.version !== 1 || row.buyer === row.seller ||
      ![row.worldKey, row.name, row.buyer, row.seller].every(x => typeof x === 'string' && x.trim()) ||
      !Number.isSafeInteger(row.season) || row.season < 1 || row.season > career.season ||
      (row.outcome !== undefined && row.outcome !== 'ended' && row.outcome !== 'exercised') ||
      (row.outcome === 'exercised' && row.season >= career.season) ||
      !Number.isFinite(row.bonus) || row.bonus < 0 || Math.round(row.bonus * 10) / 10 !== row.bonus) return null;
    const quote = sellBackPrices(row.baseFee);
    const key = JSON.stringify([row.worldKey, row.season]);
    if (!quote || quote.fee !== row.fee || quote.price !== row.price || row.id !== sellBackId(row) || seen.has(key)) return null;
    seen.add(key);
  }
  return rows;
}

/** These cash movements outlive the capped transfer feed. Apply only on
 * appointment or against an AI club's starting funds, never on save load. */
export function sellBackBalance(state: CareerState, club: string, budget: number, rows = readSellBacks(state)) {
  if (!rows?.length) return budget;
  let delta = 0;
  for (const row of rows) {
    if (row.season === state.season) {
      if (row.seller === club) delta += row.fee;
      if (row.buyer === club) delta -= row.fee + row.bonus;
    } else if (row.season + 1 === state.season && row.outcome === 'exercised') {
      if (row.seller === club) delta -= row.price;
      if (row.buyer === club) delta += row.price;
    }
  }
  return Math.round((budget + delta) * 1e8) / 1e8;
}

export function paidBySellBack(rows: readonly SellBack[], line: TransferNews) {
  if (!line.sellBackId || line.loan) return false;
  const row = rows.find(r => r.id === line.sellBackId);
  return !!row && row.name === line.name && (
    (row.season === line.season && line.from === row.seller && line.to === row.buyer && line.fee === row.fee) ||
    (row.season + 1 === line.season && row.outcome === 'exercised' && line.from === row.buyer &&
      line.to === row.seller && line.fee === row.price));
}
