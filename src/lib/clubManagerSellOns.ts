import type { CareerState, CMPlayer } from './clubManager';
import { saleProceeds } from './clubManagerBuybacks';

export type SellOnReceipt = {
  version: 1;
  id: string;
  season: number;
  week: number;
  player: string;
  generated?: true;
  seller: string;
  buyer: string;
  recipient: string;
  via: 'sale' | 'swap' | 'option';
  gross: number;
  exchangeCredit?: number;
  percent: number;
  amount: number;
};

const named = (s: unknown) => typeof s === 'string' && !!s.trim();
const receiptId = (r: SellOnReceipt) =>
  JSON.stringify([r.season, r.week, r.seller, r.buyer, r.recipient, r.player]);
const validPercent = (p: number) => Number.isFinite(p) && p >= 0 && p <= 100;
const validAmount = (a: number) => a > 0 && Number.isSafeInteger(Math.round(a * 1e8)) && Math.round(a * 1e8) / 1e8 === a;

function validReceipt(row: SellOnReceipt, season: number) {
  return row && row.version === 1 && (row.via === 'sale' || row.via === 'swap' || (row.via === 'option' && row.week === 0 && row.season > 1))
    && Number.isSafeInteger(row.season) && row.season > 0 && row.season <= season
    && Number.isSafeInteger(row.week) && row.week >= 0
    && [row.seller, row.recipient, row.buyer, row.player].every(named)
    && row.seller !== row.recipient && row.seller !== row.buyer
    && (row.generated === undefined || row.generated === true)
    && (row.exchangeCredit === undefined || (row.via === 'sale' && validAmount(row.exchangeCredit) && row.exchangeCredit <= row.gross))
    && validAmount(row.gross) && validPercent(row.percent) && validAmount(row.amount)
    && saleProceeds(row.gross, row.percent).cut === row.amount && receiptId(row) === row.id;
}

/** Read the full history or none of it. A partial sum can overstate income after a damaged save. */
export function sellOnHistory(career: CareerState): SellOnReceipt[] | null {
  const rows = career.sellOnReceipts;
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) return null;
  const ids = new Set<string>();
  for (const row of rows) {
    if (!validReceipt(row, career.season) || ids.has(row.id)) return null;
    ids.add(row.id);
  }
  return rows;
}

/** The money belongs to the original club. Taking a job there cannot pay a past fee again. */
export function seasonSellOnIncome(career: CareerState): number {
  return (sellOnHistory(career) ?? []).reduce((total, r) => total
    + (r.recipient === career.clubName && r.season === career.season ? Math.round(r.amount * 10) : 0), 0) / 10;
}

/** Undefined means no payment. Null means the deal cannot safely settle. */
export function sellOnReceipt(career: CareerState, player: CMPlayer, buyer: string, gross: number,
  via: SellOnReceipt['via']): SellOnReceipt | null | undefined {
  const debt = player.sellOnOwed;
  if (debt === undefined) return undefined;
  if (!debt || !named(debt.club) || !validPercent(debt.pct) || (gross !== 0 && !validAmount(gross))) return null;
  const amount = saleProceeds(gross, debt.pct).cut;
  if (amount === 0) return undefined;
  const row: SellOnReceipt = {
    version: 1, id: '', season: career.season, week: career.week,
    player: player.name, ...(player.generated ? { generated: true as const } : {}),
    seller: career.clubName, buyer, recipient: debt.club, via, gross, percent: debt.pct, amount,
  };
  row.id = receiptId(row);
  const history = sellOnHistory(career);
  if (!history || !validReceipt(row, career.season) || history.some(r => r.id === row.id)) return null;
  return row;
}
