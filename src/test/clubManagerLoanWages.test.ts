// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  activeLoans, breakLoan, exerciseLoanOption, loadCareer, loanExtensionOffer, loanFeeOf, loanIn,
  loanWageQuotes, marketForScreen, premierLoanQuota, recallLoanedPlayer, requestLoanExtension,
  startCareer, startNextSeason, trimCareer, wageBill, type CareerState,
} from '@/lib/clubManager';
import { booksOf, tickBooks } from '@/lib/clubManagerFinances';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { tickingWeeksIn } from '@/lib/worldNights';
import { extensionBalance, loanPayPoint, loanWageAdjustment, reconcileLoanPayroll, sharedLoanFee, type LoanExtension } from '@/lib/clubManagerLoanExtension';
import { keyedRng } from '@/lib/keyedRng';

const name = 'Ibrahim Sangaré', parent = 'Nottingham Forest';
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('incoming loan|now|0'); });
afterEach(() => { Math.random = random; });

function reopen(s: CareerState) {
  const loaded = loadCareer(JSON.stringify(trimCareer(s)));
  if (!loaded) throw new Error('Could not restore ' + s.clubName);
  return loaded;
}
function open() {
  const s = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const card = marketForScreen(s).find(p => p.club === parent && p.name === name)!;
  const offers = loanWageQuotes(s, card);
  expect(offers).toHaveLength(2);
  return { s, card, offers, q: offers[1] };
}
function deal() {
  const { s, card, q } = open();
  const next = reopen(loanIn(s, card, true, q.quote)!);
  const p = next.squad.find(p => p.name === name)!;
  return { s, next, q, p };
}
function move(s: CareerState, club: string) {
  Math.random = keyedRng('wage|' + club);
  const current = joinClubNow({ ...reopen(s), transferLog: [], jobHunt: {
    ...emptyJobHunt(s.season), open: { club, league: 'Premier League', tier: 2, week: s.week, season: s.season,
      matchesLeft: 0, roll: 0, status: 'accepted' },
  } });
  expect(current?.clubName).toBe(club);
  return reopen(current!);
}

it('covers the full odd wage with either share, prices once and posts exactly one weekly charge', () => {
  const { s, card, offers } = open();
  const before = JSON.stringify(s);
  expect(offers.map(o => [o.wage, o.parentWage, o.fee])).toEqual([[27, 7, 1.8], [27, 13, 2.1]]);
  for (const q of offers) {
    const signed = reopen(loanIn(s, card, true, q.quote)!);
    expect(wageBill(signed) - wageBill(s)).toBe(27 - q.parentWage);
    expect(signed.budget).toBeCloseTo(s.budget - q.fee, 8);
    expect(extensionBalance(signed, parent, 0)).toBe(q.fee);
    expect(signed.loanExtensions).toHaveLength(1);
    expect(activeLoans(signed)).toBe(1);
    expect(premierLoanQuota(signed)?.total).toBe(1);
    const ledger = booksOf(signed).season.playerWages;
    tickBooks(signed);
    expect(booksOf(signed).season.playerWages - ledger).toBeCloseTo((533 + 27 - q.parentWage) / 1000, 8);
  }
  expect(JSON.stringify(s)).toBe(before);
});

it('does not create a split on default, unpriced or earlier saves', () => {
  const { s, card, q } = open();
  const full = reopen(loanIn(s, card)!);
  expect(full.budget).toBeCloseTo(s.budget - loanFeeOf(card), 8);
  expect(wageBill(full) - wageBill(s)).toBe(27);
  expect(full.loanExtensions).toBeUndefined();
  expect(loanIn(s, card, false, q.quote)).toBeNull();
  const old = reopen({ ...s, managerLoanSquads: undefined, premierLoanRules: undefined });
  expect(loanWageQuotes(old, card)).toEqual([]);
  expect(loanIn(old, card, true, q.quote)).toBeNull();
  expect(wageBill(reopen(loanIn(old, card)!)) - wageBill(old)).toBe(27);
});

it('rechecks seller, amount, date, available money and duplicate requests', () => {
  const { s, card, q } = open();
  const before = JSON.stringify(s);
  for (const quote of ['', q.quote + ' ', q.quote.replace('2.1]', '0]')]) {
    expect(loanIn(s, card, true, quote)).toBeNull();
  }
  const falseCard = { ...card, club: 'Brentford' };
  expect(loanIn(s, falseCard, true, loanWageQuotes(s, falseCard)[0].quote)).toBeNull();
  expect(loanIn({ ...s, week: s.week + 1 }, card, true, q.quote)).toBeNull();
  expect(loanIn({ ...s, budget: q.fee - 0.01 }, card, true, q.quote)).toBeNull();
  const exact = reopen(loanIn({ ...s, budget: q.fee }, card, true, q.quote)!);
  expect(exact.budget).toBe(0);
  expect(loanIn(reopen(loanIn(s, card, true, q.quote)!), card, true, q.quote)).toBeNull();
  expect(JSON.stringify(s)).toBe(before);
});

it('keeps fees and wages separate across jobs, a recall and a return to the borrower', () => {
  const { next, s, q } = deal();
  const neutral = move(next, 'Arsenal');
  expect(loanWageAdjustment(neutral)).toBe(0);
  const forest = move(neutral, parent);
  const ordinary = move(s, parent);
  expect(loanWageAdjustment(forest)).toBe(13);
  expect(wageBill(ordinary) - wageBill(forest)).toBe(14);
  const p = forest.loanedOut!.find(l => l.player.name === name)!;
  expect(p.player.wage).toBe(27);
  const back = reopen(recallLoanedPlayer(forest, p.player.id)!);
  expect(wageBill(back)).toBe(wageBill(ordinary));
  expect(extensionBalance(back, parent, 0)).toBeCloseTo(q.fee - p.recallFee!, 8);
  expect(loanWageAdjustment(move(back, 'Everton'))).toBe(0);
});

it('restores the full permanent wage on purchase and removes the whole charge on return', () => {
  const { s, next, p, q } = deal();
  const bought = reopen(exerciseLoanOption(next, p.id)!);
  const returned = reopen(breakLoan(next, p.id)!);
  expect(wageBill(bought) - wageBill(s)).toBe(27);
  expect(wageBill(returned)).toBe(wageBill(s));
  expect(extensionBalance(bought, parent, 0)).toBeCloseTo(q.fee + p.loanOptionFee!, 8);
  expect(extensionBalance(returned, parent, 0)).toBeCloseTo(q.fee + p.loanBreakFee!, 8);
  for (const ended of [bought, returned]) {
    expect(loanWageAdjustment(ended)).toBe(0);
    expect(loanWageAdjustment(move(ended, parent))).toBe(0);
    expect(loanWageAdjustment(move(ended, 'Everton'))).toBe(0);
  }
});

it('charges a whole extension, carries the split once into year two, then stops', () => {
  const { next, p, q } = deal();
  next.week = next.calendar.findIndex(e => e.type === 'window') + 1;
  next.transferWindow = 'january';
  next.windowWeeksLeft = 1;
  p.apps = 5;
  const offer = loanExtensionOffer(next, p)!;
  expect(offer.quote).toBeTruthy();
  expect(offer.fee).toBe(2.1);
  const edited = { ...next, loanExtensions: [{ ...next.loanExtensions![0], parentWage: 12 }] };
  expect(requestLoanExtension(edited, p.id, offer.quote!)).toBeNull();
  const renewed = reopen(requestLoanExtension(next, p.id, offer.quote!)!);
  expect(renewed.loanExtensions).toHaveLength(1);
  expect(renewed.loanExtensions![0]).toMatchObject({ initialFee: q.fee, fee: offer.fee, wage: 27, parentWage: 13 });
  expect(extensionBalance(renewed, parent, 0)).toBeCloseTo(4.2, 8);
  expect(requestLoanExtension(renewed, p.id, offer.quote!)).toBeNull();
  const second = reopen(startNextSeason(renewed));
  expect(extensionBalance(second, parent, 0)).toBe(0);
  expect(loanWageAdjustment(second)).toBe(-13);
  expect(loanWageAdjustment(move(second, parent))).toBe(13);
  expect(loanWageAdjustment(reopen(startNextSeason(second)))).toBe(0);
});

it('rejects bad saved shares and rounds only the additional fee, including short loans', () => {
  const { next } = deal();
  for (const parentWage of [0, -1, 2.5, 14, 27, 999]) {
    expect(loadCareer(JSON.stringify({ ...next, loanExtensions: [{ ...next.loanExtensions![0], parentWage }] }))).toBeNull();
  }
  expect(sharedLoanFee(1.3, 13, 20)).toBe(1.6);
  expect(sharedLoanFee(1.3, 13, 54)).toBe(2.1);
  expect(sharedLoanFee(1.3, 10, 20)).toBe(1.6);
});

it('reconstructs only the weeks covered by the split at either club including release or purchase', () => {
  const { next, p } = deal();
  const row = next.loanExtensions![0];
  const weeks = tickingWeeksIn(next.calendar);
  const base = booksOf(next);
  const initial = 20;
  const adjust = (clubName: string, charged: number, agreement: LoanExtension, squad: CareerState['squad']) => {
    const books = { ...base, season: { ...base.season, playerWages: initial, weeks: charged } };
    const original = { ...next, clubName, squad, books, loanExtensions: [agreement] };
    const result = reconcileLoanPayroll(original);
    expect(original.books.season.playerWages).toBe(initial);
    return Math.round((result.books!.season.playerWages - initial) * 1000);
  };
  const active = { ...row, wageStart: 28 / weeks };
  const returned = { ...active, ended: true as const, settlement: 'return' as const, wageEnd: 31 / weeks };
  const bought = { ...returned, settlement: 'purchase' as const };
  const permanent = { ...p, onLoan: undefined, loanFrom: undefined };
  expect(adjust('Arsenal', 40, active, [])).toBe(0);
  for (const count of [15, 28, 40]) {
    const previous = Math.min(count, 28);
    // Replayed on today's terms. Before the loan the parent paid £27k, the borrower £0.
    expect(adjust(parent, count, active, [])).toBe(14 * previous);
    expect(adjust('Everton', count, active, [p])).toBe(-14 * previous);
  }
  // After a return, the parent again pays the full wage. Only three weeks differ.
  expect(adjust(parent, 40, returned, [permanent])).toBe(-14 * 3);
  expect(adjust('Everton', 40, returned, [])).toBe(14 * 3);
  // On purchase the new salary can be different. Keep the nine permanent weeks.
  expect(adjust(parent, 40, bought, [])).toBe(27 * 28 + 13 * 3);
  expect(adjust('Everton', 40, bought, [{ ...permanent, wage: 30 }])).toBe(14 * 3 - 30 * 31);
  expect(adjust('Everton', 40, { ...active, season: next.season - 1, currentOnly: undefined }, [p])).toBe(0);
});

it('ignores extra cup nights and rejects invalid split dates on load', () => {
  const { next } = deal();
  const calendar = [next.calendar[0], { ...next.calendar[1], night: { k: 'test', n: 0 } }, next.calendar[2]];
  expect(loanPayPoint({ ...next, calendar, week: 1 })).toBe(0.5);
  expect(loanPayPoint({ ...next, calendar, week: 2 })).toBe(0.5);
  for (const edit of [{ wageStart: -0.01 }, { wageStart: 1.1 }, { wageEnd: 0.5 }, { wageStart: null },
    { wageStart: undefined }, { parentWage: undefined }, { ended: true, settlement: 'return' }]) {
    const loanExtensions = [{ ...next.loanExtensions![0], ...edit }];
    expect(loadCareer(JSON.stringify({ ...next, loanExtensions }))).toBeNull();
  }
});
