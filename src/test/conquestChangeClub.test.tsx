import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ImperialismBoardShared from '@/components/conquest/ImperialismBoardShared';
import { SOCCER_CONQUEST_GAME, SOCCER_CONQUEST_MAP, SOCCER_IMPERIALISM } from '@/data/soccerConquest';
import { dailyConquestRng, loadDailyRun, saveDailyRun } from '@/lib/conquestDaily';
import { dailyRunRecord, featuredPairing, playRound, startRun } from '@/lib/conquestRun';
import { getTodayET } from '@/lib/dateUtils';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const mount = () => render(<MemoryRouter><ImperialismBoardShared
  sport={SOCCER_IMPERIALISM} map={SOCCER_CONQUEST_MAP} game={SOCCER_CONQUEST_GAME}
/></MemoryRouter>);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('changes an opening club and locks the chosen club after the first result', () => {
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: /^Arsenal / }));
  const today = getTodayET();
  expect(loadDailyRun('soccer', today)).toMatchObject({ team: 'ARS', picks: [] });
  fireEvent.click(view.getByRole('button', { name: 'Change club' }));
  expect(loadDailyRun('soccer', today)).toMatchObject({ team: 'ARS', picks: [] });
  fireEvent.click(view.getByRole('button', { name: /^Liverpool / }));
  expect(loadDailyRun('soccer', today)).toMatchObject({ team: 'LIV', picks: [] });
  const preview = view.container.querySelector<HTMLElement>('[data-conquest-call]')!;
  fireEvent.click(preview.querySelector('[data-conquest-pick]')!);
  fireEvent.click(within(preview).getByRole('button', { name: /^Play / }));
  expect(view.queryByRole('button', { name: 'Change club' })).toBeNull();
  expect(loadDailyRun('soccer', today)?.picks).toHaveLength(1);
});

it('preserves a first result recorded in another tab after opening the picker', () => {
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: /^Arsenal / }));
  fireEvent.click(view.getByRole('button', { name: 'Change club' }));
  const today = getTodayET();
  const rng = dailyConquestRng('soccer', today);
  const run = startRun(SOCCER_IMPERIALISM, 'ARS', rng);
  const pick = featuredPairing(SOCCER_IMPERIALISM, run)![0];
  const saved = dailyRunRecord(playRound(SOCCER_IMPERIALISM, run, pick, rng));
  saveDailyRun('soccer', saved, today);
  fireEvent.click(view.getByRole('button', { name: /^Liverpool / }));
  expect(loadDailyRun('soccer', today)).toEqual(saved);
  expect(view.container.querySelector('[data-conquest-status]')).toHaveTextContent('Arsenal');
  expect(view.queryByRole('button', { name: 'Change club' })).toBeNull();
});
