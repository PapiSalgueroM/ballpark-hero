import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { leanCareer, loadCareer, startCareer, trimCareer, type H2HEntry } from '@/lib/clubManager';
import { ManagerMeetings } from '@/components/club-manager/ManagerMeetings';

afterEach(cleanup);

function career() {
  const state = startCareer('Everton');
  const meetings: H2HEntry[] = [
    { opp: 'Arsenal', season: 1, home: true, score: '2-0', res: 'W', comp: 'league' },
    { opp: 'Arsenal', season: 1, home: false, score: '2-2', res: 'D', comp: 'league' },
    { opp: 'Liverpool', season: 1, home: true, score: '0-1', res: 'L', comp: 'league' },
    { opp: 'Arsenal', season: 2, home: null, score: '1-1', res: 'W', comp: 'cup' },
  ];
  return { ...state, season: 2, startYear: 2015, h2h: meetings,
    careerStats: { ...state.careerStats, played: meetings.length, wins: 2, draws: 1, losses: 1 } };
}

it('filters saved meetings across seasons, keeps a level cup win and resets the competition when switching rivals', async () => {
  const state = career();
  const before = JSON.stringify(state);
  render(<ManagerMeetings career={state} />);
  fireEvent.click(screen.getByText('Head to head'));
  const opponent = await screen.findByLabelText('Manager opponent');
  const list = within(screen.getByRole('list', { name: 'Manager meetings' }));
  expect(list.getAllByRole('listitem')).toHaveLength(3);
  expect(list.getAllByRole('listitem')[0]).toHaveTextContent('Season 2 · Started 2016 · Neutral');
  expect(list.getByText('W 1-1')).toBeVisible();
  expect(screen.getByText(/W 2 · D 1 · L 0/)).toBeVisible();
  const filter = screen.getByLabelText('Filter meetings by competition');
  fireEvent.change(filter, { target: { value: 'league' } });
  expect(list.getAllByRole('listitem')).toHaveLength(2);
  expect(list.getByText(/2015 · Away/)).toBeVisible();
  fireEvent.change(filter, { target: { value: 'cup' } });
  expect(list.getAllByRole('listitem')).toHaveLength(1);
  fireEvent.change(opponent, { target: { value: 'Liverpool' } });
  expect(screen.queryByLabelText('Filter meetings by competition')).toBeNull();
  expect(list.getByText('L 0-1')).toBeVisible();
  expect(screen.queryByText(/Some games are missing/)).toBeNull();
  expect(JSON.stringify(state)).toBe(before);
});

it('explains the six retained games in a compressed manager save and preserves the original book', async () => {
  const state = startCareer('Everton');
  state.h2h = Array.from({ length: 10 }, (): H2HEntry => ({
    opp: 'Liverpool', season: 1, home: true, score: '0-0', res: 'D', comp: 'league',
  }));
  state.careerStats = { ...state.careerStats, played: 10, draws: 10 };
  const full = trimCareer(state);
  const small = loadCareer(JSON.stringify(leanCareer(state)))!;
  expect(small.h2h).toHaveLength(6);
  const before = JSON.stringify(small);
  render(<ManagerMeetings career={small} />);
  fireEvent.click(screen.getByText('Head to head'));
  expect(await screen.findByText(/Some games are missing/)).toBeVisible();
  expect(screen.getByText(/W 0 · D 6 · L 0/)).toBeVisible();
  expect(full.h2h).toHaveLength(10);
  expect(JSON.stringify(small)).toBe(before);
});

it('leaves dates out when the start is unknown and ignores future and contradictory records', async () => {
  const state = career();
  state.h2h.push({ ...state.h2h[0], season: 3 }, { ...state.h2h[0], score: '0-4' });
  const { rerender } = render(<ManagerMeetings career={{ ...state, startYear: undefined }} />);
  fireEvent.click(screen.getByText('Head to head'));
  expect(await screen.findByText(/Some games are missing/)).toBeVisible();
  expect(screen.queryByText(/Started/)).toBeNull();
  expect(screen.queryByText('W 0-4')).toBeNull();
  expect(screen.getByText(/W 2 · D 1 · L 0/)).toBeVisible();
  rerender(<ManagerMeetings career={{ ...state, h2h: undefined }} />);
  expect(screen.queryByText('Head to head')).toBeNull();
});
