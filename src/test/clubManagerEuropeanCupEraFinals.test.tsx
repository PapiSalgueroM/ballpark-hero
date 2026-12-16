import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HistoricalMatchesScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import {
  beginHistoricalMatch, EUROPEAN_CUP_1974_MATCH, EUROPEAN_CUP_1984_MATCH, EUROPEAN_CUP_1992_MATCH,
  historicalMatchProgress, historicalMatchSaveKey, playHistoricalPeriod, playHistoricalShootout,
  readHistoricalMatch, type HistoricalFixture, type HistoricalMatch,
} from '@/lib/clubManagerHistoricalMatch';

afterEach(() => { cleanup(); localStorage.clear(); });

function levelAfterExtraTime(fixture: HistoricalFixture, seed: string, managed: HistoricalMatch['managed']) {
  const start = beginHistoricalMatch(seed, managed, fixture);
  expect(playHistoricalShootout(start)).toBeNull();
  const ninety = playHistoricalPeriod(start, 0, 'attack')!;
  expect(historicalMatchProgress(ninety, fixture).next).toBe('Play extra time');
  expect(playHistoricalShootout(ninety)).toBeNull();
  return playHistoricalPeriod(ninety, 1, 'balanced')!;
}

it('ends the 1974 first final at a required replay and keeps the actual replay score separate', () => {
  const fixture = EUROPEAN_CUP_1974_MATCH;
  const match = levelAfterExtraTime(fixture, '197405154252555346494e4c00000006', 'home');
  expect(fixture.start).toEqual({ minute: 45, homeGoals: 0, awayGoals: 0 });
  expect(historicalMatchProgress(match, fixture)).toEqual({ home: 2, away: 2, label: 'Replay required', next: undefined });
  expect(playHistoricalShootout(match)).toBeNull();
  expect(readHistoricalMatch(JSON.stringify({ ...match, shootout: { home: 4, away: 3 } }), fixture)).toBeNull();
  const bytes = JSON.stringify(match);
  localStorage.setItem(historicalMatchSaveKey(fixture), bytes);
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(view.getByRole('button', { name: 'Bayern Munich vs Atlético de Madrid' }));
  expect(view.getByLabelText('Simulated score')).toHaveTextContent('2-2 · Replay required');
  expect(view.getByText(/Recorded result Bayern Munich 1-1 Atlético de Madrid/)).toBeVisible();
  expect(view.getByText(/^Recorded replay on/)).toHaveTextContent('Recorded replay on 17 May 1974. Bayern Munich 4-0 Atlético de Madrid.');
  expect(view.queryByRole('button', { name: 'Play shootout' })).toBeNull();
  expect(localStorage.getItem(historicalMatchSaveKey(fixture))).toBe(bytes);
});

it('saves the 1984 penalties as their own result and refuses altered or duplicate kicks', async () => {
  const fixture = EUROPEAN_CUP_1984_MATCH;
  const match = levelAfterExtraTime(fixture, '19840530524f4d4546494e4c0000001b', 'away');
  expect(fixture.start).toEqual({ minute: 45, homeGoals: 1, awayGoals: 1 });
  expect(historicalMatchProgress(match, fixture)).toEqual({ home: 2, away: 2, label: 'Level after extra time', next: 'Play shootout' });
  const key = historicalMatchSaveKey(fixture);
  localStorage.setItem(key, JSON.stringify(match));
  const view = render(<HistoricalMatchesScreen onBack={() => {}} />);
  fireEvent.click(view.getByRole('button', { name: 'Liverpool vs AS Roma' }));
  expect(view.queryByRole('group', { name: 'Match approach' })).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Play shootout' }));
  expect(await view.findByText('Simulated shootout Liverpool 4-5 AS Roma.')).toBeVisible();
  expect(view.getByLabelText('Simulated score')).toHaveTextContent('2-2 · After penalties');
  expect(view.getByText('Recorded shootout Liverpool 4-2 AS Roma.')).toBeVisible();
  const saved = readHistoricalMatch(localStorage.getItem(key)!, fixture)!;
  expect(saved).toEqual({ ...match, shootout: { home: 4, away: 5 } });
  expect(readHistoricalMatch(JSON.stringify({ ...saved, shootout: { home: 5, away: 5 } }), fixture)).toBeNull();
  expect(readHistoricalMatch(JSON.stringify(saved), EUROPEAN_CUP_1992_MATCH)).toBeNull();
  expect(playHistoricalShootout(saved)).toBeNull();
  expect(playHistoricalPeriod(saved, 2, 'attack')).toBeNull();
});

it('allows a regulation or extra-time winner at Wembley and opens penalties only for a 120-minute tie', () => {
  const fixture = EUROPEAN_CUP_1992_MATCH;
  const labels = new Set<string>();
  for (let i = 0; i < 64; i++) {
    const start = beginHistoricalMatch(i.toString(16).padStart(32, '0'), 'away', fixture);
    expect(historicalMatchProgress(start, fixture)).toMatchObject({ home: 0, away: 0, label: 'Half-time' });
    const ninety = playHistoricalPeriod(start, 0, 'balanced')!;
    const extraTime = playHistoricalPeriod(ninety, 1, 'balanced');
    const match = extraTime ?? ninety;
    const progress = historicalMatchProgress(match, fixture);
    labels.add(progress.label);
    expect(Boolean(playHistoricalShootout(match))).toBe(Boolean(extraTime && progress.home === progress.away));
  }
  expect([...labels].sort()).toEqual(['After extra time', 'Full-time', 'Level after extra time']);
});
