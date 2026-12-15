import { act, cleanup, fireEvent, render, renderHook, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useContractChaos } from '@/hooks/useContractChaos';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { hasPendingSaves } from '@/lib/safeStorage';
import { allOutcomes, RECENT_CLIENT_LIMIT, SAVE_KEY } from '@/lib/contractChaos';
import ContractChaos from '@/pages/ContractChaos';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/components/game/ResultScreen', () => ({ ResultScreen: () => null }));
vi.mock('@/components/game/RulesGate', () => ({ RulesGate: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));

const previous = { played: 7, best: 86, total: 401,
  daily: { date: '2026-12-14', score: 65, club: 'Old Club', verdict: 'Old verdict' } };

beforeEach(() => {
  localStorage.clear();
  vi.setSystemTime(new Date('2026-12-15T17:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.12);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
});

it('holds a refused countered signing and records it once after exact readback', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(previous));
  const mount = () => render(<MemoryRouter initialEntries={['/contract-chaos']}><ContractChaos /></MemoryRouter>);
  const view = mount();
  fireEvent.click(view.getByRole('button', { name: 'Deal me a client' }));
  fireEvent.click(view.getAllByRole('button', { name: /a year,/ })[0]);
  const client = view.getByText(/^For /).textContent!.match(/^For (.+?), \d+/)![1];
  const club = view.getByRole('heading', { level: 2 }).textContent!;
  fireEvent.click(view.getByRole('button', { name: 'Counter for a starting role' }));
  const attempts: string[] = [];
  const set = Storage.prototype.setItem;
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    if (key !== SAVE_KEY) return set.call(this, key, bytes);
    attempts.push(bytes);
  });
  fireEvent.click(view.getByRole('button', { name: 'Sign here' }));
  expect(view.queryByRole('heading', { name: 'Season 1 of 5' })).not.toBeInTheDocument();
  expect(view.getByRole('alert')).toHaveTextContent(/could not save/i);
  expect(view.getByRole('button', { name: 'All offers' })).toBeDisabled();
  expect(view.getByText('Starter promised at the lower wage.')).toBeVisible();
  expect(localStorage.getItem(SAVE_KEY)).toBe(JSON.stringify(previous));
  expect(hasPendingSaves()).toBe(true);
  expect(useGameCompletion).toHaveBeenLastCalledWith('contract-chaos', false, undefined);

  fireEvent.click(view.getByRole('button', { name: 'Retry signing' }));
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toBe(attempts[0]);
  blocked.mockRestore();
  fireEvent.click(view.getByRole('button', { name: 'Retry signing' }));
  expect(view.getByRole('heading', { name: 'Season 1 of 5' })).toBeVisible();
  expect(view.getByText(/starter, played/)).toBeVisible();
  expect(localStorage.getItem(SAVE_KEY)).toBe(attempts[0]);
  expect(hasPendingSaves()).toBe(false);
  expect(useGameCompletion).toHaveBeenLastCalledWith('contract-chaos', true, undefined);
  const accepted = JSON.parse(attempts[0]);
  expect(accepted.played).toBe(8);
  expect(accepted.daily).toEqual(previous.daily);
  expect(accepted.recent).toEqual([expect.objectContaining({ player: client, club, mode: 'free' })]);

  view.unmount();
  const reopened = mount();
  const history = within(reopened.getByRole('region', { name: 'Recent clients' }));
  fireEvent.click(history.getByText('Recent clients'));
  expect(history.getByText(client)).toBeVisible();
  expect(history.getByText(club)).toBeVisible();
  expect(history.getByText(accepted.recent[0].score + '/100')).toBeVisible();
  expect(useGameCompletion).toHaveBeenLastCalledWith('contract-chaos', false, undefined);
});

it('merges a refused Free Play signing into a newer save and expires only the oldest client records', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(previous));
  const held = renderHook(useContractChaos).result;
  act(() => held.current.start('free'));
  const heldScore = allOutcomes(held.current.deal!)[0].score;
  const set = Storage.prototype.setItem;
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    if (key === SAVE_KEY) throw new Error('Storage is full');
    set.call(this, key, bytes);
  });
  act(() => held.current.sign(0));
  expect(held.current.saveStatus).toBe('failed');
  blocked.mockRestore();

  const other = renderHook(useContractChaos).result;
  const newerScores = [];
  for (let i = 0; i < RECENT_CLIENT_LIMIT + 1; i++) {
    vi.mocked(Math.random).mockReturnValue((i + 4) / 20);
    act(() => other.current.start('free'));
    act(() => other.current.sign(0));
    newerScores.push(other.current.outcomes[0].score);
  }
  const lastRecords = other.current.save.recent;
  expect(lastRecords).toHaveLength(RECENT_CLIENT_LIMIT);
  act(() => held.current.retrySigning());
  act(() => held.current.retrySigning());
  const accepted = JSON.parse(localStorage.getItem(SAVE_KEY)!);
  expect(accepted.played).toBe(previous.played + RECENT_CLIENT_LIMIT + 2);
  expect(accepted.total).toBe(previous.total + newerScores.reduce((sum, score) => sum + score, heldScore));
  expect(accepted.best).toBe(Math.max(previous.best, heldScore, ...newerScores));
  expect(accepted.daily).toEqual(previous.daily);
  expect(accepted.recent).toEqual([expect.objectContaining({ score: heldScore, player: held.current.deal!.player.name }), ...lastRecords.slice(0, -1)]);
});

it('keeps the other tab’s accepted Daily when retrying a refused signature', () => {
  const held = renderHook(useContractChaos).result;
  act(() => held.current.start('daily'));
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { /* silently refused */ });
  act(() => held.current.sign(0));
  expect(held.current.saveStatus).toBe('failed');
  blocked.mockRestore();

  const other = renderHook(useContractChaos).result;
  act(() => other.current.start('daily'));
  act(() => other.current.sign(1));
  const accepted = localStorage.getItem(SAVE_KEY);
  act(() => held.current.retrySigning());
  expect(held.current.phase).toBe('menu');
  expect(held.current.signingNotice).toMatch(/already signed/);
  expect(held.current.save).toEqual(other.current.save);
  expect(localStorage.getItem(SAVE_KEY)).toBe(accepted);
  expect(useGameCompletion).toHaveBeenLastCalledWith('contract-chaos', false, undefined);
});

it('queues one signing per tab and awards the Daily only to the first lock holder', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
  const queue: (() => void)[] = [];
  const request = vi.fn((name: string, options: LockOptions, run: LockGrantedCallback) => new Promise(resolve => {
    queue.push(() => resolve(run({ name, mode: options.mode ?? 'exclusive' })));
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  try {
    const first = renderHook(useContractChaos).result;
    const second = renderHook(useContractChaos).result;
    act(() => { first.current.start('daily'); second.current.start('daily'); });
    act(() => { first.current.sign(0); first.current.sign(1); second.current.sign(1); });
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[0][0]).toBe(request.mock.calls[1][0]);
    expect(first.current.saveStatus).toBe('pending');
    expect(second.current.saveStatus).toBe('pending');
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    await act(async () => queue.shift()!());
    const accepted = localStorage.getItem(SAVE_KEY);
    expect(first.current.signed).toBe(0);
    expect(first.current.phase).toBe('career');
    await act(async () => queue.shift()!());
    expect(second.current.phase).toBe('menu');
    expect(second.current.save).toEqual(first.current.save);
    expect(first.current.save.played).toBe(1);
    expect(localStorage.getItem(SAVE_KEY)).toBe(accepted);
  } finally {
    if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
    else Reflect.deleteProperty(navigator, 'locks');
  }
});

it('adopts the recorded receipt after an uncertain readback without a second write', () => {
  const game = renderHook(useContractChaos).result;
  act(() => game.current.start('free'));
  const exact = allOutcomes(game.current.deal!);
  const get = Storage.prototype.getItem;
  const set = Storage.prototype.setItem;
  let miss = false;
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    set.call(this, key, bytes);
    if (key === SAVE_KEY) miss = true;
  });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
    if (key === SAVE_KEY && miss) { miss = false; return null; }
    return get.call(this, key);
  });
  act(() => game.current.sign(0));
  expect(game.current.phase).toBe('offer');
  expect(game.current.save.played).toBe(0);
  const accepted = localStorage.getItem(SAVE_KEY);
  act(() => game.current.retrySigning());
  expect(game.current.phase).toBe('career');
  expect(game.current.outcomes).toEqual(exact);
  expect(game.current.save.played).toBe(1);
  expect(localStorage.getItem(SAVE_KEY)).toBe(accepted);
  expect(writes.mock.calls.filter(([key]) => key === SAVE_KEY)).toHaveLength(1);
});

it.each([RECENT_CLIENT_LIMIT - 1, RECENT_CLIENT_LIMIT])('counts an uncertain signing once after %i newer clients', newer => {
  const held = renderHook(useContractChaos).result;
  act(() => held.current.start('free'));
  const realGet = Storage.prototype.getItem;
  const realSet = Storage.prototype.setItem;
  let miss = false;
  const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, bytes) {
    realSet.call(this, key, bytes);
    if (key === SAVE_KEY) miss = true;
  });
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
    if (key === SAVE_KEY && miss) { miss = false; return null; }
    return realGet.call(this, key);
  });
  act(() => held.current.sign(0));
  expect(held.current.saveStatus).toBe('failed');
  const originalReceipt = JSON.parse(localStorage.getItem(SAVE_KEY)!).recent[0];
  save.mockRestore();
  read.mockRestore();

  const other = renderHook(useContractChaos).result;
  for (let i = 0; i < newer; i++) {
    vi.mocked(Math.random).mockReturnValue((i + 2) / 13);
    act(() => other.current.start('free'));
    act(() => other.current.sign(0));
  }
  const latest = localStorage.getItem(SAVE_KEY);
  const receiptStillVisible = newer < RECENT_CLIENT_LIMIT;
  expect(other.current.save.recent.some(record => record.id === originalReceipt.id)).toBe(receiptStillVisible);
  vi.mocked(useGameCompletion).mockClear();
  act(() => held.current.retrySigning());
  expect(localStorage.getItem(SAVE_KEY)).toBe(latest);
  expect(held.current.save).toEqual(other.current.save);
  expect(held.current.save.played).toBe(newer + 1);
  expect(held.current.phase).toBe(receiptStillVisible ? 'career' : 'menu');
  if (!receiptStillVisible) expect(held.current.signingNotice).toMatch(/older than the recent client record/);
  expect(useGameCompletion).toHaveBeenLastCalledWith('contract-chaos', receiptStillVisible, undefined);
  expect(hasPendingSaves()).toBe(false);
});
