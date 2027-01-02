// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  breakLoan, buyPlayer, doorRefusal, engineRegistrations, exerciseLoanOption, handOverManagerLoans,
  loadCareer, loanExtensionOffer, loanIn, loanOutPlayer, marketForScreen, recallLoanedPlayer,
  requestLoanExtension, restoreEngineRegistrations, startCareer, startNextSeason, trimCareer, worldRosterFor,
  type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { extensionBalance, loanPaymentRecorded } from '@/lib/clubManagerLoanExtension';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const parent = 'Everton', host = 'Aston Villa', third = 'Crystal Palace';
const name = 'Jarrad Branthwaite';
const original = engineRegistrations();
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('incoming loan|now|0'); });
afterEach(() => { Math.random = random; restoreEngineRegistrations(original); });

function reload(s: CareerState) {
  const current = loadCareer(JSON.stringify(trimCareer(s)));
  if (!current) throw new Error('Failed to reopen ' + s.clubName);
  return current;
}
function move(s: CareerState, club: string) {
  const joined = joinClubNow({ ...s, transferLog: [], jobHunt: {
    ...emptyJobHunt(s.season), open: { club, league: 'Premier League', tier: 2,
      season: s.season, week: s.week, matchesLeft: 0, roll: 0, status: 'accepted' },
  } });
  expect(joined?.clubName).toBe(club);
  return reload(joined!);
}
function open() {
  return startCareer(parent, 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
}
function deal(kind: 'option' | 'straight' = 'option') {
  const start = open();
  const player = start.squad.find(p => p.name === name)!;
  const out = reload(loanOutPlayer(start, player.id, host, undefined, kind)!);
  const loan = out.loanedOut!.find(l => l.player.id === player.id)!;
  return { out, loan };
}
function player(s: CareerState) {
  return s.squad.find(p => p.name === name)!;
}
function clubs(s: CareerState) {
  return [parent, host].map(c => worldRosterFor(s, c).filter(p => p.n === name).length);
}
function balances(s: CareerState, paid: number) {
  expect(extensionBalance(s, parent, 100)).toBeCloseTo(100 + paid, 7);
  expect(extensionBalance(s, host, 100)).toBeCloseTo(100 - paid, 7);
  expect(extensionBalance(s, third, 100)).toBe(100);
}

it('keeps the original key, loan term and price on a direct appointment without a transfer feed', () => {
  const { out, loan } = deal();
  const frozen = JSON.stringify(out);
  const s = move(out, host);
  expect(JSON.stringify(out)).toBe(frozen);
  const p = player(s);
  expect(p).toMatchObject({ onLoan: true, loanFrom: parent, wage: loan.player.wage, contractYears: 1,
    loanBreakFee: loan.recallFee, loanOptionFee: loan.optionFee });
  expect(p.openingContract).toBeUndefined();
  expect(loanExtensionOffer(s, p)?.agreed).toBeUndefined();
  expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(parent);
  expect(clubs(s)).toEqual([0, 1]);
  balances(s, loan.fee);
  const news = out.transferLog!.find(t => t.name === name && t.loan)!;
  expect(loanPaymentRecorded(s, news)).toBe(true);
  expect(loanPaymentRecorded(s, { ...news, name: 'Someone else' })).toBe(false);
  expect(loanPaymentRecorded(s, { ...news, fee: news.fee + 1 })).toBe(false);
});

it('keeps an exercised option paid and keeps the new contract on reload', () => {
  const { out, loan } = deal();
  const s = move(out, host);
  const p = player(s);
  expect(exerciseLoanOption({ ...s, budget: loan.optionFee! - 0.01 }, p.id)).toBeNull();
  const bought = reload(exerciseLoanOption(s, p.id)!);
  expect(player(bought)).toMatchObject({ contractYears: 4 });
  expect(player(bought).onLoan).toBeFalsy();
  expect(worldRosterOwner(bought, p.worldRosterKey!)).toBe(host);
  expect(bought.budget).toBeCloseTo(s.budget - loan.optionFee!, 7);
  expect(exerciseLoanOption(bought, p.id)).toBeNull();
  balances(bought, loan.fee + loan.optionFee!);
  const purchase = bought.transferLog!.find(t => t.name === name && !t.loan)!;
  expect(loanPaymentRecorded(bought, purchase)).toBe(true);
  const owner = move(bought, parent);
  balances(owner, loan.fee + loan.optionFee!);
  expect(clubs(owner)).toEqual([0, 1]);
  expect(owner.loanedOut!.some(l => l.player.name === name)).toBe(false);
});

it('moves the early return fee from the borrower and never offers a purchase on a straight loan', () => {
  const { out, loan } = deal('straight');
  const s = move(out, host);
  const id = player(s).id;
  expect(exerciseLoanOption(s, id)).toBeNull();
  const back = reload(breakLoan(s, id)!);
  expect(back.budget).toBeCloseTo(s.budget - loan.recallFee!, 7);
  expect(breakLoan(back, id)).toBeNull();
  balances(back, loan.fee + loan.recallFee!);
  expect(clubs(back)).toEqual([1, 0]);
  balances(reload(startNextSeason(back)), 0);
});

it('honours a recall after joining the parent via a third club and blocks a second loan', () => {
  const { out, loan } = deal();
  const other = move(out, third);
  expect(clubs(other)).toEqual([0, 1]);
  expect(marketForScreen(other).some(p => p.name === name)).toBe(false);
  const s = move(other, parent);
  const away = s.loanedOut!.find(l => l.player.name === name)!;
  expect(away).toMatchObject({ club: host, fee: loan.fee, recallFee: loan.recallFee, optionFee: loan.optionFee });
  expect(s.loanExtensions).toHaveLength(1);
  const back = reload(recallLoanedPlayer(s, away.player.id)!);
  balances(back, loan.fee - loan.recallFee!);
  expect(clubs(back)).toEqual([1, 0]);
  expect(back.budget).toBeCloseTo(s.budget - loan.recallFee!, 7);
  expect(recallLoanedPlayer(back, away.player.id)).toBeNull();
  expect(loanOutPlayer(back, player(back).id, host)).toBeNull();
});

it('adds the paid extension to the initial fee, then carries one season with no second debit', () => {
  const { out, loan } = deal();
  const s = move(out, host);
  s.week = s.calendar.findIndex(e => e.type === 'window') + 1;
  s.transferWindow = 'january';
  s.windowWeeksLeft = 1;
  const p = player(s);
  p.apps = 5;
  const offer = loanExtensionOffer(s, p)!;
  expect(offer.quote).toBeTruthy();
  const longer = reload(requestLoanExtension(s, p.id, offer.quote!)!);
  expect(longer.loanExtensions).toHaveLength(1);
  expect(longer.budget).toBeCloseTo(s.budget - offer.fee, 7);
  balances(longer, loan.fee + offer.fee);
  expect(requestLoanExtension(longer, p.id, offer.quote!)).toBeNull();
  const next = reload(startNextSeason(longer));
  balances(next, 0);
  expect(clubs(next)).toEqual([0, 1]);
  expect(loanExtensionOffer(next, player(next))?.agreed?.season).toBe(1);
  const sent = reload(breakLoan(next, player(next).id)!);
  balances(sent, loan.recallFee!);
  expect(clubs(sent)).toEqual([1, 0]);
  const ended = reload(startNextSeason(next));
  expect(clubs(ended)).toEqual([1, 0]);
  expect(ended.loanExtensions).toEqual([]);
});

it('blocks a stale card at a third club and leaves the old rule untouched', () => {
  const s = open();
  const card = marketForScreen(s).find(m => m.name === 'Dwight McNeil')!;
  const incoming = reload(loanIn(s, card)!);
  const legacy = reload({ ...incoming, managerLoanSquads: undefined });
  expect(handOverManagerLoans(legacy)).toBe(legacy);
  const other = move(incoming, host);
  expect(doorRefusal(other, card, 'buy')).toMatch(/already out on loan/i);
  expect(buyPlayer(other, card)).toBeNull();
  expect(loanIn(other, card)).toBeNull();
  expect(marketForScreen(other).some(p => p.name === card.name)).toBe(false);
});

it('refuses damaged or conflicting terms on reload', () => {
  const s = move(deal().out, host);
  const row = s.loanExtensions![0];
  for (const changes of [{ currentOnly: false }, { season: 2 }, { initialFee: 1 }, { settlement: 'return' },
    { breakFee: row.breakFee + 1 }, { club: parent }, { fee: -1 }, { wage: row.wage + 1 }]) {
    expect(loadCareer(JSON.stringify({ ...s, loanExtensions: [{ ...row, ...changes }] }))).toBeNull();
  }
  expect(loadCareer(JSON.stringify({ ...s, managerLoanSquads: undefined }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...s, loanExtensions: [row, row] }))).toBeNull();
});
