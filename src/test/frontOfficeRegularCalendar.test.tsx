import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { mulberry32 } from '@/lib/leagueCore';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const routes = [
  { sport: 'mlb', Board: MlbFrontOfficeBoard, team: /New York Yankees/, endOfRound: '2026-03-31', opening: '2026-03-25', finalDay: '2026-09-27' },
  { sport: 'nhl', Board: NhlFrontOfficeBoard, team: /Boston Bruins/, endOfRound: '2026-10-08', opening: '2026-09-29', finalDay: '2027-04-10' },
] as const;

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

function dates(region: HTMLElement) {
  return [...region.querySelectorAll('time')].map(time => time.dateTime);
}

it.each(routes)('holds the $sport modeled round dates through save and reload', async ({ sport, Board, team, endOfRound, opening, finalDay }) => {
  vi.spyOn(Math, 'random').mockImplementation(mulberry32(62));
  const key = `${sport}-front-office-save-v1`;
  const read = () => localStorage.getItem(key);
  const page = render(<Board />);
  fireEvent.click(page.getByRole('button', { name: team }));
  await waitFor(() => expect(read()).not.toBeNull());
  expect(JSON.parse(read()!).league.regularCalendar).toEqual({ v: 1, sport, opening, finalDay });
  expect(dates(page.getByRole('group', { name: 'Upcoming modeled round window' }))).toEqual([opening, endOfRound]);
  const answer = page.container.querySelector<HTMLElement>('[data-gm-press] button');
  if (answer) fireEvent.click(answer);
  fireEvent.click(page.getByText('Play', { exact: true }));
  fireEvent.click(await page.findByRole('button', { name: /^Play Round 1\b/ }));
  await waitFor(() => expect(JSON.parse(read()!).league.round).toBe(2));
  const result = page.getByRole('region', { name: 'Round results' });
  expect(dates(within(result).getByLabelText('Modeled round window'))).toEqual([opening, endOfRound]);
  const accepted = read()!;
  cleanup();

  const restored = render(<Board />);
  fireEvent.click(await restored.findByText('Play', { exact: true }));
  const reopened = await restored.findByRole('region', { name: 'Round results' });
  expect(dates(within(reopened).getByLabelText('Modeled round window'))).toEqual([opening, endOfRound]);
  expect(read()).toBe(accepted);
  cleanup();

  const legacy = JSON.parse(accepted);
  delete legacy.league.regularCalendar;
  const legacyBytes = JSON.stringify(legacy);
  localStorage.setItem(key, legacyBytes);
  const older = render(<Board />);
  fireEvent.click(await older.findByText('Play', { exact: true }));
  const olderResult = within(await older.findByRole('region', { name: 'Round results' }));
  expect(olderResult.getByRole('list', { name: 'Game outcomes' }).children).toHaveLength(sport === 'mlb' ? 6 : 4);
  expect(olderResult.queryByLabelText('Modeled round window')).toBeNull();
  expect(read()).toBe(legacyBytes);
}, 15000);
