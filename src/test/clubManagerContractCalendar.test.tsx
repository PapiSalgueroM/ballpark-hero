import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ContractsCard } from '@/components/club-manager/ContractsCard';
import { keyedRng } from '@/lib/keyedRng';
import { loadCareer, renewContract, startCareer, worldYear, type CareerState } from '@/lib/clubManager';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('contract-calendar')); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function desk(initial: CareerState) {
  let career = initial;
  function renew(id: string, years?: number) {
    const next = renewContract(career, id, years);
    expect(next).toBeTruthy();
    career = loadCareer(JSON.stringify(next))!;
    view.rerender(card());
  }
  const card = () => <ContractsCard career={career} onRenew={renew} onRenewWithClause={vi.fn()} />;
  const view = render(card());
  fireEvent.click(screen.getByRole('button', { name: /Contract calendar/ }));
  const panel = within(document.getElementById('cm-deal-dates')!);
  const search = (value: string) => fireEvent.change(panel.getByRole('searchbox'), { target: { value } });
  const filter = (value: string) => fireEvent.change(panel.getByRole('combobox'), { target: { value } });
  const review = (name: string) => fireEvent.click(panel.getByRole('button', { name: 'Review ' + name }));
  return { panel, filter, review, search, saved: () => career };
}

it('finds a hidden final year and tracks the signed deal in the new summer after reload', () => {
  const state = startCareer('Brentford');
  state.budget = 500;
  const players = state.squad.filter(p => !p.onLoan && !p.isYouth && p.age >= 20 && p.age < 31)
    .sort((a, b) => b.rating - a.rating).slice(0, 5);
  for (const p of state.squad) p.contractYears = players.includes(p) ? 1 : 3;
  const target = players[4];
  const { panel, review, filter, saved } = desk(state);
  const year = worldYear(state);
  filter(String(year + 1));
  expect(panel.getAllByRole('listitem')).toHaveLength(5);
  expect(document.getElementById('cm-deal-' + target.id)).toBeNull();
  review(target.name);
  const terms = document.getElementById('cm-deal-' + target.id)!;
  expect(terms).toHaveFocus();
  fireEvent.click(within(terms).getByRole('button', { name: /^Renew ·/ }));
  const after = saved();
  const renewed = after.squad.find(p => p.id === target.id)!;
  expect(renewed.contractYears).toBeGreaterThan(1);
  expect(after.budget).toBeLessThan(state.budget);
  expect(panel.getAllByRole('listitem')).toHaveLength(4);
  filter(String(year + renewed.contractYears!));
  review(target.name);
  expect(document.getElementById('cm-deal-' + target.id)).toHaveAttribute('data-cm-early-renewal');
  expect(document.getElementById('cm-deal-' + target.id)).toHaveFocus();
});

it('separates published and private terms, pages to the right player and excludes incoming loan deals', () => {
  const state = startCareer('Brentford');
  const [signed, borrowed, ...rest] = state.squad.filter(p => !p.onLoan);
  const endSummerYear = worldYear(state) + 2;
  signed.openingContract = { status: 'verified', endSummerYear, reportedOptionYears: 1 };
  signed.contractYears = 2;
  borrowed.onLoan = true;
  for (const p of rest) p.openingContract = { status: 'undisclosed' };
  const before = JSON.stringify(state);
  const { panel, filter, review, search } = desk(state);
  expect(screen.getByText(/without an end date/)).toHaveTextContent(String(rest.length));
  expect(screen.getByText(/No confirmed deals end this summer/)).toBeVisible();
  expect(panel.queryByText(borrowed.name)).toBeNull();
  filter(String(endSummerYear));
  expect(panel.getAllByRole('listitem')).toHaveLength(1);
  expect(panel.getByText(/Published end/)).toHaveTextContent(String(endSummerYear));
  filter('null');
  expect(panel.getAllByRole('listitem')).toHaveLength(rest.length);
  search(rest[4].name);
  review(rest[4].name);
  expect(document.getElementById('cm-deal-' + rest[4].id)).toHaveFocus();
  expect(JSON.stringify(state)).toBe(before);
});

it('uses the save year, searches by loan club and position, and keeps wages away off the bill', () => {
  const state = startCareer('Brentford');
  state.startYear = 2015;
  state.season = 4;
  const player = state.squad.find(p => !p.onLoan)!;
  state.squad = state.squad.filter(p => p !== player);
  player.contractYears = 1;
  state.loanedOut = [{ player, club: 'Málaga', season: 4, fee: 1 }];
  const { panel, filter, review, search } = desk(state);
  filter('2019');
  search('malaga ' + player.position);
  expect(panel.getAllByRole('listitem')).toHaveLength(1);
  expect(panel.getByText(/wage bill/)).toHaveTextContent('0k a week on your wage bill · 1 out on loan');
  review(player.name);
  expect(document.getElementById('cm-deal-' + player.id)).toHaveFocus();
  search('nothinghere');
  expect(panel.getByText(/No deals match/)).toBeTruthy();
  fireEvent.click(panel.getByRole('button', { name: 'Clear filters' }));
  expect(panel.getAllByRole('listitem')).toHaveLength(state.squad.filter(p => !p.onLoan).length + 1);
});
