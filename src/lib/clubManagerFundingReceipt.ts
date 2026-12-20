import type { CareerState } from './clubManager';

export type FundingUse = 'transfers' | 'wages';
export interface FundingReceipt {
  club: string;
  season: number;
  week: number;
  use: FundingUse;
  approved: boolean;
  chance: number;
  cost: number;
  /** Transfer money in millions, or extra weekly room in thousands. */
  amount: number;
}

/** Invalid receipts grant no room and cannot be recycled into a fresh request. */
export function fundingReceipt(c: CareerState): FundingReceipt | null {
  const r = c.table?.find(row => row.club === c.clubName)?.funding;
  if (!r || r.club !== c.clubName || r.season !== c.season || !Number.isSafeInteger(r.week)
    || r.week < 0 || r.week > c.week || typeof r.approved !== 'boolean'
    || !Number.isSafeInteger(r.chance) || r.chance < 0 || r.chance > 100
    || ![2, 5].includes(r.cost) || !Number.isFinite(r.amount) || r.amount <= 0
    || (r.use === 'wages' ? !Number.isSafeInteger(r.amount) || r.amount > 500 : r.use !== 'transfers' || r.amount > 50)) return null;
  return r;
}
