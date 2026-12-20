import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PhonePanel from '@/components/soccer-career/PhonePanel';
import { BankScreen, MarketScreen, ShopCategoryScreen } from '@/components/soccer-career/MoneyScreens';
import { applyMoneyAction, formatNetWorth, initCareer, purchaseSpendingItem } from '@/lib/soccerCareerEngine';
import { CURRENCIES, localizeMoneyGrouped, rateNote, setCurrency } from '@/lib/soccerCurrency';
import { bankSummary } from '@/lib/soccerMoney';

function opening() {
  const s = initCareer('Taylor', 'England', 'CM', 'modern',
    { pace: 63, shooting: 59, passing: 60, dribbling: 61, defending: 56, physical: 63, reflexes: 60 }, 60, 2026,
    [{ id: 'test', name: 'Test Academy', country: 'England', tier: 2, color: '#168256', league: 'Fixture League' }]);
  return { ...s, netWorth: 2, weeklyWage: 54231 };
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it.each(CURRENCIES)('uses $code across the phone while the bank keeps the same euro ledger', currency => {
  const career = opening();
  const original = JSON.stringify(career);
  const expected = applyMoneyAction(structuredClone(career), { t: 'deposit', amount: 0.95 }).state;
  setCurrency(currency.code);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const onMoney = vi.fn();
  const view = render(<PhonePanel career={career} onClose={vi.fn()} onAnswer={vi.fn()} onMoney={onMoney} onBuyItem={vi.fn()} />);
  expect(screen.getByText(formatNetWorth(2) + ' to your name')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Bank/ }));
  expect(screen.getByText('wage ' + localizeMoneyGrouped('€54231', currency) + ' a week')).toBeVisible();
  if (currency.code !== 'EUR') {
    expect(screen.getByText(rateNote(currency)!)).toBeVisible();
    expect(view.container.textContent).not.toContain('€');
  }
  expect(view.container.textContent).toContain(currency.symbol);
  fireEvent.click(screen.getByRole('button', { name: 'Save half' }));
  expect(onMoney).toHaveBeenCalledExactlyOnceWith({ t: 'deposit', amount: 0.95 });
  const result = applyMoneyAction(structuredClone(career), onMoney.mock.calls[0][0]).state;
  expect(result).toEqual(expected);
  expect(bankSummary(result)).toMatchObject({ total: 2, cash: 1.05, vault: 0.95 });
  view.rerender(<BankScreen pt career={result} onMoney={onMoney} onBack={vi.fn()} />);
  expect(screen.getByText('Depósito na poupança')).toBeVisible();
  expect(screen.getByText(formatNetWorth(-0.95))).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Sacar tudo' }));
  expect(onMoney).toHaveBeenLastCalledWith({ t: 'withdraw', amount: 0.95 });
  const withdrawn = applyMoneyAction(result, onMoney.mock.calls[1][0]).state;
  expect(bankSummary(withdrawn)).toMatchObject({ total: 2, cash: 2, vault: 0 });
  view.rerender(<MarketScreen career={career} onBack={vi.fn()} onOpen={vi.fn()} />);
  expect(screen.getByText('You have ' + formatNetWorth(1.9) + ' to put in')).toBeVisible();
  expect(write).not.toHaveBeenCalled();
  expect(JSON.stringify(career)).toBe(original);
});

it('quotes upfront and recurring charges in reais without changing eligibility, item ids or deductions', () => {
  const career = { ...opening(), netWorth: 25 };
  const original = JSON.stringify(career);
  const expected = purchaseSpendingItem(structuredClone(career), 'private_jet');
  const onBuy = vi.fn();
  setCurrency('BRL');
  const view = render(<ShopCategoryScreen career={career} cat="vehicle" onBuy={onBuy} onBack={vi.fn()} />);
  expect(view.container.textContent).not.toMatch(/[€£]/);
  expect(screen.getByText('then ' + formatNetWorth(0.5) + ' a year, every year')).toBeVisible();
  const buy = screen.getByRole('button', { name: formatNetWorth(15) });
  expect(buy).toBeEnabled();
  fireEvent.click(buy);
  expect(onBuy).toHaveBeenCalledExactlyOnceWith('private_jet');
  const result = purchaseSpendingItem(structuredClone(career), onBuy.mock.calls[0][0]);
  expect(result).toEqual(expected);
  expect(result?.netWorth).toBe(10);
  expect(JSON.stringify(career)).toBe(original);
});
