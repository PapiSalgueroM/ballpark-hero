import { feePaymentCash } from './clubManagerTransferCash';
import type { CareerState, CMPlayer } from './clubManager';

type PaymentDate = { season: number; week: number };
export interface TransferInstalment {
  version: 1 | 2;
  /** Only version 2 is a pair. Keep both parts together on every save. */
  plan?: string;
  part?: 1 | 2;
  total?: number;
  id: string;
  buyer: string;
  seller: string;
  player: string;
  playerId: string;
  worldKey?: string;
  generated?: true;
  amount: number;
  paid: number;
  signed: PaymentDate;
  due: PaymentDate;
  payments: (PaymentDate & {amount: number})[];
}

const cents = (amount: number) => Math.round(amount * 100);
const dateOrder = (a: PaymentDate, b: PaymentDate) => a.season - b.season || a.week - b.week;
const validDate = (d: PaymentDate | undefined) => !!d && Number.isSafeInteger(d.season) && d.season > 0
  && Number.isSafeInteger(d.week) && d.week >= 0;
const named = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const keys = new Set(['version', 'id', 'buyer', 'seller', 'player', 'playerId', 'worldKey', 'generated', 'amount', 'paid', 'signed', 'due', 'payments']);

export function transferInstalmentTerms(amount: unknown): {amount: number; sellerValue: number} | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 40
    || Math.round(amount * 10) / 10 !== amount) return null;
  return { amount, sellerValue: amount };
}

/** The second payment is part of the guaranteed amount, never an extra fee. */
export function transferInstalmentPlan(amount: unknown, secondSummer?: unknown) {
  const terms = transferInstalmentTerms(amount);
  if (!terms) return null;
  if (secondSummer === undefined) return { ...terms, first: terms.amount, second: 0 };
  const second = transferInstalmentTerms(secondSummer)?.amount;
  if (!second || second >= terms.amount) return null;
  return { ...terms, first: (cents(terms.amount) - cents(second)) / 100, second };
}

const pairKeys = new Set([...keys, 'plan', 'part', 'total']);

function readable(row: TransferInstalment | null): row is TransferInstalment {
  if (!row || (row.version !== 1 && row.version !== 2)) return false;
  const pair = row.version === 2;
  if (pair && (!named(row.plan) || (row.part !== 1 && row.part !== 2) || row.id !== row.plan + ':' + row.part
    || !transferInstalmentTerms(row.total))) return false;
  if (!Object.keys(row).every(key => (pair ? pairKeys : keys).has(key))
    || ![row.id, row.buyer, row.seller, row.player, row.playerId].every(named) || row.buyer === row.seller
    || (row.worldKey !== undefined && !named(row.worldKey)) || (row.generated !== undefined && row.generated !== true)
    || !validDate(row.signed) || !validDate(row.due) || row.due.season !== row.signed.season + (row.part ?? 1) || row.due.week !== 0
    || !transferInstalmentTerms(row.amount) || !Number.isFinite(row.paid) || row.paid < 0 || row.paid > row.amount
    || cents(row.paid) / 100 !== row.paid || !Array.isArray(row.payments)) return false;
  let total = 0;
  for (let index = 0; index < row.payments.length; index++) {
    const pay = row.payments[index];
    if (!validDate(pay) || dateOrder(pay, row.due) < 0 || (index > 0 && dateOrder(pay, row.payments[index - 1]) <= 0)
      || !Number.isFinite(pay.amount) || pay.amount <= 0 || cents(pay.amount) / 100 !== pay.amount) return false;
    total += cents(pay.amount);
  }
  return total === cents(row.paid);
}

/** An unknown, duplicated or inconsistent account remains untouched, including its valid-looking rows. */
export function canBookTransferInstalment(career: CareerState): boolean {
  const rows = career.transferInstalments;
  if (rows === undefined) return true;
  if (!Array.isArray(rows)) return false;
  const seen = new Set<string>();
  const pairs = new Map<string, TransferInstalment>();
  for (const row of rows) {
    if (!readable(row) || seen.has(row.id)) return false;
    seen.add(row.id);
    if (row.version === 2) {
      const sibling = pairs.get(row.plan!);
      if (!sibling) pairs.set(row.plan!, row);
      else {
        if (sibling.part === row.part || sibling.total !== row.total || dateOrder(sibling.signed, row.signed) !== 0
          || cents(sibling.amount) + cents(row.amount) !== cents(row.total!)
          || sibling.buyer !== row.buyer || sibling.seller !== row.seller || sibling.player !== row.player
          || sibling.playerId !== row.playerId || sibling.worldKey !== row.worldKey || sibling.generated !== row.generated) return false;
        pairs.delete(row.plan!);
      }
    }
  }
  return pairs.size === 0;
}

function rowsOf(career: CareerState): TransferInstalment[] {
  return career.transferInstalments && canBookTransferInstalment(career) ? career.transferInstalments : [];
}

export function transferInstalmentDesk(career: CareerState, club = career.clubName) {
  return rowsOf(career).filter(row => row.buyer === club).reverse().map(row => ({ ...row,
    status: row.paid === row.amount ? 'paid' as const : dateOrder(career, row.due) >= 0 ? 'due' as const : 'scheduled' as const,
  }));
}

export function transferInstalmentClubs(career: CareerState): string[] {
  return [...new Set(rowsOf(career).map(row => row.buyer))];
}

export function seasonTransferInstalmentSpend(career: CareerState): number {
  let total = 0;
  for (const row of rowsOf(career)) if (row.buyer === career.clubName) {
    for (const pay of row.payments) if (pay.season === career.season) total += cents(pay.amount);
  }
  return total / 100;
}

/** One payment is both the buyer's expense and the seller's receipt.
 * Joining the seller never books those historic receipts into a new budget. */
export function transferInstalmentReceipts(career: CareerState, seller = career.clubName) {
  const receipts: (PaymentDate & { amount: number; buyer: string; player: string; generated?: true; id: string })[] = [];
  let received = 0, thisSeason = 0, due = 0, scheduled = 0;
  for (const row of rowsOf(career)) {
    if (row.seller !== seller || dateOrder(row.signed, career) > 0) continue;
    let balance = cents(row.amount);
    for (const payment of row.payments) {
      if (dateOrder(payment, career) > 0) continue;
      const units = cents(payment.amount);
      received += units;
      balance -= units;
      if (payment.season === career.season) thisSeason += units;
      receipts.push({ ...payment, buyer: row.buyer, player: row.player, generated: row.generated, id: row.id });
    }
    if (dateOrder(row.due, career) <= 0) due += balance;
    else scheduled += balance;
  }
  receipts.sort((a, b) => dateOrder(b, a));
  return { received: received / 100, thisSeason: thisSeason / 100, due: due / 100, scheduled: scheduled / 100, receipts };
}

export function addTransferInstalment(career: CareerState, player: CMPlayer, seller: string, amount: number, secondSummer?: number): boolean {
  const schedule = transferInstalmentPlan(amount, secondSummer);
  if (!schedule || !canBookTransferInstalment(career)
    || !validDate(career) || ![career.clubName, seller, player.name, player.id].every(named) || seller === career.clubName) return false;
  const rows = career.transferInstalments ?? [];
  const id = JSON.stringify([career.clubName, seller, career.season, career.week, player.id, rows.length]);
  if (rows.some(row => row.id === id)) return false;
  const entry = (part: 1 | 2): TransferInstalment => ({
    ...(schedule.second ? { version: 2 as const, id: id + ':' + part, plan: id, part, total: amount } : { version: 1 as const, id }), buyer: career.clubName, seller, player: player.name, playerId: player.id,
    ...(player.worldRosterKey ? {worldKey: player.worldRosterKey} : {}), ...(player.generated ? {generated: true as const} : {}),
    amount: part === 1 ? schedule.first : schedule.second, paid: 0,
    signed: {season: career.season, week: career.week}, due: {season: career.season + part, week: 0}, payments: [],
  });
  const updated = [...rows, entry(1), ...(schedule.second ? [entry(2)] : [])];
  if (!canBookTransferInstalment({ ...career, transferInstalments: updated })) return false;
  career.transferInstalments = updated;
  return true;
}

/** Cash and unpaid balance are integer hundredths of a million. */
export function payableInstalmentCents(cash: number, unpaid: number): number {
  return Math.min(Math.max(0, cash - 500), unpaid);
}

// The original row order breaks same-week ties. Never sort the saved ledger.
function paymentOrder(rows: TransferInstalment[], buyer: string) {
  return rows.filter(row => row.buyer === buyer && row.paid < row.amount)
    .sort((a, b) => dateOrder(a.due, b.due) || dateOrder(a.signed, b.signed));
}

/** A job offer can show guarantees before a new budget actually exists. */
export function transferPaymentOrder(career: CareerState, buyer = career.clubName, summer = false) {
  if (!canBookTransferInstalment(career) || !validDate(career)) return null;
  const start = summer ? { season: career.season + 1, week: 0 } : career;
  let due = 0, later = 0;
  const rows = paymentOrder(career.transferInstalments ?? [], buyer).map(row => {
    const unpaid = cents(row.amount) - cents(row.paid);
    const order = dateOrder(start, row.due);
    if (order >= 0) due += unpaid;
    else later += unpaid;
    return { id: row.id, seller: row.seller, player: row.player, generated: row.generated,
      season: row.due.season, late: order > 0, balance: unpaid / 100 };
  });
  return { rows, due: due / 100, later: later / 100 };
}

/** Only a managed buyer has an actual transfer budget. Earlier guarantees are paid first, preserving £5m. */
export function settleTransferInstalments(career: CareerState, date: PaymentDate): void {
  const rows = rowsOf(career);
  if (!rows.length || !validDate(date) || !Number.isSafeInteger(cents(career.budget))) return;
  const balance = feePaymentCash(career);
  let cash = balance.units;
  if (cash <= 500) return;
  const due = paymentOrder(rows, career.clubName).filter(row => dateOrder(date, row.due) >= 0);
  const changed = new Map<string, TransferInstalment>();
  for (const row of due) {
    const payment = payableInstalmentCents(cash, cents(row.amount) - cents(row.paid));
    if (payment <= 0) break;
    cash -= payment;
    const payments = [...row.payments];
    const same = payments.findIndex(p => dateOrder(p, date) === 0);
    if (same >= 0) payments[same] = {...date, amount: (cents(payments[same].amount) + payment) / 100};
    else {
      payments.push({...date, amount: payment / 100});
      payments.sort(dateOrder);
    }
    changed.set(row.id, {...row, paid: (cents(row.paid) + payment) / 100, payments});
  }
  if (changed.size) {
    career.budget = balance.remaining(cash);
    career.transferInstalments = rows.map(row => changed.get(row.id) ?? row);
  }
}
