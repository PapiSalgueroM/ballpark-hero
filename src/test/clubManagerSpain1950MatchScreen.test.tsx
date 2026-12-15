import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import ClubManagerEntry from '@/pages/ClubManagerEntry';
import { HistoricalMatchScreen } from '@/components/club-manager/HistoricalMatchesScreen';
import { beginHistoricalMatch, playHistoricalPeriod, readHistoricalMatch, historicalMatchSaveKey, SPAIN_1950_MATCH_SAVE, SPAIN_1950_MATCHES } from '@/lib/clubManagerHistoricalMatch';
import { parkedKey, SAVE_KEY, SLOTS_INDEX_KEY } from '@/lib/clubManagerSaveKeys';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

it('opens the round directly from the cold route and resumes each fixture without changing the other one', async () => {
  const view = render(<HelmetProvider><MemoryRouter initialEntries={['/club-manager']}><ClubManagerEntry /></MemoryRouter></HelmetProvider>);
  fireEvent.click(await view.findByRole('button', { name: /^Historical matches/ }));
  await view.findByRole('heading', { name: 'Historical matches' });
  for (const fixture of SPAIN_1950_MATCHES) {
    expect(view.getByRole('button', { name: `${fixture.home} vs ${fixture.away}` })).toBeVisible();
  }
  const get = (name: string) => view.getByRole('button', { name });
  const first = SPAIN_1950_MATCHES[0];
  const second = SPAIN_1950_MATCHES[1];
  for (const fixture of [first, second]) {
    fireEvent.click(get(`${fixture.home} vs ${fixture.away}`));
    fireEvent.click(get(`Manage ${fixture.home}`));
    await view.findByText('0-0 · Kickoff');
    fireEvent.click(get('Play first half'));
    await view.findByText(/Half-time/);
    fireEvent.click(get('Back to historical matches'));
  }
  const otherBytes = localStorage.getItem(historicalMatchSaveKey(second));
  const firstBytes = localStorage.getItem(historicalMatchSaveKey(first));
  expect(readHistoricalMatch(firstBytes!, second)).toBeNull();
  fireEvent.click(get(`${first.home} vs ${first.away}`));
  expect(view.getByText(/Half-time/)).toBeVisible();
  fireEvent.click(get('Play second half'));
  await view.findByText('Recorded result CD Alcoyano 3-3 Real Santander.');
  expect(localStorage.getItem(historicalMatchSaveKey(second))).toBe(otherBytes);
  expect(localStorage.getItem(SAVE_KEY)).toBeNull();
});

it('reopens the exact match after no-op, two halves and reload without taking a regular slot', async () => {
  const regular = new Map([[SAVE_KEY, 'live-manager'], [parkedKey(2), 'second-manager'], [parkedKey(3), 'third-manager'],
    [SLOTS_INDEX_KEY, JSON.stringify({ v: 1, active: 1 })]]);
  for (const [key, value] of regular) localStorage.setItem(key, value);
  const back = vi.fn();
  const view = render(<HistoricalMatchScreen onBack={back} />);
  fireEvent.click(view.getByText('Original starting lineups'));
  const home = within(view.getByRole('list', { name: 'Atlético de Bilbao starting XI' }));
  const away = within(view.getByRole('list', { name: 'Atlético de Madrid starting XI' }));
  expect(home.getAllByRole('listitem')).toHaveLength(11);
  expect(away.getAllByRole('listitem')).toHaveLength(11);
  expect(home.getByText('Cayetano · Goalkeeper')).toBeVisible();
  expect(away.getByText('Marcel Domingo · Goalkeeper')).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: 'Manage Atlético de Madrid' }));
  await view.findByText('0-0 · Kickoff');
  const opening = localStorage.getItem(SPAIN_1950_MATCH_SAVE)!;
  const before = readHistoricalMatch(opening)!;
  const half = playHistoricalPeriod(before, 0, 'balanced')!;

  const set = Storage.prototype.setItem;
  const noOp = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    if (key !== SPAIN_1950_MATCH_SAVE) set.call(this, key, bytes);
  });
  fireEvent.click(view.getByRole('button', { name: 'Play first half' }));
  await view.findByText('This action could not be saved. Try again.');
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(opening);
  expect(view.getByText('0-0 · Kickoff')).toBeVisible();
  noOp.mockRestore();
  fireEvent.click(view.getByRole('button', { name: 'Play first half' }));
  await view.findByRole('button', { name: 'Play second half' });
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(JSON.stringify(half));
  view.unmount();

  const reopened = render(<HistoricalMatchScreen onBack={back} />);
  fireEvent.click(reopened.getByRole('button', { name: /^Attack$/ }));
  fireEvent.click(reopened.getByRole('button', { name: 'Play second half' }));
  await reopened.findByText(/Recorded result Atlético de Bilbao 4-0 Atlético de Madrid/);
  const final = playHistoricalPeriod(half, 1, 'attack')!;
  expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(JSON.stringify(final));
  expect(reopened.getByText(/Full-time/)).toBeVisible();
  fireEvent.click(reopened.getByRole('button', { name: 'Back to Club Manager' }));
  expect(back).toHaveBeenCalledOnce();
  for (const [key, value] of regular) expect(localStorage.getItem(key)).toBe(value);
});

it('keeps the first accepted half when two views queue different tactics for the same match', async () => {
  const opening = beginHistoricalMatch('00000000000000000000000000000001', 'home');
  const openingBytes = JSON.stringify(opening);
  localStorage.setItem(SPAIN_1950_MATCH_SAVE, openingBytes);
  const queued: { name: string; release: () => void }[] = [];
  const previous = Object.getOwnPropertyDescriptor(navigator, 'locks');
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request: (name: string, _options: unknown, callback: () => void) => new Promise<void>(resolve => {
      queued.push({ name, release: () => { callback(); resolve(); } });
    }),
  } });
  try {
    const first = within(render(<HistoricalMatchScreen onBack={() => {}} />).container);
    const second = within(render(<HistoricalMatchScreen onBack={() => {}} />).container);
    fireEvent.click(first.getByRole('button', { name: /^Attack$/ }));
    fireEvent.click(first.getByRole('button', { name: 'Play first half' }));
    fireEvent.click(second.getByRole('button', { name: /^Defend$/ }));
    fireEvent.click(second.getByRole('button', { name: 'Play first half' }));
    expect(queued.map(job => job.name)).toEqual([`dukb-career-save:${SPAIN_1950_MATCH_SAVE}`, `dukb-career-save:${SPAIN_1950_MATCH_SAVE}`]);
    expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(openingBytes);
    await act(async () => queued.shift()!.release());
    const accepted = playHistoricalPeriod(opening, 0, 'attack');
    expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(JSON.stringify(accepted));
    await act(async () => queued.shift()!.release());
    expect(second.getByText('Another tab changed this match. This is the latest save.')).toBeVisible();
    expect(second.getByRole('button', { name: 'Play second half' })).toBeEnabled();
    expect(localStorage.getItem(SPAIN_1950_MATCH_SAVE)).toBe(JSON.stringify(accepted));
  } finally {
    if (previous) Object.defineProperty(navigator, 'locks', previous);
    else Reflect.deleteProperty(navigator, 'locks');
  }
});
