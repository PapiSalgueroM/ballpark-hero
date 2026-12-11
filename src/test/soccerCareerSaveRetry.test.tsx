import { Component, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
/* Round 1047: the page loads the training ground when it is opened (a lazy
   chunk). Importing it here keeps it in the module cache, so the press and
   the load settle inside one act (openTraining below). */
import '@/components/soccer-career/TrainingPanel';
import '@/components/SaveMovedNotice';

vi.mock('@/lib/completions', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
  getCurrentPlayerName: () => 'Save Tester',
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn(), loading: false }) }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('sonner', () => ({ toast: Object.assign(() => undefined, { success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn(), dismiss: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = (): unknown => new Proxy(() => undefined, {
    get(_target, prop) {
      if (prop === 'then') return (ok: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
      if (typeof prop === 'symbol') return undefined;
      return () => chain();
    },
    apply() { return chain(); },
  });
  return {
    supabase: { from: () => chain(), rpc: () => chain(), functions: { invoke: async () => ({ data: null, error: null }) } },
    SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key',
  };
});
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/PostGameStats', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: ({ score }: { score: string }) => <p data-testid="share-score">{score}</p> }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthModal', () => ({ AuthModal: () => null }));
vi.mock('@/components/soccer-career/AppearanceBuilder', () => ({ default: () => null }));
vi.mock('@/components/soccer-career/PlayerAvatar', () => ({ default: () => null }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => <select value={value} onChange={e => onValueChange(e.target.value)}>{children}</select>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
  SelectGroup: ({ children }: any) => <>{children}</>,
  SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

import * as E from '@/lib/soccerCareerEngine';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';
import { isSoccerCareerSave } from '@/lib/soccerCareerSave';
import { restoreSoccerCareerCheckpoint } from '@/lib/soccerCareerCheckpoint';
import { recordCompletion, recordActivity, recordStreakDay } from '@/lib/completions';
import { toast } from 'sonner';
import SoccerCareer from '@/pages/SoccerCareer';

const KEY = 'soccerCareerSave', OTHER = 'other-career-save';
const CHECKPOINT = `dukb-soccer-checkpoint:${KEY}`;
/* Round 1330: the save fence's own key. A refused save puts it back as it was
   (a removeItem when it was absent), so the removes below are narrowed to the
   save's key and the fence key is checked to read what it read before. */
const FENCE = 'dukb-fence:soccerCareerSave';
const notice = 'Your latest progress could not be saved. Keep this tab open, then try again.';
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const read = (): E.CareerState => JSON.parse(localStorage.getItem(KEY)!);
const nativeCareer = () => E.initCareer('Write Tester', 'England', 'CM', '2020-24', { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, reflexes: 70 }, 70, 2020, E.FALLBACK_CLUBS, null, 88);
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p>TEST: route crashed</p> : this.props.children; }
}
function mount(saved = nativeCareer(), refused = false) {
  const raw = JSON.stringify(saved), originalSet = Storage.prototype.setItem;
  localStorage.setItem(KEY, raw); localStorage.setItem(OTHER, 'untouched progress');
  let blocked = refused;
  let checkpointBlocked = false;
  const attempts: string[] = [];
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === KEY) { attempts.push(value); if (blocked) throw new DOMException('Save refused', 'QuotaExceededError'); }
    if (key === CHECKPOINT && checkpointBlocked) throw new DOMException('Checkpoint refused', 'QuotaExceededError');
    originalSet.call(this, key, value);
  });
  const removes = vi.spyOn(Storage.prototype, 'removeItem');
  const view = render(<HelmetProvider><MemoryRouter><Boundary><SoccerCareer /></Boundary></MemoryRouter></HelmetProvider>);
  return { view, raw, attempts, writes, removes, refuse: (value: boolean) => { blocked = value; },
    refuseCheckpoint: () => { checkpointBlocked = true; } };
}
const warning = (view: ReturnType<typeof render>) => view.container.querySelector('[data-soccer-save-status="failed"]');
function assertWarning(view: ReturnType<typeof render>) {
  expect(warning(view)).toHaveAttribute('role', 'alert'); expect(warning(view)).toHaveTextContent(notice);
  expect(view.queryByRole('button', { name: 'Retry save' })).toBeEnabled();
  expect(view.queryByText('TEST: route crashed')).toBeNull();
}
function pressNext(view: ReturnType<typeof render>) {
  const button = view.container.querySelector('[data-career-action-bar] button');
  expect(button).toBeInstanceOf(HTMLButtonElement); fireEvent.click(button!);
}
function retry(view: ReturnType<typeof render>) { fireEvent.click(view.getByRole('button', { name: 'Retry save' })); }
let restoreLockManager: (() => void) | undefined;
function queueSaveLocks() {
  const queue: (() => void)[] = [];
  const refusals: (() => void)[] = [];
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
  const request = vi.fn((name: string, options: LockOptions, callback: LockGrantedCallback) => new Promise((resolve, reject) => {
    queue.push(() => {
      try { resolve(callback({ name, mode: options.mode ?? 'exclusive' })); }
      catch (error) { reject(error); }
    });
    refusals.push(() => reject(new DOMException('Lock refused', 'SecurityError')));
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  restoreLockManager = () => {
    if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
    else Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
  };
  return {
    pending: () => queue.length,
    async settleNext(granted = true) {
      const grant = queue.shift();
      const refuse = refusals.shift();
      expect(grant).toBeTypeOf('function');
      await act(async () => { if (granted) grant!(); else refuse!(); });
    },
  };
}
function noReplay() {
  expect(Math.random).not.toHaveBeenCalled(); expect(recordActivity).not.toHaveBeenCalled(); expect(recordStreakDay).not.toHaveBeenCalled();
}
function clearReplayCounts() { vi.mocked(Math.random).mockClear(); vi.mocked(recordActivity).mockClear(); vi.mocked(recordStreakDay).mockClear(); }
/* The three tests that bank a sprint through the page take three to four
   seconds alone (25 presses, each a render of the whole page), so they carry
   a twenty second limit: on a busy machine five was not enough. */
async function openTraining(view: ReturnType<typeof render>) {
  await act(async () => {
    fireEvent.click(view.getByRole('button', { name: 'Open the training ground' }));
    await import('@/components/soccer-career/TrainingPanel');
  });
}
async function bankSprint(view: ReturnType<typeof render>) {
  await openTraining(view);
  fireEvent.click(view.getByRole('button', { name: /Sprint Burst/ }));
  fireEvent.click(view.getByRole('button', { name: /Tap to start the 5 second sprint/ }));
  for (let i = 0; i < 25; i++) fireEvent.click(view.getByRole('button', { name: /GO GO GO/ }));
  act(() => { vi.advanceTimersByTime(5000); });
  expect(view.container.querySelector('[data-training-score]')).toHaveTextContent('80');
  fireEvent.click(view.getByRole('button', { name: 'Bank the session' }));
  fireEvent.click(view.getByRole('button', { name: 'Back to your career' }));
}
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-07T12:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.52); vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); window.scrollTo = vi.fn();
});
afterEach(() => { cleanup(); restoreLockManager?.(); restoreLockManager = undefined; vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Soccer Career locked writes', () => {
  it('waits for the slot lock before first saving a player from the creator', async () => {
    const locks = queueSaveLocks();
    const player = nativeCareer();
    render(<HelmetProvider><MemoryRouter><Boundary><SoccerCareer entry={{ started: player }} /></Boundary></MemoryRouter></HelmetProvider>);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(settlePendingSaves()).toBe(false);
    expect(locks.pending()).toBe(1);
    await locks.settleNext();
    expect(read().playerName).toBe(player.playerName);
    expect(read().age).toBe(player.age);
    expect(localStorage.getItem(FENCE)).toBe('1');
    expect(hasPendingSaves()).toBe(false);
  });

  it('blocks an automatic reload while a turn waits and saves that turn once', async () => {
    const locks = queueSaveLocks();
    const m = mount();
    expect(m.attempts).toHaveLength(0);
    expect(localStorage.getItem(KEY)).toBe(m.raw);
    await locks.settleNext();
    const before = localStorage.getItem(KEY);
    const generation = Number(localStorage.getItem(FENCE));
    expect(JSON.parse(before!).saveVersion).toBe(1);
    expect(Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
      .some(key => key && key !== KEY && localStorage.getItem(key) === m.raw)).toBe(true);

    pressNext(m.view);
    expect(localStorage.getItem(KEY)).toBe(before);
    expect(hasPendingSaves()).toBe(true);
    expect(settlePendingSaves()).toBe(false);
    expect(locks.pending()).toBe(1);
    await locks.settleNext();

    expect(read().age).toBe(17);
    expect(Number(localStorage.getItem(FENCE))).toBe(generation + 1);
    expect(m.attempts).toHaveLength(2);
    expect(settlePendingSaves()).toBe(true);
  });

  it('preserves the newer bytes that were written before a queued turn receives the lock', async () => {
    const locks = queueSaveLocks();
    const m = mount();
    await locks.settleNext();
    const generation = localStorage.getItem(FENCE);
    pressNext(m.view);
    const replacement = JSON.stringify({ ...read(), netWorth: 12345 });
    localStorage.setItem(KEY, replacement);
    await locks.settleNext();

    expect(localStorage.getItem(KEY)).toBe(replacement);
    expect(localStorage.getItem(FENCE)).toBe(generation);
    await act(async () => { await import('@/components/SaveMovedNotice'); });
    expect(m.view.getByTestId('save-moved-notice')).toHaveTextContent('This slot changed. Reload to open the saved career.');
    expect(hasPendingSaves()).toBe(false);
  });

  it('retries a refused lock and a refused storage write without replaying the season', async () => {
    const locks = queueSaveLocks();
    const m = mount();
    await locks.settleNext();
    const before = localStorage.getItem(KEY);
    const generation = Number(localStorage.getItem(FENCE));
    pressNext(m.view);
    await locks.settleNext(false);
    assertWarning(m.view);
    expect(m.attempts).toHaveLength(1);
    expect(localStorage.getItem(KEY)).toBe(before);

    m.refuse(true);
    retry(m.view);
    await locks.settleNext();
    assertWarning(m.view);
    expect(m.attempts).toHaveLength(2);
    expect(Number(localStorage.getItem(FENCE))).toBe(generation);

    clearReplayCounts();
    m.refuse(false);
    retry(m.view);
    await locks.settleNext();
    expect(read().age).toBe(17);
    expect(m.attempts).toHaveLength(3);
    expect(Number(localStorage.getItem(FENCE))).toBe(generation + 1);
    expect(warning(m.view)).toBeNull();
    noReplay();
  });

  it('can save only the latest mounted snapshot when two turns are already queued', async () => {
    const locks = queueSaveLocks();
    const started = E.choosePostRetirement(E.manualRetire(nativeCareer()), 'pundit', E.FALLBACK_CLUBS);
    const m = mount(started);
    await locks.settleNext();
    const before = localStorage.getItem(KEY);
    const generation = Number(localStorage.getItem(FENCE));
    const advance = () => fireEvent.click(m.view.getByRole('button', { name: /Praise a Rising Star/ }));
    advance();
    advance();
    expect(locks.pending()).toBe(2);
    await locks.settleNext();
    expect(localStorage.getItem(KEY)).toBe(before);
    await locks.settleNext();
    expect(read().punditState?.season).toBe(2);
    expect(Number(localStorage.getItem(FENCE))).toBe(generation + 1);
  });

  it('keeps a checked recovery copy and only resets the active career after its lock grants', async () => {
    const locks = queueSaveLocks();
    const m = mount();
    await locks.settleNext();
    const before = localStorage.getItem(KEY);
    const generation = Number(localStorage.getItem(FENCE));
    fireEvent.click(m.view.getByRole('button', { name: /New Career/ }));
    fireEvent.click(m.view.getByRole('button', { name: 'Keep Copy & Start Over' }));
    expect(localStorage.getItem(KEY)).toBe(before);
    expect(m.view.queryByText('Create Your Player')).toBeNull();
    await locks.settleNext();

    expect(localStorage.getItem(KEY)).toBeNull();
    expect(Number(localStorage.getItem(FENCE))).toBe(generation + 1);
    expect(Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
      .some(key => key && key !== KEY && localStorage.getItem(key) === before)).toBe(true);
    expect(m.view.getByText('Create Your Player')).toBeVisible();
    expect(hasPendingSaves()).toBe(false);
  });

  it.each([false, true])('checks unreadable bytes after waiting for their deletion lock (changed: %s)', async changed => {
    const locks = queueSaveLocks();
    localStorage.setItem(KEY, '{');
    const view = render(<HelmetProvider><MemoryRouter><Boundary><SoccerCareer /></Boundary></MemoryRouter></HelmetProvider>);
    fireEvent.click(view.getByRole('button', { name: 'Delete unusable save' }));
    expect(localStorage.getItem(KEY)).toBe('{');
    expect(hasPendingSaves()).toBe(true);
    const replacement = JSON.stringify(nativeCareer());
    if (changed) localStorage.setItem(KEY, replacement);
    await locks.settleNext();
    expect(localStorage.getItem(KEY)).toBe(changed ? replacement : null);
    expect(localStorage.getItem(FENCE)).toBe(changed ? null : '1');
    expect(hasPendingSaves()).toBe(false);
  });
});

describe('Soccer Career failed write recovery', () => {
  it('keeps the last verified season only when a newer season save succeeds', async () => {
    const m = mount();
    expect(localStorage.getItem(CHECKPOINT)).toBeNull();
    await bankSprint(m.view);
    const before = localStorage.getItem(KEY);
    expect(before).not.toBeNull();
    expect(localStorage.getItem(CHECKPOINT)).toBeNull();
    m.refuse(true);
    pressNext(m.view);
    assertWarning(m.view);
    expect(localStorage.getItem(KEY)).toBe(before);
    expect(localStorage.getItem(CHECKPOINT)).toBeNull();
    m.refuse(false);
    retry(m.view);
    expect(read().age).toBe(17);
    expect(localStorage.getItem(CHECKPOINT)).toBe(before);
    expect(warning(m.view)).toBeNull();
  }, 20000);

  it('keeps the held checkpoint if the browser refuses its replacement after a later season', () => {
    const started = E.choosePostRetirement(E.manualRetire(nativeCareer()), 'pundit', E.FALLBACK_CLUBS);
    const m = mount(started), first = localStorage.getItem(KEY);
    const advance = () => fireEvent.click(m.view.getByRole('button', { name: /Praise a Rising Star/ }));
    advance();
    expect(read().punditState).toMatchObject({ season: 1, predictions: [] });
    expect(localStorage.getItem(CHECKPOINT)).toBe(first);
    m.refuseCheckpoint();
    advance();
    expect(read().punditState?.season).toBe(2);
    expect(localStorage.getItem(CHECKPOINT)).toBe(first);
    expect(warning(m.view)).toBeNull();
  });

  it('keeps the restored career and old bytes while showing a persistent save warning and one toast', () => {
    const m = mount(nativeCareer(), true); assertWarning(m.view);
    expect(m.view.container.textContent).toContain('Write Tester'); expect(m.view.queryByText('Create Your Player')).toBeNull();
    expect(localStorage.getItem(KEY)).toBe(m.raw); expect(localStorage.getItem(OTHER)).toBe('untouched progress');
    expect(m.attempts).toHaveLength(1); expect(m.removes).not.toHaveBeenCalledWith(KEY); expect(localStorage.getItem(FENCE)).toBeNull();
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(notice, expect.objectContaining({ position: 'top-center' })); expect(recordCompletion).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(30000); }); assertWarning(m.view); expect(m.attempts).toHaveLength(1);
  });
  it('keeps repeated refused retries visible without replaying progress or repeating the toast', () => {
    const m = mount(nativeCareer(), true); clearReplayCounts();
    retry(m.view); retry(m.view); assertWarning(m.view);
    expect(m.attempts).toHaveLength(3); expect(new Set(m.attempts).size).toBe(1); expect(localStorage.getItem(KEY)).toBe(m.raw);
    expect(m.removes).not.toHaveBeenCalledWith(KEY); expect(localStorage.getItem(FENCE)).toBeNull(); expect(toast.error).toHaveBeenCalledTimes(1); noReplay(); expect(recordCompletion).not.toHaveBeenCalled();
  });
  it('retries the actually earned training result exactly once and restores it on the next mount', async () => {
    const m = mount(), before = read(), oldBytes = localStorage.getItem(KEY), expected = copy(E.applyTrainingResult(copy(before), 'pace', 80));
    const fenceBefore = localStorage.getItem(FENCE); expect(fenceBefore).not.toBeNull();
    m.refuse(true); await bankSprint(m.view); assertWarning(m.view); expect(localStorage.getItem(FENCE)).toBe(fenceBefore);
    expect(localStorage.getItem(KEY)).toBe(oldBytes); expect(JSON.parse(m.attempts[m.attempts.length - 1])).toEqual(expected);
    expect(expected.statBoostNextSeason.pace).toBe((before.statBoostNextSeason.pace || 0) + 2); const attempts = m.attempts.length;
    clearReplayCounts(); m.refuse(false); retry(m.view);
    expect(m.attempts).toHaveLength(attempts + 1); expect(read()).toEqual(expected); expect(warning(m.view)).toBeNull(); noReplay();
    expect(recordCompletion).not.toHaveBeenCalled(); expect(m.removes).not.toHaveBeenCalledWith(KEY);
    m.view.unmount(); vi.restoreAllMocks(); vi.spyOn(Math, 'random').mockReturnValue(0.52);
    const restored = mount(read()); expect(read()).toEqual(expected); expect(warning(restored.view)).toBeNull();
    await openTraining(restored.view);
    expect(restored.view.queryByText('Already trained this season')).toBeVisible(); expect(recordCompletion).not.toHaveBeenCalled();
  }, 20000);
  it('retries the latest earned season after more than one failed career change without rerunning its engine', async () => {
    const m = mount(), before = read(), oldBytes = localStorage.getItem(KEY);
    const trained = E.applyTrainingResult(copy(before), 'pace', 80);
    const expected = copy(E.advanceYouthYear(trained, E.FALLBACK_CLUBS, true));
    m.refuse(true); await bankSprint(m.view); pressNext(m.view); assertWarning(m.view);
    const earned = JSON.parse(m.attempts[m.attempts.length - 1]);
    expect(localStorage.getItem(KEY)).toBe(oldBytes); expect(earned).toEqual(expected);
    expect(earned.seasons.at(-1)?.ratingPath).toHaveLength(5);
    expect(earned.seasons.at(-1)?.academyReport).toBeDefined();
    expect(expected.seasons).toHaveLength(before.seasons.length + 1); expect(expected.age).toBe(before.age + 1);
    clearReplayCounts(); m.refuse(false); retry(m.view); noReplay(); expect(read()).toEqual(expected);
    expect(warning(m.view)).toBeNull(); expect(recordCompletion).not.toHaveBeenCalled();
  }, 20000);
  it('blocks an app refresh until the latest unsaved career can be written', () => {
    const m = mount(), oldBytes = localStorage.getItem(KEY), oldFence = localStorage.getItem(FENCE);
    m.refuse(true);
    pressNext(m.view);
    assertWarning(m.view);
    const latestBytes = m.attempts.at(-1);
    expect(latestBytes).toBeDefined();
    expect(latestBytes).not.toBe(oldBytes);
    clearReplayCounts();
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(localStorage.getItem(KEY)).toBe(oldBytes);
    expect(localStorage.getItem(FENCE)).toBe(oldFence);
    assertWarning(m.view);
    m.refuse(false);
    act(() => { expect(settlePendingSaves()).toBe(true); });
    expect(localStorage.getItem(KEY)).toBe(latestBytes);
    expect(localStorage.getItem(FENCE)).not.toBe(oldFence);
    expect(warning(m.view)).toBeNull();
    noReplay();
    m.view.unmount();
    expect(settlePendingSaves()).toBe(true);
  });

  it('clears a failed save on the next successful automatic save and alerts again on a later refusal', async () => {
    const m = mount(nativeCareer(), true); assertWarning(m.view); m.refuse(false); await bankSprint(m.view);
    expect(warning(m.view)).toBeNull(); expect(read().statBoostNextSeason.pace).toBe(2); const saved = localStorage.getItem(KEY);
    m.refuse(true); pressNext(m.view); assertWarning(m.view);
    expect(localStorage.getItem(KEY)).toBe(saved); expect(toast.error).toHaveBeenCalledTimes(2);
  }, 20000);
  it('keeps unsaved progress open until it can start over with a checked copy', () => {
    const m = mount(), before = localStorage.getItem(KEY);
    m.refuse(true); pressNext(m.view); assertWarning(m.view);
    const latest = m.attempts.at(-1);
    expect(latest).toBeDefined(); expect(latest).not.toBe(before);
    fireEvent.click(m.view.getByRole('button', { name: /New Career/ }));
    fireEvent.click(m.view.getByRole('button', { name: 'Keep Copy & Start Over' }));
    expect(warning(m.view)).not.toBeNull(); expect(localStorage.getItem(KEY)).toBe(before);
    expect(m.removes).not.toHaveBeenCalledWith(KEY);
    m.refuse(false);
    fireEvent.click(m.view.getByRole('button', { name: 'Keep Copy & Start Over' }));
    expect(warning(m.view)).toBeNull(); expect(localStorage.getItem(KEY)).toBeNull(); expect(m.removes.mock.calls.filter(call => call[0] !== FENCE)).toEqual([[KEY]]); expect(localStorage.getItem(FENCE)).not.toBeNull();
    expect(Object.keys(localStorage).some(key => key.startsWith(KEY + '.broken-') && localStorage.getItem(key) === latest)).toBe(true);
    m.refuse(true);
    fireEvent.change(m.view.getByPlaceholderText('Enter your player name...'), { target: { value: 'Replacement Tester' } });
    const selectors = m.view.container.querySelectorAll('select');
    for (const [index, value] of ['England', 'CM', '2020-24'].entries()) fireEvent.change(selectors[index], { target: { value } });
    fireEvent.click(m.view.getByRole('button', { name: /Generate Starting Potential/ })); act(() => { vi.advanceTimersByTime(3000); });
    fireEvent.click(m.view.getByRole('button', { name: /Begin Career/ })); assertWarning(m.view);
    expect(localStorage.getItem(KEY)).toBeNull(); expect(toast.error).toHaveBeenCalledTimes(2);
    m.refuse(false); retry(m.view);
    expect(warning(m.view)).toBeNull(); expect(read().playerName).toBe('Replacement Tester'); expect(read().seasons).toHaveLength(1);
    expect(localStorage.getItem(OTHER)).toBe('untouched progress'); expect(recordCompletion).not.toHaveBeenCalled();
  });
  it('persists the finished retirement on retry without recording its completion a second time', async () => {
    const ceremony = E.manualRetire(nativeCareer()), m = mount(ceremony), oldBytes = localStorage.getItem(KEY);
    m.refuse(true); fireEvent.click(m.view.getByRole('button', { name: /Retire and Enjoy Life/ }));
    await act(async () => { await Promise.resolve(); }); assertWarning(m.view);
    expect(localStorage.getItem(KEY)).toBe(oldBytes); expect(recordCompletion).toHaveBeenCalledTimes(1);
    const earned = JSON.parse(m.attempts[m.attempts.length - 1]); expect(earned.phase).toBe('retired'); expect(earned.legacy.score).toBe(ceremony.legacy!.score);
    clearReplayCounts(); m.refuse(false); retry(m.view); await act(async () => { await Promise.resolve(); });
    expect(read()).toEqual(earned); expect(recordCompletion).toHaveBeenCalledTimes(1); noReplay(); expect(warning(m.view)).toBeNull();
  });
  it.each(['importedFromFile', 'restoredFromCheckpoint', 'restoredFromAccount'] as const)('keeps a career marked %s playable without posting a public score', async marker => {
    const ceremony: E.CareerState = { ...E.manualRetire(nativeCareer()), [marker]: true };
    const m = mount(ceremony);
    fireEvent.click(m.view.getByRole('button', { name: /Retire and Enjoy Life/ }));
    await act(async () => { await Promise.resolve(); });
    expect(read()).toMatchObject({ phase: 'retired', legacy: ceremony.legacy, [marker]: true });
    expect(recordCompletion).not.toHaveBeenCalled();
  });
  it('preserves the first earned finish when the player restores and retires again', async () => {
    const first = mount(E.manualRetire(nativeCareer()));
    const checkpoint = localStorage.getItem(KEY)!;
    localStorage.setItem(CHECKPOINT, checkpoint);
    fireEvent.click(first.view.getByRole('button', { name: /Retire and Enjoy Life/ }));
    await act(async () => { await Promise.resolve(); });
    const completed = localStorage.getItem(KEY)!;
    expect(read().phase).toBe('retired');
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    first.view.unmount();
    first.writes.mockRestore(); first.removes.mockRestore();

    expect(restoreSoccerCareerCheckpoint(localStorage, KEY, completed, checkpoint)).toBe('restored');
    const restored = mount(read());
    fireEvent.click(restored.view.getByRole('button', { name: /Retire and Enjoy Life/ }));
    await act(async () => { await Promise.resolve(); });
    expect(read()).toMatchObject({ phase: 'retired', restoredFromCheckpoint: true });
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(CHECKPOINT)).toBe(checkpoint);
  });
  it('retains an independent valid restore and earned engine baseline without mounting the page', () => {
    const saved = copy(nativeCareer()), raw = JSON.stringify(saved); expect(isSoccerCareerSave(saved)).toBe(true);
    const restored = E.repairCareer(copy(saved)), trained = E.applyTrainingResult(restored, 'pace', 80);
    expect(trained.statBoostNextSeason.pace).toBe((saved.statBoostNextSeason.pace || 0) + 2); expect(E.applyTrainingResult(trained, 'pace', 80)).toEqual(trained);
    const next = E.advanceYouthYear(trained, E.FALLBACK_CLUBS); expect(next.age).toBe(saved.age + 1); expect(next.seasons).toHaveLength(saved.seasons.length + 1);
    expect(JSON.stringify(saved)).toBe(raw); expect(isSoccerCareerSave(copy(next))).toBe(true); expect(recordCompletion).not.toHaveBeenCalled();
  });
});
