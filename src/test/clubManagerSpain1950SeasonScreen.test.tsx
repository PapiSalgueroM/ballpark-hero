import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HistoricalMatchesScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import { beginHistoricalMatch, historicalMatchSaveKey, readHistoricalMatch,
  SPAIN_1950_MATCH_SAVE, SPAIN_1950_SECOND_ROUND_MATCHES } from '@/lib/clubManagerHistoricalMatch';

afterEach(() => { cleanup(); localStorage.clear(); });

it('opens every played date as a read-only view with the postponed fixtures in chronological order', () => {
  const bytes = JSON.stringify(beginHistoricalMatch('00000000000000000000000000000001', 'away'));
  localStorage.setItem(SPAIN_1950_MATCH_SAVE, bytes);
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(view.getByRole('button', { name: '1950-51 Spanish season archive' }));
  const dates = view.getByRole('combobox', { name: 'Standings through' });
  const table = within(view.getByRole('table', { name: 'Recorded standings' }));
  const madrid = () => within(table.getByRole('row', { name: /Real Madrid/ })).getAllByRole('cell').map(cell => cell.textContent);
  const scores = within(view.getByRole('list', { name: 'Recorded scores' }));
  expect(within(dates).getAllByRole('option')).toHaveLength(32);
  expect(table.getAllByRole('row')).toHaveLength(17);
  expect(scores.getAllByRole('listitem')).toHaveLength(8);

  fireEvent.change(dates, { target: { value: '1951-01-28' } });
  expect(madrid().slice(1)).toEqual(['19', '9', '2', '8', '58', '54', '20']);
  expect(scores.queryByText(/Real Madrid 7-0/)).toBeNull();
  fireEvent.change(dates, { target: { value: '1951-01-30' } });
  expect(madrid().slice(1)).toEqual(['20', '10', '2', '8', '65', '54', '22']);
  expect(scores.getByText(/Real Madrid 7-0 UD Lérida/)).toBeVisible();
  expect(scores.getAllByRole('listitem')).toHaveLength(1);
  fireEvent.change(dates, { target: { value: '1951-04-21' } });
  expect(scores.getByText(/CD Alcoyano 1-4 Real Valladolid Deportivo/)).toBeVisible();
  expect(table.getByRole('row', { name: /Real Valladolid Deportivo/ })).toHaveTextContent('4Real Valladolid Deportivo30');
  fireEvent.change(dates, { target: { value: '1951-04-22' } });
  expect(table.getAllByRole('row')[1]).toHaveTextContent('1Atlético de Madrid301767875040');
  expect(table.getByRole('row', { name: /Real Valladolid Deportivo/ })).toHaveTextContent('6Real Valladolid Deportivo30');
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(bytes);
});

it('plays the Murcia and Bilbao second-round match with its own lineups, result and save', async () => {
  const old = JSON.stringify(beginHistoricalMatch('00000000000000000000000000000001', 'away'));
  localStorage.setItem(SPAIN_1950_MATCH_SAVE, old);
  const fixture = SPAIN_1950_SECOND_ROUND_MATCHES.find(match => match.home === 'Real Murcia')!;
  expect(fixture.date).toBe('1950-09-17');
  expect(historicalMatchSaveKey(fixture)).toContain('round-2-real-murcia');
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(view.getByText(/Spanish First Division round 2/));
  fireEvent.click(view.getByRole('button', { name: 'Real Murcia vs Atlético de Bilbao' }));
  fireEvent.click(view.getByText('Original starting lineups'));
  const home = within(view.getByRole('list', { name: 'Real Murcia starting XI' }));
  const away = within(view.getByRole('list', { name: 'Atlético de Bilbao starting XI' }));
  expect(home.getAllByRole('listitem')).toHaveLength(11);
  expect(away.getAllByRole('listitem')).toHaveLength(11);
  expect(home.getByText('Gómez · Goalkeeper')).toBeVisible();
  expect(away.getByText('Lezama · Goalkeeper')).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: 'Manage Real Murcia' }));
  fireEvent.click(await view.findByRole('button', { name: 'Play first half' }));
  fireEvent.click(await view.findByRole('button', { name: 'Play second half' }));
  expect(await view.findByText(/Recorded result Real Murcia 3-6 Atlético de Bilbao/)).toBeVisible();
  expect(readHistoricalMatch(localStorage.getItem(historicalMatchSaveKey(fixture))!, fixture)?.halves).toHaveLength(2);
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(old);
});
