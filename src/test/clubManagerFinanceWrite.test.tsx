import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { FinancesScreen } from '@/components/club-manager/FinancesScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { loadCareer, SAVE_KEY, saveCareer, startCareer, TICKET_TIERS } from '@/lib/clubManager';
import { acceptSponsor, CONCESSION_TIERS, pushSponsor, sponsorTable } from '@/lib/clubManagerFinances';
import { saveFence } from '@/lib/saveFence';

function FinanceDesk() {
  const game = useClubManager();
  if (game.phase === 'resume') return <button onClick={game.resume}>Resume career</button>;
  if (!game.career) return null;
  return <FinancesScreen career={game.career} onTickets={game.setTickets} onConcessions={game.setConcessions}
    onBuyWageRoom={game.addWageRoom} onSponsor={game.takeSponsor} onPush={game.pushSponsorOffer} />;
}

async function open() {
  expect(saveCareer(startCareer('Brentford'))).toBe(true);
  const view = render(<FinanceDesk />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  return view;
}

function refuseSave(button: HTMLElement) {
  const write = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY) throw new DOMException('Storage is full', 'QuotaExceededError');
    write.call(this, key, value);
  });
  const before = localStorage.getItem(SAVE_KEY);
  try {
    fireEvent.click(button);
    expect(refusal).toHaveBeenCalledWith(SAVE_KEY, expect.any(String));
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  } finally {
    refusal.mockRestore();
  }
}

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
});

it.each([['ticket', TICKET_TIERS[0].label], ['concession', CONCESSION_TIERS[0].label]])(
  'displays the saved %s tier after a refused price change',
  async (kind, label) => {
    const view = await open();
    const desk = view.container.querySelector<HTMLElement>('[data-pricing-desk]')!;
    const button = Array.from(desk.querySelectorAll('button')).find(control => control.textContent?.includes(label))!;
    expect(button).toHaveAttribute('aria-pressed', 'false');
    refuseSave(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    const saved = loadCareer()!;
    expect(kind === 'ticket' ? saved.finance?.ticketTier : saved.books?.concessionTier).toBe(0);
  },
);

it('keeps a sponsor offer and the previous accounts after a refused signature', async () => {
  const view = await open();
  const state = loadCareer()!;
  const offer = sponsorTable(state)[0];
  const expected = acceptSponsor(state, offer.id)!;
  const row = view.container.querySelector<HTMLElement>(`[data-sponsor-offer="${offer.id}"]`)!;
  const button = row.querySelector('button')!;
  refuseSave(button);
  expect(button.isConnected).toBe(true);
  fireEvent.click(button);
  expect(button.isConnected).toBe(false);
  expect(loadCareer()).toMatchObject({ sponsor: expected.sponsor, budget: expected.budget, books: expected.books });
});

it('keeps the quoted sponsor amount until a negotiation is saved', async () => {
  const view = await open();
  const state = loadCareer()!;
  const offer = sponsorTable(state)[0];
  const expected = pushSponsor(state, offer.id)!;
  const desk = view.container.querySelector<HTMLElement>('[data-sponsor-desk]')!;
  const button = desk.querySelector<HTMLElement>(`[data-sponsor-push="${offer.id}"]`)!;
  const quote = desk.querySelector<HTMLElement>(`[data-sponsor-offer="${offer.id}"]`)!;
  const original = quote.textContent;
  refuseSave(button);
  expect(quote.textContent).toBe(original);
  fireEvent.click(button);
  expect(quote).toHaveTextContent('Pushed once');
  expect(loadCareer()?.books?.pushed).toEqual(expected.books?.pushed);
});
