import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HistoricalMatchesScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import {
  beginHistoricalMatch, EUROPEAN_CUP_1960_MATCH, historicalMatchProgress, historicalMatchSaveKey, playHistoricalPeriod,
  readHistoricalMatch, SPAIN_1950_MATCH_SAVE,
} from '@/lib/clubManagerHistoricalMatch';

const fixture = EUROPEAN_CUP_1960_MATCH;
const seed = (index: number) => index.toString(16).padStart(32, '0');
afterEach(() => { cleanup(); localStorage.clear(); });

it('takes over at 3-1 and allows extra time only for a level second half', () => {
  const branches = Array.from({ length: 256 }, (_, i) => {
    const halftime = beginHistoricalMatch(seed(i + 1), 'away', fixture);
    expect(historicalMatchProgress(halftime, fixture)).toEqual({ home: 3, away: 1, label: 'Half-time', next: 'Play second half' });
    return playHistoricalPeriod(halftime, 0, 'attack')!;
  });
  const tied = branches.filter(match => historicalMatchProgress(match, fixture).next === 'Play extra time');
  const settled = branches.filter(match => historicalMatchProgress(match, fixture).label === 'Full-time');
  expect(tied.length).toBeGreaterThan(0);
  expect(settled.length).toBeGreaterThan(0);
  for (const match of settled) expect(playHistoricalPeriod(match, 1, 'balanced')).toBeNull();
  const extraTime = tied.map(match => playHistoricalPeriod(match, 1, 'balanced')!);
  expect(extraTime.some(match => historicalMatchProgress(match, fixture).label === 'Replay required')).toBe(true);
  expect(extraTime.some(match => historicalMatchProgress(match, fixture).label === 'After extra time')).toBe(true);
  for (const match of extraTime) {
    expect(readHistoricalMatch(JSON.stringify(match), fixture)).toEqual(match);
    expect(playHistoricalPeriod(match, 2, 'attack')).toBeNull();
    const damaged = structuredClone(match);
    damaged.halves[1].away++;
    expect(readHistoricalMatch(JSON.stringify(damaged), fixture)).toBeNull();
  }
});

it('opens the 1960 final through the existing match chooser, reads its actual lineups, and persists it separately', async () => {
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(view.getByRole('button', { name: 'Real Madrid vs Eintracht Frankfurt' }));
  expect(view.getByText(/Hampden Park, Glasgow/)).toBeVisible();
  fireEvent.click(view.getByText('Original starting lineups'));
  expect(within(view.getByRole('list', { name: 'Real Madrid starting XI' })).getAllByRole('listitem')).toHaveLength(11);
  expect(within(view.getByRole('list', { name: 'Eintracht Frankfurt starting XI' })).getAllByRole('listitem')).toHaveLength(11);
  fireEvent.click(view.getByRole('button', { name: 'Manage Eintracht Frankfurt' }));
  await view.findByText('3-1 · Half-time');
  fireEvent.click(view.getByRole('button', { name: 'Play second half' }));
  const updated = await view.findByText(/Full-time|Level after 90 minutes/);
  expect(updated).toBeVisible();
  const scoreText = updated.textContent!;
  const bytes = localStorage.getItem(historicalMatchSaveKey(fixture))!;
  expect(readHistoricalMatch(bytes, fixture)?.halves).toHaveLength(1);
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBeNull();
  view.unmount();
  const reopened = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(reopened.getByRole('button', { name: 'Real Madrid vs Eintracht Frankfurt' }));
  expect(reopened.getByText(scoreText)).toBeVisible();
  expect(localStorage.getItem(historicalMatchSaveKey(fixture))).toBe(bytes);
});
