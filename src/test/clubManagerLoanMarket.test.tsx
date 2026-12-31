import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import {
  activeLoans, doorRefusal, loadCareer, loanFeeOf, loanIn, loanWageQuotes, loanPurchaseChoices, marketForScreen, money, squadPlacesUsed, wageBill, wageCapOf,
  startCareer, type CareerState, type MarketPlayer,
} from '@/lib/clubManager';

let career: CareerState;
let listings: MarketPlayer[];
let eligible: MarketPlayer[];
beforeAll(() => {
  career = startCareer('Real Madrid');
  listings = marketForScreen(career).sort((a, b) => b.rating - a.rating);
  eligible = listings.filter(p => !doorRefusal(career, p, 'loan'));
  expect(listings.indexOf(eligible[0])).toBeGreaterThanOrEqual(50);
  expect(eligible.length).toBeGreaterThan(100);
}, 30000);
afterEach(cleanup);

function open(c: CareerState, market: MarketPlayer[]) {
  const block = () => { throw new Error('Browsing must not commit another action'); };
  const loan = vi.fn();
  const desk = (state: CareerState) => <TransferScreen career={state} market={market}
    onOffer={block} onNegotiate={block} onWalk={block} onDismissNegotiation={block}
    onClause={block} onLoan={loan} onAcceptBid={block} onRejectBid={block}
    onSetStatus={block} onLoanOut={block} onProposeTerms={block} onBuyLoanee={block}
    onEndLoanEarly={block} onRecallLoanee={block} onSignFreeAgent={block} />;
  const view = render(desk(c));
  return { loan, update: (next: CareerState) => view.rerender(desk(next)) };
}
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-market-result]')];
const names = () => rows().map(el => el.querySelector('[data-market-name]')!.textContent);
// Only the result checks need to search every player action. Recomputing
// hundreds of accessible names for each paging click dominated the full run.
const click = (name: string) => {
  const controls = name === 'Next players'
    ? within(screen.getByRole('navigation', { name: 'Market results' }))
    : screen;
  return fireEvent.click(controls.getByRole('button', { name }));
};
const toggle = () => {
  const button = screen.getByText('Loans only', { selector: 'button[aria-pressed]' });
  expect(button).toHaveAccessibleName('Loans only');
  expect(button).toBeVisible();
  fireEvent.click(button);
};
const change = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('finds loans beyond the first 50, pages within the eligible set and passes the original listing once', () => {
  const initial = JSON.stringify(career);
  const { loan } = open(career, listings);
  expect(rows()).toHaveLength(50);
  expect(screen.queryByRole('button', { name: /^Loan / })).toBeNull();
  click('Next players');
  toggle();
  expect(names()).toEqual(eligible.slice(0, 50).map(p => p.name));
  // The absence check above still covers every action in the initial 50.
  // For controls, filter by the navigation or pressed state before computing
  // accessible names for hundreds of unrelated buttons in the result rows.
  const paging = within(screen.getByRole('navigation', { name: 'Market results' }));
  expect(paging.getByRole('button', { name: 'Previous players' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Loans only', pressed: true })).toHaveAttribute('aria-pressed', 'true');
  click('Next players');
  expect(names()).toEqual(eligible.slice(50, 100).map(p => p.name));
  expect(loan).not.toHaveBeenCalled();
  fireEvent.click(within(rows()[0]).getByRole('button', { name: /^Loan / }));
  expect(loan).toHaveBeenCalledTimes(1);
  expect(loan.mock.calls[0][0]).toBe(eligible[50]);
  expect(JSON.stringify(career)).toBe(initial);
});

it('applies the price ceiling and both fee sorts to the loan charge and can return to permanent prices', () => {
  const priced = [...eligible].sort((a, b) => loanFeeOf(a) - loanFeeOf(b));
  const low = priced[0], high = priced[priced.length - 1];
  expect(loanFeeOf(low)).toBeLessThan(loanFeeOf(high));
  open(career, [high, low]);
  toggle();
  change('Sort players', 'cheap');
  expect(names()).toEqual([low.name, high.name]);
  change('Sort players', 'value');
  expect(names()).toEqual([high.name, low.name]);
  change(/Maximum loan fee/, String(loanFeeOf(low)));
  expect(names()).toEqual([low.name]);
  click('Clear filters');
  expect(screen.getByLabelText(/Maximum asking price/)).toHaveValue('');
  expect(rows()).toHaveLength(2);
});

it('retains the search and explains a specific refusal when switching back to all deals', () => {
  const star = listings[0];
  open(career, [star, eligible[0]]);
  toggle();
  change('Search player or club', star.name);
  expect(rows()).toHaveLength(0);
  expect(screen.getByText(/No loans match/)).toBeVisible();
  click('Clear filters');
  expect(names()).toEqual([star.name]);
  expect(screen.getByText(/Loan unavailable/)).toHaveTextContent(doorRefusal(career, star, 'loan')!);
  click('Clear search');
  expect(rows()).toHaveLength(2);
});

it('quotes the cheapest legal fee with no money and rechecks exact affordability as the balance changes', () => {
  const p = eligible[0];
  const { update } = open({ ...career, budget: 0 }, [p]);
  expect(screen.getByRole('button', { name: /^Loan / })).toBeDisabled();
  toggle();
  expect(rows()).toHaveLength(0);
  expect(screen.getByText(/cheapest available loan/)).toHaveTextContent(money(loanFeeOf(p), career));
  update({ ...career, budget: loanFeeOf(p) });
  expect(screen.getByRole('button', { name: /^Loan / })).toBeEnabled();
  expect(screen.queryByText(/cheapest available loan/)).toBeNull();
});

it('uses the live player limit after a reload and separates it from full squad capacity', () => {
  const one = loanIn(career, eligible[0])!;
  const two = loadCareer(JSON.stringify(loanIn(one, eligible[1])))!;
  expect(activeLoans(two)).toBe(2);
  const { update } = open(one, [eligible[2]]);
  toggle();
  expect(rows()).toHaveLength(1);
  update(two);
  expect(rows()).toHaveLength(0);
  expect(screen.getByText(/No loan spots left. Open Sell/)).toBeVisible();
  expect(loanIn(two, eligible[2])).toBeNull();
  const extras = Array.from({ length: 30 - squadPlacesUsed(career) }, (_, i) =>
    ({ ...career.squad[0], name: 'Spare ' + i, id: 'spare-' + i }));
  update({ ...career, squad: [...career.squad, ...extras] });
  expect(rows()).toHaveLength(0);
  expect(screen.getByText(/Your squad is full. Make room/)).toBeVisible();
});

it('checks foreign registrations before offering a loan', () => {
  const club = startCareer('Mito Hollyhock');
  const full = { ...club, squad: club.squad.map((p, i) => ({ ...p, nation: i < 5 ? 'Brazil' : 'Japan' })) };
  const player = { ...eligible[0], age: 20, rating: 60, value: 1, name: 'Visitor', nation: 'France' };
  const local = { ...player, name: 'Local', nation: 'Japan' };
  expect(doorRefusal(full, player, 'loan')).toContain('slots are full');
  expect(doorRefusal(full, local, 'loan')).toBeNull();
  open(full, [player, local]);
  toggle();
  expect(names()).toEqual(['Local']);
});

it('says when borrowing reopens and does not offer a loan outside the window', () => {
  const closed = { ...career, transferWindow: null };
  const { update } = open(closed, [eligible[0]]);
  expect(screen.getByText(/Loans open again in January/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Loans only' })).toBeNull();
  update({ ...closed, week: closed.calendar.length - 1 });
  expect(screen.getByText(/Loans open again next summer/)).toBeVisible();
});

it('shows a wage breach before signing and updates the forecast independently for each borrower offer', () => {
  const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const state = { ...initial, wageCap: wageBill(initial) + 20 };
  const market = marketForScreen(state);
  const player = market.find(m => m.name === 'Ibrahim Sangaré')!;
  const other = market.find(m => m.name === 'Dwight McNeil')!;
  const [one, two] = loanWageQuotes(state, player);
  const { loan } = open(state, [player, other]);
  toggle();
  const choose = (p: MarketPlayer) => screen.getByLabelText('Your weekly share for ' + p.name);
  const row = (p: MarketPlayer) => within(choose(p).closest<HTMLElement>('[data-market-result]')!);
  expect(row(player).getByText(/£7k a week over the cap/)).toBeVisible();
  fireEvent.change(choose(player), { target: { value: one.quote } });
  expect(row(player).getByText('Right at the wage cap.')).toBeVisible();
  fireEvent.change(choose(player), { target: { value: two.quote } });
  fireEvent.change(choose(other), { target: { value: loanWageQuotes(state, other)[0].quote } });
  expect(row(player).getByText('£6k a week left under the cap.')).toBeVisible();
  expect(row(other).getByText('Right at the wage cap.')).toBeVisible();
  expect(loan).not.toHaveBeenCalled();
  fireEvent.click(row(player).getByRole('button', { name: /^Loan / }));
  expect(loan).toHaveBeenCalledExactlyOnceWith(player, two.quote);
  const next = loanIn(state, player, true, two.quote)!;
  expect(wageCapOf(next) - wageBill(next)).toBe(6);
});

it('shows the reserved amount, blocks a short budget and passes the selected purchase and wage terms together', () => {
  const s = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const player = marketForScreen(s).find(m => m.name === 'Ibrahim Sangaré')!;
  const options = loanPurchaseChoices(s, player)!;
  const half = loanWageQuotes(s, player)[1];
  const { loan, update } = open(s, [player]);
  toggle();
  const select = screen.getByLabelText('Purchase terms for ' + player.name);
  expect(select).toHaveValue('');
  fireEvent.change(select, { target: { value: options.plain } });
  expect(screen.getByRole('button', { name: /Loan £1.3m · No buy option/ })).toBeEnabled();
  fireEvent.change(select, { target: { value: options.january!.quote } });
  expect(screen.getByText(/£36.5m left to spend/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Your weekly share for ' + player.name), { target: { value: half.quote } });
  expect(screen.getByText(/£35.7m left to spend/)).toBeVisible();
  expect(screen.getByText(/Pay £2.1m now/)).toHaveTextContent('Set aside £16.2m to buy him in January.');
  expect(screen.getByText(/Pay £2.1m now/)).toHaveTextContent('full £27k a week from January.');
  update({ ...s, budget: 18.2 });
  expect(screen.getByText(/another £100k/)).toBeVisible();
  const commit = screen.getByRole('button', { name: 'Agree January deal' });
  expect(commit).toBeDisabled();
  fireEvent.click(commit);
  expect(loan).not.toHaveBeenCalled();
  update({ ...s, budget: 18.3 });
  expect(commit).toBeEnabled();
  fireEvent.click(commit);
  expect(loan).toHaveBeenCalledExactlyOnceWith(player, half.quote, options.january!.quote);
});

it('quotes a workable split, respects the maximum fee and keeps the selected offer unchanged', () => {
  const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const state = { ...initial, wageCap: wageBill(initial) + 20 };
  const player = marketForScreen(state).find(m => m.name === 'Ibrahim Sangaré')!;
  const [quarter] = loanWageQuotes(state, player);
  const before = JSON.stringify(state);
  const { loan } = open(state, [player]);
  toggle();
  const choice = screen.getByLabelText('Your weekly share for ' + player.name);
  const hint = () => document.querySelector('[data-loan-advice]');
  expect(hint()).toHaveTextContent(`Choose £20k a week for a ${money(quarter.fee)} fee`);
  expect(choice).toHaveValue('');
  change(/Maximum loan fee/, '1.4');
  expect(hint()).toHaveTextContent('move £520,000 to wages (1 step)');
  change(/Maximum loan fee/, '');
  fireEvent.change(choice, { target: { value: quarter.quote } });
  expect(hint()).toBeNull();
  expect(JSON.stringify(state)).toBe(before);
  expect(loan).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /^Loan / }));
  expect(loan).toHaveBeenCalledExactlyOnceWith(player, quarter.quote);
});

it('prices the full January wage and reserves the purchase before suggesting a move to wages', () => {
  const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, openingEnglishSeed: 143 });
  const state = { ...initial, wageCap: wageBill(initial) + 20, budget: 18.82 };
  const player = marketForScreen(state).find(m => m.name === 'Ibrahim Sangaré')!;
  const half = loanWageQuotes(state, player)[1];
  const purchase = loanPurchaseChoices(state, player)!.january!;
  const { loan, update } = open(state, [player]);
  toggle();
  change('Your weekly share for ' + player.name, half.quote);
  expect(document.querySelector('[data-loan-advice]')).toBeNull();
  change('Purchase terms for ' + player.name, purchase.quote);
  const hint = () => document.querySelector('[data-loan-advice]');
  expect(hint()).toHaveTextContent('The full wage in January would put you £7k a week over today’s cap.');
  expect(hint()).toHaveTextContent('move £520,000 to wages (1 step)');
  update({ ...state, budget: 18.81 });
  expect(hint()).toHaveTextContent('Free up £7k a week');
  expect(hint()).not.toHaveTextContent('Finances');
  expect(screen.getByRole('button', { name: 'Agree January deal' })).toBeEnabled();
  update({ ...state, budget: 18.29 });
  expect(hint()).toBeNull();
  expect(screen.getByRole('button', { name: 'Agree January deal' })).toBeDisabled();
  expect(loan).not.toHaveBeenCalled();
});

it('shows the basic weekly cost even without a shared wage menu and leaves the original cap optional', () => {
  const initial = startCareer('Real Madrid');
  const state = { ...initial, wageCap: wageBill(initial) };
  const p = marketForScreen(state).find(x => !doorRefusal(state, x, 'loan'))!;
  const next = loanIn(state, p)!;
  const wage = wageBill(next) - wageBill(state);
  const { loan } = open(state, [p]);
  expect(document.querySelector('[data-loan-wage]')).toHaveTextContent(`${money(wage / 1000)} over the weekly cap`);
  toggle();
  expect(screen.queryByLabelText(/Your weekly share/)).toBeNull();
  expect(document.querySelector('[data-loan-wage]')).toHaveTextContent(`Loan wage ${money(wage / 1000)} a week.`);
  fireEvent.click(screen.getByRole('button', { name: /^Loan / }));
  expect(loan).toHaveBeenCalledExactlyOnceWith(p);
});
