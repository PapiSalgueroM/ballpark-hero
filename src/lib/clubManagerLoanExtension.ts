import type { CareerState, CMPlayer, LoanOut, TransferNews } from './clubManager';
import { tickingWeeksDone, tickingWeeksIn } from './worldNights';
import { plainCopy, worldRosterView } from './clubManagerWorldRoster';

/** A playing registration carried between jobs. Keep ownership in the
 * world roster and paid fees through summer, even after the news expires.
 * By default the agreement includes the following season, as in old saves. */
export interface LoanExtension {
  key: string;
  parent: string;
  club: string;
  season: number;
  fee: number;
  wage: number;
  /** Weekly thousands retained by the parent. The player still earns wage. */
  parentWage?: number;
  /** Fractions of chargeable weeks already played at signing and settlement. */
  wageStart?: number;
  wageEnd?: number;
  optionFee?: number;
  /** A summer booking with the purchase price held back until January.
   * Once the summer deadline passes neither club can cancel. */
  januaryPurchase?: { fee: number; locked?: true };
  breakFee: number;
  ended?: true;
  /** A single season booked before changing jobs. */
  currentOnly?: true;
  /** When extending, fee becomes the extension price. Keep the original payment separately. */
  initialFee?: number;
  /** A closed deal leaves the save at the next rollover. */
  settlement?: 'purchase' | 'return' | 'recall';
}

export function activeExtension(state: CareerState, key?: string) {
  return key && state.loanExtensions?.find(row => row.key === key && !row.ended &&
    (row.season === state.season || !row.currentOnly && row.season + 1 === state.season)) || undefined;
}

// Charge only the amount that changes hands. A move between jobs must
// neither change a contract nor give both clubs the same saving.
export function loanWageAdjustment(state: CareerState): number {
  let total = 0;
  for (const row of state.loanExtensions ?? []) {
    if (!row.parentWage || row.ended || (row.season !== state.season &&
      (row.currentOnly || row.season + 1 !== state.season))) continue;
    if (row.parent === state.clubName) total += row.parentWage;
    if (row.club === state.clubName) total -= row.parentWage;
  }
  return total;
}

/** The parent asks for its contribution up front plus 10%, rounded up
 * to a transfer fee step. Weekly wages are in thousands, fees in millions. */
export function sharedLoanFee(base: number, parentWage: number, weeks: number) {
  const extraTenths = Math.ceil(11 * parentWage * weeks / 1000);
  return (Math.round(base * 10) + extraTenths) / 10;
}

// An appointment maps the share of the season played across calendars.
// Count payroll weeks on the same clock. Extra midweek nights cost no wages.
export function loanPayPoint(state: CareerState) {
  return tickingWeeksDone(state.calendar, state.week) / Math.max(1, tickingWeeksIn(state.calendar));
}

/** The incoming manager's earlier fixtures were replayed with today's
 * squad. For split loans, replace just those players' wage charges with
 * the amounts owed in each interval. Do not touch cash or player wages. */
export function reconcileLoanPayroll(state: CareerState): CareerState {
  const books = state.books;
  if (!books?.season.weeks || !state.loanExtensions?.length) return state;
  const charged = books.season.weeks;
  const weeks = tickingWeeksIn(state.calendar);
  const cutoff = (point: number) => Math.min(charged, Math.round(weeks * point));
  let delta = 0;
  for (const row of state.loanExtensions) {
    if (row.wageStart === undefined ||
        (row.club !== state.clubName && row.parent !== state.clubName)) continue;
    const parent = state.clubName === row.parent;
    const start = row.season === state.season ? cutoff(row.wageStart) : 0;
    const end = row.wageEnd === undefined ? charged : Math.max(start, cutoff(row.wageEnd));
    const before = parent ? row.wage : 0;
    const share = row.parentWage ?? 0;
    const during = parent ? share : row.wage - share;
    // A purchase can set a new permanent salary. A release or recall
    // instead restores the original contract to the parent.
    const replayed = row.ended ? state.squad.find(p => p.worldRosterKey === row.key)?.wage ?? 0 : during;
    delta += start * (before - replayed) + (end - start) * (during - replayed);
  }
  if (!delta) return state;
  const playerWages = (Math.round(books.season.playerWages * 1000) + delta) / 1000;
  return { ...state, books: { ...books, season: { ...books.season, playerWages } } };
}

export function closeExtension(state: CareerState, key: string | undefined, settlement: NonNullable<LoanExtension['settlement']>): CareerState {
  const active = activeExtension(state, key);
  if (!active) return state;
  const closed: LoanExtension = { ...active, ended: true,
    ...(active.wageStart !== undefined && { wageEnd: loanPayPoint(state) }),
    ...(state.managerLoanSquads === 1 ? { settlement } : {}) };
  return { ...state, loanExtensions: state.loanExtensions!.map(row => row === active ? closed : row),
    // The market memo belongs to this particular set of registrations.
    worldRoster: { ...state.worldRoster! } };
}

export function extensionBalance(state: CareerState, club: string, budget: number) {
  if (!state.loanExtensions) return budget;
  // Only replay payments from this season against the opening balance.
  let delta = 0;
  for (const row of state.loanExtensions) {
    if (club !== row.parent && club !== row.club) continue;
    let paid = row.season === state.season ? row.fee + (row.initialFee ?? 0) : 0;
    if (row.ended) {
      if (row.settlement === 'purchase') paid += row.januaryPurchase?.fee ?? row.optionFee ?? 0;
      if (row.settlement === 'return') paid += row.breakFee;
      if (row.settlement === 'recall') paid -= row.breakFee;
    }
    // Reserved money is unavailable to the buyer, but the parent
    // cannot spend it until permanent registration goes through.
    if (!row.ended && row.januaryPurchase && club === row.club) paid += row.januaryPurchase.fee;
    delta += club === row.parent ? paid : -paid;
  }
  return Math.round((budget + delta) * 1e8) / 1e8;
}

/** Some news can survive a change of job. An offer for another
 * player must not reserve the same money a second time. */
export function loanPaymentRecorded(state: CareerState, line: TransferNews): boolean {
  if (state.managerLoanSquads !== 1 || !state.loanExtensions?.length || line.season !== state.season) return false;
  return state.loanExtensions.some(row => {
    if (row.club !== line.to || row.parent !== line.from) return false;
    const fee = line.loan
      ? row.season === line.season ? (row.currentOnly ? row.fee : row.initialFee) : undefined
      : row.settlement === 'purchase' ? row.januaryPurchase?.fee ?? row.optionFee : undefined;
    return fee === line.fee && worldRosterView(state)?.records.some(r => r.key === row.key && r.player.name === line.name);
  });
}

export function extensionRegistrations(state: CareerState, club: string) {
  return (state.loanExtensions ?? []).flatMap(row => {
    if ((row.parent !== club && row.club !== club) || activeExtension(state, row.key) !== row) return [];
    const record = worldRosterView(state)?.records.find(r => r.key === row.key && r.owner === row.parent && r.status === 'owned');
    return record ? [{ row, player: record.player }] : [];
  });
}

export function extendedLoansOut(state: CareerState, club: string): LoanOut[] {
  return extensionRegistrations(state, club).filter(({ row }) => row.parent === club)
    .map(({ row, player }) => ({ player: { ...plainCopy(player), loanOutSeason: state.season },
      club: row.club, fee: row.fee, season: state.season,
      ...(row.currentOnly ? { recallFee: row.breakFee, optionFee: row.optionFee } : {}) }));
}

export function extendedSquad(state: CareerState, club: string, squad: CMPlayer[], previous?: CMPlayer[]): CMPlayer[] {
  for (const { row, player } of extensionRegistrations(state, club)) {
    squad = squad.filter(p => p.worldRosterKey !== row.key);
    if (row.club !== club) continue;
    const before = previous?.find(p => p.worldRosterKey === row.key && p.onLoan);
    const borrowed: CMPlayer = { ...plainCopy(player), onLoan: true, loanFrom: row.parent, wage: row.wage, contractYears: 1,
      shirtNumber: before?.shirtNumber, loanBreakFee: row.breakFee, loanOptionFee: row.optionFee };
    if (state.managerLoanSquads === 1) {
      // An undisclosed deal with the parent must not wipe the loan term or a later purchase.
      delete borrowed.openingContract;
      delete borrowed.signedTerms;
      delete borrowed.releaseClause;
      delete borrowed.sellOnOwed;
      delete borrowed.relegationTerms;
      delete borrowed.loanOutSeason;
    }
    squad.push(borrowed);
  }
  return squad;
}

export function validExtensions(state: CareerState): boolean {
  const rows = state.loanExtensions;
  if (rows === undefined) return true;
  if (!Array.isArray(rows)) return false;
  const keys = new Set<string>();
  const point = (value?: number) => value !== undefined && Number.isFinite(value) && value >= 0 && value <= 1;
  const money = (value: number) => Number.isFinite(value) && value > 0 && value <= 1e4;
  for (const row of rows) {
    if (!row || typeof row.key !== 'string' || !row.key || keys.has(row.key) ||
        typeof row.parent !== 'string' || !row.parent || typeof row.club !== 'string' || !row.club ||
        row.parent === row.club || !Number.isInteger(row.season) || row.season < 1 ||
        (row.season !== state.season && row.season + 1 !== state.season) ||
        (row.currentOnly !== undefined && (row.currentOnly !== true || row.season !== state.season || state.managerLoanSquads !== 1)) ||
        (!(row.currentOnly && row.fee === 0) && !money(row.fee)) || !money(row.wage) || !money(row.breakFee) ||
        (row.optionFee !== undefined && !money(row.optionFee)) ||
        (row.ended !== undefined && row.ended !== true)) return false;
    const purchase = row.januaryPurchase;
    if (purchase !== undefined && (!purchase || !row.currentOnly || row.optionFee !== undefined ||
        !money(purchase.fee) || Math.round(purchase.fee * 10) / 10 !== purchase.fee ||
        !point(row.wageStart) || (row.ended ? !point(row.wageEnd) : row.wageEnd !== undefined) ||
        !Number.isSafeInteger(row.wage) || row.fee <= 0 ||
        (purchase.locked !== undefined && purchase.locked !== true) ||
        (row.ended ? !row.settlement || !!purchase.locked !== (row.settlement === 'purchase')
          : !purchase.locked && state.transferWindow !== 'summer'))) return false;
    if (!purchase && row.parentWage === undefined && (row.wageStart !== undefined || row.wageEnd !== undefined)) return false;
    if (row.parentWage !== undefined && (state.managerLoanSquads !== 1 ||
        !point(row.wageStart) || (row.ended ? !point(row.wageEnd) : row.wageEnd !== undefined) ||
        !Number.isSafeInteger(row.wage) || !Number.isSafeInteger(row.parentWage) ||
        row.parentWage < 1 || 2 * row.parentWage > row.wage || row.fee <= 0 ||
        (!row.currentOnly && !row.initialFee))) return false;
    if (row.initialFee !== undefined && (row.currentOnly || state.managerLoanSquads !== 1 ||
        (row.initialFee !== 0 && !money(row.initialFee)))) return false;
    if (row.settlement !== undefined && (!row.ended || state.managerLoanSquads !== 1 ||
        !(row.settlement === 'purchase' && (row.optionFee !== undefined || purchase) || row.settlement === 'return' ||
          row.settlement === 'recall' && row.currentOnly))) return false;
    keys.add(row.key);
    if (row.ended) continue;
    const record = worldRosterView(state)?.records.find(r => r.key === row.key);
    if (!record || record.status !== 'owned' || record.owner !== row.parent || record.player.openingReserve) return false;
    const here = state.squad.filter(p => p.worldRosterKey === row.key);
    const away = (state.loanedOut ?? []).filter(l => l.player.worldRosterKey === row.key);
    if (here.length !== Number(state.clubName === row.club) || away.length !== Number(state.clubName === row.parent)) return false;
    if (here.some(p => !p.onLoan || p.loanFrom !== row.parent || p.name !== record.player.name || p.openingLoan ||
        p.loanBreakFee !== row.breakFee || p.loanOptionFee !== row.optionFee || p.wage !== row.wage)) return false;
    if (away.some(l => l.club !== row.club || l.player.onLoan
        || l.recallFee !== (row.currentOnly ? row.breakFee : undefined)
        || l.optionFee !== (row.currentOnly ? row.optionFee : undefined)
        || (row.currentOnly && (l.fee !== row.fee || l.season !== row.season
          || l.player.loanOutSeason !== row.season || l.player.name !== record.player.name)))) return false;
  }
  return true;
}
