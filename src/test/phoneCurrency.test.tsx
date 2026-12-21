import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PhonePanel from '@/components/soccer-career/PhonePanel';
import { AssetScreen, BankScreen, MarketScreen, ShopCategoryScreen } from '@/components/soccer-career/MoneyScreens';
import { applyMoneyAction, formatNetWorth, initCareer, purchaseSpendingItem } from '@/lib/soccerCareerEngine';
import { CURRENCIES, localizeMoneyGrouped, rateNote, setCurrency } from '@/lib/soccerCurrency';
import { ASSETS, bankSummary, ensureMoney, type MoneyAction } from '@/lib/soccerMoney';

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

it('lets a player sell a remaining 10,000 euros while refusing trades that would round to zero', () => {
  const initial = opening();
  const m = ensureMoney(initial);
  const career = { ...initial, money: m };
  m.hold.spark = 0.01;
  m.cost.spark = 0.05;
  const original = JSON.stringify(career);
  const onMoney = vi.fn();
  const action = { t: 'sell', id: 'spark', frac: 1 } as const;
  expect(applyMoneyAction(career, action).state.netWorth).toBe(2.01);
  render(<AssetScreen career={career} assetId="spark" onMoney={onMoney} onBack={vi.fn()} />);
  const sell = screen.getByRole('button', { name: /All of it/ });
  expect(sell).toBeEnabled();
  expect(sell).toHaveTextContent('€10k');
  expect(screen.getByRole('button', { name: /A quarter/ })).toBeDisabled();
  fireEvent.click(sell);
  expect(onMoney).toHaveBeenCalledExactlyOnceWith(action);
  const result = applyMoneyAction(career, onMoney.mock.calls[0][0]).state;
  expect(ensureMoney(result).hold.spark).toBe(0);
  expect(bankSummary(result).entries[0]).toMatchObject({ t: 'Sold SparkCoin', a: 0.01 });
  expect(JSON.stringify(career)).toBe(original);
});

it.each(ASSETS)('shows the actual trade amounts for $name without changing the ledger or drawing a random number', asset => {
  const initial = opening();
  const money = ensureMoney(initial);
  const career = { ...initial, money };
  money.price[asset.id] = 87.35;
  money.hist[asset.id] = [100, 87.35];
  money.hold[asset.id] = 1.7;
  money.cost[asset.id] = 1.81;
  const original = JSON.stringify(career);
  setCurrency('BRL');
  const random = vi.spyOn(Math, 'random');
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const onMoney = vi.fn();
  const props = { career, assetId: asset.id, onMoney, onBack: vi.fn() };
  const view = render(<AssetScreen {...props} />);
  view.rerender(<AssetScreen {...props} pt />);
  expect(random).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  expect(onMoney).not.toHaveBeenCalled();
  expect(screen.getByRole('img', { name: /Histórico de preços/ })).toBeVisible();
  expect(screen.getByText('Abaixo do preço habitual')).toBeVisible();
  expect(view.container.textContent).not.toContain(asset.blurb);
  expect(view.container.textContent).not.toMatch(/[€£]/);
  const options: [string, MoneyAction][] = [
    ['Comprar · 10%', { t: 'buy', id: asset.id, amount: 1.9 * 0.1 }],
    ['Comprar · 25%', { t: 'buy', id: asset.id, amount: 1.9 * 0.25 }],
    ['Comprar · Metade', { t: 'buy', id: asset.id, amount: 0.95 }],
    ['Comprar · Tudo', { t: 'buy', id: asset.id, amount: 1.9 }],
    ['Vender · 25%', { t: 'sell', id: asset.id, frac: 0.25 }],
    ['Vender · Metade', { t: 'sell', id: asset.id, frac: 0.5 }],
    ['Vender · Tudo', { t: 'sell', id: asset.id, frac: 1 }],
  ];
  for (const [label, action] of options) {
    const next = applyMoneyAction(career, action).state;
    const moved = bankSummary(next).entries[0].a;
    expect(next.netWorth).toBeCloseTo(2 + moved);
    const quote = formatNetWorth(Math.abs(moved));
    const button = screen.getByRole('button', { name: label + ' · ' + quote });
    expect(button).toHaveTextContent(quote);
    fireEvent.click(button);
    expect(onMoney).toHaveBeenCalledExactlyOnceWith(action);
    onMoney.mockClear();
  }
  expect(JSON.stringify(career)).toBe(original);
});

it('includes both fees, preserves the reserve and reprices the next order after a sale', () => {
  const career = opening();
  const onMoney = vi.fn();
  const open = (state: typeof career | ReturnType<typeof initCareer>) =>
    <AssetScreen career={state} assetId="ladder" onMoney={onMoney} onBack={vi.fn()} />;
  const view = render(open(career));
  fireEvent.click(screen.getByRole('button', { name: 'Buy · The lot · €1.90M' }));
  const bought = applyMoneyAction(career, onMoney.mock.calls[0][0]).state;
  expect(bankSummary(bought)).toMatchObject({ cash: 0.1, invested: 1.88 });
  view.rerender(open(bought));
  expect(screen.getByRole('button', { name: 'Buy · The lot' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Sell · All of it · €1.86M' }));
  const sold = applyMoneyAction(bought, onMoney.mock.calls[1][0]).state;
  expect(bankSummary(sold)).toMatchObject({ cash: 1.96, invested: 0 });
  view.rerender(open(sold));
  expect(screen.getByRole('button', { name: 'Buy · The lot · €1.86M' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Sell · All of it' })).toBeDisabled();
  expect(onMoney).toHaveBeenCalledTimes(2);
});

it('keeps focus in the market after the last available cash or holding is used', () => {
  const handlers = { onMoney: vi.fn(), onClose: vi.fn(), onAnswer: vi.fn(), onBuyItem: vi.fn() };
  const initial = opening();
  const view = render(<PhonePanel career={initial} {...handlers} />);
  fireEvent.click(screen.getByRole('button', { name: /Market/ }));
  fireEvent.click(screen.getByRole('button', { name: /Steady Ladder Fund/ }));
  const back = screen.getByRole('button', { name: /Market/ });
  const buy = screen.getByRole('button', { name: /Buy · The lot/ });
  buy.focus();
  fireEvent.click(buy);
  expect(handlers.onMoney).toHaveBeenCalledTimes(1);
  const paid = applyMoneyAction(initial, handlers.onMoney.mock.calls[0][0]).state;
  view.rerender(<PhonePanel career={paid} {...handlers} />);
  expect(buy).toBeDisabled();
  expect(back).toHaveFocus();
  const sell = screen.getByRole('button', { name: /Sell · All of it/ });
  sell.focus();
  fireEvent.click(sell);
  const sold = applyMoneyAction(paid, handlers.onMoney.mock.calls[1][0]).state;
  view.rerender(<PhonePanel career={sold} {...handlers} />);
  expect(sell).toBeDisabled();
  expect(back).toHaveFocus();
  expect(handlers.onMoney).toHaveBeenCalledTimes(2);
});
