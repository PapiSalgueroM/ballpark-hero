import './dailyReload/mocks';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { careerPlayers } from '@/data/careerPlayers';
import { fetchCareerPlayers } from '@/lib/fetchCareerPlayers';
import { getTodayET } from '@/lib/dateUtils';
import CareerGame from '@/pages/CareerGame';

vi.mock('@/lib/fetchCareerPlayers', () => ({ fetchCareerPlayers: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('keeps the daily guess unspent after dismissing a highlighted name', async () => {
  const target = careerPlayers.find(player => player.name === 'Alisson')!;
  vi.mocked(fetchCareerPlayers).mockResolvedValue([target]);
  const key = `career-path-daily-${getTodayET()}`;
  const view = render(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/career']}><CareerGame /></MemoryRouter>
    </HelmetProvider>,
  );
  fireEvent.click(await view.findByRole('button', { name: "Let's Play!" }));
  const input = await view.findByRole('textbox', { name: 'Guess the player by name' });
  input.focus();

  fireEvent.change(input, { target: { value: 'Alis' } });
  const match = await view.findByRole('button', { name: target.name });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(match).toHaveClass('bg-secondary');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(match).not.toBeInTheDocument();

  const before = localStorage.getItem(key);
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(localStorage.getItem(key)).toBe(before);
  expect(input).toHaveFocus();
  expect(input).toHaveValue('Alis');
  expect(view.getByText('0/8')).toBeVisible();

  fireEvent.change(input, { target: { value: 'unlisted test name' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ guesses: [{ t: 'wrong' }] });
  expect(view.getByText('1/8')).toBeVisible();

  fireEvent.change(input, { target: { value: target.name } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({
    puzzleId: target.name, guesses: [{ t: 'wrong' }, { t: 'won' }], gameStatus: 'won',
  });
});
