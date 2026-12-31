import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SellOnLedger } from '@/components/club-manager/SellOnLedger';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { SummerBudgetForecast } from '@/components/club-manager/SummerBudgetForecast';
import { acceptBid, loadCareer, startCareer, summerLoanSale, type CareerState, type IncomingBid } from '@/lib/clubManager';
import { closeLedger, projectFinances } from '@/lib/clubManagerFinances';
import { kittyChange } from '@/lib/clubManagerHubLines';
import { seasonSellOnIncome, sellOnHistory, sellOnReceipt } from '@/lib/clubManagerSellOns';

afterEach(cleanup);
const opening = startCareer('Brentford');
const player = { ...opening.squad.find(p => p.position !== 'GK' && !p.onLoan)!,
  sellOnOwed: { club: 'Aston Villa', pct: 20 } };
const bid: IncomingBid = { playerId: player.id, playerName: player.name, club: 'Arsenal', offer: 30, status: 'open' };
const offered: CareerState = { ...opening, incomingBids: [bid],
  squad: opening.squad.map(p => p.id === player.id ? player : p) };
const receipt = sellOnReceipt(offered, player, bid.club, bid.offer, 'sale')!;
const receiving: CareerState = { ...startCareer('Aston Villa'), sellOnReceipts: [receipt] };

it('accrues the previous club’s share only on a settled transfer', () => {
  const before = JSON.stringify(offered);
  const sold = acceptBid(offered, player.id)!;
  expect(JSON.stringify(offered)).toBe(before);
  expect(sold.budget).toBe(Math.round((offered.budget + 24) * 10) / 10);
  expect(receipt).toMatchObject({ seller: 'Brentford', buyer: 'Arsenal', recipient: 'Aston Villa', gross: 30, percent: 20, amount: 6 });
  const saved = loadCareer(JSON.stringify(sold))!;
  expect(sellOnHistory(saved)).toEqual([receipt]);
  expect(seasonSellOnIncome(saved)).toBe(0);
  expect(acceptBid(saved, player.id)).toBeNull();
  expect(acceptBid({ ...offered, incomingBids: [{ ...bid, club: offered.clubName }] }, player.id)).toBeNull();
  expect(acceptBid({ ...offered, transferWindow: null }, player.id)).toBeNull();
  expect(acceptBid({ ...offered, incomingBids: [{ ...bid, loan: true }] }, player.id)?.sellOnReceipts).toBeUndefined();
});

it('counts the receipt in club accounts without reissuing the board budget', () => {
  const baseline = { ...receiving, sellOnReceipts: undefined };
  const p = projectFinances(receiving);
  const old = projectFinances(baseline);
  expect(p.incomeActual - old.incomeActual).toBeCloseTo(6);
  expect(p.incomeProjected - old.incomeProjected).toBeCloseTo(6);
  expect(kittyChange(p)).toEqual(kittyChange(old));
  expect(closeLedger(receiving).transferIn - closeLedger(baseline).transferIn).toBeCloseTo(6);
  expect(closeLedger(receiving).result - closeLedger(baseline).result).toBeCloseTo(6);
  expect(seasonSellOnIncome({ ...receiving, season: receiving.season + 1 })).toBe(0);
  expect(acceptBid({ ...offered, sellOnReceipts: [receipt] }, player.id)).toBeNull();
});

it('keeps earlier careers unchanged, including when a share rounds to zero', () => {
  expect(loadCareer(JSON.stringify(opening))).not.toHaveProperty('sellOnReceipts');
  expect(sellOnReceipt(opening, player, 'Arsenal', 0.1, 'sale')).toBeUndefined();
  expect(render(<SellOnLedger career={opening} />).container).toBeEmptyDOMElement();
});

it('keeps sellers, recipients and past payments separate in the selector', () => {
  const second = sellOnReceipt({ ...offered, week: offered.week + 1 }, player, 'Everton', 8.2, 'swap')!;
  const view = render(<SellOnLedger career={{ ...receiving, sellOnReceipts: [receipt, second] }} />);
  fireEvent.click(view.getByText('Sell-on payments'));
  const menu = view.getByRole('combobox');
  expect(menu).toHaveValue(second.id);
  expect(view.getByRole('article')).toHaveTextContent('Everton valued him');
  fireEvent.change(menu, { target: { value: receipt.id } });
  expect(view.getByRole('article')).toHaveTextContent('Arsenal paid');
  expect(view.getByRole('article')).toHaveTextContent('your board budget stays the same');
});

it.each([
  null, {}, [receipt, receipt], [null], [{ ...receipt, amount: 7 }], [{ ...receipt, percent: -1 }],
  [{ ...receipt, gross: Infinity }], [{ ...receipt, recipient: 'Liverpool' }], [{ ...receipt, id: 'tampered' }],
  [{ ...receipt, season: receiving.season + 1 }], [{ ...receipt, version: 2 }],
].map((rows, i) => ({ rows, i })))('leaves unreadable history $i alone and refuses further payments', ({ rows }) => {
  const broken = { ...offered, sellOnReceipts: rows } as unknown as CareerState;
  const raw = JSON.stringify(broken);
  expect(sellOnHistory(broken)).toBeNull();
  expect(acceptBid(broken, player.id)).toBeNull();
  expect(seasonSellOnIncome({ ...broken, clubName: 'Aston Villa' })).toBe(0);
  expect(JSON.stringify(broken)).toBe(raw);
  expect(render(<SellOnLedger career={broken} />).container).toHaveTextContent('original records are still there');
});

const onLoan: CareerState = {
  ...offered, squad: offered.squad.filter(p => p.id !== player.id),
  loanedOut: [{ player, club: 'Everton', fee: 2.6, season: offered.season, optionFee: 37.8 }],
};

it('quotes the net option income and shows both parts before a possible purchase', async () => {
  const original = JSON.stringify(onLoan);
  const without = summerFinanceQuote(onLoan, 2)!;
  const withSale = summerFinanceQuote(onLoan, 2, undefined, player.id)!;
  expect(without).toMatchObject({ loanOptions: 30.2, loanOptionIncome: 0 });
  expect(withSale).toMatchObject({ loanOptions: 0, loanOptionIncome: 30.2 });
  expect(withSale.opening - without.opening).toBeCloseTo(30.2);
  const view = render(<SummerBudgetForecast career={onLoan} />);
  fireEvent.click(view.getByText('Summer budget forecast'));
  const select = await view.findByLabelText(/Loan sale comparison/);
  expect(view.container).toHaveTextContent('Aston Villa get £7,600,000. You keep £30,200,000.');
  fireEvent.change(select, { target: { value: player.id } });
  expect(view.container).toHaveTextContent('you get £30,200,000');
  expect(view.container).toHaveTextContent('Everton · £37,800,000');
  expect(JSON.stringify(onLoan)).toBe(original);
});

it('dates an option for opening day and leaves the prior club with no income before that date', () => {
  const sale = summerLoanSale(onLoan, player, 'Everton', 37.8)!;
  expect(sale.receipt).toMatchObject({ season: onLoan.season + 1, week: 0, via: 'option', buyer: 'Everton',
    seller: offered.clubName, recipient: 'Aston Villa', gross: 37.8, percent: 20, amount: 7.6 });
  const future = { ...receiving, sellOnReceipts: [sale.receipt!] };
  expect(sellOnHistory(future)).toBeNull();
  expect(seasonSellOnIncome(future)).toBe(0);
  const joined = { ...future, season: future.season + 1 };
  expect(seasonSellOnIncome(joined)).toBe(7.6);
  const view = render(<SellOnLedger career={joined} />);
  fireEvent.click(view.getByText('Sell-on payments'));
  expect(view.getByRole('article')).toHaveTextContent('Everton paid £37,800,000 to make the loan permanent.');
  expect(seasonSellOnIncome({ ...joined, season: joined.season + 1 })).toBe(0);
  expect(sellOnReceipt({ ...offered, season: joined.season, week: 1 }, player, 'Everton', 37.8, 'option')).toBeNull();
});

it('keeps the original option precision and withholds unsafe proceeds', () => {
  const regular = { ...player, sellOnOwed: undefined };
  expect(summerLoanSale(onLoan, regular, 'Everton', 1.04)).toEqual({ net: 1.04 });
  expect(summerLoanSale(onLoan, player, 'Everton', 1.04)?.net).toBe(0.84);
  expect(summerLoanSale(onLoan, player, 'Everton', 0.1)).toEqual({ net: 0.1 });
  const bad = { ...onLoan, sellOnReceipts: [receipt, receipt] };
  expect(summerLoanSale(bad, player, 'Everton', 37.8)).toBeNull();
  expect(summerFinanceQuote(bad, 2, undefined, player.id)).toBeNull();
  expect(summerLoanSale(bad, regular, 'Everton', 37.8)?.net).toBe(37.8);
  const malformed = { ...player, sellOnOwed: { club: 'Aston Villa', pct: 101 } };
  expect(summerLoanSale(onLoan, malformed, 'Everton', 37.8)).toBeNull();
});

it('explains the cash retained by the seller without charging the buyer twice', () => {
  const asBuyer = { ...offered, clubName: 'Arsenal', sellOnReceipts: [receipt] };
  expect(seasonSellOnIncome(asBuyer)).toBe(0);
  const view = render(<SellOnLedger career={asBuyer} />);
  fireEvent.click(view.getByText('Sell-on payments'));
  const line = view.getByRole('article');
  expect(line).toHaveTextContent('Brentford paid £6,000,000 to Aston Villa');
  expect(line).toHaveTextContent('Arsenal paid £30,000,000.');
  expect(line).toHaveTextContent('Brentford kept £24,000,000 from the fee.');
});

it('distinguishes the trade credit in a signing from cash kept by the seller', () => {
  const credit = { ...receipt, exchangeCredit: 8.2 };
  const state = { ...receiving, sellOnReceipts: [credit] };
  expect(seasonSellOnIncome(state)).toBe(6);
  const view = render(<SellOnLedger career={state} />);
  fireEvent.click(view.getByText('Sell-on payments'));
  const line = view.getByRole('article');
  expect(line).toHaveTextContent('Arsenal agreed £30,000,000, including £8,200,000 in player value');
  expect(line).not.toHaveTextContent('from the fee');
  for (const exchangeCredit of [0, -1, 31, Infinity]) {
    expect(sellOnHistory({ ...state, sellOnReceipts: [{ ...credit, exchangeCredit }] })).toBeNull();
  }
  expect(sellOnHistory({ ...state, sellOnReceipts: [{ ...credit, via: 'swap' }] })).toBeNull();
});
