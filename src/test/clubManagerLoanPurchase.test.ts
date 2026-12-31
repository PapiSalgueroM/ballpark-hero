// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  activeLoans, breakLoan, exerciseLoanOption, loadCareer, loanExtensionOffer, loanIn, loanPurchaseChoices,
  loanWageQuotes, marketForScreen, playNextEntry, premierLoanQuota, recallLoanedPlayer, settleTransferDeadline,
  startCareer, transferApproach, trimCareer, wageBill, type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { extensionBalance, loanPaymentRecorded } from '@/lib/clubManagerLoanExtension';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Everton', parent = 'Nottingham Forest', name = 'Ibrahim Sangaré';
const random = Math.random;
beforeEach(() => { Math.random = keyedRng('incoming loan|now|0'); });
afterEach(() => { Math.random = random; });

function reload(s: CareerState) {
  const restored = loadCareer(JSON.stringify(trimCareer(s)));
  if (!restored) throw new Error('Could not restore ' + s.clubName);
  return restored;
}
function open() {
  const s = startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const card = marketForScreen(s).find(p => p.club === parent && p.name === name)!;
  const { plain, january } = loanPurchaseChoices(s, card)!;
  const half = loanWageQuotes(s, card)[1];
  return { s, card, plain, quote: january!.quote, half };
}
function deal() {
  const { s, card, half, quote } = open();
  const signed = loanIn(s, card, true, half.quote, quote)!;
  const next = reload(signed);
  expect(signed.loanExtensions).toStrictEqual(next.loanExtensions);
  return { s, next, p: next.squad.find(p => p.name === name)!, key: next.loanExtensions![0].key };
}
function move(s: CareerState, team: string) {
  // An appointment plays at least one match before handing back control.
  Math.random = keyedRng('move:' + team);
  return reload(joinClubNow({ ...reload(s), transferLog: [], jobHunt: {
    ...emptyJobHunt(s.season), open: { club: team, league: 'Premier League', tier: 2, week: s.week, season: s.season,
      matchesLeft: 0, roll: 0, status: 'accepted' },
  } })!);
}
function winter(s: CareerState) {
  const state = reload(s);
  if (state.transferWindow === 'summer') settleTransferDeadline(state);
  state.week = state.calendar.findIndex(e => e.type === 'window');
  const step = playNextEntry(state, { skipHalftime: true });
  expect(step.kind).toBe('window');
  return reload(step.state);
}

it('keeps a plain loan, the original option and a compulsory January purchase distinct for the same player', () => {
  const { s, card, half, plain, quote } = open();
  const before = JSON.stringify(s);
  const empty = reload(loanIn(s, card, true, half.quote, plain)!);
  const option = reload(loanIn(s, card, true, half.quote)!);
  const bought = reload(loanIn(s, card, true, half.quote, quote)!);
  const player = (c: CareerState) => c.squad.find(p => p.name === name)!;
  expect(player(empty).loanOptionFee).toBeUndefined();
  expect(exerciseLoanOption(empty, player(empty).id)).toBeNull();
  expect(player(option).loanOptionFee).toBe(18.6);
  expect(reload(exerciseLoanOption(option, player(option).id)!).budget).toBeCloseTo(s.budget - 20.7, 8);
  expect(player(bought).loanOptionFee).toBeUndefined();
  expect(exerciseLoanOption(bought, player(bought).id)).toBeNull();
  expect(loanExtensionOffer(bought, player(bought))).toBeNull();
  expect([empty.budget, option.budget, bought.budget]).toEqual([51.9, 51.9, 35.7]);
  expect(bought.seasonSignings.at(-1)).toMatchObject({ loan: true, fee: 2.1 });
  expect(player(winter(empty)).onLoan).toBe(true);
  expect(player(winter(option)).loanOptionFee).toBe(18.6);
  expect(player(winter(bought)).onLoan).toBeFalsy();
  expect(JSON.stringify(s)).toBe(before);
});

it('reserves the price and allows an early return even at the exact budget boundary', () => {
  const { s, card, half, quote } = open();
  expect(loanIn({ ...s, budget: 18.29 }, card, true, half.quote, quote)).toBeNull();
  const exact = reload(loanIn({ ...s, budget: 18.3 }, card, true, half.quote, quote)!);
  expect(exact.budget).toBe(0);
  const returned = reload(breakLoan(exact, exact.squad.find(p => p.name === name)!.id)!);
  expect(returned.budget).toBe(15.1);
  expect(extensionBalance(returned, parent, 0)).toBe(3.2);
  expect(extensionBalance(returned, club, 0)).toBe(-3.2);
  expect(winter(returned).loanExtensions![0].settlement).toBe('return');
  expect(activeLoans(returned)).toBe(0);
});

it('restores the held cash on recall before the deadline and charges the parent once', () => {
  const { s, next, key } = deal();
  const forest = move(next, parent);
  expect(forest.budget).toBeCloseTo(move(s, parent).budget + 2.1, 7);
  const p = forest.loanedOut!.find(l => l.player.worldRosterKey === key)!.player;
  const back = reload(recallLoanedPlayer(forest, p.id)!);
  expect(back.budget).toBeCloseTo(forest.budget - 1.1, 7);
  expect(extensionBalance(back, club, s.budget)).toBe(s.budget - 1);
  const ordinary = move(s, parent);
  expect(move(back, club).budget).toBeCloseTo(move(ordinary, club).budget - 1, 7);
  expect(worldRosterOwner(winter(back), key)).toBe(parent);
});

it('locks at the summer deadline and cannot be undone by returning through a shorter calendar', () => {
  const { next, p, key } = deal();
  settleTransferDeadline(next);
  const locked = reload(next);
  expect(locked.loanExtensions![0].januaryPurchase).toEqual({ fee: 16.2, locked: true });
  expect(breakLoan({ ...locked, transferWindow: 'summer' }, p.id)).toBeNull();
  const forest = move(locked, parent);
  const away = forest.loanedOut!.find(l => l.player.worldRosterKey === key)!;
  expect(recallLoanedPlayer({ ...forest, transferWindow: 'summer' }, away.player.id)).toBeNull();
});

it('posts the reserved purchase exactly once, even with no spendable budget or recent news', () => {
  const { next, key, p } = deal();
  const bought = winter({ ...next, budget: 0, transferLog: [] });
  expect(bought.budget).toBeGreaterThanOrEqual(0);
  expect(worldRosterOwner(bought, key)).toBe(club);
  expect(wageBill(bought)).toBe(wageBill(next) + 13);
  expect(activeLoans(bought)).toBe(0);
  expect(premierLoanQuota(bought)?.total).toBe(1);
  expect(bought.squad.find(x => x.id === p.id)?.premierArrival?.window).toBe('january');
  expect(extensionBalance(bought, parent, 0)).toBe(18.3);
  expect(extensionBalance(bought, club, 0)).toBe(-18.3);
  const receipt = bought.transferLog!.find(t => !t.loan && t.name === name)!;
  expect(receipt.fee).toBe(16.2);
  expect(loanPaymentRecorded(bought, receipt)).toBe(true);
  expect(exerciseLoanOption(bought, p.id)).toBeNull();
  expect(breakLoan(bought, p.id)).toBeNull();
});

describe('a completed deal after two appointments', () => {
  // Each job replays half a season. Prepare the first appointment once
  // so each assertion measures a single side of the transaction.
  let forest: CareerState;
  beforeAll(() => {
    Math.random = keyedRng('incoming loan|now|0');
    try {
      forest = move(winter(deal().next), parent);
    } finally { Math.random = random; }
  });
  it('keeps the full receipt when the manager takes the parent job', () => {
    expect(extensionBalance(forest, parent, 0)).toBe(18.3);
    expect(forest.squad.some(x => x.name === name)).toBe(false);
  });
  it('holds the single debit on both sides after a switch back to the buyer', () => {
    const again = move(forest, club);
    expect(again.squad.filter(x => x.name === name)).toHaveLength(1);
    expect(extensionBalance(again, club, 0)).toBe(-18.3);
  });
});

it('rejects altered prices, stale or cross-player quotes, invalid periods and incompatible saves', () => {
  const { s, card, quote } = open();
  const other = marketForScreen(s).find(m => m.name === 'Dwight McNeil')!;
  expect(loanIn(s, other, true, undefined, quote)).toBeNull();
  expect(loanIn(s, card, true, undefined, quote.replace('16.2]', '0]'))).toBeNull();
  expect(loanIn({ ...s, week: 1 }, card, true, undefined, quote)).toBeNull();
  expect(loanIn({ ...s, transferWindow: 'january' }, card, true, undefined, quote)).toBeNull();
  expect(loanIn({ ...s, managerLoanSquads: undefined }, card, true, undefined, quote)).toBeNull();
  const full = reload(loanIn(s, card, true, undefined, quote)!);
  expect(full.budget).toBeCloseTo(s.budget - 17.5, 8);
  expect(wageBill(full)).toBe(wageBill(s) + 27);
  const row = full.loanExtensions![0];
  for (const patch of [{ januaryPurchase: null }, { januaryPurchase: { fee: -1 } }, { optionFee: 18.6 },
    { januaryPurchase: { fee: 1.111 } }, { januaryPurchase: { fee: 16.2, locked: 'yes' } }, { currentOnly: false }]) {
    expect(loadCareer(JSON.stringify({ ...full, loanExtensions: [{ ...row, ...patch }] }))).toBeNull();
  }
  expect(winter(full).loanExtensions![0].settlement).toBe('purchase');
});

it('does not offer a permanent deal to a player who would only join on loan', () => {
  const s = startCareer('Burnley', 'now', undefined, undefined, undefined, undefined, CAREER_RULES);
  const p = marketForScreen(s).find(m => loanWageQuotes(s, m).length && transferApproach(s, m).declined);
  expect(p).toBeDefined();
  expect(loanPurchaseChoices(s, p!)).toBeNull();
});
