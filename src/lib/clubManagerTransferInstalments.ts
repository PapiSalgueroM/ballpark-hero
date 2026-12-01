import type { CareerState, CMPlayer } from './clubManager';

type PaymentDate = { season: number; week: number };
export interface TransferInstalment {
  version: 1;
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

function readable(row: TransferInstalment | null): row is TransferInstalment {
  if (!row || row.version !== 1 || !Object.keys(row).every(key => keys.has(key))
    || ![row.id, row.buyer, row.seller, row.player, row.playerId].every(named) || row.buyer === row.seller
    || (row.worldKey !== undefined && !named(row.worldKey)) || (row.generated !== undefined && row.generated !== true)
    || !validDate(row.signed) || !validDate(row.due) || row.due.season !== row.signed.season + 1 || row.due.week !== 0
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
  for (const row of rows) {
    if (!readable(row) || seen.has(row.id)) return false;
    seen.add(row.id);
  }
  return true;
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

export function addTransferInstalment(career: CareerState, player: CMPlayer, seller: string, amount: number): boolean {
  if (!transferInstalmentTerms(amount) || !canBookTransferInstalment(career)
    || !validDate(career) || ![career.clubName, seller, player.name, player.id].every(named) || seller === career.clubName) return false;
  const rows = career.transferInstalments ?? [];
  const id = JSON.stringify([career.clubName, seller, career.season, career.week, player.id, rows.length]);
  if (rows.some(row => row.id === id)) return false;
  career.transferInstalments = [...rows, {
    version: 1, id, buyer: career.clubName, seller, player: player.name, playerId: player.id,
    ...(player.worldRosterKey ? {worldKey: player.worldRosterKey} : {}), ...(player.generated ? {generated: true as const} : {}),
    amount, paid: 0, signed: {season: career.season, week: career.week}, due: {season: career.season + 1, week: 0}, payments: [],
  }];
  return true;
}

/** Cash and unpaid balance are integer hundredths of a million. */
export function payableInstalmentCents(cash: number, unpaid: number): number {
  return Math.min(Math.max(0, cash - 500), unpaid);
}

/** Only a managed buyer has an actual transfer budget. Earlier guarantees are paid first, preserving £5m. */
export function settleTransferInstalments(career: CareerState, date: PaymentDate): void {
  const rows = rowsOf(career);
  if (!rows.length || !validDate(date) || !Number.isSafeInteger(cents(career.budget))) return;
  let cash = cents(career.budget);
  if (cash <= 500) return;
  const due = rows.filter(row => row.buyer === career.clubName && row.paid < row.amount && dateOrder(date, row.due) >= 0)
    .sort((a, b) => dateOrder(a.due, b.due) || dateOrder(a.signed, b.signed));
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
    career.budget = cash / 100;
    career.transferInstalments = rows.map(row => changed.get(row.id) ?? row);
  }
}
