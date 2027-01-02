import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { startCareer, type CareerState } from '@/lib/clubManager';
import { assignShirtNumber } from '@/lib/clubManagerShirtNumbers';

afterEach(cleanup);

it('names the swap partner, keeps the draft on a refused write and updates both badges after retry', () => {
  const source = startCareer('Arsenal');
  const [a, b, loan] = source.squad;
  const first = assignShirtNumber(source, a.id, 7)!;
  const numbered = assignShirtNumber(first, b.id, 10)!;
  let current: CareerState = {
    ...numbered, squad: numbered.squad.filter(p => p.id !== loan.id),
    loanedOut: [{ player: { ...loan, shirtNumber: 9 }, club: 'Brentford', fee: 0, season: 1 }],
  };
  let refused = true;
  const save = vi.fn((id: string, number: number | null, holder?: string) => {
    const candidate = assignShirtNumber(current, id, number, holder);
    if (!candidate || refused) return false;
    current = candidate;
    return true;
  });
  const board = () => <SquadScreen squad={current.squad} xiIds={current.xiIds} career={current} onShirtNumber={save} />;
  const view = render(board());
  const row = (id: string) => [...view.container.querySelectorAll<HTMLElement>('[data-cm-squad-row]')]
    .find(element => element.dataset.cmSquadRow === id)!;
  fireEvent.click(row(a.id).querySelector('button[aria-expanded]')!);
  const ui = within(row(a.id));
  const select = ui.getByLabelText('Shirt number for ' + a.name) as HTMLSelectElement;
  expect(select.value).toBe('7');
  expect([...select.options].find(opt => opt.value === '9')).toBeDisabled();
  fireEvent.change(select, { target: { value: '10' } });
  expect(ui.getByText(b.name + ' gets number 7.')).toBeVisible();
  const swap = ui.getByRole('button', { name: 'Swap numbers' });
  fireEvent.click(swap);
  expect(save).toHaveBeenCalledExactlyOnceWith(a.id, 10, b.id);
  expect(ui.getByRole('status')).toHaveTextContent('Could not save');
  expect(select.value).toBe('10');
  expect(row(a.id).querySelector('[data-cm-shirt-number="7"]')).toBeVisible();
  refused = false;
  fireEvent.click(swap);
  view.rerender(board());
  expect(ui.getByRole('status')).toHaveTextContent('Shirt number saved');
  expect(row(a.id).querySelector('[data-cm-shirt-number="10"]')).toBeVisible();
  expect(row(b.id).querySelector('[data-cm-shirt-number="7"]')).toBeVisible();
  expect(ui.getByRole('button', { name: 'Save number' })).toBeDisabled();
  expect(save).toHaveBeenCalledTimes(2);
});
